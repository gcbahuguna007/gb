@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase345 - Vastu Survey Verification
echo ==========================================================
echo Phase344-345: Griha Vastu Survey & Traditional Rule Review
echo ==========================================================
where node >nul 2>&1
if errorlevel 1 (
 echo [FAILED] Node.js is missing. Install Node.js 24.12+.
 if /i not "%~1"=="/silent" pause
 exit /b 1
)
node --version
echo.
echo [1/2] Vastu survey regression tests...
node --experimental-strip-types --test "src\tests\phase344345VastuHouseSurvey.test.mjs" > "%LOGDIR%\345_vastu_survey_tests.txt" 2>&1
if errorlevel 1 goto :failed
echo [PASS] Vastu survey tests
echo [2/2] Original Phase340-343 source gate...
node "scripts\phase340-source-gate.mjs" > "%LOGDIR%\345_source_gate.txt" 2>&1
if errorlevel 1 goto :failed_source
echo [PASS] Original Android/owner source gate
echo.
echo [PASS] Survey source checks complete.
echo Full TypeScript and APK compilation still require the Phase343 builder.
echo.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo [FAILED] %LOGDIR%\345_vastu_survey_tests.txt
powershell -NoProfile -Command "Get-Content -LiteralPath '%LOGDIR%\345_vastu_survey_tests.txt' -Tail 30"
if /i not "%~1"=="/silent" pause
exit /b 1
:failed_source
echo [FAILED] %LOGDIR%\345_source_gate.txt
powershell -NoProfile -Command "Get-Content -LiteralPath '%LOGDIR%\345_source_gate.txt' -Tail 30"
if /i not "%~1"=="/silent" pause
exit /b 1
