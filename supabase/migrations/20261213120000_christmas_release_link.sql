-- A private link lets a family give back its seats. The CRM email carries the link.
ALTER TABLE public.christmas_reservations
  ADD COLUMN release_token text NOT NULL UNIQUE
  DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

CREATE FUNCTION public.release_christmas_reservation(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  r public.christmas_reservations%ROWTYPE;
  party_date date;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;

  SELECT * INTO r FROM public.christmas_reservations WHERE release_token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;
  IF r.status = 'cancelled' THEN
    RETURN jsonb_build_object('outcome', 'already_released', 'crm_registration_id', r.crm_registration_id);
  END IF;
  IF EXISTS (SELECT 1 FROM public.christmas_attendance WHERE reservation_id = r.id) THEN
    RETURN jsonb_build_object('outcome', 'checked_in');
  END IF;

  IF r.status <> 'confirmed' OR r.banquet_id IS NULL THEN
    RETURN jsonb_build_object('outcome', 'closed');
  END IF;
  SELECT event_date INTO party_date FROM public.christmas_banquets WHERE id = r.banquet_id FOR UPDATE;
  -- After the party the link must not change attendance records.
  IF party_date < (now() AT TIME ZONE 'America/Chicago')::date THEN
    RETURN jsonb_build_object('outcome', 'closed');
  END IF;

  -- The update trigger sets the approval to revoked and adds one to the CRM revision.
  UPDATE public.christmas_reservations SET status = 'cancelled', updated_at = now() WHERE id = r.id;
  UPDATE public.christmas_tickets SET revoked_at = coalesce(revoked_at, now()) WHERE reservation_id = r.id;
  UPDATE public.christmas_delivery_jobs SET state = 'cancelled'
    WHERE reservation_id = r.id AND kind = 'ticket' AND state IN ('pending', 'review');

  UPDATE public.christmas_banquets b SET seats_reserved = least(b.seat_capacity, coalesce((
    SELECT sum(guest_count) FROM public.christmas_reservations
    WHERE banquet_id = b.id AND status = 'confirmed'), 0))
  WHERE b.id = r.banquet_id;

  RETURN jsonb_build_object('outcome', 'released', 'crm_registration_id', r.crm_registration_id);
END;
$$;

REVOKE ALL ON FUNCTION public.release_christmas_reservation(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_christmas_reservation(text) TO service_role;
