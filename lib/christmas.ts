export const CHRISTMAS_EVENT_SLUG = 'christmas-2026';

export interface ChristmasEvent {
  id: string;
  slug: string;
  title: string;
  event_year: number;
  location: string;
  registration_open: boolean;
}

export interface ChristmasBanquet {
  id: string;
  event_id: string;
  event_date: string;
  doors_open: string;
  dinner_at: string;
  ends_at: string;
  display_order: number;
  seat_capacity: number;
  seats_reserved: number;
  active: boolean;
}

export interface ChristmasReservation {
  id: string;
  event_id: string;
  banquet_id: string | null;
  confirmation_code: string;
  contact_name: string;
  email: string;
  phone: string;
  guest_count: number;
  dietary_notes: string | null;
  accessibility_notes: string | null;
  comments: string | null;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  admin_notification_status: 'pending' | 'sent' | 'failed' | 'skipped';
  guest_notification_status: 'pending' | 'sent' | 'failed' | 'skipped';
  created_at: string;
  updated_at: string;
}

export interface ChristmasEventWithBanquets {
  event: ChristmasEvent;
  banquets: ChristmasBanquet[];
  usingPreviewData: boolean;
}

// Each party has 130 seats. One reservation uses guest_count seats.
export const CHRISTMAS_SEAT_CAPACITY = 130;

export function seatsAvailable(banquet: ChristmasBanquet): number {
  return Math.max(banquet.seat_capacity - banquet.seats_reserved, 0);
}

export function canSeat(banquet: ChristmasBanquet, guestCount: number): boolean {
  return seatsAvailable(banquet) >= guestCount;
}

export function formatBanquetDate(date: string, includeYear = true): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

export function formatBanquetTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(Date.UTC(2026, 0, 1, hours, minutes));
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export const CHRISTMAS_PARTY_NAME = 'Citychurch Christmas Party';
export const CHRISTMAS_PARTY_PLACE = 'Citychurch’s Cafe, 205 S. Polk St';
export const CHRISTMAS_PARTY_INVITE_LINE =
  'Everyone is invited. Space is limited, so reserve your place today!';
export const CHRISTMAS_PARTY_LAST_DATE = '2026-12-16';
export const CHRISTMAS_WAITLIST_PROMISE =
  'If seats open at either party because of cancellations or no-shows, we will notify families on the waitlist first come, first served.';

export function formatPartySchedule(doorsOpen: string, dinnerAt: string): string {
  return `Games & activities ${formatBanquetTime(doorsOpen)} · Dinner ${formatBanquetTime(dinnerAt)}`;
}

export function formatGamesStartLine(doorsOpen: string): string {
  return `Games and activities begin at ${formatBanquetTime(doorsOpen)}.`;
}

export function isChristmasPartySeason(todayIso: string): boolean {
  return todayIso <= CHRISTMAS_PARTY_LAST_DATE;
}
