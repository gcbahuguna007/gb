import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as queue from '../engine/cloudPendingDeletionQueue.ts';
import * as localDeletion from '../engine/localKundliDeletionGuard.ts';
import * as identity from '../engine/cloudSyncIdentityPolicy.ts';
import * as conflict from '../engine/cloudKundliConflictPolicy.ts';

const require = createRequire(import.meta.url);
let ts;
for (const candidate of ['typescript-compiler-api','typescript',process.env.JGB_TS_COMPILER_PATH].filter(Boolean)) {
  try { const compiler=require(candidate); if (/^5\./.test(compiler.version)) { ts=compiler; break; } } catch {}
}
if (!ts) throw new Error('TypeScript 5.8 or 5.9 compiler required');
const compile = (file) => ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const cloudCode=compile('../engine/cloudSyncEngine.ts');
const localCode=compile('../engine/kundliStorageEngine.ts');
const firebaseA={uid:'uid_phase356_a',email:'phase356.a@example.com',emailVerified:true,displayName:'A'};
const firebaseB={uid:'uid_phase356_b',email:'phase356.b@example.com',emailVerified:true,displayName:'B'};
const localA={id:'owner_phase356_a',email:firebaseA.email};
const localB={id:'owner_phase356_b',email:firebaseB.email};
function storageMock(){
  const data=new Map();
  return {data,get length(){return data.size;},key:i=>[...data.keys()][i]??null,
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k),clear:()=>data.clear()};
}
function chart(id='chart1'){
  return {id,userId:localA.id,personName:'Confidential Person',birthDate:'2002-01-02',birthTime:'12:15',
    city:{name:'Delhi',hindiName:'दिल्ली',district:'Delhi',districtHindi:'दिल्ली',state:'Delhi',stateHindi:'दिल्ली',country:'India',countryHindi:'भारत',latitude:28.6,longitude:77.2,timezoneId:'Asia/Kolkata',timezone:5.5},
    coordinates:{latitude:28.6,longitude:77.2},timezoneId:'Asia/Kolkata',timezoneOffset:5.5,
    ayanamsha:'Lahiri',calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean',defaultDivision:1},
    notes:'Private note',createdAt:'2026-11-15T00:00:00.000Z',updatedAt:'2026-11-16T10:00:00.000Z',savedAt:'2026-11-16T10:00:00.000Z',schemaVersion:2};
}
function harness({store=storageMock(),remote=new Map()}={}){
  globalThis.localStorage=store;
  const state={current:firebaseA,active:localA,records:[], remote,writes:[],
    offline:false,whenRead:null,whenCommitted:null, snapshots:null, hooks:null,
    failLocalWrite:false, idbRemoved:[], loginCalls:0};
  const fbAuth={get currentUser(){return state.current;},set currentUser(v){state.current=v;}};
  const firestore={
    collection:(_db,...path)=>({path}),doc:(_db,...path)=>({path}),where:()=>({}),
    query:ref=>ref,serverTimestamp:()=> 'SERVER_TIMESTAMP',
    getDoc:async()=>({exists:()=>false,data:()=>null}),
    getDocs:async()=>({size:state.remote.size,docs:[...state.remote.values()].map(row=>({data:()=>row}))}),
    getDocFromServer:async(ref)=>{const row=state.remote.get(ref.path.at(-1));return {exists:()=>!!row,data:()=>row};},
    setDoc:async(ref,payload)=>state.writes.push({op:'setDoc',ref,payload}),
    updateDoc:async(ref,payload)=>state.writes.push({op:'updateDoc',ref,payload}),
    runTransaction:async(_db,callback)=>{
      if(state.offline) throw new Error('NETWORK_OFFLINE');
      const txn={get:async(ref)=>{
        if(state.whenRead) await state.whenRead();
        const row=state.remote.get(ref.path.at(-1));return {exists:()=>!!row,data:()=>row};
      },set:(ref,payload)=>{
        state.writes.push({op:'tx-set',ref,payload});
        state.remote.set(ref.path.at(-1),payload);
      },update:(ref,payload)=>{
        state.writes.push({op:'tx-update',ref,payload});
        state.remote.set(ref.path.at(-1),{...state.remote.get(ref.path.at(-1)),...payload});
      }};
      return callback(txn);
    },
    onSnapshot:(_q,cb)=>{state.snapshots=cb;return ()=>{state.snapshots=null;}}
  };
  const auth={getActiveUser:()=>state.active,getAuthenticationState:()=>({isAuthenticated:true,userId:state.active?.id}),
    loginUserSecure:async(email)=>{state.loginCalls++;state.active=email===firebaseA.email?localA:localB;return {success:true,user:state.active};},
    registerUserSecure:async()=>({success:false}),updateUserProfile:()=>({success:true})};
  const sampleCity=chart().city;
  const localModules={
    './citiesData.ts':{OFFLINE_CITIES:[sampleCity],resolveAuthoritativeLocation:()=>sampleCity},
    './backupStorageAdapter.ts':{isBackupEligibleKey:()=>false},
    './authSystem.ts':auth,
    './dateOfBirthEngine.ts':{normalizeStoredBirthDateToIso:s=>s},
    './birthplaceHierarchyEngine.ts':{isValidBirthplaceLocation:()=>true},
    './astroTimeResolution.ts':{resolveBirthTimeUTC:()=>({status:'RESOLVED'})},
    './cloudPendingDeletionQueue.ts':queue,
    './localKundliDeletionGuard.ts':localDeletion,
    './indexedDbCacheEngine.ts':{
      cacheKundliToIndexedDb:async()=>{},removeKundliFromIndexedDb:async(id,owner)=>state.idbRemoved.push([id,owner]),
      getRecentlyViewedKundlisFromIndexedDb:async()=>[],getRecentlyViewedKundlisSync:()=>[]
    }
  };
  const localExports={};
  vm.runInNewContext(localCode,{exports:localExports,require:name=>{
    if (!(name in localModules))throw Error(`Missing local mock ${name}`);return localModules[name];
  },localStorage:store,window:{dispatchEvent:()=>{}},CustomEvent:class{},Date,console}, {filename:'local.phase356.cjs'});
  const cloudModules={
    'firebase/auth':{onAuthStateChanged:(_a,cb)=>{state.authCallback=cb;return()=>{};},
      signInWithPopup:async()=>({user:state.current}),signOut:async()=>{state.current=null;}},
    'firebase/firestore':firestore,
    '../firebase.ts':{auth:fbAuth,db:{},googleProvider:{},handleFirestoreError:()=>{},
      OperationType:{CREATE:'CREATE',UPDATE:'UPDATE',WRITE:'WRITE',GET:'GET',LIST:'LIST',DELETE:'DELETE'}},
    './authSystem.ts':auth,
    './kundliStorageEngine.ts':{
      getSavedKundlis:owner=>localExports.getSavedKundlis(owner),
      removeKundliRecordFromCloud:localExports.removeKundliRecordFromCloud,
      markConfirmedRemoteKundliDeletion:localExports.markConfirmedRemoteKundliDeletion,
      registerCloudSyncHooks:localExports.registerCloudSyncHooks,
      saveKundliRecord:localExports.saveKundliRecord,
    },
    './cloudKundliConflictPolicy.ts':conflict,
    './cloudSyncIdentityPolicy.ts':identity,
    './cloudPendingDeletionQueue.ts':queue,
    './citiesData.ts':{OFFLINE_CITIES:[]},
    './backgroundCloudPolicy.ts':{rememberCloudBackgroundResume:()=>{}}
  };
  const exports={};
  vm.runInNewContext(cloudCode,{exports,require:name=>{
    if (!(name in cloudModules))throw Error(`Missing cloud mock ${name}`);return cloudModules[name];
  },window:{localStorage:store},Date,console,TextEncoder,crypto:globalThis.crypto}, {filename:'cloud.phase356.cjs'});
  const key=localExports.getKundliStorageKeyForUser(localA.id);
  const setLocal=(rows)=>store.setItem(key,JSON.stringify(rows));
  const getLocal=()=>JSON.parse(store.getItem(key) || '[]');
  return {state,store,local:localExports,cloud:exports,setLocal,getLocal};
}



