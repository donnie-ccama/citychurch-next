# Citychurch — ...for the heart of the city.

The website for Citychurch Amarillo, a non-profit ministry that finds, feeds, and teaches children and families who are most vulnerable. Built with Next.js 16, Supabase, and Tailwind CSS v4.

**Live site:** [citychurch-next.vercel.app](https://citychurch-next.vercel.app)  
**Repository:** [github.com/donnie-ccama/citychurch-next](https://github.com/donnie-ccama/citychurch-next)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, React 19) |
| Styling | Tailwind CSS v4 + inline styles with CSS custom properties |
| Database | Supabase (PostgreSQL with Row-Level Security) |
| Donations | Stripe, embedded Checkout on `/donate` |
| Email list | Mailchimp (Audience ID: 4fed0cb6a0, Server: us21) |
| Sheets sync | Google Sheets API via googleapis (service account) |
| Hosting | Vercel |
| Language | TypeScript |
| Fonts | Inter (body), Source Serif 4 (editorial/accent) |

## Project Structure

```
citychurch-next/
├── app/                          # Next.js App Router pages
│   ├── page.tsx                  # Homepage
│   ├── visit/page.tsx            # First-time visitor landing page
│   ├── about/page.tsx            # Our Story
│   ├── ministries/page.tsx       # How We Help
│   ├── donate/page.tsx           # Give / Donate
│   ├── contact/page.tsx          # Get Involved
│   ├── blog/                     # Blog listing + [slug] detail pages (featured: Feeding the Greatest Hunger)
│   ├── sermons/page.tsx          # Sermon archive
│   ├── media/page.tsx            # Media gallery
│   ├── register/[slug]/page.tsx  # Event registration (dynamic)
│   ├── christmas/page.tsx        # Christmas banquet table reservations
│   ├── admin/                    # Admin dashboard (protected)
│   ├── api/                      # API routes
│   │   ├── visitors/route.ts     # Visitor sign-up form handler
│   │   ├── contact/route.ts      # Contact form handler
│   │   ├── subscribe/route.ts    # Email signup (Mailchimp + Supabase + Sheets)
│   │   ├── register/route.ts     # Event registration handler
│   │   ├── christmas/            # Capacity-safe Christmas reservations
│   │   └── blog-share/route.ts   # Blog social share logging (→ Google Sheets)
│   ├── layout.tsx                # Root layout (Navbar, Footer, ScrollReveal)
│   └── globals.css               # Tailwind v4 + custom CSS (taupe palette, dark mode)
│
├── components/                   # Shared React components
│   ├── Navbar.tsx                # Sticky nav with mobile hamburger
│   ├── Footer.tsx                # Site footer with links + email signup
│   ├── HeroImage.tsx             # Static hero image with gradient overlay (homepage)
│   ├── HeroVideo.tsx             # Vimeo background video hero (preserved, not active)
│   ├── DonateButton.tsx          # Links to the /donate giving page
│   ├── EmailSignup.tsx           # Mailchimp email list signup
│   ├── ContactForm.tsx           # Contact form (→ /api/contact)
│   ├── VisitorSignupForm.tsx     # Visitor sign-up form (→ /api/visitors)
│   ├── EventRegistrationForm.tsx # Event registration form (→ /api/register)
│   ├── EventCard.tsx             # Ministry event card with registration link
│   ├── BlogCard.tsx              # Blog post preview card
│   ├── BlogClient.tsx            # Blog listing client component with category filter
│   ├── SocialShare.tsx           # Social share buttons (Facebook, LinkedIn, Copy Link) + handle capture
│   ├── SermonCard.tsx            # Sermon card with video embed
│   ├── SectionHeader.tsx         # Reusable section label + title
│   ├── ImpactStats.tsx           # Impact metrics display
│   ├── ScrollReveal.tsx          # Intersection observer scroll animations
│   ├── ThemeToggle.tsx           # Light/dark mode toggle
│   ├── VideoEmbed.tsx            # Responsive video embed wrapper
│   ├── MediaClient.tsx           # Media gallery client component
│   └── AdminSidebar.tsx          # Admin navigation sidebar
│
├── lib/                          # Shared utilities
│   ├── supabase-browser.ts       # Client-side Supabase client
│   ├── supabase-server.ts        # Server-side Supabase client + demo data
│   ├── google-sheets.ts          # Google Sheets sync helper
│   ├── types.ts                  # TypeScript interfaces for all data models
│   └── useScrollReveal.ts        # Scroll reveal React hook
│
├── supabase/                     # Database schema & migrations
│   ├── schema.sql                # Base schema (blog_posts, sermons, events, media_items)
│   └── migrations/
│       ├── 20260311000000_initial_schema.sql  # Initial tables
│       └── 001_forms.sql                      # Form tables (visitors, contacts, subscribers, registrations)
│
└── public/                       # Static assets
    └── images/
        ├── web-hero-3-27-26.png  # Homepage hero image (1920×1080)
        ├── blog-01-feeding-the-greatest-hunger.jpg  # Featured image for first blog post
        ├── ministry-01.jpg       # Visit page gallery photos
        ├── ministry-02.jpg
        ├── ministry-03.jpg
        ├── ministry-04.jpg
        ├── ministry-05.jpg
        └── ministry-06.jpg
```

## Pages & Routes

| Route | Type | Description |
|---|---|---|
| `/` | Static | Homepage — hero image, visitor banner, mission, impact stats, events, stories, email signup |
| `/visit` | Static | First-time visitor landing page — what to expect, $2.50 callout, photo gallery, sign-up form, location |
| `/about` | Static | Our Story |
| `/ministries` | Static | How We Help — ministry event cards |
| `/donate` | Dynamic | Give — Christmas giving with embedded Stripe Checkout |
| `/contact` | Static | Get Involved — ways to connect, contact form, church info |
| `/blog` | Static | Blog listing — featured story + category filter grid |
| `/blog/[slug]` | SSG | Blog article — featured image, markdown body, social share, related posts |
| `/sermons` | Static | Sermon archive |
| `/media` | Static | Media gallery |
| `/register/[slug]` | SSG | Event registration (sunday-mornings, family-night, volunteer) |
| `/christmas` | Dynamic | Choose a Christmas banquet and reserve one family table |
| `/admin` | Static | Admin dashboard |
| `/admin/christmas` | Dynamic | Christmas capacity, guest list, notification status, and cancellations |
| `/api/visitors` | Dynamic | POST — visitor sign-up submissions |
| `/api/contact` | Dynamic | POST — contact form submissions |
| `/api/subscribe` | Dynamic | POST — email list signups |
| `/api/register` | Dynamic | POST — event registration submissions |
| `/api/blog-share` | Dynamic | POST — blog social share logging |

## Unified Form Architecture

All forms follow the same pattern:

```
User submits form → API route → Supabase (primary) + Google Sheets (sync) + Mailchimp (email signups only)
```

### Data Flow

| Form | API Route | Supabase Table | Sheets Tab | Mailchimp |
|---|---|---|---|---|
| Visitor sign-up | `/api/visitors` | `visitors` | Visitors | — |
| Contact form | `/api/contact` | `contacts` | Contacts | — |
| Email signup | `/api/subscribe` | `subscribers` | Subscribers | Yes |
| Event registration | `/api/register` | `registrations` | Registrations | — |
| Blog social share | `/api/blog-share` | — | Blog Shares | — |

### Google Sheets Sync

- Spreadsheet: [Citychurch Form Submissions](https://docs.google.com/spreadsheets/d/10Fm3rkvzCEn6bv6SNIyZFjjG-auLoVzpqP1pk0DLlEA/edit)
- Auth: GCP service account (`citychurch-sheets@citychurch-website-491521.iam.gserviceaccount.com`)
- The sync is non-blocking (fire-and-forget) — if Sheets is unavailable, form submission still succeeds via Supabase
- Shared helper: `lib/google-sheets.ts`

### Sheets Tab Columns

| Tab | Columns |
|---|---|
| Visitors | First Name, Last Name, Email, Phone, Visit Type, Date |
| Contacts | Name, Email, Message, Date |
| Subscribers | Email, First Name, Tag, Date |
| Registrations | Event, Name, Email, Phone, Number of People, Comments, Date |
| Blog Shares | Article Title, Article Slug, Platform, Social Handle, Date |

## Environment Variables

All variables are set on Vercel for Production and Development environments.

| Variable | Purpose | Where to find |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Supabase Dashboard → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public key | Supabase Dashboard → Settings → API |
| `MAILCHIMP_API_KEY` | Mailchimp API key | Mailchimp → Account → Extras → API keys |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Target Google Sheets spreadsheet | `10Fm3rkvzCEn6bv6SNIyZFjjG-auLoVzpqP1pk0DLlEA` |
| `GOOGLE_SHEETS_CLIENT_EMAIL` | GCP service account email | `citychurch-sheets@citychurch-website-491521.iam.gserviceaccount.com` |
| `GOOGLE_SHEETS_PRIVATE_KEY` | GCP service account private key | Downloaded JSON key file |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for atomic Christmas reservations | Supabase Dashboard → Settings → API |
| `RESEND_API_KEY` | Transactional reservation email | Resend / Vercel integration |
| `RESERVATION_FROM_EMAIL` | Verified sender for confirmations | Example: `Citychurch Christmas <reservations@citykid.me>` |
| `RESERVATION_ADMIN_EMAIL` | Staff reservation recipient | Defaults to `donnie@citykid.me` |
| `NEXT_PUBLIC_SITE_URL` | Canonical website URL used in admin email links | `https://www.citykid.me` |

## Christmas Party Reservations

The 2026 Citychurch Christmas Party runs December 15 and 16 at Citychurch’s Cafe,
205 S. Polk St. Doors open at 6:00 PM and dinner is at 6:30 PM. The times and place
are set by `20261207210000_christmas_party_times_and_place.sql`. The public pages show
no end time (`ends_at` stays at 19:30 because the column is required).

The `/christmas` flow lets a family choose December 15 or 16, 2026 and reserve one
full table for up to eight guests. Each party has 15 tables. The database function
in `20261005204610_christmas_banquet_reservations.sql` locks the selected banquet row
while it checks capacity and creates the reservation, preventing simultaneous requests
from overbooking a sixteenth table. The form also records whether the family regularly
attends a church and, when provided, the name of that church.

New reservations are stored in Supabase first, then confirmation emails are sent to
the family and `donnie@citykid.me`. The existing Registrations Google Sheets tab receives
a backup row. If email is unavailable, the reservation remains valid and the admin page
shows its notification status.

Production fails closed: if the Christmas tables or public event data are unavailable,
the live page shows an opening-soon message instead of a form backed by preview IDs.
Local development can still use the preview reservation flow.

### Christmas Reservation Release Checklist

The Supabase CLI project is `citychurch-web` (`oykedxzykofrjvkbdckz`). Always confirm
that exact target before any remote migration command.

1. Confirm the production Resend domain is verified and set `RESERVATION_FROM_EMAIL`
   and `RESERVATION_ADMIN_EMAIL` in Vercel. Redeploy so the server functions receive them.
2. Reconcile any schema changes that were previously applied outside migration history.
   On the current production database, `20260929000000` and `20260930000000` already
   match the live `dtk_access_requests` table and should be marked applied, not re-run:

   ```bash
   supabase migration repair --linked --project-ref oykedxzykofrjvkbdckz \
     --status applied 20260929000000 20260930000000
   ```
3. Run `supabase migration list --linked --project-ref oykedxzykofrjvkbdckz` and
   `supabase db push --linked --project-ref oykedxzykofrjvkbdckz --dry-run`.
   The final dry run must list only the Christmas banquet migration.
4. Apply the migration during the agreed release window, then verify the event seed,
   two banquet rows, 15-table capacity, RLS/grants, and both reservation functions.
5. Submit one controlled reservation with a designated test email, verify both emails
   and the Google Sheets backup, then cancel it through the admin page and confirm that
   capacity returns to 15 tables.

### Mailchimp Settings

- Audience: Citychurch Website Subscribers
- Audience ID: `4fed0cb6a0`
- Server: `us21`
- Tag for website signups: `website-signup-2026`

### Stripe Giving

- Stripe account: `citykid.online` (`acct_1S6ZsnITt6ZyhWML`), live mode only.
- `/donate` shows a giving form (one time or monthly, 1/2/4/10 children at $25 each, or a custom
  amount from $5 to $25,000). `POST /api/donate/checkout` creates an embedded Checkout Session and
  the form mounts it in place. Stripe returns the donor to `/donate/thank-you`.
- Stripe objects (not secrets, set in `lib/giving.ts`): product `prod_Va7nhJFpCkfekk`
  "Christmas for one child", prices `christmas_child_once` and `christmas_child_monthly`.
- Checkout branding (Settings → Branding): button and brand color `#c92324`, page background
  `#e9fbed`, font Inter. Upload the gold mark (`public/holiday/logo-gold-a.png`) as the icon.
- Vercel needs `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` from
  https://dashboard.stripe.com/apikeys. Without them the form shows "Online giving is not set up yet."
- Receipts: turn on "Successful payments" emails in Stripe Settings → Emails.

### GCP Service Account

- Project: `citychurch-website-491521`
- Service account: `citychurch-sheets@citychurch-website-491521.iam.gserviceaccount.com`
- Required API: Google Sheets API (enabled in GCP console)
- The service account must be shared as an Editor on the Citychurch Form Submissions spreadsheet

## Design System

### Color Palette (Taupe / Oatmeal)

Uses CSS custom properties with oklch values. Light and dark mode via `.dark` class on `<html>`.

- `--accent`: oklch(63% 0.2 360) — brand red from logo
- `--bg-primary`, `--bg-secondary`, `--bg-card`, `--bg-muted` — surface colors
- `--text-primary`, `--text-secondary`, `--text-muted` — text hierarchy
- `--border-color`, `--border-subtle` — borders

### Typography

- Body: Inter (system-ui fallback)
- Editorial: Source Serif 4 (Georgia fallback)
- Headings: Inter, weight 700-800, tight letter-spacing (-0.02em to -0.04em)

### Components

- Inputs: 0.875rem padding, 8px border-radius, bg-card background, accent border on focus
- Buttons: accent background, white text, 600 weight, 8px radius, opacity hover
- Cards: bg-card, 1px border, 12px radius, 2rem padding, card-hover class for lift effect
- Sections: 6rem/1.5rem padding (5rem for callouts), max-width 1000px/720px/520px
- Scroll animations: `.reveal` class + `.animate-in` via IntersectionObserver

### Styling Convention

All components use **inline styles with CSS custom properties** — not Tailwind utility classes in JSX. This is the established pattern throughout the entire codebase.

## Database Schema

### Content Tables (initial schema)

- `blog_posts` — title, slug, content, excerpt, category, author, featured_image, published
- `sermons` — title, speaker, series, sermon_date, video_url, description, featured
- `events` — title, event_date, event_time, description, location, registration_url, featured, active
- `media_items` — title, media_type, url, thumbnail_url, description

### Form Tables (001_forms.sql — deployed 2026-03-27)

- `visitors` — first_name, last_name, email, phone, visit_type, source
- `contacts` — name, email, message, source
- `subscribers` — email (unique), first_name, tag, source
- `registrations` — event_slug, event_title, name, email, phone, num_people, comments, source

All form tables have:
- UUID primary key
- `created_at` timestamp
- RLS: anonymous inserts, authenticated reads
- Indexes on email and created_at

## Running Locally

```bash
npm install
npm run dev       # Starts dev server on port 5000
npm run build     # Production build
npm run start     # Production server on port 5000
```

Without Supabase env vars, the app falls back to demo data defined in `lib/supabase-server.ts`.

## Deployment

Hosted on Vercel. Every push to `main` triggers an automatic deployment.

- Vercel project: `donnies-projects-02859c02/citychurch-next`
- Production URL: [citychurch-next.vercel.app](https://citychurch-next.vercel.app)
- Domain: Will be pointed from Squarespace when ready to launch

## Pending Tasks

- [x] Run `supabase/migrations/001_forms.sql` against Supabase database (completed 2026-03-27)
- [x] Replace photo placeholders on /visit page with real ministry photos (completed 2026-03-27)
- [x] Add first blog post: "Feeding the Greatest Hunger" by Donnie Lane Jr. (completed 2026-03-27)
- [x] Add featured image for first blog post (completed 2026-03-27)
- [x] Wire up social share buttons with handle capture + Google Sheets logging (completed 2026-03-27)
- [ ] Replace demo data in `lib/supabase-server.ts` with live Supabase queries
- [ ] Update real impact numbers in ImpactStats component
- [ ] Add real ministry photos to event cards
- [ ] Replace remaining two placeholder blog posts with real articles
- [ ] Point production domain from Squarespace to Vercel
