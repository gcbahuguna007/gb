/** Actual kundliStorageEngine implementation, isolated authenticated localStorage.
 * No Firebase, network, test shortcuts or direct access to other owners' records. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as localDeletion from '../engine/localKundliDeletionGuard.ts';
const require = createRequire(import.meta.url);
let ts;
for (const item of ['typescript-compiler-api','typescript',process.env.JGB_TS_COMPILER_PATH].filter(Boolean)) {
  try { const dep = require(item); if (/^5\./.test(dep.version)) { ts = dep; break; } } catch { /* no deps */ }
}
if (!ts) throw new Error('TypeScript 5.8/5.9 is required for local deletion runtime tests');
const src = readFileSync(new URL('../engine/kundliStorageEngine.ts',import.meta.url),'utf8');
const js = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function createLocalHarness() {
  const state = { active: { id:'owner_A' }, auth: {isAuthenticated:true,userId:'owner_A'}, removedIdb:[], hooks:null, updates:0 };
  const data = new Map();
  const storage = {
    get length(){return data.size;}, key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null, setItem: (key,val) => data.set(key,String(val)),
    removeItem: key => data.delete(key), clear: () => data.clear(),
  };
  const modules = {
    './citiesData.ts': { OFFLINE_CITIES: [],resolveAuthoritativeLocation: () => null },
    './backupStorageAdapter.ts': { isBackupEligibleKey: () => false },
    './authSystem.ts': {getActiveUser: () => state.active,getAuthenticationState: () => state.auth},
    './localKundliDeletionGuard.ts':localDeletion,
    './cloudPendingDeletionQueue.ts': { preparePendingCloudDeletion: () => null,
      acknowledgePendingCloudDeletion: () => {}, hasPendingLocalDeletion: () => false },
    './dateOfBirthEngine.ts': {normalizeStoredBirthDateToIso: s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''},
    './birthplaceHierarchyEngine.ts': {isValidBirthplaceLocation: v => Number.isFinite(v.latitude) && Number.isFinite(v.longitude) && v.timezoneId === 'Asia/Kolkata'},
    './astroTimeResolution.ts': {resolveBirthTimeUTC: () => ({})},
    './indexedDbCacheEngine.ts': {
      cacheKundliToIndexedDb: async () => {},
      removeKundliFromIndexedDb: async (id,uid) => {state.removedIdb.push({id,uid});},
      getRecentlyViewedKundlisFromIndexedDb:async () =>[], getRecentlyViewedKundlisSync:() =>[],
    },
  };
  const exports = {};
  const ctx = {exports, require: name => {
    if (!(name in modules)) throw new Error(`Unexpected storage import ${name}`);
    return modules[name];
  },localStorage:storage, window: {dispatchEvent:() => state.updates++},CustomEvent:class {constructor(x){this.type=x;}}, console, Date};
  vm.runInNewContext(js,ctx,{filename:'kundliStorageEngine.transpiled.cjs'});
  const chart = (id='chart_A') => ({id,userId:'owner_A',personName:'A',birthDate:'1990-01-01',birthTime:'12:00',
    city:{name:'Delhi',latitude:28.6,longitude:77.2,timezone:5.5,timezoneId:'Asia/Kolkata'},
    coordinates:{latitude:28.6,longitude:77.2},timezoneOffset:5.5,timezoneId:'Asia/Kolkata',
    ayanamsha:'Lahiri',calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean',defaultDivision:1},
    updatedAt:'2026-11-16T10:00:00.000Z',savedAt:'2026-11-16T10:00:00.000Z',createdAt:'2026-11-16T10:00:00.000Z',schemaVersion:2,notes:''});
  const key=exports.getKundliStorageKeyForUser('owner_A');
  return {state,storage,key,chart,engine:exports};
}

test('Phase355: hook-free cloud deletion removes only the exact unchanged owner A chart from actual local storage and IDB', async () => {
  const {state,storage,key,chart,engine}=createLocalHarness();
  storage.setItem(key, JSON.stringify([chart(),chart('other')]));
  let cloudHooks=0;
  engine.registerCloudSyncHooks({onDelete:()=> cloudHooks++});
  const result=engine.removeKundliRecordFromCloud('chart_A','owner_A',chart().updatedAt);
  assert.equal(result.success,true);
  assert.deepEqual(JSON.parse(storage.getItem(key)).map(x=>x.id),['other']);
  await Promise.resolve();
  assert.deepEqual(state.removedIdb,[{id:'chart_A',uid:'owner_A'}]);
  assert.equal(cloudHooks,0,'cloud-origin deletion must not generate a second delete');
  assert.ok(state.updates>=1,'UI storage revision event required');
});
test('Phase355: stale local revision fails closed without changing storage', () => {
  const {storage,key,chart,engine}=createLocalHarness();
  const raw=JSON.stringify([chart()]);storage.setItem(key,raw);
  assert.equal(engine.removeKundliRecordFromCloud('chart_A','owner_A','stale').success,false);
  assert.equal(storage.getItem(key),raw);
});
test('Phase355: wrong owner and account switch cannot delete old owner customer data', () => {
  const {state,storage,key,chart,engine}=createLocalHarness();
  const raw=JSON.stringify([chart()]);storage.setItem(key,raw);
  assert.equal(engine.removeKundliRecordFromCloud('chart_A','owner_B',chart().updatedAt).success,false);
  state.active={id:'owner_B'};state.auth={isAuthenticated:true,userId:'owner_B'};
  assert.equal(engine.removeKundliRecordFromCloud('chart_A','owner_A',chart().updatedAt).success,false);
  assert.equal(storage.getItem(key),raw);
});
test('Phase355: corrupt local storage blocks cloud deletion without rewriting collection', () => {
  const {storage,key,chart,engine}=createLocalHarness();
  storage.setItem(key,'{"corrupt":true}');
  assert.equal(engine.removeKundliRecordFromCloud('chart_A','owner_A',chart().updatedAt).success,false);
  assert.equal(storage.getItem(key),'{"corrupt":true}');
});
