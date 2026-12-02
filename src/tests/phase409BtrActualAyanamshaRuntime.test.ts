/**
 * Phase409: REAL astronomy-engine + astronomical sidereal model vs independent
 * Swiss Ephemeris Lahiri/Raman/KP New + application KP legacy comparator.
 * Requires npm ci and tsx. Never count these as passed in an environment
 * where dependencies are missing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { siderealAscendantResidualArcseconds } from '../engine/btrAscendantGeometry.mjs';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/phase409_swiss_multimode_lagna.json',import.meta.url),'utf8')) as {
  appRuntimeMeasured:boolean;
  sampleCount:number;
  cases:Array<{name:string;latitude:number;longitude:number;samples:Array<{
    utc:string;
    readings: Record<'Lahiri'|'Raman'|'KP_New'|'KP_Old',{swissSiderealAscendantDegrees:number}> &
      {KP:{swissSiderealAscendantDegrees:null}};
  }>}>;
};
const MAX_ERROR_ARCSECONDS=30;

test('Phase409 REAL app sidereal lagna vs Swiss 84×3 modes; KP compatibility is an explicitly distinct model',()=>{
  const discrepancies:Array<{name:string;utc:string;mode:string;actual:number;expected:number;residualArcseconds:number}>=[];
  let maximum=0;
  let compared=0;
  for(const row of fixture.cases){
    for(const sample of row.samples){
      const date=new Date(sample.utc);
      for(const mode of ['Lahiri','Raman','KP','KP_New'] as const){
        const actual=calculateVedicPlanets(date,row.latitude,row.longitude,mode,{houseSystem:'Placidus'}).ascendant.longitude;
        const expected=mode==='KP'
          ? (sample.readings.Lahiri.swissSiderealAscendantDegrees+.0978)%360
          : sample.readings[mode].swissSiderealAscendantDegrees;
        const residual=siderealAscendantResidualArcseconds(actual,expected);
        maximum=Math.max(maximum,Math.abs(residual));
        discrepancies.push({name:row.name,utc:sample.utc,mode,actual,expected,residualArcseconds:residual});
        compared++;
      }
    }
  }
  const report={
    appRuntimeMeasured:true,
    comparison:'Swiss Ephemeris 2.10.03 independent sidereal houses; KP is legacy Lahiri-minus-0.0978 application compatibility (NOT Swiss KP New or Old)',
    thresholdArcseconds:MAX_ERROR_ARCSECONDS,
    compared,
    expectedComparisons:fixture.sampleCount*4,
    maximumAbsoluteResidualArcseconds:maximum,
    status:maximum<=MAX_ERROR_ARCSECONDS && compared===fixture.sampleCount*4 ? 'PASS':'FAIL',
    discrepancies
  };
  writeFileSync(fileURLToPath(new URL('../../validation/PHASE409_BTR_ACTUAL_SWISS_RUNTIME_RESULT.json',import.meta.url)),JSON.stringify(report,null,2)+'\n');
  assert.equal(compared,fixture.sampleCount*4);
  assert.ok(maximum<=MAX_ERROR_ARCSECONDS, `Phase409 actual app Swiss residual max ${maximum.toFixed(3)} arcsec > ${MAX_ERROR_ARCSECONDS}`);
});
