@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul
echo =====================================================
echo JGB Phase 249: user owner rules + full source build check
echo =====================================================
where node >nul 2>nul
if errorlevel 1 goto :fail
node scripts\build-phase245-phalit-activation-plan.mjs
if errorlevel 1 goto :fail
node scripts\build-phase246-phalit-triage.mjs
if errorlevel 1 goto :fail
node scripts\build-phase247-owner-clarification.mjs
if errorlevel 1 goto :fail
node scripts\build-phase248-owner-decisions.mjs
if errorlevel 1 goto :fail
node scripts\build-phase249-owner-rule-matrix.mjs
if errorlevel 1 goto :fail
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs src\tests\phase238PdfUnifiedKundliDesign.test.mjs src\tests\phase240PrintPreviewIntegrity.test.mjs src\tests\phase241PdfPrintDataSafety.test.mjs src\tests\phase242NativePrintIntegration.test.mjs src\tests\phase243CalculationAppendix.test.mjs src\tests\phase244WebViewA4PdfExport.test.mjs src\tests\phase245PhalitActivationPlan.test.mjs src\tests\phase246PhalitSafeTriage.test.mjs src\tests\phase247UnifiedPhalitPolicy.test.mjs src\tests\phase248OwnerDrekkanaAshtakavarga.test.mjs src\tests\phase249OwnerMatrixValidation.test.mjs
if errorlevel 1 goto :fail
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Required Node.js 24.12+ for locked dependencies');process.exit(1)}"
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
echo Build steps finished. Real device and printed PDF QA are still required.
exit /b 0
:fail
echo Phase249 check FAILED or required toolchain unavailable.
exit /b 1
