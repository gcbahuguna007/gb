@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase345 - Survey Verification and Full Android APK Build
echo ==========================================================
echo JGB Phase345: Vastu Survey + Full Android Debug APK Build
echo ==========================================================
echo.
echo [1/2] Vastu phase check...
call "%~dp0CHECK_JGB_VASTU_PHASE345_WINDOWS.cmd" /silent
if errorlevel 1 (
 echo [FAILED] Phase345 Vastu checks. See JGB_RELEASE_LOGS.
 exit /b 1
)
echo.
echo [2/2] Existing Phase343 full Android build gate...
call "%~dp0BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd"
if errorlevel 1 (
 echo [FAILED] APK is not ready. See JGB_RELEASE_LOGS.
 exit /b 1
)
echo [PASS] Android debug APK assembled.
exit /b 0
