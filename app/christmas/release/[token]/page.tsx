import Link from 'next/link';
import type { Metadata } from 'next';
import { getChristmasRelease } from '@/lib/christmas-release';
import { CHRISTMAS_PARTY_NAME, CHRISTMAS_PARTY_PLACE, formatBanquetDate, formatPartySchedule } from '@/lib/christmas';
import { releaseChristmasSeats } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Christmas party reservation | Citychurch',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function ChristmasReleasePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await getChristmasRelease(token);
  if (!info) {
    return <div className="ticket-card"><h1>Link unavailable</h1><p>We could not find this reservation. Call <a href="tel:+18063710089">(806) 371-0089</a> or use the <Link href="/contact">contact page</Link> and we will help.</p></div>;
  }
  const { reservation: r, banquet: b, checkedIn, open } = info;
  if (r.status === 'cancelled') {
    return <div className="ticket-card"><p className="ticket-eyebrow">{CHRISTMAS_PARTY_NAME}</p><h1>These seats are released</h1><p>This reservation is cancelled. The seats can now go to a family on the waitlist.</p><p>Merry Christmas from all of us at Citychurch!</p></div>;
  }
  if (checkedIn) {
    return <div className="ticket-card"><p className="ticket-eyebrow">{CHRISTMAS_PARTY_NAME}</p><h1>You are checked in</h1><p>Your family is already at the party. Enjoy the night!</p></div>;
  }
  if (!open || !b) {
    return <div className="ticket-card"><p className="ticket-eyebrow">{CHRISTMAS_PARTY_NAME}</p><h1>This link is closed</h1><p>This reservation cannot change online. Call <a href="tel:+18063710089">(806) 371-0089</a> or use the <Link href="/contact">contact page</Link> and we will help.</p></div>;
  }
  const approved = r.approval_status === 'approved';
  const seats = `${r.guest_count} ${r.guest_count === 1 ? 'seat' : 'seats'}`;
  return <div className="ticket-card">
    <p className="ticket-eyebrow">{CHRISTMAS_PARTY_NAME}</p>
    <h1>Plans changed?</h1>
    <h2>{r.contact_name}</h2>
    <p>{formatBanquetDate(b.event_date)}<br />{formatPartySchedule(b.doors_open, b.dinner_at)}<br />{CHRISTMAS_PARTY_PLACE}</p>
    <p><strong>{seats} reserved</strong></p>
    <p>If your family no longer plans to come, release your seats so a family on the waitlist can come.{approved && ' Your E-ticket will stop working.'}</p>
    <form action={releaseChristmasSeats.bind(null, token)}>
      <button type="submit" className="pill-button pill-button-accent release-button">Release my {seats}</button>
    </form>
    {approved && <p>Still coming? You do not need to do anything. Bring your E-ticket and we will see you there!</p>}
  </div>;
}
