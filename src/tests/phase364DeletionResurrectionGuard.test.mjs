import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as guard from '../engine/localKundliDeletionGuard.ts';
import * as queue from '../engine/cloudPendingDeletionQueue.ts';
import { planLocalBackupRestore, restoreLocalBackupAtomically, collectBackupEntries } from '../engine/backupStorageAdapter.ts';
import { selectClientBackupRestoreEntries } from '../engine/clientBackupScope.ts';
const require = createRequire(import.meta.url);
const ts = require(process.env.JGB_TS_COMPILER_PATH || '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js');
const localCode = ts.transpileModule(readFileSync(new URL('../engine/kundliStorageEngine.ts',import.meta.url),'utf8'), {
  compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 }
}).outputText;
const OWNER='owner_phase364_a', OTHER='owner_phase364_b';
const KEY=`jyotish_kundlis_v2_${OWNER}`;
const OTHER_KEY=`jyotish_kundlis_v2_${OTHER}`;
const chart=(id='chart364',owner=OWNER)=>({id,userId:owner,personName:'Preserve',birthDate:'1990-01-01',birthTime:'12:00',
  city:{name:'Delhi',latitude:28.6,longitude:77.2,timezone:5.5,timezoneId:'Asia/Kolkata'},
  coordinates:{latitude:28.6,longitude:77.2},timezoneId:'Asia/Kolkata',timezoneOffset:5.5,
  ayanamsha:'Lahiri',calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean',defaultDivision:1},
  notes:'Private note',createdAt:'2026-11-16T09:00:00.000Z',updatedAt:'2026-11-16T09:00:00.000Z',savedAt:'2026-11-16T09:00:00.000Z',schemaVersion:2});
