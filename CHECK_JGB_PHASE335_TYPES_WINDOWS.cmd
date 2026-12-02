@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
echo JGB Phase335 - Complete TypeScript diagnostic log
echo Output: JGB_PHASE335_TypeScript_Errors.txt
call npm run lint > "JGB_PHASE335_TypeScript_Errors.txt" 2>&1
set "JGB_TSC_EXIT=%errorlevel%"
type "JGB_PHASE335_TypeScript_Errors.txt"
echo.
if "%JGB_TSC_EXIT%"=="0" (
 echo [PASS] TypeScript check passed. You can run the existing JGB Android build script.
) else (
 echo [FAILED] TypeScript check not passed. Share JGB_PHASE335_TypeScript_Errors.txt for exact remaining errors.
)
pause
exit /b %JGB_TSC_EXIT%
