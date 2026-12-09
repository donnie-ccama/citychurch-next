-- Christmas party capacity moves from whole tables to seats.
-- Capacity: 130 seats per party. One reservation uses guest_count seats (1 to 8).
-- Both parties share one waitlist. A waitlisted reservation has no banquet
-- (banquet_id IS NULL) and its place in line is created_at.

-- 1. Seats replace tables on christmas_banquets.
ALTER TABLE public.christmas_banquets
  DROP CONSTRAINT IF EXISTS christmas_banquets_capacity_check,
  DROP CONSTRAINT IF EXISTS christmas_banquets_table_capacity_check,
  DROP CONSTRAINT IF EXISTS christmas_banquets_tables_reserved_check;

ALTER TABLE public.christmas_banquets RENAME COLUMN table_capacity TO seat_capacity;
ALTER TABLE public.christmas_banquets RENAME COLUMN tables_reserved TO seats_reserved;

ALTER TABLE public.christmas_banquets ALTER COLUMN seat_capacity SET DEFAULT 130;

UPDATE public.christmas_banquets AS banquet
SET seat_capacity = 130
FROM public.christmas_events AS event
WHERE banquet.event_id = event.id
  AND event.slug = 'christmas-2026';

-- Recount reserved seats from confirmed reservations before the new checks apply.
UPDATE public.christmas_banquets AS banquet
SET seats_reserved = coalesce((
  SELECT sum(reservation.guest_count)
  FROM public.christmas_reservations AS reservation
  WHERE reservation.banquet_id = banquet.id
    AND reservation.status = 'confirmed'
), 0);

ALTER TABLE public.christmas_banquets
  ADD CONSTRAINT christmas_banquets_seat_capacity_check CHECK (seat_capacity BETWEEN 1 AND 1000),
  ADD CONSTRAINT christmas_banquets_seats_reserved_check CHECK (seats_reserved >= 0),
  ADD CONSTRAINT christmas_banquets_capacity_check CHECK (seats_reserved <= seat_capacity);

-- 2. One shared waitlist: waitlisted reservations belong to no banquet.
ALTER TABLE public.christmas_reservations ALTER COLUMN banquet_id DROP NOT NULL;

UPDATE public.christmas_reservations
SET banquet_id = NULL
WHERE status = 'waitlisted';

ALTER TABLE public.christmas_reservations
  ADD CONSTRAINT christmas_reservations_confirmed_banquet_check
  CHECK (status <> 'confirmed' OR banquet_id IS NOT NULL);

-- 3. Reservation RPC counts seats.
DROP FUNCTION IF EXISTS public.reserve_christmas_table(
  text, uuid, text, text, text, smallint, boolean, text, text, text, text, boolean
);

