# Christmas Party Hero Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The home page of https://www.citykid.me promotes the Citychurch Christmas Party with a looping gift video, and every family-facing place shows the new party details.

**Architecture:** One pure module, `lib/christmas.ts`, holds the party copy and the schedule formatter, so every page and the email read the same words. A new `ChristmasPartyHero` component replaces `HolidayGivingHero` on the home page until the parties end. One database migration moves the times and the place.

**Tech Stack:** Next.js 16.3.8, React 19, TypeScript, plain CSS in `app/globals.css`, Supabase Postgres, Resend, `node --test`, ffmpeg.

**Spec:** `docs/superpowers/specs/2026-12-07-christmas-party-hero-design.md`

## Global Constraints

- Work in `/Users/donnielane/citychurch-next` on branch `feat/christmas-party-hero`, cut from `origin/main` at `dceb311` or later.
- Name: `Citychurch Christmas Party`
- Dates: `2026-12-15` and `2026-12-16`
- Times: doors `18:00:00`, dinner `18:30:00`. Family-facing text never shows an end time.
- Place: `Citychurch's Cafe, 205 S. Polk St`
<!-- ste-disable-next-line style/contraction -->
- Invite line, exact: `Everyone's invited. Space is limited, so reserve your table today!` In JSX, write the apostrophe as `’`.
- Family-facing text never states a table size or a table count. The form keeps the limit of eight guests.
- Code identifiers, database table names, and admin pages keep the word "Banquet".
- No change to the giving flow, Stripe, or `lib/christmas-crm.ts`.
- Commit messages carry no AI attribution.
- Do not push, merge, or run a remote migration without a go-ahead from the owner.

## Review Focus

- R1: The date is after `2026-12-16`. The home page shows `HolidayGivingHero` again, not a party that ended. Test in Task 1, wiring in Task 7.
- R2: The browser blocks autoplay, for example iOS Low Power Mode. The poster stays, and no broken play control shows. Check in Task 7.
- R3: The visitor has `prefers-reduced-motion: reduce`. The page shows only the poster. Check in Task 7.
- R4: The code deploys before the migration. The form reads times from the database and shows 5:30 PM. Task 8 applies the migration before the merge.
- R5: The screen is 320px wide. The headline wraps and nothing overflows to the side. Check in Task 7.

---

### Task 1: Party copy and schedule in one module

**Files:**
- Change: `lib/christmas.ts`
- Create: `lib/christmas.test.ts`

**Interfaces:**
- Produces, all exported from `lib/christmas.ts`:
  - `CHRISTMAS_PARTY_NAME: string`, `CHRISTMAS_PARTY_PLACE: string`, `CHRISTMAS_PARTY_INVITE_LINE: string`
  - `CHRISTMAS_PARTY_LAST_DATE = '2026-12-16'`
  - `formatPartySchedule(doorsOpen: string, dinnerAt: string): string`
  - `isChristmasPartySeason(todayIso: string): boolean`

- [ ] **Step 1: Make the branch**

```bash
cd /Users/donnielane/citychurch-next && git fetch origin && git switch -c feat/christmas-party-hero origin/main
```

- [ ] **Step 2: Write the failing tests in `lib/christmas.test.ts`**

Follow the import style of `lib/seasonal-events.test.ts`.

```ts
test('the party copy matches the approved details', () => {
  assert.equal(CHRISTMAS_PARTY_NAME, 'Citychurch Christmas Party');
  assert.equal(CHRISTMAS_PARTY_PLACE, 'Citychurch’s Cafe, 205 S. Polk St');
  assert.match(CHRISTMAS_PARTY_INVITE_LINE, /Space is limited, so reserve your table today!$/);
});

test('the schedule shows doors and dinner and no end time', () => {
  assert.equal(formatPartySchedule('18:00:00', '18:30:00'), 'Doors 6:00 PM · Dinner 6:30 PM');
});

test('the party season ends after December 16', () => {
  assert.equal(isChristmasPartySeason('2026-12-07'), true);
  assert.equal(isChristmasPartySeason('2026-12-16'), true);
  assert.equal(isChristmasPartySeason('2026-12-17'), false);
});
```

- [ ] **Step 3: Run `npm test`. Expected: the three new tests fail on missing exports.**

