@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase333 - Verified Android Debug APK
set "NODE_OPTIONS=--max-old-space-size=6144"
echo ====================================================
echo JGB Phase333 - Build, verify and package Android APK
echo ====================================================
echo Do not close this window while commands are running.
where node >nul 2>&1
if errorlevel 1 goto :missingNode
node "scripts\phase333-android-readiness.mjs" --environment
if errorlevel 1 goto :failed

echo [1/9] Restore EXACT dependencies from package-lock.json
call npm ci
if errorlevel 1 goto :failed
echo [2/9] Verify Node and npm dependency toolchain
call npm run verify:toolchain
if errorlevel 1 goto :failed
echo [3/9] TypeScript check
call npm run lint
if errorlevel 1 goto :failed
echo [4/9] Build production web and verify official offline fonts
call npm run build
if errorlevel 1 goto :failed
echo [5/9] Copy fresh built web assets to native Android
call npm run android:sync
if errorlevel 1 goto :failed
echo [6/9] Validate generated web/Android assets
call npm run test:release-artifacts
if errorlevel 1 goto :failed
echo [7/9] Full application regression tests after build and Android sync
call npm test
if errorlevel 1 goto :failed
echo [8/9] Recheck platform configuration after Capacitor copy
node "scripts\phase333-android-readiness.mjs" --environment
if errorlevel 1 goto :failed
echo [9/9] Verify source plus Gradle build debug APK
node "scripts\android-apk-builder.mjs" --assemble-only
if errorlevel 1 goto :failed
if not exist "APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk" goto :failed

echo.
echo [SUCCESS] APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk
echo APK SHA256:
certutil -hashfile "APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk" SHA256
if errorlevel 1 goto :failed
echo.
echo This DEBUG APK is for local testing. For release updates,
echo use YOUR existing release signing key and increment versionCode.
pause
exit /b 0
:missingNode
echo [ERROR] Node.js 24.12.0+ not detected in PATH.
:failed
echo.
echo [FAILED] APK not verified. Check the FIRST error above.
echo Open ANDROID_PHASE333_START_HERE_HI.md for troubleshooting.
pause
exit /b 1
