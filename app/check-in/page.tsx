import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { christmasStaff } from '@/lib/christmas-staff';
import { createAdminClient } from '@/lib/supabase-admin';
import { formatBanquetDate } from '@/lib/christmas';
import { selectCheckInParty, resendTicket } from './actions';
import DeliveryQueue from '@/components/DeliveryQueue';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/react/select';
export const dynamic='force-dynamic';
export default async function CheckInHome({searchParams}:{searchParams:Promise<{q?:string;returnTo?:string}>}) {
  const staff=await christmasStaff();if(!staff) redirect('/admin/login?redirect=/check-in');
  const db=createAdminClient(); const params=await searchParams;
  const selected=(await cookies()).get('christmas-party')?.value;
  const {data:parties,error}=await db.from('christmas_banquets').select('id,event_date').eq('active',true).order('event_date');
  if(error) throw new Error('Party list unavailable');
  const q=(params.q??'').replace(/[^\p{L}\p{N} @.+-]/gu,'').trim().slice(0,80);
  const results=q.length>=3&&selected?await db.from('christmas_reservations').select('id,contact_name,confirmation_code,guest_count,approval_status,status').eq('banquet_id',selected).or(`contact_name.ilike.%${q}%,confirmation_code.ilike.%${q}%,phone.ilike.%${q}%`).limit(25):null;
  if(results?.error) throw new Error('Household search unavailable');
  const ids=(results?.data??[]).map(r=>r.id);
  const {data:tickets,error:te}=ids.length?await db.from('christmas_tickets').select('id,reservation_id,token,guest_count').in('reservation_id',ids).is('revoked_at',null):{data:[],error:null};
  if(te) throw new Error('Tickets unavailable');
  const {data:jobs}=staff.admin?await db.from('christmas_delivery_jobs').select('id,kind,state,last_error,attempts').in('state',['review','pending','processing']).order('created_at').limit(50):{data:[]};
  const partyItems=(parties??[]).map(p=>({value:p.id as string,label:formatBanquetDate(p.event_date)}));
  return <div className="ticket-card"><p className="ticket-eyebrow">Citychurch staff</p><h1>Christmas check-in</h1><p>Choose your party, then scan a ticket with your phone camera or find a household below.</p><form action={selectCheckInParty}>
      <Field>
        <FieldLabel>Party you are staffing</FieldLabel>
        <Select name="party" required placeholder="Choose a party" items={partyItems} defaultValue={partyItems.some(p=>p.value===selected)?selected:undefined}>
          <SelectTrigger><SelectValue /><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg></SelectTrigger>
          <SelectContent>{partyItems.map(p=><SelectItem key={p.value} value={p.value}>{p.label}<SelectItemIndicator /></SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <input type="hidden" name="returnTo" value={params.returnTo??'/check-in'}/><Button className="ticket-button" type="submit">Use this party</Button>
    </form>
    <form method="get">
      <Field>
        <FieldLabel>Find by name, registration number, or phone</FieldLabel>
        <Input name="q" defaultValue={params.q??''} minLength={3} maxLength={80} pattern=".{3,}" placeholder="At least 3 characters"/>
      </Field>
      <Button className="ticket-button" type="submit" disabled={!selected}>Find household</Button>
    </form>
    {q.length>=3&&results?.data?.length===0&&<p>No households found for this party.</p>}
    {(results?.data??[]).map(r=>{const t=tickets?.find(t=>t.reservation_id===r.id&&t.guest_count===r.guest_count);const usable=t&&r.status==='confirmed'&&r.approval_status==='approved';return <article key={r.id} className="ticket-result"><h2>{r.contact_name}</h2><p>{r.confirmation_code} · {r.guest_count} people · {r.approval_status}</p>{usable?<><Link className="ticket-button" href={`/check-in/${t.token}`}>Review & check in</Link>{staff.admin&&<form action={resendTicket}><input type="hidden" name="ticketId" value={t.id}/><input type="hidden" name="requestId" value={crypto.randomUUID()}/><Button type="submit" aria-label={`Resend household ticket for ${r.contact_name}, ${r.confirmation_code}`}>Resend household ticket</Button></form>}</>:<p>No active approved ticket. Refer to the registration team.</p>}</article>;})}
    {staff.admin&&<DeliveryQueue jobs={jobs??[]}/>}
    <p>Signed in as {staff.email}. Check-in requires an internet connection. If service is unavailable, use the staff backup roster.</p>
  </div>;
}
