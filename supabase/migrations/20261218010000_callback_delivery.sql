-- One reference per active channel. Bitrix is reserved, with no jobs or backfill.
create table if not exists public.callback_channels (
  channel text primary key check (channel in ('mail','bitrix')),
  configured boolean not null default false,
  checked_at timestamptz
);
alter table public.callback_channels enable row level security;
revoke all on public.callback_channels from public, anon, authenticated;
grant select on public.callback_channels to authenticated;
drop policy if exists callback_channel_admin on public.callback_channels;
create policy callback_channel_admin on public.callback_channels for select to authenticated
  using ((select public.cms_is_admin()));
insert into public.callback_channels(channel) values ('mail'),('bitrix') on conflict do nothing;
create or replace function public.callback_mail_status(ready boolean) returns void
language sql security definer set search_path = '' as $$
  update public.callback_channels set configured = ready, checked_at = now() where channel = 'mail';
$$;
revoke all on function public.callback_mail_status(boolean) from public, anon, authenticated;
grant execute on function public.callback_mail_status(boolean) to service_role;

create table if not exists public.callback_deliveries (
  request_id uuid references public.callback_requests(id) on delete cascade,
  channel text references public.callback_channels(channel),
  attempts integer not null default 0,
  next_try timestamptz not null default now(),
  lease uuid,
  sent_at timestamptz,
  failed boolean not null default false,
  primary key (request_id, channel)
);
create index if not exists callback_delivery_ready on public.callback_deliveries(channel,next_try)
  where sent_at is null;
alter table public.callback_deliveries enable row level security;
revoke all on public.callback_deliveries from public, anon, authenticated;
grant select (request_id, channel, sent_at, failed) on public.callback_deliveries to authenticated;
drop policy if exists callback_delivery_admin on public.callback_deliveries;
create policy callback_delivery_admin on public.callback_deliveries for select to authenticated
  using ((select public.cms_is_admin()));

create or replace function public.enqueue_callback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.callback_deliveries(request_id,channel)
    values (new.id,'mail');
  return new;
end $$;
revoke all on function public.enqueue_callback() from public, anon, authenticated;
create or replace trigger callback_after_insert after insert on public.callback_requests
  for each row execute function public.enqueue_callback();

-- A worker that dies before acknowledging a job releases it automatically after 5 minutes.
create or replace function public.take_callback(channel_name text) returns jsonb
language sql security definer set search_path = '' as $$
  with picked as (
    select request_id from public.callback_deliveries
    where channel = channel_name and sent_at is null and next_try <= now()
    order by next_try, request_id limit 1 for update skip locked
  ), claimed as (
    update public.callback_deliveries d
    set attempts = attempts + 1, lease = gen_random_uuid(), next_try = now() + interval '5 minutes'
    from picked p where d.request_id = p.request_id and d.channel = channel_name
    returning d.request_id,d.lease
  )
  select to_jsonb(r) || jsonb_build_object('lease', c.lease)
    from claimed c join public.callback_requests r on c.request_id = r.id;
$$;
create or replace function public.finish_callback(ticket uuid, delivered boolean) returns boolean
language sql security definer set search_path = '' as $$
  with recorded as (
    update public.callback_deliveries set
      sent_at = case when delivered then now() end,
      failed = not delivered,
      next_try = now() + make_interval(mins => least(60, 1 << least(attempts - 1, 6))),
      lease = null
    where lease = ticket and sent_at is null returning 1
  ) select exists(select 1 from recorded);
$$;
revoke all on function public.take_callback(text), public.finish_callback(uuid,boolean) from public, anon, authenticated;
grant execute on function public.take_callback(text), public.finish_callback(uuid,boolean) to service_role;
