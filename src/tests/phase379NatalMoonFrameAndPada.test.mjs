/**
 * Phase379: source-only tests of the actual natal lunar transform + geometry.
 * Independent Swiss/Moshier positions provide INPUT reference data, but the
 * Astronomy Engine geocentric longitude itself is NOT executed by these tests.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  siderealMoonFromApparentTropical,
  assessMoonNakshatraBoundary,
  assessMoonPadaBoundary
} from '../engine/moonNakshatraPrecision.mjs';
import { getExactLongitudeSector } from '../engine/matchmakingScoringAudit.mjs';
import { resolveBirthTimeUTC } from '../engine/astroTimeResolution.ts';

const astronomySource=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
const frames=JSON.parse(readFileSync(new URL('../../validation/phase379SwissApparentMoonReference.json',import.meta.url),'utf8'));
const cusps=JSON.parse(readFileSync(new URL('../../validation/phase379SwissMoonBoundaryReference.json',import.meta.url),'utf8'));
const coefficientsMatch=astronomySource.match(/const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS\s*=\s*(\{[\s\S]*?\})\s*as const;/);
assert.ok(coefficientsMatch, 'Source must retain actual selected mean-ayanamsha definitions');
const coeff=vm.runInNewContext(`(${coefficientsMatch[1]})`);
function appMeanAya(mode,jd){
  const t=(jd-2451545)/36525;
  return coeff[mode].reduce((sum,v,i)=>sum+v*t**i,0);
}
function circularArcSec(a,b){return Math.abs(((a-b+540)%360)-180)*3600;}
const birthInput=(row)=>({
  date:row.local.slice(0,10),time:row.local.slice(11),timezoneId:row.timezoneId,
  latitude:0,longitude:0
});

test('Phase379: independently computed Swiss 12x4 apparent lunar frames reproduce sidereal Moon with actual app mean ayanamsha coefficients',()=>{
  assert.equal(frames.cases.length,12);
  let verified=0,maxDifference=0;
  for(const row of frames.cases){
    for(const reference of row.sidereal){
      const mean=appMeanAya(reference.mode,row.jdUT);
      const result=siderealMoonFromApparentTropical(row.apparentTropicalMoonDeg,mean,row.nutationInLongitudeDeg);
      const arcSec=circularArcSec(result,reference.swissSiderealMoonDeg);
      maxDifference=Math.max(maxDifference,arcSec);
      assert.ok(arcSec < 0.01, `${row.id}/${reference.mode} differ ${arcSec} arcsec in frame transform`);
      assert.equal(getExactLongitudeSector(result,27),reference.nakshatraIndex,row.id);
      verified++;
    }
  }
  assert.equal(verified,48);
  assert.ok(maxDifference<0.01);
});

test('Phase379: independently found Swiss 108 consecutive lunar-pada cusps classify both sides, with 216 timed positions',()=>{
  assert.equal(cusps.cuspCount,108);
  assert.equal(cusps.cases.length,108);
  assert.equal(new Set(cusps.cases.map(c=>c.boundarySector)).size,108);
  let positions=0;
  for(const row of cusps.cases){
    const expectedPrevious=(row.boundarySector+107)%108;
    assert.equal(row.samples.length,2);
    assert.equal(row.samples[0].padaSector,expectedPrevious,row.index);
    assert.equal(row.samples[1].padaSector,row.boundarySector,row.index);
    for(const sample of row.samples){
      const lon=sample.siderealMoonDeg;
      assert.equal(getExactLongitudeSector(lon,108),sample.padaSector,`${row.index}/${sample.when}`);
      assert.equal(getExactLongitudeSector(lon,27),sample.nakshatraIndex,`${row.index}/${sample.when}`);
      assert.equal((sample.padaSector%4)+1,sample.pada);
      const distance=assessMoonPadaBoundary(lon,13.5);
      assert.equal(distance.withinThreshold,true,`${row.index}/${sample.when} must flag pada review`);
      assert.ok(Math.abs(distance.distanceArcSeconds-sample.arcsecondsFromCusp)<0.001);
      const nak=assessMoonNakshatraBoundary(lon,13.5);
      assert.equal(nak.withinThreshold,row.nakshatraBoundary,`${row.index}/${sample.when} nakshatra warning`);
      positions++;
    }
  }
  assert.equal(positions,216);
  assert.equal(cusps.cases.filter(x=>x.nakshatraBoundary).length,27);
});

test('Phase379: 0/360 lunar nakshatra and pada cusps wrap without bogus Nakshatra 28 or Pada 5',()=>{
  for (const angle of [0,360,720,-360,-720]){
    assert.equal(getExactLongitudeSector(angle,27),0);
    assert.equal(getExactLongitudeSector(angle,108),0);
    assert.equal(assessMoonPadaBoundary(angle,13).distanceArcSeconds,0);
    assert.equal(assessMoonNakshatraBoundary(angle,13).distanceArcSeconds,0);
  }
  assert.equal(getExactLongitudeSector(360-0.01,27),26);
  assert.equal(getExactLongitudeSector(360-0.01,108),107);
  assert.equal(getExactLongitudeSector(-0.01,108),107);
  assert.ok(assessMoonPadaBoundary(360-0.01,13).withinThreshold);
  assert.ok(assessMoonNakshatraBoundary(360-0.01,13).withinThreshold);
});

test('Phase379: Moon frame converter handles unwrapped tropical angles and rejects invalid inputs',()=>{
  assert.equal(siderealMoonFromApparentTropical(1e-13,0,0),1e-13);
  for(const t of [24,384,-336,1104]){
    assert.ok(circularArcSec(siderealMoonFromApparentTropical(t,23,0.001),0.999)<1e-8);
  }
  for(const invalid of [NaN,Infinity,-Infinity]){
    assert.throws(()=>siderealMoonFromApparentTropical(invalid,23,0),RangeError);
    assert.throws(()=>siderealMoonFromApparentTropical(24,invalid,0),RangeError);
    assert.throws(()=>siderealMoonFromApparentTropical(24,23,invalid),RangeError);
    assert.throws(()=>assessMoonPadaBoundary(invalid,13),RangeError);
  }
  assert.throws(()=>assessMoonPadaBoundary(20,13,-1),RangeError);
});

test('Phase379: independent Python zoneinfo eight local birth-time cases resolve UTC without guessing DST fold',()=>{
  assert.equal(frames.birthMoments.length,8);
  for(const row of frames.birthMoments){
    const actual=resolveBirthTimeUTC(birthInput(row));
    if(row.timezoneId==='America/New_York'){
      assert.equal(actual.status,'AMBIGUOUS_LOCAL_TIME');
      assert.ok(actual.candidates.includes(row.expectedUtc),`${row.id} must be a selectable candidate`);
    }else{
      assert.equal(actual.status,'RESOLVED',`${row.id}: ${JSON.stringify(actual)}`);
      assert.equal(actual.utcISO,row.expectedUtc,row.id);
    }
    assert.ok(Number.isFinite(row.swissLahiriMoonDeg));
    assert.equal(getExactLongitudeSector(row.swissLahiriMoonDeg,27),row.nakshatraIndex);
  }
  const gap=resolveBirthTimeUTC({date:'2026-03-08',time:'02:30:00',timezoneId:'America/New_York',latitude:40.71,longitude:-74});
  assert.equal(gap.status,'NONEXISTENT_LOCAL_TIME');
});

test('Phase379: repeated civil clock hour during New York DST fold corresponds to TWO different Swiss Moon positions',()=>{
  const before=frames.birthMoments.find(x=>x.id==='new_york_fold_earlier');
  const after=frames.birthMoments.find(x=>x.id==='new_york_fold_later');
  assert.equal(before.local,after.local);
  assert.equal(before.timezoneId,after.timezoneId);
  assert.notEqual(before.expectedUtc,after.expectedUtc);
  assert.ok(circularArcSec(before.swissLahiriMoonDeg,after.swissLahiriMoonDeg)>1000);
});

test('Phase379: actual chart Moon and standalone helper must use the one lunar frame converter and all five ayanamsha choices',()=>{
  assert.match(astronomySource,/import \{[^}]*siderealMoonFromApparentTropical[^}]*\} from '\.\/moonNakshatraPrecision\.mjs';/);
  assert.match(astronomySource,/b\.id === 'moon'\s*\? siderealMoonFromApparentTropical\(geo\.elon, ayanamsha, nutationLonDeg\)/);
  assert.match(astronomySource,/export function getSiderealMoonLongitude\(date: Date, ayanamshaChoice: AyanamshaSystemChoice = 'Lahiri'\)/);
  assert.match(astronomySource,/return siderealMoonFromApparentTropical\(m, getAyanamsha\(jd, ayanamshaChoice\), nutationLonDeg\)/);
  for(const m of ['Lahiri','Raman','KP_Old','KP_New'])assert.ok(Array.isArray(coeff[m]));
  assert.match(astronomySource,/case 'KP':\s*return getKPAyanamsha\(jd\);/);
});

test('Phase379: chart presents separate nakshatra and pada cusp review flags without asserting ephemeris accuracy',()=>{
  assert.match(astronomySource,/moonNakshatraBoundaryAudit\?\.withinThreshold/);
  assert.match(astronomySource,/moonPadaBoundaryAudit\?\.withinThreshold && !moonNakshatraBoundaryAudit\?\.withinThreshold/);
  assert.match(astronomySource,/नक्षत्र बदले बिना भी चरण बदल सकता है/);
  const nearPada=30+3.333333333333333+0.005;
  assert.ok(assessMoonPadaBoundary(nearPada,13.5).withinThreshold);
  assert.ok(!assessMoonNakshatraBoundary(nearPada,13.5).withinThreshold);
  assert.ok(!assessMoonPadaBoundary(nearPada+0.1,13.5).withinThreshold);
});
