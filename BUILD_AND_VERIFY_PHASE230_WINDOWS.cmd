@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo Phase 230 - Offline Hindi / English Font Verification
where node >nul 2>&1 || (echo [FAIL] Node.js missing & exit /b 1)
where npm >nul 2>&1 || (echo [FAIL] npm missing & exit /b 1)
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
echo [PASS] TypeScript, full tests, web build and Android sync completed.
echo Open the android folder in Android Studio and build/test APK on a real device.
exit /b 0
:fail
echo [FAIL] A verification step failed. Fix the reported errors before building APK.
exit /b 1
