import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareSwissApp,APP_FORMAT,referenceSha256} from '../../validation/stage2SwissAppComparator.mjs';
const raw=readFileSync(new URL('../../validation/STAGE2_SWISS_132_OFFLINE_REFERENCE.json',import.meta.url),'utf8');
const ref=JSON.parse(raw);
const cloned=x=>structuredClone(x);
const fake=(r=ref,refRaw=raw)=>({format:APP_FORMAT,sourceEngine:'calculateVedicPlanets',containsPersonalData:false,
 count:132,referenceSha256:referenceSha256(refRaw),samples:cloned(r.samples)});
const compare=(r,a,txt=raw)=>compareSwissApp(r,a,{referenceRaw:txt});
test('132 Swiss reference cases have the required synthetic data',()=>{
 assert.equal(ref.count,132);assert.equal(new Set(ref.samples.map(s=>s.id)).size,132);
 assert.equal(ref.containsPersonalData,false);
});
test('synthetic comparator self-test: 132 cases and all 1584 numeric values are exercised',()=>{
 const r=compare(ref,fake()); assert.equal(r.status,'PASS');
 assert.equal(r.comparedActualAppCases,132);assert.equal(r.comparedValues,1584);
 assert.equal(Object.keys(r.byField).length,12);
});
test('comparisons fail on an app planet difference above the allowed engineering threshold',()=>{
 const a=fake();a.samples[0].planets.mars=(a.samples[0].planets.mars+0.3)%360;
 const r=compare(ref,a);assert.equal(r.status,'FAIL');assert.equal(r.failedValues,1);
 assert.equal(r.failures[0].field,'mars');assert.equal(r.failures[0].id,a.samples[0].id);
});
test('modulo-360 angular distance is used near longitude wrap',()=>{
 const r=cloned(ref);r.samples[0].planets.sun=359.99;
 const rRaw=JSON.stringify(r);
 const a=fake(r,rRaw);a.samples[0].planets.sun=0.01;
 const result=compare(r,a,rRaw);assert.equal(result.status,'PASS');
 assert.ok(result.byField.sun.maxErrorDegrees<0.021);
});
test('missing, duplicated, extra and invalid app values fail closed',()=>{
 for(const mutation of [
  a=>a.samples.pop(),
  a=>a.samples[1].id=a.samples[0].id,
  a=>a.samples[0].planets.sun=NaN,
  a=>delete a.samples[0].planets.rahu_true,
  a=>a.samples[0].planets.extra=1,
  a=>a.samples[0].latitude=35,
  a=>a.samples[0].utc='1900-01-01T00:00:00Z',
 ]){const a=fake();mutation(a);assert.throws(()=>compare(ref,a));}
});
test('source hash mismatch, source-engine mismatch, and invalid tolerance fail closed',()=>{
 const a=fake();a.referenceSha256='0'.repeat(64);assert.throws(()=>compare(ref,a),/different reference/);
 const b=fake();b.sourceEngine='swisseph';assert.throws(()=>compare(ref,b),/actual app exporter/);
 const c=fake();assert.throws(()=>compareSwissApp(ref,c,{referenceRaw:raw,physicalTolerance:NaN}),/Tolerance/);
});
test('a comparator is not evidence of application execution: missing export file must exit nonzero',async()=>{
 const {spawnSync}=await import('node:child_process');
 const result=spawnSync(process.execPath,['scripts/compare-stage2-swiss-app.mjs','--app','validation/DOES_NOT_EXIST.json'],
  {cwd:new URL('../..',import.meta.url),encoding:'utf8'});
 assert.notEqual(result.status,0);assert.match(result.stderr,/APP_SWISS_COMPARISON_NOT_PASSED/);
});
test('node and ascendant errors are individually caught, with no false all-pass',()=>{
 const a=fake();a.samples[0].planets.rahu_true=(a.samples[0].planets.rahu_true+1.0)%360;
 a.samples[1].lagnaLongitudeSidereal=(a.samples[1].lagnaLongitudeSidereal+0.25)%360;
 const r=compare(ref,a);assert.equal(r.status,'FAIL');assert.equal(r.failedValues,2);
 assert.equal(r.byField.rahu_true.failed,1);assert.equal(r.byField.lagnaLongitudeSidereal.failed,1);
});
test('chart order does not affect comparison but replacement with a different ID fails',()=>{
 const a=fake();a.samples.reverse();assert.equal(compare(ref,a).status,'PASS');
 a.samples[0].id='SWISS_UNKNOWN';assert.throws(()=>compare(ref,a),/missing app chart/);
});
test('app exporter is tied to real production astronomy module, not Swiss baseline values',()=>{
 const source=readFileSync(new URL('../../scripts/export-stage2-app-132.mts',import.meta.url),'utf8');
 assert.match(source,/import\s*\{calculateVedicPlanets\}\s*from\s*'\.\.\/src\/engine\/astronomy\.ts'/);
 assert.match(source,/calculateVedicPlanets\(utc,s\.latitude,s\.longitude/);
 assert.doesNotMatch(source,/from\s*['"]swisseph['"]/);
});
test('release metadata pins intended Node and Android code/version consistently',()=>{
 const get=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const pkg=JSON.parse(get('../../package.json'));
 const lock=JSON.parse(get('../../package-lock.json'));
 const android=get('../../android/app/build.gradle');
 assert.equal(pkg.engines.node,'>=24.12.0');
 assert.equal(get('../../.nvmrc').trim(),'24.12.0');
 assert.equal(pkg.version,lock.version);
 assert.equal(lock.packages[''].version,pkg.version);
 assert.ok(android.includes(`versionName "${pkg.version}"`));
 assert.ok(Number(android.match(/versionCode (\d+)/)?.[1])>=86,'Android versionCode must advance monotonically');
});
