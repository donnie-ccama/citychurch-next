# Christmas household tickets

Implementation date: December 8, 2026. Local implementation; live CRM wiring, migration, scheduler activation and email delivery must be verified before release.

## Agreed behavior

The acknowledgment says **“Your reservation is awaiting approval.”** Approval covers every person in the household's original website registration (`guest_count`). One QR ticket represents that household and party. Partial arrivals may be recorded, up to that total. A held seat (`status = confirmed`) is not CRM approval. Waitlisted households do not receive tickets until seats are assigned and CRM approval follows.

The phone camera opens `/ticket/<opaque token>`. Guests see a printable ticket; staff follow the check-in link. Staff sign in with an existing Supabase Auth account, select their party, review the family and arrival count, and explicitly submit. Neither opening the QR URL nor an email security scanner can record attendance. `/check-in` offers manual lookup and an administrator-only resend action and delivery queue view.

## Data and authorization

Apply `supabase/migrations/20261209025248_christmas_household_tickets.sql` after the existing reservation and seat/shared-waitlist migrations. It adds separate approval state, versioned revocable tickets, append-only arrival records, and a transactional delivery queue. Existing registrations are not automatically approved or emailed by the migration.

Only the server service role can read or write the ticket/arrival/queue tables or execute their RPCs. Website server actions verify the current Supabase user and explicit email allowlists on every call. `CHRISTMAS_CHECKIN_EMAILS` permits check-in without admin/donor access. `ADMIN_EMAILS` (or `ADMIN_EMAIL`) permits check-in and ticket resend. An empty allowlist grants no access. Existing database admin RLS remains separate.

Tickets contain random 256-bit-equivalent hexadecimal tokens, not names or emails. Their pages are private/no-store, noindex and no-referrer. Tokens are bearer access to the minimal guest ticket, not permission to check in. Treat ticket URLs and job payloads as private. Do not add analytics or third-party QR generation. Restrict hosting request-log access because URLs can contain ticket tokens.

Arrival RPCs lock the household, enforce the selected party and America/Chicago event date, compare the staff screen's expected prior total, and require a unique request UUID. A retry with the same UUID returns the original result. Independent simultaneous scans using stale totals cannot double-admit. Party/count/status changes invalidate existing tickets and require fresh approval. Cancellation disables check-in immediately, even if a ticket image still exists in an inbox.

## Production environment

Set the existing Supabase and Resend variables plus:

- `NEXT_PUBLIC_SITE_URL=https://www.citykid.me` (canonical HTTPS origin, not a preview deployment).
- `RESERVATION_FROM_EMAIL`: verified Resend sender; `RESERVATION_ADMIN_EMAIL`: reply-to.
- `CRM_CHRISTMAS_WEBHOOK_URL` and `CRM_CHRISTMAS_WEBHOOK_SECRET`: existing registration workflow.
- `CRM_CHRISTMAS_APPROVAL_SECRET`: independent random secret, at least 32 characters.
- `CRM_CHRISTMAS_ATTENDANCE_WEBHOOK_URL` and `CRM_CHRISTMAS_ATTENDANCE_SECRET`: attendance workflow endpoint and independent random secret.
- `CRON_SECRET`: independent random secret, at least 32 characters.
- `CHRISTMAS_CHECKIN_EMAILS`: comma-separated authorized staff emails.

Keep production credentials out of fixtures and documentation. The local environment inspected during implementation did not include all required ticket integration variables. The saved `citychurch` CLI remote pointed to the requested hostname but returned HTTP 403. The general Twenty connector exposed another workspace and was not used for writes.

`vercel.json` schedules `GET /api/christmas/deliveries` every minute. Vercel supplies `Authorization: Bearer <CRON_SECRET>`. Verify the deployed hosting plan supports this frequency; otherwise use an authorized external scheduler with the same header. Do not launch without a running scheduler: immediate `after()` processing is an optimization, not the durability guarantee.

## CRM approval workflow contract

Inspect the live party/household schema before mapping names. Do not create a second household or assume a workflow-run record is the guest registration. Match the existing registration using its website `confirmationCode` and party date; persist the corresponding CRM guest/party registration ID.

On an approval/status change, POST to `https://www.citykid.me/api/christmas/approval` with JSON and:

```
Authorization: Bearer <CRM_CHRISTMAS_APPROVAL_SECRET>
Content-Type: application/json
```

```json
{
  "confirmationCode": "CC26-12345678",
  "eventDate": "2026-12-15",
  "crmRegistrationId": "actual-crm-party-registration-id",
  "status": "approved",
  "updatedAt": "2026-12-08T18:30:00.000Z"
}
```

Allowed statuses: `pending`, `approved`, `declined`, `revoked`. Use the CRM record's true, timezone-qualified `updatedAt`, not delivery time. Send revocations as well as approvals. The website uses its registered household count; the webhook cannot increase it. Identity/date mismatches, ineligible waitlist approval and conflicting same-timestamp changes return 409 for review; malformed requests return 400, unauthorized requests 401, database failures 503. `updated` and `unchanged` are successful 200 acknowledgments.