- [ ] **Step 4: Add the exports to `lib/christmas.ts`**

`CHRISTMAS_PARTY_INVITE_LINE` holds the exact invite line from Global Constraints with `’`. `formatPartySchedule` uses the existing `formatBanquetTime`. `isChristmasPartySeason` compares ISO date strings.

- [ ] **Step 5: Run `npm test`. Expected: all tests pass.**

- [ ] **Step 6: Commit**

```bash
git add lib/christmas.ts lib/christmas.test.ts && git commit -m "feat(christmas): add party copy and schedule helpers"
```

### Task 2: Calendar entries

**Files:**
- Change: `lib/seasonal-events.ts` (the two `citychurch-christmas-banquet-*` entries, near lines 152 to 187)
- Change: `lib/seasonal-events.test.ts`

**Interfaces:**
- Consumes: `CHRISTMAS_PARTY_NAME`, `CHRISTMAS_PARTY_PLACE` from Task 1.

- [ ] **Step 1: Update the tests**

Every assertion that names `'Tuesday Night Christmas Banquet'` or `'Wednesday Night Christmas Banquet'` now expects `'Citychurch Christmas Party'`. The `endsWith('Night Christmas Banquet')` filters become `=== 'Citychurch Christmas Party'`. Rename the test titles that say "banquet". Add:

```ts
test('the Christmas party entries show the new time and place', () => {
  const parties = seasonEvents.filter((event) => event.title === 'Citychurch Christmas Party');
  assert.deepEqual(parties.map((event) => event.date), ['2026-12-15', '2026-12-16']);
  for (const party of parties) {
    assert.equal(party.time, 'Doors 6:00 PM · Dinner 6:30 PM');
    assert.equal(party.location, 'Citychurch’s Cafe, 205 S. Polk St');
    assert.equal(party.category, 'Christmas');
    assert.equal(party.actionLabel, 'Reserve your table');
    assert.doesNotMatch(party.description + party.details, /banquet|7:30/i);
  }
});
```

- [ ] **Step 2: Run `npm test`. Expected: the party tests fail.**

- [ ] **Step 3: Change both entries in `sourceEvents`**

Keep `sourceId`, `firstDate`, `href`, `recurrence`, and `featured`. Set `sortTime` to `'18:00'`. Use this copy for both entries:

- `description`: `Christmas games, crafts, cookie decorating, music, and amazing food. Every child leaves with a gift.`
- `details`: `The Citychurch Christmas Party is the biggest Christmas party for kids in Amarillo. Children play Christmas games, make crafts, decorate cookies, and enjoy Christmas music and amazing food. Every child leaves with a gift. Everything is free.` Then one space and the invite line.
- `image`: `/images/christmas-party-hero.jpg` (Task 6 makes this file). `imageAlt`: `A Christmas gift bursts open with toys, desserts, and music notes`.

- [ ] **Step 4: Run `npm test`. Expected: all tests pass.**

- [ ] **Step 5: Commit** with message `feat(events): rename the Christmas banquets to the Christmas party`.

### Task 3: Reservation page, form, API, and preview data

**Files:**
- Change: `app/christmas/page.tsx`
- Change: `components/ChristmasReservationForm.tsx` (lines near 218, 312, 319, 547)
- Change: `app/api/christmas/reservations/route.ts` (lines 79 and 97 to 100)
- Change: `lib/christmas-data.ts` (lines 14 to 39)

**Interfaces:**
- Consumes: the four copy exports and `formatPartySchedule` from Task 1.

- [ ] **Step 1: `app/christmas/page.tsx`**

- Metadata title: `Citychurch Christmas Party — Reserve Your Table`.
- Metadata descriptions: use the name, `December 15 or 16`, `Doors open at 6:00 PM`, `Dinner at 6:30 PM`. Remove "eight family members".
- Open Graph and Twitter images: `/images/christmas-party-hero.jpg`, alt from Task 2.
- Eyebrow `A Citychurch Christmas` becomes `Free · Citychurch Christmas Party`.
- Schedule strip: label `Party dates`. The schedule cell renders `formatPartySchedule(firstBanquet.doors_open, firstBanquet.dinner_at)`. The third cell, `One table · Up to 8 guests`, becomes label `Place` with `CHRISTMAS_PARTY_PLACE`.
- `Christmas Banquet RSVP` becomes `Christmas Party RSVP`.
- The paragraph that starts `Each banquet has 15 family tables` becomes the invite line.

