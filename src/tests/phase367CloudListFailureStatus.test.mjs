/** Phase367: regression harness exercising real Cloud Sync status on list-read failure. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as identity from '../engine/cloudSyncIdentityPolicy.ts';
import * as deletion from '../engine/cloudPendingDeletionQueue.ts';
import * as conflict from '../engine/cloudKundliConflictPolicy.ts';
const require=createRequire(import.meta.url);
let ts;
for (const path of ['typescript-compiler-api','typescript',process.env.JGB_TS_COMPILER_PATH].filter(Boolean)) {
  try { const c=require(path); if (/^5\./.test(c.version)) {ts=c;break;} } catch {}
}
if(!ts) throw new Error('TypeScript 5.x compiler required');
const source=readFileSync(new URL('../engine/cloudSyncEngine.ts', import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const ck='jyotish_app_customization_v1';
const userA={uid:'uid_363_a',email:'a363@example.com',emailVerified:true,displayName:'User A'};
const userB={uid:'uid_363_b',email:'b363@example.com',emailVerified:true,displayName:'User B'};
const localA={id:'owner_363_a',email:userA.email,loginName:'User A'};
const localB={id:'owner_363_b',email:userB.email,loginName:'User B'};
const profile=(uid,custom='{"theme":"cloud-original"}')=>({uid,displayName:'Cloud User',brandingTitle:'Cloud Brand',specialization:'Vedic',locationName:'Cloud City',photoUrl:'',customizationJson:custom,createdAt:'TIME',updatedAt:'TIME'});
const privateRow=(uid,fields={})=>({uid,email:uid===userB.uid?userB.email:userA.email,phone:'+911111111111',whatsapp:'+922222222222',address:'Original Address',createdAt:'TIME',updatedAt:'TIME',...fields});
function storage(initial=new Map()) {
  const map=initial;
  const store={data:map, denySet:false,get length(){return map.size;},key:i=>[...map.keys()][i]??null,
    getItem:k=>map.get(k)??null,
    setItem(k,v){if(this.denySet)throw Error('QUOTA');map.set(k,String(v));},removeItem:k=>map.delete(k)};
  return store;
}
function harness({store=storage(),remote=new Map(),firebase=userA,local=localA, beforeRead, beforeTransaction, failGet=false, failList=false, cachedList=false, rejectLocalProfile=false}={}){
  const state={store,remote,firebase,local:{...local},writes:[],beforeRead,beforeTransaction,failGet,failList,cachedList,failWrites:false, auth:{currentUser:firebase},rejectLocalProfile};
  const path=(ref)=>ref.path.join('/');
  const snaps=async(ref)=>{if(state.beforeRead)await state.beforeRead(ref,state);if(state.failGet)throw Error('NETWORK_OFFLINE');
    const item=remote.get(path(ref));return {exists:()=>!!item,data:()=>item};};
  const firestore={doc:(_db,...segments)=>({path:segments}),collection:(_db,...segments)=>({path:segments}),query:r=>r,where:()=>({}),
    getDoc:snaps,getDocFromServer:snaps,getDocs:async()=>{if(state.failList)throw Error('FIRESTORE_LIST_UNAVAILABLE');return {docs:[],size:0,metadata:{fromCache:state.cachedList}};},serverTimestamp:()=> 'SERVER_TIME',
    setDoc:async(ref,data)=>{if(state.failWrites)throw Error('WRITE_FAILED');state.writes.push({op:'set',path:path(ref),data});remote.set(path(ref),data);},
    updateDoc:async(ref,data)=>{if(state.failWrites)throw Error('WRITE_FAILED');state.writes.push({op:'update',path:path(ref),data});remote.set(path(ref),{...remote.get(path(ref)),...data});},
    onSnapshot:()=>()=>{},runTransaction:async(_db,func)=>{
      const staged=[];
      const tx={get:async(ref)=>{if(state.beforeTransaction)await state.beforeTransaction(ref,state);return snaps(ref);},
        update:(ref,data)=>{staged.push({op:'txn-update',path:path(ref),data});},
        set:(ref,data)=>{staged.push({op:'txn-set',path:path(ref),data});}};
      const result=await func(tx);
      if(state.failWrites)throw Error('WRITE_FAILED');
      for(const row of staged){state.writes.push(row);remote.set(row.path,{...remote.get(row.path),...row.data});}
      return result;
    }};
  const modules={
    'firebase/auth':{signInWithPopup:async()=>({user:state.auth.currentUser}),onAuthStateChanged:()=>()=>{},signOut:async()=>{}},
    'firebase/firestore':firestore,
    '../firebase.ts':{auth:state.auth,db:{},googleProvider:{},handleFirestoreError:()=>{},OperationType:{GET:'GET',UPDATE:'UPDATE',CREATE:'CREATE',WRITE:'WRITE',LIST:'LIST'}},
    './authSystem.ts':{getActiveUser:()=>state.local,loginUserSecure:async(email)=>{if(email!==state.auth.currentUser.email)return {success:false};state.local={...(email===userA.email?localA:localB),...state.local};return {success:true,user:state.local};},
      registerUserSecure:async()=>({success:false}),updateUserProfile:(patch)=>{if(state.rejectLocalProfile)return {success:false};state.local={...state.local,...patch};return {success:true,user:state.local};}},
    './kundliStorageEngine.ts':{ markConfirmedRemoteKundliDeletion: () => true, getSavedKundlis:()=>[],saveKundliRecord:()=>{},removeKundliRecordFromCloud:()=>{},registerCloudSyncHooks:()=>{}},
    './cloudKundliConflictPolicy.ts':conflict,'./cloudSyncIdentityPolicy.ts':identity,'./cloudPendingDeletionQueue.ts':deletion,
    './citiesData.ts':{OFFLINE_CITIES:[]},'./backgroundCloudPolicy.ts':{rememberCloudBackgroundResume:()=>{}},
  };
  const exports={};
  vm.runInNewContext(code,{exports,require:name=>{if(!(name in modules))throw Error('mock missing '+name);return modules[name];},
    window:{localStorage:store},console,Date,TextEncoder}, {filename:'phase363CloudRuntime.cjs'});
  return {engine:exports,state};
}
function putRemote(remote,uid=userA.uid,custom){remote.set('users/'+uid,profile(uid,custom));remote.set('users/'+uid+'/private/contact',privateRow(uid));}
const cpath=(uid=userA.uid)=>'users/'+uid;
const ppath=(uid=userA.uid)=>'users/'+uid+'/private/contact';
const profileWrites=(s)=>s.writes.filter(w=>w.path===cpath()||w.path===ppath());


// Mock Firestore writes may succeed even though listing fails. That is a
// partial operation, never a valid full-sync success.
test('Firestore list failure rejects full sync, clears syncing state and keeps last successful timestamp',async()=>{
 const remote=new Map(); putRemote(remote);
 const h=harness({remote}); await h.engine.signInWithGoogleCloud();
 const before=h.engine.getCloudSyncState().lastSyncedAt;
 assert.ok(before, 'the initial verified sync must have a successful timestamp');
 h.state.failList=true;
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/क्लाउड कुंडली सूची नहीं पढ़ी जा सकी/);
 const after=h.engine.getCloudSyncState();
 assert.equal(after.isSyncing,false);
 assert.equal(after.lastSyncedAt,before);
 assert.match(after.errorMessage,/पूर्ण सिंक सत्यापित नहीं हुआ/);
});

test('failed sync preserves a previous successful lastSyncedAt and cloud count',async()=>{
 const remote=new Map();putRemote(remote);
 const h=harness({remote});await h.engine.signInWithGoogleCloud();
 // Reinitialize a fresh engine while preserving the authenticated binding
 // setup: a failed list read must still be a hard failure.
 h.state.failList=true;
 const prior=h.engine.getCloudSyncState();
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 const current=h.engine.getCloudSyncState();
 assert.equal(current.syncedKundliCount,prior.syncedKundliCount);
 assert.equal(current.lastSyncedAt,prior.lastSyncedAt);
});

test('Firestore error remains visible even when Cloud profile sync emitted warnings',async()=>{
 const remote=new Map();putRemote(remote);
 const h=harness({remote});await h.engine.signInWithGoogleCloud();
 h.state.store.setItem(ck,'{"theme":"local-conflict"}');
 remote.get(cpath()).customizationJson='{"theme":"remote-conflict"}';
 h.state.failList=true;
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 assert.match(h.engine.getCloudSyncState().errorMessage,/क्लाउड कुंडली सूची/);
});

test('subsequent successful server read clears prior error and refreshes status',async()=>{
 const remote=new Map();putRemote(remote);
 const h=harness({remote});await h.engine.signInWithGoogleCloud();
 h.state.failList=true;
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 h.state.failList=false;
 const result=await h.engine.syncAllLocalDataToCloud();
 assert.equal(result.totalCloudCount,0);
 assert.equal(h.engine.getCloudSyncState().isSyncing,false);
 assert.equal(h.engine.getCloudSyncState().errorMessage,null);
 assert.ok(h.engine.getCloudSyncState().lastSyncedAt);
});

test('same policy holds for account B, with no false cross-account disconnect',async()=>{
 const remote=new Map();putRemote(remote,userB.uid,'{"theme":"owner-B"}');
 const h=harness({remote,firebase:userB,local:localB});await h.engine.signInWithGoogleCloud();
 h.state.failList=true;
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 const st=h.engine.getCloudSyncState();
 assert.equal(st.isSyncing,false);
 assert.match(st.errorMessage,/पूर्ण सिंक सत्यापित नहीं हुआ/);
 h.state.failList=false;
 await assert.doesNotReject(h.engine.syncAllLocalDataToCloud(), 'verified B account remains usable');
});

test('source contains no swallowed getDocs LIST exception in full-sync path',()=>{
 const code=readFileSync(new URL('../engine/cloudSyncEngine.ts',import.meta.url),'utf8');
 const start=code.indexOf('export async function syncAllLocalDataToCloud');
 const end=code.indexOf('async function bridgeFirebaseUserToLocalAuth',start);
 const part=code.slice(start,end);
 assert.match(part,/const snap = await getDocs\(q\)/);
 assert.match(part,/handleFirestoreError\(error, OperationType\.LIST, colPath\);[\s\S]*?throw new Error\('क्लाउड कुंडली सूची/);
});


test('first-ever Cloud sync failed list fetch has no success timestamp',async()=>{
 const remote=new Map();putRemote(remote);
 const h=harness({remote,failList:true});
 await assert.rejects(h.engine.signInWithGoogleCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 const st=h.engine.getCloudSyncState();
 assert.equal(st.lastSyncedAt,null);
 assert.equal(st.isSyncing,false);
 assert.match(st.errorMessage,/पूर्ण सिंक सत्यापित नहीं हुआ/);
});

test('Firestore offline cache cannot pass as verified full-sync list result',async()=>{
 const remote=new Map();putRemote(remote);
 const h=harness({remote});await h.engine.signInWithGoogleCloud();
 const before=h.engine.getCloudSyncState().lastSyncedAt;
 h.state.cachedList=true;
 await assert.rejects(h.engine.syncAllLocalDataToCloud(),/पूर्ण सिंक सत्यापित नहीं हुआ/);
 assert.equal(h.engine.getCloudSyncState().lastSyncedAt,before);
 h.state.cachedList=false;
 await assert.doesNotReject(h.engine.syncAllLocalDataToCloud());
});
