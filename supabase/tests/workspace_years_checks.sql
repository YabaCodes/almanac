-- Stored-year checks (after 20261224120000_workspace_years.sql). Run as one transaction;
-- ends in rollback, leaves no rows. Run on a branch or after review, never as part of applying the migration.
-- Needs two accounts that already have a workspace row; put their ids in place of the two below.
begin;

-- 1. Row-level security is on, with two owner policies for authenticated, and anon has no privileges.
select relrowsecurity from pg_class where oid = 'public.almanac_workspace_years'::regclass;  -- expected: true
select policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename = 'almanac_workspace_years' order by policyname;
-- expected: read_own_years  | SELECT | {authenticated}
--           store_own_years | INSERT | {authenticated}
select count(*) from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'almanac_workspace_years' and grantee = 'anon';  -- expected: 0
select privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'almanac_workspace_years' and grantee = 'authenticated'
order by privilege_type;
-- expected: INSERT, SELECT (no UPDATE and no DELETE: a stored year is written once)

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 2. An owner stores a year and reads it back.
insert into public.almanac_workspace_years (user_id, year, id, payload)
values ('00000000-0000-0000-0000-000000000001', 2027, '00000000-0000-0000-0000-00000000000a',
  '{"version":1,"year":2027,"id":"00000000-0000-0000-0000-00000000000a","snapshot":{},"sessions":[],"measures":[]}');
select payload->>'year', saved_at is not null from public.almanac_workspace_years
where id = '00000000-0000-0000-0000-00000000000a';
-- expected: 2027 | true

-- 3. A second attempt at the same year is a second row; the first is untouched.
insert into public.almanac_workspace_years (user_id, year, id, payload)
values ('00000000-0000-0000-0000-000000000001', 2027, '00000000-0000-0000-0000-00000000000b',
  '{"version":1,"year":2027,"id":"00000000-0000-0000-0000-00000000000b","snapshot":{},"sessions":[],"measures":[]}');
select count(*) from public.almanac_workspace_years where year = 2027;  -- expected: 2

-- 4. Another account sees nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from public.almanac_workspace_years;  -- expected: 0

-- 5. Each of these is refused (run one at a time: the error aborts this transaction).
-- A year stored for someone else:
-- insert into public.almanac_workspace_years (user_id, year, id, payload)
-- values ('00000000-0000-0000-0000-000000000001', 2028, '00000000-0000-0000-0000-00000000000c',
--   '{"version":1,"year":2028,"id":"00000000-0000-0000-0000-00000000000c","snapshot":{},"sessions":[],"measures":[]}');
-- A document that says another year, or carries another id:
-- insert into public.almanac_workspace_years (user_id, year, id, payload)
-- values ('00000000-0000-0000-0000-000000000002', 2028, '00000000-0000-0000-0000-00000000000c',
--   '{"version":1,"year":2027,"id":"00000000-0000-0000-0000-00000000000c","snapshot":{},"sessions":[],"measures":[]}');
-- A stored year changed or removed:
-- update public.almanac_workspace_years set payload = payload;
-- delete from public.almanac_workspace_years;

rollback;
