@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo [Phase 231] Center watermark and clean card layout - full verification
where node >nul 2>&1 || (echo [FAIL] Node.js missing. Install current supported Node.js LTS. & exit /b 1)
where npm >nul 2>&1 || (echo [FAIL] npm missing. & exit /b 1)
node --version
npm --version
call npm ci
if errorlevel 1 goto fail
call npm run lint
if errorlevel 1 goto fail
call npm test
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
call npm run android:sync
if errorlevel 1 goto fail
if not exist "android\app\src\main\assets\public\index.html" (
  echo [FAIL] Android web index.html is missing after sync.
  exit /b 1
)
echo [PASS] TypeScript, all tests, production web build and Android Sync completed.
echo [NEXT] Open android in Android Studio and test debug APK on a real device.
exit /b 0
:fail
echo [FAIL] Verification stopped. Read the error above; do not ship an unverified APK.
exit /b 1
