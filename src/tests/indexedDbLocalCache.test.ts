import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

class MockLocalStorage {
  public store: Record<string, string> = {};
  get length(): number {
    return Object.keys(this.store).length;
  }
  key(index: number): string | null {
    return Object.keys(this.store)[index] ?? null;
  }
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key: string, val: string): void {
    this.store[key] = String(val);
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
}

const mockStorage = new MockLocalStorage();
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = mockStorage;

import {
  serializeForIndexedDb,
  deserializeFromIndexedDb,
  initIndexedDbCache,
  cacheKundliToIndexedDb,
  getRecentlyViewedKundlisFromIndexedDb,
  getCachedKundliSnapshotFromIndexedDb,
  removeKundliFromIndexedDb,
  cachePanchangToIndexedDb,
  getCachedPanchangFromIndexedDb,
  getRecentPanchangEntriesFromIndexedDb,
  getIndexedDbCacheStats,
  clearIndexedDbCache
} from '../engine/indexedDbCacheEngine.ts';
import {
  calculateVedicPlanets,
  calculateDailyPanchang
} from '../engine/astronomy.ts';
import { calculateDivisionalChart } from '../engine/vargaEngine.ts';
import { calculateVimshottariDasha } from '../engine/dashaEngine.ts';
import { calculateAshtakavarga } from '../engine/ashtakavargaEngine.ts';
import {
  getOrComputeDerived,
  getCalculationCacheStats,
  resetCalculationCacheStats,
  hydrateCalculationCacheFromIndexedDb
} from '../engine/calculationCache.ts';
import {
  saveKundliRecord,
  getSavedKundlis,
  deleteKundliRecord,
  recordKundliViewedInIndexedDb,
  syncSavedKundlisWithIndexedDb
} from '../engine/kundliStorageEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

