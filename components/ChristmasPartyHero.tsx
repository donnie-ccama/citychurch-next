import Image from 'next/image';
import Link from 'next/link';
import ChristmasPartyHeroVideo from '@/components/ChristmasPartyHeroVideo';
import { CHRISTMAS_PARTY_PLACE } from '@/lib/christmas';

export default function ChristmasPartyHero() {
  return (
    <section className="christmas-party-hero" aria-labelledby="christmas-party-hero-title">
      <Image
        className="christmas-party-hero-poster"
        src="/images/christmas-party-hero.jpg"
        alt="A Christmas gift bursts open with toys, desserts, and music notes"
        fill
        priority
        sizes="100vw"
      />
      <ChristmasPartyHeroVideo />
      <div className="christmas-party-hero-scrim" aria-hidden="true" />

      <div className="christmas-party-hero-layout">
        <div className="christmas-party-hero-copy">
          <p className="christmas-party-hero-eyebrow">Free · Citychurch Christmas Party</p>
          <h1 id="christmas-party-hero-title">
            The biggest Christmas party for kids in{' '}
            <span className="christmas-party-hero-accent">Amarillo.</span>
          </h1>
          <p className="christmas-party-hero-lede">
            Games, crafts, cookie decorating, music, and amazing food. Every child leaves with a gift.
          </p>
          <p className="christmas-party-hero-facts">
            December 15 and 16 · Games & activities 6:00 PM · Dinner 6:30 PM
            <br />
            {CHRISTMAS_PARTY_PLACE}
          </p>
          <p className="christmas-party-hero-invite">
            Both parties are full. If a seat opens, we will tell families on the waitlist, first come, first served.
          </p>
          <div className="christmas-party-hero-actions">
            <Link href="/christmas#reserve" className="christmas-party-hero-cta">
              Join the waitlist.
            </Link>
            <Link href="/donate" className="christmas-party-hero-give">
              Help Citychurch celebrate with the children <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
