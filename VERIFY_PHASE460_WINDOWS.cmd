@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo =========================================================
echo Phase 460 - Visibility PDF Integration and Release Gates
echo =========================================================
echo [1/9] Version consistency
node scripts/sync-app-version.mjs --check || exit /b 1
echo [2/9] Dependency-free source / migration / risk tests
node --experimental-strip-types --test src/tests/phase398CheshtaSafeStudy.test.mjs src/tests/phase401GrahaYuddhaAudit.test.mjs src/tests/phase402SphutaNatureBhava.test.mjs src/tests/phase423CleanSettingsScreen.test.mjs src/tests/phase424CompactDescriptions.test.mjs src/tests/phase426TransparentBoxedTabs.test.mjs src/tests/phase457WeekdayVersionSync.test.mjs src/tests/phase458ExtraBodyVisibility.test.mjs src/tests/phase459VisibilityRiskHardening.test.mjs src/tests/phase460ExtraPointPdfIntegration.test.mjs || exit /b 1
echo [3/9] Toolchain: Node >= 24.12.0
call npm run verify:toolchain || exit /b 1
echo [4/9] Locked dependencies
call npm ci || exit /b 1
echo [5/9] Official font gate (no fake / placeholder fonts)
call npm run verify:fonts:all || exit /b 1
echo [6/9] Full TypeScript type-check
call npm run lint || exit /b 1
echo [7/9] Full suite and production build
call npm test || exit /b 1
call npm run build || exit /b 1
echo [8/9] Original outer-planet and upagraha runtime comparisons
call npm run verify:phase396:outer || exit /b 1
call npm run verify:phase397:upagraha || exit /b 1
echo [9/9] Android source sync and SDK check
call npm run android:sync || exit /b 1
call npm run android:apk:check || exit /b 1
echo Static gates passed. Real phone, 18/46-page and Unicode PDF visual QA remain mandatory.
exit /b 0
