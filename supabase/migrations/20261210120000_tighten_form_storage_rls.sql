-- Tighten RLS on form tables and storage (audit F4, F5, F6).
-- Public forms insert as anon. Only admins can read the rows.

-- F4: only admins read form submissions.
DROP POLICY IF EXISTS "Allow authenticated reads" ON visitors;
CREATE POLICY "Allow authenticated reads" ON visitors
  FOR SELECT TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Allow authenticated reads" ON contacts;
CREATE POLICY "Allow authenticated reads" ON contacts
  FOR SELECT TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Allow authenticated reads" ON subscribers;
CREATE POLICY "Allow authenticated reads" ON subscribers
  FOR SELECT TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Allow authenticated reads" ON registrations;
CREATE POLICY "Allow authenticated reads" ON registrations
  FOR SELECT TO authenticated USING ((select public.is_admin()));

-- F6: anon cannot insert proof_of_life rows.
-- The API route uses the service role key, which bypasses RLS.
-- The "Public can view approved submissions" SELECT policy stays.
DROP POLICY IF EXISTS "Anyone can submit photos" ON proof_of_life;

-- F5: only admins write to the blog-images bucket.
-- The admin upload route uses the service role key.
DROP POLICY IF EXISTS "Authenticated users can upload blog images" ON storage.objects;
CREATE POLICY "Authenticated users can upload blog images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'blog-images' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Authenticated users can delete blog images" ON storage.objects;
CREATE POLICY "Authenticated users can delete blog images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'blog-images' AND (select public.is_admin()));

-- proof-of-life-photos bucket.
-- No repo migration created this bucket, so its policy names are unknown.
-- OWNER: compare this result with the Supabase dashboard (Storage > Policies).
-- (a) Drop every UPDATE, DELETE or ALL policy that mentions the bucket.
--     Note: an ALL policy also grants SELECT and INSERT. Both are handled
--     below or by the bucket being public.
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('UPDATE', 'DELETE', 'ALL')
      AND (coalesce(qual, '') LIKE '%proof-of-life-photos%'
        OR coalesce(with_check, '') LIKE '%proof-of-life-photos%')
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
  END LOOP;
END $$;

-- (b) Anon can upload only. The submit form uploads with the anon key.
DROP POLICY IF EXISTS "Anon can upload proof of life photos" ON storage.objects;
CREATE POLICY "Anon can upload proof of life photos"
  ON storage.objects FOR INSERT TO anon
  WITH CHECK (bucket_id = 'proof-of-life-photos');
