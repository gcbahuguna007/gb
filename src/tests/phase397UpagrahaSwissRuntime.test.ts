/**
 * REAL production app astronomical runtime against independent Swiss Ephemeris.
 * This test REQUIRES astronomy-engine, tsx and the locked project dependencies.
 * It is not included in the offline dependency-free `.test.mjs` totals.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateLagnaExtras } from '../engine/lagnaExtrasEngine.ts';
import { DEFAULT_LAGNA_EXTRAS } from '../engine/lagnaExtrasPreferences.ts';
import { resolveUpagrahaDayNight } from '../engine/upagrahaBoundaryMath.ts';

const fixture = JSON.parse(readFileSync(new URL('../../validation/phase397SwissUpagrahaReference.json', import.meta.url),'utf8')) as {
  cases: Array<{
    id: string; birthUtc: string; latitude: number; longitude: number; timezoneId: string;
    previousSunriseUtc: string; sunsetUtc: string; nextSunriseUtc: string;
    isDay: boolean; sunriseWeekday: number;
    points: Record<string, { siderealAscDeg: number; utc: string }>;
  }>;
};
const circularDiff = (a:number,b:number) => Math.abs(((a-b+540)%360)-180);

test('397: LIVE astronomy-engine Hindu sunrise, day/night and six upagraha lagnas versus 10 independent Swiss cases', () => {
  for (const row of fixture.cases) {
    const got = calculateLagnaExtras({
      birthUtc: new Date(row.birthUtc), latitude: row.latitude, longitude: row.longitude,
      ayanamsha: 'Lahiri', ascendant: { signIndex: 0 } as any,
      natalPlanets: [], timezoneId: row.timezoneId,
      preferences: { ...DEFAULT_LAGNA_EXTRAS, enabled:true, outerPlanets:false, upagrahas:true,
        sunriseMethod:'hinduCenter', mandiMethod:'phaladeepika' }
    });
    // Five solar + six time-based points; any missing time point is a real failure.
    assert.equal(got.points.length, 11, `${row.id}: ${got.warningsHindi.join(' | ')}`);
    for (const [name, reference] of Object.entries(row.points)) {
      const point = got.points.find(p => p.id === name);
      assert.ok(point, `${row.id}/${name}: missing astronomical point`);
      // Provisional cross-engine 12 arcmin gate, not an arcsecond certification.
      assert.ok(circularDiff(point.longitude, reference.siderealAscDeg) < 0.2,
        `${row.id}/${name}: actual app vs independent Swiss exceeds 12 arcmin: ${point.longitude} / ${reference.siderealAscDeg}`);
    }
  }
});
