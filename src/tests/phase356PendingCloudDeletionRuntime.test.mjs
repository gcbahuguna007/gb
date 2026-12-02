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
function harness(){
  const store=storageMock();
  globalThis.localStorage=store;
  const state={current:firebaseA,active:localA,records:[], remote:new Map(),writes:[],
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

test('Phase356: sync SHA-256 equals asynchronous WebCrypto digest including Unicode and multi-block bytes',async()=>{
  const {cloud}=harness();
  const base=cloud.buildValidatedCloudKundliPayload(firebaseA.uid,chart());
  for(const suffix of ['','ज्योतिष','abc'.repeat(300),'📜🌐'.repeat(80)]){
    const payload={...base,notes:suffix};
    assert.equal(conflict.fingerprintCloudKundliSync(payload),await conflict.fingerprintCloudKundli(payload));
  }
});

test('Phase356: offline deletion persists before local removal without retaining birth facts or notes',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const result=h.local.deleteKundliRecord(c.id);
  assert.equal(result.success,true);
  assert.equal(h.getLocal().length,0);
  const entries=queue.listPendingCloudDeletions(localA.id,firebaseA.uid);
  assert.equal(entries.length,1);
  assert.equal(entries[0].id,c.id);
  const raw=h.store.getItem(`jyotish_pending_cloud_deletes_v1_${localA.id}/${c.id}`);
  for(const secret of [c.personName,c.birthDate,c.birthTime,c.notes,'28.6','77.2']) assert.ok(!raw.includes(secret),`PII leaked: ${secret}`);
});

test('Phase356: local write failure keeps the chart and does not leave an actionable delete intent',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const original=h.store.setItem;
  h.store.setItem=(key,value)=>{if(key===h.local.getKundliStorageKeyForUser(localA.id))throw Error('QUOTA');original(key,value);};
  assert.equal(h.local.deleteKundliRecord(c.id).success,false);
  assert.equal(h.getLocal().length,1);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,0);
});

test('Phase356: network failure preserves pending deletion and later reconnect commits tombstone exactly once',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,{...remote,createdAt:'OLD',updatedAt:'OLD'});
  assert.equal(h.local.deleteKundliRecord(c.id).success,true);
  h.state.offline=true;
  await assert.rejects(h.cloud.signInWithGoogleCloud(),/NETWORK_OFFLINE/);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
  assert.equal(h.state.remote.get(c.id).deletedAt,undefined);
  h.state.offline=false;
  await h.cloud.syncAllLocalDataToCloud();
  const tombstone=h.state.remote.get(c.id);
  assert.equal(tombstone.deletedAt,'SERVER_TIMESTAMP');
  assert.equal(tombstone.deletedDigest,conflict.fingerprintCloudKundliSync(remote));
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,0);
  assert.equal(h.state.writes.filter(row=>row.op==='tx-set'&&row.ref.path.at(-1)===c.id).length,1);
  await h.cloud.syncAllLocalDataToCloud();
  assert.equal(h.state.writes.filter(row=>row.op==='tx-set'&&row.ref.path.at(-1)===c.id).length,1);
});

test('Phase356: remote absent also creates durable tombstone before clearing intent',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  assert.equal(h.local.deleteKundliRecord(c.id).success,true);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.state.remote.get(c.id).deletedAt,'SERVER_TIMESTAMP');
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,0);
});

test('Phase356: changed remote never erased, pending stays and listeners cannot import',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,{...remote,notes:'CHANGED',createdAt:'OLD',updatedAt:'OLD'});
  assert.equal(h.local.deleteKundliRecord(c.id).success,true);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.state.remote.get(c.id).deletedAt,undefined);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
  h.state.snapshots({metadata:{fromCache:false},size:1,docs:[{data:()=>h.state.remote.get(c.id)}],docChanges:()=>[
    {type:'added',doc:{id:c.id,data:()=>h.state.remote.get(c.id),metadata:{hasPendingWrites:false}}}
  ]});
  assert.equal(h.getLocal().length,0,'pending deletion cannot resurrect locally');
});

