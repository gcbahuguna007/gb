@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo === Jyotishacharya Ganesh Bahuguna - Phase287 validation ===
echo Requires Node.js 24.12.0+, internet during dependency/font installation.
call node scripts\check-phase287-toolchain.mjs >nul 2>&1
if errorlevel 1 echo Existing dependencies may be missing; npm ci will install them.
call npm ci
if errorlevel 1 goto failed
call npm run verify:toolchain
if errorlevel 1 goto failed
call npm run setup:fonts
if errorlevel 1 goto failed
call npm run verify:fonts
if errorlevel 1 goto failed
call npm run verify:exclusive-export-ui
if errorlevel 1 goto failed
call npm run lint
if errorlevel 1 goto failed
call npm test
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
call npm run android:apk:check
if errorlevel 1 goto failed
echo.
echo Web source validated. Android APK still needs android:sync + Gradle/device checks.
exit /b 0
:failed
echo.
echo Validation failed. Fix the first failing command above; release NOT approved.
exit /b 1
