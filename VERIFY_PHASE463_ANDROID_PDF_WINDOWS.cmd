@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo Phase463 - REAL Android PDF Device Gate (NOT a synthetic PDF test)
node scripts\sync-app-version.mjs --check || exit /b 1
node scripts\phase463-android-pdf-evidence.mjs --probe || (
 echo BLOCKED: install the matching APK and connect exactly one ADB-authorized Android device.
 exit /b 2
)
echo Android device and app-version preflight succeeded.
echo Interactive captures include four ON/OFF states, D1, D9, planet table,
echo 18/46 A4 previews, Unicode PDF and Android share sheet.
node scripts\phase463-android-pdf-evidence.mjs --capture
if errorlevel 1 exit /b 3
echo Device capture complete. MANUAL PDF CONTENT and print/share review still REQUIRED.
exit /b 0
