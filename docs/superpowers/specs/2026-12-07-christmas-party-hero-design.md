# Christmas Party Hero and Party Details: Design

Date: 2026-12-07
Repository: `citychurch-next` (deploys to https://www.citykid.me on Vercel)
Base: `origin/main` at `dceb311`

## Intent

This week, the home page visitor is a family that needs to attend the Christmas parties.
The hero must make a child and a parent excited, and then send them to reserve a table.
Supporters ask what Citychurch does for the children. The party is the answer, so supporters get one small link.

## Goals

- G1: The home page hero promotes the Citychurch Christmas Party with a looping video of a gift that explodes with toys, desserts, and music.
- G2: The main action is "Reserve your table", which opens `/christmas`.
- G3: One small supporter link opens `/donate`.
- G4: Every place a family sees the party shows the same new details.

## Non-goals

- No change to the reservation rules, the table count, or the limit of eight guests.
- No change to the giving flow, Stripe, or the CRM sync.
- No rename of code identifiers, database tables, or the admin pages. "Banquet" stays in code.

## Anti-goals

- The hero must not look like a request for money.
- The page must not show an end time or a table size.
- The video must not play sound or slow the first paint of the page.

## Party details (source of truth)

- Name: Citychurch Christmas Party
- Dates: Tuesday, December 15, 2026 and Wednesday, December 16, 2026
- Time: Doors open at 6:00 PM. Dinner at 6:30 PM. No end time.
- Place: Citychurch's Cafe, 205 S. Polk St
<!-- ste-disable-next-line style/contraction -->
- Line, in the exact words of the owner: "Everyone's invited. Space is limited, so reserve your table today!"
- Free. Christmas games, crafts, cookie decorating, Christmas music, and amazing food. Every child leaves with a gift.

## Hero copy (approved in mockup)

- Eyebrow: "Free · Citychurch Christmas Party"
- Headline: "The biggest Christmas party for kids in Amarillo."
- Lede: "Games, crafts, cookie decorating, music, and amazing food. Every child leaves with a gift."
- Facts: "December 15 and 16 · Doors 6:00 PM · Dinner 6:30 PM" and "Citychurch's Cafe, 205 S. Polk St"
- Line: the owner line from "Party details".
- Main button: "Reserve your table" to `/christmas`
- Small link: "Help Citychurch celebrate with the children" to `/donate`

## Approaches

- A1, looping video (picked): a muted MP4 loops behind the copy. A still poster shows first. The owner picked this because motion gets the attention of a child fastest.
- A2, still image: faster and simpler, but less exciting. Not picked.
- A3, the existing Vimeo `HeroVideo` component: needs a Vimeo upload and a player script. Not picked, because a small local file is lighter.

## Design

### Hero

- A new component, `components/ChristmasPartyHero.tsx`, replaces `HolidayGivingHero` in `app/page.tsx`. `HolidayGivingHero.tsx` stays in the repository for use after the parties.
- Media: `public/videos/christmas-party-hero.mp4` and `.webm`, 16:9, no audio track, below 1.5 MB each. Poster: `public/images/christmas-party-hero.jpg`.
- The `<video>` uses `autoPlay muted loop playsInline preload="metadata"` and the poster. The poster uses `next/image` with `priority`.
- A short crossfade at the loop point hides the difference between the last frame and the first frame. The builder makes this in the video file with ffmpeg.
- With `prefers-reduced-motion: reduce`, the page shows only the poster.
- Desktop: copy on the left over a dark green scrim, gift on the right.
- Phone (below 768px): the media sits on top, cropped to the gift, and the copy sits below on solid dark green.
- Styles go in `app/globals.css` under a new `christmas-party-hero` prefix. Accent gold `#ffd34d`. Button red `#d92b2b`.
- The home page metadata description changes to describe the party.

### Party details

| Place | Change |
|---|---|
| `lib/seasonal-events.ts` | Titles to "Citychurch Christmas Party". Time "Doors 6:00 PM · Dinner 6:30 PM". `sortTime` `18:00`. Location "Citychurch's Cafe, 205 S. Polk St". New description and details from the party list. Category `Christmas`. |
| `app/christmas/page.tsx` | Metadata, headline area, and schedule strip use the new name, times, and place. Remove the end time, the "15 family tables" text, and the table size. Add the line. |
| `components/ChristmasReservationForm.tsx` | Labels say "Party", not "Banquet". Remove the "up to eight guests" sentence. Keep the limit in the guest field. |
| `app/api/christmas/reservations/route.ts` | Error text no longer states the table size. Fallback times and location match the new details. |
| `lib/christmas-email.ts` | Name, times, and place match. No end time in the email. |
| `lib/christmas-data.ts` | Preview data: `doors_open` `18:00:00`, `dinner_at` `18:30:00`, new title and location. |
| `supabase/migrations/` | New migration sets `doors_open` and `dinner_at` for both `christmas-2026` rows and updates the event title and location. `ends_at` stays in the table and is not shown. |
| `app/donate/page.tsx`, `app/donate/thank-you/page.tsx` | "Christmas Banquet" to "Christmas Party". |
| `README.md` | Section name and details match. |

The admin pages keep the word "Banquet".

## Builder calls (not decided by the owner)

- The final gift image and video get one high-quality render before the build. The approved drafts are low quality.
- Category `Christmas` for the two calendar entries.
- `HolidayGivingHero` stays in the repository, unused.

## Open risk

- Families who reserved before this change received an email with 5:30 PM. The owner decides if they get a correction email. This design does not send one.

## Verification

- `npm test` and `npm run build` pass.
- The home page, `/christmas`, and `/events` show the new details on desktop and phone widths.
- A search of family-facing text finds no "5:30", "7:30", "eight", or "Banquet".
- A test reservation on a preview deploy shows the new details in the confirmation email.
