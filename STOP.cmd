@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist ".r59-local\env" exit /b 0
for /f "usebackq tokens=1,* delims==" %%A in (".r59-local\env") do if "%%A"=="COMPOSE_PROJECT_NAME" set "R59_CMS_NETWORK=%%B_default"
docker compose --env-file ".r59-local\env" -p reklama59-vacancies -f compose.vacancies.yml stop hh-sync
docker compose --env-file ".r59-local\env" -f compose.windows.yml -f compose.notifications.yml stop
if errorlevel 1 pause
popd
