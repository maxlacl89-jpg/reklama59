-- Installed only by the local Docker kit. No Git credentials or commands enter the DB.
create table if not exists public.local_git (
  singleton boolean primary key default true check (singleton),
  seen_at timestamptz, ticket uuid, requested_at timestamptz,
  revision integer, claimed boolean not null default false,
  succeeded boolean, message text
);
alter table public.local_git enable row level security;
revoke all on public.local_git from public, anon, authenticated;
insert into public.local_git default values on conflict do nothing;
alter table public.local_git add column if not exists action text not null default 'push';
alter table public.local_git add column if not exists applied boolean not null default false;

drop function if exists public.local_git_admin(integer);
create or replace function public.local_git_admin(send_revision integer default null, pull_revision integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job public.local_git;
  ready boolean;
  pending boolean;
begin
  if not public.cms_is_admin() or not exists (
    select 1 from auth.users where id = auth.uid() and email = 'editor@example.test'
  ) then raise exception 'Administrator required' using errcode = '42501'; end if;
  select * into strict job from public.local_git for update;
  ready := coalesce(job.seen_at > now() - interval '20 seconds', false);
  pending := job.ticket is not null and job.succeeded is null
    and job.requested_at > now() - interval '12 minutes';
  if send_revision is not null or pull_revision is not null then
    if pending or (send_revision is not null and pull_revision is not null) then
      raise sqlstate 'PT409' using message = 'Операция Git уже выполняется. Дождитесь результата.';
    end if;
    if not ready then raise exception 'Git offline' using errcode = 'P0059'; end if;
    if coalesce(send_revision,pull_revision) is distinct from (select revision from public.cms_directions) then
      raise sqlstate 'PT409' using message = 'Публикация изменилась в другой вкладке. Обновите страницу.';
    end if;
    update public.local_git set ticket = gen_random_uuid(), requested_at = clock_timestamp(),
      revision = coalesce(send_revision,pull_revision), claimed = false, applied = false, succeeded = null, message = null,
      action = case when pull_revision is null then 'push' else 'pull' end
      returning * into job;
    pending := true;
  end if;
  return jsonb_build_object('ready',ready, 'ticket',job.ticket, 'pending',pending, 'action',job.action,
    'success',job.succeeded, 'message',job.message, 'applied',job.applied);
end;
$$;
revoke all on function public.local_git_admin(integer,integer) from public, anon;
grant execute on function public.local_git_admin(integer,integer) to authenticated;

create or replace function public.local_git_worker(
  finished uuid default null, ok boolean default null, result text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare job public.local_git;
begin
  if finished is not null then
    update public.local_git set succeeded = ok, message = left(result,300), seen_at = clock_timestamp()
      where ticket = finished and claimed and succeeded is null;
    return null;
  end if;
  update public.local_git set seen_at = clock_timestamp()
    where seen_at is null or seen_at < now() - interval '5 seconds';
  update public.local_git set claimed = true
    where ticket is not null and not claimed and succeeded is null
    and requested_at > now() - interval '20 seconds'
    returning * into job;
  if found then
    return jsonb_build_object('ticket',job.ticket,'action',job.action,
      'draft',case when job.action = 'pull' then (select draft from public.cms_directions) end,
      'changed',job.revision is distinct from (select revision from public.cms_directions),
      'content',public.cms_directions_public());
  end if;
  update public.local_git set succeeded = false, message = 'Операция прервана. Проверьте Git и повторите.'
    where ticket is not null and succeeded is null and
      (requested_at < now() - interval '12 minutes' or
        (not claimed and requested_at <= now() - interval '20 seconds'));
  return null;
end;
$$;
revoke all on function public.local_git_worker(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.local_git_worker(uuid, boolean, text) to service_role;

-- Commit both snapshots in one transaction, using the CMS's normal content and image validation.
create or replace function public.local_git_apply(job_id uuid, publication jsonb, new_draft jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  task public.local_git;
  page public.cms_directions;
  rev integer;
begin
  select * into strict task from public.local_git where ticket = job_id and claimed
    and action = 'pull' and succeeded is null and requested_at > now() - interval '12 minutes' for update;
  select * into strict page from public.cms_directions for update;
  if page.revision <> task.revision then
    raise sqlstate 'PT409' using message = 'Локальные данные изменились во время обновления.';
  end if;
  perform set_config('request.jwt.claim.sub',(select id::text from auth.users where email='editor@example.test'),true);
  rev := page.revision;
  if publication is distinct from public.cms_directions_public() then
    perform public.cms_directions_admin('save',rev,publication);
    perform public.cms_directions_admin('publish',rev + 1);
    rev := rev + 2;
  end if;
  if new_draft is distinct from (select draft from public.cms_directions) then
    perform public.cms_directions_admin('save',rev,new_draft);
    rev := rev + 1;
  end if;
  update public.local_git set applied = true where ticket = job_id;
  return rev;
end;
$$;
revoke all on function public.local_git_apply(uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.local_git_apply(uuid,jsonb,jsonb) to service_role;
