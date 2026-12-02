@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo JGB Phase334 Android prerequisites
call "%~dp0CHECK_JGB_ANDROID_PHASE333_WINDOWS.cmd"
exit /b %errorlevel%
