import Link from 'next/link';
import { CHURCH_ADDRESS, SUNDAY_TIMES, mapUrl } from '@/lib/service-times';

export default function ServiceTimesBar() {
  return (
    <div className="service-times-bar">
      <p>
        <strong>Sunday</strong> Breakfast {SUNDAY_TIMES.breakfast} · Worship {SUNDAY_TIMES.worshipEnglish} (EN) /{' '}
        {SUNDAY_TIMES.worshipSpanish} (ES)
      </p>
      <a href={mapUrl()}>{CHURCH_ADDRESS}</a>
      <Link href="/visit">Plan Your Visit</Link>
    </div>
  );
}
