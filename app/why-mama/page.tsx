import type { Metadata } from 'next';
import Link from 'next/link';
import { Berkshire_Swash, Manrope, Newsreader } from 'next/font/google';
import './why-mama.css';

// The book's own fonts, from its DESIGN.md.
const display = Berkshire_Swash({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-wm-display',
});
const serif = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-wm-serif',
});
const caps = Manrope({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-wm-caps',
});

// The book is its own Vercel project. next.config.ts shows it at /why-mama/read.
const BOOK_URL = '/why-mama/read/index.html';
const ART = '/why-mama/read/art';

// The guide PDF has book art, so it lives in the private book project and comes through the rewrite.
const LISTENING_GUIDE: { href: string; details: string } | null = {
  href: '/why-mama/read/why-mama-listening-guide.pdf',
  details: 'PDF · 4 pages · 5.3 MB',
};

const QUESTIONS = [
  'Why did Mary and Joseph have to travel to Bethlehem?',
  'Where did Mary lay baby Jesus to sleep?',
  'Why did Mary and Joseph have to sleep in a place for animals?',
  'How did the shepherds feel when they first saw the angel?',
  'How did they feel after they saw baby Jesus?',
  'Why were the shepherds so excited?',
];

const FAMILY_LINKS = [
  {
    label: 'At Citychurch',
    title: 'Christmas at Citychurch',
    text: 'Celebrate with us this season. See the dates and save your place.',
    href: '/christmas',
    action: 'See Christmas events',
  },
  {
    label: 'Visit us',
    title: 'Plan your visit',
    text: 'Come as you are. See when we meet and what to expect.',
    href: '/visit',
    action: 'Plan your visit',
  },
];

const DESCRIPTION =
  'Why Mama? is an illustrated Christmas story from Citychurch. Read it free online, hear it read aloud, and talk about it together.';

