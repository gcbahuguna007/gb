@echo off
setlocal
cd /d "%~dp0"
echo ===== Phase 466 Scoped Settings Reliability - Source Gates =====
node scripts\sync-app-version.mjs --check || exit /b 1
node --experimental-strip-types --test src\tests\phase466ScopedSettingsReliability.test.mjs src\tests\phase464ScopedCalculationMethods.test.mjs src\tests\phase463AccountScopedVisibility.test.mjs src\tests\phase462VisibilityPersistencePdfMemo.test.mjs || exit /b 1
rem Full release verification requires Node 24.12+ and all legitimate project assets.
call npm run verify:toolchain || exit /b 2
call npm ci || exit /b 2
call npm run lint || exit /b 2
call npm run verify:fonts:all || exit /b 2
call npm run build || exit /b 2
call npm run android:sync || exit /b 3
call npm run android:apk:check || exit /b 3
echo Build preflight complete. Real device PDF, print and share QA STILL REQUIRED.
exit /b 0
