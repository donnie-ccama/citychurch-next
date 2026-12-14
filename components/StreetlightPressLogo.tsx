import { Manrope } from 'next/font/google';
import styles from './StreetlightPressLogo.module.css';

// "Press" uses Manrope ExtraBold, the Streetlight display font.
const manrope = Manrope({ subsets: ['latin'], weight: '800', display: 'swap' });

// The Streetlight Digital Press logo for the site header on the "Why Mama?" page.
// The logo files are copies of brand/lockups/combined/ in the streetlight-design-system repo.
export default function StreetlightPressLogo() {
  return (
    <span className={styles.lockup}>
      {/* eslint-disable-next-line @next/next/no-img-element -- an SVG logo needs no image optimization. */}
      <img
        className={styles.onLight}
        src="/why-mama/streetlight-digital-combined-horizontal.svg"
        alt="Streetlight Digital"
        width={895}
        height={164}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- an SVG logo needs no image optimization. */}
      <img
        className={styles.onDark}
        src="/why-mama/streetlight-digital-combined-horizontal-reversed.svg"
        alt="Streetlight Digital"
        width={895}
        height={164}
      />
      <span className={styles.divider} aria-hidden="true" />
      <span className={`${styles.press} ${manrope.className}`}>Press</span>
    </span>
  );
}
