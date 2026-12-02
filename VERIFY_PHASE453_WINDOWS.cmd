@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo Phase 453 - Panchang Date Search verification
node --version
node --experimental-strip-types --test src/tests/phase449PanchangDateFinder.test.mjs src/tests/phase450PanchangFinderRiskRegister.test.mjs src/tests/phase451PanchangIndependentGuards.test.mjs src/tests/phase452RealCalendarEngines.test.mjs src/tests/phase453PanchangDateSearchEngine.test.mjs
if errorlevel 1 (
 echo Unit tests FAILED.
 exit /b 1
)
echo.
echo Checking TypeScript. Requires npm ci and Node 24.12+.
call npm run lint
if errorlevel 1 (
 echo TypeScript check FAILED/BLOCKED. Verify node_modules and Node version.
 exit /b 1
)
echo.
echo Checking production build. Requires all licensed project fonts.
call npm run build
if errorlevel 1 (
 echo Build FAILED/BLOCKED. Verify font assets and dependencies.
 exit /b 1
)
echo Phase 453 source checks PASSED. Android device verification remains separate.
endlocal
