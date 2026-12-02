@echo off
setlocal
cd /d "%~dp0"
echo ===== Phase 465 actual Android PDF verification (NOT simulated) =====
node scripts\sync-app-version.mjs --check || exit /b 1
node scripts\phase463-android-pdf-evidence.mjs --probe || exit /b 2
echo With version 1.48.114 / Android versionCode 161 installed, verify Guest/A/B,
echo all four ON/OFF combinations, D1/Dn, A4 18/46, Unicode PDF, print/share.
echo Additionally test MISSING CITY (must block), failed extra ephemeris, cache isolation,
echo and browser Ctrl+P with unavailable extras (must show warning, not fake chart).
node scripts\phase463-android-pdf-evidence.mjs --capture || exit /b 3
echo Automated capture is not a release approval; inspect actual PDF files/glyphs manually.
exit /b 0
