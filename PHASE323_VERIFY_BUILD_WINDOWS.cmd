@echo off
setlocal
chcp 65001 >nul
echo JGB Phase323 – स्वामी के 109 सूत्र: गणना, स्रोत और सुरक्षा जाँच
node --version
if errorlevel 1 exit /b 1
node --test src/tests/phase323OwnerCertifiedCorpus.test.mjs
if errorlevel 1 exit /b 1
node --test src/tests/phase315KPSourceCatalog.test.mjs src/tests/phase316CalculationUnderstanding.test.mjs src/tests/phase317IntegrationSource.test.mjs src/tests/phase317SourcePhalit.test.mjs src/tests/phase318DecisionTrace.test.mjs src/tests/phase319IndependentSwissFacts.test.mjs src/tests/phase320HistoricalSourceAudit.test.mjs src/tests/phase321OwnerAuthority.test.mjs src/tests/phase321FullKPComparator.test.mjs src/tests/phase322ConflictAndLedger.test.mjs src/tests/phase322StrictComparator.test.mjs src/tests/phase323OwnerCertifiedCorpus.test.mjs
if errorlevel 1 exit /b 1
echo Installing locked npm dependencies...
call npm ci
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
echo Full Vite build successful. Android APK requires a separate installed SDK/build toolchain.
exit /b 0
