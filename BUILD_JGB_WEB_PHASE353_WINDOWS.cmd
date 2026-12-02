@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
set "CURRENT_LOG="
echo =====================================================
echo JGB Phase353 - FULL TEST GATED WEB PRODUCTION BUILD
echo Node.js 24.12.0+, npm dependencies, 9 licensed fonts
echo Logs: %LOGDIR%
echo =====================================================
where node >nul 2>&1
if errorlevel 1 goto :node_error
where npm >nul 2>&1
if errorlevel 1 goto :node_error
node -e "const p=process.versions.node.split('.').map(Number);process.exit(p[0]>24||(p[0]===24&&(p[1]>12||(p[1]===12&&p[2]>=0)))?0:1)"
if errorlevel 1 goto :node_error

echo [1/7] Reproducible npm dependency install
set "CURRENT_LOG=%LOGDIR%\353_web_npm_ci.txt"
call npm ci --include=dev > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [2/7] Download/validate nine real fonts before tests
set "CURRENT_LOG=%LOGDIR%\353_web_fonts.txt"
call npm run prepare:fonts > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
call npm run verify:fonts:all >> "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [3/7] Entire TypeScript semantic check
set "CURRENT_LOG=%LOGDIR%\353_web_typescript.txt"
call npm run lint > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [4/7] Production build plus export/font checks (generates dist)
set "CURRENT_LOG=%LOGDIR%\353_web_production_build.txt"
call npm run build > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
if not exist "dist\index.html" (
 echo Build process exited successfully but dist\index.html is missing. >> "%CURRENT_LOG%"
 goto :failed
)

echo [5/7] Synchronize generated web assets to Android before integration tests
set "CURRENT_LOG=%LOGDIR%\353_web_android_sync.txt"
call npm run android:sync > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [6/7] Strict built/synchronized asset regression tests
set "CURRENT_LOG=%LOGDIR%\353_web_release_artifacts.txt"
call npm run test:release-artifacts > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [7/7] FULL regression suite (TS, TSX, MJS) after build and sync
set "CURRENT_LOG=%LOGDIR%\353_web_full_test_suite.txt"
call npm test > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo.
echo [PASS] Full regression suite, typecheck, fonts and production WEB + synced assets succeeded.
echo Web output: dist\index.html
echo Android APK requires separate Gradle build and device verification.
exit /b 0
:node_error
echo [FAILED] Install/select Node.js 24.12.0 or later with npm.
exit /b 1
:failed
echo.
echo [FAILED] Build not approved. Failed stage log: "%CURRENT_LOG%"
echo -------- Last 35 log lines --------
if exist "%CURRENT_LOG%" powershell -NoProfile -Command "Get-Content -LiteralPath $env:CURRENT_LOG -Tail 35"
echo -----------------------------------
echo Do NOT label as all-tests-pass. Fix the logged failure first.
exit /b 1
