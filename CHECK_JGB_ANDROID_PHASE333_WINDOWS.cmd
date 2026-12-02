@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase333 - Android Setup Check
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Install Node.js 24.12.0 or newer, then reopen this file.
  goto :failed
)
node "scripts\phase333-android-readiness.mjs" --environment
if errorlevel 1 goto :failed
echo.
echo [PASS] Android build prerequisites are installed.
echo Now run BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd
pause
exit /b 0
:failed
echo.
echo [FAILED] Read ANDROID_PHASE333_START_HERE_HI.md for setup instructions.
pause
exit /b 1
