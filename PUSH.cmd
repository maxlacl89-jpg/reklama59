@echo off
setlocal
chcp 65001 >nul
echo Отправка проекта и опубликованных материалов в GitHub...
call "%~dp0local\git-tools.cmd" send
set "RESULT=%ERRORLEVEL%"
if not defined R59_NO_OPEN pause
exit /b %RESULT%
