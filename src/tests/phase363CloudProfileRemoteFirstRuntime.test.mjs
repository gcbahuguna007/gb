/** Phase363: executes real cloudSyncEngine, authenticates Firebase/local mocks,
 * verifies read→merge→transaction with restart, multi-account and storage faults. */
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
const privateRow=(uid,fields={})=>({uid,email:userA.email,phone:'+911111111111',whatsapp:'+922222222222',address:'Original Address',createdAt:'TIME',updatedAt:'TIME',...fields});
function storage(initial=new Map()) {
  const map=initial;
  const store={data:map, denySet:false,get length(){return map.size;},key:i=>[...map.keys()][i]??null,
    getItem:k=>map.get(k)??null,
    setItem(k,v){if(this.denySet)throw Error('QUOTA');map.set(k,String(v));},removeItem:k=>map.delete(k)};
  return store;
}
function harness({store=storage(),remote=new Map(),firebase=userA,local=localA, beforeRead, beforeTransaction, failGet=false, rejectLocalProfile=false}={}){
  const state={store,remote,firebase,local:{...local},writes:[],beforeRead,beforeTransaction,failGet,failWrites:false, auth:{currentUser:firebase},rejectLocalProfile};
  const path=(ref)=>ref.path.join('/');
  const snaps=async(ref)=>{if(state.beforeRead)await state.beforeRead(ref,state);if(state.failGet)throw Error('NETWORK_OFFLINE');
    const item=remote.get(path(ref));return {exists:()=>!!item,data:()=>item};};
  const firestore={doc:(_db,...segments)=>({path:segments}),collection:(_db,...segments)=>({path:segments}),query:r=>r,where:()=>({}),
    getDoc:snaps,getDocFromServer:snaps,getDocs:async()=>({docs:[],size:0}),serverTimestamp:()=> 'SERVER_TIME',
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

test('Phase363: fresh device hydrates Cloud customization and phone/address without touching WhatsApp',async()=>{
  const remote=new Map();putRemote(remote);
  const h=harness({remote});await h.engine.signInWithGoogleCloud();
  assert.deepEqual(JSON.parse(h.state.store.getItem(ck)),{theme:'cloud-original'});
  assert.equal(h.state.local.phone,'+911111111111');
  assert.equal(h.state.local.organization,'Original Address', 'Private address wins over public locationName');
  // Public location was used for the existing branding previously; private address must not be overwritten.
  assert.equal(remote.get(ppath()).address,'Original Address');
  assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
  assert.equal(profileWrites(h.state).length,0);
  assert.ok(h.state.store.getItem('jyotish_cloud_profile_baseline_v1_owner_363_a/uid_363_a/customization'));
  assert.doesNotMatch(h.state.store.getItem('jyotish_cloud_profile_baseline_v1_owner_363_a/uid_363_a/phone')||'',/11111111/);
});

test('Phase363: first login with different valid local settings makes no remote overwrite',async()=>{
  const remote=new Map();putRemote(remote);const st=storage(new Map([[ck,'{"theme":"local"}']]));
  const h=harness({remote,store:st,local:{...localA,phone:'999',organization:'Different Org'}});
  await h.engine.signInWithGoogleCloud();
  assert.deepEqual(JSON.parse(remote.get(cpath()).customizationJson),{theme:'cloud-original'});
  assert.equal(remote.get(ppath()).phone,'+911111111111');
  assert.equal(profileWrites(h.state).length,0);
  assert.match(h.engine.getCloudSyncState().errorMessage,/customization/);
  assert.equal(st.getItem(ck),'{"theme":"local"}');
});

test('Phase363: known baseline and intentional later customization edit uploads in compare-and-set transaction',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});
  await h.engine.signInWithGoogleCloud();h.state.writes.length=0;
  h.state.store.setItem(ck,JSON.stringify({theme:'changed'}));
  await h.engine.syncAllLocalDataToCloud();
  const change=h.state.writes.find(w=>w.op==='txn-update'&&w.path===cpath());
  assert.ok(change);assert.deepEqual(Object.keys(change.data).sort(),['customizationJson','updatedAt']);
  assert.deepEqual(JSON.parse(remote.get(cpath()).customizationJson),{theme:'changed'});
  assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
});

test('Phase363: Cloud-only change after accepted baseline is pulled, not overwritten',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();h.state.writes.length=0;
  remote.get(cpath()).customizationJson=JSON.stringify({theme:'second-device'});
  await h.engine.syncAllLocalDataToCloud();
  assert.deepEqual(JSON.parse(h.state.store.getItem(ck)),{theme:'second-device'});
  assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: concurrent local and remote settings edits remain conflict, no silent overwrite',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.store.setItem(ck,'{"theme":"locally-changed"}');remote.get(cpath()).customizationJson='{"theme":"remote-changed"}';
  h.state.writes.length=0;await h.engine.syncAllLocalDataToCloud();
  assert.equal(remote.get(cpath()).customizationJson,'{"theme":"remote-changed"}');
  assert.equal(h.state.store.getItem(ck),'{"theme":"locally-changed"}');
  assert.equal(profileWrites(h.state).length,0);
  assert.match(h.engine.getCloudSyncState().errorMessage,/customization/);
});

