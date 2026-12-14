import 'server-only';
import { createAdminClient } from '@/lib/supabase-admin';
import { validToken } from '@/lib/christmas-ticket-security';

export async function getChristmasRelease(token: string) {
  if (!validToken(token)) return null;
  const db = createAdminClient();
  const { data: r, error } = await db.from('christmas_reservations')
    .select('id,contact_name,guest_count,status,approval_status,banquet_id').eq('release_token', token).maybeSingle();
  if (error) throw new Error('Reservation service unavailable');
  if (!r) return null;
  const [{ data: b, error: be }, { count, error: ae }] = await Promise.all([
    r.banquet_id
      ? db.from('christmas_banquets').select('event_date,doors_open,dinner_at').eq('id', r.banquet_id).single()
      : Promise.resolve({ data: null, error: null }),
    db.from('christmas_attendance').select('id', { count: 'exact', head: true }).eq('reservation_id', r.id),
  ]);
  if (be || ae) throw new Error('Reservation service unavailable');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const open = r.status === 'confirmed' && !!b && b.event_date >= today;
  return { reservation: r, banquet: b, checkedIn: (count ?? 0) > 0, open };
}
