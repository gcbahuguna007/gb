@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 24 or newer to run a full build.
  exit /b 1
)
node scripts\build-phase252-dasha-data-integrity.mjs
if errorlevel 1 exit /b 1
node --test src\tests\phase251OwnerElevenResponses.test.mjs src\tests\phase252DashaIntegrity.test.mjs
if errorlevel 1 exit /b 1
echo Phase 252 source-integrity and dasha-data tests passed.
echo To build the app after installing dependencies run: npm ci ^&^& npm run lint ^&^& npm run build
echo Android APK additionally needs Android SDK / Gradle; run npm run android:apk:check
exit /b 0
