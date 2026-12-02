import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localTimeToUtc, createSafeUtcDate, resolveTimezoneOffset } from '../engine/timezoneEngine.ts';
import { resolveBirthTimeUTC } from '../engine/astroTimeResolution.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';

test('production conversion rejects DST gaps, folds, missing and unknown zones', () => {
  const ny = {timezoneId:'America/New_York',timezone:-5};
  assert.throws(()=>localTimeToUtc('2026-03-08','02:30',ny), /NONEXISTENT_LOCAL_TIME/);
  assert.throws(()=>localTimeToUtc('2026-11-01','01:30',ny), /AMBIGUOUS_LOCAL_TIME/);
  assert.throws(()=>localTimeToUtc('2026-01-01','12:00',{timezoneId:'Invalid/Zone',timezone:5.5}));
  assert.throws(()=>localTimeToUtc('2026-01-01','12:00'));
  assert.throws(()=>localTimeToUtc('2026-01-01','12:00',{timezone:NaN}));
  assert.equal(localTimeToUtc('2026-11-01','01:30',{timezone:-4}).toISOString(),'2026-11-01T05:30:00.000Z');
  assert.equal(localTimeToUtc('2026-11-01','01:30',{timezone:-5}).toISOString(),'2026-11-01T06:30:00.000Z');
});
test('historical conversion retains seconds and early Gregorian leap days', () => {
  const date=localTimeToUtc('1900-01-01','12:00',{timezoneId:'Asia/Kolkata'});
  assert.equal(date.toISOString(),'1900-01-01T06:38:50.000Z');
  assert.ok(Math.abs(resolveTimezoneOffset(date,'Asia/Kolkata')-(5+21/60+10/3600))<1e-12);
  assert.equal(createSafeUtcDate(4,1,29).toISOString(),'0004-02-29T00:00:00.000Z');
  assert.equal(createSafeUtcDate(99,12,1).toISOString(),'0100-01-01T00:00:00.000Z');
  const early=resolveBirthTimeUTC({date:'0075-06-15',time:'12:00',latitude:0,longitude:0,timezoneId:'UTC'});
  assert.equal(early.status,'RESOLVED');
  if(early.status==='RESOLVED') assert.equal(early.utcISO,'0075-06-15T12:00:00.000Z');
});
test('house and node settings produce distinct cached calculations', () => {
  const dt=new Date('1985-08-15T01:00:00Z');
  const a=calculateVedicPlanets(dt,28.407,77.8498,'Lahiri',{houseSystem:'WholeSign',nodeMode:'Mean'});
  const b=calculateVedicPlanets(dt,28.407,77.8498,'Lahiri',{houseSystem:'Placidus',nodeMode:'True'});
  assert.notEqual(a.houseSystem,b.houseSystem);
  assert.notEqual(a.planets.find(p=>p.id==='rahu')!.longitude,b.planets.find(p=>p.id==='rahu')!.longitude);
  assert.deepEqual(calculateVedicPlanets(dt,28.407,77.8498,'Lahiri',{houseSystem:'WholeSign',nodeMode:'Mean'}),a);
});

test('WholeSign cusps start at sign boundaries while Equal retains ascendant degrees', () => {
  const dt=new Date('1985-08-15T01:00:00Z');
  const whole=calculateVedicPlanets(dt,28.407,77.8498,'Lahiri',{houseSystem:'WholeSign'});
  const equal=calculateVedicPlanets(dt,28.407,77.8498,'Lahiri',{houseSystem:'Equal'});
  assert.ok(whole.ascendant.degreeInSign>1);
  assert.ok(whole.houses.every(h=>h.degreeInSign===0));
  assert.equal(equal.houses[0].longitude,equal.ascendant.longitude);
});

test('polar Placidus fallback is disclosed instead of mislabeled', () => {
  const chart=calculateVedicPlanets(new Date('2026-01-01T12:00:00Z'),70,20,'Lahiri',{houseSystem:'Placidus'});
  assert.equal(chart.requestedHouseSystem,'Placidus');
  assert.equal(chart.houseSystem,'Porphyry');
  assert.equal(chart.calculationWarnings.length,1);
});
