@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
rem Offline requires locally acquired, licensed fonts and a populated npm cache.
rem npm_config_offline also protects nested npm/npx invocations from network access.
set "npm_config_offline=true"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
set "CURRENT_LOG="
echo ===========================================================
echo JGB Phase353 - OFFLINE font-provisioned WEB build + tests
echo WARNING: Source ZIP alone is NOT an offline-ready package.
echo Required: Node 24.12+, pre-populated npm cache, 9 licensed fonts.
echo ===========================================================
where node >nul 2>&1
if errorlevel 1 goto :node_error
where npm >nul 2>&1
if errorlevel 1 goto :node_error
node -e "const p=process.versions.node.split('.').map(Number);process.exit(p[0]>24||(p[0]===24&&(p[1]>12||(p[1]===12&&p[2]>=0)))?0:1)"
if errorlevel 1 goto :node_error

if "%~1"=="" goto :already_installed
if "%~2"=="" goto :usage
if "%~3"=="" goto :usage
echo [1/8] Install only user-supplied licensed fonts (no internet)
set "CURRENT_LOG=%LOGDIR%\353_offline_fonts.txt"
call npm run prepare:fonts -- --offline --vesper "%~1" --sumana "%~2" --noto-dir "%~3" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
goto :verify_fonts
:already_installed
echo [1/8] Use already-installed local font assets (no internet)
:verify_fonts
set "CURRENT_LOG=%LOGDIR%\353_offline_font_audit.txt"
node scripts/check-phase353-offline-font-package.mjs --strict > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
call npm run verify:fonts:all >> "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [2/8] Install exact lockfile dependencies from local npm cache
set "CURRENT_LOG=%LOGDIR%\353_offline_npm_ci.txt"
call npm ci --offline --include=dev > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [3/8] TypeScript semantic check
set "CURRENT_LOG=%LOGDIR%\353_offline_lint.txt"
call npm run lint > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [4/8] Production build using installed local fonts
set "CURRENT_LOG=%LOGDIR%\353_offline_production_build.txt"
call npm run build > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
if not exist "dist\index.html" (
 echo dist\index.html missing after build. >> "%CURRENT_LOG%"
 goto :failed
)

echo [5/8] Copy dist to Android with offline npm/npx settings
set "CURRENT_LOG=%LOGDIR%\353_offline_android_sync.txt"
call npm run android:sync > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [6/8] Verify generated assets
set "CURRENT_LOG=%LOGDIR%\353_offline_release_artifacts.txt"
call npm run test:release-artifacts > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [7/8] Run entire TS/TSX/MJS test suite
set "CURRENT_LOG=%LOGDIR%\353_offline_full_test_suite.txt"
call npm test > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [8/8] Final local font inventory
set "CURRENT_LOG=%LOGDIR%\353_offline_final_font_audit.txt"
node scripts/check-phase353-offline-font-package.mjs --strict > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed

echo [PASS] Offline WEB build, font gate, sync and full test suite passed.
echo Android APK requires cached Gradle/SDK and a separate real build/device test.
exit /b 0
:node_error
echo [FAIL] Node 24.12.0+ and npm are required.
exit /b 1
:usage
echo Use: BUILD_JGB_WEB_PHASE353_OFFLINE_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip" "C:\fonts\noto"
echo Or run with NO arguments only if all 9 approved fonts are already installed.
exit /b 2
:failed
echo [FAIL] Offline build NOT certified. See "%CURRENT_LOG%"
if exist "%CURRENT_LOG%" powershell -NoProfile -Command "Get-Content -LiteralPath $env:CURRENT_LOG -Tail 30"
exit /b 1
