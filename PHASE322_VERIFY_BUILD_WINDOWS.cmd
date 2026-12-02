@echo off
setlocal
cd /d "%~dp0"
echo [Phase322] Source-locked KP rule, context and Swiss comparison gates
where node >nul 2>nul
if errorlevel 1 (echo ERROR: Node not found & exit /b 1)
node -e "const n=process.versions.node.split('.').map(Number);if(n[0]<24||(n[0]==24&&n[1]<12)){console.error('Node.js 24.12+ required. Current: '+process.versions.node);process.exit(1)}"
if errorlevel 1 exit /b 1
call npm ci --no-audit --no-fund
if errorlevel 1 (echo ERROR: dependencies missing; not a completed build. & exit /b 1)
node --test src/tests/phase315KPSourceCatalog.test.mjs src/tests/phase316CalculationUnderstanding.test.mjs src/tests/phase317IntegrationSource.test.mjs src/tests/phase317SourcePhalit.test.mjs src/tests/phase318DecisionTrace.test.mjs src/tests/phase319IndependentSwissFacts.test.mjs src/tests/phase320HistoricalSourceAudit.test.mjs src/tests/phase321OwnerAuthority.test.mjs src/tests/phase321FullKPComparator.test.mjs src/tests/phase322ConflictAndLedger.test.mjs src/tests/phase322StrictComparator.test.mjs
if errorlevel 1 exit /b 1
python validation/phase322/build_machine_ledger.py
if errorlevel 1 exit /b 1
node --import tsx scripts/phase321-export-app-kpnew.mts
if errorlevel 1 (echo ERROR: real production calculation did not run & exit /b 1)
node validation/phase322/run_strict_real_comparison.mjs
if errorlevel 1 (echo ERROR: APP KP New differs from Swiss or has missing data & exit /b 1)
call npm run lint
if errorlevel 1 (echo ERROR: typecheck failed & exit /b 1)
call npm run build
if errorlevel 1 (echo ERROR: web build failed & exit /b 1)
if not defined ANDROID_HOME (echo Web build complete; Android SDK not configured. & exit /b 0)
call npm run android:apk:debug
if errorlevel 1 (echo ERROR: Android APK build failed & exit /b 1)
echo Phase322 release gate complete. Install and verify APK on device before publishing.
