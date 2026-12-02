@echo off
setlocal
cd /d "%~dp0"
echo ===== Phase 465 PDF Birthplace / Extra Calculation / Cache Gates =====
node scripts\sync-app-version.mjs --check || exit /b 1
node --experimental-strip-types --test src\tests\phase465PdfBirthplaceExtraSafety.test.mjs src\tests\phase462VisibilityPersistencePdfMemo.test.mjs src\tests\phase458ExtraBodyVisibility.test.mjs src\tests\phase459VisibilityRiskHardening.test.mjs || exit /b 1
call npm run verify:toolchain || exit /b 2
call npm ci || exit /b 2
call npm run lint || exit /b 2
call npm run verify:fonts:all || exit /b 2
call npm run build || exit /b 2
call npm run android:sync || exit /b 3
call npm run android:apk:check || exit /b 3
echo Production preflight passed. Real Android PDF/print/share manual QA still required.
exit /b 0
