import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calculateOuterPlanetMeasurement, normalizeOuterLongitude,
  OUTER_PLANET_STATIONARY_SPEED_THRESHOLD_DEG_PER_DAY
} from '../engine/outerPlanetPrecision.ts';

const fixture = JSON.parse(readFileSync(new URL('../../validation/phase396SwissOuterPlanetReference.json', import.meta.url), 'utf8'));
const circularDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

test('396: all 30 independent Swiss tropical-to-sidereal conversions match apparent Lahiri reference', () => {
  assert.equal(fixture.caseCount, 30);
  assert.equal(fixture.appRuntimeVerified, false);
  for (const row of fixture.cases) {
    const actual = calculateOuterPlanetMeasurement(row.center, row.samples);
    assert.ok(circularDiff(actual.longitude, row.swiss.siderealLongitudeDeg) < 0.000002,
      `${row.utc}/${row.planet} longitude`);
    assert.ok(Math.abs(actual.latitude - row.swiss.siderealLatitudeDeg) < 0.000002,
      `${row.utc}/${row.planet} latitude`);
    assert.ok(Math.abs(actual.speed - row.swiss.siderealSpeedDegPerDay) < 0.00001,
      `${row.utc}/${row.planet} finite-difference speed`);
    assert.ok(actual.speedCrossCheckDifferenceDegPerDay < 0.00001);
  }
});

test('396: six Swiss-observed stationary dates are treated as uncertain, not definitely retrograde/direct', () => {
  const rows = fixture.cases.filter(row => row.source.includes('station'));
  assert.equal(rows.length, 18);
  for (let i = 0; i < rows.length; i += 3) {
    const [before, exact, after] = rows.slice(i, i + 3).map(row => calculateOuterPlanetMeasurement(row.center, row.samples));
    assert.notEqual(before.motionStatus, 'STATIONARY_UNCERTAIN');
    assert.equal(exact.motionStatus, 'STATIONARY_UNCERTAIN');
    assert.notEqual(after.motionStatus, 'STATIONARY_UNCERTAIN');
    assert.notEqual(before.motionStatus, after.motionStatus);
  }
});

test('396: arbitrary 0/360 crossings and supplied sampling intervals are handled without speed sign reversal', () => {
  const observation = (lon, aya = 24) => ({ tropicalLongitudeDeg: lon, tropicalLatitudeDeg: 1, apparentAyanamshaDeg: aya });
  const positive = calculateOuterPlanetMeasurement(observation(24.0001), {
    minusShort: observation(23.9996), plusShort: observation(24.0006),
    minusWide: observation(23.9951), plusWide: observation(24.0051),
    shortHalfIntervalDays: 0.005, wideHalfIntervalDays: 0.05
  });
  assert.ok(Math.abs(positive.longitude - 0.0001) < 1e-9);
  assert.equal(positive.motionStatus, 'DIRECT');
  const negative = calculateOuterPlanetMeasurement(observation(23.9999), {
    minusShort: observation(24.0004), plusShort: observation(23.9994),
    minusWide: observation(24.0049), plusWide: observation(23.9949),
    shortHalfIntervalDays: 0.005, wideHalfIntervalDays: 0.05
  });
  assert.ok(Math.abs(negative.longitude - 359.9999) < 1e-9);
  assert.equal(negative.motionStatus, 'RETROGRADE');
  assert.equal(normalizeOuterLongitude(-360), 0);
});

test('396: divergent numerical samples or near-zero speed do not assert a definite direction', () => {
  const observation = (x) => ({ tropicalLongitudeDeg: x, tropicalLatitudeDeg: 0, apparentAyanamshaDeg: 0 });
  const mismatch = calculateOuterPlanetMeasurement(observation(120), {
    minusShort: observation(119.9998), plusShort: observation(120.0002),
    minusWide: observation(120.001), plusWide: observation(119.999),
    shortHalfIntervalDays: 0.005, wideHalfIntervalDays: 0.05
  });
  assert.equal(mismatch.motionStatus, 'STATIONARY_UNCERTAIN');
  assert.equal(OUTER_PLANET_STATIONARY_SPEED_THRESHOLD_DEG_PER_DAY, 0.0001);
});

test('396: malformed observations fail closed instead of returning bogus coordinates', () => {
  const row = fixture.cases[0];
  for (const invalid of [NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateOuterPlanetMeasurement({ ...row.center, tropicalLongitudeDeg: invalid }, row.samples), RangeError);
    assert.throws(() => calculateOuterPlanetMeasurement({ ...row.center, apparentAyanamshaDeg: invalid }, row.samples), RangeError);
  }
  assert.throws(() => calculateOuterPlanetMeasurement({ ...row.center, tropicalLatitudeDeg: 91 }, row.samples), RangeError);
  assert.throws(() => calculateOuterPlanetMeasurement(row.center, { ...row.samples, shortHalfIntervalDays: 0 }), RangeError);
  assert.throws(() => calculateOuterPlanetMeasurement(row.center, { ...row.samples, wideHalfIntervalDays: Infinity }), RangeError);
});

test('396: actual D1 application wires new motion kernel and stationary boundary explanation', () => {
  const engine = readFileSync(new URL('../engine/lagnaExtrasEngine.ts', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
  assert.match(engine, /calculateOuterPlanetMeasurement\(/);
  assert.match(engine, /minusWide: observe\(-0\.05\)/);
  assert.match(engine, /plusWide: observe\(0\.05\)/);
  assert.match(view, /point\.outerMotionStatus === 'STATIONARY_UNCERTAIN'/);
  assert.match(view, /वक्री\/मार्गी सीमा/);
});
