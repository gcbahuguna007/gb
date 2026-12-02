@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo ==============================================================
echo Phase 462 - Extra-Body Visibility, Backup, PDF Memo Release QA
echo Expected version: 1.48.111 / Android versionCode: 158
echo ==============================================================
echo [1/9] Synchronized release version
node scripts/sync-app-version.mjs --check || exit /b 1
echo [2/9] Dependency-free state / backup / PDF memo regression
node --experimental-strip-types --test src/tests/phase458ExtraBodyVisibility.test.mjs src/tests/phase459VisibilityRiskHardening.test.mjs src/tests/phase460ExtraPointPdfIntegration.test.mjs src/tests/phase461ChartVisibilityA4Layout.test.mjs src/tests/phase462VisibilityPersistencePdfMemo.test.mjs || exit /b 1
echo [3/9] Node 24.12+ and dependency toolchain
call npm run verify:toolchain || exit /b 1
echo [4/9] Locked official dependencies
call npm ci || exit /b 1
echo [5/9] Nine official font assets - do not substitute placeholders
call npm run verify:fonts:all || exit /b 1
echo [6/9] TypeScript + full runtime tests
call npm run lint || exit /b 1
call npm test || exit /b 1
echo [7/9] Production web bundle
call npm run build || exit /b 1
echo [8/9] Real outer-planet and upagraha runtime gates
call npm run verify:phase396:outer || exit /b 1
call npm run verify:phase397:upagraha || exit /b 1
echo [9/9] Android tools, APK and device check
call npm run android:sync || exit /b 1
call npm run android:apk:check || exit /b 1
echo.
echo Automated gates complete; actual device acceptance remains manual.
echo Verify all four groups ON/OFF, v1 legacy restore, fast toggling, cold boot,
echo A4 18/46-page and Unicode PDFs, Android offline sharing and printing.
exit /b 0
