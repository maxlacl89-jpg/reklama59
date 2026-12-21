@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
if not exist "app\package-lock.json" goto :extract
set "R59_ENGINE="
for /f "delims=" %%T in ('docker info --format "{{.OSType}}" 2^>nul') do set "R59_ENGINE=%%T"
if /i not "%R59_ENGINE%"=="linux" goto :docker
set "STACK=docker compose --env-file .r59-local\env -f compose.windows.yml -f compose.notifications.yml -f compose.vacancies.yml"
if /i "%~1"=="export" goto :export
echo Подготовка локальной админки. При первом запуске Docker скачает компоненты.
if not exist ".r59-local" mkdir ".r59-local"
if not exist ".r59-local\env" if not defined R59_PORT (
  for /f %%P in ('powershell.exe -NoProfile -NonInteractive -Command "$busy=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port; foreach ($port in 5959,15959,25959,35959) { if ($busy -notcontains $port) { Write-Output $port; break } }"') do set "R59_PORT=%%P"
)
docker run --rm -i -e R59_PORT --mount "type=bind,source=%CD%\.r59-local,target=/settings" --entrypoint node supabase/storage-api:v1.98.7 - < "local\bootstrap-config.cjs"
if errorlevel 1 goto :failed
set "R59_PORT=5959"
for /f "usebackq tokens=1,* delims==" %%A in (".r59-local\env") do if "%%A"=="R59_PORT" set "R59_PORT=%%B"
if not exist ".r59-local\callbacks\notifications.txt" copy "local\notifications.example.txt" ".r59-local\callbacks\notifications.txt" >nul
%STACK% up -d --build web
if errorlevel 1 goto :failed
set "R59_ENABLE_GIT=0"
if exist ".git" if not exist ".r59-local\server" set "R59_ENABLE_GIT=1"
%STACK% exec -T -e R59_ENABLE_GIT=%R59_ENABLE_GIT% db sh /kit/prepare.sh
if errorlevel 1 goto :failed
if exist ".r59-local\server" goto :workers
%STACK% run --rm --no-deps seed
if errorlevel 1 goto :failed
:workers
%STACK% up -d --no-deps callbacks hh-sync
if errorlevel 1 goto :failed
if "%R59_ENABLE_GIT%"=="1" call "local\git-tools.cmd" start
echo Сайт http://127.0.0.1:%R59_PORT%/
echo Админка http://127.0.0.1:%R59_PORT%/admin
echo Логин и пароль находятся в .r59-local\LOGIN.txt
if not defined R59_NO_OPEN start "" "http://127.0.0.1:%R59_PORT%/admin"
goto :done
:export
if not exist ".r59-local\env" goto :failed
%STACK% run --rm --no-deps materials export
if errorlevel 1 goto :failed
echo Проверьте папку published перед отправкой в Git. Изменения ещё не отправлены.
:done
if not defined R59_NO_OPEN pause
popd
exit /b 0
:extract
echo Сначала распакуйте весь ZIP в отдельную папку, затем откройте START.cmd.
goto :failed
:docker
echo Установите и запустите Docker Desktop для Windows в режиме Linux containers.
echo https://docs.docker.com/desktop/setup/install/windows-install/
echo Когда Docker будет готов, снова откройте START.cmd.
:failed
echo Операция остановлена. Сохраните сообщение выше, если потребуется помощь.
if not defined R59_NO_OPEN pause
popd
exit /b 1