function storageMock(seed={}) {
  const data=new Map(Object.entries(seed));
  return {data,get length(){return data.size;},key:i=>[...data.keys()][i]??null,
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
function idbEntry(k){return {userId:k.userId,kundliId:k.id,entryKey:`${k.userId}::${k.id}`,kundli:k};}
function harness({owner=OWNER,records=[chart()],idb=[chart()],storage=storageMock()}={}){
  globalThis.localStorage=storage;
  const state={active:{id:owner},idb:idb.map(idbEntry),removed:[],cache:[],fetch:null};
  if(records.length) storage.setItem(`jyotish_kundlis_v2_${owner}`,JSON.stringify(records));
  const modules={
    './citiesData.ts':{OFFLINE_CITIES:[chart().city],resolveAuthoritativeLocation:()=>null},
    './backupStorageAdapter.ts':{isBackupEligibleKey:()=>false},
    './authSystem.ts':{getActiveUser:()=>state.active,getAuthenticationState:()=>({isAuthenticated:true,userId:state.active?.id})},
    './cloudPendingDeletionQueue.ts':{preparePendingCloudDeletion:()=>null,acknowledgePendingCloudDeletion:()=>{},hasPendingLocalDeletion:()=>false},
    './localKundliDeletionGuard.ts':guard,
    './dateOfBirthEngine.ts':{normalizeStoredBirthDateToIso:s=>s},
    './birthplaceHierarchyEngine.ts':{isValidBirthplaceLocation:()=>true},
    './astroTimeResolution.ts':{resolveBirthTimeUTC:()=>({status:'RESOLVED'})},
    './indexedDbCacheEngine.ts':{
      cacheKundliToIndexedDb:async c=>{state.cache.push(c);return idbEntry(c);},
      removeKundliFromIndexedDb:async(id,userId)=>{state.removed.push({id,userId});},
      getRecentlyViewedKundlisFromIndexedDb:async()=>state.fetch?state.fetch():state.idb,
      getRecentlyViewedKundlisSync:()=>state.idb
    }
  };
  const exports={};
  vm.runInNewContext(localCode,{exports,require:name=>{if(!(name in modules))throw Error(`unexpected mock ${name}`);return modules[name];},
    localStorage:storage,window:{dispatchEvent:()=>{}},CustomEvent:class{},console,Date});
  return {engine:exports,state,storage};
}
function marker(owner,id){return `${guard.LOCAL_KUNDLI_DELETE_PREFIX}${owner}/${id}`;}
function pending(owner,id){return `jyotish_pending_cloud_deletes_v1_${owner}/${id}`;}
function queueRow(owner,id){return JSON.stringify({id,ownerId:owner,firebaseUid:'uid_phase364_a',deletedDigest:'a'.repeat(64),localUpdatedAt:'2026-11-16T09:00:00Z',nonce:'one'});}

test('Phase364: deleting a local-only Kundli writes a durable marker before local removal',()=>{
  const h=harness();assert.equal(h.engine.deleteKundliRecord('chart364',OWNER).success,true);
  assert.equal(h.engine.getSavedKundlis(OWNER).length,0);
  assert.ok(h.storage.getItem(marker(OWNER,'chart364')));
  assert.equal(guard.isKundliDeletionProtected(h.storage,OWNER,'chart364'),true);
});
test('IndexedDB recovery never resurrects a deleted local-only record',async()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  assert.equal((await h.engine.syncSavedKundlisWithIndexedDb(OWNER)).length,0);
  assert.equal(JSON.parse(h.storage.getItem(KEY)).length,0);
});
test('view cache and recent history suppress deleted records after async IDB removal lag',async()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  assert.equal(await h.engine.recordKundliViewedInIndexedDb(chart()),null);
  assert.equal(h.engine.getRecentlyViewedKundlisForActiveUserSync(10,OWNER).length,0);
  assert.equal(h.state.cache.length,0);
});
test('restore MERGE filters deleted ID but imports a different chart of the same owner',()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  const archive={[KEY]:JSON.stringify([chart(),chart('new364')])};
  const plan=planLocalBackupRestore(h.storage,archive,'merge');
  assert.equal(plan.excludedDeletedKundlis,1);assert.equal(plan.addedKundlis,1);
  restoreLocalBackupAtomically(h.storage,archive,'merge');
  assert.deepEqual(JSON.parse(h.storage.getItem(KEY)).map(x=>x.id),['new364']);
});
test('restore REPLACE filters deleted ID without erasing other owner data',()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  h.storage.setItem(OTHER_KEY,JSON.stringify([chart('private-b',OTHER)]));
  restoreLocalBackupAtomically(h.storage,{[KEY]:JSON.stringify([chart(),chart('new364')]),jyotish_settings_theme:'dark'},'replace');
  assert.deepEqual(JSON.parse(h.storage.getItem(KEY)).map(x=>x.id),['new364']);
  assert.equal(JSON.parse(h.storage.getItem(OTHER_KEY))[0].id,'private-b');
});
test('pre-Phase364 pending Cloud deletion is sufficient to block backup resurrection',()=>{
  const h=harness({records:[],idb:[]});h.storage.setItem(pending(OWNER,'chart364'),queueRow(OWNER,'chart364'));
  const plan=planLocalBackupRestore(h.storage,{[KEY]:JSON.stringify([chart()])},'replace');
  assert.equal(plan.excludedDeletedKundlis,1);
  restoreLocalBackupAtomically(h.storage,{[KEY]:JSON.stringify([chart()])},'replace');
  assert.deepEqual(JSON.parse(h.storage.getItem(KEY)),[]);
});
test('pre-Phase364 pending deletion is also respected by IndexedDB recovery',async()=>{
  const h=harness({records:[]});h.storage.setItem(pending(OWNER,'chart364'),queueRow(OWNER,'chart364'));
  assert.equal((await h.engine.syncSavedKundlisWithIndexedDb(OWNER)).length,0);
});
test('a server-confirmed acknowledgement installs permanent barrier before removing pending intent',()=>{
  const store=storageMock({[pending(OWNER,'chart364')]:queueRow(OWNER,'chart364')});globalThis.localStorage=store;
  queue.acknowledgePendingCloudDeletion({id:'chart364',ownerId:OWNER,firebaseUid:'uid_phase364_a',deletedDigest:'a'.repeat(64),localUpdatedAt:'2026-11-16T09:00:00Z',nonce:'one'},true);
  assert.equal(store.getItem(pending(OWNER,'chart364')),null);
  assert.equal(guard.isKundliDeletionProtected(store,OWNER,'chart364'),true);
});
test('rollback acknowledgement does not create permanent barrier',()=>{
  const store=storageMock({[pending(OWNER,'chart364')]:queueRow(OWNER,'chart364')});globalThis.localStorage=store;
  queue.acknowledgePendingCloudDeletion({id:'chart364',ownerId:OWNER,firebaseUid:'uid_phase364_a',deletedDigest:'a'.repeat(64),localUpdatedAt:'2026-11-16T09:00:00Z',nonce:'one'});
  assert.equal(store.getItem(marker(OWNER,'chart364')),null);
});
test('corrupted local marker fails closed on restore and IndexedDB recovery',async()=>{
  const h=harness({records:[]});h.storage.setItem(marker(OWNER,'chart364'),'{bad');
  assert.throws(()=>planLocalBackupRestore(h.storage,{[KEY]:JSON.stringify([chart()])},'merge'),/marker/);
  await assert.rejects(h.engine.syncSavedKundlisWithIndexedDb(OWNER),/marker/);
});
test('corrupted pending Cloud journal fails closed on backup restore',()=>{
  const h=harness({records:[],idb:[]});h.storage.setItem(pending(OWNER,'chart364'),'{}');
  assert.throws(()=>restoreLocalBackupAtomically(h.storage,{[KEY]:JSON.stringify([chart()])},'replace'),/journal/);
  assert.equal(h.storage.getItem(KEY),null);
});
test('account-scoped deletion does not prohibit another owner with same chart ID',()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  const selected=selectClientBackupRestoreEntries({[OTHER_KEY]:JSON.stringify([chart('chart364',OTHER)])},OTHER_KEY);
  restoreLocalBackupAtomically(h.storage,selected.entries,'replace');
  assert.equal(JSON.parse(h.storage.getItem(OTHER_KEY))[0].id,'chart364');
});
test('local chart write failure rolls back new marker; old chart remains',()=>{
  const h=harness();const set=h.storage.setItem.bind(h.storage);
  h.storage.setItem=(key,value)=>{if(key===KEY)throw Error('FULL');set(key,value);};
  assert.equal(h.engine.deleteKundliRecord('chart364',OWNER).success,false);
  assert.equal(h.storage.getItem(marker(OWNER,'chart364')),null);
  assert.equal(JSON.parse(h.storage.getItem(KEY)).length,1);
});
test('corrupt existing scoped list with already-protected ID cannot be overwritten by restore',()=>{
  const h=harness();guard.prepareLocalKundliDeletion(h.storage,OWNER,'chart364');
  assert.throws(()=>restoreLocalBackupAtomically(h.storage,{[KEY]:JSON.stringify([chart('new364')])},'replace'),/हटाई हुई/);
  assert.equal(JSON.parse(h.storage.getItem(KEY))[0].id,'chart364');
});
test('async IndexedDB read finishing after deletion cannot resurrect chart',async()=>{
  const h=harness();let proceed;h.state.fetch=()=>new Promise(resolve=>{proceed=()=>resolve(h.state.idb);});
  const task=h.engine.syncSavedKundlisWithIndexedDb(OWNER);
  h.engine.deleteKundliRecord('chart364',OWNER);
  proceed();await task;
  assert.equal(JSON.parse(h.storage.getItem(KEY)).length,0);
});
test('async recovery re-reads latest list and preserves concurrent new records',async()=>{
  const h=harness({records:[],idb:[chart('old-idb')]});let proceed;
  h.state.fetch=()=>new Promise(resolve=>{proceed=()=>resolve(h.state.idb);});
  const task=h.engine.syncSavedKundlisWithIndexedDb(OWNER);
  h.storage.setItem(KEY,JSON.stringify([{...chart('new-local'),personName:'Different person'}]));
  proceed();await task;
  assert.deepEqual(JSON.parse(h.storage.getItem(KEY)).map(x=>x.id).sort(),['new-local','old-idb']);
});
test('deletion markers and pending journal are not exported in portable backup',()=>{
  const store=storageMock();guard.prepareLocalKundliDeletion(store,OWNER,'chart364');
  store.setItem(pending(OWNER,'chart364'),queueRow(OWNER,'chart364'));
  store.setItem(KEY,'[]');
  const portable=collectBackupEntries(store);
  assert.equal(portable[KEY],'[]');
  assert.equal(portable[marker(OWNER,'chart364')],undefined);
  assert.equal(portable[pending(OWNER,'chart364')],undefined);
});

