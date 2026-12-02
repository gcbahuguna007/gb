@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
echo ==============================================================
echo JGB Phase393 - Build a LOCAL font-complete SOURCE ZIP
 echo No font binaries are included in the downloaded source ZIP.
echo ==============================================================
where node >nul 2>&1
if errorlevel 1 goto :node_error
where npm >nul 2>&1
if errorlevel 1 goto :node_error
node -e "const a=process.versions.node.split('.').map(Number);process.exit(a[0]>24||(a[0]===24&&(a[1]>12||(a[1]===12&&a[2]>=0)))?0:1)"
if errorlevel 1 goto :node_error
if /I "%~1"=="--offline" goto :offline
if not "%~1"=="" goto :usage
echo [1/3] Obtain missing official fonts on this ONLINE machine
call npm run prepare:fonts
if errorlevel 1 goto :error
goto :check
:offline
echo [1/3] Use nine ALREADY INSTALLED local fonts; no downloads
set "npm_config_offline=true"
:check
echo [2/3] Validate all nine fonts, licenses and family weights
call npm run verify:fonts:all
if errorlevel 1 goto :error
echo [3/3] Create an offline-font-ready LOCAL source ZIP
call npm run package:font-ready
if errorlevel 1 goto :error
echo.
echo [PASS] FONT_READY_OUTPUT folder contains the local source ZIP.
echo The ZIP includes fonts only on YOUR OWN COMPUTER.
echo This does not include npm cache or Android SDK; APK still requires a build.
exit /b 0
:node_error
echo [FAIL] Requires Node.js 24.12.0 or newer and npm.
exit /b 1
:usage
echo Use: PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd
 echo   or PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd --offline
 echo Offline mode requires all 9 approved fonts already installed.
 exit /b 2
:error
echo [FAIL] Local font-ready archive was NOT certified. Correct the error above.
exit /b 1
