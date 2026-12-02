@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo =================================================
echo JGB Phase 246: Sutra review plan and full release QA
 echo =================================================
where node >nul 2>nul
if errorlevel 1 goto :fail
node scripts\build-phase245-phalit-activation-plan.mjs
if errorlevel 1 goto :fail
node scripts\build-phase246-phalit-triage.mjs
if errorlevel 1 goto :fail
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs src\tests\phase238PdfUnifiedKundliDesign.test.mjs src\tests\phase240PrintPreviewIntegrity.test.mjs src\tests\phase241PdfPrintDataSafety.test.mjs src\tests\phase242NativePrintIntegration.test.mjs src\tests\phase243CalculationAppendix.test.mjs src\tests\phase244WebViewA4PdfExport.test.mjs src\tests\phase245PhalitActivationPlan.test.mjs src\tests\phase246PhalitSafeTriage.test.mjs
if errorlevel 1 goto :fail
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Locked npm dependencies need Node 24.12+');process.exit(1)}"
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
call npm run android:apk:debug
if errorlevel 1 goto :fail
 echo Phase246 source and Android debug build completed. Device-level validation is still required.
exit /b 0
:fail
 echo Phase246 verification FAILED or required local toolchain is unavailable.
exit /b 1
