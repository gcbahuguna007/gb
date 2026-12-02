/**
 * Phase376 FULL RUNTIME GATE: requires Node >=24.12, `npm ci`, astronomy-engine,
 * and tsx. NEVER count this as passed from source-only regression results.
 * Checks actual app astronomy event results, IANA DST day boundaries, and
 * explicit observer elevation. The independent Swiss reference was created
 * without importing the app's astronomy source.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateDailyPanchang} from '../engine/astronomy.ts';

const references = JSON.parse(readFileSync(
  new URL('../../validation/phase376SwissElevationIndependentResults.json', import.meta.url), 'utf8'
)) as { cases: Array<{
  cityHindi:string;date:string;latitude:number;longitude:number;timezoneId:string;
  swissRecalculatedSeaLevelUtcMs:number;swiss1500mUtcMs:number;
}> };

for(const reference of references.cases){
  test(`Phase376 actual Astronomy Engine vs independent Swiss: ${reference.cityHindi} ${reference.date}`,()=>{
    const baseline=calculateDailyPanchang(reference.date,reference.latitude,
      reference.longitude,undefined,reference.timezoneId);
    assert.equal(baseline.astronomicalTimestamps?.sunriseObserved,true);
    const sunriseMs=baseline.astronomicalTimestamps?.sunriseMs;
    assert.ok(typeof sunriseMs==='number');
    const deltaSeconds=Math.abs(sunriseMs-reference.swissRecalculatedSeaLevelUtcMs)/1000;
    // Cross-engine engineering threshold. This is NOT proof of seconds-level
    // precision; atmospheric models, local terrain, pressure can differ.
    assert.ok(deltaSeconds<=180,`sunrise difference ${deltaSeconds.toFixed(3)} s > 180 s`);
    assert.equal(baseline.calculationSettings?.observerElevationMeters,0);
    assert.equal(baseline.calculationSettings?.observerElevationSource,'unspecified-sea-level-assumption');

    const raised=calculateDailyPanchang(reference.date,reference.latitude,
      reference.longitude,undefined,reference.timezoneId,1500);
    assert.equal(raised.astronomicalTimestamps?.sunriseObserved,true);
    assert.equal(raised.calculationSettings?.observerElevationMeters,1500);
    assert.equal(raised.calculationSettings?.observerElevationSource,'explicit-user-value');
    assert.ok(typeof raised.astronomicalTimestamps?.sunriseMs==='number');
    const raisedDelta=Math.abs(raised.astronomicalTimestamps.sunriseMs-reference.swiss1500mUtcMs)/1000;
    assert.ok(raisedDelta<=180,`1500m height sunrise difference ${raisedDelta.toFixed(3)} s > 180 s`);
  });
}
for(const sample of [
  {date:'2026-10-04',tz:'Australia/Sydney',lat:-33.8688,lon:151.2093,expected:'2026-10-03T14:00:00.000Z'},
  {date:'2026-09-27',tz:'Pacific/Auckland',lat:-36.8485,lon:174.7633,expected:'2026-09-26T12:00:00.000Z'},
]){
  test(`Phase376 actual panchang correct local-midnight UTC: ${sample.tz} ${sample.date}`,()=>{
    const daily=calculateDailyPanchang(sample.date,sample.lat,sample.lon,undefined,sample.tz);
    assert.equal(new Date(daily.astronomicalTimestamps!.localMidnightUtcMs).toISOString(),sample.expected);
    assert.equal(daily.astronomicalTimestamps?.sunriseObserved,true);
  });
}
