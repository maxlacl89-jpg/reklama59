#!/bin/sh
set -eu
db() { psql -X -v ON_ERROR_STOP=1 -U postgres "$@"; }
wait_for() {
  count=0
  until wget -Y off -q -O /dev/null -T 3 "$1"; do
    count=$((count + 1))
    if [ "$count" -ge 60 ]; then echo "Service is unavailable: $1" >&2; return 1; fi
    sleep 2
  done
}
wait_for http://auth:9999/health
wait_for http://storage:5000/status
db --single-transaction -v with_git="${R59_ENABLE_GIT:-0}" -f - <<'SQL'
select pg_advisory_xact_lock(5959001);
select to_regclass('public.cms_directions') is null as install \gset
\if :install
grant usage on schema storage to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
\i /kit/migrations/20261210000000_directions.sql
\endif
\i /kit/migrations/20261210010000_site_content.sql
\i /kit/migrations/20261218000000_callback_requests.sql
\i /kit/migrations/20261218010000_callback_delivery.sql
\i /kit/migrations/20261218020000_callback_smtp.sql
\i /kit/migrations/20261221000000_hh_sync.sql
\i /kit/migrations/20261221010000_hh_sync_counts.sql
\i /kit/migrations/20261221020000_hh_sync_details.sql
\i /kit/migrations/20261222000000_studio_videos.sql
\i /kit/migrations/20261223000000_catalog_orders.sql
\i /kit/migrations/20261224000000_hh_last_change.sql
\i /kit/migrations/20261225000000_cms_revision_conflict.sql
\if :with_git
\i /kit/git-sync.sql
\endif
notify pgrst, 'reload schema';
SQL
email='editor@example.test'
if [ "$(db -Atc "select count(*) from auth.users where email='editor@example.test'")" = 0 ]; then
  body=$(printf '{"email":"%s","password":"%s","email_confirm":true}' "$email" "$EDITOR_PASSWORD")
  wget -Y off -q -O /dev/null --header="Authorization: Bearer $SERVICE_KEY" \
    --header="Content-Type: application/json" --post-data="$body" http://auth:9999/admin/users ||
    [ "$(db -Atc "select count(*) from auth.users where email='editor@example.test'")" = 1 ]
fi
db -c "insert into public.cms_admins(user_id) select id from auth.users where email='editor@example.test' on conflict do nothing"
i=0
until wget -Y off -q -O /dev/null --header="Authorization: Bearer $ANON_KEY" \
    --header='Content-Type: application/json' --post-data='{}' http://web:8080/cms/rest/v1/rpc/cms_directions_public; do
  i=$((i + 1)); [ "$i" -lt 30 ] || exit 1
  sleep 2
done
