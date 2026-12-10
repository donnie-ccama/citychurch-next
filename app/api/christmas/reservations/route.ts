import { after, NextRequest, NextResponse } from 'next/server';
import { rejectBots } from '@/lib/bot-guard';
import { createAdminClient } from '@/lib/supabase-admin';
import { sendChristmasReservationEmails } from '@/lib/christmas-email';
import { processChristmasDeliveries } from '@/lib/christmas-deliveries';
import { previewBanquets } from '@/lib/christmas-data';
import {
  CHRISTMAS_EVENT_SLUG,
  CHRISTMAS_PARTY_PLACE,
  canSeat,
  type ChristmasBanquet,
} from '@/lib/christmas';

interface ReservationRequest {
  banquetId?: unknown;
  contactName?: unknown;
  email?: unknown;
  phone?: unknown;
  guestCount?: unknown;
  attendsChurchRegularly?: unknown;
  churchName?: unknown;
  dietaryNotes?: unknown;
  accessibilityNotes?: unknown;
  comments?: unknown;
  joinWaitlist?: unknown;
  website?: unknown;
}

interface RpcResult {
  outcome: 'confirmed' | 'waitlisted' | 'existing' | 'duplicate' | 'full' | 'invalid' | 'closed' | 'invalid_banquet';
  reservation_id?: string;
  banquet_id?: string | null;
  confirmation_code?: string;
  status?: 'confirmed' | 'waitlisted';
}

const BANQUET_COLUMNS =
  'id, event_id, event_date, doors_open, dinner_at, ends_at, display_order, seat_capacity, seats_reserved, active';

