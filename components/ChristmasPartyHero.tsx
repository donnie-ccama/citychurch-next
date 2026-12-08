import Image from 'next/image';
import Link from 'next/link';
import { CHRISTMAS_PARTY_INVITE_LINE, CHRISTMAS_PARTY_PLACE } from '@/lib/christmas';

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
      <video
        className="christmas-party-hero-video"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/images/christmas-party-hero.jpg"
        aria-hidden="true"
      >
        <source src="/videos/christmas-party-hero.webm" type="video/webm" />
        <source src="/videos/christmas-party-hero.mp4" type="video/mp4" />
      </video>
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
            December 15 and 16 · Doors 6:00 PM · Dinner 6:30 PM
            <br />
            {CHRISTMAS_PARTY_PLACE}
          </p>
          <p className="christmas-party-hero-invite">{CHRISTMAS_PARTY_INVITE_LINE}</p>
          <div className="christmas-party-hero-actions">
            <Link href="/christmas" className="christmas-party-hero-cta">
              Reserve your table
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
