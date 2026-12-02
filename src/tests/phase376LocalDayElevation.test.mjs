import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveLocalCivilDayStartUtc,resolveObserverElevationMeters} from '../engine/phase376LocalDayAndElevation.mjs';

const start = (localDate,zone) => {
  const [y,m,d]=localDate.split('-').map(Number);
  return new Date(resolveLocalCivilDayStartUtc(y,m,d,zone)).toISOString();
};

test('Phase376: Asia/Kolkata and Nepal fractional UTC offsets have exact start times',()=>{
  assert.equal(start('2026-11-16','Asia/Kolkata'),'2026-11-15T18:30:00.000Z');
  assert.equal(start('2026-11-16','Asia/Kathmandu'),'2026-11-15T18:15:00.000Z');
});
test('Phase376: Sydney southern DST forward day retains pre-transition midnight',()=>{
  assert.equal(start('2026-10-04','Australia/Sydney'),'2026-10-03T14:00:00.000Z');
});
test('Phase376: Auckland DST forward day retains pre-transition midnight',()=>{
  assert.equal(start('2026-09-27','Pacific/Auckland'),'2026-09-26T12:00:00.000Z');
});
test('Phase376: New York and London spring DST days resolve local midnight',()=>{
  assert.equal(start('2026-03-08','America/New_York'),'2026-03-08T05:00:00.000Z');
  assert.equal(start('2026-03-29','Europe/London'),'2026-03-29T00:00:00.000Z');
});
test('Phase376: Cuban DST change at midnight resolves first existing local instant',()=>{
  assert.equal(start('2026-03-08','America/Havana'),'2026-03-08T05:00:00.000Z');
});
test('Phase376: skipped calendar date does not create an invented sunrise day',()=>{
  assert.throws(()=>start('2011-12-30','Pacific/Apia'),/अस्तित्व में नहीं/);
});
test('Phase376: invalid IANA timezone and invalid calendar dates fail closed',()=>{
  assert.throws(()=>start('2026-01-01','Mars/Olympus_Mons'),RangeError);
  assert.throws(()=>resolveLocalCivilDayStartUtc(2026,2,30,'Asia/Kolkata'),RangeError);
});
test('Phase376: leap day civil start is correct',()=>{
  assert.equal(start('2024-02-29','Asia/Kolkata'),'2024-02-28T18:30:00.000Z');
});
test('Phase376: elevation not supplied remains explicit sea-level assumption',()=>{
  assert.deepEqual(resolveObserverElevationMeters(undefined),{
    meters:0,source:'unspecified-sea-level-assumption'
  });
});
test('Phase376: explicitly supplied height, even 0m, retains its source',()=>{
  assert.deepEqual(resolveObserverElevationMeters(0),{meters:0,source:'explicit-user-value'});
  assert.deepEqual(resolveObserverElevationMeters(1500),{meters:1500,source:'explicit-user-value'});
});
test('Phase376: NaN and impossible heights rejected',()=>{
  for(const value of [NaN,Infinity,-501,9001,'1500',null]) {
    assert.throws(()=>resolveObserverElevationMeters(value),RangeError);
  }
});
test('Phase376: production and cache integrate local start and elevation, old heuristics removed',()=>{
  const astro=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
  const cache=readFileSync(new URL('../engine/calculationCache.ts',import.meta.url),'utf8');
  assert.match(astro,/resolveLocalCivilDayStartUtc\(year, month, day, timezoneId\)/);
  assert.match(astro,/new Astronomy\.Observer\(safeObserverLat, validLon, observerElevation\.meters\)/);
  assert.match(astro,/observerElevationSource: observerElevation\.source/);
  assert.match(cache,/\|elevation:\$\{elevationPart\}/);
  const dailySection=astro.slice(astro.indexOf('export function calculateDailyPanchang('));
  assert.doesNotMatch(dailySection,/utcGuess\.getTime\(\) \+ \(targetWallMs - guessWallMs\)/);
});

test('Phase376: independent Swiss elevation fixture regeneration remains source-evidenced, not app runtime',()=>{
  const data=JSON.parse(readFileSync(new URL('../../validation/phase376SwissElevationIndependentResults.json',import.meta.url),'utf8'));
  assert.equal(data.count,12);
  assert.ok(data.warning.includes('NOT application'));
  assert.ok(data.maxFixtureDiscrepancySeconds<1);
  assert.equal(data.cases.length,12);
  assert.ok(data.cases.every(c=>Math.abs(c.fixtureDifferenceSeconds)<1));
  assert.ok(data.cases.some(c=>Math.abs(c.delta1500Seconds)>20));
});
