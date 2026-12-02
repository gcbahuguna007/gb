/**
 * Phase375 pending FULL-RUNTIME regression: compare the application's real
 * Astronomy Engine sunrise events against independent Swiss/Moshier fixtures.
 * Requires installed astronomy-engine/tsx dependencies (npm ci, Node >=24.12).
 * These assertions must not be reported as passing in source-only QA.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateDailyPanchang} from '../engine/astronomy.ts';
import {resolveVerifiedIshtakala} from '../engine/phase375SunriseIshtakala.mjs';

interface SolarReference {
  cityHindi: string;
  localDate: string;
  timezoneId: string;
  latitude: number;
  longitude: number;
  sunriseUtcMs: number;
  previousSunriseUtcMs: number;
  birthUtcMs: number;
}
const fixture = JSON.parse(readFileSync(
  new URL('./fixtures/phase375SwissSunriseReferences.json', import.meta.url), 'utf8'
)) as {cases: SolarReference[]};
const representativeDays = fixture.cases.filter((_,index) => index % 2 === 0);

for(const reference of representativeDays) {
  test(`Phase375 actual app vs Swiss sunrise: ${reference.cityHindi} ${reference.localDate}`,()=>{
    const result = calculateDailyPanchang(
      reference.localDate, reference.latitude, reference.longitude, undefined,
      reference.timezoneId
    );
    const events = result.astronomicalTimestamps;
    assert.ok(events, 'App astronomy event timestamps must be available');
    assert.equal(events.sunriseObserved, true, 'App must not use a fabricated sunrise');
    assert.equal(events.previousSunriseObserved, true, 'Previous sunrise must be observed');
    // Engineering tolerance only: physical elevation and atmosphere vary.
    // No claim of exact-to-the-second cross-engine equivalence is made.
    const toleranceMs = 180_000;
    assert.ok(Math.abs(events.sunriseMs - reference.sunriseUtcMs) <= toleranceMs,
      `Sunrise difference exceeded 180 s: app=${events.sunriseMs}; Swiss=${reference.sunriseUtcMs}`);
    assert.ok(Math.abs(events.prevSunriseMs - reference.previousSunriseUtcMs) <= toleranceMs,
      `Previous sunrise difference exceeded 180 s: app=${events.prevSunriseMs}; Swiss=${reference.previousSunriseUtcMs}`);
    const report = resolveVerifiedIshtakala({
      birthUtcMs: reference.birthUtcMs,
      sunriseUtcMs: events.sunriseMs,
      previousSunriseUtcMs: events.prevSunriseMs,
      sunriseObserved: events.sunriseObserved,
      previousSunriseObserved: events.previousSunriseObserved
    });
    assert.equal(report.verified, true, 'App reference must yield verified sunrise-based Ishtakala');
  });
}
