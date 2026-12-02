@echo off
setlocal EnableExtensions
cd /d "%~dp0"
call "%~dp0BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd"
exit /b %errorlevel%
