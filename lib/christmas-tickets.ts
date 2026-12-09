import 'server-only';
import { createAdminClient } from '@/lib/supabase-admin';
import { validToken } from '@/lib/christmas-ticket-security';

export async function getChristmasTicket(token: string) {
  if (!validToken(token)) return null;
  const db = createAdminClient();
  const { data:t, error } = await db.from('christmas_tickets').select('*').eq('token',token).maybeSingle();
  if (error) throw new Error('Ticket service unavailable');
  if (!t || t.revoked_at) return null;
  const [{data:r,error:re},{data:b,error:be}] = await Promise.all([
    db.from('christmas_reservations').select('id,confirmation_code,contact_name,guest_count,banquet_id,status,approval_status,approval_version').eq('id',t.reservation_id).single(),
    db.from('christmas_banquets').select('id,event_date,doors_open,dinner_at,ends_at,active').eq('id',t.banquet_id).single(),
  ]);
  if (re || be) throw new Error('Ticket service unavailable');
  if (!r || !b || !b.active || r.status !== 'confirmed' || r.approval_status !== 'approved' || r.banquet_id !== t.banquet_id || r.guest_count !== t.guest_count || r.approval_version !== t.version) return null;
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if (b.event_date < today) return null;
  return { ticket:t, reservation:r, banquet:b };
}
