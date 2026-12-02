# Phase 79 — run from Windows PowerShell in the project (or invoke by full path).
# Does NOT install over an existing app, clear phone data, or touch signing keys.
param(
    [ValidateSet('Verify','Debug')]
    [string]$Mode = 'Verify',
    [switch]$InstallDependencies
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot

function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    Write-Host "`n==> $Command $($Arguments -join ' ')" -ForegroundColor Cyan
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Step failed: $Command ($LASTEXITCODE)"
    }
}

Push-Location $projectRoot
try {
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
        throw 'Node.js 20+ / npm स्थापित करें, फिर यह स्क्रिप्ट चलाएँ।'
    }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'npm.cmd उपलब्ध नहीं है। Node.js installation जाँचें।'
    }
    if ($InstallDependencies -or -not (Test-Path (Join-Path $projectRoot 'node_modules'))) {
        Invoke-Checked -Command 'npm.cmd' -Arguments @('ci')
    }
    Invoke-Checked -Command 'npm.cmd' -Arguments @('run','lint')
    Invoke-Checked -Command 'npm.cmd' -Arguments @('run','build')
    Invoke-Checked -Command 'npm.cmd' -Arguments @('run','android:sync')
    # Phase 79 tests inspect the generated and copied Android assets, so test AFTER sync.
    Invoke-Checked -Command 'npm.cmd' -Arguments @('test')
    Invoke-Checked -Command 'node.exe' -Arguments @('scripts/verify-android-release.mjs')

    if ($Mode -eq 'Debug') {
        Write-Warning 'Debug APK की signing पहचान release APK से अलग हो सकती है। इसे पहले से इंस्टॉल production app पर न चढ़ाएँ।'
        $sdkPath = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
        if (-not (Test-Path $sdkPath)) { throw "Android SDK नहीं मिला: $sdkPath. Android Studio SDK Manager में Android API 36 स्थापित करें।" }
        Push-Location (Join-Path $projectRoot 'android')
        try {
            Invoke-Checked -Command '.\gradlew.bat' -Arguments @('--no-daemon',':app:assembleDebug')
        } finally { Pop-Location }
        $debugApk = Join-Path $projectRoot 'android\app\build\outputs\apk\debug\app-debug.apk'
        if (-not (Test-Path $debugApk)) { throw 'Gradle सफल हुआ लेकिन Debug APK फ़ाइल नहीं मिली।' }
        Write-Host "Debug APK: $debugApk" -ForegroundColor Green
    } else {
        Write-Host "सभी स्थिर जाँचें सफल। रिलीज़ APK/AAB हेतु Android Studio में पुराने हस्ताक्षर वाले keystore से Build > Generate Signed App Bundle / APK चुनें।" -ForegroundColor Green
    }
} finally {
    Pop-Location
}
