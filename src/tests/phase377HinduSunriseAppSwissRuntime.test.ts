/**
 * Phase377 PENDING FULL RUNTIME: requires Node >=24.12 and `npm ci`.
 * Actual Astronomy Engine solar-centre/no-refraction horizon crossing
 * against separately computed Swiss SE_BIT_HINDU_RISING references.
 * Do not count this gate as passed in source-only QA.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateDailyPanchang} from '../engine/astronomy.ts';
import {resolveVerifiedIshtakala} from '../engine/phase375SunriseIshtakala.mjs';

type Reference = {
  cityHindi:string; localDate:string; timezoneId:string; latitude:number; longitude:number;
  visibleSunriseUtcMs:number; hinduSunriseUtcMs:number; previousHinduSunriseUtcMs:number;
  birthUtcMs:number; beforeHinduSunrise:boolean; expectedElapsedMs:number;
};
const {cases} = JSON.parse(readFileSync(
  new URL('./fixtures/phase377SwissHinduSunriseReferences.json',import.meta.url),'utf8'
)) as {cases: Reference[]};
for(const reference of cases.filter((_,i)=>i%2===0)){
  test(`Phase377 actual app Sun-centre vs Swiss: ${reference.cityHindi} ${reference.localDate}`,()=>{
    const daily=calculateDailyPanchang(reference.localDate,reference.latitude,
      reference.longitude,undefined,reference.timezoneId);
    const events=daily.astronomicalTimestamps;
    assert.ok(events);
    assert.equal(events.hinduSunriseObserved,true);
    assert.equal(events.previousHinduSunriseObserved,true);
    assert.ok(typeof events.hinduSunriseMs==='number');
    assert.ok(typeof events.previousHinduSunriseMs==='number');
    // Engineering cross-ephemeris tolerance; not a claim of observed exact sunrise.
    const thresholdMs=90_000;
    assert.ok(Math.abs(events.hinduSunriseMs-reference.hinduSunriseUtcMs)<=thresholdMs,
      `Hindu sunrise discrepancy ${Math.abs(events.hinduSunriseMs-reference.hinduSunriseUtcMs)/1000}s`);
    assert.ok(Math.abs(events.previousHinduSunriseMs-reference.previousHinduSunriseUtcMs)<=thresholdMs);
    assert.ok(events.hinduSunriseMs>events.sunriseMs);
    assert.ok(Math.abs(events.sunriseMs-reference.visibleSunriseUtcMs)<=180_000);
  });
}
for(const reference of cases){
  test(`Phase377 actual app birth Ishtakala reference: ${reference.cityHindi} ${reference.localDate}`,()=>{
    const daily=calculateDailyPanchang(new Date(reference.birthUtcMs),reference.latitude,
      reference.longitude,undefined,reference.timezoneId);
    const events=daily.astronomicalTimestamps!;
    const ishta=resolveVerifiedIshtakala({birthUtcMs:reference.birthUtcMs,
      sunriseUtcMs:events.hinduSunriseMs,previousSunriseUtcMs:events.previousHinduSunriseMs,
      sunriseObserved:events.hinduSunriseObserved,
      previousSunriseObserved:events.previousHinduSunriseObserved});
    assert.equal(ishta.verified,true);
    assert.equal(ishta.beforeSunrise,reference.beforeHinduSunrise);
    assert.ok(Math.abs(ishta.elapsedMs-reference.expectedElapsedMs)<=90_000);
  });
}
