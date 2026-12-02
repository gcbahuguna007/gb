@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo JGB Phase325: owner-certified 109 formula math proof
node --test src/tests/phase315KPSourceCatalog.test.mjs src/tests/phase316CalculationUnderstanding.test.mjs src/tests/phase317IntegrationSource.test.mjs src/tests/phase317SourcePhalit.test.mjs src/tests/phase318DecisionTrace.test.mjs src/tests/phase319IndependentSwissFacts.test.mjs src/tests/phase320HistoricalSourceAudit.test.mjs src/tests/phase321OwnerAuthority.test.mjs src/tests/phase321FullKPComparator.test.mjs src/tests/phase322ConflictAndLedger.test.mjs src/tests/phase322StrictComparator.test.mjs src/tests/phase323OwnerCertifiedCorpus.test.mjs src/tests/phase324OwnerEvidenceBridge.test.mjs src/tests/phase324SwissReferenceTraces.test.mjs src/tests/phase325ExplicitOwnerSemantics.test.mjs
if errorlevel 1 exit /b 1
node --version
echo Note: full Vite/Android build requires Node 24.12+, npm ci and Android SDK.
exit /b 0
