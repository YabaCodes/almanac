-- Almanac init checks. Run as one transaction; ends in rollback, leaves no rows.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 1. insert T1 (updated 01:00Z, text a)
insert into public.entries (id, type, day, tz, text, created_at, updated_at)
values ('T1', 'note', '2027-01-01', 'UTC', 'a', '2027-01-01T01:00:00Z', '2027-01-01T01:00:00Z')
on conflict (id) do update set text = excluded.text, updated_at = excluded.updated_at;
-- 2. upsert an OLDER version (00:59Z) -> must be ignored
insert into public.entries (id, type, day, tz, text, created_at, updated_at)
values ('T1', 'note', '2027-01-01', 'UTC', 'old', '2027-01-01T01:00:00Z', '2027-01-01T00:59:00Z')
on conflict (id) do update set text = excluded.text, updated_at = excluded.updated_at;
select text from public.entries where id = 'T1';  -- expected: a

-- 3. upsert a NEWER version (01:01Z) -> must win
insert into public.entries (id, type, day, tz, text, created_at, updated_at)
values ('T1', 'note', '2027-01-01', 'UTC', 'b', '2027-01-01T01:00:00Z', '2027-01-01T01:01:00Z')
on conflict (id) do update set text = excluded.text, updated_at = excluded.updated_at;
select text from public.entries where id = 'T1';  -- expected: b

-- 4. another user sees nothing
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select count(*) from public.entries;  -- expected: 0
rollback;
