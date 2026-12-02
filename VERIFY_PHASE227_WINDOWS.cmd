@echo off
setlocal
cd /d "%~dp0"
echo Phase227: Running complete installation, build, regression and Android asset sync...
call BUILD_PHASE224_226_WINDOWS.cmd
if errorlevel 1 goto fail
echo Phase227: Checking Android SDK and build prerequisites...
call npm run android:apk:check
if errorlevel 1 goto sdknotready
echo.
echo Source and Android prerequisites verified. Before releasing, check real phone compass calibration,
echo magnetic and true north, 8/16/32 direction labels, 4 appearance themes,
echo portrait/landscape, backup and data-safe update using the ORIGINAL signing key.
exit /b 0
:sdknotready
echo Android SDK check incomplete. Do NOT distribute an APK before checking SDK and real device.
exit /b 2
:fail
echo Installation, type check, regression test, build or sync FAILED. Do NOT build/distribute APK.
exit /b 1
