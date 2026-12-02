@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24.12+ for full build and retry.
  exit /b 1
)
node scripts\build-phase254-conflict-priority.mjs
if errorlevel 1 exit /b 1
node --test src\tests\phase251OwnerElevenResponses.test.mjs src\tests\phase252DashaIntegrity.test.mjs src\tests\phase253DashaQualityReview.test.mjs src\tests\phase254ConflictPriority.test.mjs
if errorlevel 1 exit /b 1
echo Phase 254 review and source-boundary tests passed. No automatic predictions enabled.
echo Full web build: Node 24.12+, npm ci, npm run lint, npm run build
echo Android: SDK API 36, ANDROID_HOME, npm run android:apk:check, npm run android:sync, npm run android:apk:debug
exit /b 0
