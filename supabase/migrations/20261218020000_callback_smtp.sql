-- Only the mail worker can obtain a decrypted credential. No table is in the REST schema.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists r59_private;
revoke all on schema r59_private from public, anon, authenticated, service_role;
create table if not exists r59_private.smtp_key (
  singleton boolean primary key default true check(singleton),
  secret text not null
);
insert into r59_private.smtp_key(secret)
  values (encode(extensions.gen_random_bytes(32),'hex')) on conflict do nothing;

create table if not exists r59_private.smtp (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 0,
  draft jsonb,
  active jsonb,
  enabled boolean not null default false,
  test_id uuid,
  requested timestamptz,
  outcome text,
  verified boolean not null default false
);
insert into r59_private.smtp default values on conflict do nothing;
revoke all on r59_private.smtp_key,r59_private.smtp from public,anon,authenticated,service_role;

create or replace function public.callback_smtp_admin(
  operation text default 'read', version_no integer default null, payload jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s r59_private.smtp;
  server_name text;
  smtp_port text;
  login_name text;
  sender text;
  encrypted text;
  next_config jsonb;
  worker_online boolean;
begin
  if not public.cms_is_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select * into strict s from r59_private.smtp for update;
  select coalesce(checked_at > now() - interval '3 minutes', false) into worker_online
    from public.callback_channels where channel='mail';
  if s.outcome in ('queued','sending') and s.requested < now() - interval '2 minutes' then
    update r59_private.smtp set outcome='timeout',test_id=null returning * into s;
  end if;
  if operation is distinct from 'read' then
    if version_no is distinct from s.revision then raise exception 'STALE'; end if;
    if s.outcome in ('queued','sending') and operation <> 'pause' then raise exception 'BUSY'; end if;
    if operation in ('save','test') then
      if operation='test' and s.requested > now() - interval '30 seconds' then raise exception 'COOLDOWN'; end if;
      server_name := lower(btrim(coalesce(payload->>'host','')));
      smtp_port := coalesce(payload->>'port','');
      login_name := btrim(coalesce(payload->>'login',''));
      sender := btrim(coalesce(payload->>'sender',''));
      if sender='' then sender := login_name; end if;
      if length(server_name)>253 or server_name !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,63}$'
         or smtp_port not in ('465','587') then raise exception 'BAD_HOST'; end if;
      if length(login_name) not between 1 and 254 or login_name ~ '[[:cntrl:]]'
         or length(sender)>254 or sender !~ '^[A-Za-z0-9_+.%=-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$'
         then raise exception 'BAD_ADDRESS'; end if;
      if coalesce(payload->>'password','') <> '' then
        if length(payload->>'password') > 1024 or payload->>'password' ~ '[[:cntrl:]]' then raise exception 'BAD_PASSWORD'; end if;
        select encode(extensions.pgp_sym_encrypt(payload->>'password', secret,'cipher-algo=aes256'),'base64')
          into encrypted from r59_private.smtp_key;
      elsif s.draft->>'host' = server_name and s.draft->>'port' = smtp_port and s.draft->>'login' = login_name then
        encrypted := s.draft->>'encrypted';
      else
        raise exception 'PASSWORD_REQUIRED';
      end if;
      next_config := jsonb_build_object('host',server_name,'port',smtp_port,'login',login_name,'sender',sender,'encrypted',encrypted);
      if next_config is distinct from s.draft then
        update r59_private.smtp set draft = next_config, verified=false, outcome=null, test_id=null;
      end if;
      if operation='test' then
        update r59_private.smtp set outcome='queued',test_id=gen_random_uuid(),requested=now(),verified=false;
      end if;
    elsif operation='enable' then
      if not s.verified or s.draft is null then raise exception 'TEST_REQUIRED'; end if;
      update r59_private.smtp set enabled=true,active=draft;
    elsif operation='pause' then
      update r59_private.smtp set enabled=false;
    else
      raise exception 'BAD_OPERATION';
    end if;
    update r59_private.smtp set revision=revision+1 returning * into s;
  end if;

  return jsonb_build_object(
    'version',s.revision,'config',s.draft - 'encrypted','hasPassword',s.draft is not null,
    'enabled',s.enabled,'current',s.enabled and s.active is not distinct from s.draft,
    'verified',s.verified,'outcome',s.outcome,'requested',s.requested,'online',worker_online,
    'waiting',(select count(*) from public.callback_deliveries where channel='mail' and sent_at is null)
  );
end $$;
revoke all on function public.callback_smtp_admin(text,integer,jsonb) from public, anon;
grant execute on function public.callback_smtp_admin(text,integer,jsonb) to authenticated;

create or replace function r59_private.mail_credentials(config jsonb) returns jsonb
language sql stable strict set search_path = '' as $$
  select jsonb_build_object('SMTP_HOST',config->>'host','SMTP_PORT',config->>'port',
    'SMTP_LOGIN',config->>'login','SMTP_FROM',config->>'sender',
    'SMTP_PASSWORD',extensions.pgp_sym_decrypt(decode(config->>'encrypted','base64'),secret))
    from r59_private.smtp_key;
$$;
revoke all on function r59_private.mail_credentials(jsonb) from public, anon, authenticated, service_role;

-- Claim a test exactly once. Never automatically repeat a test after an ambiguous failure.
create or replace function public.callback_smtp_worker(known_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s r59_private.smtp;
  response jsonb;
begin
  select * into strict s from r59_private.smtp for update;
  response := jsonb_build_object('version',s.revision,'managed',s.draft is not null);
  if s.enabled and s.revision is distinct from known_version then
    response := response || jsonb_build_object('config',r59_private.mail_credentials(s.active));
  end if;
  if s.outcome='queued' and s.requested > now() - interval '2 minutes' then
    update r59_private.smtp set outcome='sending';
    response := response || jsonb_build_object('test',r59_private.mail_credentials(s.draft),'ticket',s.test_id);
  end if;
  return response;
end $$;

create or replace function public.callback_smtp_result(ticket uuid, result_code text) returns void
language sql security definer set search_path = '' as $$
  update r59_private.smtp set test_id=null, outcome=result_code, verified=(result_code='sent')
    where test_id=ticket and outcome='sending'
      and result_code in ('sent','auth','tls','unreachable','rejected','timeout','failed');
$$;
revoke all on function public.callback_smtp_worker(integer), public.callback_smtp_result(uuid,text) from public, anon, authenticated;
grant execute on function public.callback_smtp_worker(integer), public.callback_smtp_result(uuid,text) to service_role;
