@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
echo JGB Phase394 - Clean npm, official fonts, TypeScript, Web build
where node >nul 2>&1
if errorlevel 1 goto :missing
where npm >nul 2>&1
if errorlevel 1 goto :missing
node scripts\phase394-build-gate.mjs --run
if errorlevel 1 goto :failed
echo [PASS] See validation\PHASE394_BUILD_EVIDENCE.json
exit /b 0
:missing
echo [BLOCKED] Install Node.js 24.12.0+ including npm.
exit /b 1
:failed
echo [FAIL/BLOCKED] Inspect validation\PHASE394_BUILD_EVIDENCE.json and PHASE394_*.log
exit /b 1
