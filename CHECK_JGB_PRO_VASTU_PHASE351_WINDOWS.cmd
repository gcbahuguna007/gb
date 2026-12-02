@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase351 - Professional Vastu Source and Calculation Checks
echo =============================================================
echo JGB PHASE346-351 PROFESSIONAL VASTU - SOURCE CHECK
echo =============================================================
where node >nul 2>&1
if errorlevel 1 (
 echo [FAILED] Node.js not found. Use Node 24.12 or newer.
 goto :failed
)
node --version
node --experimental-strip-types --test "src\tests\phase344345VastuHouseSurvey.test.mjs" "src\tests\phase346351ProfessionalVastu.test.mjs" > "%LOGDIR%\351_vastu_math_and_regression.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Vastu math / backward-compatibility tests
 echo Read: "%LOGDIR%\351_vastu_math_and_regression.txt"
 goto :failed
)
echo [PASS] Professional Vastu geometry, survey and legacy tests.
node "scripts\phase340-source-gate.mjs" > "%LOGDIR%\351_source_integrity.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Existing project source gate
 echo Read: "%LOGDIR%\351_source_integrity.txt"
 goto :failed
)
echo [PASS] Existing source integrity gate.
if exist "node_modules\typescript\bin\tsc" (
 echo Running full TypeScript type-check...
 call npm run lint > "%LOGDIR%\351_typescript_full.txt" 2>&1
 if errorlevel 1 (
  echo [FAILED] TypeScript; open "%LOGDIR%\351_typescript_full.txt"
  goto :failed
 )
 echo [PASS] Full TypeScript type-check.
) else (
 echo [NOT RUN] Full TypeScript type-check: npm packages not yet installed.
 echo The APK builder installs packages and runs this check before building.
)
echo [PASS] Phase351 source tests completed.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo.
echo [FAILED] Please send the corresponding JGB_RELEASE_LOGS txt file.
if /i not "%~1"=="/silent" pause
exit /b 1
