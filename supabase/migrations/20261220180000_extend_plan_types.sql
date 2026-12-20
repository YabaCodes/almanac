-- Widen the existing check atomically. No plan, policy, trigger or other table changes.
alter table public.plans
  drop constraint plans_kind_check,
  add constraint plans_kind_check check (
    kind in ('rhythm','pillar','money','progress','obligation','expense','destination','intention')
  );
