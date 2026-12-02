import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveUpagrahaDayNight, resolveSunriseWeekday } from '../engine/upagrahaBoundaryMath.ts';
import { upagrahaPointTimeMs, getUpagrahaSegmentIndex, phaladeepikaMandiFraction } from '../engine/lagnaExtrasMath.ts';

const fixtures = JSON.parse(readFileSync(new URL('../../validation/phase397SwissUpagrahaReference.json', import.meta.url), 'utf8'));
const ms = iso => new Date(iso).getTime();
const groups = {kala:'sun',mrityu:'mars',yamaghantaka:'jupiter',ardhaprahara:'mercury',gulika:'saturn'};

test('397: Swiss independently calculated 10 sunrise/sunset intervals and Hindu weekdays', () => {
  assert.equal(fixtures.caseCount, 10);
  assert.equal(fixtures.appRuntimeVerified, false);
  for (const row of fixtures.cases) {
    const interval = resolveUpagrahaDayNight(ms(row.birthUtc), ms(row.previousSunriseUtc), ms(row.sunsetUtc), ms(row.nextSunriseUtc));
    assert.equal(interval.isDay,row.isDay,row.id);
    const weekday = resolveSunriseWeekday(ms(row.previousSunriseUtc), row.timezoneId);
    assert.equal(weekday?.basis,'iana');
    assert.equal(weekday.weekday,row.sunriseWeekday,row.id);
    assert.ok(interval.startMs <= ms(row.birthUtc) && ms(row.birthUtc) < interval.endMs);
  }
});

test('397: independent Swiss upagraha timestamps match all six point fractions for ten cases', () => {
  for (const row of fixtures.cases) {
    const interval = resolveUpagrahaDayNight(ms(row.birthUtc),ms(row.previousSunriseUtc),ms(row.sunsetUtc),ms(row.nextSunriseUtc));
    for (const [id,lord] of Object.entries(groups)) {
      assert.equal(getUpagrahaSegmentIndex(row.sunriseWeekday,row.isDay,lord),row.points[id].segmentIndex,`${row.id}/${id}`);
      const result = upagrahaPointTimeMs(interval.startMs, interval.endMs, row.sunriseWeekday,row.isDay,lord);
      assert.ok(Math.abs(result - ms(row.points[id].utc)) < 4, `${row.id}/${id}: ${result} vs ${row.points[id].utc}`);
    }
    const mandi = upagrahaPointTimeMs(interval.startMs, interval.endMs,row.sunriseWeekday,row.isDay,'saturn','phaladeepika');
    assert.ok(Math.abs(mandi-ms(row.points.mandi.utc)) < 4, `${row.id}/mandi`);
    assert.ok(Math.abs(phaladeepikaMandiFraction(row.sunriseWeekday,row.isDay)-row.points.mandi.fraction) < 1e-12);
  }
});

test('397: exact sunrise and exact sunset have half-open day/night semantics', () => {
  const sunrise=Date.UTC(2026,10,17,1,19,12), sunset=sunrise+12*3600000, nextSunrise=sunrise+24*3600000;
  const atSunrise=resolveUpagrahaDayNight(sunrise,sunrise,sunset,nextSunrise);
  assert.equal(atSunrise.isDay,true);
  assert.equal(atSunrise.startMs,sunrise);
  assert.equal(resolveUpagrahaDayNight(sunset-1,sunrise,sunset,nextSunrise).isDay,true);
  assert.equal(resolveUpagrahaDayNight(sunset,sunrise,sunset,nextSunrise).isDay,false);
  assert.equal(resolveUpagrahaDayNight(nextSunrise-1,sunrise,sunset,nextSunrise).isDay,false);
  assert.throws(()=>resolveUpagrahaDayNight(nextSunrise,sunrise,sunset,nextSunrise),RangeError);
  assert.throws(()=>resolveUpagrahaDayNight(sunrise-1,sunrise,sunset,nextSunrise),RangeError);
});

test('397: DST and timezones select sunrise weekday rather than birth civil weekday', () => {
  const delhi=fixtures.cases.find(x=>x.id==='Delhi_before_sunrise');
  const sunrise=ms(delhi.previousSunriseUtc);
  assert.equal(resolveSunriseWeekday(sunrise,'Asia/Kolkata').weekday,1);
  assert.equal(new Date(delhi.birthUtc).toLocaleDateString('en-US',{timeZone:'Asia/Kolkata',weekday:'short'}),'Tue');
  assert.equal(resolveSunriseWeekday(sunrise,'Asia/Kolkata').basis,'iana');
  for(const id of ['New_York_DST_start','New_York_DST_end','London_DST_start','Sydney_southern']) {
    const row=fixtures.cases.find(x=>x.id===id);
    assert.equal(resolveSunriseWeekday(ms(row.previousSunriseUtc),row.timezoneId).weekday,row.sunriseWeekday);
  }
  assert.deepEqual(resolveSunriseWeekday(Date.UTC(2026,10,17,23),'',5.5),{weekday:3,basis:'fixed-offset'});
});

test('397: invalid/missing timezone and malformed polar intervals fail closed', () => {
  const sunrise=Date.UTC(2026,0,1);
  assert.equal(resolveSunriseWeekday(sunrise,'Bad/Timezone',5.5),null);
  assert.equal(resolveSunriseWeekday(sunrise),null);
  assert.equal(resolveSunriseWeekday(NaN,'Asia/Kolkata'),null);
  assert.equal(resolveSunriseWeekday(sunrise,'',Infinity),null);
  for (const args of [
    [NaN,0,10,20],[0,1,10,20],[20,0,10,20],[0,0,20,20],
    [10,0,0,20],[10,0,21,20],[10,0,9,37*3600000]
  ]) assert.throws(()=>resolveUpagrahaDayNight(...args),RangeError,JSON.stringify(args));
});

test('397: invalid methods and Phaladeepika for non-Saturn slots fail instead of silent guesses', () => {
  const start=0,end=12*3600000;
  assert.throws(()=>upagrahaPointTimeMs(start,end,0,true,'saturn','guess'),RangeError);
  assert.throws(()=>upagrahaPointTimeMs(start,end,0,true,'sun','phaladeepika'),RangeError);
  assert.throws(()=>upagrahaPointTimeMs(start,start,0,true,'saturn'),RangeError);
  assert.ok(upagrahaPointTimeMs(start,end,1,false,'saturn','phaladeepika')>=start);
});

test('397: real overlay source uses pure boundary resolver and independent next sunrise search', () => {
  const engine=readFileSync(new URL('../engine/lagnaExtrasEngine.ts',import.meta.url),'utf8');
  assert.match(engine,/resolveUpagrahaDayNight\(/);
  assert.match(engine,/resolveSunriseWeekday\(/);
  assert.match(engine,/new Date\(priorSunrise\.date\.getTime\(\) \+ 1000\)/);
  assert.doesNotMatch(engine,/localWeekday\(/);
  assert.match(engine,/स्थिर UTC अंतर/);
});
