import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calculateTropicalAscendantGeometry,
  calculateLahiriSiderealAscendantGeometry,
  siderealAscendantResidualArcseconds
} from '../engine/btrAscendantGeometry.mjs';
import { bracketBtrVargaBoundaries } from '../engine/btrAstronomicalBoundary.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const fixture = JSON.parse(read('./fixtures/phase408_swiss_lagna_numeric.json'));

test('Phase408 independent Swiss 12 locations × 7 times = 84 geometry comparisons',()=>{
  assert.equal(fixture.appRuntimeMeasured, false);
  assert.equal(fixture.caseCount,12);
  assert.equal(fixture.sampleCount,84);
  let evaluated=0, maxTropicalError=0, maxSiderealError=0;
  for (const c of fixture.cases) {
    assert.equal(c.samples.length,7,c.name);
    for (const p of c.samples) {
      const ramc = p.greenwichApparentSiderealTimeHours * 15 + c.longitude;
      const trop=calculateTropicalAscendantGeometry(ramc,c.latitude,p.trueObliquityDegrees);
      const sid=calculateLahiriSiderealAscendantGeometry(ramc,c.latitude,p.trueObliquityDegrees,p.meanLahiriAyanamshaDegrees,p.nutationLongitudeDegrees);
      const eT=Math.abs(siderealAscendantResidualArcseconds(trop,p.swissTropicalAscendantDegrees));
      const eS=Math.abs(siderealAscendantResidualArcseconds(sid,p.swissLahiriAscendantDegrees));
      maxTropicalError=Math.max(maxTropicalError,eT);maxSiderealError=Math.max(maxSiderealError,eS);
      assert.ok(eT<.01,`${c.name}/${p.offsetSeconds}: tropical ${eT} arcsec`);
      assert.ok(eS<.01,`${c.name}/${p.offsetSeconds}: Lahiri sidereal ${eS} arcsec`);
      evaluated++;
    }
  }
  assert.equal(evaluated,84);
  assert.ok(maxTropicalError<.01&&maxSiderealError<.01);
});

test('Phase408 Swiss D60 brackets are truly occupied by opposite half-open sides',()=>{
  const oldFixture=JSON.parse(read('./fixtures/phase407_swiss_sidereal_ascendants.json'));
  assert.equal(oldFixture.cases.length,12);
  for(const c of oldFixture.cases) {
    const swiss=t=>c.siderealAscendantDegreesBySecond[t+60];
    const result=bracketBtrVargaBoundaries({
      coarseCandidates:[-60,0,60].map(offsetSeconds=>({offsetSeconds,lagnaLongitudeDegrees:swiss(offsetSeconds)})),
      uncertaintySeconds:60,getLongitudeAtOffset:swiss,maxAstronomyProbes:64,maxBoundaryCandidates:24
    });
    const [a,b]=c.expectedD60Bracket;
    const root=result.roots.find(r=>r.divisions.includes(60)&&r.leftOffsetSeconds===a&&r.rightOffsetSeconds===b);
    assert.ok(root,`${c.name}: ${JSON.stringify(result.evidence)}`);
    const leftD60=Math.floor(((root.leftLongitudeDegrees%360)+360)%360*2);
    const rightD60=Math.floor(((root.rightLongitudeDegrees%360)+360)%360*2);
    assert.notEqual(leftD60,rightD60,c.name);
  }
});

test('Phase408 Swiss ascending longitude at an integer cusp proves the correct side',()=>{
  const boundary=10.5;
  const f=t=>boundary+.002*t;
  const r=bracketBtrVargaBoundaries({
    coarseCandidates:[-60,0,60].map(offsetSeconds=>({offsetSeconds,lagnaLongitudeDegrees:f(offsetSeconds)})),
    uncertaintySeconds:60,getLongitudeAtOffset:f
  });
  const cusp=r.roots.find(x=>x.divisions.includes(60)&&Math.abs(x.boundaryLongitudeDegrees-boundary)<1e-8);
  assert.ok(cusp);
  assert.equal(cusp.leftOffsetSeconds,-1);
  assert.equal(cusp.rightOffsetSeconds,0);
  assert.ok(cusp.leftLongitudeDegrees<boundary);
  assert.ok(cusp.rightLongitudeDegrees>=boundary);
});

