-- Finished years, each in a document of its own, beside the account document.
--
-- The account document is written whole on every save. Once a finished year
-- can no longer be reopened, the app stores it here (the year as it ended,
-- with the workouts and body check-ins up to its last day) and leaves a
-- marker with this document's id in the account.
--
-- A document is written once and never changed or removed by the app, so one
-- that an account's marker points at cannot be written over by another device
-- storing the same year at the same moment. A row no marker points at (an
-- attempt that lost that race, or a year stored again after a backup was
-- restored) is simply never read.
create table public.almanac_workspace_years (
  user_id uuid not null references public.almanac_workspaces(user_id) on delete cascade,
  year int not null check (year between 2000 and 2999),
  id uuid not null,
  payload jsonb not null check (
    jsonb_typeof(payload)='object'
    and payload ?& array['version','year','id','snapshot','sessions','measures']
    and (payload->>'version')::int=1
    and (payload->>'year')::int=year
    and payload->>'id'=id::text
    and jsonb_typeof(payload->'snapshot')='object'
    and jsonb_typeof(payload->'sessions')='array'
    and jsonb_typeof(payload->'measures')='array'
  ),
  saved_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.almanac_workspace_years enable row level security;
revoke all on public.almanac_workspace_years from public, anon, authenticated;
grant select, insert on public.almanac_workspace_years to authenticated;
create policy read_own_years on public.almanac_workspace_years for select to authenticated using ((select auth.uid())=user_id);
create policy store_own_years on public.almanac_workspace_years for insert to authenticated with check ((select auth.uid())=user_id);
notify pgrst, 'reload schema';
