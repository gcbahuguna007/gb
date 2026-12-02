@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to run the source-audit tests.
  exit /b 1
)
node scripts\build-phase255-3503-audit.mjs
if errorlevel 1 exit /b 1
node --test src\tests\phase251OwnerElevenResponses.test.mjs src\tests\phase252DashaIntegrity.test.mjs src\tests\phase253DashaQualityReview.test.mjs src\tests\phase254ConflictPriority.test.mjs src\tests\phase255ChartReviewQueue.test.mjs
if errorlevel 1 exit /b 1
echo Source SHA verified and Phase 255 chart-review tests passed. No new predictions enabled.
echo Full build: Node 24.12+, npm ci, npm run lint, npm run build.
echo Android: Android Studio SDK API 36 and npm run android:apk:check.
exit /b 0
