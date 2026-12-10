-- Track website entitlement changes independently from ticket issuance versions.
ALTER TABLE public.christmas_reservations ADD COLUMN crm_revision integer NOT NULL DEFAULT 0;
CREATE OR REPLACE FUNCTION public.invalidate_changed_christmas_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.banquet_id IS DISTINCT FROM OLD.banquet_id OR NEW.guest_count IS DISTINCT FROM OLD.guest_count
     OR NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.approval_status := CASE WHEN NEW.status='cancelled' THEN 'revoked' ELSE 'pending' END;
    NEW.approval_version := OLD.approval_version+1;
    NEW.crm_revision := OLD.crm_revision+1;
    NEW.approval_updated_at := greatest(OLD.approval_updated_at, now());
    IF NEW.banquet_id IS DISTINCT FROM OLD.banquet_id THEN NEW.crm_registration_id := NULL; END IF;
  END IF;
  RETURN NEW;
END; $$;

-- Freeze the CRM identity at arrival time. Moving a reservation later must never
-- reroute a queued arrival to another party or guest.
ALTER TABLE public.christmas_attendance ADD COLUMN crm_registration_id text;
UPDATE public.christmas_attendance a SET crm_registration_id=r.crm_registration_id
  FROM public.christmas_reservations r WHERE r.id=a.reservation_id;
CREATE FUNCTION public.capture_christmas_arrival_mapping() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  SELECT crm_registration_id INTO NEW.crm_registration_id FROM public.christmas_reservations WHERE id=NEW.reservation_id;
  IF nullif(NEW.crm_registration_id,'') IS NULL THEN RAISE EXCEPTION 'Arrival requires a CRM registration'; END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.capture_christmas_arrival_mapping() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_christmas_arrival_mapping() TO service_role;
CREATE TRIGGER capture_christmas_arrival_mapping BEFORE INSERT ON public.christmas_attendance
FOR EACH ROW EXECUTE FUNCTION public.capture_christmas_arrival_mapping();

-- Promotion and entitlement edits must also refresh the household's CRM party.
-- The definer can insert only this trigger-generated job; no caller-supplied SQL.
CREATE FUNCTION public.queue_changed_christmas_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.crm_revision <> OLD.crm_revision AND NEW.status IN ('confirmed','waitlisted') THEN
    INSERT INTO public.christmas_delivery_jobs(reservation_id,kind,dedupe_key)
    VALUES(NEW.id,'registration','registration:' || NEW.id || ':revision:' || NEW.crm_revision)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.queue_changed_christmas_registration() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_changed_christmas_registration() TO service_role;
CREATE TRIGGER queue_changed_christmas_registration AFTER UPDATE ON public.christmas_reservations
FOR EACH ROW EXECUTE FUNCTION public.queue_changed_christmas_registration();
