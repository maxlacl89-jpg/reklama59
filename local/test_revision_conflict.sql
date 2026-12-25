-- Run only against an isolated, seeded test site. Always roll back this test.
\set ON_ERROR_STOP on
begin;
do $$
declare
  editor_id uuid;
  rev integer;
  op text;
begin
  select user_id into strict editor_id from public.cms_admins limit 1;
  perform set_config('request.jwt.claim.sub', editor_id::text, true);
  rev := (public.cms_directions_admin('read')->>'revision')::integer;
  foreach op in array array['save','publish','rollback'] loop
    begin
      perform public.cms_directions_admin(op, rev - 1, '{}'::jsonb);
      raise exception 'Unexpected success with stale revision for %', op;
    exception when sqlstate 'PT409' then
      null;
    end;
  end loop;
  if (public.cms_directions_admin('read')->>'revision')::integer is distinct from rev then
    raise exception 'Conflict changed the revision';
  end if;
end $$;
rollback;
