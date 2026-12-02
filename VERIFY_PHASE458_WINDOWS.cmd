@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo ============================================================
echo Phase 458 - Graha and Upagraha Visibility / Android Gates
 echo ============================================================
node --version
node scripts/sync-app-version.mjs --check || exit /b 1
call npm ci || exit /b 1
node --experimental-strip-types --test src/tests/phase458ExtraBodyVisibility.test.mjs src/tests/phase391Preferences.test.mjs src/tests/phase390CacheCleanup.test.mjs || exit /b 1
call npm run verify:fonts:all || exit /b 1
call npm run lint || exit /b 1
call npm run build || exit /b 1
call npm run android:sync || exit /b 1
call npm run android:apk:check || exit /b 1
echo Phase 458 source and build gates succeeded. Physical Android checks still required.
exit /b 0
