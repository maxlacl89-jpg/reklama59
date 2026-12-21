@echo off
setlocal
chcp 65001 >nul
set "REPO=https://github.com/maxlacl89-jpg/reklama59.git"
set "FOLDER=%USERPROFILE%\source\repos\reklama59-site-admin"
git --version >nul 2>nul || goto :missing
if exist "%FOLDER%" goto :existing
if not exist "%USERPROFILE%\source\repos" mkdir "%USERPROFILE%\source\repos"
git clone --branch site-admin --single-branch "%REPO%" "%FOLDER%" || goto :failed
goto :ready
:existing
if not exist "%FOLDER%\.git" goto :different
set "REMOTE="
for /f "delims=" %%G in ('git -C "%FOLDER%" remote get-url origin') do set "REMOTE=%%G"
if /i not "%REMOTE%"=="%REPO%" goto :different
if not exist "%FOLDER%\UPDATE.cmd" goto :different
setlocal
set "R59_NO_OPEN=1"
call "%FOLDER%\UPDATE.cmd"
if errorlevel 1 goto :failed
endlocal
:ready
echo Папка проекта: "%FOLDER%"
if not exist "%FOLDER%\START.cmd" goto :failed
call "%FOLDER%\START.cmd"
exit /b %errorlevel%
:missing
echo Для работы через Git установите Git для Windows с https://git-scm.com/download/win
echo Можно также скачать ZIP и после распаковки открыть START.cmd.
echo https://github.com/maxlacl89-jpg/reklama59/archive/refs/heads/site-admin.zip
goto :failed
:different
echo Проверьте уже существующую папку "%FOLDER%". Её файлы оставлены на месте.
:failed
echo Загрузка остановлена. Если репозиторий закрытый, проверьте доступ к нему на GitHub.
if not defined R59_NO_OPEN pause
exit /b 1
