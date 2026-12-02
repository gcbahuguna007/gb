@echo off
setlocal
cd /d "%~dp0"
echo ==============================================================
echo Phase 457 - Finder weekday filter, synchronized app versions

echo [1] Check synchronized package / lock / Android versions
node scripts\sync-app-version.mjs --check
if errorlevel 1 exit /b 1

echo [2] Finder and protected-module regression tests
node --experimental-strip-types --test src\tests\phase293DailyPanchangTheme.test.mjs src\tests\phase439DailyPanchangCompactUi.test.mjs src\tests\phase443FiveToolsScreens.test.mjs src\tests\phase444RashiNamaksharTable.test.mjs src\tests\phase447ToolsThemeReferenceLabels.test.mjs src\tests\phase448VimshottariReference.test.mjs src\tests\phase449PanchangDateFinder.test.mjs src\tests\phase450PanchangFinderRiskRegister.test.mjs src\tests\phase451PanchangIndependentGuards.test.mjs src\tests\phase452RealCalendarEngines.test.mjs src\tests\phase453PanchangDateSearchEngine.test.mjs src\tests\phase454PanchangRegionalAndIntegration.test.mjs src\tests\phase455FinderGroupedLocalTime.test.mjs src\tests\phase456FinderPerformanceAndStreaming.test.mjs src\tests\phase457WeekdayVersionSync.test.mjs
if errorlevel 1 exit /b 1

echo [3] Check syntax in affected TypeScript files
node validation\phase456\check_syntax.cjs
if errorlevel 1 exit /b 1

echo [4] Full TypeScript and production build - Node 24.12+ plus npm ci and fonts required
call npm run lint
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1

echo [5] Android prerequisites - Android SDK API 36 required
call npm run android:apk:check
if errorlevel 1 exit /b 1

echo All desktop checks passed. Real-device Airplane Mode and Back remain separate tests.
endlocal
