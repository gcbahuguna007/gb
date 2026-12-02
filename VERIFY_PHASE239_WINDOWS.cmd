@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul

echo =========================================
echo Phase 239 - PDF Kundli Visual QA v1.46.0
echo =========================================
where node >nul 2>nul
if errorlevel 1 goto :fail
node --test src\tests\phase237UnifiedKundliScreenDesign.test.mjs src\tests\phase238PdfUnifiedKundliDesign.test.mjs
if errorlevel 1 goto :fail
node -e "const a=process.versions.node.split('.').map(Number);if(a[0]<24||(a[0]===24&&a[1]<12)){console.error('Node.js 24.12 or newer required');process.exit(1)}"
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
echo Source build and Android sync completed. Test actual exported PDF on phone before release.
pause
exit /b 0
:fail
echo FAILED. Do not distribute APK until verification succeeds.
pause
exit /b 1