// The 409 body for a party that cannot seat this family. The server saved nothing.
function banquetFullResponse(
  fullBanquetId: string,
  banquets: ChristmasBanquet[],
  guestCount: number
) {
  const alternative = banquets.find(
    (banquet) => banquet.id !== fullBanquetId && banquet.active && canSeat(banquet, guestCount)
  );

  return NextResponse.json(
    {
      code: 'BANQUET_FULL',
      error: 'That party does not have enough open seats. Your information is still here.',
      fullBanquetId,
      alternativeBanquetId: alternative?.id ?? null,
      banquets: banquets.map((banquet) => ({
        id: banquet.id,
        event_date: banquet.event_date,
        doors_open: banquet.doors_open,
        dinner_at: banquet.dinner_at,
        seat_capacity: banquet.seat_capacity,
        seats_reserved: banquet.seats_reserved,
        active: banquet.active,
      })),
    },
    { status: 409 }
  );
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: NextRequest) {
  const botResponse = await rejectBots();
  if (botResponse) return botResponse;
  let body: ReservationRequest;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Please check the form and try again.' }, { status: 400 });
  }

  // Honeypot: bots often fill fields hidden from people.
  if (cleanText(body.website, 200)) {
    return NextResponse.json({ success: true });
  }

  const banquetId = cleanText(body.banquetId, 36);
  const contactName = cleanText(body.contactName, 120);
  const email = cleanText(body.email, 254).toLowerCase();
  const phone = cleanText(body.phone, 40);
  const guestCount = Number(body.guestCount);
  const attendsChurchRegularly = body.attendsChurchRegularly;
  const churchName = cleanText(body.churchName, 160);
  const dietaryNotes = cleanText(body.dietaryNotes, 1000);
  const accessibilityNotes = cleanText(body.accessibilityNotes, 1000);
  const comments = cleanText(body.comments, 2000);
  const joinWaitlist = body.joinWaitlist === true;

  if (
    (!joinWaitlist && !isUuid(banquetId)) ||
    contactName.length < 2 ||
    !isEmail(email) ||
    phone.length < 7 ||
    !Number.isInteger(guestCount) ||
    guestCount < 1 ||
    guestCount > 8 ||
    typeof attendsChurchRegularly !== 'boolean'
  ) {
    return NextResponse.json(
      { error: 'Please complete every required field.' },
      { status: 400 }
    );
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (process.env.NODE_ENV === 'development') {
      if (!joinWaitlist && banquetId.endsWith('15') && process.env.CHRISTMAS_PREVIEW_FULL === '1') {
        const banquets = previewBanquets.map((banquet) =>
          banquet.id === banquetId ? { ...banquet, seats_reserved: banquet.seat_capacity } : banquet
        );
        return banquetFullResponse(banquetId, banquets, guestCount);
      }

      const eventDate = joinWaitlist ? null : banquetId.endsWith('15') ? '2026-12-15' : '2026-12-16';
      return NextResponse.json({
        success: true,
        preview: true,
        outcome: joinWaitlist ? 'waitlisted' : 'confirmed',
        reservation: {
          confirmationCode: 'CC26-PREVIEW',
          status: joinWaitlist ? 'waitlisted' : 'confirmed',
          contactName,
          guestCount,
          eventDate,
          doorsOpen: eventDate ? '18:00:00' : null,
          dinnerAt: eventDate ? '18:30:00' : null,
          endsAt: eventDate ? '19:30:00' : null,
          location: CHRISTMAS_PARTY_PLACE,
        },
      });
    }

    return NextResponse.json(
      { error: 'Registration is temporarily unavailable. Please try again shortly.' },
      { status: 503 }
    );
  }

  const supabase = createAdminClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc('reserve_christmas_seats', {
    p_event_slug: CHRISTMAS_EVENT_SLUG,
    p_banquet_id: joinWaitlist ? null : banquetId,
    p_contact_name: contactName,
    p_email: email,
    p_phone: phone,
    p_guest_count: guestCount,
    p_attends_church_regularly: attendsChurchRegularly,
    p_church_name: attendsChurchRegularly ? churchName || null : null,
    p_dietary_notes: dietaryNotes || null,
    p_accessibility_notes: accessibilityNotes || null,
    p_comments: comments || null,
    p_join_waitlist: joinWaitlist,
  });

  if (rpcError) {
    console.error('[Christmas Reservation RPC Error]', rpcError);
    return NextResponse.json(
      { error: 'We could not save your reservation. Please try again.' },
      { status: 500 }
    );
  }

  const result = rpcData as RpcResult;

  if (result.outcome === 'full') {
    const { data: banquets } = await supabase
      .from('christmas_banquets')
      .select(BANQUET_COLUMNS)
      .eq('active', true)
      .order('display_order');

    return banquetFullResponse(
      result.banquet_id ?? banquetId,
      (banquets ?? []) as ChristmasBanquet[],
      guestCount
    );
  }

  if (result.outcome === 'closed') {
    return NextResponse.json({ error: 'Registration is currently closed.' }, { status: 409 });
  }

  if (result.outcome === 'duplicate') {
    return NextResponse.json(
      {
        error:
          'A reservation already exists for this email. Please check your confirmation email or contact Citychurch for help.',
      },
      { status: 409 }
    );
  }

  if (result.outcome === 'invalid' || result.outcome === 'invalid_banquet' || !result.reservation_id) {
    return NextResponse.json({ error: 'Please check your party selection and try again.' }, { status: 400 });
  }

  const { data: reservation, error: reservationError } = await supabase
    .from('christmas_reservations')
    .select(
      'id, confirmation_code, contact_name, email, phone, guest_count, attends_church_regularly, church_name, dietary_notes, accessibility_notes, comments, status, banquet_id'
    )
    .eq('id', result.reservation_id)
    .single();

  if (reservationError || !reservation) {
    console.error('[Christmas Reservation Read Error]', reservationError);
    const saved = result.status === 'waitlisted' ? 'Your waitlist request was saved' : 'Your seats were saved';
    return NextResponse.json({ error: `${saved}, but confirmation could not be loaded.` }, { status: 500 });
  }

  // Waitlisted reservations belong to no party, so they have no banquet row.
  const [{ data: banquet }, { data: event }] = await Promise.all([
    reservation.banquet_id
      ? supabase
          .from('christmas_banquets')
          .select('event_date, doors_open, dinner_at, ends_at')
          .eq('id', reservation.banquet_id)
          .single()
      : Promise.resolve({ data: null }),
    supabase
      .from('christmas_events')
      .select('title, location')
      .eq('slug', CHRISTMAS_EVENT_SLUG)
      .single(),
  ]);

  if ((reservation.banquet_id && !banquet) || !event) {
    const saved = reservation.status === 'waitlisted' ? 'Your waitlist request was saved' : 'Your seats were saved';
    return NextResponse.json({ error: `${saved}, but event details could not be loaded.` }, { status: 500 });
  }

  if (result.outcome !== 'existing') {
    const emailResult = await sendChristmasReservationEmails({
      reservationId: reservation.id,
      confirmationCode: reservation.confirmation_code,
      status: reservation.status,
      contactName: reservation.contact_name,
      email: reservation.email,
      phone: reservation.phone,
      guestCount: reservation.guest_count,
      attendsChurchRegularly: reservation.attends_church_regularly,
      churchName: reservation.church_name,
      dietaryNotes: reservation.dietary_notes,
      accessibilityNotes: reservation.accessibility_notes,
      comments: reservation.comments,
      eventDate: banquet?.event_date ?? null,
      doorsOpen: banquet?.doors_open ?? null,
      dinnerAt: banquet?.dinner_at ?? null,
      endsAt: banquet?.ends_at ?? null,
      location: event.location,
    });

    const now = new Date().toISOString();
    await supabase
      .from('christmas_reservations')
      .update({
        admin_notification_status: emailResult.admin,
        guest_notification_status: emailResult.guest,
        admin_notified_at: emailResult.admin === 'sent' ? now : null,
        guest_notified_at: emailResult.guest === 'sent' ? now : null,
      })
      .eq('id', reservation.id);

    after(() => processChristmasDeliveries());
  }

  return NextResponse.json({
    success: true,
    outcome: result.outcome,
    reservation: {
      confirmationCode: reservation.confirmation_code,
      status: reservation.status,
      contactName: reservation.contact_name,
      guestCount: reservation.guest_count,
      eventDate: banquet?.event_date ?? null,
      doorsOpen: banquet?.doors_open ?? null,
      dinnerAt: banquet?.dinner_at ?? null,
      endsAt: banquet?.ends_at ?? null,
      location: event.location,
    },
  });
}
