import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveBtrCandidateSunrise,generateBtrCandidateOffsets} from '../engine/btrSunriseEvidence.mjs';
const t = iso => Date.parse(iso);
const today = t('2026-11-16T01:30:00.025Z');
const yesterday = t('2026-11-15T01:31:07.400Z');
const timestamps = {
  hinduSunriseMs:today,previousHinduSunriseMs:yesterday,
  hinduSunriseObserved:true,previousHinduSunriseObserved:true
};
const run = (instant, solar=timestamps) => resolveBtrCandidateSunrise({candidateUtcMs:t(instant),astronomicalTimestamps:solar});
const read = file => readFileSync(new URL(file,import.meta.url),'utf8');

test('Phase405 observed sunrise uses exact milliseconds, not display clock minutes',()=>{
  const result=run('2026-11-16T01:30:12.425Z');
  assert.equal(result.sunriseReferenceUtcMs,today);
  assert.equal(result.elapsedSeconds,12.4);
  assert.equal(result.minutesFromSunrise,12.4/60);
  assert.equal(result.convention,'geometric-solar-centre-no-refraction');
});
test('Phase405 sunrise exact equality belongs to new Hindu sunrise day',()=>{
  const result=run('2026-11-16T01:30:00.025Z');
  assert.equal(result.beforeSunrise,false);
  assert.equal(result.minutesFromSunrise,0);
});
test('Phase405 before sunrise selects actual previous day with subminute historical drift',()=>{
  const result=run('2026-11-16T01:29:59.625Z');
  assert.equal(result.beforeSunrise,true);
  assert.equal(result.sunriseReferenceUtcMs,yesterday);
  assert.equal(result.elapsedSeconds,(t('2026-11-16T01:29:59.625Z')-yesterday)/1000);
});
test('Phase405 missing observed sunrise cannot invent 06:00',()=>{
  assert.throws(()=>run('2026-11-16T01:35:00Z',{
    ...timestamps,hinduSunriseObserved:false
  }),/वास्तविक हिन्दू सूर्योदय अनुपलब्ध/);
});
test('Phase405 pre-sunrise birth rejects unavailable preceding event',()=>{
  assert.throws(()=>run('2026-11-16T01:29:00Z',{
    ...timestamps,previousHinduSunriseObserved:false
  }),/पिछले सूर्योदय/);
});
test('Phase405 polar/empty event metadata fails closed',()=>{
  assert.throws(()=>resolveBtrCandidateSunrise({candidateUtcMs:today,astronomicalTimestamps:undefined}),/अनुपलब्ध/);
});
test('Phase405 reversed sunrise event chronology fails closed',()=>{
  assert.throws(()=>run('2026-11-16T01:29:00Z',{
    ...timestamps,previousHinduSunriseMs:today+1000
  }),/सूर्योदय क्रम/);
});
test('Phase405 invalid timestamp is rejected',()=>{
  assert.throws(()=>resolveBtrCandidateSunrise({candidateUtcMs:NaN,astronomicalTimestamps:timestamps}),/जन्म का UTC/);
});
test('Phase405 candidate at each side of actual sunrise has distinct reference evidence',()=>{
  const before=run('2026-11-16T01:29:59.025Z');
  const after=run('2026-11-16T01:30:01.025Z');
  assert.notEqual(before.sunriseReferenceUtcMs,after.sunriseReferenceUtcMs);
  assert.equal(before.beforeSunrise,true);
  assert.equal(after.beforeSunrise,false);
});
test('Phase405 complete grid includes both end points when step does not divide uncertainty',()=>{
  assert.deepEqual(generateBtrCandidateOffsets(125,60),[-125,-65,-5,0,55,115,125]);
});
test('Phase405 complete grid has exact baseline and bounds with divisible step',()=>{
  assert.deepEqual(generateBtrCandidateOffsets(120,60),[-120,-60,0,60,120]);
  assert.deepEqual(generateBtrCandidateOffsets(0,60),[0]);
});
test('Phase405 rejects NaN or fractional grid inputs',()=>{
  for(const args of [[NaN,60],[120,0],[120,1.2],[-1,60],[Infinity,60]]) {
    assert.throws(()=>generateBtrCandidateOffsets(...args),/पूर्णांक/);
  }
});
test('Phase405 source never parses rounded panchang sunrise or falls back to 360 minutes',()=>{
  const engine=read('../engine/btrEngine.ts');
  const ui=read('../components/BTRViewer.tsx');
  assert.doesNotMatch(engine,/sunriseMinutes\s*=\s*360|panchang\.sunrise/);
  assert.doesNotMatch(ui,/panchang\.sunrise|sunriseMinutes\s*=|calculateDailyPanchang\(/);
  assert.match(engine,/panchang\.astronomicalTimestamps/);
  assert.match(engine,/resolveBtrCandidateSunrise\(/);
});
test('Phase405 each candidate gets its own solar reference and selected top uses top solar longitude',()=>{
  const engine=read('../engine/btrEngine.ts');
  assert.match(engine,/getSunriseForCandidate\(candidateDateUtc\)/);
  assert.match(engine,/calculateAuthenticPranapada\(topMinutesFromSunrise, topSun\.longitude\)/);
  assert.match(engine,/crossedSunriseBoundary: distinctSunriseReferences\.size > 1/);
  assert.match(engine,/timezoneAllowsExactClaim = isExactClaimAllowed && timezoneEvidence\.historicalRulesVerified && !sunriseBoundaryReview/);
});
test('Phase405 UI shows observed UTC references and worker cache cannot reuse Phase404 results',()=>{
  const ui=read('../components/BTRViewer.tsx');
  const worker=read('../engine/workerClient.ts');
  assert.match(ui,/btrResult\.sunriseEvidence\.baselineReferenceUtcMs/);
  assert.match(ui,/btrResult\.sunriseEvidence\.topReferenceUtcMs/);
  assert.match(worker,/btr:v10:phase409-multimode-kpnew-sensitivity:/);
  assert.doesNotMatch(worker,/btr:v5:phase404-historical-timezone:/);
});
