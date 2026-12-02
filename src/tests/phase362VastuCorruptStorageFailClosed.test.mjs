import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSurveyList,writeSurveyList,validateSurvey} from '../engine/vastuHouseSurveyEngine.ts';
import {collectBackupEntries,planLocalBackupRestore} from '../engine/backupStorageAdapter.ts';

const key='jgb_vastu_survey_v1_usr_safe';
const house=(id='h1')=>({id,title:'घर '+id,clientName:'',centerDescription:'',
 centerConfirmed:false,northVerified:false,createdAt:'2026-11-16T00:00:00Z',
 updatedAt:'2026-11-16T00:00:00Z',placements:[]});
const doc=(surveys,version=1)=>JSON.stringify({version,surveys});
function fake(seed={}) {
 const map=new Map(Object.entries(seed));let writes=0;
 return {getItem:k=>map.has(k)?map.get(k):null,
   setItem(k,v){writes++;map.set(k,v);},removeItem(k){map.delete(k)},
   get length(){return map.size},key:i=>[...map.keys()][i]??null,
   get writes(){return writes}};
}
const corruptCases=[
 ['empty-string',''],['truncated JSON','{"version":1,"surveys":['],
 ['not JSON','surveys'],['null','null'],['array-root','[]'],
 ['version missing','{"surveys":[]}'],['wrong version',doc([],2)],
 ['surveys missing','{"version":1}'],['wrong shape','{"version":1,"surveys":{}}'],
 ['31 records',doc(Array.from({length:31},(_,i)=>house('h'+i)))],
 ['invalid single record',doc([{id:'broken'}])],
 ['one valid and one invalid',doc([house(),{id:'bad'}])],
 ['duplicate ids',doc([house(),house()])],
 ['nonobject record',doc([house(),null])],
 ['bad placement',doc([{...house(),placements:[{id:'p',type:'toilet',angleDeg:-1}]}])],
 ['duplicate normalized ids',doc([house('a'.repeat(81)+'1'),house('a'.repeat(81)+'2')])],
 ['unsafe house image',doc([{...house(),floorPlanDataUrl:'javascript:1'}])],
 ['unsafe placement image',doc([{...house(),placements:[{
   id:'p1',floor:'भूतल',label:'कमरा',type:'toilet',angleDeg:0,
   method:'manual_8',northReference:'unspecified',photoDataUrl:'javascript:1'}]}])],
 ['unsafe floor-plan image',doc([{...house(),floorPlans:[{
   floor:'भूतल',northUpBearingDeg:0,northReference:'true',verified:false,imageDataUrl:'bad'}]}])],
];

test('missing survey key is truly empty and valid empty envelope is accepted',()=>{
 const s=fake();assert.deepEqual(readSurveyList(s,key),[]);
 writeSurveyList(s,key,[]);assert.deepEqual(readSurveyList(s,key),[]);
 assert.equal(JSON.parse(s.getItem(key)).version,1);
});

for(const [name,bad] of corruptCases){
 test(`existing ${name} must not look empty or be overwritten by create/edit/delete`,()=>{
  const s=fake({[key]:bad});
  assert.throws(()=>readSurveyList(s,key),/वास्तु/);
  for(const updated of [[],[house('new')]]) {
   assert.throws(()=>writeSurveyList(s,key,updated),/वास्तु/);
  }
  assert.equal(s.writes,0);
  assert.equal(s.getItem(key),bad);
 });
}

test('oversized existing payload cannot be replaced with an empty list',()=>{
 const bad='x'.repeat(6_000_001),s=fake({[key]:bad});
 assert.throws(()=>readSurveyList(s,key),/वास्तु/);
 assert.throws(()=>writeSurveyList(s,key,[]),/वास्तु/);
 assert.equal(s.getItem(key),bad);assert.equal(s.writes,0);
});

