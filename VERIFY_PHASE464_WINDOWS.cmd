@echo off
setlocal
cd /d "%~dp0"
echo ==== Phase 464 Scoped Calculation Methods / Source Gates ====
node scripts\sync-app-version.mjs --check || exit /b 1
node --experimental-strip-types --test src\tests\phase391Preferences.test.mjs src\tests\phase458ExtraBodyVisibility.test.mjs src\tests\phase459VisibilityRiskHardening.test.mjs src\tests\phase462VisibilityPersistencePdfMemo.test.mjs src\tests\phase463AccountScopedVisibility.test.mjs src\tests\phase463RealAccountSwitch.test.mjs src\tests\phase464ScopedCalculationMethods.test.mjs || exit /b 1
call npm run verify:toolchain || exit /b 2
call npm ci || exit /b 2
call npm run lint || exit /b 2
call npm run verify:fonts:all || exit /b 2
call npm run build || exit /b 2
call npm run android:sync || exit /b 3
call npm run android:apk:check || exit /b 3
echo Source gates succeeded. Device PDF/print/share evidence is STILL mandatory.
echo Run VERIFY_PHASE464_ANDROID_PDF_WINDOWS.cmd with installed app and ADB phone.
exit /b 0
