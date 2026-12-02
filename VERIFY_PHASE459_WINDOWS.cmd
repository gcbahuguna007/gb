@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo =========================================================
echo Phase 459 - Extra Graha/Upagraha Risk Register Verification
echo =========================================================
node scripts/sync-app-version.mjs --check || exit /b 1
call npm run verify:toolchain || exit /b 1
call npm ci || exit /b 1
node --experimental-strip-types --test src/tests/phase459VisibilityRiskHardening.test.mjs src/tests/phase458ExtraBodyVisibility.test.mjs src/tests/phase360MultiAccountBackupRestore.test.mjs src/tests/phase390CacheCleanup.test.mjs src/tests/phase391Preferences.test.mjs || exit /b 1
call npm run verify:fonts:all || exit /b 1
call npm run lint || exit /b 1
call npm run build || exit /b 1
call npm run android:sync || exit /b 1
call npm run android:apk:check || exit /b 1
echo Source, toolchain and build gates completed. Physical Android and PDF visual QA still required.
exit /b 0
