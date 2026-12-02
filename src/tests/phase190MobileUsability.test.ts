import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getNavigationSamples, recordNavigationAfterPaint } from '../engine/navigationMetrics.ts';

const source = (path: string) => readFileSync(path, 'utf8');

test('Phase190: settings overlay respects Android safe areas and minimum touch targets', () => {
  const home = source('src/components/HomePageHub.tsx');
  assert.match(home, /paddingTop: 'env\(safe-area-inset-top, 0px\)'/);
  assert.match(home, /paddingBottom: 'env\(safe-area-inset-bottom, 0px\)'/);
  assert.match(home, /data-testid="setting-fullscreen-back-btn"[\s\S]*?className="w-11 h-11/);
  assert.match(home, /data-testid="settings-default-location-btn"[\s\S]*?className="w-full min-h-12/);
  assert.match(home, /data-testid="setting-tools-search-input"[\s\S]*?className="w-full min-h-12/);
  assert.match(home, /aria-label="खोज साफ़ करें"[\s\S]*?w-11 h-12/);
  assert.match(home, /data-testid="settings-appearance-toggle"[\s\S]*?min-h-12/);
  assert.match(home, /data-testid="settings-advanced-toggle"[\s\S]*?min-h-12/);
});

test('Phase190: primary Devanagari feature labels can wrap instead of clipping', () => {
  const home = source('src/components/HomePageHub.tsx');
  assert.match(home, /tracking-tight group-hover:text-\[#0F766E\] transition-colors leading-snug whitespace-normal break-words max-w-full/);
  const bottomNav = source('src/components/BottomNavigationBar.tsx');
  assert.match(bottomNav, /grid-cols-5/);
  assert.match(bottomNav, /min-h-\[76px\]/);
  assert.match(bottomNav, /pb-\[env\(safe-area-inset-bottom\)\]/);
  const mainCss = source('src/index.css');
  // Bottom padding now follows the measured five-button navigation height,
  // rather than the obsolete fixed 102px assumption.
  assert.match(mainCss, /#main-content \{ padding-bottom: calc\(var\(--jgb-bottom-nav-height, 86px\) \+ 16px\); \}/);
});

test('Phase190: navigation time is recorded after two frames, not during click', () => {
  const callbacks: Array<() => void> = [];
  let current = 100;
  const scheduler = { requestAnimationFrame: (callback: () => void) => { callbacks.push(callback); return callbacks.length; } };
  const before = getNavigationSamples().length;
  recordNavigationAfterPaint('phase190-mobile', 100, scheduler, () => current);
  assert.equal(getNavigationSamples().length, before);
  current = 118;
  callbacks.shift()?.();
  assert.equal(getNavigationSamples().length, before, 'First frame is not the completed measurement');
  current = 138;
  callbacks.shift()?.();
  const results = getNavigationSamples();
  assert.equal(results.length, before + 1);
  assert.equal(results.at(-1)?.screen, 'phase190-mobile');
  assert.equal(results.at(-1)?.durationMs, 38);
});

test('Phase190: history navigation closes modal without leaving the visible route stale', () => {
  const app = source('src/App.tsx');
  const handler = app.slice(app.indexOf('const handlePopState = () => {'), app.indexOf("window.addEventListener('popstate', handlePopState)"));
  assert.match(handler, /setIsAuditModalOpen\(false\)/);
  assert.match(handler, /setIsAuthModalOpen\(false\)/);
  // Phase410 removed prediction routes: Back/Forward now uses the restricted-screen guard.
  assert.match(handler, /setCurrentScreen\(resolveRestrictedScreen\(hash, SCREEN_TITLES_HINDI\)\)/);
  assert.doesNotMatch(handler, /setIs(?:Audit|Auth)ModalOpen\(false\);\s*return;/);
});

test('Phase190: new Android build carries a higher version while retaining app identity', () => {
  const gradle = source('android/app/build.gradle');
  const versionCode = Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]);
  assert.ok(versionCode >= 11);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
