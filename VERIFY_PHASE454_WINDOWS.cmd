@echo off
setlocal
cd /d "%~dp0"
echo ===========================================================
echo Phase 454: Panchang regional model + real-engine gate

echo [1] Node version: project requires Node 24.12 or newer
node --version
if errorlevel 1 exit /b 1
echo [2] Focused regression tests
node --experimental-strip-types --test src\tests\phase449PanchangDateFinder.test.mjs src\tests\phase450PanchangFinderRiskRegister.test.mjs src\tests\phase451PanchangFinderIndependentQa.test.mjs src\tests\phase452RealCalendarEngines.test.mjs src\tests\phase453PanchangDateSearchEngine.test.mjs src\tests\phase454PanchangRegionalAndIntegration.test.mjs
if errorlevel 1 exit /b 1
echo [3] Install exactly the locked dependencies, if not already installed
if not exist node_modules\typescript\bin\tsc (
  call npm ci
  if errorlevel 1 exit /b 1
)
echo [4] Actual astronomy.ts engine versus independent Swiss QA
node --import tsx scripts\phase454-export-actual-ingress.mts
if errorlevel 1 exit /b 1
py -3 validation\phase454\swiss_compare.py --app-json validation\phase454\actual_app_ingress_2026.json
if errorlevel 1 exit /b 1
echo [5] Full TS checker / production build (requires licensed local fonts)
call npm run lint
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
echo Phase 454 desktop gates passed. Android device tests still required.
endlocal
