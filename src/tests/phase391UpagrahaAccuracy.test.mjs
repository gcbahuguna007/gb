import test from 'node:test';
import assert from 'node:assert/strict';
import {
  solarUpagrahaLongitudes, getUpagrahaSegmentIndex,
  phaladeepikaMandiFraction, upagrahaPointTimeMs
} from '../engine/lagnaExtrasMath.ts';

function degDifference(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }

test('391: five solar upagrahas agree with BPHS/Phaladeepika chain at sign boundaries', () => {
  for (const sun of [0, 0.000001, 10, 26.666666667, 180, 359.999999]) {
    const v = solarUpagrahaLongitudes(sun);
    assert.ok(degDifference(v.dhuma, sun + 133 + 1/3) < 1e-9);
    assert.ok(degDifference(v.vyatipata, 360 - v.dhuma) < 1e-9);
    assert.ok(degDifference(v.parivesha, v.vyatipata + 180) < 1e-9);
    assert.ok(degDifference(v.indrachapa, 360 - v.parivesha) < 1e-9);
    assert.ok(degDifference(v.upaketu + 30, sun) < 1e-9);
    for (const x of Object.values(v)) assert.ok(x >= 0 && x < 360);
  }
  for (const v of [NaN, Infinity, -Infinity]) assert.throws(() => solarUpagrahaLongitudes(v));
});

test('391: every weekday and night allocates exactly seven unique lords + one unruled part', () => {
  const lords = ['sun','moon','mars','mercury','jupiter','venus','saturn'];
  for (let weekday = 0; weekday < 7; weekday++) for (const isDay of [true,false]) {
    const slots = lords.map(lord => getUpagrahaSegmentIndex(weekday, isDay, lord));
    assert.deepEqual([...slots].sort((a,b)=>a-b), [0,1,2,3,4,5,6]);
    assert.equal(getUpagrahaSegmentIndex(weekday, isDay, lords[(weekday + (isDay ? 0 : 4)) % 7]), 0);
  }
});

test('391: Phaladeepika Mandi day/night ghatis for all 7 weekdays', () => {
  const day = [26,22,18,14,10,6,2];
  const night = [10,6,2,26,22,18,14];
  const start = Date.UTC(2026,0,1);
  for (let w=0; w<7; w++) for (const isDay of [true,false]) {
    const ghati = (isDay ? day : night)[w];
    assert.ok(Math.abs(30*phaladeepikaMandiFraction(w,isDay)-ghati)<1e-10);
    const end = start + 12*3600000;
    const instant = upagrahaPointTimeMs(start,end,w,isDay,'saturn','phaladeepika');
    assert.ok(Math.abs((instant-start)/(end-start)-ghati/30)<1e-10);
    const saturnSlot = getUpagrahaSegmentIndex(w,isDay,'saturn');
    assert.ok(instant >= start + (saturnSlot/8)*(end-start));
    assert.ok(instant <= start + ((saturnSlot+1)/8)*(end-start));
  }
});

test('391: traditional Saturn start/middle/end are selectable and not conflated with Phaladeepika', () => {
  const start = 1000000000, end = start + 12 * 3600000;
  const method = m => upagrahaPointTimeMs(start,end,0,true,'saturn',m);
  assert.equal(method('start'), start + (6/8)*(end-start));
  assert.equal(method('middle'), start + (6.5/8)*(end-start));
  assert.equal(method('end'), start + (7/8)*(end-start));
  assert.notEqual(method('phaladeepika'), method('middle'));
});

test('391: 24-hour wrap / DST-length intervals use real milliseconds, not hardcoded 6 AM', () => {
  const start = 0;
  for (const hours of [8,11.5,12,13.5,16]) {
    const end = hours*3600000;
    assert.equal(upagrahaPointTimeMs(start,end,6,true,'saturn','start'),start);
    assert.equal(upagrahaPointTimeMs(start,end,6,true,'saturn','end'),start+end/8);
    assert.ok(Math.abs(upagrahaPointTimeMs(start,end,1,false,'saturn','phaladeepika')-end*6/30)<1e-5);
  }
  assert.throws(()=>upagrahaPointTimeMs(12,10,0,true,'saturn'));
  assert.throws(()=>upagrahaPointTimeMs(NaN,10,0,true,'saturn'));
  assert.throws(()=>phaladeepikaMandiFraction(7,true),RangeError);
});
