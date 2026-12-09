import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { christmasStaff } from '@/lib/christmas-staff';
import { getChristmasTicket } from '@/lib/christmas-tickets';
import { createAdminClient } from '@/lib/supabase-admin';
import { formatBanquetDate } from '@/lib/christmas';
import ChristmasCheckInForm from '@/components/ChristmasCheckInForm';
export const dynamic='force-dynamic';
export default async function CheckInTicket({params}:{params:Promise<{token:string}>}) {
  const {token}=await params; const staff=await christmasStaff();
  if(!staff) redirect(`/admin/login?redirect=${encodeURIComponent(`/check-in/${token}`)}`);
  const info=await getChristmasTicket(token);
  if(!info) return <main className="ticket-card"><h1>Ticket unavailable</h1><p>Do not admit from this ticket. Check the household’s registration with the registration team.</p><Link href="/check-in">Find a household</Link></main>;
  const selected=(await cookies()).get('christmas-party')?.value;
  const {reservation:r,banquet:b}=info;
  const {data:arrivals,error}=await createAdminClient().from('christmas_attendance').select('guests,checked_in_at,staff_email').eq('reservation_id',r.id).eq('banquet_id',b.id).order('checked_in_at');
  if(error) throw new Error('Attendance unavailable; no check-in submitted');
  const total=(arrivals??[]).reduce((n,a)=>n+a.guests,0);
  return <main className="ticket-card"><p className="ticket-eyebrow">Staff check-in · {formatBanquetDate(b.event_date,false)}</p><h1>{r.contact_name}</h1><p>Registration <strong>{r.confirmation_code}</strong></p><p>Approved household: <strong>{r.guest_count}</strong><br/>Already arrived: <strong>{total}</strong></p>
    {selected!==b.id?<><p className="ticket-warning">{selected?'Wrong party selected. This ticket belongs to the date shown above.':'Select the party you are staffing before checking in guests.'}</p><Link href={`/check-in?returnTo=${encodeURIComponent(`/check-in/${token}`)}`}>Choose party</Link></>:<ChristmasCheckInForm key={`${r.id}:${total}`} token={token} banquetId={b.id} total={total} approved={r.guest_count}/>}
    {(arrivals??[]).map((a,i)=><p key={i}>{a.guests} arrived at {new Date(a.checked_in_at).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'})} · {a.staff_email}</p>)}<Link href="/check-in">Find another household</Link>
  </main>;
}
