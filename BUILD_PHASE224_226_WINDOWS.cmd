@echo off
setlocal
cd /d "%~dp0"
echo [1/5] Installing exactly locked dependencies...
call npm ci
if errorlevel 1 goto fail
echo [2/5] TypeScript type check...
call npm run lint
if errorlevel 1 goto fail
echo [3/5] Full regression test suite...
call npm test
if errorlevel 1 goto fail
echo [4/5] Rebuilding offline web assets...
call npm run build
if errorlevel 1 goto fail
echo [5/5] Copying fresh build to Android...
call npm run android:sync
if errorlevel 1 goto fail
echo Complete. Open Android Studio with: npx cap open android
echo The previously installed APK must be signed with the same key for data-preserving updates.
exit /b 0
:fail
echo ERROR: Check output above. No APK was built.
exit /b 1
