@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist ".r59-local\env" exit /b 0
docker compose --env-file ".r59-local\env" -f compose.windows.yml stop
if errorlevel 1 pause
popd