export const metadata: Metadata = {
  title: 'Why Mama? The Story of the First Christmas — Citychurch',
  description: DESCRIPTION,
  openGraph: {
    title: 'Why Mama? The Story of the First Christmas',
    description: DESCRIPTION,
    url: 'https://www.citykid.me/why-mama',
    siteName: 'Citychurch Amarillo',
    images: [
      {
        url: `${ART}/sp002-1600.webp`,
        width: 1600,
        height: 900,
        alt: 'Mama tucks her little boy into bed beside a window on a snowy Christmas night.',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Why Mama? The Story of the First Christmas',
    description: DESCRIPTION,
    images: [`${ART}/sp002-1600.webp`],
  },
};

type ArtProps = {
  name: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className?: string;
  eager?: boolean;
};

// The book's art comes from the book's own deploy, in the 800 and 1600 sizes it already makes.
function Art({ name, alt, width, height, sizes, className, eager = false }: ArtProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the book deploy serves these, already sized, through a rewrite.
    <img
      src={`${ART}/${name}-1600.webp`}
      srcSet={`${ART}/${name}-800.webp 800w, ${ART}/${name}-1600.webp 1600w`}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 32 28" width="26" height="23" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M16 7Q11 3 4 4v17q7-1 12 3 5-4 12-3V4q-7-1-12 3v17M1 7v17q8-1.5 15 1 7-2.5 15-1V7" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />
    </svg>
  );
}

export default function WhyMamaPage() {
  return (
    <div className={`wm ${display.variable} ${serif.variable} ${caps.variable}`}>
      <section className="wm-hero" aria-labelledby="wm-title">
        <Art name="sp001-p001" alt="" width={800} height={900} sizes="100vw" className="wm-hero-sky" />
        <Art
          name="sp002"
          alt="Mama tucks her little boy into bed beside a window on a snowy Christmas night."
          width={1600}
          height={900}
          sizes="100vw"
          className="wm-hero-art"
          eager
        />
        <div className="wm-hero-title">
          <h1 id="wm-title" className="wm-title">
            <span>Why</span> <span>Mama?</span>
          </h1>
          <p className="wm-subtitle">The Story of the First Christmas</p>
        </div>
        <div className="wm-hero-actions">
          <div className="wm-actions-row">
            <a className="wm-pill" href={BOOK_URL}>
              <BookIcon />
              Read the book
            </a>
            <a className="wm-link-light" href="#guide">
              <DownloadIcon />
              Listening guide
            </a>
          </div>
          <p className="wm-hero-note">Free to read · No sign-in · Phone, tablet, laptop, or TV</p>
        </div>
      </section>

      <section id="guide" className="wm-paper wm-section" aria-labelledby="wm-guide-title">
        <div className="wm-wrap wm-split">
          <div className="wm-sheet wm-night" aria-hidden="true">
            <p className="wm-title">
              <span>Why Mama?</span>
            </p>
            <p className="wm-subtitle">Listening guide</p>
            <Art name="sp002" alt="" width={1600} height={900} sizes="340px" />
          </div>
          <div className="wm-guide-copy">
            <p className="wm-eyebrow">For parents</p>
            <h2 id="wm-guide-title" className="wm-h2">
              The listening guide
            </h2>
            <p className="wm-lede">
              Print it for your child after the story. They circle the right pictures, draw how the shepherds felt,
              and scan a code to read the book again.
            </p>
            {LISTENING_GUIDE ? (
              <>
                <p className="wm-meta">{LISTENING_GUIDE.details}</p>
                <a className="wm-pill wm-pill-night" href={LISTENING_GUIDE.href} download>
                  <DownloadIcon />
                  Download the guide
                </a>
              </>
            ) : (
              <p className="wm-meta">The guide is coming soon.</p>
            )}
          </div>
        </div>
      </section>

      <section className="wm-night wm-section" aria-labelledby="wm-how-title">
        <div className="wm-wrap">
          <div className="wm-center">
            <div className="wm-ornament" aria-hidden="true" />
            <h2 id="wm-how-title" className="wm-h2">
              Read it together
            </h2>
            <p className="wm-lede">The book is free and needs no account. Open it on any screen and read at your own pace.</p>
          </div>
          <div className="wm-features">
            <div className="wm-feature">
              <svg viewBox="0 0 32 28" width="32" height="28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                <path d="M16 7Q11 3 4 4v17q7-1 12 3 5-4 12-3V4q-7-1-12 3v17M1 7v17q8-1.5 15 1 7-2.5 15-1V7" />
              </svg>
              <h3>Open it anywhere</h3>
              <p>Phone, tablet, laptop, or TV. Nobody needs to sign in.</p>
            </div>
            <div className="wm-feature">
              <svg viewBox="0 0 26 26" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10h4l6-5v16l-6-5H3zM17 9.5q2 3.5 0 7M20 6.5q4.5 6.5 0 13" />
              </svg>
              <h3>Tap Read to me</h3>
              <p>Hear the whole story read aloud. Each word is underlined as it is spoken.</p>
            </div>
            <div className="wm-feature">
              <svg viewBox="0 0 26 26" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M2 9h11a3.5 3.5 0 1 0-3.5-3.5M5 13h15a3.5 3.5 0 1 0-3.5-3.5M2 17h11a3.5 3.5 0 1 1-3.5 3.5" />
              </svg>
              <h3>Turn motion off</h3>
              <p>Keep the pictures still if moving art is too much.</p>
            </div>
            <div className="wm-feature">
              <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                <path d="M6 3h12v18l-6-4.5L6 21z" />
              </svg>
              <h3>Come back later</h3>
              <p>The book remembers the last page you read.</p>
            </div>
          </div>
          <div className="wm-center-action">
            <a className="wm-pill" href={BOOK_URL}>
              <BookIcon />
              Read the book
            </a>
          </div>
        </div>
      </section>

      <section className="wm-paper wm-section" aria-labelledby="wm-questions-title">
        <div className="wm-wrap wm-split">
          <div className="wm-questions">
            <p className="wm-eyebrow">After the story</p>
            <h2 id="wm-questions-title" className="wm-h2">
              Now, you ask
              <br />
              <em>the questions.</em>
            </h2>
            <p className="wm-lede">
              The book ends with six questions. Ask them after you read, and let your child answer in their own words.
            </p>
            <ol>
              {QUESTIONS.map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ol>
          </div>
          <div className="wm-spots" aria-hidden="true">
            <Art name="sp020-p038" alt="" width={800} height={800} sizes="300px" />
            <Art name="sp020-p039" alt="" width={800} height={800} sizes="300px" />
          </div>
        </div>
      </section>

      <section className="wm-more" aria-labelledby="wm-more-title">
        <div className="wm-wrap">
          <h2 id="wm-more-title" className="wm-h2">
            More for your family
          </h2>
          <div className="wm-cards">
            {FAMILY_LINKS.map((item) => (
              <div key={item.href} className="wm-card">
                <p className="wm-eyebrow">{item.label}</p>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <Link className="wm-link" href={item.href}>
                  {item.action}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="wm-night wm-section wm-goodnight" aria-labelledby="wm-goodnight-title">
        <div className="wm-wrap wm-split">
          <Art
            name="sp021-p040"
            alt="The boy sleeps in his bed with the Christmas star outside his window."
            width={1600}
            height={1800}
            sizes="(max-width: 480px) 100vw, 420px"
          />
          <div className="wm-goodnight-copy">
            <h2 id="wm-goodnight-title">Goodnight.</h2>
            <p>Merry Christmas from all of us at Citychurch.</p>
            <a className="wm-link-light" href={BOOK_URL}>
              Read together again
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M6 18 18 6M6 6h12v12" />
              </svg>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
