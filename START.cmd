@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
if not exist "local\client\index.html" goto :extract
set "R59_ENGINE="
for /f "delims=" %%T in ('docker info --format "{{.OSType}}" 2^>nul') do set "R59_ENGINE=%%T"
if /i not "%R59_ENGINE%"=="linux" goto :docker
echo Подготовка локальной админки. При первом запуске Docker скачает компоненты.
if not exist ".r59-local" mkdir ".r59-local"
if exist ".r59-local\env" goto :configured
set "R59_TEMP_FILE=.r59-local\env-%RANDOM%-%RANDOM%.tmp"
docker run --rm -i --entrypoint node supabase/storage-api:v1.98.7 - < "local\bootstrap-config.cjs" > "%R59_TEMP_FILE%"
if errorlevel 1 goto :failed
ren "%R59_TEMP_FILE%" env
if not exist ".r59-local\env" goto :failed
:configured
for /f "usebackq tokens=1,* delims==" %%A in (".r59-local\env") do if "%%A"=="EDITOR_PASSWORD" set "R59_EDITOR=%%B"
if not defined R59_EDITOR goto :failed
(
  echo http://127.0.0.1:5959/admin
  echo Email: editor@example.test
  echo Password: %R59_EDITOR%
) > ".r59-local\LOGIN.txt"
docker compose --env-file ".r59-local\env" -f compose.windows.yml up -d --build
if errorlevel 1 goto :failed
docker compose --env-file ".r59-local\env" -f compose.windows.yml exec -T db sh /kit/prepare.sh
if errorlevel 1 goto :failed
if not exist ".r59-local\callbacks" mkdir ".r59-local\callbacks"
if not exist ".r59-local\callbacks\notifications.txt" copy "local\notifications.example.txt" ".r59-local\callbacks\notifications.txt" >nul
docker compose --env-file ".r59-local\env" -f compose.windows.yml -f compose.notifications.yml up -d --no-deps callbacks
if errorlevel 1 echo Служба доставки не запустилась. Заявки остаются в админке.
for /f "usebackq tokens=1,* delims==" %%A in (".r59-local\env") do if "%%A"=="COMPOSE_PROJECT_NAME" set "R59_CMS_NETWORK=%%B_default"
docker compose --env-file ".r59-local\env" -p reklama59-vacancies -f compose.vacancies.yml up -d
if errorlevel 1 echo Не запустилась синхронизация вакансий с hh.ru. Последняя выгрузка сохранена.
type ".r59-local\LOGIN.txt"
start "" "http://127.0.0.1:5959/admin"
echo Откройте /admin и войдите с данными выше.
pause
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
echo Запуск остановлен. Сохраните сообщение выше, если потребуется помощь.
pause
popd
exit /b 1