test('Phase356: crash after queue write but before local removal cannot delete remotely',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  queue.preparePendingCloudDeletion(localA.id,c);
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,{...remote,createdAt:'OLD'});
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.state.remote.get(c.id).deletedAt,undefined);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
  assert.equal(h.getLocal().length,1);
});

test('Phase356: wrong Google UID and wrong owner cannot acknowledge A journal',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  assert.throws(()=>queue.listPendingCloudDeletions(localA.id,firebaseB.uid),/गलत Google खाते/);
  assert.throws(()=>queue.rememberVerifiedCloudAccountLink(localA.id,firebaseB.uid,firebaseB.email),/दूसरे Google खाते/);
  const item=queue.listPendingCloudDeletions(localA.id,firebaseA.uid)[0];
  assert.throws(()=>queue.acknowledgePendingCloudDeletion({...item,nonce:'forged'}),/बदल गई/);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: malformed pending journal blocks local reuse, cloud sync and cannot be overwritten silently',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.store.setItem(`jyotish_pending_cloud_deletes_v1_${localA.id}/${c.id}`,'INVALID');
  h.setLocal([c]);
  assert.equal(h.local.deleteKundliRecord(c.id).success,false);
  assert.equal(h.getLocal().length,1);
  await assert.rejects(h.cloud.signInWithGoogleCloud(),/Pending cloud deletions/);
  assert.equal(h.getLocal().length,1);
});

test('Phase356: tombstone with matching digest finishes old pending intent without a new cloud write',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  const pending=queue.listPendingCloudDeletions(localA.id,firebaseA.uid)[0];
  h.state.remote.set(c.id,{id:c.id,ownerUid:firebaseA.uid,deletedDigest:pending.deletedDigest,deletedAt:'SERVER_TIMESTAMP'});
  await h.cloud.signInWithGoogleCloud();
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,0);
  assert.equal(h.state.writes.filter(row=>row.op==='tx-set'&&row.ref.path.at(-1)===c.id).length,0);
});

test('Phase356: two different record deletes use independent atomic keys and neither intent disappears',()=>{
  const h=harness(),a=chart('first'),b=chart('second');
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([a,b]);
  assert.equal(h.local.deleteKundliRecord(a.id).success,true);
  assert.equal(h.local.deleteKundliRecord(b.id).success,true);
  const entries=queue.listPendingCloudDeletions(localA.id,firebaseA.uid);
  assert.deepEqual(entries.map(e=>e.id).sort(),['first','second']);
  assert.equal(h.store.data.has(`jyotish_pending_cloud_deletes_v1_${localA.id}/${a.id}`),true);
  assert.equal(h.store.data.has(`jyotish_pending_cloud_deletes_v1_${localA.id}/${b.id}`),true);
  queue.acknowledgePendingCloudDeletion(entries[0]);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: crash after journaling before local removal can be completed by explicit retry',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const initial=queue.preparePendingCloudDeletion(localA.id,c);
  assert.equal(initial.created,true);
  const result=h.local.deleteKundliRecord(c.id);
  assert.equal(result.success,true);
  assert.equal(h.getLocal().length,0);
  const next=queue.listPendingCloudDeletions(localA.id,firebaseA.uid);
  assert.equal(next.length,1);
  assert.equal(next[0].nonce,initial.entry.nonce);
});

test('Phase356: a queued ID cannot be recreated through normal local save',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  assert.equal(h.local.deleteKundliRecord(c.id).success,true);
  const attempt=h.local.saveKundliRecord(c);
  assert.equal(attempt.success,false);
  assert.match(attempt.error,/cloud deletion लंबित/);
});