const snapshot = (changes, fromCache=false)=>({
  metadata:{fromCache},size:changes.length,
  docs:changes.map(change=>change.doc),docChanges:()=>changes,
});
const modified = (id,payload,hasPendingWrites=false)=>({
  type:'modified',doc:{id,data:()=>payload,metadata:{hasPendingWrites}},
});
const clone = (row)=>JSON.parse(JSON.stringify(row));

// Seed a verified, durable BASE. The existing online sync is the only
// authority allowed to write this metadata (not the test or a speculative UI).
async function establishBase(){
  const h=harness();
  const c=chart();
  h.setLocal([c]);
  await h.cloud.signInWithGoogleCloud();
  const key=`jyotish_cloud_revision_baseline_v1_${localA.id}/${firebaseA.uid}/${c.id}`;
  assert.equal(h.state.remote.get(c.id)?.notes,c.notes);
  assert.ok(h.store.getItem(key),'must persist the acknowledged baseline');
  return {...h,c,key};
}

test('Phase357: initial clean upload saves account-specific revision and SHA-256 without personal facts',async()=>{
  const h=await establishBase();
  const journal=JSON.parse(h.store.getItem(h.key));
  assert.equal(journal.remoteRevision,h.c.updatedAt);
  assert.match(journal.factDigest,/^[a-f0-9]{64}$/);
  assert.equal(journal.localOwnerId,localA.id);
  assert.equal(journal.firebaseUid,firebaseA.uid);
  for(const pii of [h.c.personName,h.c.birthDate,h.c.birthTime,h.c.notes])
    assert.ok(!h.store.getItem(h.key).includes(pii),`journal leaked ${pii}`);
  assert.equal(h.local.auditLocalStorageKeys().unrecognizedKeys.length,0);
});

