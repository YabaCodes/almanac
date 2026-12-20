-- Almanac plans and streak checks (after 20261220170000_plans_and_streaks.sql). Run as one transaction;
-- ends in rollback, leaves no rows. Run on a branch or after review, never as part of applying the migration.
begin;

-- 1. The kind check on plans lists exactly the five kinds, and habits_kind_check now allows streak.
select conname, pg_get_constraintdef(oid) from pg_constraint
where conrelid in ('public.plans'::regclass, 'public.habits'::regclass) and conname in ('plans_kind_check', 'habits_kind_check')
order by conname;
-- expected: habits_kind_check | CHECK (kind = ANY (ARRAY['done','count','minutes','streak']))
--           plans_kind_check  | CHECK (kind = ANY (ARRAY['rhythm','pillar','money','progress','obligation']))

-- 2. Row-level security is on, with one owner policy for authenticated, and anon has no privileges.
select relrowsecurity from pg_class where oid = 'public.plans'::regclass;  -- expected: true
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'plans';
-- expected: plans_owner | ALL | {authenticated}
select count(*) from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'plans' and grantee = 'anon';  -- expected: 0

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 3. Insert fills user_id and synced_at and defaults data to {}.
insert into public.plans (id, kind, title, created_at, updated_at)
values ('P1', 'money', 'Fund', '2027-01-01T01:00:00Z', '2027-01-01T01:00:00Z');
select user_id = '00000000-0000-0000-0000-000000000001'::uuid as mine, data, synced_at is not null as stamped
from public.plans where id = 'P1';  -- expected: true | {} | true

-- 4. Last writer wins: an older upsert is ignored, a newer one wins.
insert into public.plans (id, kind, title, created_at, updated_at)
values ('P1', 'money', 'old', '2027-01-01T01:00:00Z', '2027-01-01T00:59:00Z')
on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at;
select title from public.plans where id = 'P1';  -- expected: Fund
insert into public.plans (id, kind, title, data, created_at, updated_at)
values ('P1', 'money', 'Fund 2', '{"saved": 5}', '2027-01-01T01:00:00Z', '2027-01-01T01:01:00Z')
on conflict (id) do update set title = excluded.title, data = excluded.data, updated_at = excluded.updated_at;
select title, data from public.plans where id = 'P1';  -- expected: Fund 2 | {"saved": 5}

-- 5. An unknown kind is refused (run on its own: the error aborts this transaction).
-- insert into public.plans (id, kind, title, created_at, updated_at)
-- values ('P2', 'weird', 'x', '2027-01-01T01:00:00Z', '2027-01-01T01:00:00Z');
-- expected: ERROR 23514 plans_kind_check

-- 6. A streak habit is accepted; an unknown habit kind is still refused (same note as 5 for the second).
insert into public.habits (id, name, icon, kind, created_at, updated_at)
values ('H1', 'No sugar', 'leaf', 'streak', '2027-01-01T01:00:00Z', '2027-01-01T01:00:00Z');
select kind from public.habits where id = 'H1';  -- expected: streak
-- insert into public.habits (id, name, icon, kind, created_at, updated_at)
-- values ('H2', 'x', 'leaf', 'weird', '2027-01-01T01:00:00Z', '2027-01-01T01:00:00Z');
-- expected: ERROR 23514 habits_kind_check

-- 7. Another user sees no plans and cannot take over P1 (the update is filtered out by row-level security).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from public.plans;  -- expected: 0
update public.plans set title = 'stolen' where id = 'P1';  -- expected: UPDATE 0

-- 8. The public key reads nothing.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
-- select count(*) from public.plans;  -- expected: ERROR 42501 permission denied for table plans
rollback;
