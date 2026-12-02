/** Phase365: run the actual Cloud payload serializer with Firestore/auth mocks.
 * A stored Kundli must never be truncated, normalized or clamped silently. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as conflict from '../engine/cloudKundliConflictPolicy.ts';
import * as identity from '../engine/cloudSyncIdentityPolicy.ts';
import * as queue from '../engine/cloudPendingDeletionQueue.ts';
const require=createRequire(import.meta.url);
const ts=require(process.env.JGB_TS_COMPILER_PATH||'/usr/local/slides_js/node_modules/typescript');
const cjs=ts.transpileModule(readFileSync(new URL('../engine/cloudSyncEngine.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const firebase={uid:'uid_phase365',email:'phase365@example.com',emailVerified:true,displayName:'Test User'};
const owner={id:'owner_phase365',email:firebase.email,loginName:'Test User'};
const chart=()=>({id:'chart_phase365',userId:owner.id,schemaVersion:2,
  personName:'श्रीमती वैदिक कुंडली',birthDate:'2002-08-30',birthTime:'10:20',
  city:{name:'Haridwar',state:'Uttarakhand',country:'India',latitude:29.95,longitude:78.17,timezoneId:'Asia/Kolkata',timezone:5.5},
  coordinates:{latitude:29.95,longitude:78.17},timezoneId:'Asia/Kolkata',timezoneOffset:5.5,
  ayanamsha:'Lahiri',calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean',defaultDivision:1},
  notes:'महत्त्वपूर्ण जन्म टिप्पणी',createdAt:'2026-11-15T08:00:00Z',updatedAt:'2026-11-16T08:00:00Z',savedAt:'2026-11-16T08:00:00Z'});
const storage=()=>{const data=new Map();return{data,get length(){return data.size;},key:i=>[...data.keys()][i]??null,
  getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
function harness(){
  const store=storage();globalThis.localStorage=store;
  const state={rows:[],writes:[],remote:new Map(),current:firebase,local:owner,listener:null};
  const auth={get currentUser(){return state.current;},set currentUser(v){state.current=v;}};
  const db={};
  const firestore={
    collection:(_db,...path)=>({path}),doc:(_db,...path)=>({path}),where:()=>({}),query:r=>r,
    serverTimestamp:()=> 'SERVER_TIME',
    getDoc:async()=>({exists:()=>false,data:()=>null}),
    getDocFromServer:async(ref)=>({exists:()=>state.remote.has(ref.path.join('/')),data:()=>state.remote.get(ref.path.join('/'))}),
    getDocs:async()=>({size:0,docs:[]}),
    runTransaction:async(_db,callback)=>callback({
      get:async(ref)=>({exists:()=>state.remote.has(ref.path.join('/')),data:()=>state.remote.get(ref.path.join('/'))}),
      set:(ref,payload)=>{state.writes.push({op:'tx-set',path:ref.path.join('/'),payload});state.remote.set(ref.path.join('/'),payload);},
      update:(ref,payload)=>{state.writes.push({op:'tx-update',path:ref.path.join('/'),payload});state.remote.set(ref.path.join('/'),payload);}
    }),
    setDoc:async(ref,payload)=>{state.writes.push({op:'set',path:ref.path.join('/'),payload});state.remote.set(ref.path.join('/'),payload);},
    updateDoc:async(ref,payload)=>{state.writes.push({op:'update',path:ref.path.join('/'),payload});state.remote.set(ref.path.join('/'),payload);},
    onSnapshot:()=>()=>{}
  };
  const authModule={getActiveUser:()=>state.local,loginUserSecure:async()=>({success:true,user:state.local}),
    registerUserSecure:async()=>({success:false}),updateUserProfile:()=>({success:true})};
  const modules={
    'firebase/auth':{onAuthStateChanged:(_a,listener)=>{state.listener=listener;return()=>{};},
      signInWithPopup:async()=>({user:state.current}),signOut:async()=>{state.current=null;}},
    'firebase/firestore':firestore,
    '../firebase.ts':{auth,db,googleProvider:{},handleFirestoreError:()=>{},OperationType:{WRITE:'WRITE',LIST:'LIST'}},
    './authSystem.ts':authModule,
    './kundliStorageEngine.ts':{getSavedKundlis:()=>state.rows,saveKundliRecord:()=>({success:true}),
      removeKundliRecordFromCloud:()=>({success:true}),markConfirmedRemoteKundliDeletion:()=>true,
      registerCloudSyncHooks:()=>{}},
    './citiesData.ts':{OFFLINE_CITIES:[]},
    './cloudKundliConflictPolicy.ts':conflict,
    './cloudSyncIdentityPolicy.ts':identity,
    './cloudPendingDeletionQueue.ts':queue,
    './backgroundCloudPolicy.ts':{rememberCloudBackgroundResume:()=>{}}
  };
  const exports={};
  vm.runInNewContext(cjs,{exports,require:name=>{if(!(name in modules))throw Error(`Missing stub ${name}`);return modules[name];},
    window:{localStorage:store},Date,console,TextEncoder,crypto:globalThis.crypto});
  return {engine:exports,state,store};
}
const payload = c=>harness().engine.buildValidatedCloudKundliPayload(firebase.uid,c);

test('valid Kundli retains all provided name, locale, notes and time facts unmodified',()=>{
  const item=chart();const result=payload(item);
  assert.equal(result.personName,item.personName);
  assert.equal(result.cityName,item.city.name);
  assert.equal(result.notes,item.notes);
  assert.equal(result.clientUpdatedAt,item.updatedAt);
  assert.equal(result.latitude,item.coordinates.latitude);
  assert.equal(result.timezoneOffset,item.timezoneOffset);
});

test('Firestore limits are inclusive and never cut the last code unit',()=>{
  const c=chart();c.personName='क'.repeat(120);c.city.name='X'.repeat(160);
  c.city.state='Y'.repeat(120);c.city.country='Z'.repeat(120);
  c.timezoneId='T'.repeat(80);c.notes='न'.repeat(2000);
  const r=payload(c);assert.equal(r.personName,c.personName);assert.equal(r.cityName,c.city.name);
  assert.equal(r.notes,c.notes);assert.equal(r.timezoneId,c.timezoneId);
});

const longCases=[
  ['personName','जातक के नाम',c=>{c.personName='x'.repeat(121);} ],
  ['birthDate','जन्मतिथि',c=>{c.birthDate='x'.repeat(21);} ],
  ['birthTime','जन्मसमय',c=>{c.birthTime='x'.repeat(17);} ],
  ['cityName','जन्मस्थान',c=>{c.city.name='x'.repeat(161);} ],
  ['stateName','राज्य',c=>{c.city.state='x'.repeat(121);} ],
  ['countryName','देश',c=>{c.city.country='x'.repeat(121);} ],
  ['timezoneId','timezone ID',c=>{c.timezoneId='x'.repeat(81);} ],
  ['notes','नोट',c=>{c.notes='x'.repeat(2001);} ],
  ['updatedAt','अपडेट समय',c=>{c.updatedAt='x'.repeat(65);} ],
];
for(const [key,label,change] of longCases){
  test(`oversized ${key} is rejected instead of silently truncating`,()=>{
    const c=chart();change(c);const original=structuredClone(c);
    assert.throws(()=>payload(c),new RegExp(label));
    assert.deepEqual(c,original,'local record remains unchanged');
  });
}

test('leading/trailing whitespace is preserved for valid names, not silently trimmed',()=>{
  const c=chart();c.personName='  Test Name  ';c.city.name=' City  ';
  const r=payload(c);assert.equal(r.personName,c.personName);assert.equal(r.cityName,c.city.name);
});
test('missing person or birth facts are not replaced by invented defaults',()=>{
  for(const edit of [c=>{c.personName='';},c=>{c.birthDate='';},c=>{c.birthTime='';},c=>{c.city.name='';c.city.hindiName='';}]){
    const c=chart();edit(c);assert.throws(()=>payload(c));
  }
});
test('invalid coordinates are not silently clamped or replaced by Ujjain defaults',()=>{
  for(const edit of [c=>{c.coordinates.latitude=91;},c=>{c.coordinates.longitude=-181;},
    c=>{c.coordinates.latitude=NaN;},c=>{c.coordinates.latitude='45';},
    c=>{delete c.coordinates.latitude;delete c.city.latitude;}]){
      const c=chart();edit(c);assert.throws(()=>payload(c),/latitude|longitude/);
    }
});
test('out-of-range timezone offsets are rejected instead of clamped',()=>{
  const c=chart();c.timezoneOffset=14.5;assert.throws(()=>payload(c),/timezone offset/);
});
test('explicit invalid ayanamsha, house-system and node-type are rejected',()=>{
  for(const edit of [c=>{c.ayanamsha='Unexpected';},c=>{c.calculationSettings.houseSystem='Unknown';},
    c=>{c.calculationSettings.nodeType='Unknown';}]){
      const c=chart();edit(c);assert.throws(()=>payload(c),/अयनांश|भाव-पद्धति|राहु-केतु/);
  }
});
test('invalid explicit timezone ID cannot silently fall back to Asia/Kolkata',()=>{
  const c=chart();c.timezoneId='';assert.throws(()=>payload(c),/timezone ID/);
});
test('explicit null optional value is rejected instead of coerced into a default',()=>{
  const c=chart();c.city.country=null;assert.throws(()=>payload(c),/देश/);
});
test('legacy missing optional schema fields keep existing defaults without editing local data',()=>{
  const c=chart();delete c.city.country;delete c.timezoneId;delete c.city.timezoneId;
  delete c.ayanamsha;delete c.calculationSettings.houseSystem;delete c.calculationSettings.nodeType;
  const r=payload(c);assert.equal(r.countryName,'India');assert.equal(r.timezoneId,'Asia/Kolkata');
  assert.equal(r.ayanamsha,'Lahiri');assert.equal(r.houseSystem,'WholeSign');assert.equal(r.nodeType,'Mean');
});
test('Cloud write aborts on invalid name: no partial Kundli document written, local bytes preserved',async()=>{
  const h=harness();const c=chart();c.personName='A'.repeat(121);h.state.rows=[c];
  const before=JSON.stringify(h.state.rows);
  await assert.rejects(h.engine.signInWithGoogleCloud(),/जातक के नाम/);
  assert.equal(h.state.writes.filter(w=>w.path.includes('/kundlis/')).length,0);
  assert.equal(JSON.stringify(h.state.rows),before);
  assert.match(h.engine.getCloudSyncState().errorMessage,/जातक के नाम/);
});
