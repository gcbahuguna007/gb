@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo ===== Phase463 Owner-Scoped Visibility and Real Android PDF QA =====
echo Expected 1.48.112 / Android versionCode 159
node scripts\sync-app-version.mjs --check || exit /b 1
echo [Unit] Scoped migration, 2 independent authenticated account tests, PDF and backup
node --experimental-strip-types --test src/tests\phase458ExtraBodyVisibility.test.mjs src/tests\phase459VisibilityRiskHardening.test.mjs src/tests\phase462VisibilityPersistencePdfMemo.test.mjs src/tests\phase463AccountScopedVisibility.test.mjs src/tests\phase463RealAccountSwitch.test.mjs || exit /b 1
echo [Toolchain / Full TypeScript]
call npm run verify:toolchain || exit /b 2
call npm ci || exit /b 2
call npm run lint || exit /b 2
echo [Licensed fonts, web bundle]
call npm run verify:fonts:all || exit /b 2
call npm run build || exit /b 2
echo [Android]
call npm run android:sync || exit /b 3
call npm run android:apk:check || exit /b 3
echo Real device evidence is mandatory; please run VERIFY_PHASE463_ANDROID_PDF_WINDOWS.cmd
exit /b 0
