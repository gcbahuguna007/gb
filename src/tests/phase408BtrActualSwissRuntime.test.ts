/**
 * Phase408 REAL application comparison gate (requires installed astronomy-engine).
 * 84 independently precomputed Swiss Ephemeris Lahiri ASC references are used.
 * This test MUST NOT be counted as passed unless it really executes in CI.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';
import { siderealAscendantResidualArcseconds } from '../engine/btrAscendantGeometry.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/phase408_swiss_lagna_numeric.json', import.meta.url),'utf8')) as {
  cases: Array<{ name:string; latitude:number; longitude:number; samples:Array<{
    utc:string;offsetSeconds:number;swissLahiriAscendantDegrees:number
  }> }>;
  sampleCount:number;
};

// Conservative engineering gate, NOT a claim of arcsecond external accuracy.
// If even this bound fails, inspect GAST, ayanamsha, obliquity, nutation and JD.
const MAX_ALLOWED_RESIDUAL_ARCSECONDS = 30;

test('Phase408 ACTUAL calculateVedicPlanets vs Swiss 84 Lahiri reference points',()=>{
  let maximum = 0;
  let actualSamples = 0;
  const discrepancies: Array<{name:string;utc:string;observed:number;expected:number;residualArcseconds:number}> = [];
  for (const c of fixture.cases) {
    for (const sample of c.samples) {
      const observed=calculateVedicPlanets(new Date(sample.utc),c.latitude,c.longitude,'Lahiri', {houseSystem:'Placidus'}).ascendant.longitude;
      const residual=siderealAscendantResidualArcseconds(observed,sample.swissLahiriAscendantDegrees);
      maximum=Math.max(maximum,Math.abs(residual));
      actualSamples++;
      discrepancies.push({name:c.name,utc:sample.utc,observed,expected:sample.swissLahiriAscendantDegrees,residualArcseconds:residual});
    }
  }
  assert.equal(actualSamples,fixture.sampleCount);
  // Record failures as well as successes so numerical disagreement isn't lost.
  const report={
    status: maximum<=MAX_ALLOWED_RESIDUAL_ARCSECONDS ? 'PASS':'FAIL',
    actualRuntime: true,
    engine: 'calculateVedicPlanets',
    comparison: 'Swiss Ephemeris 2.10.03 houses_ex FLG_SIDEREAL SIDM_LAHIRI',
    sampleCount:actualSamples,
    maximumAbsoluteResidualArcseconds:maximum,
    thresholdArcseconds:MAX_ALLOWED_RESIDUAL_ARCSECONDS,
    discrepancies
  };
  writeFileSync(fileURLToPath(new URL('../../validation/PHASE408_BTR_SWISS_ACTUAL_RUNTIME_REPORT.json',import.meta.url)),JSON.stringify(report,null,2)+'\n');
  assert.ok(maximum<=MAX_ALLOWED_RESIDUAL_ARCSECONDS,`Actual BTR lagna vs Swiss max ${maximum.toFixed(3)} arcsec exceeds ${MAX_ALLOWED_RESIDUAL_ARCSECONDS} arcsec; inspect validation report`);
});

test('Phase408 near-polar BTR rejects synthetic clamp rather than certifying it',()=>{
  assert.throws(()=>calculateBirthTimeRectification({
    date:new Date('2026-11-16T04:16:24Z'),gender:'Male',latitude:90,longitude:0,
    timezoneId:'Etc/UTC',knownLifeEvents:[]
  }),/ध्रुवीय अक्षांश/);
});