test('Phase363: retained journal survives VM engine restart and permits verified edit',async()=>{
  const remote=new Map();putRemote(remote);const st=storage();await harness({remote,store:st}).engine.signInWithGoogleCloud();
  st.setItem(ck,'{"theme":"after-restart"}');
  const h=harness({remote,store:st});await h.engine.signInWithGoogleCloud();
  assert.equal(JSON.parse(remote.get(cpath()).customizationJson).theme,'after-restart');
  assert.equal(h.state.writes.filter(w=>w.op==='txn-update'&&w.path===cpath()).length,1);
});

test('Phase363: other account cannot use previously accepted owner A customization as an edit',async()=>{
  const remote=new Map();putRemote(remote);putRemote(remote,userB.uid,'{"theme":"owner-B"}');
  const st=storage();await harness({remote,store:st}).engine.signInWithGoogleCloud();
  st.setItem(ck,'{"theme":"from-A"}');
  const h=harness({remote,store:st,firebase:userB,local:localB});
  await h.engine.signInWithGoogleCloud();
  assert.equal(JSON.parse(remote.get(cpath(userB.uid)).customizationJson).theme,'owner-B');
  assert.equal(h.state.writes.filter(w=>w.path===cpath(userB.uid)).length,0);
  assert.match(h.engine.getCloudSyncState().errorMessage,/दूसरे सत्यापित खाते/);
});

test('Phase363: remote changed between read and transaction aborts an old customization write',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.store.setItem(ck,'{"theme":"local-edit"}');
  h.state.beforeTransaction=()=>{remote.get(cpath()).customizationJson='{"theme":"other-device"}';h.state.beforeTransaction=null;};
  await assert.rejects(h.engine.syncAllLocalDataToCloud(),/revision बदल गया/);
  assert.equal(remote.get(cpath()).customizationJson,'{"theme":"other-device"}');
  assert.equal(h.state.writes.filter(w=>w.op==='txn-update'&&w.path===cpath()).length,0);
});

test('Phase363: invalid existing remote customization blocks import and all writes',async()=>{
  const remote=new Map();putRemote(remote);remote.get(cpath()).customizationJson='{"broken":';
  const h=harness({remote});await assert.rejects(h.engine.signInWithGoogleCloud(),/वैध JSON/);
  assert.equal(h.state.writes.length,0);assert.equal(h.state.store.getItem(ck),null);
});

test('Phase363: oversized local JSON blocks writes while retaining original settings',async()=>{
  const remote=new Map();putRemote(remote);const st=storage(new Map([[ck,JSON.stringify({x:'a'.repeat(22000)})]]));
  const h=harness({remote,store:st});await assert.rejects(h.engine.signInWithGoogleCloud(),/अधिकतम/);
  assert.equal(h.state.writes.length,0);assert.ok(st.getItem(ck).length>20_000);
});

test('Phase363: contact phone from server is preserved when new device local value is empty',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  assert.equal(h.state.local.phone,'+911111111111');assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
  assert.equal(h.state.writes.filter(w=>w.path===ppath()).length,0);
});

test('Phase363: user-edited phone after accepted baseline only changes phone, never WhatsApp',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.local.phone='+933333333333';await h.engine.syncAllLocalDataToCloud();
  const w=h.state.writes.find(w=>w.op==='txn-update'&&w.path===ppath());assert.ok(w);
  assert.deepEqual(Object.keys(w.data).sort(),['phone','updatedAt']);
  assert.equal(remote.get(ppath()).phone,'+933333333333');assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
});

test('Phase363: remote contact changed after initial hydration cannot be overwritten with older local phone',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.writes.length=0;remote.get(ppath()).phone='+944444444444';
  await h.engine.syncAllLocalDataToCloud();
  assert.equal(h.state.local.phone,'+944444444444');assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: conflicting private contact edits preserve remote and local values',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.local.phone='+933333333333';remote.get(ppath()).phone='+944444444444';
  h.state.writes.length=0;await h.engine.syncAllLocalDataToCloud();
  assert.equal(remote.get(ppath()).phone,'+944444444444');assert.equal(h.state.local.phone,'+933333333333');
  assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: no profile writes after Firebase account switches during read',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});
  h.state.beforeRead=(ref,s)=>{s.auth.currentUser=userB;s.beforeRead=null;};
  await assert.rejects(h.engine.signInWithGoogleCloud());assert.equal(h.state.writes.length,0);
});