test('verified remote deletion of an absent local chart marks the IDB-only stale record',async()=>{
  const h=harness({records:[]});
  assert.equal(h.engine.markConfirmedRemoteKundliDeletion(OWNER,'chart364'),true);
  assert.equal((await h.engine.syncSavedKundlisWithIndexedDb(OWNER)).length,0);
  assert.ok(h.storage.getItem(marker(OWNER,'chart364')));
  assert.deepEqual(h.state.removed,[{id:'chart364',userId:OWNER}]);
});
test('unverified owner cannot install a remote deletion barrier in another account',()=>{
  const h=harness();
  assert.equal(h.engine.markConfirmedRemoteKundliDeletion(OTHER,'chart364'),false);
  assert.equal(h.storage.getItem(marker(OTHER,'chart364')),null);
});
test('remote tombstone helper refuses to suppress an existing locally edited chart',()=>{
  const h=harness();
  assert.equal(h.engine.markConfirmedRemoteKundliDeletion(OWNER,'chart364'),false);
  assert.equal(h.storage.getItem(marker(OWNER,'chart364')),null);
});
test('Cloud acknowledgement cannot remove pending queue when marker persistence fails',()=>{
  const store=storageMock({[pending(OWNER,'chart364')]:queueRow(OWNER,'chart364')});globalThis.localStorage=store;
  const original=store.setItem.bind(store);
  store.setItem=(key,v)=>{if(key.startsWith(guard.LOCAL_KUNDLI_DELETE_PREFIX))throw Error('FULL');original(key,v);};
  assert.throws(()=>queue.acknowledgePendingCloudDeletion({id:'chart364',ownerId:OWNER,firebaseUid:'uid_phase364_a',deletedDigest:'a'.repeat(64),localUpdatedAt:'2026-11-16T09:00:00Z',nonce:'one'},true),/FULL/);
  assert.ok(store.getItem(pending(OWNER,'chart364')));
});
test('local deletion marker stores no birth date, person name, or notes',()=>{
  const h=harness();h.engine.deleteKundliRecord('chart364',OWNER);
  const raw=h.storage.getItem(marker(OWNER,'chart364'));
  assert.ok(raw);
  for(const forbidden of ['Preserve','1990-01-01','Private note','Delhi'])assert.equal(raw.includes(forbidden),false);
});
test('a filtered pending ID never reappears through selected multi-account ZIP-style restore',()=>{
  const h=harness({records:[],idb:[]});
  h.storage.setItem(pending(OWNER,'chart364'),queueRow(OWNER,'chart364'));
  const selected=selectClientBackupRestoreEntries({[KEY]:JSON.stringify([chart(),chart('ok')]),[OTHER_KEY]:JSON.stringify([chart('other',OTHER)])},KEY);
  const preview=planLocalBackupRestore(h.storage,selected.entries,'merge');
  assert.equal(preview.excludedDeletedKundlis,1);
  restoreLocalBackupAtomically(h.storage,selected.entries,'merge');
  assert.deepEqual(JSON.parse(h.storage.getItem(KEY)).map(x=>x.id),['ok']);
  assert.equal(h.storage.getItem(OTHER_KEY),null);
});

test('legacy unscoped migration cannot bypass a confirmed local deletion marker',()=>{
  const h=harness({records:[],idb:[]});
  guard.prepareLocalKundliDeletion(h.storage,OWNER,'chart364');
  h.storage.setItem('jyotish_saved_kundlis',JSON.stringify([chart()]));
  assert.equal(h.engine.getSavedKundlis(OWNER).length,0);
  assert.equal(JSON.parse(h.storage.getItem('jyotish_saved_kundlis'))[0].id,'chart364');
});
