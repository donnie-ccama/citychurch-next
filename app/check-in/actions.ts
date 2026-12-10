'use server';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { christmasStaff } from '@/lib/christmas-staff';
import { createAdminClient } from '@/lib/supabase-admin';
import { processChristmasDeliveries } from '@/lib/christmas-deliveries';
import { verifyChristmasCheckIn } from '@/lib/christmas-crm-integration';
import { validToken } from '@/lib/christmas-ticket-security';
export async function checkInHousehold(input:{token:string;banquetId:string;guests:number;expectedTotal:number;requestId:string}) {
  const staff=await christmasStaff();
  if(!staff) return {outcome:'unauthorized'};
  const { cookies } = await import('next/headers');
  if ((await cookies()).get('christmas-party')?.value !== input.banquetId) return {outcome:'wrong_party'};
  if(!validToken(input.token) || !Number.isInteger(input.guests) || !Number.isInteger(input.expectedTotal)
    || !/^[a-f0-9-]{36}$/.test(input.requestId) || !/^[a-f0-9-]{36}$/.test(input.banquetId)) return {outcome:'invalid_count'};
  try {
    if (!await verifyChristmasCheckIn(input.token)) return {outcome:'not_approved'};
  } catch { return {outcome:'unavailable'}; }
  const {data,error}=await createAdminClient().rpc('check_in_christmas_household',{
    p_token:input.token,p_banquet_id:input.banquetId,p_guests:input.guests,p_expected_total:input.expectedTotal,
    p_request_id:input.requestId,p_staff_id:staff.id,p_staff_email:staff.email,
  });
  if(error) return {outcome:'unavailable'};
  revalidatePath(`/check-in/${input.token}`);
  after(()=>processChristmasDeliveries());
  return data as {outcome:string;total?:number};
}
export async function resendTicket(form:FormData) {
  const staff=await christmasStaff();
  if(!staff?.admin) throw new Error('Administrator access required');
  const ticketId=String(form.get('ticketId')??'');
  const {error}=await createAdminClient().rpc('resend_christmas_ticket',{p_ticket_id:ticketId,p_request_id:String(form.get('requestId')??'')});
  if(error) throw new Error('Unable to queue ticket');
  after(()=>processChristmasDeliveries());
  revalidatePath('/check-in');
}
export async function selectCheckInParty(form:FormData) {
  const staff=await christmasStaff();
  if(!staff) throw new Error('Staff access required');
  const party=String(form.get('party')??'');
  const {data,error}=await createAdminClient().from('christmas_banquets').select('id').eq('id',party).eq('active',true).single();
  if(error||!data) throw new Error('Choose an active party');
  const {cookies}=await import('next/headers');
  (await cookies()).set('christmas-party',party,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:43200});
  const {safeReturnPath}=await import('@/lib/christmas-return-path');
  const {redirect}=await import('next/navigation');
  const returnTo=safeReturnPath(String(form.get('returnTo')??'/check-in'));
  redirect(returnTo.startsWith('/check-in')?returnTo:'/check-in');
}
