import Link from 'next/link';
import QRCode from 'qrcode';
import { getChristmasTicket } from '@/lib/christmas-tickets';
import { christmasStaff } from '@/lib/christmas-staff';
import { CHRISTMAS_PARTY_PLACE, formatBanquetDate, formatPartySchedule } from '@/lib/christmas';
export const dynamic='force-dynamic';
export default async function TicketPage({params}:{params:Promise<{token:string}>}) {
  const {token}=await params;
  const info=await getChristmasTicket(token);
  if(!info) return <div className="ticket-card"><h1>Ticket unavailable</h1><p>This ticket may have expired or been replaced. Please contact Citychurch or ask a staff member at the door.</p><p>Call <a href="tel:+18063710089">(806) 371-0089</a> or use the <Link href="/contact">contact page</Link>.</p><Link href="/check-in">Staff check-in</Link></div>;
  const staff=await christmasStaff();
  const origin=process.env.NEXT_PUBLIC_SITE_URL;
  if(!origin) throw new Error('Ticket website URL not configured');
  const qr=await QRCode.toDataURL(new URL(`/ticket/${token}`,origin).href,{width:384,margin:4});
  const {reservation:r,banquet:b}=info;
  return <div className="ticket-card"><p className="ticket-eyebrow">Citychurch Christmas Party</p><h1>Your family’s ticket</h1><h2>{r.contact_name}</h2><p>{formatBanquetDate(b.event_date)}<br/>{formatPartySchedule(b.doors_open,b.dinner_at)}<br/>{CHRISTMAS_PARTY_PLACE}</p><p><strong>{r.guest_count} people in your household</strong></p>
    {/* A generated data URL is self-contained and does not expose the token to an image service. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={qr} width={288} height={288} alt="Scan this QR code at the door" style={{maxWidth:'100%',height:'auto',margin:'auto'}}/>
    <p>Registration <strong>{r.confirmation_code}</strong></p><p>Show this ticket at the door. A screenshot or printed copy works too.</p><Link className="ticket-button" href={`/check-in/${token}`}>{staff?'Check in this household':'Staff sign-in & check-in'}</Link>
  </div>;
}
