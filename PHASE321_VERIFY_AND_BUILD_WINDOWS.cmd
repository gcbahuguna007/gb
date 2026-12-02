@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
echo [Phase321] Owner source authority, calculation and full release verification
where node >nul 2>nul
if errorlevel 1 (echo ERROR: Node.js is not installed. & exit /b 1)
node -e "const a=process.versions.node.split('.').map(Number);if(a[0]<24||(a[0]===24&&a[1]<12)){console.error('Node.js 24.12+ required. Found: '+process.versions.node);process.exit(1)}"
if errorlevel 1 exit /b 1
call npm ci --no-audit --no-fund
if errorlevel 1 (echo ERROR: npm dependencies could not be installed; do not declare a build. & exit /b 1)
call node --test src/tests/phase315KPSourceCatalog.test.mjs src/tests/phase316CalculationUnderstanding.test.mjs src/tests/phase317IntegrationSource.test.mjs src/tests/phase317SourcePhalit.test.mjs src/tests/phase318DecisionTrace.test.mjs src/tests/phase319IndependentSwissFacts.test.mjs src/tests/phase320HistoricalSourceAudit.test.mjs src/tests/phase321OwnerAuthority.test.mjs src/tests/phase321FullKPComparator.test.mjs
if errorlevel 1 (echo ERROR: KP tests failed. & exit /b 1)
echo [Phase321] Exporting ACTUAL app KP New production positions...
call node --import tsx scripts/phase321-export-app-kpnew.mts
if errorlevel 1 (echo ERROR: Could not export live app KP values. & exit /b 1)
call node validation/phase321/compareAppKPNew.mjs
if errorlevel 1 (echo ERROR: App vs Swiss numeric comparison is not a PASS. & exit /b 1)
call npm run lint
if errorlevel 1 (echo ERROR: TypeScript typecheck failed. & exit /b 1)
call npm run build
if errorlevel 1 (echo ERROR: Vite web build failed. & exit /b 1)
echo [Phase321] Web build successful. Android APK requires Android SDK installation.
if not defined ANDROID_HOME (echo Android SDK unavailable. No APK claimed. & exit /b 0)
call npm run android:apk:debug
if errorlevel 1 (echo ERROR: Android debug APK build failed. & exit /b 1)
echo [Phase321] Android debug APK build command finished. Verify file and install on a test device before release.
endlocal
