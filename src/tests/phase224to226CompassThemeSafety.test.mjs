import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = path => readFileSync(path, 'utf8');
// Engine modules are pure TS. Project's normal npm test uses tsx to resolve them;
// this file also runs directly in Node 22 with --experimental-strip-types.
const { isCompassSampleFresh, clampCompassPan, COMPASS_SENSOR_STALE_MS } = await import('../engine/vastuCompassSensorSafety.ts');
const { APPEARANCE_PALETTES, getAppearancePaletteTokens } = await import('../engine/appearancePreferences.ts');

test('Phase224: sensor live status expires after 6 s and pauses invalidate it', () => {
  assert.equal(COMPASS_SENSOR_STALE_MS, 6000);
  assert.equal(isCompassSampleFresh(1000, 7000, false), true);
  assert.equal(isCompassSampleFresh(1000, 7001, false), false);
  assert.equal(isCompassSampleFresh(1000, 1200, true), false);
  assert.equal(isCompassSampleFresh(null, 1200, false), false);
  assert.equal(isCompassSampleFresh(1400, 1200, false), false);
  assert.equal(isCompassSampleFresh(Infinity, 1200, false), false);
});

test('Phase224: zoom pan is limited and reset when not zoomed', () => {
  assert.deepEqual(clampCompassPan({ x: 300, y: -300 }, 2, { width: 300, height: 200 }), { x: 150, y: -100 });
  assert.deepEqual(clampCompassPan({ x: 50, y: 90 }, 1, { width: 300, height: 200 }), { x: 0, y: 0 });
  assert.deepEqual(clampCompassPan({ x: Infinity, y: NaN }, 2, { width: 300, height: 200 }), { x: 0, y: 0 });
});

test('Phase224: compass has 8/16/32 divisions and stale warning + responsive location', () => {
  const view = source('src/components/DishaYantraView.tsx');
  for (const marker of ['VASTU_DIRECTIONS_8', 'VASTU_ZONES_16', 'VASTU_PADAS_32', 'subscribeToDefaultLocation(setActiveCity)', 'data-sensor-stale', 'vastu-sensor-quality-status', 'sensorAccuracyInfo.calibrationTipHindi', 'onPointerCancel={handlePointerUp}', 'pinchStartDistRef.current']) assert.ok(view.includes(marker), marker);
  assert.match(view, /disabled=\{!hasFreshSensor\}/);
});

test('Phase225: four palette tokens have distinct accents, readable text and high contrast', () => {
  const paletteNames = ['classic', 'royal', 'indigo', 'rose'];
  assert.equal(new Set(paletteNames.map(n => getAppearancePaletteTokens(n).accent)).size, 4);
  for (const name of paletteNames) {
    const colors = getAppearancePaletteTokens(name);
    for (const prop of ['accent', 'surface', 'panel', 'ink', 'muted', 'border', 'active']) assert.match(colors[prop], /^#[0-9A-Fa-f]{6}$/);
    assert.equal(getAppearancePaletteTokens(name, 'high').muted, colors.ink);
    assert.equal(getAppearancePaletteTokens(name, 'high').border, colors.accent);
  }
  assert.equal(Object.keys(APPEARANCE_PALETTES).length, 4);
});

test('Phase225: actual shell, home cards and navigation consume palette CSS variables', () => {
  const css = source('src/index.css');
  const prefs = source('src/engine/appearancePreferences.ts');
  const studio = source('src/components/AppCustomizationStudio.tsx');
  for (const marker of ['--appearance-panel', '--appearance-ink', '--appearance-border', '--appearance-active', '[data-testid="home-primary-grid"]', '[data-testid="bottom-navigation-bar"]', '@media screen']) assert.ok(css.includes(marker), marker);
  assert.match(prefs, /root\.dataset\.appearancePalette = value\.palette/);
  assert.match(studio, /appearance-live-palette-preview/);
  assert.match(css, /@media print/);
});

test('Phase226: package identifier remains identical and version increased', () => {
  const gradle = source('android/app/build.gradle');
  // The app has newer phases; assert the minimum safe upgrade, not an old
  // exact release version that would fail every subsequent legitimate bump.
  const versionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
  const versionName = gradle.match(/versionName\s+"(\d+)\.(\d+)\.(\d+)"/)?.slice(1).map(Number);
  assert.ok(Number.isInteger(versionCode) && versionCode >= 39);
  assert.ok(versionName && (versionName[0] > 1 || (versionName[0] === 1 && versionName[1] >= 38)));
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
