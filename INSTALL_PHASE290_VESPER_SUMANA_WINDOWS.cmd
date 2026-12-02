@echo off
setlocal
cd /d "%~dp0"
if "%~1"=="" (
  echo Usage: INSTALL_PHASE290_VESPER_SUMANA_WINDOWS.cmd "C:\path\vesper-libre.zip" "C:\path\sumana.zip"
  exit /b 2
)
if "%~2"=="" (
  echo Provide the Sumana ZIP as second argument.
  exit /b 2
)
node scripts\install-phase290-user-fonts.mjs "%~1" "%~2"
if errorlevel 1 exit /b 1
echo Both optional fonts are installed. Existing Noto PDF assets are unchanged.
exit /b 0