CREATE OR REPLACE FUNCTION public.reserve_christmas_seats(
  p_event_slug text,
  p_banquet_id uuid,
  p_contact_name text,
  p_email text,
  p_phone text,
  p_guest_count smallint,
  p_attends_church_regularly boolean,
  p_church_name text DEFAULT NULL,
  p_dietary_notes text DEFAULT NULL,
  p_accessibility_notes text DEFAULT NULL,
  p_comments text DEFAULT NULL,
  p_join_waitlist boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_event public.christmas_events%ROWTYPE;
  v_banquet public.christmas_banquets%ROWTYPE;
  v_existing public.christmas_reservations%ROWTYPE;
  v_reservation public.christmas_reservations%ROWTYPE;
  v_status text;
  v_banquet_id uuid;
  v_confirmation_code text;
BEGIN
  IF char_length(trim(p_contact_name)) NOT BETWEEN 2 AND 120
     OR char_length(trim(p_email)) NOT BETWEEN 5 AND 254
     OR char_length(trim(p_phone)) NOT BETWEEN 7 AND 40
     OR p_guest_count NOT BETWEEN 1 AND 8
     OR p_attends_church_regularly IS NULL THEN
    RETURN jsonb_build_object('outcome', 'invalid');
  END IF;

  SELECT * INTO v_event
  FROM public.christmas_events
  WHERE slug = p_event_slug
    AND registration_open = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'closed');
  END IF;

  SELECT * INTO v_existing
  FROM public.christmas_reservations
  WHERE event_id = v_event.id
    AND lower(email) = lower(trim(p_email))
    AND status IN ('confirmed', 'waitlisted')
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    IF regexp_replace(v_existing.phone, '[^0-9]', '', 'g') <>
       regexp_replace(trim(p_phone), '[^0-9]', '', 'g') THEN
      RETURN jsonb_build_object('outcome', 'duplicate');
    END IF;

    RETURN jsonb_build_object(
      'outcome', 'existing',
      'reservation_id', v_existing.id,
      'banquet_id', v_existing.banquet_id,
      'confirmation_code', v_existing.confirmation_code,
      'status', v_existing.status
    );
  END IF;

  IF p_join_waitlist THEN
    -- The shared waitlist holds no seats, so no banquet row is locked.
    v_status := 'waitlisted';
    v_banquet_id := NULL;
  ELSE
    -- Lock only the selected banquet row and keep the transaction short.
    SELECT * INTO v_banquet
    FROM public.christmas_banquets
    WHERE id = p_banquet_id
      AND event_id = v_event.id
      AND active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('outcome', 'invalid_banquet');
    END IF;

    IF v_banquet.seats_reserved + p_guest_count > v_banquet.seat_capacity THEN
      RETURN jsonb_build_object('outcome', 'full', 'banquet_id', v_banquet.id);
    END IF;

    v_status := 'confirmed';
    v_banquet_id := v_banquet.id;
  END IF;

  v_confirmation_code := 'CC26-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  BEGIN
    INSERT INTO public.christmas_reservations (
      event_id,
      banquet_id,
      confirmation_code,
      contact_name,
      email,
      phone,
      guest_count,
      attends_church_regularly,
      church_name,
      dietary_notes,
      accessibility_notes,
      comments,
      status
    ) VALUES (
      v_event.id,
      v_banquet_id,
      v_confirmation_code,
      trim(p_contact_name),
      lower(trim(p_email)),
      trim(p_phone),
      p_guest_count,
      p_attends_church_regularly,
      CASE
        WHEN p_attends_church_regularly THEN nullif(trim(p_church_name), '')
        ELSE NULL
      END,
      nullif(trim(p_dietary_notes), ''),
      nullif(trim(p_accessibility_notes), ''),
      nullif(trim(p_comments), ''),
      v_status
    )
    RETURNING * INTO v_reservation;
  EXCEPTION WHEN unique_violation THEN
    SELECT * INTO v_existing
    FROM public.christmas_reservations
    WHERE event_id = v_event.id
      AND lower(email) = lower(trim(p_email))
      AND status IN ('confirmed', 'waitlisted')
    ORDER BY created_at DESC
    LIMIT 1;

    IF NOT FOUND OR regexp_replace(v_existing.phone, '[^0-9]', '', 'g') <>
       regexp_replace(trim(p_phone), '[^0-9]', '', 'g') THEN
      RETURN jsonb_build_object('outcome', 'duplicate');
    END IF;

    RETURN jsonb_build_object(
      'outcome', 'existing',
      'reservation_id', v_existing.id,
      'banquet_id', v_existing.banquet_id,
      'confirmation_code', v_existing.confirmation_code,
      'status', v_existing.status
    );
  END;

  IF v_status = 'confirmed' THEN
    UPDATE public.christmas_banquets
    SET seats_reserved = seats_reserved + p_guest_count
    WHERE id = v_banquet_id;
  END IF;

  RETURN jsonb_build_object(
    'outcome', v_status,
    'reservation_id', v_reservation.id,
    'banquet_id', v_reservation.banquet_id,
    'confirmation_code', v_reservation.confirmation_code,
    'status', v_reservation.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_christmas_seats(
  text, uuid, text, text, text, smallint, boolean, text, text, text, text, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_christmas_seats(
  text, uuid, text, text, text, smallint, boolean, text, text, text, text, boolean
) TO service_role;

-- 4. Cancelling a confirmed reservation frees its seats.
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
    UPDATE public.christmas_banquets
    SET seats_reserved = greatest(seats_reserved - v_reservation.guest_count, 0)
    WHERE id = v_reservation.banquet_id;
  END IF;

  UPDATE public.christmas_reservations
  SET status = 'cancelled', updated_at = now()
  WHERE id = v_reservation.id;

  RETURN jsonb_build_object('outcome', 'cancelled');
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_christmas_reservation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_christmas_reservation(uuid) TO authenticated, service_role;
