-- Account-copy checks (after 20261225091000_workspace_backups.sql). Run as one transaction;
-- ends in rollback, leaves no rows. Run on a branch or after review, never as part of applying the migration.
-- Needs two accounts that already have a workspace row; put their ids in place of the two below.
begin;

-- 1. Row-level security is on, with three owner policies for authenticated, and anon has no privileges.
select relrowsecurity from pg_class where oid = 'public.almanac_workspace_backups'::regclass;  -- expected: true
select policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename = 'almanac_workspace_backups' order by policyname;
-- expected: drop_own_backups | DELETE | {authenticated}
--           read_own_backups | SELECT | {authenticated}
--           take_own_backups | INSERT | {authenticated}
select count(*) from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'almanac_workspace_backups' and grantee = 'anon';  -- expected: 0
select privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'almanac_workspace_backups' and grantee = 'authenticated'
order by privilege_type;
-- expected: DELETE, INSERT, SELECT (no UPDATE: a copy is never changed)

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 2. An owner takes a copy and reads it back; its time is the server's, whatever was sent.
insert into public.almanac_workspace_backups (user_id, id, taken_at, reason, revision, summary, payload)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '2001-01-01', 'weekly', 4,
  '{"workouts":1}', '{"version":1,"rev":4,"rows":[],"sessions":[{"id":"s1"}]}');
select reason, revision, taken_at > now() - interval '1 minute', jsonb_array_length(payload->'sessions')
from public.almanac_workspace_backups where id = '00000000-0000-0000-0000-00000000000a';
-- expected: weekly | 4 | true | 1

-- 3. Another account sees nothing and can remove nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from public.almanac_workspace_backups;  -- expected: 0
delete from public.almanac_workspace_backups where id = '00000000-0000-0000-0000-00000000000a';  -- expected: DELETE 0

-- 4. The owner can remove an old copy.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.almanac_workspace_backups where id = '00000000-0000-0000-0000-00000000000a';  -- expected: DELETE 1

-- 5. Each of these is refused (run one at a time: the error aborts this transaction).
-- A copy taken for someone else:
-- insert into public.almanac_workspace_backups (user_id, id, reason, revision, payload)
-- values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'weekly', 0,
--   '{"version":1,"rows":[],"sessions":[]}');
-- A reason the app does not use, or something that is not an account:
-- insert into public.almanac_workspace_backups (user_id, id, reason, revision, payload)
-- values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'other', 0,
--   '{"version":1,"rows":[],"sessions":[]}');
-- insert into public.almanac_workspace_backups (user_id, id, reason, revision, payload)
-- values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'weekly', 0, '{"rows":[]}');
-- A copy changed after it was taken:
-- update public.almanac_workspace_backups set payload = payload;

rollback;
