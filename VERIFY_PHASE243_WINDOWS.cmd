@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo =================================================
echo Phase 243 - 46-page calculation appendix + Android QA 1.46.4
echo =================================================
where node >nul 2>nul
if errorlevel 1 goto :fail
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs src\tests\phase238PdfUnifiedKundliDesign.test.mjs src\tests\phase240PrintPreviewIntegrity.test.mjs src\tests\phase241PdfPrintDataSafety.test.mjs src\tests\phase242NativePrintIntegration.test.mjs src\tests\phase243CalculationAppendix.test.mjs
if errorlevel 1 goto :fail
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Node.js 24.12+ required for this locked dependency set');process.exit(1)}"
if errorlevel 1 goto :fail
call npm ci
if errorlevel 1 goto :fail
call npm run lint
if errorlevel 1 goto :fail
call npm test
if errorlevel 1 goto :fail
call npm run build
if errorlevel 1 goto :fail
call npm run android:sync
if errorlevel 1 goto :fail
call npm run android:apk:check
if errorlevel 1 goto :fail
node scripts\android-apk-builder.mjs --assemble-only
if errorlevel 1 goto :fail
if not exist "APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk" goto :fail
echo.
echo SOURCE/BUILD CHECK SUCCESS: APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk
echo IMPORTANT: Device A4 print dialog, 18/46 sheets, screenshots, margins and PDF save still require manual verification.
echo IMPORTANT: Debug APK is not a signed production release.
pause
exit /b 0
:fail
echo.
echo FAILED: Do not distribute the APK until all prerequisites and verification succeed.
pause
exit /b 1
