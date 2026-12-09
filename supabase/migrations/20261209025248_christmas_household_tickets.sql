-- Household approval is distinct from a held table (legacy status = confirmed).
ALTER TABLE public.christmas_reservations
  ADD COLUMN approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','declined','revoked')),
  ADD COLUMN approval_updated_at timestamptz,
  ADD COLUMN crm_registration_id text,
  ADD COLUMN approval_version integer NOT NULL DEFAULT 0;

CREATE TABLE public.christmas_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.christmas_reservations(id),
  version integer NOT NULL,
  token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  banquet_id uuid NOT NULL REFERENCES public.christmas_banquets(id),
  guest_count integer NOT NULL CHECK (guest_count BETWEEN 1 AND 8),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reservation_id, version)
);
CREATE TABLE public.christmas_attendance (
  id uuid PRIMARY KEY, -- client request UUID: retries return the original arrival
  reservation_id uuid NOT NULL REFERENCES public.christmas_reservations(id),
  banquet_id uuid NOT NULL REFERENCES public.christmas_banquets(id),
  ticket_id uuid NOT NULL REFERENCES public.christmas_tickets(id),
  guests integer NOT NULL CHECK (guests BETWEEN 1 AND 8),
  staff_id uuid NOT NULL,
  staff_email text NOT NULL,
  checked_in_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.christmas_attendance(reservation_id);
CREATE TABLE public.christmas_delivery_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.christmas_reservations(id),
  kind text NOT NULL CHECK (kind IN ('registration','ticket','attendance')),
  dedupe_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL DEFAULT '{}',
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','processing','sent','review','cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_id uuid,
  leased_until timestamptz,
  first_attempt_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE INDEX ON public.christmas_delivery_jobs(state, available_at);
ALTER TABLE public.christmas_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_delivery_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.christmas_tickets, public.christmas_attendance, public.christmas_delivery_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.christmas_tickets, public.christmas_attendance, public.christmas_delivery_jobs TO service_role;

-- Only the service-role registration RPC can insert reservations through the website.
-- Queue insertion shares its transaction, so an accepted registration cannot lose its CRM job.
CREATE FUNCTION public.queue_christmas_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.status IN ('confirmed','waitlisted') THEN
    INSERT INTO public.christmas_delivery_jobs(reservation_id,kind,dedupe_key)
    VALUES (NEW.id,'registration','registration:' || NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER queue_christmas_registration AFTER INSERT ON public.christmas_reservations
FOR EACH ROW EXECUTE FUNCTION public.queue_christmas_registration();

-- CRM sends its record's updatedAt, not webhook delivery time. Older deliveries cannot undo revocation.
CREATE FUNCTION public.apply_christmas_approval(
  p_confirmation_code text, p_event_date date, p_crm_registration_id text,
  p_status text, p_updated_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE r public.christmas_reservations%ROWTYPE; t public.christmas_tickets%ROWTYPE;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('pending','approved','declined','revoked') OR p_updated_at IS NULL
     OR p_updated_at > now() + interval '5 minutes' OR nullif(p_crm_registration_id,'') IS NULL THEN
    RAISE EXCEPTION 'Invalid approval';
  END IF;
  SELECT * INTO r FROM public.christmas_reservations WHERE confirmation_code=p_confirmation_code FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome','not_found'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.christmas_banquets WHERE id=r.banquet_id AND event_date=p_event_date)
    OR (r.crm_registration_id IS NOT NULL AND r.crm_registration_id <> p_crm_registration_id) THEN
    RETURN jsonb_build_object('outcome','mismatch');
  END IF;
  IF r.approval_updated_at IS NOT NULL AND p_updated_at <= r.approval_updated_at THEN
    IF p_updated_at = r.approval_updated_at AND p_status <> r.approval_status THEN
      RETURN jsonb_build_object('outcome','conflict');
    END IF;
    RETURN jsonb_build_object('outcome','unchanged');
  END IF;
  IF p_status='approved' AND r.status <> 'confirmed' THEN RETURN jsonb_build_object('outcome','not_eligible'); END IF;
  UPDATE public.christmas_reservations SET approval_status=p_status, approval_updated_at=p_updated_at,
    crm_registration_id=p_crm_registration_id WHERE id=r.id;
  IF p_status <> 'approved' THEN
    UPDATE public.christmas_tickets SET revoked_at=coalesce(revoked_at,now()) WHERE reservation_id=r.id;
    UPDATE public.christmas_delivery_jobs SET state='cancelled' WHERE reservation_id=r.id AND kind='ticket' AND state IN ('pending','review');
  ELSIF r.approval_status <> 'approved' OR NOT EXISTS (
    SELECT 1 FROM public.christmas_tickets WHERE reservation_id=r.id AND revoked_at IS NULL
      AND banquet_id=r.banquet_id AND guest_count=r.guest_count
  ) THEN
    UPDATE public.christmas_tickets SET revoked_at=coalesce(revoked_at,now()) WHERE reservation_id=r.id;
    UPDATE public.christmas_reservations SET approval_version=approval_version+1 WHERE id=r.id RETURNING * INTO r;
    INSERT INTO public.christmas_tickets(reservation_id,version,banquet_id,guest_count)
      VALUES(r.id,r.approval_version,r.banquet_id,r.guest_count) RETURNING * INTO t;
    INSERT INTO public.christmas_delivery_jobs(reservation_id,kind,dedupe_key,payload)
      VALUES(r.id,'ticket','ticket:' || t.id,jsonb_build_object('ticketId',t.id));
  END IF;
  RETURN jsonb_build_object('outcome','updated');
END; $$;

-- Serialize on the reservation. expected_total protects against two independent simultaneous scans.
CREATE FUNCTION public.check_in_christmas_household(
  p_token text, p_banquet_id uuid, p_guests integer, p_expected_total integer,
  p_request_id uuid, p_staff_id uuid, p_staff_email text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE r public.christmas_reservations%ROWTYPE; t public.christmas_tickets%ROWTYPE; a public.christmas_attendance%ROWTYPE; total integer;
BEGIN
  SELECT * INTO t FROM public.christmas_tickets WHERE token=p_token;
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome','invalid_ticket'); END IF;
  SELECT * INTO r FROM public.christmas_reservations WHERE id=t.reservation_id FOR UPDATE;
  SELECT * INTO a FROM public.christmas_attendance WHERE id=p_request_id;
  IF FOUND THEN
    IF a.reservation_id <> r.id OR a.guests <> p_guests OR a.staff_id <> p_staff_id THEN
      RETURN jsonb_build_object('outcome','conflict');
    END IF;
    RETURN jsonb_build_object('outcome','already_saved');
  END IF;
  -- Refresh after acquiring the same lock used by approval/revocation.
  SELECT * INTO t FROM public.christmas_tickets WHERE id=t.id;
  IF r.status <> 'confirmed' OR r.approval_status <> 'approved' OR t.revoked_at IS NOT NULL
     OR t.banquet_id <> r.banquet_id OR t.guest_count <> r.guest_count OR t.version <> r.approval_version THEN
    RETURN jsonb_build_object('outcome','not_approved');
  END IF;
  IF p_banquet_id IS NULL OR p_banquet_id <> t.banquet_id THEN RETURN jsonb_build_object('outcome','wrong_party'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.christmas_banquets WHERE id=t.banquet_id AND active
    AND event_date=(now() AT TIME ZONE 'America/Chicago')::date) THEN
    RETURN jsonb_build_object('outcome','outside_event_day');
  END IF;
  SELECT coalesce(sum(guests),0) INTO total FROM public.christmas_attendance WHERE reservation_id=r.id AND banquet_id=r.banquet_id;
  IF p_expected_total IS NULL OR p_expected_total <> total THEN RETURN jsonb_build_object('outcome','stale','total',total); END IF;
  IF p_guests IS NULL OR p_guests < 1 OR total+p_guests > r.guest_count OR p_staff_id IS NULL OR nullif(p_staff_email,'') IS NULL THEN
    RETURN jsonb_build_object('outcome','invalid_count');
  END IF;
  INSERT INTO public.christmas_attendance(id,reservation_id,banquet_id,ticket_id,guests,staff_id,staff_email)
    VALUES(p_request_id,r.id,r.banquet_id,t.id,p_guests,p_staff_id,p_staff_email) RETURNING * INTO a;
  INSERT INTO public.christmas_delivery_jobs(reservation_id,kind,dedupe_key,payload)
    VALUES(r.id,'attendance','attendance:' || a.id,jsonb_build_object('attendanceId',a.id));
  RETURN jsonb_build_object('outcome','saved','total',total+p_guests);
END; $$;

CREATE FUNCTION public.claim_christmas_delivery() RETURNS SETOF public.christmas_delivery_jobs
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  UPDATE public.christmas_delivery_jobs SET state='processing', lease_id=gen_random_uuid(),
    leased_until=now()+interval '2 minutes', attempts=attempts+1, first_attempt_at=coalesce(first_attempt_at,now())
  WHERE id=(SELECT id FROM public.christmas_delivery_jobs
    WHERE (state='pending' AND available_at<=now()) OR (state='processing' AND leased_until<now())
    ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;
$$;

-- Resend is deliberate, audited as a new delivery, and does not create a new admission entitlement.
CREATE FUNCTION public.resend_christmas_ticket(p_ticket_id uuid, p_request_id uuid) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  INSERT INTO public.christmas_delivery_jobs(reservation_id,kind,dedupe_key,payload)
    SELECT reservation_id,'ticket','resend:' || p_request_id,jsonb_build_object('ticketId',id)
    FROM public.christmas_tickets WHERE id=p_ticket_id AND revoked_at IS NULL ON CONFLICT DO NOTHING;
$$;

REVOKE ALL ON FUNCTION public.queue_christmas_registration() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_christmas_approval(text,date,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_in_christmas_household(text,uuid,integer,integer,uuid,uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_christmas_delivery() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resend_christmas_ticket(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_christmas_registration(), public.apply_christmas_approval(text,date,text,text,timestamptz),
  public.check_in_christmas_household(text,uuid,integer,integer,uuid,uuid,text), public.claim_christmas_delivery(),
  public.resend_christmas_ticket(uuid,uuid) TO service_role;

-- Any change to entitlement invalidates the old ticket even if a later edit restores the old count/date.
CREATE FUNCTION public.invalidate_changed_christmas_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.banquet_id IS DISTINCT FROM OLD.banquet_id OR NEW.guest_count IS DISTINCT FROM OLD.guest_count
     OR NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.approval_status := CASE WHEN NEW.status='cancelled' THEN 'revoked' ELSE 'pending' END;
    NEW.approval_version := OLD.approval_version+1;
    NEW.approval_updated_at := greatest(OLD.approval_updated_at, now());
    IF NEW.banquet_id IS DISTINCT FROM OLD.banquet_id THEN NEW.crm_registration_id := NULL; END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.invalidate_changed_christmas_registration() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invalidate_changed_christmas_registration() TO service_role;
CREATE TRIGGER invalidate_changed_christmas_registration BEFORE UPDATE OF banquet_id,guest_count,status
ON public.christmas_reservations FOR EACH ROW EXECUTE FUNCTION public.invalidate_changed_christmas_registration();
