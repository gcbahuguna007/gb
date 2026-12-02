@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul

echo.
echo JGB Phase307 - Android debug APK preflight and build
echo Node.js 24.12+, Java JDK 17+/21 and Android SDK API 36 required.
echo.
node scripts\android-apk-builder.mjs --check
if errorlevel 1 (
  echo.
  echo Required software missing. Install prerequisites and run this file again.
  exit /b 1
)
call npm run android:apk:debug
if errorlevel 1 (
  echo Android build unsuccessful. Review the error log above.
  exit /b 1
)
echo.
echo APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk
exit /b 0
