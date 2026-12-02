@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo =====================================================
echo Phase 237 - Unified Saffron Kundli Screens v1.45.0
echo =====================================================
where node >nul 2>nul
if errorlevel 1 goto :nodefailed
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs
if errorlevel 1 goto :failed
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Node.js 24.12 or newer is required for full build');process.exit(1)}"
if errorlevel 1 goto :failed
call npm ci
if errorlevel 1 goto :failed
call npm run lint
if errorlevel 1 goto :failed
call npm test
if errorlevel 1 goto :failed
call npm run build
if errorlevel 1 goto :failed
call npm run android:sync
if errorlevel 1 goto :failed
call npm run android:apk:check
if errorlevel 1 goto :failed

echo SUCCESS. Verify actual chart appearance on Android before release.
echo To build a debug APK: npm run android:apk:debug
pause
exit /b 0
:nodefailed
echo Node.js is missing. Install Node.js 24.12 or newer.
:failed
echo FAILED. Do not distribute APK until full verification succeeds.
pause
exit /b 1
