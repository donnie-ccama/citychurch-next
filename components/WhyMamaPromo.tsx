import Link from 'next/link';
import { Berkshire_Swash, Manrope, Newsreader } from 'next/font/google';
import './WhyMamaPromo.css';

// The book's own fonts, the same ones the /why-mama page uses.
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

// Book page 1 (SP001): Mama holds Jarvis while he looks up at the Christmas star.
// The private book project serves the files. The /why-mama/read rewrite in next.config.ts brings them here.
const ART = '/why-mama/read/promo/sp001-mama';

/**
 * WhyMamaPromo — the homepage band for the free "Why Mama?" book.
 * The book's page 1 painting fills the band. The copy uses the book's type, colors, and first question.
 */
export default function WhyMamaPromo() {
  return (
    <section
      className={`wmp ${display.variable} ${serif.variable} ${caps.variable}`}
      aria-labelledby="wmp-title"
    >
      <div className="wmp-bg">
        <div className="wmp-scene">
          {/* eslint-disable-next-line @next/next/no-img-element -- the webp files are already sized. The band crops them with CSS. */}
          <img
            src={`${ART}-1800.webp`}
            srcSet={`${ART}-1200.webp 1200w, ${ART}-1800.webp 1800w`}
            sizes="(max-width: 899px) 120vw, 80vw"
            width={1800}
            height={1607}
            alt="Mama holds her little boy close. He looks up at the Christmas star through the window."
            loading="lazy"
            decoding="async"
          />
          {/* Snow in the window only. A mask of the sky keeps it off Mama, Jarvis, and the room. */}
          <div className="wmp-snow wmp-snow-window" aria-hidden="true" />
        </div>
      </div>
      {/* Snow in the night sky beyond the painting, under the copy. */}
      <div className="wmp-snow wmp-snow-sky" aria-hidden="true" />
      <div className="wmp-scrim" aria-hidden="true" />

      <div className="wmp-layout">
        <div className="wmp-copy">
          <p className="wmp-eyebrow">
            <span className="wmp-new">New</span> A free Christmas book from Citychurch
          </p>
          <h2 id="wmp-title" className="wmp-title">
            <span>Why</span> <span>Mama?</span>
          </h2>
          <p className="wmp-subtitle">The Story of the First Christmas</p>

          <p className="wmp-question">
            <span aria-hidden="true">“</span>Mama, why was Jesus born in Bethlehem?<span aria-hidden="true">”</span>
          </p>
          <p className="wmp-lede">
            Mama answers with the story of the first Christmas. Read it with your child, or tap Read to me and
            listen together.
          </p>

          <Link className="wmp-pill" href="/why-mama">
            <svg
              viewBox="0 0 32 28"
              width="26"
              height="23"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            >
              <path d="M16 7Q11 3 4 4v17q7-1 12 3 5-4 12-3V4q-7-1-12 3v17M1 7v17q8-1.5 15 1 7-2.5 15-1V7" />
            </svg>
            Read the free book
          </Link>

          <ul className="wmp-facts">
            <li>
              <svg viewBox="0 0 26 26" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10h4l6-5v16l-6-5H3zM17 9.5q2 3.5 0 7M20 6.5q4.5 6.5 0 13" />
              </svg>
              Read to me
            </li>
            <li>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="M3 5h18v11H3zM8 20h8M12 16v4" />
              </svg>
              Phone, tablet, or TV
            </li>
            <li>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
                <path d="M12 2l1.6 6.9L20 12l-6.4 3.1L12 22l-1.6-6.9L4 12l6.4-3.1z" />
              </svg>
              No sign-in
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
