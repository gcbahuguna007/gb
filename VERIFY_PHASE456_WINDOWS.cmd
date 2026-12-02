@echo off
setlocal
cd /d "%~dp0"
echo ================================================================
echo Phase 456 - Panchang Date Finder performance and release gates

echo [1] Node version (project needs Node 24.12.0+)
node --version
if errorlevel 1 exit /b 1

echo [2] Finder regression and incremental cache tests
node --experimental-strip-types --test src\tests\phase293DailyPanchangTheme.test.mjs src\tests\phase439DailyPanchangCompactUi.test.mjs src\tests\phase449PanchangDateFinder.test.mjs src\tests\phase450PanchangFinderRiskRegister.test.mjs src\tests\phase451PanchangIndependentGuards.test.mjs src\tests\phase452RealCalendarEngines.test.mjs src\tests\phase453PanchangDateSearchEngine.test.mjs src\tests\phase454PanchangRegionalAndIntegration.test.mjs src\tests\phase455FinderGroupedLocalTime.test.mjs src\tests\phase456FinderPerformanceAndStreaming.test.mjs
if errorlevel 1 exit /b 1

echo [3] Ensure lockfile dependencies exist
if not exist node_modules\typescript\bin\tsc (
  call npm ci
  if errorlevel 1 exit /b 1
)

echo [4] TS syntax, full project types, fonts and production build
node validation\phase456\check_syntax.cjs
if errorlevel 1 exit /b 1
call npm run lint
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1

echo [5] Android prerequisites / APK readiness (not device testing)
call npm run android:apk:check
if errorlevel 1 exit /b 1

echo Phase456 desktop build prerequisites passed.
echo Hardware Android Airplane Mode and Back testing must still be performed.
endlocal