test('Phase356: delayed cloud transaction refuses deletion if local chart reappeared during server read',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,{...remote,createdAt:'OLD'});
  h.state.whenRead=async()=>{h.setLocal([c]);};
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.state.remote.get(c.id).deletedAt,undefined);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: cloud identity switch during pending replay never deletes A using B session',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  const remote=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.remote.set(c.id,{...remote,createdAt:'OLD'});
  h.state.whenRead=async()=>{h.state.current=firebaseB;h.state.active=localB;};
  await assert.rejects(h.cloud.signInWithGoogleCloud(),/सुरक्षा कारणों से क्लाउड सिंक रोका गया/);
  assert.equal(h.state.remote.get(c.id).deletedAt,undefined);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: outdated cached Firestore data cannot re-import a server-deleted chart',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  await h.cloud.signInWithGoogleCloud();
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,0);
  const stale=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,c);
  h.state.snapshots({metadata:{fromCache:true},size:1,docs:[{data:()=>stale}],docChanges:()=>[
    {type:'added',doc:{id:c.id,data:()=>stale,metadata:{hasPendingWrites:false}}}
  ]});
  assert.equal(h.getLocal().length,0);
});

test('Phase356: remote tombstone with different digest does not acknowledge pending deletion',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  h.state.remote.set(c.id,{id:c.id,ownerUid:firebaseA.uid,deletedDigest:'f'.repeat(64),deletedAt:'SERVER_TIMESTAMP'});
  await h.cloud.signInWithGoogleCloud();
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: journal persistence error prevents local chart removal',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const original=h.store.setItem;
  h.store.setItem=(key,value)=>{if(key.startsWith('jyotish_pending_cloud_deletes'))throw Error('NO_STORAGE');original(key,value);};
  assert.equal(h.local.deleteKundliRecord(c.id).success,false);
  assert.equal(h.getLocal().length,1);
});

test('Phase356: Firestore create rules permit only server-timestamped privacy tombstone',()=>{
  const rules=readFileSync(new URL('../../firestore.rules',import.meta.url),'utf8');
  const section=rules.slice(rules.indexOf('match /kundlis/{kundliId}'));
  assert.match(section,/allow create:[\s\S]*?isValidCloudKundliTombstone\(incoming\(\), userId, kundliId\)/);
  assert.match(section,/incoming\(\)\.deletedAt == request\.time/);
  assert.match(section,/incoming\(\)\.createdAt == request\.time/);
  assert.match(section,/allow delete: if false/);
});

test('Phase356: an existing pending intent survives a failed second local-delete attempt',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  const first=queue.preparePendingCloudDeletion(localA.id,c);
  const original=h.store.setItem;
  h.store.setItem=(k,v)=>{if(k===h.local.getKundliStorageKeyForUser(localA.id))throw Error('FULL');original(k,v);};
  assert.equal(h.local.deleteKundliRecord(c.id).success,false);
  const items=queue.listPendingCloudDeletions(localA.id,firebaseA.uid);
  assert.equal(items.length,1);
  assert.equal(items[0].nonce,first.entry.nonce);
  assert.equal(h.getLocal().length,1);
});

test('Phase356: an in-flight cloud upload stops if local deletion is journaled during transaction read',async()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  await h.cloud.signInWithGoogleCloud();
  h.state.writes=[];
  h.state.remote.delete(c.id);
  h.state.whenRead=async()=>{assert.equal(h.local.deleteKundliRecord(c.id).success,true);};
  await assert.rejects(h.cloud.syncSingleKundliToCloud(c),/क्लाउड संस्करण अलग/);
  assert.equal(h.state.writes.filter(r=>r.ref?.path.at(-1)===c.id).length,0);
  assert.equal(queue.listPendingCloudDeletions(localA.id,firebaseA.uid).length,1);
});

test('Phase356: account-scoped cloud journal/link keys are recognized in the local storage security audit',()=>{
  const h=harness(),c=chart();
  queue.rememberVerifiedCloudAccountLink(localA.id,firebaseA.uid,firebaseA.email);
  h.setLocal([c]);
  h.local.deleteKundliRecord(c.id);
  const audit=h.local.auditLocalStorageKeys();
  assert.equal(audit.unrecognizedKeys.length,0);
  assert.ok(audit.scopedUserKeys.some(key=>key.startsWith('jyotish_pending_cloud_deletes_v1_')));
  assert.ok(audit.scopedUserKeys.some(key=>key.startsWith('jyotish_verified_cloud_link_v1_')));
});
