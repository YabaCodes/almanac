-- Workout-row checks (after 20261225090000_workout_rows.sql). Run as one transaction;
-- ends in rollback, leaves no rows. Run on a branch or after review, never as part of applying the migration.
-- Needs two accounts that already have a workspace row; put their ids in place of the two below.
begin;

-- 1. Row-level security is on, with four owner policies for authenticated, and anon has no privileges.
select relrowsecurity from pg_class where oid = 'public.almanac_workout_sessions'::regclass;  -- expected: true
select policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename = 'almanac_workout_sessions' order by policyname;
-- expected: clear_own_workouts | DELETE | {authenticated}
--           mark_own_workouts  | UPDATE | {authenticated}
--           read_own_workouts  | SELECT | {authenticated}
--           store_own_workouts | INSERT | {authenticated}
select count(*) from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'almanac_workout_sessions' and grantee = 'anon';  -- expected: 0
select has_function_privilege('anon', 'public.almanac_clear_unlisted_workouts()', 'execute');  -- expected: false

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 2. An owner stores two workouts, the way the app does, and reads them back.
insert into public.almanac_workout_sessions (user_id, key, payload) values
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaaaaaaaaaaaaaaaaaa', '{"id":"s1","title":"Legs"}'),
  ('00000000-0000-0000-0000-000000000001', 'bbbbbbbbbbbbbbbbbbbbbbbb', '{"id":"s2","title":"Back"}')
on conflict (user_id, key) do update set user_id = excluded.user_id, key = excluded.key, payload = excluded.payload;
select count(*) from public.almanac_workout_sessions;  -- expected: 2

-- 3. Storing one again, or updating it, changes nothing but its time.
insert into public.almanac_workout_sessions (user_id, key, payload)
values ('00000000-0000-0000-0000-000000000001', 'aaaaaaaaaaaaaaaaaaaaaaaa', '{"id":"s1","title":"Changed"}')
on conflict (user_id, key) do update set user_id = excluded.user_id, key = excluded.key, payload = excluded.payload;
update public.almanac_workout_sessions set payload = '{"id":"x"}', key = 'cccccccccccccccccccccccc'
where key = 'bbbbbbbbbbbbbbbbbbbbbbbb';
select key, payload->>'id', payload->>'title' from public.almanac_workout_sessions order by key;
-- expected: aaaaaaaaaaaaaaaaaaaaaaaa | s1 | Legs
--           bbbbbbbbbbbbbbbbbbbbbbbb | s2 | Back

-- 4. Nothing is cleared while the account document lists no workouts.
select public.almanac_clear_unlisted_workouts();  -- expected: 0

-- 5. Once the document names only the first, the second goes after a day, and not before.
reset role;
update public.almanac_workspaces
set payload = payload || jsonb_build_object('rev', revision + 1,
      'workouts', '{"version":1,"refs":[["s1","aaaaaaaaaaaaaaaaaaaaaaaa"]]}'::jsonb),
    revision = revision + 1, change_id = gen_random_uuid()
where user_id = '00000000-0000-0000-0000-000000000001';
set local role authenticated;
select public.almanac_clear_unlisted_workouts();  -- expected: 0 (stored within the day)
reset role;
alter table public.almanac_workout_sessions disable trigger almanac_workout_sessions_stamp;
update public.almanac_workout_sessions set saved_at = now() - interval '2 days'
where user_id = '00000000-0000-0000-0000-000000000001';
alter table public.almanac_workout_sessions enable trigger almanac_workout_sessions_stamp;
set local role authenticated;
-- An unlisted row stored just now (a save in progress) is left alone.
insert into public.almanac_workout_sessions (user_id, key, payload)
values ('00000000-0000-0000-0000-000000000001', 'ffffffffffffffffffffffff', '{"id":"s9"}');
select public.almanac_clear_unlisted_workouts();  -- expected: 1
select key from public.almanac_workout_sessions order by key;
-- expected: aaaaaaaaaaaaaaaaaaaaaaaa
--           ffffffffffffffffffffffff

-- 6. Another account sees nothing and clears nothing of the first.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from public.almanac_workout_sessions;  -- expected: 0
select public.almanac_clear_unlisted_workouts();  -- expected: 0
delete from public.almanac_workout_sessions where user_id = '00000000-0000-0000-0000-000000000001';  -- expected: DELETE 0
reset role;
select count(*) from public.almanac_workout_sessions
where user_id = '00000000-0000-0000-0000-000000000001';  -- expected: 2

-- 7. Each of these is refused (run one at a time: the error aborts this transaction).
-- A name that is not a fingerprint:
-- insert into public.almanac_workout_sessions (user_id, key, payload)
-- values ('00000000-0000-0000-0000-000000000002', 'nope', '{"id":"s3"}');
-- Content with no id:
-- insert into public.almanac_workout_sessions (user_id, key, payload)
-- values ('00000000-0000-0000-0000-000000000002', 'dddddddddddddddddddddddd', '{"title":"no id"}');
-- A row stored for someone else (as the second account):
-- insert into public.almanac_workout_sessions (user_id, key, payload)
-- values ('00000000-0000-0000-0000-000000000001', 'dddddddddddddddddddddddd', '{"id":"s3"}');

rollback;
