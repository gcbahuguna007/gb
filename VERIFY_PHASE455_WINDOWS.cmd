@echo off
setlocal
cd /d "%~dp0"
echo ===========================================================
echo Phase 455: Panchang date finder grouped results and local time

echo [1] Node.js version - project requires 24.12.0 or newer
node --version
if errorlevel 1 exit /b 1

echo [2] Panchang finder regression tests
node --experimental-strip-types --test src\tests\phase293DailyPanchangTheme.test.mjs src\tests\phase439DailyPanchangCompactUi.test.mjs src\tests\phase449PanchangDateFinder.test.mjs src\tests\phase450PanchangFinderRiskRegister.test.mjs src\tests\phase451PanchangIndependentGuards.test.mjs src\tests\phase452RealCalendarEngines.test.mjs src\tests\phase453PanchangDateSearchEngine.test.mjs src\tests\phase454PanchangRegionalAndIntegration.test.mjs src\tests\phase455FinderGroupedLocalTime.test.mjs
if errorlevel 1 exit /b 1

echo [3] Install lockfile dependencies if missing (internet required)
if not exist node_modules\typescript\bin\tsc (
  call npm ci
  if errorlevel 1 exit /b 1
)
echo [4] Full TypeScript validation
call npm run lint
if errorlevel 1 exit /b 1

echo [5] Production build (licensed fonts must be locally installed)
call npm run build
if errorlevel 1 exit /b 1

echo Phase 455 desktop gates passed. Android APK/device testing remains required.
endlocal
