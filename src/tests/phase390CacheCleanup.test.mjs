import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrComputeDerived, getOrComputeDailyPanchang, getCalculationCacheStats,
  clearPersistentCalculationCaches, hydrateCalculationCacheFromIndexedDb } from '../engine/calculationCache.ts';
import { getIndexedDbCacheStatsSync, clearIndexedDbCache, cachePanchangToIndexedDb,
  flushPendingCalculationL2Writes, loadAllCalculationL2EntriesFromIndexedDb, cacheKundliToIndexedDb } from '../engine/indexedDbCacheEngine.ts';
import { DEFAULT_LAGNA_EXTRAS, saveLagnaExtras, loadLagnaExtras } from '../engine/lagnaExtrasPreferences.ts';

const mem = new Map();
globalThis.localStorage = {
  getItem(key) {return mem.get(key) ?? null},
  setItem(key,value) {mem.set(key,String(value))},
  removeItem(key) {mem.delete(key)}
};

test('phase390: computed purge clears both L1 and L2 without stale hydration', async () => {
  await clearIndexedDbCache('all');
  getOrComputeDerived('phase390:derived', () => ({ x:1 }));
  getOrComputeDailyPanchang('phase390:daily', () => ({ x:2 }));
  await flushPendingCalculationL2Writes();
  assert.ok(getIndexedDbCacheStatsSync().calculationL2Count >= 2);
  assert.ok(getCalculationCacheStats().derivedCacheSize >= 1);
  await clearPersistentCalculationCaches();
  assert.equal(getCalculationCacheStats().derivedCacheSize,0);
  assert.equal(getCalculationCacheStats().panchangCacheSize,0);
  assert.equal(getIndexedDbCacheStatsSync().calculationL2Count,0);
  assert.deepEqual(await loadAllCalculationL2EntriesFromIndexedDb(),[]);
  assert.deepEqual(await hydrateCalculationCacheFromIndexedDb(), { planetsHydrated:0,panchangHydrated:0,derivedHydrated:0 });
});

test('phase390: scheduled persistence must not reappear after clear', async () => {
  getOrComputeDerived('phase390:queued',()=>({value:2}));
  await clearPersistentCalculationCaches();
  await new Promise(resolve=>setTimeout(resolve,210));
  assert.equal(getIndexedDbCacheStatsSync().calculationL2Count,0);
  assert.equal(getCalculationCacheStats().derivedCacheSize,0);
});

test('phase390: in-flight flush and purge cannot resurrect old entries', async () => {
  getOrComputeDerived('phase390:flight',()=>({value:3}));
  const flushing=flushPendingCalculationL2Writes();
  await clearPersistentCalculationCaches();
  await flushing;
  assert.equal(getIndexedDbCacheStatsSync().calculationL2Count,0);
});

test('phase390: computed purge also clears offline panchang while preserving user-set options', async () => {
  await cachePanchangToIndexedDb({cacheKey:'phase390:test',dateStr:'2026-11-17',locationName:'Delhi',latitude:28.6,longitude:77.2,timezone:5.5,panchangPayload:{tithi:{number:12}}});
  assert.equal(getIndexedDbCacheStatsSync().panchangCacheCount,1);
  saveLagnaExtras({...DEFAULT_LAGNA_EXTRAS,enabled:true,outerPlanets:true,upagrahas:true});
  await clearPersistentCalculationCaches();
  assert.equal(getIndexedDbCacheStatsSync().panchangCacheCount,0);
  assert.equal(loadLagnaExtras().enabled,true);
  await clearIndexedDbCache('all');
});

test('phase458: main settings-only visibility, setting subscription and certification notices', async () => {
  const {readFileSync}=await import('node:fs');
  const src=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(src,/lagna-extras-quick-toggle/);
  assert.match(src,/filterVisibleExtraBodies\(/);
  assert.match(src,/subscribeToLagnaExtras/);
  assert.match(src,/clearPersistentCalculationCaches\(/);
  assert.match(src,/ashtakavarga-certification-status/);
  assert.match(src,/शास्त्रीय पाठांतर का प्रमाणन लंबित/);
  assert.match(src,/चेष्टाबल की मध्य\/शीघ्रोच्च विधि/);
});

test('phase390: cleaning computed caches preserves user Kundli records but removes derived snapshots', async () => {
  await clearIndexedDbCache('all');
  await cacheKundliToIndexedDb({
    id:'phase390-saved-kundli', personName:'Sample', birthDate:'2002-01-15',birthTime:'12:14',
    city:{name:'Delhi',latitude:28.6,longitude:77.2,timezone:5.5},ayanamsha:'Lahiri'
  },{planetsPayload:{planets:[{id:'sun'}]}});
  assert.equal(getIndexedDbCacheStatsSync().kundliHistoryCount,1);
  assert.equal(getIndexedDbCacheStatsSync().kundliSnapshotCount,1);
  await clearPersistentCalculationCaches();
  assert.equal(getIndexedDbCacheStatsSync().kundliHistoryCount,1);
  assert.equal(getIndexedDbCacheStatsSync().kundliSnapshotCount,0);
  await clearIndexedDbCache('all');
});

test('phase390: primary settings display cache maintenance and extra-graha settings',async()=>{
  const {readFileSync}=await import('node:fs');
  const main=readFileSync(new URL('../components/HomePageHub.tsx',import.meta.url),'utf8');
  const maintenance=readFileSync(new URL('../components/CalculationCacheMaintenance.tsx',import.meta.url),'utf8');
  assert.match(main, /<LagnaExtrasSettings \/>/);
  assert.match(main, /<CalculationCacheMaintenance \/>/);
  assert.match(maintenance, /main-settings-clear-persistent-cache/);
  assert.match(maintenance, /clearPersistentCalculationCaches/);
});
