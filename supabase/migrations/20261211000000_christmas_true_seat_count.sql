-- Staff can put a party above its seat limit. So seats_reserved must come from the
-- true head count, not from additions and subtractions. Registration then opens
-- again only when the true head count is below the capacity.
CREATE OR REPLACE FUNCTION public.apply_christmas_crm_guest_count(
  p_reservation_id uuid, p_guest_count integer, p_expected_revision integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE r public.christmas_reservations%ROWTYPE;
  arrived integer; previous_approval_updated_at timestamptz;
BEGIN
  IF p_guest_count IS NULL OR p_guest_count NOT BETWEEN 1 AND 8 THEN
    RETURN jsonb_build_object('outcome','invalid_count');
  END IF;
  SELECT * INTO r FROM public.christmas_reservations WHERE id=p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome','not_found'); END IF;
  IF p_expected_revision IS NULL OR r.crm_revision <> p_expected_revision THEN
    RETURN jsonb_build_object('outcome','stale');
  END IF;
  IF r.status NOT IN ('confirmed','waitlisted') THEN RETURN jsonb_build_object('outcome','not_eligible'); END IF;
  IF r.guest_count = p_guest_count THEN RETURN jsonb_build_object('outcome','unchanged'); END IF;
  SELECT coalesce(sum(guests),0) INTO arrived FROM public.christmas_attendance WHERE reservation_id=r.id;
  IF p_guest_count < arrived THEN RETURN jsonb_build_object('outcome','below_arrived'); END IF;
  -- The lock comes before the count, so the count sees each committed reservation.
  IF r.status = 'confirmed' THEN
    PERFORM 1 FROM public.christmas_banquets WHERE id=r.banquet_id FOR UPDATE;
  END IF;
  previous_approval_updated_at := r.approval_updated_at;
  -- The update trigger sets the approval to pending and adds one to the revision.
  UPDATE public.christmas_reservations SET guest_count=p_guest_count WHERE id=r.id;
  -- The trigger also moves approval_updated_at to now. The staff approval in the CRM
  -- is from the same edit, so it must still apply. Server clocks can differ.
  UPDATE public.christmas_reservations SET approval_updated_at=previous_approval_updated_at
    WHERE id=r.id RETURNING * INTO r;
  IF r.status = 'confirmed' THEN
    UPDATE public.christmas_banquets b SET seats_reserved = least(b.seat_capacity, coalesce((
      SELECT sum(guest_count) FROM public.christmas_reservations
      WHERE banquet_id=b.id AND status='confirmed'), 0)) WHERE b.id=r.banquet_id;
  END IF;
  RETURN jsonb_build_object('outcome','updated','crm_revision',r.crm_revision);
END; $$;

CREATE OR REPLACE FUNCTION public.cancel_christmas_reservation(p_reservation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_reservation public.christmas_reservations%ROWTYPE;
BEGIN
  IF NOT (select public.is_admin()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_reservation
  FROM public.christmas_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;

  IF v_reservation.status = 'cancelled' THEN
    RETURN jsonb_build_object('outcome', 'already_cancelled');
  END IF;

  IF v_reservation.status = 'confirmed' AND v_reservation.banquet_id IS NOT NULL THEN
    PERFORM 1 FROM public.christmas_banquets WHERE id = v_reservation.banquet_id FOR UPDATE;
  END IF;

  UPDATE public.christmas_reservations
  SET status = 'cancelled', updated_at = now()
  WHERE id = v_reservation.id;

  IF v_reservation.status = 'confirmed' AND v_reservation.banquet_id IS NOT NULL THEN
    UPDATE public.christmas_banquets b SET seats_reserved = least(b.seat_capacity, coalesce((
      SELECT sum(guest_count) FROM public.christmas_reservations
      WHERE banquet_id = b.id AND status = 'confirmed'), 0))
    WHERE b.id = v_reservation.banquet_id;
  END IF;

  RETURN jsonb_build_object('outcome', 'cancelled');
END;
$$;
