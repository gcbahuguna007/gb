@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo [ERROR] Node.js 24 required & exit /b 1)
where npm >nul 2>nul || (echo [ERROR] npm missing & exit /b 1)
echo [1/4] Regression: unchanged complete D1 results
node --experimental-strip-types --test src\tests\phase329NonRegressiveMerge.test.mjs || exit /b 1
echo [2/4] Install dependencies from locked version list
call npm ci || exit /b 1
echo [3/4] Full TypeScript validation
call npm run lint || exit /b 1
echo [4/4] Production website build
call npm run build || exit /b 1
echo [OK] Phase329 regression, typecheck and web build all passed.
echo [NOTE] Android APK needs configured Android SDK; not built by this script.
endlocal
