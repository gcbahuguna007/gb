/** Phase407 integration requires Node24, installed tsx and astronomy-engine. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';
const base = {
  date:new Date('2026-11-16T04:30:12.500Z'), gender:'Male' as const,
  latitude:28.6139, longitude:77.209,timezoneId:'Asia/Kolkata',timezoneOffsetHours:5.5,
  uncertaintyMinutes:2,stepSeconds:60,knownLifeEvents:[]
};
test('Phase407 BTR observed varga boundaries are actual 1-second brackets',()=>{
  const result=calculateBirthTimeRectification(base);
  const e=result.astronomicalBoundaryEvidence;
  assert.equal(e.convention,'astronomy-engine-observed-sidereal-ascendant-integer-utc-second-brackets');
  assert.ok(e.astronomyProbeCount<=64);
  assert.ok(e.additionalScoringCandidates<=24);
  assert.equal(e.verifiedBracketCount,result.verifiedBoundaryBrackets.length);
  assert.ok(result.refinementEvidence.refinedSampleCount<=48);
  assert.ok(result.verifiedBoundaryBrackets.every(bracket=>bracket.rightOffsetSeconds-bracket.leftOffsetSeconds===1));
  assert.equal(result.isExactClaimAllowed,false);
});
