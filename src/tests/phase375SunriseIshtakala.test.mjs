import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentCivilDate, isEventOnLocalCivilDate, resolveVerifiedIshtakala } from '../engine/phase375SunriseIshtakala.mjs';
const at = (iso) => Date.parse(iso);
const run = (birth, sunrise, previous, observed = true, prevObserved = true) => resolveVerifiedIshtakala({
  birthUtcMs: at(birth), sunriseUtcMs: at(sunrise), previousSunriseUtcMs: at(previous),
  sunriseObserved: observed, previousSunriseObserved: prevObserved
});

test('Phase375: after sunrise uses exact same-day event; ghati/pala/vipala agree with 24m/24s/0.4s', () => {
  const result=run('2026-11-16T01:33:36.400Z','2026-11-16T01:30:00.000Z','2026-11-15T01:31:00.000Z');
  assert.equal(result.verified,true);
  assert.equal(result.beforeSunrise,false);
  assert.equal(result.elapsedMs,216400);
  assert.deepEqual([result.ghati,result.pala,result.vipala],[0,9,1]);
});
test('Phase375: before sunrise uses observed previous sunrise, not today minus 24h', () => {
  const result=run('2026-11-16T00:00:00Z','2026-11-16T01:30:00Z','2026-11-15T01:31:30Z');
  assert.equal(result.verified,true);
  assert.equal(result.beforeSunrise,true);
  assert.equal(result.elapsedMs,22*3600000+28*60000+30*1000);
  assert.deepEqual([result.ghati,result.pala],[56,11]);
});
test('Phase375: at sunrise Hindu day resets to 00:00:00',()=>{
  const result=run('2026-11-16T01:30:00Z','2026-11-16T01:30:00Z','2026-11-15T01:31:30Z');
  assert.equal(result.verified,true);
  assert.deepEqual([result.ghati,result.pala,result.vipala],[0,0,0]);
});
test('Phase375: missing actual sunrise never creates guessed 06:00 Ishtakala',()=>{
  const result=run('2026-11-16T01:30:00Z','2026-11-16T01:30:00Z','2026-11-15T01:31:30Z',false);
  assert.equal(result.verified,false);
  assert.equal(result.elapsedMs,null);
  assert.equal(result.ghati,null);
  assert.match(result.reasonHindi,/वास्तविक सूर्योदय उपलब्ध नहीं/);
});
test('Phase375: a pre-sunrise birth fails closed if preceding sunrise cannot be observed',()=>{
  const result=run('2026-11-16T00:00:00Z','2026-11-16T01:30:00Z','2026-11-15T01:31:30Z',true,false);
  assert.equal(result.verified,false);
  assert.equal(result.elapsedMs,null);
  assert.match(result.reasonHindi,/पिछले सूर्योदय/);
});
test('Phase375: inconsistent previous sunrise never creates fabricated elapsed time',()=>{
  const result=run('2026-11-16T00:00:00Z','2026-11-16T01:30:00Z','2026-11-17T01:30:00Z');
  assert.equal(result.verified,false);
  assert.equal(result.elapsedMs,null);
});
test('Phase375: local date checker respects different IANA zones, fractional offsets and DST',()=>{
  const event=at('2026-03-29T05:30:00Z');
  assert.equal(isEventOnLocalCivilDate(event,2026,3,29,'Europe/London',0),true);
  assert.equal(isEventOnLocalCivilDate(event,2026,3,28,'Europe/London',0),false);
  assert.equal(isEventOnLocalCivilDate(at('2026-11-15T19:00:00Z'),2026,11,16,'Asia/Kolkata',5.5),true);
  assert.equal(isEventOnLocalCivilDate(at('2026-11-15T18:15:00Z'),2026,11,16,'Asia/Kathmandu',5.75),true);
  assert.equal(isEventOnLocalCivilDate(at('2026-11-16T13:00:00Z'),2026,11,16,'America/New_York',-5),true);
  assert.equal(isEventOnLocalCivilDate(at('2026-11-16T13:00:00Z'),2026,11,17,'America/New_York',-5),false);
});
test('Phase375: Gregorian adjacent dates handle leap days/year boundaries without 24h assumptions',()=>{
  assert.deepEqual(adjacentCivilDate(2024,3,1,-1),{year:2024,month:2,day:29});
  assert.deepEqual(adjacentCivilDate(2026,12,31,1),{year:2027,month:1,day:1});
});
test('Phase375: missing IANA ID uses validated offset, never local device timezone',()=>{
  assert.equal(isEventOnLocalCivilDate(at('2026-11-15T18:30:00Z'),2026,11,16,'',5.5),true);
  assert.equal(isEventOnLocalCivilDate(at('2026-11-15T18:30:00Z'),2026,11,16,'',undefined),false);
});
test('Phase375: source consumers require verified sunrise flags before publishing Ishtakala', async()=>{
  const {readFileSync}=await import('node:fs');
  const k=readFileSync(new URL('../engine/kundliPanchangVivaranEngine.ts',import.meta.url),'utf8');
  const a=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
  assert.match(k,/resolveVerifiedIshtakala\(/);
  assert.match(k,/verifiedIshta\.verified[\s\S]*?इष्टकाल/);
  assert.match(k,/ishtakalaVerified: verifiedIshta\.verified/);
  assert.match(a,/sunriseObserved: Boolean\(sunriseEvent\)/);
  assert.match(a,/previousSunriseObserved: Boolean\(prevSunriseEvent\)/);
  assert.match(a,/sunriseCandidate && onRequestedDay\(sunriseCandidate\.date\.getTime\(\)\)/);
});
