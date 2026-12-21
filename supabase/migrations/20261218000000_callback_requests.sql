-- Callback data must never become part of a public page, its draft or version history.
create table if not exists public.callback_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  phone text not null check (phone ~ '^\+7[0-9]{10}$'),
  name text not null check (char_length(name) <= 80),
  slot text not null check (slot in ('any', '09-12', '12-15', '15-18')),
  message text not null check (char_length(message) <= 600),
  page text not null check (char_length(page) <= 180),
  completed boolean not null default false
);
create index if not exists callback_requests_created on public.callback_requests (created_at desc);
alter table public.callback_requests enable row level security;
revoke all on public.callback_requests from public, anon, authenticated;
grant select, update (completed), delete on public.callback_requests to authenticated;

drop policy if exists callbacks_read on public.callback_requests;
create policy callbacks_read on public.callback_requests for select to authenticated
  using ((select public.cms_is_admin()));
drop policy if exists callbacks_update on public.callback_requests;
create policy callbacks_update on public.callback_requests for update to authenticated
  using ((select public.cms_is_admin())) with check ((select public.cms_is_admin()));
drop policy if exists callbacks_remove on public.callback_requests;
create policy callbacks_remove on public.callback_requests for delete to authenticated
  using (completed and (select public.cms_is_admin()));

-- Only this function accepts public writes. Return no contact data, even on a retry.
create or replace function public.request_callback(
  phone_number text, caller_name text, preferred_slot text, comment_text text,
  source_page text, consent boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if consent is not true or source_page !~ '^/[a-zA-Z0-9/_-]*$' then
    raise exception 'Invalid callback request' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(5959002);
  if exists (
    select 1 from public.callback_requests
    where created_at > now() - interval '10 minutes' and not completed
      and phone = phone_number and name = btrim(caller_name)
      and slot = preferred_slot and message = btrim(comment_text)
  ) then return true; end if;
  if (select count(*) from public.callback_requests
      where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Too many callback requests' using errcode = 'P0001';
  end if;
  insert into public.callback_requests(phone, name, slot, message, page)
    values (phone_number, btrim(caller_name), preferred_slot, btrim(comment_text), source_page);
  return true;
end
$$;
revoke all on function public.request_callback(text,text,text,text,text,boolean) from public;
grant execute on function public.request_callback(text,text,text,text,text,boolean) to anon, authenticated;
