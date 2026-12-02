@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title JGB Phase447 Android Debug APK Build

echo ============================================================
echo    JGB Phase447 - Android Debug APK Builder (Windows CMD)
echo ============================================================
echo.
if not exist "package.json" (
  echo ERROR: package.json missing. Unzip the COMPLETE release first.
  goto :failed
)
if not exist "android\gradlew.bat" (
  echo ERROR: android\gradlew.bat missing.
  goto :failed
)
where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js 24.12 or newer must be installed.
  goto :failed
)
node -v
rem Prefer an installed JDK 21, even when Android Studio ships with JDK 25.
for /d %%J in ("C:\Program Files\Eclipse Adoptium\jdk-21*") do (
  if exist "%%~fJ\bin\java.exe" set "JAVA_HOME=%%~fJ"
)
if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"
where java >nul 2>&1
if errorlevel 1 (
  echo ERROR: Java JDK 21 is required.
  goto :failed
)
java -version
if not defined ANDROID_HOME set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not exist "%ANDROID_HOME%\platforms\android-36" (
  echo ERROR: Android SDK API 36 missing at "%ANDROID_HOME%".
  echo Install Android API 36 in Android Studio SDK Manager.
  goto :failed
)
if not exist "%ANDROID_HOME%\build-tools" (
  echo ERROR: Android SDK Build-Tools missing. Install from SDK Manager.
  goto :failed
)
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
echo ANDROID_HOME=%ANDROID_HOME%
echo.
if not exist "node_modules\typescript\bin\tsc" (
  echo [1/7] Installing npm packages...
  call npm ci --include=dev
  if errorlevel 1 goto :failed
)
echo [2/7] Preparing verified offline fonts...
call npm run prepare:fonts
if errorlevel 1 goto :failed
echo [3/7] Checking TypeScript...
call npm run lint
if errorlevel 1 goto :failed
echo [4/7] Building web assets...
call npm run build
if errorlevel 1 goto :failed
echo [5/7] Syncing compiled content to Android...
call npm run android:sync
if errorlevel 1 goto :failed
echo [6/7] Testing packaged assets...
call npm run test:release-artifacts
if errorlevel 1 goto :failed
echo [7/7] Building Android APK...
pushd android
call gradlew.bat :app:assembleDebug --no-daemon --console=plain
if errorlevel 1 (
  popd
  goto :failed
)
popd
set "APK=android\app\build\outputs\apk\debug\app-debug.apk"
if not exist "%APK%" (
  echo ERROR: Gradle finished but expected APK does not exist.
  goto :failed
)
if not exist "APK_READY" mkdir "APK_READY"
copy /Y "%APK%" "APK_READY\JGB_Phase447_Debug.apk" >nul
if errorlevel 1 goto :failed
echo.
echo ============================================================
echo BUILD SUCCESSFUL - APK_READY\JGB_Phase447_Debug.apk
echo ============================================================
explorer "APK_READY"
pause
exit /b 0

:failed
echo.
echo ============================================================
echo BUILD STOPPED. Review the FIRST error shown above.
echo Never ignore TypeScript, fonts, SDK or Java build failures.
echo ============================================================
pause
exit /b 1
