create table public.cms_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.cms_admins enable row level security;
revoke all on public.cms_admins from anon, authenticated;

create function public.cms_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.cms_admins where user_id = auth.uid()) $$;
revoke all on function public.cms_is_admin() from public;
grant execute on function public.cms_is_admin() to authenticated, anon;

create table public.cms_directions_versions (
  id bigint generated always as identity primary key,
  content jsonb not null
);
create table public.cms_directions (
  singleton boolean primary key default true check (singleton),
  revision integer not null default 0,
  draft jsonb not null default '{}',
  published bigint references public.cms_directions_versions,
  previous bigint references public.cms_directions_versions
);
alter table public.cms_directions enable row level security;
alter table public.cms_directions_versions enable row level security;
revoke all on public.cms_directions, public.cms_directions_versions from anon, authenticated;

insert into public.cms_directions_versions(content) values ('{}');
insert into public.cms_directions(published)
select id from public.cms_directions_versions;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('directions', 'directions', false, 5242880, array['image/jpeg']);

create function public.cms_directions_image_published(object_name text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.cms_directions_versions v
    cross join lateral jsonb_each(v.content) as field
    where field.value->>'object' = object_name
  )
$$;
revoke all on function public.cms_directions_image_published(text) from public;
grant execute on function public.cms_directions_image_published(text) to anon, authenticated;

create policy "Read previously published directions images or admin uploads"
on storage.objects for select to anon, authenticated
using (bucket_id = 'directions' and
  (public.cms_is_admin() or public.cms_directions_image_published(name)));
create policy "Upload directions images as admin"
on storage.objects for insert to authenticated
with check (bucket_id = 'directions' and public.cms_is_admin()
  and name ~ '^[0-9a-f-]{36}\.jpg$');

create function public.cms_directions_public() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select v.content from public.cms_directions p
  join public.cms_directions_versions v on v.id = p.published
$$;
revoke all on function public.cms_directions_public() from public;
grant execute on function public.cms_directions_public() to anon, authenticated;

create function public.cms_directions_admin(
  operation text, expected_revision integer default null, payload jsonb default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  page public.cms_directions%rowtype;
  version_id bigint;
begin
  if not public.cms_is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  select * into strict page from public.cms_directions for update;
  if operation is distinct from 'read' then
    if expected_revision is distinct from page.revision then
      raise exception 'The draft has changed. Reload before continuing.' using errcode = '40001';
    end if;
    if operation = 'save' then
      if payload is null or jsonb_typeof(payload) <> 'object' or octet_length(payload::text) > 262144
         or exists (
           select 1 from jsonb_each(payload) as field
           where case
             when field.key ~ '^(hero[.]photo|card[.](prom|gos|retail|zastroy|design|print|transport|razmesh|suveniry|smb)[.]photo)$' then
               case when jsonb_typeof(field.value) = 'object'
                     and jsonb_typeof(field.value->'alt') = 'string'
                     and length(field.value->>'alt') <= 1000
                     and jsonb_typeof(field.value->'x') = 'number'
                     and jsonb_typeof(field.value->'y') = 'number'
               then (field.value->>'x')::numeric not between 0 and 100
                 or (field.value->>'y')::numeric not between 0 and 100
                 or (field.value ? 'object' and not exists (
                   select 1 from storage.objects o where o.bucket_id = 'directions' and o.name = field.value->>'object'
                 ))
               else true end
             when field.key ~ '^(hero[.](title|summary|link|action)|catalog[.]title|card[.](prom|gos|retail|zastroy|design|print|transport|razmesh|suveniry|smb)[.](title|summary|link)|form[.](heading|note|name|phone|submit|instructions|namePlaceholder|phonePlaceholder|nameError|phoneError|subject))$' then
               jsonb_typeof(field.value) <> 'string' or length(field.value #>> '{}') > 4000
             else true
           end
         ) then
        raise exception 'Invalid directions content or missing upload' using errcode = '22023';
      end if;
      update public.cms_directions set draft = payload, revision = revision + 1
        returning * into page;
    elsif operation = 'publish' then
      insert into public.cms_directions_versions(content) values (page.draft) returning id into version_id;
      update public.cms_directions set published = version_id, previous = page.published, revision = revision + 1
        returning * into page;
    elsif operation = 'rollback' and page.previous is not null then
      update public.cms_directions set published = page.previous, previous = page.published, revision = revision + 1
        returning * into page;
    else
      raise exception 'Invalid directions operation' using errcode = '22023';
    end if;
  end if;
  return jsonb_build_object('revision', page.revision, 'draft', page.draft, 'canRollback', page.previous is not null);
end
$$;
revoke all on function public.cms_directions_admin(text, integer, jsonb) from public;
grant execute on function public.cms_directions_admin(text, integer, jsonb) to authenticated;
