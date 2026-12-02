import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bracketBtrVargaBoundaries } from '../engine/btrAstronomicalBoundary.mjs';
const read = file => readFileSync(new URL(file, import.meta.url),'utf8');
const sample = (t,f) => ({offsetSeconds:t,lagnaLongitudeDegrees:f(t)});
const check = (f,opts={}) => bracketBtrVargaBoundaries({
  coarseCandidates:[-60,0,60].map(t=>sample(t,f)), uncertaintySeconds:60,
  getLongitudeAtOffset:f, ...opts
});

test('Phase407 actual astronomical samples bracket D60 transition within one second',()=>{
  const f=t=>10.42 + 0.0021*t;
  const r=check(f);
  assert.ok(r.roots.length>0,JSON.stringify(r.evidence));
  const cusp=r.roots.find(b=>Math.abs(b.boundaryLongitudeDegrees-10.5)<1e-8);
  assert.ok(cusp,JSON.stringify(r.roots));
  assert.equal(cusp.rightOffsetSeconds-cusp.leftOffsetSeconds,1);
  assert.ok(cusp.leftLongitudeDegrees<=10.5 && cusp.rightLongitudeDegrees>=10.5);
  assert.ok(r.candidateOffsets.every(t=>Number.isInteger(t)&&t>=-60&&t<=60));
  assert.equal(r.evidence.allProposedBoundariesBracketed,true);
});
test('Phase407 D9 root is not assumed to coincide with a D60 half-degree',()=>{
  const f=t=>3.315 + 0.0007*t;
  const r=check(f);
  const cusp=r.roots.find(b=>b.divisions.includes(9));
  assert.ok(cusp,JSON.stringify(r.roots));
  assert.ok(cusp.leftLongitudeDegrees<10/3 && cusp.rightLongitudeDegrees>=10/3);
});
test('Phase407 D10 transition is bracketed by ACTUAL nonlinear path, not interpolated timestamp',()=>{
  const f=t=>2.99+0.0003*t + 0.000003*t*t;
  const r=check(f);
  const cusp=r.roots.find(b=>b.divisions.includes(10));
  assert.ok(cusp,JSON.stringify(r.roots));
  assert.ok(cusp.leftLongitudeDegrees<=3 && cusp.rightLongitudeDegrees>=3);
  // Root of this curved function is not the linear endpoint interpolation.
  const estimated=(-60+(3-f(-60))/(f(0)-f(-60))*60);
  assert.notEqual(cusp.leftOffsetSeconds,Math.round(estimated));
});
test('Phase407 wraps 359 degrees through zero and brackets D1 cusp',()=>{
  const f=t=>((359.98 + .001*t)%360+360)%360;
  const r=check(f);
  const cusp=r.roots.find(b=>b.divisions.includes(1)&&b.boundaryLongitudeDegrees===0);
  assert.ok(cusp,JSON.stringify(r.roots));
  assert.ok(cusp.leftLongitudeDegrees>359 && cusp.rightLongitudeDegrees<1);
});
test('Phase407 handles retrograde longitude crossing through zero',()=>{
  const f=t=>((.02 - .001*t)%360+360)%360;
  const r=check(f);
  const cusp=r.roots.find(b=>b.boundaryLongitudeDegrees===0);
  assert.ok(cusp,JSON.stringify(r.roots));
  assert.ok(cusp.leftLongitudeDegrees<1 && cusp.rightLongitudeDegrees>359);
});
test('Phase407 no crossing never fabricates root or exact-cusp certification',()=>{
  const r=check(t=>10.2+t/10000);
  assert.equal(r.evidence.proposedBoundaryCount,0);
  assert.equal(r.roots.length,0);
  assert.equal(r.evidence.allProposedBoundariesBracketed,false);
});
test('Phase407 insufficient astronomical-probe budget fails closed',()=>{
  const r=check(t=>10.42+.0021*t,{maxAstronomyProbes:0});
  assert.equal(r.roots.length,0);
  assert.equal(r.evidence.budgetTruncated,true);
  assert.ok(r.evidence.unresolvedBoundaryCount>0);
});
test('Phase407 candidate budget zero never misrepresents sampled roots as scored candidates',()=>{
  const r=check(t=>10.42+.0021*t,{maxBoundaryCandidates:0});
  assert.deepEqual(r.candidateOffsets,[]);
  assert.equal(r.roots.length,0);
  assert.equal(r.evidence.budgetTruncated,true);
});
test('Phase407 implausible >10 degree motion is REVIEW, not short-arc proof',()=>{
  const r=check(t=>15 + t*.22);
  assert.ok(r.evidence.suspiciousCoarseIntervals>0);
  assert.equal(r.evidence.allProposedBoundariesBracketed,false);
});
test('Phase407 refuses invalid engine output rather than manufacturing boundary',()=>{
  assert.throws(()=>check(t=>10.42+.0021*t,{getLongitudeAtOffset:()=>NaN}),/अमान्य लग्न/);
  assert.throws(()=>check(t=>10.42+.0021*t,{getLongitudeAtOffset:()=>360}),/अमान्य लग्न/);
});
test('Phase407 rejects duplicate/missing baseline and invalid budget',()=>{
  const f=t=>10.42+.0021*t;
  assert.throws(()=>bracketBtrVargaBoundaries({coarseCandidates:[sample(-60,f),sample(-60,f),sample(60,f)],uncertaintySeconds:60,getLongitudeAtOffset:f}),/दोहराया/);
  assert.throws(()=>bracketBtrVargaBoundaries({coarseCandidates:[sample(-60,f),sample(60,f)],uncertaintySeconds:60,getLongitudeAtOffset:f}),/मूल समय/);
  assert.throws(()=>check(f,{maxAstronomyProbes:129}),/अमान्य/);
});
test('Phase407 real BTR integration uses observed engine and avoids duplicate scoring',()=>{
  const engine=read('../engine/btrEngine.ts');
  assert.match(engine,/bracketBtrVargaBoundaries\(/);
  assert.match(engine,/getLongitudeAtOffset: \(offsetSec: number\) => calculateVedicPlanets\(/);
  assert.match(engine,/maxAstronomyProbes: 64/);
  assert.match(engine,/maxBoundaryCandidates: 24/);
  assert.match(engine,/48 - boundaryCandidates\.length/);
  assert.match(engine,/refinedOffsets = estimatedOffsets\.filter\(offset => !boundaryOffsets\.has\(offset\)\)/);
  assert.match(engine,/!bracketed\.evidence\.allProposedBoundariesBracketed/);
  assert.match(engine,/verifiedBoundaryBrackets: bracketed\.roots/);
});
test('Phase407 UI/cache/CI require evidence, invalidating previous BTR cache',()=>{
  assert.match(read('../components/BTRViewer.tsx'),/astronomicalBoundaryEvidence\.verifiedBracketCount/);
  assert.match(read('../engine/workerClient.ts'),/btr:v10:phase409-multimode-kpnew-sensitivity:/);
  const pkg=JSON.parse(read('../../package.json'));
  assert.match(pkg.scripts['verify:phase407:btr-boundaries'],/phase407BtrAstronomicalBoundaryRuntime\.test\.ts/);
  assert.match(read('../../.github/workflows/stage2-source-android-validation.yml'),/npm run verify:phase407:btr-boundaries/);
});

test('Phase407 12 independently generated Swiss sidereal Ascendant traces bracket D60',()=>{
  const fixtures=JSON.parse(read('./fixtures/phase407_swiss_sidereal_ascendants.json'));
  assert.equal(fixtures.cases.length,12);
  for (const c of fixtures.cases) {
    const swiss=t=>c.siderealAscendantDegreesBySecond[t+60];
    const result=bracketBtrVargaBoundaries({
      coarseCandidates:[-60,0,60].map(t=>sample(t,swiss)),
      uncertaintySeconds:60,getLongitudeAtOffset:swiss,
      maxAstronomyProbes:64,maxBoundaryCandidates:24
    });
    const root=result.roots.find(b=>b.divisions.includes(60) &&
      b.leftOffsetSeconds===c.expectedD60Bracket[0] &&
      b.rightOffsetSeconds===c.expectedD60Bracket[1]);
    assert.ok(root,`${c.name}: ${JSON.stringify(result.evidence)}, ${JSON.stringify(result.roots)}`);
    assert.notEqual(Math.floor(root.leftLongitudeDegrees*2),Math.floor(root.rightLongitudeDegrees*2),c.name);
  }
});

test('Phase407 midpoint reveals non-monotonic local longitude and declines proof',()=>{
  const f=t=>10.55+0.0025*t + 0.2*Math.sin(Math.PI*t/60);
  const result=check(f);
  assert.ok(result.evidence.nonMonotonicIntervalCount>0);
  assert.ok(result.evidence.unresolvedBoundaryCount>0);
  assert.equal(result.evidence.allProposedBoundariesBracketed,false);
});
test('Phase407 exact decreasing D60 cusp at integer second checks the next second too',()=>{
  const f=t=>10.5 - 0.002*t;
  const result=check(f);
  const cusp=result.roots.find(b=>b.divisions.includes(60)&&b.boundaryLongitudeDegrees===10.5);
  assert.ok(cusp,JSON.stringify(result.roots));
  assert.equal(cusp.leftOffsetSeconds,0);
  assert.equal(cusp.rightOffsetSeconds,1);
  assert.ok(cusp.leftLongitudeDegrees>=10.5 && cusp.rightLongitudeDegrees<10.5);
});
