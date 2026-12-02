@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo === JGB Phase324: owner-certified 109 KP/Indu/SAV formula evidence ===
node --version
if errorlevel 1 exit /b 1
node --test src/tests/phase315KPSourceCatalog.test.mjs src/tests/phase316CalculationUnderstanding.test.mjs src/tests/phase317IntegrationSource.test.mjs src/tests/phase317SourcePhalit.test.mjs src/tests/phase318DecisionTrace.test.mjs src/tests/phase319IndependentSwissFacts.test.mjs src/tests/phase320HistoricalSourceAudit.test.mjs src/tests/phase321OwnerAuthority.test.mjs src/tests/phase321FullKPComparator.test.mjs src/tests/phase322ConflictAndLedger.test.mjs src/tests/phase322StrictComparator.test.mjs src/tests/phase323OwnerCertifiedCorpus.test.mjs src/tests/phase324OwnerEvidenceBridge.test.mjs src/tests/phase324SwissReferenceTraces.test.mjs
if errorlevel 1 exit /b 1
node validation/phase324/build_owner324_reference_cases.mjs
if errorlevel 1 exit /b 1
python validation/phase324/build_owner324_review.py
if errorlevel 1 exit /b 1
echo Checking Node 24.12 and npm dependencies...
node scripts/check-phase287-toolchain.mjs
if errorlevel 1 (
  echo Please install Node 24.12+; run npm ci before repeating.
  echo DO NOT assume web/APK was built.
  exit /b 2
)
call npm ci
if errorlevel 1 exit /b 1
call npm run lint
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
echo Running ACTUAL production app KP New vs Swiss comparison...
node --import tsx scripts/phase321-export-app-kpnew.mts
if errorlevel 1 exit /b 1
node validation/phase321/compareAppKPNew.mjs
if errorlevel 1 exit /b 1
echo If Android SDK, Gradle and license approvals are installed, proceed to APK...
call npm run android:apk:check
if errorlevel 1 exit /b 2
call npm run android:apk:debug
if errorlevel 1 exit /b 1
echo RELEASE BUILD PIPELINE COMPLETED, examine all test reports before publication.
exit /b 0
