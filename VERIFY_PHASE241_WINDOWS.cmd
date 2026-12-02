@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo =========================================
echo Phase 241 - PDF Print Data Safety v1.46.2
echo =========================================
where node >nul 2>nul
if errorlevel 1 goto :fail
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs src\tests\phase238PdfUnifiedKundliDesign.test.mjs src\tests\phase240PrintPreviewIntegrity.test.mjs src\tests\phase241PdfPrintDataSafety.test.mjs
if errorlevel 1 goto :fail
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<24||(v[0]===24&&v[1]<12)){console.error('Node.js 24.12+ required');process.exit(1)}"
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
echo Web source verification completed. Check all 18 PRINT sheets and actual PDF on Android before release.
pause
exit /b 0
:fail
echo FAILED. Do not distribute the APK until verification succeeds.
pause
exit /b 1
