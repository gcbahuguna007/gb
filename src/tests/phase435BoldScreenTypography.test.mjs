import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/index.css', 'utf8');
const modal = readFileSync('src/components/SmartBirthplaceSearch.tsx', 'utf8');
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const gradle = readFileSync('android/app/build.gradle', 'utf8');
const builder = readFileSync('BUILD_PHASE436_ANDROID_DEBUG_WINDOWS.cmd', 'utf8');
const section = css.slice(css.indexOf('/* Phase 435 — screen typography.'));

test('Phase435: all interactive labels and numerals use bold screen font; print and compass are isolated', () => {
  assert.ok(section.startsWith('/* Phase 435'));
  assert.match(section, /@media screen\s*\{/);
  assert.match(section, /font-weight:\s*700\s*!important/);
  assert.match(section, /font-weight:\s*800\s*!important/);
  assert.match(section, /font-weight:\s*750\s*!important/);
  assert.match(section, /svg text:not\(\.kundli-document-page \*\)/);
  assert.match(section, /:not\(\.compass-center-medallion \*\)/);
  assert.doesNotMatch(section, /@media print/);
  assert.doesNotMatch(section, /\.kundli-document-page\s*\{/);
});

test('Phase435: small Hindi labels have an accessible mobile floor and inputs retain 16px baseline', () => {
  assert.match(section, /\[class~="text-\[8px\]"\]/);
  assert.match(section, /\[class~="text-\[9px\]"\]/);
  assert.match(section, /\[class~="text-\[11px\]"\]/);
  assert.match(section, /\.text-xs/);
  assert.match(section, /clamp\(13px,/);
  assert.match(section, /clamp\(14px,/);
  assert.match(modal, /min-h-12/); // Active full-screen picker supplies its own touch-sized input.
  assert.match(section, /\[data-testid="bottom-navigation-bar"\]/);
});

test('Phase467: unified birthplace picker is full-screen, readable and retains validated selection', () => {
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /data-testid=\{`\$\{testIdPrefix\}-fullscreen-page`\}/);
  assert.match(modal, /bg-\[#F4FBF9\]/);
  assert.match(modal, /onSelectCity\(finalCity\)/);
  assert.match(modal, /onClick=\{handleDetectGps\}/);
  assert.match(modal, /validateCoordinates\(latNum, lonNum\)/);
  assert.doesNotMatch(section, /jgb-birthplace-dialog-panel/);
});

test('Phase435: source and Android versions remain synchronized', () => {
  assert.match(packageJson.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, packageJson.version);
  assert.equal(lock.packages[''].version, packageJson.version);
  assert.match(gradle, /versionCode\s+\d+/);
  assert.ok(gradle.includes(`versionName "${packageJson.version}"`));
  assert.match(builder, /Phase436/);
  assert.match(builder, /:app:assembleDebug/);
});
