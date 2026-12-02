@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo JGB Phase337 - Android SDK / Java 21 / TypeScript verification
call "%~dp0CHECK_JGB_PHASE336_WINDOWS.cmd"
exit /b %errorlevel%
