import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { assessMoonNakshatraBoundary as audit, NAKSHATRA_SPAN_DEGREES } from '../engine/moonNakshatraPrecision.mjs';

const astro=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
const panchang=readFileSync(new URL('../engine/kundliPanchangVivaranEngine.ts',import.meta.url),'utf8');
const omni=readFileSync(new URL('../components/OmniEngineSynthesisView.tsx',import.meta.url),'utf8');
const ref=JSON.parse(readFileSync(new URL('../../validation/phase374SwissMoonAyanamshaReference.json',import.meta.url),'utf8'));
const m=astro.match(/const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS\s*=\s*(\{[\s\S]*?\})\s*as const;/);
assert.ok(m,'Actual source must expose the coefficient set for independent audit');
const coefficients=vm.runInNewContext(`(${m[1]})`);
const model=(mode,jd)=>{
  const t=(jd-2451545)/36525;
  return coefficients[mode].reduce((v,a,i)=>v+a*t**i,0);
};

test('Phase374: closest lunar nakshatra boundary wraps consistently at 0/360 and negative revolutions',()=>{
  for(const x of [0,360,-360,720,1080]){
    const result=audit(x,13.2);
    assert.ok(result.withinThreshold);
    assert.ok(result.distanceArcSeconds < 1e-8);
    assert.equal(result.boundaryLongitudeDeg,0);
  }
  assert.ok(audit(-0.003,13).withinThreshold);
  assert.ok(audit(360-0.003,13).withinThreshold);
});

test('Phase374: 27 nakshatra boundaries flag risk on both sides but not a safe midpoint',()=>{
  for(let i=0;i<27;i++){
    const x=i*NAKSHATRA_SPAN_DEGREES;
    assert.ok(audit(x-0.01,13.2).withinThreshold,`${i} before`);
    assert.ok(audit(x+0.01,13.2).withinThreshold,`${i} after`);
    assert.ok(!audit(x+NAKSHATRA_SPAN_DEGREES/2,13.2).withinThreshold,`${i} midpoint`);
  }
});

test('Phase374: threshold and approximate minutes-to-boundary are physically dimensioned',()=>{
  const x=NAKSHATRA_SPAN_DEGREES+1/120; // 0.5 arcminute beyond cusp
  const near=audit(x,12);
  assert.ok(near.withinThreshold);
  assert.ok(Math.abs(near.distanceArcSeconds-30)<1e-6);
  assert.ok(Math.abs(near.approximateMinutesToBoundary-1)<1e-9);
  assert.ok(!audit(x,12,.25).withinThreshold);
  assert.equal(audit(x,0).approximateMinutesToBoundary,null);
  assert.throws(()=>audit(NaN,12),RangeError);
  assert.throws(()=>audit(13,12,-1),RangeError);
});

test('Phase374: independently computed Swiss mean ayanamsha matches app coefficients in four named modes, 12 dates',()=>{
  assert.equal(ref.cases.length,12);
  assert.deepEqual(Array.from(ref.modes),['Lahiri','Raman','KP_Old','KP_New']);
  let compared=0,maxDifferenceArcseconds=0;
  for(const row of ref.cases){
    for(const pos of row.positions){
      const differenceArcSeconds=Math.abs(model(pos.mode,row.jdUT)-pos.meanAyanamshaDeg)*3600;
      assert.ok(differenceArcSeconds<0.01,`${row.id}/${pos.mode}: diff ${differenceArcSeconds} arcsec`);
      maxDifferenceArcseconds=Math.max(maxDifferenceArcseconds,differenceArcSeconds);
      assert.ok(pos.nakshatraIndex>=0&&pos.nakshatraIndex<27);
      assert.ok(pos.nakshatraFraction>=0&&pos.nakshatraFraction<1);
      compared++;
    }
  }
  assert.equal(compared,48);
  assert.ok(maxDifferenceArcseconds<0.01);
});

test('Phase374: generic KP compatibility is distinct from Swiss KP Old and KP New; user-facing labels cannot call it KP New',()=>{
  const row=ref.cases.find(x=>x.id==='today_2026');
  assert.ok(row);
  const old=row.positions.find(x=>x.mode==='KP_Old').meanAyanamshaDeg;
  const newer=row.positions.find(x=>x.mode==='KP_New').meanAyanamshaDeg;
  const compatible=model('Lahiri',row.jdUT)-0.0978;
  assert.ok(Math.abs(compatible-old)*3600>3);
  assert.ok(Math.abs(compatible-newer)*3600>70);
  assert.ok(panchang.includes('KP compatibility; KP New से अलग'));
  assert.ok(omni.includes('कृष्णमूर्ति (KP compatibility)'));
  assert.ok(astro.includes("KP: 'KP (Krishnamurti — compatibility)'"));
});

test('Phase374: real chart passes actual Moon longitude/speed into a visible cusp-risk warning, without switching an ayanamsha',()=>{
  assert.match(astro,/assessMoonNakshatraBoundary\(natalMoonForBoundaryAudit\.longitude, natalMoonForBoundaryAudit\.speed\)/);
  assert.match(astro,/moonNakshatraBoundaryAudit\?\.withinThreshold/);
  assert.match(astro,/नक्षत्र-संधि/);
  assert.match(astro,/const apparentAyanamsha = ayanamsha \+ nutationLonDeg;/);
  assert.match(astro,/b\.id === 'moon'\s*\? siderealMoonFromApparentTropical\(geo\.elon, ayanamsha, nutationLonDeg\)/);
});

test('Phase374: archived Phase8 app-vs-Swiss Moon comparison has 14 same-nakshatra snapshots (historical evidence, not a fresh runtime test)',()=>{
  const archive=JSON.parse(readFileSync(new URL('../../validation/phase8IndependentResults.json',import.meta.url),'utf8'));
  const moons=archive.details.swiss.longitudes.filter(x=>x.planet==='moon');
  assert.equal(moons.length,14);
  assert.ok(moons.every(x=>Math.floor(x.referenceDegrees/NAKSHATRA_SPAN_DEGREES)===Math.floor(x.actualDegrees/NAKSHATRA_SPAN_DEGREES)));
  assert.ok(Math.max(...moons.map(x=>x.differenceArcminutes))<0.89);
});
