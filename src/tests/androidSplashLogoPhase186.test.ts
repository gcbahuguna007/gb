/** Regression checks for Phase186 Android startup logo visibility. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relative: string) => fs.readFileSync(path.resolve(relative), 'utf8');

test('Phase186: Android system splash draws the existing brand icon', () => {
  const styles = read('android/app/src/main/res/values/styles.xml');
  const colors = read('android/app/src/main/res/values/colors.xml');
  const splashIcon = read('android/app/src/main/res/drawable/splash_logo.xml');
  const manifest = read('android/app/src/main/AndroidManifest.xml');

  assert.match(styles, /name="windowSplashScreenAnimatedIcon">@drawable\/splash_logo/);
  assert.match(styles, /name="windowSplashScreenBackground">@color\/splashBackground/);
  assert.match(styles, /name="postSplashScreenTheme">@style\/AppTheme\.NoActionBar/);
  assert.match(styles, /name="android:background">@drawable\/splash/);
  assert.match(colors, /name="splashBackground">#FAF6EC/);
  assert.match(splashIcon, /android:drawable="@mipmap\/ic_launcher_foreground"/);
  assert.match(splashIcon, /android:gravity="center"/);
  assert.match(manifest, /android:theme="@style\/AppTheme\.NoActionBarLaunch"/);
  assert.ok(fs.statSync(path.resolve('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png')).size > 0);
  assert.ok(fs.statSync(path.resolve('android/app/src/main/res/drawable/splash.png')).size > 0);
});

test('Phase415: image-only launch hides all other interactive screens', () => {
  const brand = read('src/components/OfficialBrandLogo.tsx');
  const splash = read('src/components/PersonalizedSplashScreen.tsx');
  const app = read('src/App.tsx');
  const startup = read('src/main.tsx');
  const index = read('index.html');
  const bridge = read('src/engine/capacitorBridge.ts');
  const capacitor = read('capacitor.config.ts');

  assert.match(splash, /data-testid="startup-logo-only"/);
  assert.match(splash, /variant="splash" onReady=\{\(\) => setLogoReady\(true\)\}/);
  assert.match(splash, /if \(!logoReady\) return/);
  assert.doesNotMatch(splash, /User|Sparkles|शुभारम्भ|स्वागताभिनन्दन|वक्रतुण्ड|animate-pulse/);
  assert.match(brand, /if \(variant === 'splash'\)/);
  assert.match(brand, /data-testid="brand-splash-logo-image"/);
  assert.match(brand, /opacity: 1/);
  assert.match(app, /if \(showSplash\) \{[\s\S]*?return <PersonalizedSplashScreen/);
  assert.match(app, /setShowSplash\(false\);[\s\S]*?configureAndroidSystemBars\('default'\)/);
  assert.match(index, /id="bootstrap-logo-only"/);
  assert.doesNotMatch(index, /ऐप खुल रहा है|फिर खोलें/);
  assert.doesNotMatch(startup, /root\.render\(<div role="status"/);
  assert.match(startup, /restoreCriticalStorageFromNativePreferences\(\{throwOnFailure:true\}\)/);
  assert.match(bridge, /export async function hideAndroidStartupStatusBar/);
  assert.match(capacitor, /backgroundColor: '#FAF6EC'/);
  assert.ok(fs.statSync(path.resolve('public/assets/aistudio/IMG_20261019_200609_b2560f1b.png')).size > 0);
});
