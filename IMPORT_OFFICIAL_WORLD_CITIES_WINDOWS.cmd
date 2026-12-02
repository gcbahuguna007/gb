@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo WORLD CITY IMPORT - optional, requires official GeoNames cities15000.zip in this folder.
if not exist "cities15000.zip" (
  echo Download cities15000.zip from https://download.geonames.org/export/dump/cities15000.zip
  echo Place the ZIP next to this CMD and run again.
  exit /b 2
)
if not exist "world_geonames" mkdir "world_geonames"
powershell -NoProfile -Command "Expand-Archive -LiteralPath 'cities15000.zip' -DestinationPath 'world_geonames' -Force"
if errorlevel 1 exit /b 3
if not exist "world_geonames\cities15000.txt" (
  echo cities15000.txt missing after ZIP extraction.
  exit /b 4
)
node scripts\import-world-geonames-major.mjs "world_geonames\cities15000.txt"
if errorlevel 1 exit /b 5
node scripts\build-birthplace-hierarchy.mjs
if errorlevel 1 exit /b 6
echo Data imported. Before APK creation run: npm ci ^&^& npm run build ^&^& npm run android:sync
pause
