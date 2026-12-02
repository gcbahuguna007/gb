import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { confirmedPdfBirthCity, isConfirmedPdfBirthCity } from '../engine/pdfBirthLocationSafety.ts';
import { createPdfExtraPointMemo } from '../engine/pdfExtraPointMemo.ts';

const city = Object.freeze({ name:'Mathura',hindiName:'मथुरा',state:'UP',country:'India',
  latitude:27.4924,longitude:77.6737,timezone:5.5,timezoneId:'Asia/Kolkata' });
const flags=(p,u)=>({extraPlanetsVisible:p,upagrahasVisible:u});
const code=(rel)=>readFileSync(new URL(rel,import.meta.url),'utf8');


function compiledOverlay(overrides={}) {
  const src = code('../engine/extraBodyPdfOverlay.ts');
  // Native Node 22+/24 type stripping keeps the test independent of npm packages.
  const compiled = stripTypeScriptTypes(src, { mode:'transform' })
    .replace(/^import \{([^}]+)\} from '([^']+)';$/gm, (_all, names, path) => `const {${names}} = require('${path}');`)
    .replace(/^export function (\w+)/gm, 'function $1')
    + '\nexports.calculatePdfVisibleExtraBodiesResult = calculatePdfVisibleExtraBodiesResult;'
    + '\nexports.assertCompletePdfExtraBodies = assertCompletePdfExtraBodies;';
  const state={computeCalls:0,fail:false,returned:[],warnings:[],badUtc:false};
  const imports={
    './lagnaExtrasEngine.ts': { calculateLagnaExtras:()=>{state.computeCalls++;if(state.fail)throw new Error('ephemeris unavailable');return {points:state.returned,warningsHindi:state.warnings};} },
    './lagnaExtrasPreferences.ts': { loadLagnaExtras:()=>({sunriseMethod:'hinduCenter',mandiMethod:'phaladeepika'}) },
    './extraBodyVisibility.ts': { expectedVisibleExtraBodyCount:({extraPlanetsVisible,upagrahasVisible})=>(extraPlanetsVisible?3:0)+(upagrahasVisible?2:0) },
    './extraPointPresentation.ts': { selectVerifiedPdfExtraPoints:(points,visibility)=>points.filter(p=>p.extraGroup==='outer'?visibility.extraPlanetsVisible:visibility.upagrahasVisible) },
    './timezoneEngine.ts': { localTimeToUtc:()=>state.badUtc?new Date(NaN):new Date('2020-01-01T10:00:00Z') },
    './pdfBirthLocationSafety.ts':{isConfirmedPdfBirthCity},
  };
  const ctx={exports:{},require:(path)=>{if(!(path in imports))throw Error(`Unexpected import ${path}`);return imports[path];},Date,Intl,Number,Error};
  vm.runInNewContext(compiled,ctx,{filename:'extraBodyPdfOverlay.transpiled.cjs'});
  return {api:ctx.exports,state};
}
const report=()=>({birthDetails:{city,birthDate:'2020-01-01',birthTime:'15:30',ayanamsha:'Lahiri',ascendant:{}},planets:[]});

test('phase465 only explicitly supplied valid coordinate city is accepted',()=>{
  assert.equal(confirmedPdfBirthCity(city),city);
  assert.equal(confirmedPdfBirthCity(undefined),null);
  assert.equal(confirmedPdfBirthCity(null),null);
  assert.equal(confirmedPdfBirthCity({...city,latitude:100}),null);
  assert.equal(confirmedPdfBirthCity({...city,longitude:NaN}),null);
  assert.equal(confirmedPdfBirthCity({...city,timezoneId:'Bad/Timezone'}),null);
  assert.equal(confirmedPdfBirthCity({...city,timezone:Infinity}),null);
});

test('phase465 reported birthplace overrides any stale selected city; corrupt report location fails closed',()=>{
  const other={...city,name:'Haridwar',latitude:29.9457,longitude:78.1642};
  assert.equal(confirmedPdfBirthCity(other,city),city);
  assert.equal(confirmedPdfBirthCity(other,null),null);
});

