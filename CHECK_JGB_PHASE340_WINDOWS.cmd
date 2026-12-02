@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS=--max-old-space-size=6144"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase340 - Environment and TypeScript
echo =======================================================
echo JGB Phase340 - Environment and TypeScript
echo =======================================================
echo Logs: %LOGDIR%
echo.
echo [1/3] 01_environment ...
set "CURRENT_LOG=%LOGDIR%\01_environment.txt"
node "scripts\phase333-android-readiness.mjs" --environment > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 01_environment
echo.
echo [2/3] 02_npm_clean_install ...
set "CURRENT_LOG=%LOGDIR%\02_npm_clean_install.txt"
call npm ci --include=dev > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 02_npm_clean_install
echo.
echo [3/3] 03_typescript ...
set "CURRENT_LOG=%LOGDIR%\03_typescript.txt"
call npm run lint > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 03_typescript
echo.
echo [PASS] Completed required checks.
echo.
pause
exit /b 0
:failed
echo.
echo [FAILED] Stage failed. Full log: %CURRENT_LOG%
echo --------- Last 35 lines ---------
powershell -NoProfile -Command "Get-Content -LiteralPath $env:CURRENT_LOG -Tail 35"
echo ---------------------------------
echo Upload this .txt log for a precise fix.
pause
exit /b 1
