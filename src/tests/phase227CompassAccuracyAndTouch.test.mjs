import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCompassAccuracyDeg, isCompassSampleFresh, clampCompassPan } from '../engine/vastuCompassSensorSafety.ts';

const view = readFileSync('src/components/DishaYantraView.tsx', 'utf8');

test('Phase227: do not invent sensor precision when unknown', () => {
  for (const invalid of [undefined, null, NaN, Infinity, -4, 999, '4']) {
    assert.equal(normalizeCompassAccuracyDeg(invalid), null);
  }
  assert.equal(normalizeCompassAccuracyDeg(4), 4);
  assert.equal(normalizeCompassAccuracyDeg(0), 0);
  assert.equal(normalizeCompassAccuracyDeg(180), 180);
  assert.match(view, /accuracyDeg: normalizeCompassAccuracyDeg\(detail\.accuracyDeg\)/);
  assert.match(view, /accuracyDeg: null,[\s\S]*fieldStrengthMicroTesla: fused\.fieldStrengthMicroTesla/);
  assert.doesNotMatch(view, /accuracyDeg:.*\? 22 : 3/);
  assert.doesNotMatch(view, /accuracyDeg:.*: 4,/);
});

test('Phase227: stale sensor cannot remain live', () => {
  assert.equal(isCompassSampleFresh(100, 6101, false), false);
  assert.equal(isCompassSampleFresh(100, 5000, true), false);
  assert.ok(view.includes('setSensorMagneticHeading(null)'));
  assert.ok(view.includes("data-sensor-stale={sensorIsStale ? 'true' : 'false'}"));
});

test('Phase227: first finger pinch never changes direction on touchdown', () => {
  assert.match(view, /e\.pointerType !== 'touch'\) updateManualHeadingFromPointer/);
  assert.match(view, /Math\.hypot\(e\.clientX - origin\.x, e\.clientY - origin\.y\) >= 8/);
  assert.match(view, /activePointersRef\.current\.size === 2/);
  assert.match(view, /activePointersRef\.current\.size === 1\) \{\s*\/\/ When one finger remains/);
  assert.deepEqual(clampCompassPan({x:500,y:-300},2,{width:300,height:200}),{x:150,y:-100});
});

test('Phase227: missing field strength is cleared rather than carried forward', () => {
  assert.match(view, /setFieldStrengthMicroTesla\(\s*typeof sample\.fieldStrengthMicroTesla/);
  assert.match(view, /Number\.isFinite\(sample\.fieldStrengthMicroTesla\)/);
});

test('Phase227: all four theme accents remain readable with white button text', async () => {
  const { APPEARANCE_PALETTES } = await import('../engine/appearancePreferences.ts');
  const luminance = hex => {
    const parts = [1,3,5].map(i => Number.parseInt(hex.slice(i,i+2),16)/255);
    const linear = parts.map(x => x <= 0.04045 ? x / 12.92 : ((x+0.055)/1.055)**2.4);
    return linear[0]*0.2126 + linear[1]*0.7152 + linear[2]*0.0722;
  };
  for (const [name, palette] of Object.entries(APPEARANCE_PALETTES)) {
    assert.ok(1.05/(luminance(palette.accent)+0.05) >= 4.5, `${name} accent contrast on white text`);
    assert.ok((luminance(palette.panel)+0.05)/(luminance(palette.ink)+0.05) >= 7, `${name} primary text contrast`);
  }
});
