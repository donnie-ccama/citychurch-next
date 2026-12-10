// Run with PGLITE_MODULE=/absolute/path/to/@electric-sql/pglite/dist/index.js node --test tests/rls-policies.database.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');

const db = new PGlite();
const migration = (file) => readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8');
const ADMIN = 'donnie@citykid.me';
const USER = 'kit-user@example.org';

async function asAnon() {
  await db.exec(`RESET ROLE; SELECT set_config('request.jwt.claims','',false); SET ROLE anon`);
}
async function asUser(email) {
  await db.exec(`RESET ROLE; SELECT set_config('request.jwt.claims','{"email":"${email}"}',false); SET ROLE authenticated`);
}
async function asSuper() {
  await db.exec('RESET ROLE');
}
const count = async (sql) => {
  await asSuper();
  return (await db.query(sql)).rows[0].n;
};

before(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(auth.jwt() ->> 'sub', '')::uuid $$;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean DEFAULT false);
    CREATE TABLE storage.objects (
      id uuid DEFAULT gen_random_uuid() PRIMARY KEY, bucket_id text REFERENCES storage.buckets(id), name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated;
  `);
  // Tables that 20260512100000_admin_email_rls.sql changes.
  await db.exec(`CREATE TABLE sermons (id int); CREATE TABLE blog_posts (id int);
    CREATE TABLE events (id int); CREATE TABLE media_items (id int);`);
  for (const f of [
    '001_forms.sql', '002_proof_of_life.sql', '20260331100000_blog_images_bucket.sql',
    '20260512100000_admin_email_rls.sql',
  ]) await db.exec(await migration(f));

  // Simulate dashboard-made policies on the proof-of-life-photos bucket.
  await db.exec(`
    INSERT INTO storage.buckets (id, name, public) VALUES ('proof-of-life-photos','proof-of-life-photos',true);
    CREATE POLICY "dash select pol" ON storage.objects FOR SELECT USING (bucket_id = 'proof-of-life-photos');
    CREATE POLICY "dash insert pol" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'proof-of-life-photos');
    CREATE POLICY "dash update pol" ON storage.objects FOR UPDATE USING (bucket_id = 'proof-of-life-photos');
    CREATE POLICY "dash delete pol" ON storage.objects FOR DELETE USING (bucket_id = 'proof-of-life-photos');
    CREATE POLICY "dash all pol" ON storage.objects FOR ALL USING (bucket_id = 'proof-of-life-photos') WITH CHECK (bucket_id = 'proof-of-life-photos');
    CREATE POLICY "other bucket update" ON storage.objects FOR UPDATE USING (bucket_id = 'blog-images');
  `);

  // Seed as superuser.
  await db.exec(`
    INSERT INTO visitors (first_name,last_name,email) VALUES ('A','B','a@example.org');
    INSERT INTO contacts (name,email,message) VALUES ('A','a@example.org','hi');
    INSERT INTO subscribers (email) VALUES ('a@example.org');
    INSERT INTO registrations (event_slug,event_title,name,email) VALUES ('e','E','A','a@example.org');
    INSERT INTO proof_of_life (photo_url,status) VALUES ('p1','approved'), ('p2','pending');
    INSERT INTO storage.objects (bucket_id,name) VALUES ('blog-images','seed.png'), ('proof-of-life-photos','seed.jpg');
    GRANT ALL ON ALL TABLES IN SCHEMA public, storage TO anon, authenticated;
  `);

  await db.exec(await migration('20261210120000_tighten_form_storage_rls.sql'));
});

after(async () => {
  await db.close();
});

for (const table of ['contacts', 'visitors', 'subscribers', 'registrations']) {
  test(`non-admin cannot read ${table}`, async () => {
    await asUser(USER);
    assert.equal((await db.query(`select * from ${table}`)).rows.length, 0);
    await asAnon();
    assert.equal((await db.query(`select * from ${table}`)).rows.length, 0);
  });
  test(`admin can read ${table}`, async () => {
    await asUser(ADMIN);
    assert.ok((await db.query(`select * from ${table}`)).rows.length > 0);
  });
  test(`anon can still insert into ${table}`, async () => {
    const rows = {
      contacts: "insert into contacts (name,email,message) values ('n','n@example.org','m')",
      visitors: "insert into visitors (first_name,last_name,email) values ('n','n','n@example.org')",
      subscribers: "insert into subscribers (email) values ('n@example.org')",
      registrations: "insert into registrations (event_slug,event_title,name,email) values ('e','E','n','n@example.org')",
    };
    await asAnon();
    await db.query(rows[table]);
  });
}

test('anon cannot insert proof_of_life', async () => {
  await asAnon();
  await assert.rejects(db.query("insert into proof_of_life (photo_url, status) values ('x','approved')"));
  await assert.rejects(db.query("insert into proof_of_life (photo_url) values ('x')"));
});

test('anon can still read approved proof_of_life only', async () => {
  await asAnon();
  const rows = (await db.query('select photo_url from proof_of_life')).rows;
  assert.deepEqual(rows.map((r) => r.photo_url), ['p1']);
});

test('anon cannot upload to blog-images', async () => {
  await asAnon();
  await assert.rejects(db.query("insert into storage.objects (bucket_id,name) values ('blog-images','evil.png')"));
});

test('anon cannot delete blog-images objects', async () => {
  await asAnon();
  const res = await db.query("delete from storage.objects where bucket_id='blog-images'");
  assert.equal(res.affectedRows, 0);
  assert.equal(await count("select count(*)::int n from storage.objects where bucket_id='blog-images'"), 1);
});

test('non-admin user cannot upload or delete blog-images objects', async () => {
  await asUser(USER);
  await assert.rejects(db.query("insert into storage.objects (bucket_id,name) values ('blog-images','evil.png')"));
  const res = await db.query("delete from storage.objects where bucket_id='blog-images'");
  assert.equal(res.affectedRows, 0);
});

test('admin can upload and delete blog-images objects', async () => {
  await asUser(ADMIN);
  await db.query("insert into storage.objects (bucket_id,name) values ('blog-images','ok.png')");
  const res = await db.query("delete from storage.objects where bucket_id='blog-images' and name='ok.png'");
  assert.equal(res.affectedRows, 1);
});

test('anon can upload to proof-of-life-photos', async () => {
  await asAnon();
  await db.query("insert into storage.objects (bucket_id,name) values ('proof-of-life-photos','new.jpg')");
});

test('anon cannot update or delete proof-of-life-photos objects', async () => {
  await asAnon();
  const upd = await db.query("update storage.objects set name='x' where bucket_id='proof-of-life-photos'");
  assert.equal(upd.affectedRows, 0);
  const del = await db.query("delete from storage.objects where bucket_id='proof-of-life-photos'");
  assert.equal(del.affectedRows, 0);
  assert.ok((await count("select count(*)::int n from storage.objects where bucket_id='proof-of-life-photos'")) >= 1);
});

test('migration keeps proof-of-life-photos SELECT policy and other-bucket policies', async () => {
  await asSuper();
  const names = (await db.query("select policyname from pg_policies where schemaname='storage' and tablename='objects'")).rows.map((r) => r.policyname);
  assert.ok(names.includes('dash select pol'));
  assert.ok(names.includes('other bucket update'));
  for (const gone of ['dash update pol', 'dash delete pol', 'dash all pol']) assert.ok(!names.includes(gone), gone);
});
