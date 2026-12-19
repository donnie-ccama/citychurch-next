import type { Metadata } from 'next';
import Link from 'next/link';
import { CHURCH_ADDRESS, mapUrl } from '@/lib/service-times';

const TITLE = 'A Christmas Invite from Pastor Donnie';
const DESCRIPTION =
  'Join us this Sunday, December 20. Christmas brunch at 10:00 AM in the Cafe, then worship at 10:30 AM.';

export const metadata: Metadata = {
  title: `${TITLE} — Citychurch`,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: 'https://www.citykid.me/christmas-invite',
    siteName: 'Citychurch Amarillo',
    images: [
      {
        url: '/images/christmas-invite-2026-share.jpg',
        width: 1080,
        height: 1350,
        alt: 'Pastor Donnie smiles beside a play button',
      },
    ],
    type: 'video.other',
  },
};

const schedule = [
  { time: '10:00 AM', text: 'Christmas brunch in the Cafe' },
  { time: '10:30 AM', text: 'Worship and a Christmas message' },
];

export default function ChristmasInvitePage() {
  return (
    <div style={{ backgroundColor: 'var(--taupe-950)', color: 'var(--taupe-50)', overflowX: 'hidden' }}>
      <section style={{ padding: '1rem 1rem clamp(2.5rem, 7vw, 4rem)', textAlign: 'center' }}>
        <p
          style={{
            marginBottom: '0.75rem',
            fontSize: '0.75rem',
            fontWeight: 750,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--taupe-300)',
          }}
        >
          This Sunday · December 20
        </p>
        {/* Width follows the screen height so the whole 9:16 frame fits under the sticky navbar. */}
        <video
          controls
          playsInline
          preload="metadata"
          poster="/images/christmas-invite-2026-poster.jpg"
          aria-label="Pastor Donnie's Christmas invite"
          style={{
            display: 'block',
            width: 'min(100%, calc((100svh - 73px - 3.5rem) * 9 / 16))',
            aspectRatio: '9 / 16',
            margin: '0 auto',
            borderRadius: '16px',
            backgroundColor: 'black',
            objectFit: 'contain',
          }}
        >
          <source src="/videos/christmas-invite-2026.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="/videos/christmas-invite-2026.vtt"
            srcLang="en"
            label="English"
          />
        </video>

        <div style={{ maxWidth: '560px', margin: '0 auto', paddingTop: 'clamp(2rem, 6vw, 3rem)' }}>
          <h1
            style={{
              marginBottom: '1rem',
              fontSize: 'clamp(2rem, 7vw, 3rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.045em',
              fontWeight: 850,
            }}
          >
            Join us for a Christmas brunch this Sunday.
          </h1>
          <p
            style={{
              marginBottom: '2rem',
              fontFamily: 'var(--font-source-serif), Georgia, serif',
              fontSize: 'clamp(1.05rem, 2.5vw, 1.2rem)',
              lineHeight: 1.65,
              color: 'var(--taupe-200)',
            }}
          >
            It is a super casual service around the tables. Bring your kids, eat some good food, and celebrate
            Christmas with us.
          </p>

          <ul
            style={{
              listStyle: 'none',
              margin: '0 0 1.5rem',
              padding: '1.25rem 1.5rem',
              borderRadius: '16px',
              backgroundColor: 'var(--taupe-900)',
              border: '1px solid var(--taupe-800)',
              textAlign: 'left',
              display: 'grid',
              gap: '0.85rem',
            }}
          >
            {schedule.map((item) => (
              <li key={item.time} style={{ display: 'flex', gap: '1rem' }}>
                <strong style={{ minWidth: '5.5rem' }}>{item.time}</strong>
                <span style={{ color: 'var(--taupe-200)' }}>{item.text}</span>
              </li>
            ))}
            <li style={{ display: 'flex', gap: '1rem' }}>
              <strong style={{ minWidth: '5.5rem' }}>Where</strong>
              <span style={{ color: 'var(--taupe-200)' }}>
                Citychurch Cafe, {CHURCH_ADDRESS}
              </span>
            </li>
          </ul>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}>
            <a
              href={mapUrl()}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '0.85rem 1.5rem',
                borderRadius: '999px',
                backgroundColor: 'var(--accent)',
                color: 'white',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Get directions
            </a>
            <Link
              href="/visit"
              style={{
                padding: '0.85rem 1.5rem',
                borderRadius: '999px',
                border: '1px solid var(--taupe-600)',
                color: 'var(--taupe-50)',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Plan your visit
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
