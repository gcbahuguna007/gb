@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo ===============================================================
echo Phase 228 - FULL SOURCE CHECK + Android DEBUG APK (Windows)
echo ===============================================================
echo This script NEVER overwrites user records or modifies the installed app.
echo A debug APK must NOT be installed over an existing signed release.
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not installed. Install Node.js LTS and retry.
  exit /b 1
)
where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java JDK missing. Install Android Studio / JDK 21.
  exit /b 1
)
echo [1/7] npm ci - locked, clean dependency install
call npm ci
if errorlevel 1 goto fail
echo [2/7] Full TypeScript check
call npm run lint
if errorlevel 1 goto fail
echo [3/7] Full regression tests, including Phase228 sensor priority
call npm test
if errorlevel 1 goto fail
echo [4/7] Generate full web and offline build
call npm run build
if errorlevel 1 goto fail
echo [5/7] Copy current build into Capacitor Android assets
call npm run android:sync
if errorlevel 1 goto fail
echo [6/7] Check SDK API36 and build prerequisites
call npm run android:apk:check
if errorlevel 1 goto sdk_missing
echo [7/7] Build DEBUG APK only (not a signed release update)
if not exist android\gradlew.bat goto fail
pushd android
call gradlew.bat --no-daemon :app:assembleDebug
set "GRADLE_STATUS=%ERRORLEVEL%"
popd
if not "%GRADLE_STATUS%"=="0" goto fail
if not exist android\app\build\outputs\apk\debug\app-debug.apk goto fail
echo.
echo [SUCCESS] android\app\build\outputs\apk\debug\app-debug.apk
echo [NEXT] Test physically on phone: 8 directions, 16 zones, 32 padas,
echo calibration, sensor loss/recovery, zoom, themes, portrait/landscape.
echo [IMPORTANT] Preserve the ORIGINAL release signing key for data-safe updates.
exit /b 0
:sdk_missing
echo [BLOCKED] Android SDK API36 / Build Tools missing. Install them via
 echo Android Studio - SDK Manager, then rerun this file.
echo [IMPORTANT] Do not distribute the existing Android assets as new APK.
exit /b 2
:fail
echo [FAILED] A required step failed. DO NOT distribute an APK.
exit /b 1
