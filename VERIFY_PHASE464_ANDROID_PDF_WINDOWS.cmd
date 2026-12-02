@echo off
setlocal
cd /d "%~dp0"
echo ==== Phase 464 REAL Android PDF evidence — Guest / Account A / Account B ====
node scripts\sync-app-version.mjs --check || exit /b 1
node scripts\phase463-android-pdf-evidence.mjs --probe || exit /b 2
echo Probe passed. Capture real D1, Dn, A4 18/46, Unicode PDF, print/share for each of 4 states.
echo Compare Android screenshots and files using validation\phase464\android_device_acceptance_matrix.csv
node scripts\phase463-android-pdf-evidence.mjs --capture || exit /b 3
echo Evidence collected; manual PDF, glyph, print/share sign-off still required.
exit /b 0
