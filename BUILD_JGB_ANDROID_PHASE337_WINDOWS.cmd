@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo JGB Phase337 - Build current Ganesha cover and watermark PDF project
call "%~dp0BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd"
exit /b %errorlevel%
