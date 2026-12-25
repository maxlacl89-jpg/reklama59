-- Keep the last actual change across successful checks that find no difference.
alter table public.hh_sync_state add column if not exists last_change jsonb;
update public.hh_sync_state
   set last_change = jsonb_build_object('date', last_success_at, 'addedJobs', last_added_jobs,
                                       'archivedJobs', last_archived_jobs)
 where last_change is null and last_success_at is not null
   and (last_added > 0 or last_archived > 0)
   and last_added_jobs is not null and last_archived_jobs is not null;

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
    'lastAttempt', state.last_attempt_at,
    'lastChange', state.last_change,
    'lastSuccess', state.last_success_at,
    'added', state.last_added,
    'archived', state.last_archived,
    'addedJobs', state.last_added_jobs,
    'archivedJobs', state.last_archived_jobs,
    'failed', state.last_attempt_at is distinct from state.last_success_at
  );
end;
$$;
revoke all on function public.hh_sync_admin(boolean) from public, anon;
grant execute on function public.hh_sync_admin(boolean) to authenticated;

-- Only the worker can acknowledge a request. A scheduled run must never
-- acknowledge a newer request that arrived while it was fetching the RSS.

create or replace function public.hh_sync_worker(
  finished integer default null, succeeded boolean default null,
  added_jobs jsonb default null, archived_jobs jsonb default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  stamp timestamptz := clock_timestamp();
begin
  if succeeded and (jsonb_typeof(added_jobs) is distinct from 'array'
                    or jsonb_typeof(archived_jobs) is distinct from 'array') then
    raise exception 'Missing vacancy lists';
  end if;
  if succeeded is not null then
    update public.hh_sync_state
       set completed = coalesce(finished, completed),
           last_attempt_at = stamp,
           last_change = case when succeeded and
             (jsonb_array_length(added_jobs) > 0 or jsonb_array_length(archived_jobs) > 0)
             then jsonb_build_object('date', stamp, 'addedJobs', added_jobs, 'archivedJobs', archived_jobs)
             else last_change end,
           last_added_jobs = case when succeeded then added_jobs else last_added_jobs end,
           last_archived_jobs = case when succeeded then archived_jobs else last_archived_jobs end,
           last_added = case when succeeded then jsonb_array_length(added_jobs) else last_added end,
           last_archived = case when succeeded then jsonb_array_length(archived_jobs) else last_archived end,
           last_success_at = case when succeeded then stamp else last_success_at end
     where singleton and (finished is null or finished between completed + 1 and requested);
  end if;
  return (select jsonb_build_object('pending', case when requested > completed then requested end)
          from public.hh_sync_state where singleton);
end;
$$;
revoke all on function public.hh_sync_worker(integer, boolean, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.hh_sync_worker(integer, boolean, jsonb, jsonb) to service_role;
notify pgrst, 'reload schema';
