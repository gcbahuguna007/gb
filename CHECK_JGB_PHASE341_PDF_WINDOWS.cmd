@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS=--max-old-space-size=6144"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase341 - PDF Layout and Watermark
echo =======================================================
echo JGB Phase341 - PDF Layout and Watermark
echo =======================================================
echo Logs: %LOGDIR%
echo.
echo [1/2] 341_pdf_tests ...
set "CURRENT_LOG=%LOGDIR%\341_pdf_tests.txt"
node --experimental-strip-types --test "src/tests/phase337KundliCoverWatermark.test.mjs" "src/tests/phase341PdfPolicy.test.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 341_pdf_tests
echo.
echo [2/2] 341_pdf_assets ...
set "CURRENT_LOG=%LOGDIR%\341_pdf_assets.txt"
node "scripts\phase340-source-gate.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 341_pdf_assets
echo.
echo [PASS] Completed required checks.
echo.
pause
exit /b 0
:failed
echo.
echo [FAILED] Stage failed. Full log: %CURRENT_LOG%
echo --------- Last 35 lines ---------
powershell -NoProfile -Command "Get-Content -LiteralPath $env:CURRENT_LOG -Tail 35"
echo ---------------------------------
echo Upload this .txt log for a precise fix.
pause
exit /b 1
