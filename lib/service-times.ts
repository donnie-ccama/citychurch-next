/** Times and address shown on /visit and in the home page service times bar. */
export const CHURCH_ADDRESS = '205 S. Polk Street, Amarillo, TX 79101';

export const SUNDAY_TIMES = {
  breakfast: '9:30 AM',
  worshipEnglish: '10:30 AM',
  worshipSpanish: '12:30 PM',
};

export const serviceTimes = [
  `Sunday: Breakfast ${SUNDAY_TIMES.breakfast} · Worship ${SUNDAY_TIMES.worshipEnglish} (EN) / ${SUNDAY_TIMES.worshipSpanish} (ES)`,
  'Wednesday: Family Night — Dinner 5:30 PM · Groups 6:15 PM',
  'Mon–Thu: Volunteer — 9:00 AM to 5:00 PM',
];

export function mapUrl(address: string = CHURCH_ADDRESS): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
