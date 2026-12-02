@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title JGB Phase339 - TypeScript Repaired Android APK Build
echo JGB Phase339 - building Android DEBUG APK with latest Phase337 PDF layout
call "%~dp0BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd"
set "RESULT=%errorlevel%"
if not "%RESULT%"=="0" (
 echo.
 echo [FAILED] APK not built. Share the FIRST error on the console.
) else (
 echo.
 echo [SUCCESS] See APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk
)
echo.
echo Press a key to close this window.
pause
exit /b %RESULT%
