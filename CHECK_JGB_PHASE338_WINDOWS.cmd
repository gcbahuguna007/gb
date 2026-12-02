@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase338 - Java 21, Android and Complete TypeScript Check
echo =========================================================
echo JGB Phase338 - Android prerequisites and TypeScript test
echo =========================================================
echo.
echo [1/2] Checking Java 21, Node.js, SDK and Gradle source...
node "scripts\phase333-android-readiness.mjs" --environment > "JGB_PHASE338_Android_Environment.txt" 2>&1
set "ENV_STATUS=%errorlevel%"
type "JGB_PHASE338_Android_Environment.txt"
if not "%ENV_STATUS%"=="0" goto :environment_failed
echo.
echo [2/2] Running TypeScript full project check (npm run lint)...
call npm run lint > "JGB_PHASE338_TypeScript_Errors.txt" 2>&1
set "TS_STATUS=%errorlevel%"
type "JGB_PHASE338_TypeScript_Errors.txt"
if not "%TS_STATUS%"=="0" goto :typescript_failed
echo.
echo [PASS] Phase338 Android prerequisites and TypeScript check passed.
echo Run BUILD_JGB_ANDROID_PHASE338_WINDOWS.cmd to make APK.
pause
exit /b 0
:environment_failed
echo.
echo [FAILED] Android environment check. See JGB_PHASE338_Android_Environment.txt
pause
exit /b 1
:typescript_failed
echo.
echo [FAILED] TypeScript check. Upload JGB_PHASE338_TypeScript_Errors.txt
pause
exit /b 1
