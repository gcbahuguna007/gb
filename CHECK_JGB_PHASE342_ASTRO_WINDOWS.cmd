@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS=--max-old-space-size=6144"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase342 - Owner Certified Regression
echo =======================================================
echo JGB Phase342 - Owner Certified Regression
echo =======================================================
echo Logs: %LOGDIR%
echo.
echo [1/1] 342_owner_tests ...
set "CURRENT_LOG=%LOGDIR%\342_owner_tests.txt"
node --experimental-strip-types --test "src/tests/phase327OwnerHousePlanetAffliction.test.mjs" "src/tests/phase328MultiGrahaIntensity.test.mjs" "src/tests/phase330AllSutraApplication.test.mjs" "src/tests/phase331GrahaPeedaEquivalence.test.mjs" "src/tests/phase332SourceSpecificGrahaPeeda.test.mjs" "src/tests/phase342OwnerLogicLock.test.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 342_owner_tests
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
