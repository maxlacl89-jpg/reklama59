-- Extend the pilot in place so published versions, accounts and existing uploads survive.
update storage.buckets set allowed_mime_types = array['image/jpeg','image/webp'] where id = 'directions';
drop policy if exists "Upload directions images as admin" on storage.objects;
create policy "Upload directions images as admin" on storage.objects for insert to authenticated
with check (bucket_id = 'directions' and public.cms_is_admin() and name ~ '^[0-9a-f-]{36}[.](jpg|webp)$');

create or replace function public.cms_directions_admin(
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
      if payload is null or jsonb_typeof(payload) <> 'object' or octet_length(payload::text) > 4194304
         or exists (
           select 1 from jsonb_each(payload) as field
           where case
             when (field.key ~ '^site[.][a-zA-Z0-9_.-]{1,140}$' and jsonb_typeof(field.value) = 'object') or field.key ~ '^(hero[.]photo|card[.](prom|gos|retail|zastroy|design|print|transport|razmesh|suveniry|smb)[.]photo)$' then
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
             when field.key ~ '^site[.][a-zA-Z0-9_.-]{1,140}$' or field.key ~ '^(hero[.](title|summary|link|action)|catalog[.]title|card[.](prom|gos|retail|zastroy|design|print|transport|razmesh|suveniry|smb)[.](title|summary|link)|form[.](heading|note|name|phone|submit|instructions|namePlaceholder|phonePlaceholder|nameError|phoneError|subject))$' then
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
