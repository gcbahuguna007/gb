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



// Phase358 additions: Exercise the *actual transpiled* cloud and storage
// engines with a deterministic two-device Firestore/localStorage simulation.
const snapshot = (changes, fromCache=false)=>({
  metadata:{fromCache},size:changes.length,
  docs:changes.map(change=>change.doc),docChanges:()=>changes,
});
const modified = (id,payload)=>({
  type:'modified',doc:{id,data:()=>payload,metadata:{hasPendingWrites:false}},
});

const LEGACY_FIELDS = [
  'id','ownerUid','personName','birthDate','birthTime','cityName','stateName',
  'countryName','latitude','longitude','timezoneId','timezoneOffset',
  'ayanamsha','houseSystem','nodeType','notes',
];

// A gender field did not exist in the Phase357 cloud schema. Its *absence*
// must not invalidate old deletion tombstones or revision baselines.
test('Phase358: legacy gender-less SHA-256 digest remains byte-for-byte compatible', async()=>{
  const h=harness();
  const payload=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,chart());
  assert.equal(Object.hasOwn(payload,'gender'),false);
  const {createHash}=await import('node:crypto');
  const legacyDigest=createHash('sha256').update(JSON.stringify(LEGACY_FIELDS.map(k=>payload[k]))).digest('hex');
  assert.equal(conflict.fingerprintCloudKundliSync(payload),legacyDigest);
  assert.equal(await conflict.fingerprintCloudKundli(payload),legacyDigest);
  assert.equal(conflict.sameCloudKundliFacts(payload,{...payload}),true);
});

test('Phase358: gender field is optional, validated, and influences facts and SHA-256',async()=>{
  const h=harness();
  const legacy=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,chart());
  const female=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,{...chart(),gender:'स्त्री'});
  const male=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,{...chart(),gender:'पुरुष'});
  const other=h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,{...chart(),gender:'अन्य'});
  assert.equal(female.gender,'स्त्री');
  assert.equal(male.gender,'पुरुष');
  assert.equal(other.gender,'अन्य');
  assert.equal(conflict.sameCloudKundliFacts(female,{...female,clientUpdatedAt:'2026-11-17T00:00:00Z'}),true);
  assert.equal(conflict.sameCloudKundliFacts(female,male),false);
  assert.equal(conflict.sameCloudKundliFacts(legacy,female),false);
  assert.equal(conflict.sameCloudKundliFacts(legacy,{...legacy,gender:'unknown'}),false);
  for(const item of [female,male,other]) {
    assert.notEqual(conflict.fingerprintCloudKundliSync(item),conflict.fingerprintCloudKundliSync(legacy));
    assert.equal(await conflict.fingerprintCloudKundli(item),conflict.fingerprintCloudKundliSync(item));
  }
  assert.notEqual(conflict.fingerprintCloudKundliSync(female),conflict.fingerprintCloudKundliSync(male));
  assert.throws(()=>h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,{...chart(),gender:'unexpected'}),/लिंग/);
  assert.throws(()=>conflict.fingerprintCloudKundliSync({...legacy,gender:'bad'}),/लिंग/);
});

test('Phase358: gender is uploaded and imported intact on a NEW device',async()=>{
  for (const gender of ['पुरुष','स्त्री','अन्य']) {
    const first=harness();
    const c={...chart(`chart_gender_${gender.length}_${gender.charCodeAt(0)}`),gender};
    first.setLocal([c]);
    await first.cloud.signInWithGoogleCloud();
    const remote=first.state.remote.get(c.id);
    assert.equal(remote.gender,gender);
    assert.equal(first.cloud.getCloudSyncState().conflictedKundliCount,0);
    const newDevice=harness({remote:first.state.remote});
    await newDevice.cloud.signInWithGoogleCloud();
    // Firebase's real onSnapshot fires an initial added event; the mock needs it explicitly.
    newDevice.state.snapshots(snapshot([{type:'added',doc:{id:c.id,data:()=>remote,metadata:{hasPendingWrites:false}}}]));
    assert.equal(newDevice.getLocal().find(x=>x.id===c.id)?.gender,gender);
    assert.equal(newDevice.cloud.getCloudSyncState().conflictedKundliCount,0);
    assert.equal(newDevice.state.writes.filter(w=>w.op==='tx-update').length,0);
  }
});

test('Phase358: another device changing only gender is pulled into the unchanged local copy',async()=>{
  const h=harness();
  const c={...chart(),gender:'स्त्री'};
  h.setLocal([c]);
  await h.cloud.signInWithGoogleCloud();
  const remote={...h.state.remote.get(c.id),gender:'अन्य',clientUpdatedAt:'2026-11-16T11:00:00.000Z'};
  h.state.remote.set(c.id,remote);
  h.state.snapshots(snapshot([modified(c.id,remote)]));
  assert.equal(h.getLocal().find(x=>x.id===c.id)?.gender,'अन्य');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
  const key=`jyotish_cloud_revision_baseline_v1_${localA.id}/${firebaseA.uid}/${c.id}`;
  assert.equal(JSON.parse(h.store.getItem(key)).factDigest,conflict.fingerprintCloudKundliSync(remote));
});