- [ ] **Step 2: `components/ChristmasReservationForm.tsx`**

- The labels `Banquet` and `Banquet {banquet.display_order}` become `Party` and `Party {banquet.display_order}`.
- The time lines render `formatPartySchedule(banquet.doors_open, banquet.dinner_at)` and no end time.
- Delete the sentence `One reservation holds one table for your family, with seating for up to eight guests.` Keep the guest field limit.

- [ ] **Step 3: `app/api/christmas/reservations/route.ts`**

- Line 79 error text: `Please complete every required field.`
- Preview fallback: `doorsOpen: '18:00:00'`, `dinnerAt: '18:30:00'`, `location: CHRISTMAS_PARTY_PLACE`.

- [ ] **Step 4: `lib/christmas-data.ts`**

Preview event `title` is `CHRISTMAS_PARTY_NAME` and `location` is `CHRISTMAS_PARTY_PLACE`. Both preview rows use `doors_open: '18:00:00'` and `dinner_at: '18:30:00'`.

- [ ] **Step 5: Verify**

```bash
npm test && npm run build && git grep -n -E "5:30|7:30|eight|Up to 8|15 family|Ends " -- app/christmas components/ChristmasReservationForm.tsx app/api/christmas lib/christmas-data.ts
```

Expected: tests and build pass. The grep prints nothing.

- [ ] **Step 6: Commit** with message `feat(christmas): show the party name, times, and place on the reservation flow`.

### Task 4: Confirmation email

**Files:**
- Change: `lib/christmas-email.ts`

**Interfaces:**
- Consumes: `formatPartySchedule`, `CHRISTMAS_PARTY_NAME` from Task 1.

- [ ] **Step 1: Change the email text**

- `schedule` is `formatPartySchedule(input.doorsOpen, input.dinnerAt)`.
- Guest eyebrow `Citychurch Christmas Banquets` becomes `CHRISTMAS_PARTY_NAME`.
- `for your selected banquet` becomes `for your selected party`.
- Guest subjects say `Christmas party`, not `Christmas banquet`.
- The admin email keeps the row label `Banquet`.
- `endsAt` stays in `ReservationEmailInput`, unused in the text.

- [ ] **Step 2: Verify**

```bash
npm run build && git grep -n -i -E "Ends |banquets<|banquet waitlist|banquet reservation" -- lib/christmas-email.ts
```

Expected: the build passes. The grep prints nothing.

- [ ] **Step 3: Commit** with message `feat(christmas): match the confirmation email to the party details`.

### Task 5: Database migration, giving pages, README, home metadata

**Files:**
- Create: `supabase/migrations/20261207210000_christmas_party_times_and_place.sql`
- Change: `app/donate/page.tsx` (lines 10 and 19), `app/donate/thank-you/page.tsx` (line 73)
- Change: `README.md` (section `Christmas Banquet Reservations`, near line 176)
- Change: `app/page.tsx` (metadata description, line 21)

- [ ] **Step 1: Write the migration with exactly this SQL**

```sql
-- The 2026 Christmas parties open at 6:00 PM with dinner at 6:30 PM, in the cafe.
UPDATE public.christmas_banquets AS banquet
SET doors_open = time '18:00',
    dinner_at = time '18:30'
FROM public.christmas_events AS event
WHERE banquet.event_id = event.id
  AND event.slug = 'christmas-2026';

UPDATE public.christmas_events
SET title = 'Citychurch Christmas Party',
    location = 'Citychurch''s Cafe, 205 S. Polk St'
WHERE slug = 'christmas-2026';
```

`ends_at` stays at `19:30`. The column is `NOT NULL` and no family-facing text reads it.

- [ ] **Step 2: Giving pages**

Each `Christmas Banquet` becomes `Christmas Party`.

- [ ] **Step 3: README**

Rename the section to `Christmas Party Reservations`. State the new times and place. Keep the technical notes about tables, because the README is for staff.

- [ ] **Step 4: Home page metadata description**

`Citychurch Amarillo — Finding, feeding, and teaching children and families who are most vulnerable. Join the free Citychurch Christmas Party on December 15 or 16.`

