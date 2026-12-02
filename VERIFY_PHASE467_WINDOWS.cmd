@echo off
setlocal
cd /d "%~dp0"
node scripts\sync-app-version.mjs --check
if errorlevel 1 exit /b 1
node scripts\phase467-audit-duplicate-modules.mjs
if errorlevel 1 exit /b 1
node --experimental-strip-types --test src\tests\phase467DuplicateModuleRemoval.test.mjs src\tests\phase416PunjabBirthplaces.test.mjs src\tests\phase419AdvancedSimpleBirthForms.test.mjs src\tests\phase424CompactDescriptions.test.mjs src\tests\phase435BoldScreenTypography.test.mjs src\tests\phase436UnifiedBirthplaceSearch.test.mjs
if errorlevel 1 exit /b 1
echo Phase467 targeted source tests PASS.
echo Production build and Android QA still require Node 24.12+, dependencies, fonts, SDK and device.
endlocal
