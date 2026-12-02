import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {evaluateCheshtaMotionEvidence,CHESHTA_METHOD_HINDI} from '../engine/shadbalaCheshtaPhase398.mjs';

const home=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const main=readFileSync(resolve(home,'engine/shadbalaEngine.ts'),'utf8');
const ui=readFileSync(resolve(home,'components/KundliManagerView.tsx'),'utf8');
const pdf=readFileSync(resolve(home,'engine/pdfGeneratorEngine.ts'),'utf8');
const base={planetId:'mars',trueLongitude:125,sunLongitude:95,measuredSpeed:0.5,isRetrograde:false,meanDailyMotion:0.524};
const eva=(changes={})=>evaluateCheshtaMotionEvidence({...base,...changes});

test('Phase398: invalid speed cannot become full 60 via isRetrograde flag',()=>{
  for(const bad of [NaN,Infinity,-Infinity,undefined]) {
    assert.throws(()=>eva({measuredSpeed:bad,isRetrograde:true}),/measured natal speed/);
  }
  assert.match(main,/!Number\.isFinite\(p\.speed\)/);
});

test('Phase398: contradictory raw motion and retrograde flag are rejected',()=>{
  assert.throws(()=>eva({measuredSpeed:0.3,isRetrograde:true}),/contradiction/);
  assert.throws(()=>eva({measuredSpeed:-0.3,isRetrograde:false}),/contradiction/);
  assert.equal(eva({measuredSpeed:-0.3,isRetrograde:true}).virupas,60);
});

test('Phase398: small rounded speed is classified as stationary even if flag says retrograde',()=>{
  for(const [speed,flag] of [[0,true],[0,false],[-0.0001,true],[0.0001,false]]) {
    const r=eva({measuredSpeed:speed,isRetrograde:flag});
    assert.equal(r.virupas,15);
    assert.equal(r.method,'UNVERIFIED_GATI_VIKALA');
    assert.equal(r.isStudyEstimate,true);
  }
});

test('Phase398: retrograde gati 60 is provisional, never source-verified classical Kendra',()=>{
  const r=eva({measuredSpeed:-0.2,isRetrograde:true});
  assert.equal(r.virupas,60);
  assert.equal(r.method,'UNVERIFIED_GATI_VAKRA');
  assert.equal(r.methodSourceStatus,'INSUFFICIENT_SOURCE_INPUT');
  assert.equal(r.sourceVerified,false);
});

test('Phase398: non-retro speed/solar elongation remains an explicitly unverified study proxy',()=>{
  const r=eva();
  assert.equal(r.method,'UNVERIFIED_SPEED_ELONGATION_PROXY');
  assert.equal(r.isStudyEstimate,true);
  assert.ok(r.virupas>=5 && r.virupas<=58);
  const wrapped=eva({trueLongitude:485,sunLongitude:455});
  assert.equal(r.virupas,wrapped.virupas);
});

test('Phase398: fully supplied three-longitude Cheshta uses source-bound Kendra and no proxy',()=>{
  const r=eva({meanLongitude:0,trueLongitude:0,seeghrochaLongitude:90});
  assert.equal(r.virupas,30);
  assert.equal(r.method,'BPHS_27_24_25_INPUTS');
  assert.equal(r.isStudyEstimate,false);
  assert.equal(r.sourceVerified,false); // Source provenance still not certified
});

test('Phase398: partial/invalid/ambiguous mean and seeghrocha cannot fall back to speed proxy',()=>{
  assert.throws(()=>eva({meanLongitude:23}),/both mean longitude and seeghrocha/);
  assert.throws(()=>eva({seeghrochaLongitude:120}),/both mean longitude and seeghrocha/);
  assert.throws(()=>eva({meanLongitude:NaN,seeghrochaLongitude:0}),/finite/);
  assert.throws(()=>eva({meanLongitude:0,trueLongitude:180,seeghrochaLongitude:45}),/ambiguous/);
});

test('Phase398: invalid planet, Sun longitude, reference mean, and status are refused',()=>{
  assert.throws(()=>eva({planetId:'rahu'}),/five Tara/);
  assert.throws(()=>eva({trueLongitude:NaN}),/finite/);
  assert.throws(()=>eva({sunLongitude:Infinity}),/finite/);
  assert.throws(()=>eva({meanDailyMotion:0}),/positive/);
  assert.throws(()=>eva({isRetrograde:'true'}),/explicit retrograde/);
});

test('Phase398: UI and PDF visibly distinguish study estimates; shared memoization is invalidated',()=>{
  assert.match(main,/chestaIsStudyEstimate: motionEvidence\?\.isStudyEstimate/);
  assert.match(ui,/sb\.chestaIsStudyEstimate \? '\*'/);
  assert.match(pdf,/sb\.chestaIsStudyEstimate \? '\*'/);
  assert.match(pdf,/माध्य-स्फुट-शीघ्रोच्च खगोलीय प्रमाण नहीं/);
  // Phase460 triage: a single authoritative memoization site is correct.
  // Phase398's old count=2 was already stale in Phase458/459 source.
  assert.equal((ui.match(/\|shadbala:p402/g)||[]).length,1);
  assert.match(ui,/getOrComputeDerived\(`\$\{birthCacheKey\}\|shadbala:p402`/);
  assert.ok(CHESHTA_METHOD_HINDI.UNVERIFIED_GATI_VAKRA.includes('अध्ययन'));
});
