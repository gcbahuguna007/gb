@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase352 - Mirror Vastu and Household Survey Check
echo ===============================================
echo JGB PHASE352 MIRROR AND HOUSEHOLD VASTU CHECK
echo ===============================================
where node >nul 2>&1
if errorlevel 1 (
 echo [FAILED] Node.js not found
 goto :failed
)
node --experimental-strip-types --test "src\tests\phase352MirrorHouseholdVastu.test.mjs" "src\tests\phase346351ProfessionalVastu.test.mjs" "src\tests\phase344345VastuHouseSurvey.test.mjs" > "%LOGDIR%\352_mirror_vastu_tests.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Mirror Vastu or prior survey tests
 echo Read: "%LOGDIR%\352_mirror_vastu_tests.txt"
 goto :failed
)
echo [PASS] Mirror Vastu and previous survey tests.
node "scripts\phase340-source-gate.mjs" > "%LOGDIR%\352_source_integrity.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Existing JGB source integrity
 echo Read: "%LOGDIR%\352_source_integrity.txt"
 goto :failed
)
echo [PASS] Source integrity.
if exist "node_modules\typescript\bin\tsc" (
 echo Checking full TypeScript project...
 call npm run lint > "%LOGDIR%\352_typescript_full.txt" 2>&1
 if errorlevel 1 (
  echo [FAILED] Full TypeScript type-check. Send "%LOGDIR%\352_typescript_full.txt"
  goto :failed
 )
 echo [PASS] Full TypeScript check.
) else (
 echo [NOT RUN] Full TypeScript check: install npm packages first.
)
echo [PASS] Phase352 source checks.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo [FAILED] Inspect JGB_RELEASE_LOGS for the txt report.
if /i not "%~1"=="/silent" pause
exit /b 1
