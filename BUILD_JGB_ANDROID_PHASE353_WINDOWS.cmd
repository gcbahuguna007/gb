@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase353 - Android Debug APK Build
echo =========================================================
echo JGB PHASE353 COMPLETE ANDROID APK BUILD
echo 64/81 Mandala + Measured Door-Padas + Existing Phase352
echo =========================================================
call "%~dp0CHECK_JGB_PHASE353_VASTU_WINDOWS.cmd" /silent
if errorlevel 1 goto :failed
call "%~dp0BUILD_JGB_ANDROID_PHASE352_WINDOWS.cmd" /silent
if errorlevel 1 goto :failed
echo [CHECK] Strict web + synchronized Android asset tests ...
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
call npm run test:release-artifacts > "%LOGDIR%\353_android_release_assets.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Post-sync web/Android asset verification.
 echo Send: "%LOGDIR%\353_android_release_assets.txt"
 goto :failed
)
echo [PASS] Full source/Android build and strict post-sync asset checks completed.
echo Check APK_READY for Jyotishacharya_Ganesh_Bahuguna_Debug.apk
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo [FAILED] No APK has been confirmed. Send relevant JGB_RELEASE_LOGS txt file.
if /i not "%~1"=="/silent" pause
exit /b 1
