@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo Phase 451 - Panchang Finder Release Validation (Windows)
echo ============================================================
echo Requires Node.js 24.12+, npm ci, licensed local fonts.
echo Optional independent QA: Python pyswisseph and playwright.
echo.
echo [1] Finder regression tests...
node --experimental-strip-types --test src\tests\phase451PanchangIndependentGuards.test.mjs src\tests\phase450PanchangFinderRiskRegister.test.mjs src\tests\phase449PanchangDateFinder.test.mjs src\tests\phase293DailyPanchangTheme.test.mjs src\tests\phase439DailyPanchangCompactUi.test.mjs src\tests\phase413HomePanchangRemoved.test.mjs src\tests\phase448VimshottariReference.test.mjs
if errorlevel 1 goto FAILED

echo [2] Actual app astronomical results vs independent published benchmarks...
node --import tsx --test src\tests\phase451PanchangLiveBenchmarks.test.ts
if errorlevel 1 goto FAILED

echo [3] Full TypeScript type-check...
call npm run lint
if errorlevel 1 goto FAILED

echo [4] Production web build and offline asset manifest...
call npm run build
if errorlevel 1 goto FAILED

echo [5] Optional independent Swiss Ephemeris verifier...
python validation\phase451\check_independent_panchang.py
if errorlevel 1 echo OPTIONAL SWISS GATE SKIPPED OR FAILED. Inspect Python QA environment.

echo [6] Optional Chromium offline finder engine test...
python validation\phase451\check_browser_offline.py
if errorlevel 1 echo OPTIONAL CHROMIUM GATE SKIPPED OR FAILED. Inspect Python QA environment.

echo [7] Android APK and device validation (manual gate)...
echo Run: npm run android:sync
 echo Run: npm run android:apk:debug
 echo Run: adb devices
 echo Test real app: airplane mode, 320/360/412px, Back, cancel, date-range, DST, location switch.
echo IMPORTANT: Desktop success does not certify Android APK or hardware Back.
exit /b 0
:FAILED
echo.
echo Phase 451 required gate FAILED. Do not release as certified.
exit /b 1
