@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo =========================================================
echo Phase 461 - Extra Graha/Upagraha A4 / PDF Release QA
 echo Version: 1.48.110 / Android versionCode 157
 echo =========================================================
echo [1/9] Confirm web / lockfile / Android version sync
node scripts/sync-app-version.mjs --check || exit /b 1
echo [2/9] Source-only four visibility states / A4 chart labels
node --experimental-strip-types --test src/tests/phase428UniformKundliCharts.test.mjs src/tests/phase457WeekdayVersionSync.test.mjs src/tests/phase458ExtraBodyVisibility.test.mjs src/tests/phase459VisibilityRiskHardening.test.mjs src/tests/phase460ExtraPointPdfIntegration.test.mjs src/tests/phase461ChartVisibilityA4Layout.test.mjs || exit /b 1
echo [3/9] Verify runtime >= Node 24.12 and environment
call npm run verify:toolchain || exit /b 1
echo [4/9] Install locked official dependencies
call npm ci || exit /b 1
echo [5/9] Official brand fonts, never replace with placeholders
call npm run verify:fonts:all || exit /b 1
echo [6/9] Full TypeScript and tests
call npm run lint || exit /b 1
call npm test || exit /b 1
echo [7/9] Production web and built assets
call npm run build || exit /b 1
echo [8/9] Outer planet / Gulika / Mandi runtime gates
call npm run verify:phase396:outer || exit /b 1
call npm run verify:phase397:upagraha || exit /b 1
echo [9/9] Android SDK and project sync
call npm run android:sync || exit /b 1
call npm run android:apk:check || exit /b 1
echo.
echo SOURCE / TOOLCHAIN GATES COMPLETE. Do NOT call this Android PDF certified.
echo Manual acceptance still required:
echo  - ON/ON, ON/OFF, OFF/ON, OFF/OFF for actual D1, D9 and verified Dn.
echo  - Real Android offline restart, 18/46-page A4 Save as PDF and Unicode PDF.
echo  - Physical PDF page count, fonts, clipping, sharing, printing and restore race.
exit /b 0
