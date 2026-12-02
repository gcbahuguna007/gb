import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { calculateLagnaExtras, getUpagrahaSegmentIndex, solarUpagrahaLongitudes } from '../engine/lagnaExtrasEngine.ts';
import { DEFAULT_LAGNA_EXTRAS, loadLagnaExtras } from '../engine/lagnaExtrasPreferences.ts';

const circDiff = (a: number, b: number) => ((a - b + 540) % 360) - 180;

test('phase386: fixed solar formula and Upaketu+30 equals Sun, including near wrap', () => {
  for (const sun of [0, 1/60, 12, 123.45678, 180, 359.999999]) {
    const value = solarUpagrahaLongitudes(sun);
    assert.ok(Math.abs(circDiff(value.dhuma, (sun + 133 + 1/3) % 360)) < 1e-9);
    assert.ok(Math.abs(circDiff(value.upaketu + 30, sun)) < 1e-9);
    Object.values(value).forEach(v => assert.ok(v >= 0 && v < 360));
  }
});

test('phase386: day and night planetary division indexes (Sunday/Saturday)', () => {
  assert.equal(getUpagrahaSegmentIndex(0, true, 'saturn'), 6);
  assert.equal(getUpagrahaSegmentIndex(6, true, 'saturn'), 0);
  assert.equal(getUpagrahaSegmentIndex(0, false, 'saturn'), 2);
  assert.equal(getUpagrahaSegmentIndex(6, false, 'saturn'), 3);
  assert.throws(() => getUpagrahaSegmentIndex(7, true, 'saturn'), RangeError);
});

test('phase386: disabled preference leaves all natal calculations unmodified', () => {
  const input = { birthUtc: new Date('2026-01-01T12:00:00Z'), latitude: 28.6139, longitude: 77.209,
    ayanamsha: 'Lahiri' as const,
    ascendant: { signIndex: 0 } as any, natalPlanets: [] as any[],
    preferences: { ...DEFAULT_LAGNA_EXTRAS, enabled: false } };
  assert.deepEqual(calculateLagnaExtras(input), { points: [], warningsHindi: [] });
  assert.equal(loadLagnaExtras().enabled, false);
});
