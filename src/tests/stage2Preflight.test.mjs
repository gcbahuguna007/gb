import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {compareNodeVersions,lockfileStatus,detectPreflight} from '../../scripts/stage2-preflight.mjs';
const root=new URL('../..',import.meta.url).pathname;

test('Node 24.12+ required; Node 22 and 24.11 are blocked',()=>{
 for(const v of ['22.16.0','24.11.9','20.20.0','garbage','24.12.0-beta.1'])assert.equal(compareNodeVersions(v),false,v);
 for(const v of ['24.12.0','24.12.1','24.13.0','25.0.0','26.1.0'])assert.equal(compareNodeVersions(v),true,v);
});
test('package lock root matches direct package declarations',()=>{
 const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url)));
 const lock=JSON.parse(readFileSync(new URL('../../package-lock.json',import.meta.url)));
 assert.equal(lockfileStatus(pkg,lock).ok,true);
 assert.equal(lockfileStatus({...pkg,version:'0.0.0'},lock).ok,false);
 const changed=structuredClone(lock);delete changed.packages['node_modules/astronomy-engine'];
 assert.equal(lockfileStatus(pkg,changed).ok,false);
});
test('preflight never claims actual app-Swiss comparison passed without evidence',()=>{
 const result=detectPreflight({root});
 assert.equal(result.appSwissComparisonPassed,false);
 assert.equal(result.referenceChartCount,132);
 assert.ok(result.records.some(r=>r.id==='JGB-031'&&r.label==='Actual app-Swiss comparison'));
 assert.equal(typeof result.ready,'boolean');
});
test('current constrained runner is reported as BLOCKED (not PASS)',()=>{
 const result=detectPreflight({root,nodeVersion:'22.16.0'});
 assert.equal(result.ready,false);
 assert.equal(result.records.find(r=>r.id==='JGB-002').status,'BLOCKED');
});
test('preflight CLI has a machine-readable fail-closed summary',()=>{
 const result=spawnSync(process.execPath,['scripts/stage2-preflight.mjs','--json'],{cwd:root,encoding:'utf8'});
 const json=JSON.parse(result.stdout);
 assert.equal(result.status,json.ready?0:1);
 assert.equal(json.appSwissComparisonPassed,false);
 assert.ok(json.records.some(r=>r.id==='JGB-003'&&r.status==='NOT_RUN'));
 assert.equal(typeof json.readyForSwissExport,'boolean');
 assert.equal(typeof json.readyForAndroidBuild,'boolean');
 assert.ok(json.records.some(r=>r.id==='JGB-005'));
});
test('Android APK builder rejects Node older than declared project engine',()=>{
 const src=readFileSync(new URL('../../scripts/android-apk-builder.mjs',import.meta.url),'utf8');
 assert.match(src,/compareNodeVersions\(process\.versions\.node,'24\.12\.0'\)/);
});
