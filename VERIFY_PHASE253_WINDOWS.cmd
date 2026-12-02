@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24.12 or newer is required for complete app build.
  exit /b 1
)
node scripts\build-phase253-dasha-quality-review.mjs
if errorlevel 1 exit /b 1
node --test src\tests\phase251OwnerElevenResponses.test.mjs src\tests\phase252DashaIntegrity.test.mjs src\tests\phase253DashaQualityReview.test.mjs
if errorlevel 1 exit /b 1
echo Phase 253 source-linked review and related safety tests passed.
echo For full build use Node 24.12+, then: npm ci ^&^& npm run lint ^&^& npm run build
echo For Android install SDK API 36, configure ANDROID_HOME and run npm run android:apk:check.
exit /b 0
