/** Phase406 real BTR integration; requires installed astronomy-engine and tsx. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';
const base = {
  date: new Date('2026-11-16T04:30:12.500Z'), gender: 'Male' as const,
  latitude:28.6139, longitude:77.209, timezoneId:'Asia/Kolkata', timezoneOffsetHours:5.5,
  uncertaintyMinutes:2, stepSeconds:60, knownLifeEvents:[]
};
test('Phase406 real engine uses additional second probes, complete evidence and no unearned exact claim',()=>{
  const result=calculateBirthTimeRectification(base);
  assert.ok(result.refinementEvidence.coarseSampleCount >= 5);
  assert.ok(result.refinementEvidence.refinedSampleCount > 0);
  assert.equal(result.refinementEvidence.oneSecondExhaustive, false);
  assert.equal(result.isExactClaimAllowed,false);
  assert.ok(result.candidates.every(c=>Number.isFinite(c.lagnaLongitudeDegrees)));
  assert.ok(result.warnings.some(w=>w.includes('बिना जाँच')));
});
test('Phase406 real engine bounds dense 15-second coarse scan',()=>{
  assert.throws(()=>calculateBirthTimeRectification({ ...base, uncertaintyMinutes:60,stepSeconds:15 }),/240 से अधिक/);
});