test('Phase363: localStorage failure prevents silent customization import',async()=>{
  const remote=new Map();putRemote(remote);const st=storage();st.denySet=true;
  const h=harness({remote,store:st});await assert.rejects(h.engine.signInWithGoogleCloud(),/QUOTA/);
  assert.equal(h.state.writes.length,0);
});

test('Phase363: private profile missing local attributes must not clear remote with empty values',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote,local:{...localA,phone:'',organization:''}});
  await h.engine.signInWithGoogleCloud();
  assert.equal(remote.get(ppath()).phone,'+911111111111');
  assert.equal(remote.get(ppath()).address,'Original Address');
  assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
});

test('Phase363: existing cloud profile read failure produces no writes and no false success',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote,failGet:true});
  await assert.rejects(h.engine.signInWithGoogleCloud(),/NETWORK_OFFLINE/);
  assert.equal(h.state.writes.length,0);
});

test('Phase363: baseline key stores SHA-256, never phone/address/customization plaintext',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  const journals=[...h.state.store.data.entries()].filter(([k])=>k.startsWith('jyotish_cloud_profile_baseline_v1_'));
  assert.ok(journals.length>=2);
  for(const [key,val] of journals){
    const row=JSON.parse(val);assert.match(row.digest,/^[a-f0-9]{64}$/);assert.equal('value' in row,false);
    assert.doesNotMatch(val,/\+91|Original Address|cloud-original|theme/);
  }
});

test('Phase363: corrupted per-owner baseline blocks stale customization update',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.store.setItem('jyotish_cloud_profile_baseline_v1_owner_363_a/uid_363_a/customization','BAD_JSON');
  h.state.store.setItem(ck,'{"theme":"offline"}');h.state.writes.length=0;
  await assert.rejects(h.engine.syncAllLocalDataToCloud(),/revision journal खराब/);
  assert.equal(remote.get(cpath()).customizationJson,'{"theme":"cloud-original"}');
  assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: mismatched remote account UID blocks profile bootstrap',async()=>{
  const remote=new Map();putRemote(remote);remote.get(cpath()).uid='uid_another';
  const h=harness({remote});await assert.rejects(h.engine.signInWithGoogleCloud(),/पहचान/);
  assert.equal(h.state.writes.length,0);
});

test('Phase363: contact updated during compare-and-set transaction is never overwritten',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.local.phone='+933333333333';h.state.writes.length=0;
  h.state.beforeTransaction=(ref,s)=>{remote.get(ppath()).phone='+944444444444';s.beforeTransaction=null;};
  await assert.rejects(h.engine.syncAllLocalDataToCloud(),/revision बदल गया/);
  assert.equal(remote.get(ppath()).phone,'+944444444444');
  assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: a concurrent local customization edit during transaction is not uploaded',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.store.setItem(ck,'{"theme":"first-offline-edit"}');h.state.writes.length=0;
  h.state.beforeTransaction=(ref,s)=>{s.store.setItem(ck,'{"theme":"second-offline-edit"}');s.beforeTransaction=null;};
  await assert.rejects(h.engine.syncAllLocalDataToCloud(),/स्थानीय settings बदल गईं/);
  assert.equal(remote.get(cpath()).customizationJson,'{"theme":"cloud-original"}');
  assert.equal(profileWrites(h.state).length,0);
});

test('Phase363: independent private WhatsApp number stays distinct after address revision update',async()=>{
  const remote=new Map();putRemote(remote);const h=harness({remote});await h.engine.signInWithGoogleCloud();
  h.state.local.organization='New Office Address';h.state.writes.length=0;
  await h.engine.syncAllLocalDataToCloud();
  assert.equal(remote.get(ppath()).address,'New Office Address');
  assert.equal(remote.get(ppath()).whatsapp,'+922222222222');
  const change=h.state.writes.find(w=>w.path===ppath());
  assert.deepEqual(Object.keys(change.data).sort(),['address','updatedAt']);
});


test('Phase363: new Google B document never inherits Google A customization from shared UI key',async()=>{
  const remote=new Map();putRemote(remote);const st=storage();
  await harness({remote,store:st}).engine.signInWithGoogleCloud();
  st.setItem(ck,'{"privateOwnerA":"do-not-share"}');
  const h=harness({remote,store:st,firebase:userB,local:localB});
  await h.engine.signInWithGoogleCloud();
  const b=remote.get(cpath(userB.uid));assert.ok(b);
  assert.equal(b.customizationJson,'{}');
  assert.doesNotMatch(JSON.stringify(b),/do-not-share/);
  assert.equal(st.getItem(ck),'{"privateOwnerA":"do-not-share"}');
  assert.equal(st.getItem('jyotish_cloud_customization_active_owner_v1'),'owner_363_a/uid_363_a');
  assert.match(h.engine.getCloudSyncState().errorMessage,/पुराने खाते/);
});
