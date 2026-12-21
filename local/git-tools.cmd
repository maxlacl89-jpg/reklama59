@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0.." || exit /b 1
where.exe node.exe >nul 2>nul || goto :runtime
where.exe git.exe >nul 2>nul && goto :ready
:runtime
for /f "usebackq delims=" %%D in (`powershell.exe -NoProfile -NonInteractive -Command "Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"`) do set "PATH=%PATH%;%%D\dependencies\node\bin;%%D\dependencies\native\git\cmd"
:ready
where.exe node.exe >nul 2>nul || goto :missing
where.exe git.exe >nul 2>nul || goto :missing
node.exe local\git-agent.cjs "%~1"
set "RESULT=%ERRORLEVEL%"
popd
exit /b %RESULT%
:missing
echo Для отправки в Git установите Git для Windows и Node.js 22 или новее.
popd
exit /b 1
