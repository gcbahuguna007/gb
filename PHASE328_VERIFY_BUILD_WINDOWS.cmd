@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo JGB Phase328 Windows verification. Use Node.js 24.12+ (see .nvmrc).
node --version
if errorlevel 1 goto fail
call npm ci
if errorlevel 1 goto fail
node --experimental-strip-types --test src/tests/phase328MultiGrahaIntensity.test.mjs
if errorlevel 1 goto fail
call npm test
if errorlevel 1 goto fail
call npm run lint
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
echo PHASE328 NODE TESTS, FULL APP TESTS, TYPECHECK AND VITE BUILD COMPLETE.
echo Optional Android APK: npm run android:apk:debug (requires JDK and Android SDK).
exit /b 0
:fail
echo PHASE328 verification FAILED. Do not release until fixed.
exit /b 1
