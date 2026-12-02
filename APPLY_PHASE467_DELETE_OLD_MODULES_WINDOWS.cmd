@echo off
setlocal
cd /d "%~dp0"
if not exist "package.json" (
  echo ERROR: Extract the changed-files ZIP into the root of the older project first.
  exit /b 1
)
if not exist "src\components\SmartBirthplaceSearch.tsx" (
  echo ERROR: The unified location picker must be present. Nothing deleted.
  exit /b 1
)
if exist "src\components\LocationSelectorModal.tsx" (
  del /f /q "src\components\LocationSelectorModal.tsx" || exit /b 1
  echo Removed old duplicate LocationSelectorModal.tsx
)
if exist "src\components\BirthFormProgress.tsx" (
  del /f /q "src\components\BirthFormProgress.tsx" || exit /b 1
  echo Removed old unused BirthFormProgress.tsx
)
node scripts\phase467-audit-duplicate-modules.mjs
if errorlevel 1 exit /b 1
node scripts\sync-app-version.mjs --check
if errorlevel 1 exit /b 1
echo Phase 467 obsolete-module cleanup complete. Full build requires the project toolchain.
endlocal
