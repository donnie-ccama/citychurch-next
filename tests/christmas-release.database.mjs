// Run with PGLITE_MODULE=/absolute/path/to/@electric-sql/pglite/dist/index.js node --test tests/christmas-release.database.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const MIGRATIONS = [
  '20261005204610_christmas_banquet_reservations.sql', '20261208130000_christmas_seats_and_shared_waitlist.sql',
  '20261209025248_christmas_household_tickets.sql', '20261209180000_christmas_crm_reconciliation.sql',
  '20261210230000_christmas_crm_guest_count.sql', '20261210234500_christmas_crm_guest_count_over_limit.sql',
  '20261211000000_christmas_true_seat_count.sql', '20261213120000_christmas_release_link.sql',
];
test('a family releases its seats with its private link', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS 'SELECT true';
      CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;`);
    const migrate = async file => db.exec(await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'));
    for (const file of MIGRATIONS.slice(0, -1)) await migrate(file);
    const scalar = async (sql, args = []) => (await db.query(sql, args)).rows[0];
    const event = randomUUID(), party = randomUUID(), pastParty = randomUUID();
    const family = randomUUID(), other = randomUUID(), arrived = randomUUID(), late = randomUUID(), waiting = randomUUID();
    await db.query(`INSERT INTO christmas_events(id,slug,title,event_year,location) VALUES($1,'test','Test',2026,'Test')`, [event]);
    await db.query(`INSERT INTO christmas_banquets(id,event_id,event_date,doors_open,dinner_at,ends_at,display_order) VALUES($1,$2,(now() AT TIME ZONE 'America/Chicago')::date,'18:00','18:30','20:00',1)`, [party, event]);
    await db.query(`INSERT INTO christmas_banquets(id,event_id,event_date,doors_open,dinner_at,ends_at,display_order) VALUES($1,$2,(now() AT TIME ZONE 'America/Chicago')::date - 1,'18:00','18:30','20:00',2)`, [pastParty, event]);
    const reserve = (id, code, guests, banquet = party, status = 'confirmed') => db.query(`INSERT INTO christmas_reservations(id,event_id,banquet_id,confirmation_code,contact_name,email,phone,guest_count,attends_church_regularly,status) VALUES($1,$2,$3,$4,'Test Family',$4 || '@example.test','8065550100',$5,false,$6)`, [id, event, banquet, code, guests, status]);
    await reserve(family, 'CC26-REL00001', 5);
    await reserve(arrived, 'CC26-REL00003', 2);
    await reserve(late, 'CC26-REL00004', 4, pastParty);
    await reserve(waiting, 'CC26-REL00005', 3, null, 'waitlisted');
    await migrate(MIGRATIONS.at(-1));
    await reserve(other, 'CC26-REL00002', 3);
    await db.query('UPDATE christmas_banquets SET seats_reserved=10 WHERE id=$1', [party]);
    const date = (await scalar('SELECT event_date::text AS d FROM christmas_banquets WHERE id=$1', [party])).d;
    for (const code of ['CC26-REL00001', 'CC26-REL00003']) await db.query(`SELECT apply_christmas_approval($1,$2,$3,'approved',now())`, [code, date, `crm-${code}`]);

    const tokens = (await db.query('SELECT id,release_token FROM christmas_reservations')).rows;
    assert.equal(new Set(tokens.map(t => t.release_token)).size, 5, 'existing and new reservations each get their own token');
    for (const t of tokens) assert.match(t.release_token, /^[a-f0-9]{64}$/);
    const tokenOf = id => tokens.find(t => t.id === id).release_token;
    const release = async token => (await scalar('SELECT release_christmas_reservation($1) AS r', [token])).r;

    assert.equal((await release('not-a-token')).outcome, 'not_found');
    assert.equal((await release('a'.repeat(64))).outcome, 'not_found');

    const released = await release(tokenOf(family));
    assert.deepEqual(released, { outcome: 'released', crm_registration_id: 'crm-CC26-REL00001' });
    const r = await scalar('SELECT status,approval_status,crm_revision FROM christmas_reservations WHERE id=$1', [family]);
    assert.equal(r.status, 'cancelled');
    assert.equal(r.approval_status, 'revoked');
    assert.equal(r.crm_revision, 1, 'the reconciler sees a new revision and writes Revoked to the CRM');
    assert.equal((await scalar('SELECT count(*)::int AS n FROM christmas_tickets WHERE reservation_id=$1 AND revoked_at IS NULL', [family])).n, 0, 'E-ticket stops working');
    assert.equal((await scalar(`SELECT count(*)::int AS n FROM christmas_delivery_jobs WHERE reservation_id=$1 AND kind='ticket' AND state IN ('pending','review')`, [family])).n, 0, 'an unsent ticket email is cancelled');
    assert.equal((await scalar('SELECT seats_reserved FROM christmas_banquets WHERE id=$1', [party])).seats_reserved, 5, 'seats go back to the party');
    assert.equal((await scalar('SELECT status FROM christmas_reservations WHERE id=$1', [other])).status, 'confirmed', 'other families keep their seats');

    assert.equal((await release(tokenOf(family))).outcome, 'already_released', 'a second click changes nothing');

    assert.equal((await release(tokenOf(late))).outcome, 'closed', 'the link stops after the party');
    assert.equal((await release(tokenOf(waiting))).outcome, 'closed', 'a waitlisted family holds no seats to release');
    const unchanged = (await db.query('SELECT status FROM christmas_reservations WHERE id = ANY($1) ORDER BY status', [[late, waiting]])).rows.map(x => x.status);
    assert.deepEqual(unchanged, ['confirmed', 'waitlisted']);

    const ticket = await scalar('SELECT token FROM christmas_tickets WHERE reservation_id=$1 AND revoked_at IS NULL', [arrived]);
    const staff = randomUUID();
    assert.equal((await scalar('SELECT check_in_christmas_household($1,$2,2,0,$3,$4,$5) AS r', [ticket.token, party, randomUUID(), staff, 'staff@example.test'])).r.outcome, 'saved');
    assert.equal((await release(tokenOf(arrived))).outcome, 'checked_in', 'a family at the party cannot release its seats');
    assert.equal((await scalar('SELECT status FROM christmas_reservations WHERE id=$1', [arrived])).status, 'confirmed');

    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(() => db.query('SELECT release_christmas_reservation($1)', [tokenOf(other)]), /permission denied/);
      await db.exec('RESET ROLE');
    }
  } finally { await db.close(); }
});
