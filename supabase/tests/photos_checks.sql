-- Almanac photo storage checks (after 20261220120000_photos_storage.sql). Read-only; ends in rollback.
begin;

-- 1. The bucket is private, at most 2 MB an object, JPEG only.
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'photos';
-- expected: photos | false | 2097152 | {image/jpeg}

-- 2. Four policies on storage.objects, one per command, for signed-in users only, each limited to the
--    user's own first folder in this bucket.
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'photos_owner_%'
order by policyname;
-- expected: 4 rows
--   photos_owner_delete | DELETE | {authenticated} | qual has bucket_id = 'photos' and foldername(name)[1] = auth.uid() | with_check null
--   photos_owner_insert | INSERT | {authenticated} | qual null | with_check as above
--   photos_owner_select | SELECT | {authenticated} | qual as above | with_check null
--   photos_owner_update | UPDATE | {authenticated} | qual as above | with_check as above

-- 3. No policy on storage.objects lets the public key (anon, or public = everyone) near this bucket.
select count(*)
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and roles && array['anon', 'public']::name[]
  and (coalesce(qual, '') || coalesce(with_check, '')) like '%photos%';
-- expected: 0

-- 4. Signed in as someone else, none of this bucket's objects are visible outside their own folder.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from storage.objects
where bucket_id = 'photos' and (storage.foldername(name))[1] <> '00000000-0000-0000-0000-000000000002';
-- expected: 0

-- 5. With the public key, nothing in the bucket is visible at all.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select count(*) from storage.objects where bucket_id = 'photos';
-- expected: 0
rollback;
