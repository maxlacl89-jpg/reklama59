-- This row belongs to the feed, independent of CMS drafts and publications.
create table if not exists public.hh_sync_state (
  singleton boolean primary key default true check (singleton),
  requested integer not null default 0,
  completed integer not null default 0 check (completed between 0 and requested),
  requested_at timestamptz,
  last_attempt_at timestamptz,
  last_success_at timestamptz
);
alter table public.hh_sync_state enable row level security;
revoke all on public.hh_sync_state from public, anon, authenticated;
insert into public.hh_sync_state default values on conflict do nothing;

create or replace function public.hh_sync_admin(request_refresh boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  state public.hh_sync_state;
begin
  if not public.cms_is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  if request_refresh then
    -- A double click or another editor joins the same pending request.
    update public.hh_sync_state
       set requested = requested + 1, requested_at = clock_timestamp()
     where singleton and requested = completed;
  end if;
  select * into strict state from public.hh_sync_state where singleton;
  return jsonb_build_object(
    'pending', state.requested > state.completed,
    'delayed', state.requested > state.completed and state.requested_at < now() - interval '60 seconds',
    'lastSuccess', state.last_success_at,
    'failed', state.last_attempt_at is distinct from state.last_success_at
  );
end;
$$;
revoke all on function public.hh_sync_admin(boolean) from public, anon;
grant execute on function public.hh_sync_admin(boolean) to authenticated;

-- Only the worker can acknowledge a request. A scheduled run must never
-- acknowledge a newer request that arrived while it was fetching the RSS.
create or replace function public.hh_sync_worker(finished integer default null, succeeded boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  stamp timestamptz := clock_timestamp();
begin
  if succeeded is not null then
    update public.hh_sync_state
       set completed = coalesce(finished, completed),
           last_attempt_at = stamp,
           last_success_at = case when succeeded then stamp else last_success_at end
     where singleton and (finished is null or finished between completed + 1 and requested);
  end if;
  return (select jsonb_build_object('pending', case when requested > completed then requested end)
          from public.hh_sync_state where singleton);
end;
$$;
revoke all on function public.hh_sync_worker(integer, boolean) from public, anon, authenticated;
grant execute on function public.hh_sync_worker(integer, boolean) to service_role;
notify pgrst, 'reload schema';
