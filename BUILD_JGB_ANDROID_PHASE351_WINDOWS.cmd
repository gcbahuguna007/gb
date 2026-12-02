@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase351 - Full Android APK Build
echo =================================================================
echo JGB Phase351 Professional Vastu + Existing Kundali Android App
echo =================================================================
call "%~dp0CHECK_JGB_PRO_VASTU_PHASE351_WINDOWS.cmd" /silent
if errorlevel 1 goto :failed
call "%~dp0BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd"
if errorlevel 1 goto :failed
echo [PASS] APK built after full dependency/TS/Android checks.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo.
echo [FAILED] No final APK has been confirmed. Check JGB_RELEASE_LOGS.
if /i not "%~1"=="/silent" pause
exit /b 1
