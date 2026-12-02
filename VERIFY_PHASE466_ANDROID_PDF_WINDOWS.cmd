@echo off
setlocal
cd /d "%~dp0"
echo ===== Phase 466 Real Android PDF / Login / Settings QA =====
node scripts\sync-app-version.mjs --check || exit /b 1
node scripts\phase463-android-pdf-evidence.mjs --probe || exit /b 2
echo Install the actual app version 1.48.115 / Android versionCode 162 first.
echo Check Guest / Account A / Account B separately with OFF-OFF, ON-OFF, OFF-ON, ON-ON.
echo Check selected sunrise/Mandi methods persist across logout/restart/restore.
echo Check PDF D1/Dn, 18/46-page A4, Unicode PDF, Print and Share on-device.
echo If possible open TWO tabs and check simultaneous changes and conflicts.
node scripts\phase463-android-pdf-evidence.mjs --capture || exit /b 3
echo Capture is not a test pass: inspect actual PDF pages, fonts and share destinations.
exit /b 0
