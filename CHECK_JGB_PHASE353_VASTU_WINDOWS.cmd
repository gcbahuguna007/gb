@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase353 - Vastu Mandala and Measured Entrance Verification
echo ==============================================================
echo JGB PHASE353 - 64 / 81 MANDALA + MEASURED 32 ENTRANCE PADA
echo ==============================================================
where node >nul 2>&1
if errorlevel 1 (
 echo [FAILED] Node.js not found. Install Node.js 24.12 or newer.
 goto :failed
)
node --version
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>24||(major===24&&minor>=12)?0:1)"
if errorlevel 1 (
 echo [FAILED] Node.js 24.12 or newer is required for the complete build.
 goto :failed
)
node --experimental-strip-types --test "src\tests\phase353MandalaMeasuredDoor.test.mjs" "src\tests\phase352MirrorHouseholdVastu.test.mjs" "src\tests\phase346351ProfessionalVastu.test.mjs" "src\tests\phase344345VastuHouseSurvey.test.mjs" > "%LOGDIR%\353_vastu_mandala_door_tests.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Phase353/new or old Vastu tests.
 echo Send: "%LOGDIR%\353_vastu_mandala_door_tests.txt"
 goto :failed
)
echo [PASS] Mandala, measured doors, backward-compatible survey tests.
node "scripts\phase340-source-gate.mjs" > "%LOGDIR%\353_existing_source_integrity.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Existing JGB source integrity gate.
 echo Send: "%LOGDIR%\353_existing_source_integrity.txt"
 goto :failed
)
echo [PASS] Existing astrology / Android source integrity.
where npm >nul 2>&1
if errorlevel 1 (
 echo [FAILED] npm not found. Repair the Node.js installation.
 goto :failed
)
if not exist "node_modules\typescript\bin\tsc" (
 echo [SETUP] Required project dependencies missing. Running npm ci --include=dev ...
 call npm ci --include=dev > "%LOGDIR%\353_npm_install.txt" 2>&1
 if errorlevel 1 (
  echo [FAILED] Could not install npm dependencies.
  echo Send: "%LOGDIR%\353_npm_install.txt"
  goto :failed
 )
 echo [PASS] npm dependencies installed.
)
echo [CHECK] Running full TypeScript semantic check...
call npm run lint > "%LOGDIR%\353_typescript_full.txt" 2>&1
if errorlevel 1 (
 echo [FAILED] Full TypeScript check.
 echo Send: "%LOGDIR%\353_typescript_full.txt"
 goto :failed
)
echo [PASS] Full TypeScript type-check.
echo [PASS] Phase353 source checks completed with mandatory TypeScript check.
if /i not "%~1"=="/silent" pause
exit /b 0
:failed
echo [FAILED] Phase353 check not complete. See JGB_RELEASE_LOGS for any error report.
if /i not "%~1"=="/silent" pause
exit /b 1
