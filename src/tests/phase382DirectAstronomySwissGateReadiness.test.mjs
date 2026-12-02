/** Source-only gate integrity. NOT REAL Astronomy Engine runtime verification. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {comparePhase382Observation, summarizePhase382Observations,
  PHASE382_EXPECTED_COUNTS,PHASE382_LIMITS} from '../../scripts/phase382-direct-comparison.mjs';
const read = relative => readFileSync(new URL(relative,import.meta.url),'utf8');

const moon=JSON.parse(read('../../validation/phase379SwissApparentMoonReference.json'));
const solar=JSON.parse(read('./fixtures/phase377SwissHinduSunriseReferences.json'));
const height=JSON.parse(read('../../validation/phase376SwissElevationIndependentResults.json'));

test('Phase382: Swiss fixtures are present, properly labeled and have required sample cardinalities',()=>{
  assert.match(moon.source,/PySwissEph/);
  assert.match(solar.reference,/Swiss Ephemeris/);
  assert.equal(moon.cases.length,12);
  assert.equal(moon.cases.reduce((n,row)=>n+row.sidereal.length,0),48);
  assert.equal(solar.cases.length,24);
  assert.equal(height.cases.length,12);
  assert.equal(Object.values(PHASE382_EXPECTED_COUNTS).reduce((a,b)=>a+b,0),144);
  for (const n of Object.values(PHASE382_LIMITS)) assert.ok(n>0 && Number.isFinite(n));
});

test('Phase382: circular Moon comparison wraps 0/360 degrees; minute tolerance enforced',()=>{
  const a=comparePhase382Observation({group:'moon-vs-swiss',id:'wrap',actual:0.004,reference:359.996,
    tolerance:PHASE382_LIMITS.moonSwissArcMinutes,unit:'arcminutes',circular:true});
  assert.equal(a.pass,true);
  assert.ok(Math.abs(a.difference-0.48)<1e-9);
  const b=comparePhase382Observation({group:'moon-vs-swiss',id:'wide',actual:0.1,reference:359.9,
    tolerance:PHASE382_LIMITS.moonSwissArcMinutes,unit:'arcminutes',circular:true});
  assert.equal(b.pass,false);
  assert.ok(Math.abs(b.difference-12)<1e-8);
});

test('Phase382: missing observations CANNOT be counted as PASS',()=>{
  const item=comparePhase382Observation({group:'sunrise-hindu-vs-swiss',id:'missing',actual:NaN,
    reference:1794791904.32,tolerance:90,unit:'seconds'});
  assert.equal(item.pass,false);
  assert.equal(item.actual,null);
  assert.equal(summarizePhase382Observations([]).status,'BLOCKED');
  assert.equal(summarizePhase382Observations([item]).status,'FAIL');
});

test('Phase382: a complete mocked tally can only test gating logic, never certify actual astronomy',()=>{
  const rows=[];
  for(const [group,n] of Object.entries(PHASE382_EXPECTED_COUNTS)) for(let i=0;i<n;i++){
    rows.push(comparePhase382Observation({group,id:`fixture_${i}`,actual:10,reference:10,tolerance:1,unit:'seconds'}));
  }
  const pass=summarizePhase382Observations(rows);
  assert.equal(pass.status,'PASS');
  assert.equal(pass.source,'DIRECT_APP_RUNTIME_ONLY');
  assert.equal(pass.totalMeasured,144);
  rows[40]={...rows[40],pass:false};
  assert.equal(summarizePhase382Observations(rows).status,'FAIL');
  rows[40]={...rows[40],pass:true};
  rows.push(rows[0]);
  assert.equal(summarizePhase382Observations(rows).status,'FAIL');
});

test('Phase382: direct runner calls LIVE production astronomy and writes evidence',()=>{
  const source=read('../../scripts/phase382-direct-swiss-gate.mts');
  const preflight=read('../../scripts/phase382-run-direct-swiss-gate.mjs');
  const packageJson=JSON.parse(read('../../package.json'));
  const workflow=read('../../.github/workflows/phase382-astronomy-swiss-runtime.yml');
  for(const f of ['calculateVedicPlanets(','getSiderealMoonLongitude(','calculateDailyPanchang('])
    assert.ok(source.includes(f),`Missing production call ${f}`);
  assert.match(source,/comparePhase382Observation/);
  assert.match(source,/summary.status !== 'PASS'/);
  assert.match(preflight,/status:'BLOCKED'/);
  assert.match(preflight,/process.exit\(3\)/);
  assert.match(workflow,/npm ci/);
  assert.match(workflow,/verify:phase382:direct/);
  assert.equal(packageJson.scripts['verify:phase382:direct'],'node scripts/phase382-run-direct-swiss-gate.mjs');
});
