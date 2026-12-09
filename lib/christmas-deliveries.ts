import 'server-only';
import QRCode from 'qrcode';
import { Resend } from 'resend';
import { createAdminClient } from '@/lib/supabase-admin';
import { syncChristmasSignupToCrm } from '@/lib/christmas-crm';
import { getChristmasTicket } from '@/lib/christmas-tickets';
import { escapeTicketHtml as esc } from '@/lib/christmas-ticket-security';
import { formatBanquetDate, formatPartySchedule, CHRISTMAS_PARTY_PLACE } from '@/lib/christmas';

type Job = {id:string;reservation_id:string;kind:string;dedupe_key:string;payload:{ticketId?:string;attendanceId?:string};lease_id:string;attempts:number;first_attempt_at:string};
class ReviewRequired extends Error {}
async function deliver(job: Job): Promise<'sent'|'cancelled'> {
  const db=createAdminClient();
  const {data:r,error} = await db.from('christmas_reservations').select('*').eq('id',job.reservation_id).single();
  if (error || !r) throw new Error('Reservation unavailable');
  const {data:b,error:be} = r.banquet_id ? await db.from('christmas_banquets').select('*').eq('id',r.banquet_id).single() : {data:null,error:null};
  if (be || (r.status==='confirmed' && !b)) throw new Error('Party unavailable');
  if (job.kind==='registration') {
    if (!['confirmed','waitlisted'].includes(r.status)) return 'cancelled';
    await syncChristmasSignupToCrm({eventDate:b?.event_date??null,status:r.status,confirmationCode:r.confirmation_code,contactName:r.contact_name,email:r.email,phone:r.phone,guestCount:r.guest_count,notes:[`Regular church attendance: ${r.attends_church_regularly ? 'Yes' : 'No'}`,r.church_name,r.dietary_notes,r.accessibility_notes,r.comments].filter(Boolean).join(' | ')});
    return 'sent';
  }
  if (job.kind==='attendance') {
    const url=process.env.CRM_CHRISTMAS_ATTENDANCE_WEBHOOK_URL, secret=process.env.CRM_CHRISTMAS_ATTENDANCE_SECRET;
    if (!url || !secret) throw new Error('Attendance delivery not configured');
    const {data:a,error:ae}=await db.from('christmas_attendance').select('*').eq('id',job.payload.attendanceId).single();
    if (ae || !a || !r.crm_registration_id) throw new Error('Attendance mapping unavailable');
    const {data:party,error:pe}=await db.from('christmas_banquets').select('event_date').eq('id',a.banquet_id).single();
    if(pe || !party) throw new Error('Attendance party unavailable');
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${secret}`,'Idempotency-Key':a.id},body:JSON.stringify({eventId:a.id,crmRegistrationId:r.crm_registration_id,confirmationCode:r.confirmation_code,eventDate:party.event_date,guestsArrived:a.guests,checkedInAt:a.checked_in_at,staffEmail:a.staff_email}),signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error(`Attendance CRM returned ${response.status}`);
    return 'sent';
  }
  if (job.kind!=='ticket') throw new ReviewRequired('Unknown delivery type');
  const {data:t,error:te}=await db.from('christmas_tickets').select('token').eq('id',job.payload.ticketId).single();
  if(te) throw new Error('Ticket unavailable');
  if(!t || !await getChristmasTicket(t.token)) return 'cancelled';
  // Beyond the provider's dedupe window an ambiguous send requires deliberate staff review.
  if(Date.now()-Date.parse(job.first_attempt_at)>23*60*60*1000) throw new ReviewRequired('Email retry window elapsed; review delivery before resending');
  if(!process.env.RESEND_API_KEY || !process.env.RESERVATION_FROM_EMAIL) throw new Error('Ticket email not configured');
  const origin=process.env.NEXT_PUBLIC_SITE_URL;
  if(!origin || new URL(origin).protocol!=='https:') throw new Error('Ticket website URL must be configured with HTTPS');
  const ticketUrl=new URL(`/ticket/${t.token}`,origin).href;
  // Freeze the email payload before the first network send so retries use identical content.
  let frozen = (job.payload as Record<string,unknown>).email as {to:string;from:string;replyTo:string;subject:string;html:string;text:string;qr:string}|undefined;
  if(!frozen) {
    const date=formatBanquetDate(b.event_date), schedule=formatPartySchedule(b.doors_open,b.dinner_at);
    const qr=await QRCode.toBuffer(ticketUrl,{width:512,margin:4,errorCorrectionLevel:'M'});
    const text=`Your household is approved for the Citychurch Christmas Party.\n${r.contact_name}\n${date}\n${schedule}\n${CHRISTMAS_PARTY_PLACE}\n${r.guest_count} guests\nRegistration: ${r.confirmation_code}\nShow this ticket at the door: ${ticketUrl}`;
    frozen={to:r.email,from:process.env.RESERVATION_FROM_EMAIL,replyTo:process.env.RESERVATION_ADMIN_EMAIL??'donnie@citykid.me',subject:`Your Christmas party ticket · ${date}`,text,qr:qr.toString('base64'),html:`<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#241f1d"><p>CITYCHURCH CHRISTMAS PARTY</p><h1>Your household is approved!</h1><p>${esc(r.contact_name)} · ${r.guest_count} guests</p><p>${esc(date)}<br>${esc(schedule)}<br>${esc(CHRISTMAS_PARTY_PLACE)}</p><img src="cid:household-ticket" width="256" height="256" alt="Your household QR ticket"><p>Registration: <strong>${esc(r.confirmation_code)}</strong></p><p><a href="${esc(ticketUrl)}">Open your ticket</a></p><p>Bring this email, a screenshot, or a printed copy. This ticket covers everyone in your household reservation.</p></div>`};
    const {error:freezeError}=await db.from('christmas_delivery_jobs').update({payload:{...job.payload,email:frozen}}).eq('id',job.id).eq('lease_id',job.lease_id);
    if(freezeError) throw new Error('Could not prepare email');
  }
  const {qr,...email}=frozen;
  const {error:sendError}=await new Resend(process.env.RESEND_API_KEY).emails.send({...email,attachments:[{filename:'christmas-ticket.png',content:qr,contentId:'household-ticket'}]},{idempotencyKey:job.dedupe_key,signal:AbortSignal.timeout(10000)});
  if(sendError) throw new Error('Ticket email provider rejected delivery');
  return 'sent';
}
export async function processChristmasDeliveries() {
  const db=createAdminClient(); const started=Date.now(); let processed=0, failed=0;
  while(processed<4 && Date.now()-started<35000) {
    const {data,error}=await db.rpc('claim_christmas_delivery');
    if(error) { console.error('[Christmas delivery] Unable to claim jobs'); return {processed,failed:failed+1}; }
    const job=data?.[0] as Job|undefined; if(!job) break;
    try {
      const state=await deliver(job);
      const {error:saveError}=await db.from('christmas_delivery_jobs').update({state,sent_at:state==='sent'?new Date().toISOString():null,leased_until:null,last_error:null}).eq('id',job.id).eq('lease_id',job.lease_id);
      if(saveError) throw new Error('Delivery acknowledgement could not be saved');
    } catch(error) {
      failed++;
      const review=error instanceof ReviewRequired || job.attempts>=12;
      await db.from('christmas_delivery_jobs').update({state:review?'review':'pending',leased_until:null,available_at:new Date(Date.now()+Math.min(3600,30*2**job.attempts)*1000).toISOString(),last_error:error instanceof Error ? error.message : 'Delivery failed'}).eq('id',job.id).eq('lease_id',job.lease_id);
    }
    processed++;
  }
  return {processed,failed};
}