Retries of the same update are safe. Older updates cannot overwrite newer approval decisions. Configure CRM retries for failed HTTP requests and a scheduled reconciliation that resubmits current statuses for linked registrations, including revoked/declined records. This reconciliation is a CRM configuration step, not an already connected website poller. Until notifications/reconciliation arrive, the website uses its last saved CRM approval. A missed revocation can therefore remain valid; test notification recovery before launch.

For existing approved households, run a deliberate backfill through this contract after testing. It sends real ticket emails; review the recipient set first. Waitlist promotion must assign capacity/party on the website before sending approval. Moving a household requires synchronizing its website assignment and a fresh approval event; existing tokens are invalidated.

## CRM attendance workflow contract

The website POSTs an individual arrival event with:

```
Authorization: Bearer <CRM_CHRISTMAS_ATTENDANCE_SECRET>
Idempotency-Key: <eventId>
Content-Type: application/json
```

```json
{
  "eventId": "unique-attendance-uuid",
  "crmRegistrationId": "actual-crm-party-registration-id",
  "confirmationCode": "CC26-12345678",
  "eventDate": "2026-12-15",
  "guestsArrived": 3,
  "checkedInAt": "2026-12-15T23:04:00.000Z",
  "staffEmail": "staff@example.test"
}
```

Authenticate before accepting. Upsert an attendance record using a **database-enforced unique external event ID**, relate it to the specified party registration, then sum its arrival records for household attendance. Never increment a count on every webhook call: delivery is at least once and may be out of order. Ensure the existing registration receiver also upserts by website confirmation code before enabling retries.

A webhook HTTP 2xx may mean only that Twenty accepted a workflow run. Verify completed workflow runs, monitor failures, and replay failed runs with the same event IDs. Website queue `sent` means the remote endpoint accepted the request, not proof the CRM workflow completed. Website arrivals remain the durable audit trail for reconciliation.

## Delivery operation

Queue claims use atomic leases and bounded network timeouts. Registration and attendance creation enqueue delivery in the same database transaction. Failed attempts back off; after 12 attempts they enter `review`. Lease expiry recovers interrupted workers. Ticket email content is frozen before the first send, and a stable provider idempotency key is reused. Emails whose first attempt is over 23 hours old enter review instead of risking a blind duplicate beyond Resend's dedupe window. `sent` for email means provider acceptance, not confirmed inbox delivery; review bounces in Resend.

Administrators can inspect the queue at `/check-in` and deliberately resend an active ticket. For an email in `review`, check provider delivery history first. Registration/attendance jobs in `review` require fixing the receiver and resetting the specific job to `pending` with attempts 0 and `available_at=now()` using an authorized server/database operator. Do not change its dedupe key or arrival ID. A frozen failed email should not be edited in place; cancel the old job and use deliberate resend.

If the phone is offline, the application does not claim success. Use a controlled staff roster and reconcile once connected. A lost server response can be retried with the same request ID. No offline multi-device admission algorithm is implemented.

## Verification and release gate

Run `npm test`, `npm run test:tickets`, `npx tsc --noEmit`, targeted ESLint and a production build. The database suite uses embedded PostgreSQL (PGlite) and the actual reservation, seat and ticket SQL migrations; it does not connect to production.

Before launch, use a designated test household and staff account to verify:

1. Pending registration wording and delivery to the correct CRM party.
2. Approval generates one email; repeated approval does not duplicate it.
3. QR decodes to the canonical site and works on actual iPhone/Android camera apps and target email clients.
4. Unauthorized users cannot check in; staff can sign in and return to the scanned household.
5. Full/partial arrivals, repeat scans, independent simultaneous scans and wrong-party/date rejection.
6. Revocation, cancellation and party/count edits invalidate the original ticket.
7. CRM downtime preserves arrivals; retry creates one CRM event; failed workflow runs are reconciled.
8. Production scheduler, sender configuration and database security advisors pass inspection.

No live CRM workflow, database migration, deployment, or guest email was changed during the local implementation.

Reference: [Supabase database functions](https://supabase.com/docs/guides/database/functions), [Resend idempotency](https://resend.com/changelog/idempotency-keys), [Vercel cron configuration](https://vercel.com/docs/cron-jobs/quickstart).

## Local verification results

- 57 unit tests passed; PostgreSQL transaction suite passed, including duplicate/stale requests, household limits, revocation ordering, changed entitlements, shared-waitlist queueing, private-table/RPC access and rollback when outbox insertion fails.
- TypeScript and targeted ESLint passed.
- Production build passed with `npm run build -- --webpack` in an isolated output directory using dummy Supabase values. The default Turbopack build hit a local port permission error, including after escalation; this is not reported as a passing Turbopack build. Unrelated sermon pre-rendering logged an expected dummy-data fetch failure.
- A local HTTP fixture verified guest ticket HTML and QR image generation (200), staff redirect (307), and rejection of unauthenticated approval/scheduler requests (401).
- The browser host was unavailable. Visual mobile inspection, real QR scans, authenticated staff browser flow, live email receipt and actual CRM writes remain release checks.