test('Phase357: other-device modified snapshot replaces a locally UNCHANGED version without conflict',async()=>{
  const h=await establishBase();
  const old=h.state.remote.get(h.c.id);
  const fresh={...old,notes:'Edit on device B',clientUpdatedAt:'2026-11-16T11:00:00.000Z'};
  h.state.remote.set(h.c.id,fresh);
  h.state.snapshots(snapshot([modified(h.c.id,fresh)]));
  assert.equal(h.getLocal()[0]?.notes,fresh.notes);
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
  assert.equal(JSON.parse(h.store.getItem(h.key)).remoteRevision,fresh.clientUpdatedAt);
  assert.equal(h.state.writes.filter(x=>x.op==='tx-update').length,0);
});

test('Phase357: after app restart and device-B update, startup upload-first sync pulls instead of conflicting',async()=>{
  const first=await establishBase();
  const remote={...first.state.remote.get(first.c.id),notes:'B while A offline',clientUpdatedAt:'2026-11-16T11:01:00.000Z'};
  first.state.remote.set(first.c.id,remote);
  const restarted=harness({store:first.store,remote:first.state.remote});
  await restarted.cloud.signInWithGoogleCloud();
  assert.equal(restarted.getLocal()[0]?.notes,remote.notes);
  assert.equal(restarted.cloud.getCloudSyncState().conflictedKundliCount,0);
  assert.equal(JSON.parse(restarted.store.getItem(first.key)).remoteRevision,remote.clientUpdatedAt);
  assert.equal(restarted.state.writes.filter(x=>x.op==='tx-update').length,0);
});

test('Phase357: local-only edit after restart uploads safely even if timestamp is older than server clock',async()=>{
  const first=await establishBase();
  const h=harness({store:first.store,remote:first.state.remote});
  const old=h.getLocal()[0];
  h.setLocal([{...old,notes:'Local offline edit',updatedAt:'2026-11-15T00:00:00.000Z'}]);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.state.remote.get(old.id)?.notes,'Local offline edit');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
  assert.equal(h.state.writes.filter(x=>x.op==='tx-update').length,1);
  assert.equal(JSON.parse(h.store.getItem(first.key)).factDigest,
    conflict.fingerprintCloudKundliSync(h.state.remote.get(old.id)));
});

test('Phase357: concurrent A and B changes remain a conflict and neither side is overwritten',async()=>{
  const first=await establishBase();
  const a={...first.c,notes:'A local notes',updatedAt:'2026-11-16T11:02:00.000Z'};
  const b={...first.state.remote.get(first.c.id),notes:'B remote notes',clientUpdatedAt:'2026-11-16T11:03:00.000Z'};
  first.setLocal([a]);first.state.remote.set(a.id,b);
  const h=harness({store:first.store,remote:first.state.remote});
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.getLocal()[0]?.notes,a.notes);
  assert.equal(h.state.remote.get(a.id).notes,b.notes);
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,1);
  assert.equal(h.state.writes.filter(x=>x.op==='tx-update').length,0);
});

test('Phase357: without a prior verified baseline, different local and remote remain conflicts',async()=>{
  const h=harness(),a=chart();
  h.setLocal([a]);
  const remote={...h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,a),notes:'other user note'};
  h.state.remote.set(a.id,remote);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.getLocal()[0].notes,a.notes);
  assert.equal(h.state.remote.get(a.id).notes,remote.notes);
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,1);
});

