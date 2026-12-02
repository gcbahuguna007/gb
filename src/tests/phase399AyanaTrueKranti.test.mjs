import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {evaluateSourceBoundAyanaPhase399} from '../engine/shadbalaAyanaPhase399.mjs';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const records=JSON.parse(readFileSync(resolve(base,'validation/phase399SwissAyanaReference.json'),'utf8'));
const helper=(adjust={})=>evaluateSourceBoundAyanaPhase399({
  planetId:'moon',siderealLongitude:355,eclipticLatitude:5,
  meanAyanamsha:24,nutationLongitudeDegrees:0.001,
  trueObliquityDegrees:23.44,...adjust
});

test('Phase399: 42 Swiss apparent geocentric declinations agree with ecliptic -> equatorial geometry',()=>{
 assert.equal(records.referenceCount,42);
 for(const f of records.fixtures){
  // Synthetic sidereal chart created using explicitly supplied selected mean
  // ayanamsha; the inverse must restore the independent Swiss apparent longitude.
  const chosenAyanamsha=26.1;
  const result=evaluateSourceBoundAyanaPhase399({
   planetId:f.planetId,
   siderealLongitude: (f.apparentTropicalLongitude - chosenAyanamsha - f.nutationLongitudeDegrees + 360)%360,
   eclipticLatitude:f.eclipticLatitude, meanAyanamsha:chosenAyanamsha,
   nutationLongitudeDegrees:f.nutationLongitudeDegrees,
   trueObliquityDegrees:f.trueObliquityDegrees
  });
  const lonError=Math.abs(((result.apparentTropicalLongitude-f.apparentTropicalLongitude+540)%360)-180);
  assert.ok(lonError < 1e-9, `${f.utc} ${f.planetId}: longitude ${lonError}`);
  assert.ok(Math.abs(result.declinationDegrees - f.swissDeclinationDegrees) < .011,
   `${f.utc} ${f.planetId}: declination ${result.declinationDegrees} vs ${f.swissDeclinationDegrees}`);
  assert.equal(result.sourceVerified,false);
 }
});

test('Phase399: missing or invalid real ecliptic latitude cannot be replaced with zero',()=>{
 for (const latitude of [undefined,null,NaN,Infinity,-Infinity,90.1])
  assert.throws(()=>helper({eclipticLatitude:latitude}),/AYANA_ECLIPTIC_LATITUDE_MISSING/);
 assert.equal(helper({eclipticLatitude:0}).eclipticLatitude,0);
});

test('Phase399: missing selected frame information is rejected (no hidden default in helper)',()=>{
 for(const k of ['meanAyanamsha','nutationLongitudeDegrees','trueObliquityDegrees','siderealLongitude'])
  assert.throws(()=>helper({[k]:undefined}),/AYANA_/);
 assert.throws(()=>helper({trueObliquityDegrees:28}),/OBLIQUITY/);
 assert.throws(()=>helper({nutationLongitudeDegrees:9}),/NUTATION/);
});

test('Phase399: app selected mean ayanamsha changes sidereal representation, not the physical declination',()=>{
 const a=helper({siderealLongitude:35,meanAyanamsha:24});
 const b=helper({siderealLongitude:34,meanAyanamsha:25});
 assert.equal(a.declinationDegrees,b.declinationDegrees);
 assert.equal(a.virupas,b.virupas);
});

test('Phase399: lunar declination outside obliquity is marked for review, not quietly certified or silently capped',()=>{
 const r=helper({planetId:'moon',siderealLongitude:65,eclipticLatitude:6,meanAyanamsha:24, nutationLongitudeDegrees:0});
 assert.equal(r.status,'OUTSIDE_EXPECTED_RANGE_REVIEW');
 assert.ok(r.unboundedVirupas < 0);
 assert.equal(r.virupas,0);
 assert.equal(r.wasBounded,true);
 assert.equal(r.sourceVerified,false);
});

test('Phase399: source engine never computes zero-latitude fallback or uses mean obliquity for Ayana',()=>{
 const engine=readFileSync(resolve(base,'src/engine/shadbalaEngine.ts'),'utf8');
 assert.doesNotMatch(engine,/fallbackAyana\s*=/);
 assert.doesNotMatch(engine,/eclipticLatitude:\s*0\s*,\s*obliquityDegrees/);
 assert.match(engine,/eclipticLatitude:\s*planet\.latitude/);
 assert.match(engine,/trueObliquityDegrees:\s*earthTilt\.tobl/);
 assert.match(engine,/nutationLongitudeDegrees:\s*earthTilt\.dpsi\s*\/\s*3600/);
 assert.match(engine,/AYANA_OUTSIDE_EXPECTED_RANGE_REVIEW/);
});

test('Phase399: UI and PDF expose study status and physical declination',()=>{
 const pdf=readFileSync(resolve(base,'src/engine/pdfGeneratorEngine.ts'),'utf8');
 const ui=readFileSync(resolve(base,'src/components/KundliManagerView.tsx'),'utf8');
 assert.match(pdf,/अयनबल: वास्तविक क्रांतिवृत्तीय अक्षांश/);
 assert.match(pdf,/ayanaDeclinationDegrees/);
 assert.match(ui,/data-testid="phase399-ayana-source-review"/);
 assert.match(ui,/shadbala:p402/);
});
