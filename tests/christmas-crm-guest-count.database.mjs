// Run with PGLITE_MODULE=/absolute/path/to/@electric-sql/pglite/dist/index.js node --test tests/christmas-crm-guest-count.database.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const MIGRATIONS = ['20261005204610_christmas_banquet_reservations.sql','20261208130000_christmas_seats_and_shared_waitlist.sql','20261209025248_christmas_household_tickets.sql','20261209180000_christmas_crm_reconciliation.sql','20261210230000_christmas_crm_guest_count.sql','20261210234500_christmas_crm_guest_count_over_limit.sql','20261211000000_christmas_true_seat_count.sql'];
test('a staff guest count from the CRM updates the reservation, the seats and the ticket entitlement', async () => {
 const db=new PGlite();
 try {
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS 'SELECT true';
 CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;`);
 for(const file of MIGRATIONS) await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),'utf8'));
 const event=randomUUID(),party=randomUUID(),registration=randomUUID(),waitlist=randomUUID(),staff=randomUUID();
 await db.query(`INSERT INTO christmas_events(id,slug,title,event_year,location) VALUES($1,'test','Test',2026,'Test')`,[event]);
 await db.query(`INSERT INTO christmas_banquets(id,event_id,event_date,doors_open,dinner_at,ends_at,display_order,seat_capacity,seats_reserved) VALUES($1,$2,(now() AT TIME ZONE 'America/Chicago')::date,'17:00','18:00','20:00',1,10,5)`,[party,event]);
 await db.query(`INSERT INTO christmas_reservations(id,event_id,banquet_id,confirmation_code,contact_name,email,phone,guest_count,attends_church_regularly) VALUES($1,$2,$3,'CC26-TEST0001','Test Family','family@example.test','8065550100',5,false)`,[registration,event,party]);
 const scalar=async(sql,args=[]) => (await db.query(sql,args)).rows[0];
 const reservation=async(id=registration)=>scalar('SELECT guest_count,crm_revision,approval_status,approval_updated_at FROM christmas_reservations WHERE id=$1',[id]);
 const seats=async()=>(await scalar('SELECT seats_reserved AS n FROM christmas_banquets WHERE id=$1',[party])).n;
 const setCount=async(count,revision,id=registration)=>(await scalar('SELECT apply_christmas_crm_guest_count($1,$2,$3) AS r',[id,count,revision])).r;
 const date=(await scalar('SELECT event_date::text AS d FROM christmas_banquets WHERE id=$1',[party])).d;
 const approvedAt=new Date(Date.now()-60000).toISOString();
 assert.equal((await scalar('SELECT apply_christmas_approval($1,$2,$3,$4,$5) AS r',['CC26-TEST0001',date,'crm-reg-1','approved',approvedAt])).r.outcome,'updated');
 const before=await reservation();

 assert.equal((await setCount(0,0)).outcome,'invalid_count');
 assert.equal((await setCount(9,0)).outcome,'invalid_count');
 assert.equal((await setCount(6,7)).outcome,'stale','the website changed after the CRM read');
 assert.equal((await setCount(5,0)).outcome,'unchanged');
 assert.equal((await setCount(6,0,randomUUID())).outcome,'not_found');
 assert.equal((await reservation()).guest_count,5,'rejected calls change nothing');

 const updated=await setCount(6,0);
 assert.deepEqual(updated,{outcome:'updated',crm_revision:1});
 const after=await reservation();
 assert.equal(after.guest_count,6);
 assert.equal(after.approval_status,'pending','the old approval does not cover the new count');
 assert.equal(String(after.approval_updated_at),String(before.approval_updated_at),'the current CRM approval can apply at once');
 assert.equal(await seats(),6,'the party holds one more seat');
 const staffEditAt=new Date(Date.now()-30000).toISOString();
 assert.equal((await scalar('SELECT apply_christmas_approval($1,$2,$3,$4,$5) AS r',['CC26-TEST0001',date,'crm-reg-1','approved',staffEditAt])).r.outcome,'updated');
 const ticket=await scalar('SELECT guest_count FROM christmas_tickets WHERE revoked_at IS NULL');
 assert.equal(ticket.guest_count,6,'the new ticket has the staff count');

 assert.equal((await setCount(8,1)).outcome,'updated');
 assert.equal(await seats(),8);
 await db.query('UPDATE christmas_banquets SET seat_capacity=8 WHERE id=$1',[party]);
 assert.equal((await setCount(3,2)).outcome,'updated','a lower count frees seats');
 assert.equal(await seats(),3);
 await db.query('UPDATE christmas_banquets SET seat_capacity=4 WHERE id=$1',[party]);
 assert.equal((await setCount(5,3)).outcome,'updated','staff can go above the seat limit');
 assert.equal((await reservation()).guest_count,5);
 assert.equal(await seats(),4,'the party stays full and does not go above its capacity');
 assert.equal((await scalar('SELECT seat_capacity AS n FROM christmas_banquets WHERE id=$1',[party])).n,4,'the capacity does not change');

 const current=await scalar("SELECT apply_christmas_approval($1,$2,$3,$4,now()) AS r",['CC26-TEST0001',date,'crm-reg-1','approved']);
 assert.equal(current.r.outcome,'updated');
 const token=(await scalar('SELECT token FROM christmas_tickets WHERE revoked_at IS NULL')).token;
 assert.equal((await scalar('SELECT check_in_christmas_household($1,$2,$3,$4,$5,$6,$7) AS r',[token,party,2,0,randomUUID(),staff,'staff@example.test'])).r.outcome,'saved');
 assert.equal((await setCount(1,4)).outcome,'below_arrived','the count cannot go below the arrivals');

 await db.query(`INSERT INTO christmas_reservations(id,event_id,banquet_id,confirmation_code,contact_name,email,phone,guest_count,attends_church_regularly,status) VALUES($1,$2,NULL,'CC26-WAIT0001','Wait Family','wait@example.test','8065550101',2,false,'waitlisted')`,[waitlist,event]);
 assert.equal((await setCount(4,0,waitlist)).outcome,'updated');
 assert.equal(await seats(),4,'a waitlisted family holds no seats');
 await db.query("UPDATE christmas_reservations SET status='cancelled' WHERE id=$1",[waitlist]);
 const cancelled=await reservation(waitlist);
 assert.equal((await setCount(3,cancelled.crm_revision,waitlist)).outcome,'not_eligible');

 const privileges=await scalar("SELECT has_function_privilege('anon','public.apply_christmas_crm_guest_count(uuid,integer,integer)','EXECUTE') AS anon, has_function_privilege('authenticated','public.apply_christmas_crm_guest_count(uuid,integer,integer)','EXECUTE') AS authenticated, has_function_privilege('service_role','public.apply_christmas_crm_guest_count(uuid,integer,integer)','EXECUTE') AS service");
 assert.deepEqual(privileges,{anon:false,authenticated:false,service:true});
 } finally { await db.close(); }
});
test('registration opens again only when the true head count is below the capacity', async () => {
 const db=new PGlite();
 try {
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS 'SELECT true';
 CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;`);
 for(const file of MIGRATIONS) await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),'utf8'));
 const event=randomUUID(),party=randomUUID(),a=randomUUID(),b=randomUUID(),c=randomUUID();
 await db.query(`INSERT INTO christmas_events(id,slug,title,event_year,location) VALUES($1,'test','Test',2026,'Test')`,[event]);
 await db.query(`INSERT INTO christmas_banquets(id,event_id,event_date,doors_open,dinner_at,ends_at,display_order,seat_capacity,seats_reserved) VALUES($1,$2,(now() AT TIME ZONE 'America/Chicago')::date,'17:00','18:00','20:00',1,10,10)`,[party,event]);
 for (const [id,code,count] of [[a,'CC26-AAAA0001',5],[b,'CC26-BBBB0001',3],[c,'CC26-CCCC0001',2]])
  await db.query(`INSERT INTO christmas_reservations(id,event_id,banquet_id,confirmation_code,contact_name,email,phone,guest_count,attends_church_regularly) VALUES($1,$2,$3,$4,'Test Family',$6,$7,$5,false)`,[id,event,party,code,count,`${code.toLowerCase()}@example.test`,`80655501${count}0`]);
 const scalar=async(sql,args=[]) => (await db.query(sql,args)).rows[0];
 const seats=async()=>(await scalar('SELECT seats_reserved AS n FROM christmas_banquets WHERE id=$1',[party])).n;
 const revision=async(id)=>(await scalar('SELECT crm_revision AS n FROM christmas_reservations WHERE id=$1',[id])).n;
 const setCount=async(id,count)=>(await scalar('SELECT apply_christmas_crm_guest_count($1,$2,$3) AS r',[id,count,await revision(id)])).r.outcome;

 assert.equal(await setCount(a,7),'updated');
 assert.equal(await seats(),10,'12 people have a place and the party shows full');
 assert.equal(await setCount(a,6),'updated');
 assert.equal(await seats(),10,'11 people have a place, so a staff decrease opens no seat');
 assert.equal(await setCount(b,2),'updated');
 assert.equal(await seats(),10,'10 people have a place, so the party is exactly full');
 assert.equal(await setCount(b,1),'updated');
 assert.equal(await seats(),9,'9 people have a place, so one seat opens');

 assert.equal(await setCount(a,8),'updated');
 assert.equal(await seats(),10,'11 people have a place');
 assert.equal((await scalar('SELECT cancel_christmas_reservation($1) AS r',[b])).r.outcome,'cancelled');
 assert.equal(await seats(),10,'a cancel of one guest leaves 10 people, so no seat opens');
 assert.equal((await scalar('SELECT cancel_christmas_reservation($1) AS r',[c])).r.outcome,'cancelled');
 assert.equal(await seats(),8,'a cancel of two guests leaves 8 people, so two seats open');
 assert.equal((await scalar('SELECT cancel_christmas_reservation($1) AS r',[c])).r.outcome,'already_cancelled');
 assert.equal(await seats(),8);
 assert.equal((await scalar('SELECT seat_capacity AS n FROM christmas_banquets WHERE id=$1',[party])).n,10,'the capacity does not change');
 } finally { await db.close(); }
});