- [ ] **Step 5: Run `npm run build`. Expected: pass.**

- [ ] **Step 6: Commit** with message `feat(christmas): move the party times and place in the database and copy`.

### Task 6: Hero video and poster files

**Files:**
- Create: `public/videos/christmas-party-hero.mp4`
- Create: `public/videos/christmas-party-hero.webm`
- Create: `public/images/christmas-party-hero.jpg`

**Interfaces:**
- Produces: the three paths above. The poster is the first frame of the video, so the change from poster to video has no jump.

The owner approved Higgsfield image job `14d6a7fc-70ce-4626-9136-aaf1c15be4ad` and video job `405c79f3-c32a-45e5-a0f7-d9d7709cafe7`. The video is 1280x720 and 5.04 seconds, with an audio track.

- [ ] **Step 1: Get the source video**

Upscale video job `405c79f3-c32a-45e5-a0f7-d9d7709cafe7` to 1080p with the Higgsfield `upscale_video` tool. Save the result as `/tmp/hero-src.mp4`. If the owner does not want to spend credits, use the 720p result of that job.

- [ ] **Step 2: Make the smooth loop with no audio**

This command passed a test on the 720p draft: 4.5 seconds, 765 KB.

```bash
ffmpeg -y -i /tmp/hero-src.mp4 -an -filter_complex "[0:v]trim=4.5:5,setpts=PTS-STARTPTS[tail];[0:v]trim=0:0.5,setpts=PTS-STARTPTS[head];[0:v]trim=0.5:4.5,setpts=PTS-STARTPTS[mid];[tail][head]xfade=transition=fade:duration=0.5:offset=0[x];[x][mid]concat=n=2:v=1[out]" -map "[out]" -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart public/videos/christmas-party-hero.mp4
```

- [ ] **Step 3: Make the WebM and the poster**

```bash
ffmpeg -y -i public/videos/christmas-party-hero.mp4 -c:v libvpx-vp9 -crf 34 -b:v 0 -an public/videos/christmas-party-hero.webm
```

```bash
ffmpeg -y -i public/videos/christmas-party-hero.mp4 -frames:v 1 -q:v 3 public/images/christmas-party-hero.jpg
```

- [ ] **Step 4: Verify**

```bash
ffprobe -v error -show_entries stream=codec_type,width,duration -of csv=p=0 public/videos/christmas-party-hero.mp4 && ls -la public/videos public/images/christmas-party-hero.jpg
```

Expected: one `video` stream, no `audio` stream, duration `4.5`, each video file below 1.5 MB. If a file is larger, increase `-crf` by 2 and run again.

- [ ] **Step 5: Commit** with message `feat(christmas): add the party hero video and poster`.

### Task 7: Hero component and home page

**Files:**
- Create: `components/ChristmasPartyHero.tsx`
- Change: `app/globals.css` (add a `christmas-party-hero` block after the `holiday-hero` block, which ends near line 2400)
- Change: `app/page.tsx` (lines 12 and 39 to 43)

**Interfaces:**
- Consumes: the copy exports and `isChristmasPartySeason` from Task 1, the media paths from Task 6, the existing `getCitychurchTodayIso`.
- Produces: `export default function ChristmasPartyHero()`, a server component with no props.

- [ ] **Step 1: Write `components/ChristmasPartyHero.tsx`**

Structure, top to bottom:

- `<section className="christmas-party-hero" aria-labelledby="christmas-party-hero-title">`
- Poster: `next/image`, `src="/images/christmas-party-hero.jpg"`, `fill`, `priority`, `sizes="100vw"`, alt from Task 2, class `christmas-party-hero-poster`.
- Video: `<video className="christmas-party-hero-video" autoPlay muted loop playsInline preload="metadata" poster="/images/christmas-party-hero.jpg" aria-hidden="true">` with a WebM `<source>` first and an MP4 `<source>` second. No `controls`.
- Scrim: `<div className="christmas-party-hero-scrim" aria-hidden="true" />`
- Copy block, in this order and with this exact text:
  - Eyebrow: `Free · Citychurch Christmas Party`
  - `<h1 id="christmas-party-hero-title">`: `The biggest Christmas party for kids in ` then `<span className="christmas-party-hero-accent">Amarillo.</span>`
  - Lede: `Games, crafts, cookie decorating, music, and amazing food. Every child leaves with a gift.`
  - Facts line 1: `December 15 and 16 · Doors 6:00 PM · Dinner 6:30 PM`
  - Facts line 2: `CHRISTMAS_PARTY_PLACE`
  - Invite line: `CHRISTMAS_PARTY_INVITE_LINE`
  - Main button: `<Link href="/christmas" className="christmas-party-hero-cta">Reserve your table</Link>`
  - Small link: `<Link href="/donate" className="christmas-party-hero-give">Help Citychurch celebrate with the children <span aria-hidden="true">→</span></Link>`