test('IndexedDB Local Caching Layer for Kundli Data & Panchang Suite', async (t) => {
  const delhiCity = OFFLINE_CITIES.find(c => c.name === 'New Delhi') || OFFLINE_CITIES[0];
  const varanasiCity = OFFLINE_CITIES.find(c => c.name === 'Varanasi') || OFFLINE_CITIES[1];

  await t.test('1. Lossless Date serialization & revival preserves exact Date instances in nested Kundli Dasha & Panchang structures', () => {
    const birthDate = new Date('1985-08-15T01:00:00.000Z');
    const dashas = calculateVimshottariDasha(105.4, birthDate, 2);

    const serialized = serializeForIndexedDb({
      birthDate,
      dashas
    });
    const revived = deserializeFromIndexedDb<{
      birthDate: Date;
      dashas: typeof dashas;
    }>(serialized);

    assert.ok(revived.birthDate instanceof Date, 'Revived birthDate must be a Date instance');
    assert.equal(revived.birthDate.getTime(), birthDate.getTime());
    assert.equal(revived.dashas.length, dashas.length);
    assert.ok(revived.dashas[0].startDate instanceof Date, 'Dasha startDate must be revived as a Date instance');
    assert.ok(revived.dashas[0].endDate instanceof Date, 'Dasha endDate must be revived as a Date instance');
    assert.equal(revived.dashas[0].startDate.getTime(), dashas[0].startDate.getTime());
    assert.equal(revived.dashas[0].endDate.getTime(), dashas[0].endDate.getTime());
    assert.ok(
      revived.dashas[0].subPeriods?.[0]?.startDate instanceof Date,
      'Nested Antardasha startDate must be revived as a Date instance'
    );
  });

  await t.test('2. Kundli record & computed snapshot caching in IndexedDB with lastAccessedAt ordering and per-user isolation', async () => {
    mockStorage.clear();
    await clearIndexedDbCache('all');
    await initIndexedDbCache();

    const save1 = saveKundliRecord({
      personName: 'अंकिता बहुगुणा',
      birthDate: '1993-07-18',
      birthTime: '08:15',
      city: delhiCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(save1.success, true);

    const save2 = saveKundliRecord({
      personName: 'रोहित शर्मा',
      birthDate: '1990-11-04',
      birthTime: '14:30',
      city: varanasiCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(save2.success, true);

    const birthUtc1 = new Date('1993-07-18T02:45:00.000Z');
    const chart1 = calculateVedicPlanets(birthUtc1, delhiCity.latitude, delhiCity.longitude, 'Lahiri');
    const d9Chart1 = calculateDivisionalChart(chart1.planets, chart1.ascendant, 9);
    const moon1 = chart1.planets.find(p => p.id === 'moon')!;
    const dasha1 = calculateVimshottariDasha(moon1.longitude, birthUtc1, 2);
    const av1 = calculateAshtakavarga(chart1.planets, chart1.ascendant);

    await recordKundliViewedInIndexedDb(save1.kundli!, {
      birthCacheKey: 'birth:1993-07-18|08:15|delhi',
      summary: {
        lagnaHindi: chart1.ascendant.signHindiName,
        rashiHindi: moon1.signHindiName,
        nakshatraHindi: moon1.nakshatraHindiName,
        activeMahadashaHindi: dasha1[0].hindiLord
      },
      planetsPayload: chart1,
      d9Payload: d9Chart1,
      dashaPayload: dasha1,
      ashtakavargaPayload: av1
    });

    const ownerUserId = save1.kundli!.userId;
    const recentList = await getRecentlyViewedKundlisFromIndexedDb(ownerUserId, 10);
    assert.equal(recentList.length, 2, 'Both saved/viewed Kundlis must be stored in IndexedDB history');
    assert.equal(
      recentList[0].kundli.personName,
      'अंकिता बहुगुणा',
      'Most recently viewed Kundli must appear first in IndexedDB history'
    );
    assert.equal(recentList[0].summary?.lagnaHindi, chart1.ascendant.signHindiName);

    // Retrieve full computed snapshot offline
    const snapshot = await getCachedKundliSnapshotFromIndexedDb(save1.kundli!.id, ownerUserId);
    assert.ok(snapshot, 'Must retrieve full computed Kundli snapshot from IndexedDB');
    assert.equal(snapshot.personName, 'अंकिता बहुगुणा');
    assert.equal(snapshot.planetsPayload.ascendant.longitude, chart1.ascendant.longitude);
    assert.equal(snapshot.d9Payload.ascendant.signIndex, d9Chart1.ascendant.signIndex);
    assert.equal(snapshot.ashtakavargaPayload.totalBindus, 337);
    assert.ok(snapshot.dashaPayload[0].startDate instanceof Date, 'Snapshot Dasha dates must be revived as Date objects');

    // Cross-user isolation check
    const otherUserSnap = await getCachedKundliSnapshotFromIndexedDb(save1.kundli!.id, 'unauthorized_other_user_id');
    assert.equal(otherUserSnap, null, 'Other user scope must not access active user Kundli snapshot');

    // Offline recovery when localStorageScoped Kundli key is cleared
    const scopedKey = Object.keys(mockStorage.store).find(k => k.startsWith('jyotish_kundlis_v2_'));
    if (scopedKey) {
      mockStorage.removeItem(scopedKey);
    }
    assert.equal(getSavedKundlis().length, 0, 'Scoped Kundli list is empty before IndexedDB sync');
    const restored = await syncSavedKundlisWithIndexedDb();
    assert.equal(restored.length, 2, 'syncSavedKundlisWithIndexedDb must restore Kundlis from IndexedDB when localStorage was cleared');

    // Delete Kundli removes from both localStorage and IndexedDB
    deleteKundliRecord(save2.kundli!.id);
    const afterDelete = await getRecentlyViewedKundlisFromIndexedDb(ownerUserId, 10);
    assert.equal(afterDelete.some(e => e.kundliId === save2.kundli!.id), false);
  });

  await t.test('3. Daily Panchang & Muhurat caching in IndexedDB for instant offline access', async () => {
    await clearIndexedDbCache('panchang');

    const dateStr = '2026-08-15';
    const panchang = calculateDailyPanchang(
      dateStr,
      varanasiCity.latitude,
      varanasiCity.longitude,
      varanasiCity.timezone,
      varanasiCity.timezoneId
    );
    const cacheKey = `panchangView:${dateStr}|${varanasiCity.latitude.toFixed(4)}|${varanasiCity.longitude.toFixed(4)}|5.5|Asia/Kolkata`;

    await cachePanchangToIndexedDb({
      cacheKey,
      dateStr,
      locationName: varanasiCity.name,
      hindiLocationName: varanasiCity.hindiName,
      latitude: varanasiCity.latitude,
      longitude: varanasiCity.longitude,
      timezone: varanasiCity.timezone,
      timezoneId: varanasiCity.timezoneId,
      panchangPayload: panchang,
      choghadiyaPayload: { day: [{ name: 'शुभ' }], night: [] }
    });

    const cachedEntry = await getCachedPanchangFromIndexedDb(cacheKey);
    assert.ok(cachedEntry, 'Must retrieve cached Daily Panchang from IndexedDB');
    assert.equal(cachedEntry.dateStr, dateStr);
    assert.equal(cachedEntry.panchangPayload.tithi.number, panchang.tithi.number);
    assert.equal(cachedEntry.panchangPayload.nakshatra.index, panchang.nakshatra.index);
    assert.equal(cachedEntry.panchangPayload.sunrise, panchang.sunrise);
    assert.ok(cachedEntry.tithiSummary && cachedEntry.tithiSummary.length > 0);

    const recentPanchangs = await getRecentPanchangEntriesFromIndexedDb(5);
    assert.equal(recentPanchangs.length, 1);
    assert.equal(recentPanchangs[0].dateStr, dateStr);
  });

  await t.test('4. Two-Tier L1 (Memory) + L2 (IndexedDB) Hydration: Offline reload serves cached Kundli & Panchang with zero recalculation', async () => {
    await clearIndexedDbCache('calculations');
    resetCalculationCacheStats(true);

    const birthUtc = new Date('1996-03-25T04:30:00.000Z');
    const lat = 25.3176;
    const lon = 82.9739;

    // 1. Compute while online / initial session -> populates L1 and persists to L2 IndexedDB
    const initialChart = calculateVedicPlanets(birthUtc, lat, lon, 'Lahiri');
    const initialPanchang = calculateDailyPanchang('2026-10-20', lat, lon, 5.5, 'Asia/Kolkata');
    const initialDerived = getOrComputeDerived('custom:offline-test-key', () => ({
      score: 94.5,
      computedAt: new Date('2026-10-20T00:00:00.000Z')
    }));

    assert.ok(getCalculationCacheStats().planetsMisses >= 1);
    assert.equal(getCalculationCacheStats().panchangMisses, 1);
    assert.equal(getCalculationCacheStats().derivedMisses, 1);

    // 2. Simulate full browser reload / offline cold start by wiping L1 memory caches completely
    resetCalculationCacheStats(true);
    assert.equal(getCalculationCacheStats().planetsCacheSize, 0);
    assert.equal(getCalculationCacheStats().panchangCacheSize, 0);
    assert.equal(getCalculationCacheStats().derivedCacheSize, 0);

    // 3. Hydrate L1 from L2 IndexedDB
    const hydrated = await hydrateCalculationCacheFromIndexedDb();
    assert.ok(hydrated.planetsHydrated >= 1, 'Must hydrate planets cache from IndexedDB');
    assert.ok(hydrated.panchangHydrated >= 1, 'Must hydrate panchang cache from IndexedDB');
    assert.ok(hydrated.derivedHydrated >= 1, 'Must hydrate derived cache from IndexedDB');

    // 4. Subsequent calls hit L1 immediately with 0 misses (zero recalculation needed!)
    const offlineChart = calculateVedicPlanets(birthUtc, lat, lon, 'Lahiri');
    const offlinePanchang = calculateDailyPanchang('2026-10-20', lat, lon, 5.5, 'Asia/Kolkata');
    let derivedRecomputed = false;
    const offlineDerived = getOrComputeDerived('custom:offline-test-key', () => {
      derivedRecomputed = true;
      return { score: 0, computedAt: new Date() };
    });

    const postHydrationStats = getCalculationCacheStats();
    assert.equal(postHydrationStats.planetsMisses, 0, 'Hydrated Kundli planets must not recompute');
    assert.ok(postHydrationStats.planetsHits >= 1, 'Hydrated Kundli planets must be a cache hit');
    assert.equal(postHydrationStats.panchangMisses, 0, 'Hydrated Panchang must not recompute');
    assert.equal(postHydrationStats.panchangHits, 1, 'Hydrated Panchang must be a cache hit');
    assert.equal(derivedRecomputed, false, 'Hydrated derived calculation must not recompute');
    assert.equal(offlineChart.ascendant.longitude, initialChart.ascendant.longitude);
    assert.equal(offlinePanchang.tithi.number, initialPanchang.tithi.number);
    assert.equal(offlineDerived.score, initialDerived.score);
    assert.ok(offlineDerived.computedAt instanceof Date);

    const idbStats = await getIndexedDbCacheStats();
    assert.equal(idbStats.isReady, true);
    assert.ok(idbStats.calculationL2Count >= 3);
  });

  await t.test('5. UI Integration in KundliManagerView.tsx and DailyPanchangView.tsx exposes IndexedDB offline cache status & quick-access', () => {
    const kundliSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
      'utf8'
    );
    const panchangSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );

    assert.ok(
      !kundliSource.includes('data-testid="indexeddb-offline-cache-bar"'),
      'Open Kundli should not show internal cache state as a public status bar'
    );
    assert.ok(
      !kundliSource.includes('data-testid="indexeddb-recent-kundlis-list"'),
      'Open Kundli should keep only the searchable saved record list'
    );
    assert.ok(kundliSource.includes('recordKundliViewedInIndexedDb('),
      'Hidden offline history caching must remain active');
    assert.ok(
      kundliSource.includes('data-testid="kundli-indexeddb-status-card"'),
      'KundliManagerView Setting -> Record tab must render kundli-indexeddb-status-card'
    );
    assert.ok(
      panchangSource.includes('data-testid="panchang-indexeddb-cache-badge"'),
      'DailyPanchangView must render panchang-indexeddb-cache-badge'
    );
    assert.ok(
      panchangSource.includes('data-testid="panchang-recent-cached-strip"'),
      'DailyPanchangView must render panchang-recent-cached-strip for cached Panchangs'
    );
  });
});
