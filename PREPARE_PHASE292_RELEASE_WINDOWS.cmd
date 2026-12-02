@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
echo === Phase292: font-complete build and UI verification ===
echo Requires Node.js 24.12+, internet, original Vesper Libre and Sumana ZIPs.
if "%~2"=="" goto usage
if not exist "%~1" (
  echo Vesper Libre ZIP not found: %~1
  exit /b 2
)
if not exist "%~2" (
  echo Sumana ZIP not found: %~2
  exit /b 2
)
call npm ci
if errorlevel 1 goto failed
call npm run verify:toolchain
if errorlevel 1 goto failed
call npm run install:user-fonts -- "%~1" "%~2"
if errorlevel 1 goto failed
call npm run setup:fonts
if errorlevel 1 goto failed
call npm run verify:release-fonts
if errorlevel 1 goto failed
call npm run verify:release-preflight
if errorlevel 1 goto failed
echo.
echo Source release preflight passed. Android APK still needs sync, Gradle and device checks.
exit /b 0
:usage
echo Usage: PREPARE_PHASE292_RELEASE_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip"
exit /b 2
:failed
echo.
echo Release validation FAILED. Do NOT call this a verified Android APK.
exit /b 1