test('phase465 PDF Studio cannot substitute a default/offline city',()=>{
  const src=code('../components/AdminPDFStudio.tsx');
  assert.match(src,/data-testid="pdf-birthplace-required"/);
  assert.match(src,/confirmedPdfBirthCity\(/);
  assert.match(src,/return <AdminPDFStudioReady \{\.\.\.props\} city=\{confirmedCity\}/);
  assert.doesNotMatch(src,/cityName \|\| 'Ludhiana'|OFFLINE_CITIES\[0\]/);
});

test('phase465 OFF/OFF computes zero points without touching ephemeris',()=>{
  const {api,state}=compiledOverlay();
  const result=api.calculatePdfVisibleExtraBodiesResult(report(),flags(false,false));
  assert.equal(result.status,'disabled');
  assert.equal(result.points.length,0);
  assert.equal(state.computeCalls,0);
});

test('phase465 missing/corrupt birthplace is explicit invalid-input, never a default coordinate',()=>{
  const {api,state}=compiledOverlay();
  const invalid=report();invalid.birthDetails.city={...city,latitude:999};
  const result=api.calculatePdfVisibleExtraBodiesResult(invalid,flags(true,false));
  assert.equal(result.status,'invalid-input');
  assert.match(result.warningsHindi.join(' '),/जन्मस्थान/);
  assert.equal(state.computeCalls,0);
  assert.throws(()=>api.assertCompletePdfExtraBodies(result.points,flags(true,false),result.warningsHindi),/PDF.*अपूर्ण/);
});

test('phase465 invalid UTC conversion is explicit, not silently omitted',()=>{
  const {api,state}=compiledOverlay();state.badUtc=true;
  const result=api.calculatePdfVisibleExtraBodiesResult(report(),flags(true,false));
  assert.equal(result.status,'invalid-input');
  assert.equal(state.computeCalls,0);
  assert.match(result.warningsHindi.join(' '),/UTC/);
});

test('phase465 ephemeris exception produces visible failure reason and export guard rejects',()=>{
  const {api,state}=compiledOverlay();state.fail=true;
  const result=api.calculatePdfVisibleExtraBodiesResult(report(),flags(false,true));
  assert.equal(result.status,'failed');
  assert.match(result.warningsHindi[0],/ephemeris unavailable/);
  assert.throws(()=>api.assertCompletePdfExtraBodies(result.points,flags(false,true),result.warningsHindi),/ephemeris unavailable/);
});

test('phase465 partial 3/5 available positions are not silently declared complete',()=>{
  const {api,state}=compiledOverlay();state.returned=[{id:'uranus',extraGroup:'outer'}];
  const result=api.calculatePdfVisibleExtraBodiesResult(report(),flags(true,true));
  assert.equal(result.status,'partial');
  assert.equal(result.points.length,1);
  assert.match(result.warningsHindi.join(' '),/5.*1/);
  assert.throws(()=>api.assertCompletePdfExtraBodies(result.points,flags(true,true),result.warningsHindi),/1\/5/);
});

test('phase465 full results pass all four state combinations',()=>{
  const {api,state}=compiledOverlay();
  state.returned=[{id:'uranus',extraGroup:'outer'},{id:'neptune',extraGroup:'outer'},
    {id:'pluto',extraGroup:'outer'},{id:'gulika',extraGroup:'upagraha'},{id:'mandi',extraGroup:'upagraha'}];
  for(const [p,u,expected] of [[false,false,0],[true,false,3],[false,true,2],[true,true,5]]){
    const visible=flags(p,u),result=api.calculatePdfVisibleExtraBodiesResult(report(),visible);
    assert.equal(result.points.length,expected);
    assert.doesNotThrow(()=>api.assertCompletePdfExtraBodies(result.points,visible,result.warningsHindi));
  }
});

test('phase465 cached nested PDF coordinates cannot be mutated through returned object',()=>{
  const memo=createPdfExtraPointMemo(), report={};let calls=0;
  const original={longitude:12.5,outerMotionStatus:{speed:4,proof:{value:3}}};
  const first=memo.get(report,'p:on',1,()=>{calls++;return [original]});
  first[0].longitude=25.7;first[0].outerMotionStatus.proof.value=99;
  const second=memo.get(report,'p:on',1,()=>{calls++;return [original]});
  assert.equal(calls,1);
  assert.equal(second[0].longitude,12.5);
  assert.equal(second[0].outerMotionStatus.proof.value,3);
  assert.equal(original.outerMotionStatus.proof.value,3);
  const third=memo.get(report,'p:on',1,()=>{calls++;return [original]});
  assert.equal(third[0].longitude,12.5);
});

test('phase465 incomplete PDF memo results are retried; different report/key misses',()=>{
  const memo=createPdfExtraPointMemo();const one={};let count=0;
  memo.get(one,'on',3,()=>{count++;return [{longitude:10}];});
  memo.get(one,'on',3,()=>{count++;return [{longitude:11}];});
  assert.equal(count,2);
  memo.get(one,'on',1,()=>{count++;return [{longitude:11}];});
  memo.get(one,'on',1,()=>{count++;return [{longitude:14}];});
  assert.equal(count,3);
  memo.get({},'on',1,()=>{count++;return [{longitude:14}];});
  memo.get(one,'off',1,()=>{count++;return [{longitude:14}];});
  assert.equal(count,5);
});

test('phase465 all export paths require complete extras and show failure in studio',()=>{
  const studio=code('../components/AdminPDFStudio.tsx');
  assert.match(studio,/data-testid="pdf-extra-calculation-warning"/);
  assert.match(studio,/assertCompletePdfExtraBodies\(result\.points, current\.visibility/);
  assert.match(studio,/assertCompletePdfExtraBodies\(initialExtras\.points, initial\.visibility/);
  assert.match(studio,/calculatePdfVisibleExtraBodiesResult\(reportPayload/);
  assert.match(studio,/checkCurrentPrintExtrasRef\.current\(\)/);
  assert.match(studio,/data-testid="pdf-direct-print-blocked"/);
  assert.match(studio,/data-pdf-print-unsafe/);
});
