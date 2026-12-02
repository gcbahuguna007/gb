import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {majorFromJava,inspectAndroidEnvironment,inspectAndroidSource} from '../../scripts/phase333-android-readiness.mjs';
import {parseJavaMajor} from '../../scripts/android-apk-builder.mjs';
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const read=relative=>readFileSync(resolve(root,relative),'utf8');

test('Phase336: source status universe has all six original keys and a TS-readable record, with no new prediction state',()=>{
 const t=read('src/engine/phase280UniversalSutraScan.mjs');
 for(const key of ['APPLIED','HELD','NOT_APPLIED','SOURCE_ONLY','SOURCE_DISPUTED','UNVERIFIED']){
   assert.match(t,new RegExp(`'${key}'`));
 }
 assert.match(t,/const counts=\/\*\* @type \{Record</);
 assert.match(t,/automaticallyActivated:0/);
});
test('Phase336: source synthesis rows have a typed read-only data boundary, preserving original group ordering',()=>{
 const source=read('src/engine/phase268AutomaticSynthesis.mjs');
 assert.match(source,/SynthesisMatchedRow/);
 assert.match(source,/Map<string,SynthesisGroup>/);
 assert.match(source,/\.sort\(\(a,b\)=>b\.matched\.length-a\.matched\.length/);
});
test('Phase336: real DashaPeriod and dynamic source-question type prevent the reported implicit-any/index errors',()=>{
 const d=read('src/engine/phase261EvidenceSynthesis.ts');
 assert.match(d,/import type \{DashaPeriod\}/);
 assert.match(d,/filter\(\(p:DashaPeriod\)/);
 const panel=read('src/components/SutraOneClick3503Panel.tsx');
 assert.match(panel,/reviewQuestions as Readonly<Record<string,string>>/);
 assert.match(panel,/report\.universalScan\.summary\.UNVERIFIED/);
});
test('Phase336: JDK 21 passes; unsupported JDK 27 and too-old JDK 17 are rejected by environment audit',()=>{
 for(const [version,expected] of [[21,true],[27,false],[17,false]]){
   const raw=`openjdk version "${version}.0.1" 2026-11-15`;
   assert.equal(majorFromJava(raw),version);
   assert.equal(parseJavaMajor(raw),version);
   const row=inspectAndroidEnvironment({nodeVersion:'26.13.1',javaOutput:raw,
     env:{},platform:'linux',root}).find(x=>x.id==='java_21');
   assert.equal(row.ok,expected);
 }
 const src=read('scripts/android-apk-builder.mjs');
 assert.match(src,/return version===21&&r\.status===0/);
});
test('Phase336: native Android source remains ready and legacy launcher never bypasses TypeScript/tests',()=>{
 const checks=inspectAndroidSource(root);
 assert.equal(checks.length,12);
 assert.deepEqual(checks.filter(x=>!x.ok),[]);
 const staged=read('BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd');
 const stages=['npm ci','npm run verify:toolchain','npm run lint','npm run build','npm run android:sync','npm run test:release-artifacts','npm test','android-apk-builder.mjs" --assemble-only'];
 let prev=-1;
 for(const step of stages){const at=staged.indexOf(step);assert.ok(at>prev,`Wrong/absent stage: ${step}`);prev=at;}
 assert.match(read('BUILD_ANDROID_APK_WINDOWS.cmd'),/BUILD_JGB_ANDROID_PHASE333_WINDOWS\.cmd/);
});

test('Phase336: Windows diagnostics keep complete TS log and gate APK build on PASS',()=>{
 const check=read('CHECK_JGB_PHASE336_WINDOWS.cmd');
 assert.match(check,/JGB_PHASE336_TypeScript_Errors\.txt/);
 assert.match(check,/phase333-android-readiness\.mjs/);
 assert.match(check,/npm run lint/);
 assert.match(check,/if not "%TS_STATUS%"=="0" goto :typescript_failed/);
 assert.match(read('BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd'),/BUILD_JGB_ANDROID_PHASE333_WINDOWS\.cmd/);
});
