import 'server-only';

import { createServerClient } from '@/lib/supabase-server';
import {
  CHRISTMAS_EVENT_SLUG,
  CHRISTMAS_PARTY_NAME,
  CHRISTMAS_PARTY_PLACE,
  type ChristmasBanquet,
  type ChristmasEvent,
  type ChristmasEventWithBanquets,
} from '@/lib/christmas';

const previewEvent: ChristmasEvent = {
  id: '00000000-0000-4000-8000-000000002026',
  slug: CHRISTMAS_EVENT_SLUG,
  title: CHRISTMAS_PARTY_NAME,
  event_year: 2026,
  location: CHRISTMAS_PARTY_PLACE,
  registration_open: true,
};

export const previewBanquets: ChristmasBanquet[] = [
  {
    id: '00000000-0000-4000-8000-000000000015',
    event_id: previewEvent.id,
    event_date: '2026-12-15',
    doors_open: '18:00:00',
    dinner_at: '18:30:00',
    ends_at: '19:30:00',
    display_order: 1,
    seat_capacity: 130,
    seats_reserved: 0,
    active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000016',
    event_id: previewEvent.id,
    event_date: '2026-12-16',
    doors_open: '18:00:00',
    dinner_at: '18:30:00',
    ends_at: '19:30:00',
    display_order: 2,
    seat_capacity: 130,
    seats_reserved: 0,
    active: true,
  },
];

export async function getChristmasEventWithBanquets(): Promise<ChristmasEventWithBanquets> {
  try {
    const supabase = createServerClient();
    const { data: event, error: eventError } = await supabase
      .from('christmas_events')
      .select('id, slug, title, event_year, location, registration_open')
      .eq('slug', CHRISTMAS_EVENT_SLUG)
      .maybeSingle();

    if (eventError || !event) {
      return { event: previewEvent, banquets: previewBanquets, usingPreviewData: true };
    }

    const { data: banquets, error: banquetError } = await supabase
      .from('christmas_banquets')
      .select(
        'id, event_id, event_date, doors_open, dinner_at, ends_at, display_order, seat_capacity, seats_reserved, active'
      )
      .eq('event_id', event.id)
      .eq('active', true)
      .order('display_order');

    if (banquetError || !banquets || banquets.length === 0) {
      return { event: previewEvent, banquets: previewBanquets, usingPreviewData: true };
    }

    return {
      event: event as ChristmasEvent,
      banquets: banquets as ChristmasBanquet[],
      usingPreviewData: false,
    };
  } catch {
    return { event: previewEvent, banquets: previewBanquets, usingPreviewData: true };
  }
}
