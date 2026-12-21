#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
stack() {
  docker compose --env-file .r59-local/env -f compose.windows.yml -f compose.notifications.yml -f compose.vacancies.yml "$@"
}
case "${1:-start}" in
  stop)
    if [ -f .r59-local/git-agent ] && command -v node >/dev/null; then node local/git-agent.cjs stop; fi
    if [ -f .r59-local/env ]; then stack stop; fi
    exit 0 ;;
  push) node local/git-agent.cjs send; exit 0 ;;
  export) stack run --rm --no-deps --user "$(id -u):$(id -g)" materials export; exit 0 ;;
  start) ;;
  *) echo 'sh start.sh [start|stop|export|push]' >&2; exit 1 ;;
esac
if [ "$(docker info --format '{{.OSType}}' 2>/dev/null)" != linux ]; then
  echo 'Запустите Docker с Linux-контейнерами и Docker Compose.' >&2
  exit 1
fi
mkdir -p .r59-local
docker run --rm -i -e R59_PORT --user "$(id -u):$(id -g)" \
  --mount "type=bind,source=$PWD/.r59-local,target=/settings" \
  --entrypoint node supabase/storage-api:v1.98.7 - < local/bootstrap-config.cjs
unset R59_PORT
if [ ! -f .r59-local/callbacks/notifications.txt ]; then
  cp local/notifications.example.txt .r59-local/callbacks/notifications.txt
fi
stack up -d --build web
git_enabled=0
if [ -e .git ] && [ ! -e .r59-local/server ]; then git_enabled=1; fi
stack exec -T -e R59_ENABLE_GIT="$git_enabled" db sh /kit/prepare.sh
if [ ! -e .r59-local/server ]; then
  stack run --rm --no-deps --user "$(id -u):$(id -g)" seed
fi
stack up -d --no-deps callbacks hh-sync
if [ "$git_enabled" = 1 ] && command -v node >/dev/null; then node local/git-agent.cjs start || echo 'Git недоступен'; fi
echo 'Сайт готов. Адрес админки, логин и пароль находятся в .r59-local/LOGIN.txt'
head -n 1 .r59-local/LOGIN.txt
