@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist ".r59-local\env" exit /b 0
if exist ".r59-local\git-agent" call "local\git-tools.cmd" stop
docker compose --env-file .r59-local\env -f compose.windows.yml -f compose.notifications.yml -f compose.vacancies.yml stop
if errorlevel 1 (
  if not defined R59_NO_OPEN pause
  exit /b 1
)
popd
