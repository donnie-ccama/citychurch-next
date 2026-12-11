# Christmas household tickets

Updated December 9, 2026. The website, Supabase database, Citychurch CRM and Resend implement one household ticket per approved party reservation.

## Staff operation

1. In **citychurch.citykid.me → Workflows**, open **Christmas Dec 15 Approvals** or **Christmas Dec 16 Approvals**. These views use the existing party guest records, not duplicate households.
2. Set **Christmas approval** to **Approved**. This approves all **Registered guests** in that website reservation. “Answered” is the existing RSVP state and does **not** mean approval.
3. Normally within one or two minutes, Citykid emails the household's QR ticket. Bulk approvals can take longer as the delivery queue drains. Repeated approval/sync does not send another ticket. Pending acknowledgment remains **“Your reservation is awaiting approval.”**
4. Staff open [check-in](https://www.citykid.me/check-in), sign in and select their party. A normal phone camera opens the guest's QR link; choose **Staff sign-in & check-in**, review the household, enter how many people arrived, and submit.
5. Partial arrivals count toward the household total. A stale second scan cannot admit additional people accidentally. Check-in is limited to the party's calendar day in America/Chicago.
6. **Christmas arrivals** in the CRM records each arrival, its guest, count, time and staff email. Each approval view includes the linked arrivals. Sum their **Guests arrived** values for attendance totals.
7. Set approval to **Revoked** or **Declined** to disable the ticket. Check-in verifies the current CRM decision before recording admission, even between scheduler runs.

Existing website administrators are authorized to check in and resend tickets. Additional door staff need a Supabase Auth account and inclusion in `CHRISTMAS_CHECKIN_EMAILS`; that allowlist grants check-in without donor/admin access. Both staff and admin allowlists fail closed. Administrators can inspect delivery jobs and resend active tickets at `/check-in`.

## Architecture and reliability

- Website registrations transactionally enqueue the existing **Christmas Banquet registration from sheet** CRM automation. The name is historical; the website calls its webhook directly.
- The automation matches/creates the existing person and household, updates the party assignment, and creates a meeting guest with a unique `websiteConfirmationCode`, registered household size and Pending approval. A duplicate confirmation code cannot create a second guest. The source template is [christmas-registration.ts.template](integrations/christmas-registration.ts.template); replace its two placeholders through a secure deployment process, never in Git.
- The protected minute scheduler reads all three Christmas guest lists, links legacy guest labels by exact confirmation-code suffix, synchronizes website entitlements, and applies current CRM approvals/revocations. Ambiguous matches fail for review.
- A reservation missing from CRM requeues its registration delivery after five minutes, with a maximum of twelve attempts before review. This recovers asynchronous workflow failures as well as missed initial registration delivery. Canceled reservations are not recreated.
- Party/count/status edits increment a website revision and invalidate the old ticket immediately. Reconciliation resets changed CRM entitlements to Pending, so staff must approve the changed reservation. Waitlisted families receive no tickets until assigned website capacity and subsequently approved.
- Staff can change **Registered guests** on the CRM guest. Within one or two minutes the scheduler copies the count to the website reservation, adjusts the party seats, and applies the current CRM approval to it. A staff count can go above the seat limit of a full party. The party then stays full on the website, and its capacity does not change. The reserved seats of a party equal the true head count of its confirmed reservations, with the capacity as the top limit. So registration opens again only when staff decreases or cancellations bring the true head count below the capacity. A new ticket with the new count goes out for an approved guest. The website keeps its own count, and writes it back to the CRM with a Pending approval, only when it refuses the staff count: the count is not 1 to 8, the count is below the arrivals already recorded, or the website reservation changed after the last sync.
- Approval callbacks remain available for a future event-driven optimization, but production does not rely on them. `CRM_CHRISTMAS_APPROVAL_SECRET` is optional and the endpoint rejects requests when unset. The old attendance-webhook settings are no longer required.
- Attendance is saved with its durable delivery job in one database transaction. The CRM guest ID is frozen at arrival time. Later party/guest reassignment cannot reroute queued attendance.
- Delivery creates a **Christmas arrival** using the website attendance UUID as its CRM primary key. On retry, the receiver reads and verifies the existing record. Concurrent retries and lost responses cannot increment attendance twice. A job is sent only after the CRM confirms the matching arrival record, rather than merely accepting an asynchronous workflow run.
- Queue leases recover interrupted workers. Failures back off and enter `review` after twelve attempts. Frozen email payloads use stable Resend idempotency keys; ambiguous retries older than 23 hours require review rather than risking a duplicate outside the provider's window.
- Opening a ticket URL is read-only. Staff must be signed in and explicitly submit to record attendance. Random opaque tokens contain no personal details; ticket pages have no-store, noindex and no-referrer headers. Never add third-party QR services or analytics to them.
- During a CRM outage, check-in fails closed with a retry message. Previously saved arrivals remain queued. There is no offline multi-phone admission mode; use a controlled roster and reconcile later if necessary.

## Production configuration

The existing Supabase service-role key and Resend sender/key are server-only. Required additional settings:

- `NEXT_PUBLIC_SITE_URL=https://www.citykid.me` — also used at build time, so changing it requires deployment.
- `CRM_CHRISTMAS_API_KEY` — a server-only key for the Citychurch workspace; the existing registration integration credential is reused. Rotate both consumers together.
- `CRM_CHRISTMAS_WEBHOOK_URL` and `CRM_CHRISTMAS_WEBHOOK_SECRET` — existing registration automation.
- `CRON_SECRET` — independent random bearer secret for `/api/christmas/deliveries`.
- `ADMIN_EMAILS` and optionally `CHRISTMAS_CHECKIN_EMAILS` — explicit authorized users.
- `RESERVATION_FROM_EMAIL`, `RESERVATION_ADMIN_EMAIL`, `RESEND_API_KEY` — existing verified sender and reply address.

`vercel.json` schedules the delivery/reconciliation endpoint every minute. Vercel supplies its bearer header. Immediate `after()` processing is an optimization; the scheduler is the recovery path. A reconciliation read outage does not stop the independent delivery worker. Network calls and reconciliation are bounded within the route's 60-second execution allowance.

Database migrations through `20261211000000_christmas_true_seat_count.sql` are required. Ticket, arrival and queue tables remain private with RLS and no anonymous/authenticated table privileges. Admission/approval functions are service-role only; server actions separately verify the current user's permissions. Do not apply unrelated pending migrations as part of a ticket-only release.

## Operational references

- CRM registration workflow: `06ca2776-2f80-4bc3-8768-c91f80325358`; deployed version `b36b953f-bed8-4a35-8c62-c79d2bdb8a10`.
- Dec 15 approval view: `a7c689f5-bf2a-4ec9-8b22-8b86d7b57cd1`.
- Dec 16 approval view: `98f57ceb-23ba-44a0-bafc-58219368e4ef`.
- Christmas arrival object: `4d2fd450-d4ac-4ce5-811f-ced19def3c61`.
- Supabase project: `oykedxzykofrjvkbdckz`.
- Vercel project: `citychurch-next`, team `donnies-projects-02859c02`.

Review `failed`/`missing` in scheduler results and errors in Vercel logs. For registration failures, inspect the completed/failed CRM workflow run; webhook acceptance alone is not completion. For queued arrivals, resolve the failure and reset only the affected job to pending without changing its attendance UUID or dedupe key. Before resending a ticket in review, check Resend delivery history. Never bulk approve existing families to repair missing emails.

## Verification

`npm test`, `npm run test:tickets`, TypeScript, targeted ESLint and a production build cover confirmation matching, approval mapping, paging, lost-response retries, duplicate attendance, database transaction rollback, household limits, wrong-party/day rejection, revocation, entitlement revisions and private access.

Live verification uses a clearly labeled synthetic household and Resend's delivery test address. Verify registration completion, one approval email, canonical QR destination, revocation and CRM arrival deduplication. Remove synthetic CRM/database records afterward. Physical iPhone/Android scans and real staff devices should still be rehearsed before the parties; automated QR decoding and browser checks do not establish physical-device behavior.

### December 9 verification results

- 65 unit tests, PostgreSQL transaction suite, TypeScript and targeted ESLint passed; production webpack build passed.
- Live registration workflow completed for a synthetic household. All 43 active real website registrations were matched to CRM guest records; no real household was auto-approved or sent a ticket.
- Synthetic approval generated one email per deliberate approval cycle; Resend reported delivered to its simulator. Revocation disabled the original ticket.
- The live CRM accepted an arrival and its identical retry as one record. A separate synthetic database arrival passed through the actual delivery worker successfully.
- Mobile Chromium at 390px: guest ticket rendered without horizontal overflow; the generated QR image decoded to the canonical URL. Authenticated check-in-only staff returned from login to the scanned household, selected the party, and received the event-day rejection. Admin access was denied to that staff account.
- Successful admission on an event day, partial arrivals, concurrent/stale requests and transactional rollback were exercised in PostgreSQL tests. The production event-day guard was not bypassed for a real family.