test('Phase357: corrupted durable journal blocks remote or local overwrite',async()=>{
  const h=await establishBase();
  h.store.setItem(h.key,'BROKEN_JSON');
  h.setLocal([{...h.c,notes:'A local edit'}]);
  const b={...h.state.remote.get(h.c.id),notes:'B remote edit',clientUpdatedAt:'2026-11-16T11:04:00.000Z'};
  h.state.remote.set(h.c.id,b);
  await assert.rejects(h.cloud.syncAllLocalDataToCloud(),/journal/);
  assert.equal(h.state.remote.get(h.c.id)?.notes,b.notes);
  assert.equal(h.getLocal()[0]?.notes,'A local edit');
});

test('Phase357: cache-only and pending-write snapshots never overwrite a previously acknowledged chart',async()=>{
  const h=await establishBase();
  const b={...h.state.remote.get(h.c.id),notes:'B server update',clientUpdatedAt:'2026-11-16T11:05:00.000Z'};
  h.state.snapshots(snapshot([modified(h.c.id,b)],true));
  h.state.snapshots(snapshot([modified(h.c.id,b,true)]));
  assert.equal(h.getLocal()[0].notes,h.c.notes);
  assert.equal(JSON.parse(h.store.getItem(h.key)).remoteRevision,h.c.updatedAt);
  h.state.snapshots(snapshot([modified(h.c.id,b)]));
  assert.equal(h.getLocal()[0].notes,b.notes);
});

test('Phase357: remote update after offline LOCAL edit triggers snapshot conflict rather than automatic pull',async()=>{
  const h=await establishBase();
  h.setLocal([{...h.c,notes:'Private A edit'}]);
  const b={...h.state.remote.get(h.c.id),notes:'Private B edit',clientUpdatedAt:'2026-11-16T11:06:00.000Z'};
  h.state.snapshots(snapshot([modified(h.c.id,b)]));
  assert.equal(h.getLocal()[0].notes,'Private A edit');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,1);
});

test('Phase357: verified B owner cannot read A baseline as permission to push',async()=>{
  const first=await establishBase();
  const h=harness({store:first.store,remote:new Map()});
  h.state.current=firebaseB;
  h.state.active=localB;
  await assert.rejects(h.cloud.syncSingleKundliToCloud(first.c),/सुरक्षा कारणों से क्लाउड सिंक रोका गया/);
  assert.equal(h.state.writes.length,0);
});

test('Phase357: successive verified remote revisions advance the baseline without repeated conflicts', async()=>{
  const h=await establishBase();
  for(let index=1;index<=3;index++){
    const remote={...h.state.remote.get(h.c.id),notes:`device B edit ${index}`,
      clientUpdatedAt:`2026-11-16T11:1${index}:00.000Z`};
    h.state.remote.set(h.c.id,remote);
    h.state.snapshots(snapshot([modified(h.c.id,remote)]));
    assert.equal(h.getLocal()[0]?.notes,remote.notes);
    assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
    assert.equal(JSON.parse(h.store.getItem(h.key)).remoteRevision,remote.clientUpdatedAt);
  }
});

test('Phase357: after accepting another-device update, new LOCAL edit is uploaded against new baseline', async()=>{
  const h=await establishBase();
  const updated={...h.state.remote.get(h.c.id),notes:'B update',clientUpdatedAt:'2026-11-16T11:15:00.000Z'};
  h.state.remote.set(h.c.id,updated);
  h.state.snapshots(snapshot([modified(h.c.id,updated)]));
  assert.equal(h.getLocal()[0]?.notes,updated.notes);
  const next={...h.getLocal()[0],notes:'A later edit',updatedAt:'2026-11-16T11:16:00.000Z'};
  h.setLocal([next]);
  await h.cloud.syncAllLocalDataToCloud();
  assert.equal(h.state.remote.get(h.c.id).notes,'A later edit');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
  assert.equal(h.state.writes.filter(x=>x.op==='tx-update').length,1);
});

test('Phase357: remote-only Kundli is still imported after listener refactor and gains a persistent baseline', async()=>{
  const h=harness(), c=chart('remote_only_357');
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,remote);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.getLocal().length,0);
  h.state.snapshots(snapshot([{type:'added',doc:{id:c.id,data:()=>remote,metadata:{hasPendingWrites:false}}}]));
  assert.equal(h.getLocal().length,1);
  assert.equal(h.getLocal()[0].id,c.id);
  assert.equal(h.getLocal()[0].personName,c.personName);
  const key=`jyotish_cloud_revision_baseline_v1_${localA.id}/${firebaseA.uid}/${c.id}`;
  assert.equal(JSON.parse(h.store.getItem(key)).factDigest,conflict.fingerprintCloudKundliSync(remote));
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
});
