@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
echo JGB Phase395 - Android Debug APK build, signature and source alignment verification
where node >nul 2>&1
if errorlevel 1 goto :missing
where npm >nul 2>&1
if errorlevel 1 goto :missing
node scripts\phase395-android-apk-gate.mjs --run
if errorlevel 1 goto :failed
echo [PASS] APK_READY\Jyotishacharya_Ganesh_Bahuguna_Phase395_Debug.apk
echo [NOTE] This is a DEBUG APK for testing, not a signed release APK.
echo [NOTE] A device/UI/PDF smoke test must be performed separately.
exit /b 0
:missing
echo [BLOCKED] Node.js 24.12.0+ and npm are required.
exit /b 1
:failed
echo [BLOCKED/FAIL] Review validation\PHASE395_ANDROID_APK_EVIDENCE.json
exit /b 1