test('Phase408 near-cusp both samples same side never count as confirmed transition',()=>{
  // Construct a numerical trace with the apparent coarse transition but a
  // one-second plateau JUST BEFORE the cusp; permissive ±EPS must not
  // certify two below-cusp readings as opposite varga sides.
  const b=10.5;
  const f=t=>t<=-1?b+(t+.5)*.00002:t===0?b-3e-10:b+(t-.5)*.00002;
  const r=bracketBtrVargaBoundaries({
    coarseCandidates:[-60,0,60].map(offsetSeconds=>({offsetSeconds,lagnaLongitudeDegrees:f(offsetSeconds)})),
    uncertaintySeconds:60,getLongitudeAtOffset:f
  });
  for(const root of r.roots) {
    const a=root.leftLongitudeDegrees, z=root.rightLongitudeDegrees;
    const cusp=root.boundaryLongitudeDegrees;
    const delta=((z-a+540)%360)-180;
    const rootLocation=((cusp-a+540)%360)-180;
    // No same-side bracket regardless of any epsilon-based mid-search decisions.
    assert.ok(delta>0 ? rootLocation>0&&rootLocation<=delta : rootLocation<=0&&rootLocation>delta);
  }
});

test('Phase408 sidereal wrap-around residual is shortest signed arc',()=>{
  assert.ok(Math.abs(siderealAscendantResidualArcseconds(359.999,0.001)+7.2)<1e-6);
  assert.ok(Math.abs(siderealAscendantResidualArcseconds(0.001,359.999)-7.2)<1e-6);
  assert.equal(siderealAscendantResidualArcseconds(0,0),0);
  assert.throws(()=>siderealAscendantResidualArcseconds(NaN,1),RangeError);
  assert.throws(()=>siderealAscendantResidualArcseconds(360,1),RangeError);
});

test('Phase408 ascendant calculations require real geometry inputs, not synthetic coordinates',()=>{
  assert.throws(()=>calculateTropicalAscendantGeometry(1,NaN,23.4),RangeError);
  assert.throws(()=>calculateTropicalAscendantGeometry(1,95,23.4),RangeError);
  assert.throws(()=>calculateLahiriSiderealAscendantGeometry(1,20,23.4,NaN,0),RangeError);
  assert.throws(()=>calculateLahiriSiderealAscendantGeometry(1,20,23.4,24,NaN),RangeError);
});

test('Phase408 actual app calculation path uses tested geometry, and BTR refuses polar clamping',()=>{
  const astronomy=read('../engine/astronomy.ts');
  const engine=read('../engine/btrEngine.ts');
  assert.match(astronomy,/import \{ calculateTropicalAscendantGeometry \} from '\.\/btrAscendantGeometry\.mjs'/);
  assert.match(astronomy,/return calculateTropicalAscendantGeometry\(ramc, lat, eps\);/);
  assert.match(engine,/Math\.abs\(lat\) >= 89\.89/);
  assert.match(engine,/bracketBtrVargaBoundaries\(/);
});

test('Phase408 runtime Swiss numerical gate is registered, not silently asserted as passing',()=>{
  const pkg=JSON.parse(read('../../package.json'));
  const flow=read('../../.github/workflows/stage2-source-android-validation.yml');
  assert.match(pkg.scripts['verify:phase408:btr-swiss'],/phase408BtrActualSwissRuntime\.test\.ts/);
  assert.match(flow,/npm run verify:phase408:btr-swiss/);
  assert.equal(fixture.appRuntimeMeasured,false);
});
