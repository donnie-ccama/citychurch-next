-- Staff set the household size on the CRM guest. The website reservation follows it.
-- The expected revision stops a CRM count from replacing a later website change.
CREATE FUNCTION public.apply_christmas_crm_guest_count(
  p_reservation_id uuid, p_guest_count integer, p_expected_revision integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE r public.christmas_reservations%ROWTYPE; b public.christmas_banquets%ROWTYPE;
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
  IF r.status = 'confirmed' THEN
    SELECT * INTO b FROM public.christmas_banquets WHERE id=r.banquet_id FOR UPDATE;
    IF b.seats_reserved - r.guest_count + p_guest_count > b.seat_capacity THEN
      RETURN jsonb_build_object('outcome','full');
    END IF;
    UPDATE public.christmas_banquets
      SET seats_reserved = greatest(seats_reserved - r.guest_count + p_guest_count, 0) WHERE id=b.id;
  END IF;
  previous_approval_updated_at := r.approval_updated_at;
  -- The update trigger sets the approval to pending and adds one to the revision.
  UPDATE public.christmas_reservations SET guest_count=p_guest_count WHERE id=r.id;
  -- The trigger also moves approval_updated_at to now. The staff approval in the CRM
  -- is from the same edit, so it must still apply. Server clocks can differ.
  UPDATE public.christmas_reservations SET approval_updated_at=previous_approval_updated_at
    WHERE id=r.id RETURNING * INTO r;
  RETURN jsonb_build_object('outcome','updated','crm_revision',r.crm_revision);
END; $$;
REVOKE ALL ON FUNCTION public.apply_christmas_crm_guest_count(uuid,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_christmas_crm_guest_count(uuid,integer,integer) TO service_role;
