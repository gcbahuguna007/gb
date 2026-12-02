import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planBtrAdaptiveRefinement } from '../engine/btrAdaptiveRefinement.mjs';
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const sample = (offsetSeconds, lagnaLongitudeDegrees, score = 75) => ({offsetSeconds,lagnaLongitudeDegrees,score});
const plan = (coarseCandidates, uncertaintySeconds = 60, maxAdditional = 48) =>
  planBtrAdaptiveRefinement({coarseCandidates,uncertaintySeconds,maxAdditional});

test('Phase406 detects D60 cusp hidden between same D9 and D10 coarse signs', () => {
  const result = plan([sample(-60, 10.2), sample(0, 10.45), sample(60, 10.68)]);
  assert.ok(result.evidence.predictedBoundaryCount >= 1);
  assert.ok(result.offsets.some(offset => offset > 0 && offset < 30), result.offsets.join(','));
  assert.equal(result.evidence.oneSecondExhaustive,false);
});
test('Phase406 wraps 359.9 to 0.1 across D1/D9/D10/D60 exactly', () => {
  const result = plan([sample(-60,359.9),sample(0,0.1),sample(60,0.2)]);
  assert.ok(result.evidence.predictedBoundaryCount >= 1);
  assert.ok(result.offsets.some(offset => offset < 0 && offset > -60));
});
test('Phase406 handles backward motion across 0 degree without false 359-degree jump', () => {
  const result = plan([sample(-60,0.1),sample(0,359.9),sample(60,359.8)]);
  assert.ok(result.evidence.predictedBoundaryCount >= 1);
  assert.equal(result.evidence.suspiciousCoarseIntervals,0);
});
test('Phase406 predicts D9 cusp at 3.333 degree even when not a half-degree D60 cusp', () => {
  const result=plan([sample(-60,3.31),sample(0,3.35),sample(60,3.37)]);
  assert.ok(result.evidence.predictedBoundaryCount >= 1);
});
test('Phase406 predicts D10 cusp at 3 degrees', () => {
  const result=plan([sample(-60,2.9),sample(0,3.1),sample(60,3.2)]);
  assert.ok(result.evidence.predictedBoundaryCount >= 1);
});
test('Phase406 prioritizes local score neighbours when no cusp is visible', () => {
  const result=plan([sample(-60,10.1,30),sample(0,10.11,90),sample(60,10.12,50)]);
  assert.ok(result.offsets.includes(-1));
  assert.ok(result.offsets.includes(1));
  assert.equal(result.evidence.predictedBoundaryCount,0);
});
test('Phase406 never duplicates base samples or escapes inclusive interval', () => {
  const result=plan([sample(-60,30.2),sample(0,30.4),sample(60,30.7)]);
  assert.equal(new Set(result.offsets).size,result.offsets.length);
  assert.ok(result.offsets.every(offset=> Number.isSafeInteger(offset) && Math.abs(offset)<=60 && ![-60,0,60].includes(offset)));
  assert.deepEqual([...result.offsets].sort((a,b)=>a-b),result.offsets);
});
test('Phase406 strictly respects additional evaluation budget', () => {
  const result=plan([sample(-60,359.5),sample(0,0.9),sample(60,2.7)],60,5);
  assert.equal(result.offsets.length,5);
  assert.equal(result.evidence.budgetTruncated,true);
});
test('Phase406 zero budget returns honest unresolved evidence', () => {
  const result=plan([sample(-60,10.1),sample(0,10.4),sample(60,10.8)],60,0);
  assert.deepEqual(result.offsets,[]);
  assert.equal(result.evidence.refinedSampleCount,0);
  assert.equal(result.evidence.maxUncheckedSpanSeconds,60);
  assert.equal(result.evidence.oneSecondExhaustive,false);
});
test('Phase406 one-second exhaustive only if entire inclusive interval really covered', () => {
  const result=plan([-2,-1,0,1,2].map((off,i)=>sample(off,30+i*.01)),2,0);
  assert.equal(result.evidence.oneSecondExhaustive,true);
  assert.equal(result.evidence.maxUncheckedSpanSeconds,1);
});
test('Phase406 sparse results cannot be labelled second-exhaustive', () => {
  const result=plan([sample(-60,10.1),sample(0,10.2),sample(60,10.3)],60,4);
  assert.ok(result.evidence.maxUncheckedSpanSeconds>1);
  assert.equal(result.evidence.oneSecondExhaustive,false);
});
test('Phase406 flags implausibly large ascendant movement for review', () => {
  const result=plan([sample(-60,10),sample(0,22),sample(60,23)],60,4);
  assert.ok(result.evidence.suspiciousCoarseIntervals>0);
});
test('Phase406 rejects invalid longitude and NaN scoring and unsafe budgets', () => {
  for (const bad of [NaN, -1, 360, 500]) {
    assert.throws(()=>plan([sample(-60,bad),sample(0,10),sample(60,12)]),/अमान्य/);
  }
  assert.throws(()=>plan([sample(-60,1),sample(0,2,NaN),sample(60,3)]),/अमान्य/);
  assert.throws(()=>plan([sample(-60,1),sample(0,2),sample(60,3)],60,129),/अमान्य/);
});
test('Phase406 rejects missing original or range endpoints', () => {
  assert.throws(()=>plan([sample(-60,10),sample(60,11)]),/मूल समय/);
  assert.throws(()=>plan([sample(-59,10),sample(0,10.1),sample(60,11)]),/खोज-सीमाओं/);
});
test('Phase406 source connects second-pass to real BTR evaluator and caps exact confidence', () => {
  const engine=read('../engine/btrEngine.ts');
  assert.match(engine,/planBtrAdaptiveRefinement\(/);
  assert.match(engine,/\.\.\.refinedOffsets\.map\(evaluateOffset\)/);
  assert.match(engine,/lagnaLongitudeDegrees: ascendant\.longitude/);
  assert.match(engine,/!refinementEvidence\.oneSecondExhaustive/);
  assert.match(engine,/!sunriseBoundaryReview && !microResolutionReview/);
  assert.match(engine,/offsets\.length > 240/);
});
test('Phase406 UI prints audit evidence and worker cache invalidated', () => {
  const ui=read('../components/BTRViewer.tsx');
  const worker=read('../engine/workerClient.ts');
  assert.match(ui,/refinementEvidence\.maxUncheckedSpanSeconds/);
  assert.match(ui,/refinementEvidence\.refinedSampleCount/);
  assert.match(ui,/किसी एक सेकंड को निश्चित जन्मसमय न मानें/);
  assert.match(ui,/<option value=\{15\}>15 सेकंड/);
  assert.match(worker,/btr:v10:phase409-multimode-kpnew-sensitivity:/);
  assert.doesNotMatch(worker,/btr:v6:phase405-observed-sunrise:/);
});

test('Phase406 CI actually invokes the installed-dependency BTR runtime tests', () => {
  const workflow=read('../../.github/workflows/stage2-source-android-validation.yml');
  const pkg=JSON.parse(read('../../package.json'));
  assert.match(workflow,/npm run verify:phase406:btr-refinement/);
  assert.match(pkg.scripts['verify:phase406:btr-refinement'],/phase406BtrAdaptiveRuntime\.test\.ts/);
});
