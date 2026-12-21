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

create or replace function public.local_git_admin(send_revision integer default null)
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
    and job.requested_at > now() - interval '5 minutes';
  if send_revision is not null and not pending then
    if not ready then raise exception 'Git offline' using errcode = 'P0059'; end if;
    if send_revision is distinct from (select revision from public.cms_directions) then
      raise sqlstate 'PT409' using message = 'Публикация изменилась в другой вкладке. Обновите страницу.';
    end if;
    update public.local_git set ticket = gen_random_uuid(), requested_at = clock_timestamp(),
      revision = send_revision, claimed = false, succeeded = null, message = null
      returning * into job;
    pending := true;
  end if;
  return jsonb_build_object('ready',ready, 'ticket',job.ticket, 'pending',pending,
    'success',job.succeeded, 'message',job.message);
end;
$$;
revoke all on function public.local_git_admin(integer) from public, anon;
grant execute on function public.local_git_admin(integer) to authenticated;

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
    return jsonb_build_object('ticket',job.ticket,
      'changed',job.revision is distinct from (select revision from public.cms_directions),
      'content',public.cms_directions_public());
  end if;
  update public.local_git set succeeded = false, message = 'Отправка прервана. Проверьте Git и повторите.'
    where ticket is not null and succeeded is null and
      (requested_at < now() - interval '5 minutes' or
        (not claimed and requested_at <= now() - interval '20 seconds'));
  return null;
end;
$$;
revoke all on function public.local_git_worker(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.local_git_worker(uuid, boolean, text) to service_role;
