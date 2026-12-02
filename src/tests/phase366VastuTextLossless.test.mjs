import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSurveyList,writeSurveyList,validateSurvey} from '../engine/vastuHouseSurveyEngine.ts';
import {collectBackupEntries,planLocalBackupRestore} from '../engine/backupStorageAdapter.ts';

const key='jgb_vastu_survey_v1_usr_textsafe';
const house=()=>({id:'house001',title:'मेरा घर',clientName:'ग्राहक',centerDescription:'केंद्र',
  centerConfirmed:true,northVerified:true,createdAt:'2026-11-16',updatedAt:'2026-11-16',placements:[]});
const place=()=>({id:'p1',floor:'भूतल',label:'दीर्घ परीक्षण',type:'toilet',angleDeg:45,
  method:'manual_8',northReference:'unspecified',notes:'मूल पाठ',savedAt:'2026-11-16'});
const rule=()=>({id:'rule1',label:'अनुमोदित नियम',type:'toilet',idealDir8Codes:['NE'],
  avoidDir8Codes:['S'],sourceTitle:'संदर्भ',ownerApproved:true});
const plan=()=>({floor:'भूतल',northUpBearingDeg:0,northReference:'true',verified:true,notes:'माप'});
const payload=(surveys)=>JSON.stringify({version:1,surveys});
function storage(seed=null){let raw=seed,writes=0;return {
  getItem(k){return k===key?raw:null},setItem(k,v){assert.equal(k,key);raw=v;writes++},
  get raw(){return raw},get writes(){return writes},get length(){return raw===null?0:1},key(i){return i===0&&raw!==null?key:null}
};}
function corruptIsNeverOverwritten(name,modified){
 test(`oversized ${name}: reader and subsequent edit/delete refuse the entire original`,()=>{
  const item=modified();const original=payload([item,house()]);const s=storage(original);
  assert.equal(validateSurvey(item),null,`validateSurvey must refuse ${name}`);
  assert.throws(()=>readSurveyList(s,key),/वास्तु/);
  assert.throws(()=>writeSurveyList(s,key,[house()]),/वास्तु/);
  assert.throws(()=>writeSurveyList(s,key,[]),/वास्तु/);
  assert.equal(s.raw,original);assert.equal(s.writes,0);
 });
}
const houseText=[
 ['house title',120,'title'],['client name',120,'clientName'],
 ['center description',300,'centerDescription'],['inspection date',60,'inspectionDate'],
 ['property type',80,'propertyType'],['inspector name',120,'inspectorName'],
 ['next review date',60,'nextReviewDate'],['created timestamp',60,'createdAt'],
 ['updated timestamp',60,'updatedAt'],['house id',80,'id']
];
for(const [name,max,field] of houseText){
 corruptIsNeverOverwritten(name,()=>({...house(),[field]:'क'.repeat(max+1)}));
}
const placeText=[
 ['placement id',80,'id'],['placement floor',60,'floor'],
 ['placement label',120,'label'],['placement notes',1000,'notes'],
 ['placement followup note',500,'followUpNote'],['placement timestamp',60,'savedAt']
];
for(const [name,max,field] of placeText){
 corruptIsNeverOverwritten(name,()=>({...house(),placements:[{...place(),[field]:'क'.repeat(max+1)}]}));
}
for(const [name,max,field] of [
 ['owner rule id',80,'id'],['owner rule label',120,'label'],['owner rule source',240,'sourceTitle']
]){
 corruptIsNeverOverwritten(name,()=>({...house(),ownerRules:[{...rule(),[field]:'क'.repeat(max+1)}]}));
}
for(const [name,max,field] of [['floor-plan floor',60,'floor'],['floor-plan notes',300,'notes']]){
 corruptIsNeverOverwritten(name,()=>({...house(),floorPlans:[{...plan(),[field]:'क'.repeat(max+1)}]}));
}

test('maximum permitted lengths preserve all Unicode characters and intentional whitespace across read -> write',()=>{
 const all={...house(),id:'H'.repeat(80),title:' क'+('द'.repeat(117))+' ',
  clientName:'ग'.repeat(120),centerDescription:'ब'.repeat(300),propertyType:'अ'.repeat(80),
  inspectorName:'य'.repeat(120),inspectionDate:'I'.repeat(60),nextReviewDate:'R'.repeat(60),
  createdAt:'C'.repeat(60),updatedAt:'U'.repeat(60),
  placements:[{...place(),id:'P'.repeat(80),floor:'म'.repeat(60),label:'ल'.repeat(120),
    notes:'न'.repeat(1000),followUpNote:'फ'.repeat(500),savedAt:'S'.repeat(60)}],
  ownerRules:[{...rule(),id:'Q'.repeat(80),label:'ज'.repeat(120),sourceTitle:'श'.repeat(240)}],
  floorPlans:[{...plan(),floor:'म'.repeat(60),notes:'ह'.repeat(300)}]};
 const s=storage();writeSurveyList(s,key,[all]);
 const normalized=readSurveyList(s,key)[0];
 assert.equal(normalized.title,all.title);
 assert.equal(normalized.placements[0].notes,all.placements[0].notes);
 assert.equal(normalized.ownerRules[0].sourceTitle,all.ownerRules[0].sourceTitle);
 assert.equal(normalized.floorPlans[0].notes,all.floorPlans[0].notes);
 writeSurveyList(s,key,[normalized]);
 assert.deepEqual(readSurveyList(s,key),[normalized]);
 assert.equal(readSurveyList(s,key)[0].title,all.title);
});

test('new overlimit item rejects write before creating or modifying any key',()=>{
 const s=storage(payload([house()]));const old=s.raw;
 assert.throws(()=>writeSurveyList(s,key,[{...house(),centerDescription:'द'.repeat(301)}]),/सर्वेक्षण/);
 assert.equal(s.raw,old);assert.equal(s.writes,0);
});

test('general backup must reject text that would be lost on next survey edit',()=>{
 const s=storage(payload([{...house(),placements:[{...place(),notes:'द'.repeat(1001)}]}]));
 assert.throws(()=>collectBackupEntries(s),/वास्तु/);
 assert.equal(s.writes,0);
});

test('encrypted backup restore planning refuses oversized survey fields rather than silently clipping',()=>{
 const s=storage();
 assert.throws(()=>planLocalBackupRestore(s,{[key]:payload([{...house(),inspectorName:'द'.repeat(121)}])},'merge'),/वास्तु/);
 assert.equal(s.writes,0);
});

test('UI JSON import cannot truncate a maximum-length house title when adding import suffix',()=>{
 const ui=readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/\$\{validated\.title\} \(आयात\)`\.slice\(/);
 assert.match(ui,/validated\.title\.length/);
 assert.match(ui,/validated\.title\.length \+ ' \(आयात\)'\.length <= 120/);
});

test('required titles consisting only of whitespace are refused and optional non-text values fail closed',()=>{
 assert.equal(validateSurvey({...house(),title:'    '}),null);
 assert.equal(validateSurvey({...house(),clientName:123}),null);
 assert.equal(validateSurvey({...house(),placements:[{...place(),notes:123}]}),null);
});
