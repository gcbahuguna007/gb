@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS=--max-old-space-size=6144"
set "LOGDIR=%~dp0JGB_RELEASE_LOGS"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
title JGB Phase343 - All Gates and Android DEBUG APK
echo =======================================================
echo JGB Phase343 - All Gates and Android DEBUG APK
echo =======================================================
echo Logs: %LOGDIR%
echo.
echo [1/13] 00_source_gate ...
set "CURRENT_LOG=%LOGDIR%\00_source_gate.txt"
node "scripts\phase340-source-gate.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 00_source_gate
echo.
echo [2/13] 01_environment ...
set "CURRENT_LOG=%LOGDIR%\01_environment.txt"
node "scripts\phase333-android-readiness.mjs" --environment > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 01_environment
echo.
echo [3/13] 02_npm_clean_install ...
set "CURRENT_LOG=%LOGDIR%\02_npm_clean_install.txt"
call npm ci --include=dev > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 02_npm_clean_install
echo.
echo [4/13] 03_typescript ...
set "CURRENT_LOG=%LOGDIR%\03_typescript.txt"
call npm run lint > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 03_typescript
echo.
echo [5/13] 05_fonts ...
set "CURRENT_LOG=%LOGDIR%\05_fonts.txt"
call npm run prepare:fonts > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 05_fonts
echo.
echo [6/13] 06_fonts_verify ...
set "CURRENT_LOG=%LOGDIR%\06_fonts_verify.txt"
call npm run verify:fonts:all > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 06_fonts_verify
echo.
echo [7/13] 07_web_build ...
set "CURRENT_LOG=%LOGDIR%\07_web_build.txt"
call npm run build > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 07_web_build
echo.
echo [8/13] 08_android_sync ...
set "CURRENT_LOG=%LOGDIR%\08_android_sync.txt"
call npm run android:sync > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 08_android_sync
echo.
echo [9/13] 08_release_asset_tests ...
set "CURRENT_LOG=%LOGDIR%\08_release_asset_tests.txt"
call npm run test:release-artifacts > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 08_release_asset_tests
echo.
echo [10/13] 04_node_tests ...
set "CURRENT_LOG=%LOGDIR%\04_node_tests.txt"
call npm test > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 04_node_tests
echo.
echo [11/13] 09_apk_assemble ...
set "CURRENT_LOG=%LOGDIR%\09_apk_assemble.txt"
node "scripts\android-apk-builder.mjs" --assemble-only > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 09_apk_assemble
echo.
echo [12/13] 10_pdf_tests ...
set "CURRENT_LOG=%LOGDIR%\10_pdf_tests.txt"
node --experimental-strip-types --test "src/tests/phase337KundliCoverWatermark.test.mjs" "src/tests/phase341PdfPolicy.test.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 10_pdf_tests
echo.
echo [13/13] 11_owner_tests ...
set "CURRENT_LOG=%LOGDIR%\11_owner_tests.txt"
node --experimental-strip-types --test "src/tests/phase327OwnerHousePlanetAffliction.test.mjs" "src/tests/phase328MultiGrahaIntensity.test.mjs" "src/tests/phase330AllSutraApplication.test.mjs" "src/tests/phase331GrahaPeedaEquivalence.test.mjs" "src/tests/phase332SourceSpecificGrahaPeeda.test.mjs" "src/tests/phase342OwnerLogicLock.test.mjs" > "%CURRENT_LOG%" 2>&1
if errorlevel 1 goto :failed
echo [PASS] 11_owner_tests
echo.
if not exist "APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk" (
  echo [FAILED] APK missing after build.
  pause
  exit /b 1
)
certutil -hashfile "APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk" SHA256
echo APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk
echo [PASS] Completed required checks.
echo.
pause
exit /b 0
:failed
echo.
echo [FAILED] Stage failed. Full log: %CURRENT_LOG%
echo --------- Last 35 lines ---------
powershell -NoProfile -Command "Get-Content -LiteralPath $env:CURRENT_LOG -Tail 35"
echo ---------------------------------
echo Upload this .txt log for a precise fix.
pause
exit /b 1
