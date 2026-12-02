@echo off
setlocal
cd /d "%~dp0"
echo Phase 452: Panchang Finder Calculation Unit Tests
echo Required for full build: Node.js 24.12+ and official font assets
node --experimental-strip-types --test src/tests/phase449PanchangDateFinder.test.mjs src/tests/phase450PanchangFinderRiskRegister.test.mjs src/tests/phase451PanchangIndependentGuards.test.mjs src/tests/phase452RealCalendarEngines.test.mjs
if errorlevel 1 (
  echo Unit test failure. Stop.
  exit /b 1
)
echo Checking TypeScript release gate...
call npm run lint
if errorlevel 1 (
  echo TypeScript gate BLOCKED/FAILED. See local npm/Node dependencies.
  exit /b 1
)
echo Checking production build...
call npm run build
if errorlevel 1 (
  echo Build BLOCKED/FAILED. See official font assets and log.
  exit /b 1
)
echo Phase 452 unit, TypeScript and build gates passed on this Windows computer.
exit /b 0
