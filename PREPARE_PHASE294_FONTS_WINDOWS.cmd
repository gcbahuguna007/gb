@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
echo === Phase294: Noto + Vesper Libre + Sumana font preparation ===
echo You need Node 24.12+ and npm. 3 Noto files may require internet.
if "%~1"=="" goto auto
if "%~2"=="" goto usage
call npm run prepare:fonts -- --vesper "%~1" --sumana "%~2"
if errorlevel 1 goto fail
goto verify
:auto
call npm run prepare:fonts
if errorlevel 1 goto fail
:verify
call npm run verify:fonts:all
if errorlevel 1 goto fail
echo.
echo All 9 font files are ready for offline Android/Web build.
echo Next: npm ci ^&^& npm run build ^&^& npm run android:sync
exit /b 0
:usage
echo Use: PREPARE_PHASE294_FONTS_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip"
echo Or run without arguments if ZIP files are near the project or network is available.
exit /b 2
:fail
echo Font verification failed. Do not publish a font-incomplete Android build.
exit /b 1
