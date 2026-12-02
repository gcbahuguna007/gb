@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo ===============================================
echo Jyotishacharya Ganesh Bahuguna - Phase 233
echo Main Settings / Themes / Customization checks
echo ===============================================
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js not found. Install Node.js 24.12 or later.
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Use Node.js 24.12+ for the locked dependencies. Current: '+process.versions.node);process.exit(1)}"
if errorlevel 1 (
  pause
  exit /b 1
)

echo [1/6] Install locked offline-capable dependencies (requires internet initially)
call npm ci
if errorlevel 1 goto :failed
echo [2/6] TypeScript semantic typecheck
call npm run lint
if errorlevel 1 goto :failed
echo [3/6] Complete test suite
call npm test
if errorlevel 1 goto :failed
echo [4/6] Production web build
call npm run build
if errorlevel 1 goto :failed
echo [5/6] Copy fresh web assets to Android
call npm run android:sync
if errorlevel 1 goto :failed
echo [6/6] Android SDK and APK prerequisites
call npm run android:apk:check
if errorlevel 1 goto :failed

echo SUCCESS: Web build, tests, sync and APK checks completed.
echo For debug APK: npm run android:apk:debug
pause
exit /b 0
:failed
echo FAILED. Check the error above. Do not install an APK from stale Android assets.
pause
exit /b 1