test('storage read exceptions never imply an empty collection',()=>{
 const s={getItem(){throw new Error('storage read blocked');},setItem(){throw new Error('must not write');}};
 assert.throws(()=>readSurveyList(s,key),/storage read blocked/);
 assert.throws(()=>writeSurveyList(s,key,[]),/storage read blocked/);
});

test('storage write failure leaves existing bytes unchanged',()=>{
 const existing=doc([house()]);const s={getItem:()=>existing,setItem:()=>{throw new Error('disk full')}};
 assert.throws(()=>writeSurveyList(s,key,[house('new')]),/disk full/);
 assert.equal(s.getItem(key),existing);
});

test('new malformed survey and duplicate house ids are rejected before mutation',()=>{
 const s=fake({[key]:doc([house()])});
 assert.throws(()=>writeSurveyList(s,key,[house(),{id:'bad'}]),/सर्वेक्षण/);
 assert.throws(()=>writeSurveyList(s,key,[house(),house()]),/ID/);
 assert.equal(s.writes,0);
 assert.equal(readSurveyList(s,key).length,1);
});

test('writer cannot persist a new record containing an invalid optional photo',()=>{
 const s=fake();
 assert.throws(()=>writeSurveyList(s,key,[{...house(),floorPlanDataUrl:'javascript:bad'}]),/वास्तु/);
 assert.equal(s.getItem(key),null);
 assert.equal(s.writes,0);
});

test('real multi-account Vastu storage stays isolated and readable',()=>{
 const ownerA=fake({[key]:doc([house('A')]),jgb_vastu_survey_v1_usr_b:'{broken'});
 writeSurveyList(ownerA,key,[house('A'),house('A2')]);
 assert.equal(readSurveyList(ownerA,key).length,2);
 assert.equal(ownerA.getItem('jgb_vastu_survey_v1_usr_b'),'{broken');
});

test('invalid local Vastu data is not silently included in a supposedly successful general backup',()=>{
 const s=fake({[key]:'{broken',jyotish_settings_theme:'dark'});
 assert.throws(()=>collectBackupEntries(s),/वास्तु/);
 assert.equal(s.getItem(key),'{broken');
});

test('general backup fails visibly for a stored corrupted optional floor-plan/photo field',()=>{
 const invalid=doc([{...house(),floorPlanDataUrl:'broken-photo'}]);
 const s=fake({[key]:invalid});
 assert.throws(()=>collectBackupEntries(s),/वास्तु/);
 assert.equal(s.getItem(key),invalid);
});

test('importing an encrypted backup with corrupted optional Vastu photo is not silently accepted',()=>{
 const invalid=doc([{...house(),floorPlanDataUrl:'broken-photo'}]);
 assert.throws(()=>planLocalBackupRestore(fake(),{[key]:invalid},'merge'),/वास्तु/);
});

test('merge restore leaves existing corrupt Vastu bytes unchanged for explicit recovery',()=>{
 const s=fake({[key]:'{broken'});
 const plan=planLocalBackupRestore(s,{[key]:doc([house()])},'merge');
 assert.equal(plan.preservedKeys,1);assert.equal(plan.changedKeys,0);
 assert.equal(s.getItem(key),'{broken');
});

test('UI does not quietly accept failed initial/account-switch reads and requires verified current storage before writes',()=>{
 const ui=readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
 assert.match(ui,/setStorageError\(message\)/);
 assert.match(ui,/if \(storageError\) throw/);
 assert.match(ui,/readSurveyList\(window\.localStorage, storageKey\)/);
 assert.match(ui,/role="alert"/);
 assert.match(ui,/JSON\.stringify\(diskSurveys\) !== JSON\.stringify\(surveys\)/);
});

test('legacy supported normal valid data round-trips without losing house or placements',()=>{
 const s=fake();const before={...house(),placements:[]};
 writeSurveyList(s,key,[before]);
 assert.deepEqual(readSurveyList(s,key),[validateSurvey(before)]);
 assert.equal(s.writes,1);
});
