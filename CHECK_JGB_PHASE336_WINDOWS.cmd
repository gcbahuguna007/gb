@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase336 - Android and TypeScript Diagnostics
set "ENV_LOG=JGB_PHASE336_Android_Environment.txt"
set "TS_LOG=JGB_PHASE336_TypeScript_Errors.txt"
echo [1/2] Android source, Node, Java and SDK verification...
node "scripts\phase333-android-readiness.mjs" --environment > "%ENV_LOG%" 2>&1
set "ENV_STATUS=%errorlevel%"
type "%ENV_LOG%"
if not "%ENV_STATUS%"=="0" goto :environment_failed
echo.
echo [2/2] Full installed-dependency TypeScript verification...
call npm run lint > "%TS_LOG%" 2>&1
set "TS_STATUS=%errorlevel%"
type "%TS_LOG%"
if not "%TS_STATUS%"=="0" goto :typescript_failed
echo.
echo [PASS] Android environment and TypeScript verification passed.
echo Now run BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd
pause
exit /b 0
:environment_failed
echo.
echo [FAILED] Environment source / Java / SDK issue. Inspect %ENV_LOG%.
echo JAVA_HOME must point to JDK 21 for this Gradle 8.14.3 project.
pause
exit /b 1
:typescript_failed
echo.
echo [FAILED] TypeScript issue. Upload the complete %TS_LOG% file to diagnose every remaining error.
pause
exit /b 1