- [ ] **Step 2: Write the styles**

Copy the layout pattern of `.holiday-hero`. Values the spec fixes:

- Scrim, desktop: `linear-gradient(90deg, rgba(4,30,18,.92) 0%, rgba(4,30,18,.75) 38%, rgba(4,30,18,0) 62%)`.
- Accent and eyebrow background `#ffd34d` with dark text. Button background `#d92b2b` with white text, pill shape, and a visible `:focus-visible` outline.
- The video and the poster fill the section with `object-fit: cover` and `object-position: right center`. The video sits above the poster.
- `@media (max-width: 767px)`: the media becomes a block on top with `aspect-ratio: 4 / 3` and `object-position: 85% center`. The scrim is hidden. The copy sits below on solid `rgb(4,30,18)`.
- `@media (prefers-reduced-motion: reduce)`: `.christmas-party-hero-video { display: none; }`

- [ ] **Step 3: Use the hero on the home page**

In `app/page.tsx`, import `ChristmasPartyHero` and `isChristmasPartySeason`. Replace `<HolidayGivingHero />` with:

```tsx
{isChristmasPartySeason(todayIso) ? <ChristmasPartyHero /> : <HolidayGivingHero />}
```

Replace the comment above it with one line: `// Party hero through December 16, then the giving hero returns.`

- [ ] **Step 4: Verify in the browser**

Run `npm run dev` and open `http://localhost:3000`. Check each item:

- 1440px wide: copy on the left, gift on the right, the video loops with no visible jump and no sound.
- 375px and 320px wide: gift on top, copy below, no sideways scroll. (R5)
- With reduced motion emulated: only the poster shows. (R3)
- With the `<video>` paused in DevTools: no play control shows and the hero still looks complete. (R2)
- `Reserve your table` opens `/christmas`. The small link opens `/donate`.
- `/christmas` and `/events` show the new name, times, and place.

- [ ] **Step 5: Run `npm test && npm run lint && npm run build`. Expected: all pass.**

- [ ] **Step 6: Commit** with message `feat(home): promote the Christmas party in the hero`.

### Task 8: Release

Each step here needs a go-ahead from the owner.

- [ ] **Step 1: Push the branch and open a pull request against `main`.** Vercel makes a preview deploy.

- [ ] **Step 2: Check the preview deploy** with the list from Task 7 Step 4.

- [ ] **Step 3: Apply the migration before the merge (R4)**

The Supabase project is `citychurch-web` (`oykedxzykofrjvkbdckz`). Confirm that target first.

```bash
supabase db push --linked --project-ref oykedxzykofrjvkbdckz --dry-run
```

Expected: the dry run lists only `20261207210000_christmas_party_times_and_place.sql`. Then run the same command without `--dry-run`.

- [ ] **Step 4: Verify the database**

```sql
SELECT e.title, e.location, b.event_date, b.doors_open, b.dinner_at
FROM public.christmas_banquets b JOIN public.christmas_events e ON e.id = b.event_id
WHERE e.slug = 'christmas-2026' ORDER BY b.event_date;
```

Expected: two rows, `Citychurch Christmas Party`, the new place, `18:00:00`, `18:30:00`.

- [ ] **Step 5: Merge the pull request.** Open https://www.citykid.me and check the hero, `/christmas`, and `/events`.

- [ ] **Step 6: Make one test reservation with a staff email.** Confirm that the email shows the new name, times, and place, and no end time. Cancel it on the admin page.

- [ ] **Step 7: Owner decision.** Families who reserved before this change have an email that says 5:30 PM. The owner decides if they get a correction. This plan does not send one.
