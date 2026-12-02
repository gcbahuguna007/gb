@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase352 - Full Source and Android APK Build
echo ===============================================
echo JGB PHASE352 MIRROR VASTU ANDROID DEBUG APK
echo ===============================================
call "%~dp0CHECK_JGB_PHASE352_MIRROR_WINDOWS.cmd" /silent
if errorlevel 1 goto :failed
call "%~dp0BUILD_JGB_ANDROID_PHASE351_WINDOWS.cmd" /silent
if errorlevel 1 goto :failed
echo [PASS] Existing Android builder reported success. Check APK_READY directory.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo [FAILED] Debug APK is not confirmed. Please send JGB_RELEASE_LOGS text report.
if /i not "%~1"=="/silent" pause
exit /b 1
