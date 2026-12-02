@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo JGB Phase334 Firebase modular preflight fix
call "%~dp0BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd"
exit /b %errorlevel%
