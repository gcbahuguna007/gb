@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to verify the source bundle.
  exit /b 1
)
node scripts\build-phase251-owner-clarifications.mjs
if errorlevel 1 exit /b 1
node --test src\tests\phase251OwnerElevenResponses.test.mjs
if errorlevel 1 exit /b 1
echo Phase 251 targeted source and interpretation tests passed.
exit /b 0