test('Phase358: offline gender-only change uploads across restart against verified baseline',async()=>{
  const first=harness();const c={...chart(),gender:'पुरुष'};
  first.setLocal([c]);await first.cloud.signInWithGoogleCloud();
  const restarted=harness({store:first.store,remote:first.state.remote});
  restarted.setLocal([{...c,gender:'स्त्री',updatedAt:'2026-11-17T00:00:00.000Z'}]);
  await restarted.cloud.signInWithGoogleCloud();
  assert.equal(restarted.state.remote.get(c.id)?.gender,'स्त्री');
  assert.equal(restarted.cloud.getCloudSyncState().conflictedKundliCount,0);
  assert.equal(restarted.state.writes.filter(x=>x.op==='tx-update').length,1);
});

test('Phase358: simultaneous divergent gender edits remain a conflict and preserve BOTH sides',async()=>{
  const first=harness();const c={...chart(),gender:'पुरुष'};
  first.setLocal([c]);await first.cloud.signInWithGoogleCloud();
  const local={...c,gender:'स्त्री',updatedAt:'2026-11-16T11:00:00.000Z'};
  first.setLocal([local]);
  const remote={...first.state.remote.get(c.id),gender:'अन्य',clientUpdatedAt:'2026-11-16T11:01:00.000Z'};
  first.state.remote.set(c.id,remote);
  const restarted=harness({store:first.store,remote:first.state.remote});
  await restarted.cloud.signInWithGoogleCloud();
  assert.equal(restarted.getLocal()[0].gender,'स्त्री');
  assert.equal(restarted.state.remote.get(c.id)?.gender,'अन्य');
  assert.equal(restarted.cloud.getCloudSyncState().conflictedKundliCount,1);
  assert.equal(restarted.state.writes.filter(x=>x.op==='tx-update').length,0);
});

test('Phase358: local gender backfills a legacy cloud document only with verified old baseline',async()=>{
  const h=harness();const c=chart();
  h.setLocal([c]);await h.cloud.signInWithGoogleCloud();
  assert.equal(Object.hasOwn(h.state.remote.get(c.id),'gender'),false);
  h.setLocal([{...c,gender:'स्त्री',updatedAt:'2026-11-17T01:00:00.000Z'}]);
  await h.cloud.syncAllLocalDataToCloud();
  assert.equal(h.state.remote.get(c.id)?.gender,'स्त्री');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,0);
  const remoteOnly=harness({remote:h.state.remote});
  await remoteOnly.cloud.signInWithGoogleCloud();
  const remote=remoteOnly.state.remote.get(c.id);
  remoteOnly.state.snapshots(snapshot([{type:'added',doc:{id:c.id,data:()=>remote,metadata:{hasPendingWrites:false}}}]));
  assert.equal(remoteOnly.getLocal()[0]?.gender,'स्त्री');
});

test('Phase358: missing baseline cannot silently overwrite a different gender from cloud',async()=>{
  const h=harness();const c={...chart(),gender:'स्त्री'};
  h.setLocal([c]);
  h.state.remote.set(c.id,h.cloud.buildValidatedCloudKundliPayload(firebaseA.uid,{...c,gender:'पुरुष'}));
  await h.cloud.signInWithGoogleCloud();
  assert.equal(h.getLocal()[0]?.gender,'स्त्री');
  assert.equal(h.state.remote.get(c.id)?.gender,'पुरुष');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,1);
});

test('Phase358: malformed cloud gender fails closed without modifying local chart',async()=>{
  const h=harness();const c={...chart(),gender:'स्त्री'};
  h.setLocal([c]);await h.cloud.signInWithGoogleCloud();
  const bad={...h.state.remote.get(c.id),gender:'invalid',clientUpdatedAt:'2026-11-16T11:02:00.000Z'};
  h.state.snapshots(snapshot([modified(c.id,bad)]));
  assert.equal(h.getLocal()[0]?.gender,'स्त्री');
  assert.equal(h.cloud.getCloudSyncState().conflictedKundliCount,1);
});

test('Phase358: deletion fingerprint includes gender and matches cloud tombstone comparison',async()=>{
  const h=harness();const c={...chart(),gender:'स्त्री'};
  h.setLocal([c]);await h.cloud.signInWithGoogleCloud();
  const pending=queue.preparePendingCloudDeletion(localA.id,c);
  assert.ok(pending);
  assert.equal(pending.entry.deletedDigest,conflict.fingerprintCloudKundliSync(h.state.remote.get(c.id)));
  assert.notEqual(pending.entry.deletedDigest,conflict.fingerprintCloudKundliSync({...h.state.remote.get(c.id),gender:'पुरुष'}));
  queue.acknowledgePendingCloudDeletion(pending.entry);
});

test('Phase358: Firestore and schema accept optional supported gender but block stripping it later',async()=>{
  const rules=readFileSync(new URL('../../firestore.rules',import.meta.url),'utf8');
  const schema=JSON.parse(readFileSync(new URL('../../firebase-blueprint.json',import.meta.url),'utf8'));
  const entity=schema.entities.CloudKundliRecord;
  assert.deepEqual(entity.properties.gender.enum,['पुरुष','स्त्री','अन्य']);
  assert.equal(entity.required.includes('gender'),false);
  assert.match(rules,/data\.gender == 'पुरुष' \|\| data\.gender == 'स्त्री' \|\| data\.gender == 'अन्य'/);
  assert.match(rules,/!existing\(\)\.keys\(\)\.hasAny\(\['gender'\]\) \|\| incoming\(\)\.keys\(\)\.hasAny\(\['gender'\]\)/);
  assert.match(rules,/'personName', 'gender', 'birthDate'/);
});
