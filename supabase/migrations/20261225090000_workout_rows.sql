-- Workouts, each in a row of its own, beside the account document.
--
-- The account document is written whole on every save, and a logged workout
-- is by far the largest thing in it: a year of training would make every
-- tick of a habit resend the whole year. So the app stores each workout as
-- a row here, named by a fingerprint of its content, and the account
-- document carries only the list of those names (payload.workouts.refs).
--
-- A row is never changed: an edited workout is a new row under a new name.
-- The account document, with its revision guard, stays the one record of
-- what the account holds; it is saved only after the rows it names. Storing
-- a row that is already there only marks it as still in use.
--
-- Rows that the account document no longer names (earlier versions of an
-- edited workout, the workouts of a year since stored apart) are removed by
-- almanac_clear_unlisted_workouts(), which the app calls now and then. It
-- reads the document as it is at that moment and leaves alone anything
-- stored or marked in the last day, so a save in progress loses nothing.
--
-- Until this table exists the app keeps workouts in the account document,
-- as before.

create table public.almanac_workout_sessions (
  user_id uuid not null references public.almanac_workspaces(user_id) on delete cascade,
  key text not null check (key ~ '^[0-9a-f]{24}$'),
  -- coalesce: a missing id makes the comparison null, which a check lets through.
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and coalesce(jsonb_typeof(payload->'id') = 'string', false)
  ),
  saved_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- The time a row was last stored or marked is the server's, never the app's.
create function almanac_archive.stamp_workout_row() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.saved_at := now();
  -- A row is its content: storing it again marks it as in use and changes
  -- nothing else about it.
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.key := old.key;
    new.payload := old.payload;
  end if;
  return new;
end $$;
revoke all on function almanac_archive.stamp_workout_row() from public, anon, authenticated;
create trigger almanac_workout_sessions_stamp before insert or update on public.almanac_workout_sessions
for each row execute function almanac_archive.stamp_workout_row();

alter table public.almanac_workout_sessions enable row level security;
revoke all on public.almanac_workout_sessions from public, anon, authenticated;
-- Update is granted so a row can be stored again (an upsert); the trigger
-- above lets that change nothing but its time.
grant select, insert, update, delete on public.almanac_workout_sessions to authenticated;
create policy read_own_workouts on public.almanac_workout_sessions for select to authenticated using ((select auth.uid())=user_id);
create policy store_own_workouts on public.almanac_workout_sessions for insert to authenticated with check ((select auth.uid())=user_id);
create policy mark_own_workouts on public.almanac_workout_sessions for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy clear_own_workouts on public.almanac_workout_sessions for delete to authenticated using ((select auth.uid())=user_id);

-- Remove the caller's rows that their account document does not name.
-- Runs as the caller, so row security limits it to their own rows.
create function public.almanac_clear_unlisted_workouts() returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  doc jsonb;
  gone integer;
begin
  if me is null then
    return 0;
  end if;
  select payload into doc from public.almanac_workspaces where user_id = me;
  -- Nothing is cleared unless the document is there and lists its workouts.
  if doc is null or jsonb_typeof(doc->'workouts'->'refs') is distinct from 'array' then
    return 0;
  end if;
  delete from public.almanac_workout_sessions w
  where w.user_id = me
    and w.saved_at < now() - interval '1 day'
    and not exists (
      select 1 from jsonb_array_elements(doc->'workouts'->'refs') r
      where r->>1 = w.key
    );
  get diagnostics gone = row_count;
  return gone;
end $$;
revoke all on function public.almanac_clear_unlisted_workouts() from public, anon;
grant execute on function public.almanac_clear_unlisted_workouts() to authenticated;

notify pgrst, 'reload schema';
