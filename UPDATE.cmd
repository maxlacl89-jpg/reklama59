@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
if exist ".r59-local\server" (
  echo На сервере обновление из Git отключено.
  goto :failed
)
if not exist ".git" (
  echo Для обновления нужен проект, полученный через git clone. Смотрите README.md.
  goto :failed
)
git --version >nul 2>nul || (
  echo Установите Git для Windows или обновите проект через редактор с поддержкой Git.
  goto :failed
)
set "CURRENT_BRANCH="
for /f "delims=" %%B in ('git branch --show-current') do set "CURRENT_BRANCH=%%B"
if not "%CURRENT_BRANCH%"=="site-admin" (
  echo Обновление доступно только в ветке site-admin.
  goto :failed
)
git status --short --branch || goto :failed
for /f "delims=" %%L in ('git status --porcelain') do (
  echo Есть локальные изменения. Сначала сохраните их в Git. Файлы оставлены на месте.
  goto :failed
)
git pull --ff-only origin site-admin || goto :failed
echo Обновление завершено. Запустите START.cmd.
if not defined R59_NO_OPEN pause
popd
exit /b 0
:failed
echo Автоматическое обновление остановлено.
if not defined R59_NO_OPEN pause
popd
exit /b 1
