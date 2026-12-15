import type { Metadata } from 'next';
import { Berkshire_Swash, Manrope, Newsreader } from 'next/font/google';
import { DecisionForm } from './decision-form';
import '../why-mama/why-mama.css';
import './decision.css';

// The same fonts as /why-mama, so this page looks like the book page.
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

const DESCRIPTION =
  'At Christmas, God gave us Jesus. Receive God’s gift of forgiveness, or ask the Pastor a question.';

export const metadata: Metadata = {
  title: 'The Best Gift — Citychurch',
  description: DESCRIPTION,
  openGraph: {
    title: 'The Best Gift',
    description: DESCRIPTION,
    url: 'https://www.citykid.me/jesus',
    siteName: 'Citychurch Amarillo',
    type: 'website',
  },
};

export default function JesusPage() {
  return (
    <div className={`wm ${display.variable} ${serif.variable} ${caps.variable}`}>
      <DecisionForm />
    </div>
  );
}
