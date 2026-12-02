import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSwiss3DHouseMatrix,buildSwissHistoricalAyanamshaMatrix,swiss3DHistoricalAuditSummary } from '../../validation/swiss3DHistoricalAudit.ts';
import { calculatePlacidus3DHousePosition } from '../engine/placidus3D.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';

test('Swiss 2.10.03 independent 3-D Placidus: 504 normal + Otto Ludwig polar matches <0.000001 house unit',()=>{
  const data=buildSwiss3DHouseMatrix();
  assert.equal(data.length,504);
  const supported=data.filter(r=>r.status==='PASS');
  assert.equal(supported.length,504);
  assert.ok(supported.every(r=>(r.absoluteDifferenceHouseUnits??Infinity)<0.000001));
  assert.equal(data.filter(r=>r.status==='CIRCUMPOLAR_UNVERIFIED').length,0);
  assert.equal(data.filter(r=>r.polarExtension).length,31);
});

test('Swiss 1600–2100 historically held-out Lahiri, Raman, KP Old, KP VP291: 132/132 <0.01 arcsecond',()=>{
  const rows=buildSwissHistoricalAyanamshaMatrix();
  assert.equal(rows.length,132);
  assert.deepEqual(rows.filter(r=>r.result==='FAIL'),[]);
  assert.ok(rows.every(r=>r.differenceArcseconds<0.01));
});

test('Actual Placidus planetary house uses latitude: 432 Swiss membership agrees, 17 changes from longitude-only',()=>{
  const s=swiss3DHistoricalAuditSummary();
  assert.equal(s.threeDimensional.appVerified,432);
  assert.equal(s.threeDimensional.appAgreement,s.threeDimensional.appVerified);
  assert.equal(s.threeDimensional.changedFromLongitudeOnly,17);
  const date=new Date('2026-11-07T06:30:00Z');
  const chart=calculateVedicPlanets(date,28.6139,77.209,'Lahiri',{houseSystem:'Placidus',nodeMode:'True'});
  assert.ok(chart.planets.every(p=>p.housePositionMethod==='Placidus3D'));
  assert.ok(chart.planets.every(p=>Number.isFinite(p.house3DPosition)));
  const c=calculateVedicPlanets(new Date('2000-01-01T12:00:00Z'),65.9,30,'Lahiri',{houseSystem:'Placidus'});
  const polar=c.planets.filter(p=>p.housePositionMethod==='Placidus3DPolar');
  assert.ok(polar.length>0);
  assert.ok(c.calculationWarnings.some(w=>w.includes('परिध्रुवीय')));
  assert.ok(polar.every(p=>Number.isFinite(p.house3DPosition)));
});

test('3-D Placidus uses published polar extension rather than clipping undefined semi-arcs',()=>{
  const polar=calculatePlacidus3DHousePosition(100,70,23.44,280,0);
  assert.equal(polar?.polarExtension,true);
  assert.equal(polar?.diurnalSemiArcDegrees,null);
  assert.equal(calculatePlacidus3DHousePosition(NaN,28,23.4,100,2),null);
  assert.ok(calculatePlacidus3DHousePosition(100,28.6,23.44,70,3));
});
