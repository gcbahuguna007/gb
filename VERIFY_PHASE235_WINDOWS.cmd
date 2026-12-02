@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo ==================================================
echo Phase 235 - Flexible Hindi/English birth paste and gender preview
echo Jyotishacharya Ganesh Bahuguna v1.44.0
echo ==================================================
where node >nul 2>nul
if errorlevel 1 goto :nodefailed
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Node.js 24.12 or newer is required');process.exit(1)}"
if errorlevel 1 goto :failed

echo [1/7] Install project dependencies
call npm ci
if errorlevel 1 goto :failed

echo [2/7] TypeScript validation
call npm run lint
if errorlevel 1 goto :failed

echo [3/7] Birth-paste regression and all-order tests
call node --import tsx --test src/tests/phase234OfflineBirthPasteRepair.test.mjs src/tests/phase235FlexibleBirthPasteGender.test.mjs
if errorlevel 1 goto :failed

echo [4/7] Full regression suite
call npm test
if errorlevel 1 goto :failed

echo [5/7] Production web build
call npm run build
if errorlevel 1 goto :failed

echo [6/7] Copy web bundle to Android assets
call npm run android:sync
if errorlevel 1 goto :failed

echo [7/7] Android SDK check
call npm run android:apk:check
if errorlevel 1 goto :failed

echo SUCCESS. Test clipboard permissions and gender field on a real Android phone.
echo For a debug APK: npm run android:apk:debug
pause
exit /b 0
:nodefailed
echo Node.js not found. Install Node.js 24.12 or newer.
:failed
echo FAILED. Do not distribute APK until build and device verification succeed.
pause
exit /b 1
