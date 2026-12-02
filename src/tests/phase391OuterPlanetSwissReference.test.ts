/**
 * Requires npm dependencies: compare live Astronomy Engine output with an
 * independently generated Swiss Ephemeris/Moshier Lahiri fixture set.
 * This test is intentionally NOT marked passed unless run with dependencies.
 */
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { calculateLagnaExtras } from '../engine/lagnaExtrasEngine.ts';
import { DEFAULT_LAGNA_EXTRAS } from '../engine/lagnaExtrasPreferences.ts';

const fixtures = JSON.parse(readFileSync(new URL('../../validation/phase391SwissOuterPlanetReference.json', import.meta.url), 'utf8')) as {
  cases: Array<{
    utc: string;
    planets: Record<string, { siderealLongitudeDeg: number; siderealLatitudeDeg: number; siderealSpeedDegPerDay: number }>;
  }>;
};
const circularDiff = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

test('phase391: external Swiss Lahiri reference for three outer planets at four epochs', () => {
  for (const fixture of fixtures.cases) {
    const calculated = calculateLagnaExtras({
      birthUtc: new Date(fixture.utc), latitude: 28.6139, longitude: 77.209,
      ayanamsha: 'Lahiri', ascendant: { signIndex: 0 } as any,
      natalPlanets: [], timezoneId: 'Asia/Kolkata',
      preferences: { ...DEFAULT_LAGNA_EXTRAS, enabled: true, outerPlanets: true, upagrahas: false }
    });
    assert.equal(calculated.points.length, 3, `${fixture.utc}: three outer planet positions expected`);
    for (const [name, reference] of Object.entries(fixture.planets)) {
      const found = calculated.points.find(p => p.id === name);
      assert.ok(found, `${name} must exist`);
      // Sanity acceptance bound here is NOT a 1-arcsecond certification.
      // Engines use distinct ephemeris series; refine bound only after a
      // full runtime cross-validation of historical and near-station dates.
      assert.ok(circularDiff(found.longitude, reference.siderealLongitudeDeg) < 0.1,
        `${fixture.utc}/${name}: sidereal longitude drift exceeds 6 arcmin`);
      assert.ok(Math.abs(found.latitude - reference.siderealLatitudeDeg) < 0.1,
        `${fixture.utc}/${name}: sidereal latitude drift exceeds 6 arcmin`);
      assert.equal(found.speed < 0, reference.siderealSpeedDegPerDay < 0,
        `${fixture.utc}/${name}: retrograde flag differs from Swiss reference`);
    }
  }
});
