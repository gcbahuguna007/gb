/**
 * Runs the REAL production application astronomical path, requiring locked npm
 * dependencies. Not included in .mjs no-dependency results.
 * Run: node --import tsx --test src/tests/phase396OuterPlanetSwissRuntime.test.ts
 */
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { calculateLagnaExtras } from '../engine/lagnaExtrasEngine.ts';
import { DEFAULT_LAGNA_EXTRAS } from '../engine/lagnaExtrasPreferences.ts';

const cases = JSON.parse(readFileSync(new URL('../../validation/phase396SwissOuterPlanetReference.json', import.meta.url), 'utf8')) as {
  cases: Array<{
    utc: string; planet: string; source: string;
    swiss: { siderealLongitudeDeg: number; siderealLatitudeDeg: number; siderealSpeedDegPerDay: number };
  }>;
};
const circularDifference = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

test('396: REAL app Astronomy Engine outer planets versus Swiss Moshier across 30 observations', () => {
  for (const c of cases.cases) {
    const extras = calculateLagnaExtras({
      birthUtc: new Date(c.utc), latitude: 28.6139, longitude: 77.209,
      ayanamsha: 'Lahiri', ascendant: { signIndex: 0 } as any,
      natalPlanets: [], timezoneId: 'Asia/Kolkata',
      preferences: { ...DEFAULT_LAGNA_EXTRAS, enabled: true, outerPlanets: true, upagrahas: false }
    });
    assert.equal(extras.points.length, 3, `${c.utc}: failed outer planet astronomical calculation`);
    const point = extras.points.find(p => p.id === c.planet);
    assert.ok(point, `${c.utc}: ${c.planet} missing`);
    // Differences between distinct ephemeris series are not zero. This is a
    // provisional 6-arcminute gate, not sub-arcsecond certification.
    assert.ok(circularDifference(point.longitude, c.swiss.siderealLongitudeDeg) < 0.1,
      `${c.utc}/${c.planet}: more than 6 arcminutes longitude drift`);
    assert.ok(Math.abs((point.latitude ?? NaN) - c.swiss.siderealLatitudeDeg) < 0.1,
      `${c.utc}/${c.planet}: more than 6 arcminutes latitude drift`);
    if (Math.abs(c.swiss.siderealSpeedDegPerDay) < 0.0001) {
      assert.equal(point.outerMotionStatus, 'STATIONARY_UNCERTAIN', `${c.utc}/${c.planet}: near station`);
    } else if (Math.abs(c.swiss.siderealSpeedDegPerDay) >= 0.002) {
      assert.equal(point.isRetrograde, c.swiss.siderealSpeedDegPerDay < 0, `${c.utc}/${c.planet}: direction`);
    }
  }
});
