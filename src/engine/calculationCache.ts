/**
 * Deterministic Astrological & Astronomical Calculation Cache Engine
 *
 * Provides:
 * - Bounded LRU caching for expensive ephemeris (`calculateVedicPlanets`),
 *   Panchang (`calculateDailyPanchang`), Divisional Charts (`D1..D60`),
 *   and heavy multi-system analyses (Shadbala, Ashtakavarga, Jaimini, KP, BTR, Muhurat).
 * - Defensive deep-cloning so callers cannot mutate cached results.
 * - Automatic & explicit cache invalidation when birth data (date, time, coordinates,
 *   timezone, or ayanamsha) changes.
 * - Hit/miss/invalidation metrics for verification and unit testing.
 */

import {
  persistCalculationL2Entry,
  loadAllCalculationL2EntriesFromIndexedDb,
  clearIndexedDbCache
} from './indexedDbCacheEngine.ts';

export interface BirthDataCacheParams {
  birthDate: string;
  birthTime: string;
  latitude: number;
  longitude: number;
  timezoneOffset?: number;
  timezoneId?: string;
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP' | string;
  nodeMode?: 'Mean' | 'True' | string;
  houseSystem?: 'Equal' | 'Sripati' | 'Placidus' | string;
}

export interface CalculationCacheStats {
  planetsHits: number;
  planetsMisses: number;
  panchangHits: number;
  panchangMisses: number;
  derivedHits: number;
  derivedMisses: number;
  invalidations: number;
  activeBirthKey: string | null;
  planetsCacheSize: number;
  panchangCacheSize: number;
  derivedCacheSize: number;
}

class BoundedLRUCache<V> {
  private map = new Map<string, V>();
  private readonly maxEntries: number;

  constructor(maxEntries: number = 128) {
    this.maxEntries = maxEntries;
  }

  get(key: string): V | undefined {
    const val = this.map.get(key);
    if (val !== undefined) {
      // Refresh LRU order
      this.map.delete(key);
      this.map.set(key, val);
    }
    return val;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, value);
  }

  deleteByPrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.map.keys()) {
      if (key.startsWith(prefix)) {
        this.map.delete(key);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

const planetsCache = new BoundedLRUCache<any>(256);
const panchangCache = new BoundedLRUCache<any>(750);
const derivedCache = new BoundedLRUCache<any>(512);

let stats = {
  planetsHits: 0,
  planetsMisses: 0,
  panchangHits: 0,
  panchangMisses: 0,
  derivedHits: 0,
  derivedMisses: 0,
  invalidations: 0,
  activeBirthKey: null as string | null
};

/**
 * Fast, safe deep clone that preserves Date instances and nested objects/arrays
 * so callers cannot mutate cached astronomical structures.
 */
export function cloneCachedValue<T>(val: T): T {
  if (val === null || typeof val !== 'object') {
    return val;
  }
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(val);
    } catch {
      // Fallback to manual recursive clone below if structuredClone fails
    }
  }
  if (val instanceof Date) {
    return new Date(val.getTime()) as unknown as T;
  }
  if (Array.isArray(val)) {
    const len = val.length;
    const arr = new Array(len);
    for (let i = 0; i < len; i++) {
      arr[i] = cloneCachedValue(val[i]);
    }
    return arr as unknown as T;
  }
  const copy: Record<string, any> = {};
  for (const key of Object.keys(val as Record<string, any>)) {
    copy[key] = cloneCachedValue((val as Record<string, any>)[key]);
  }
  return copy as T;
}

/**
 * Generates a canonical, collision-free cache key for a birth chart profile.
 * Any change to date, time, latitude, longitude, timezone, ayanamsha, nodeMode, or houseSystem
 * produces a distinct cache key.
 */
export function createBirthDataCacheKey(params: BirthDataCacheParams): string {
  const latStr = String(Number(params.latitude));
  const lonStr = String(Number(params.longitude));
  const tzOffStr = params.timezoneOffset !== undefined ? String(Number(params.timezoneOffset)) : 'auto';
  const tzIdStr = params.timezoneId || 'offset';
  const ayanStr = params.ayanamsha || 'Lahiri';
  const nodeStr = params.nodeMode || 'Mean';
  const houseStr = params.houseSystem || 'Equal';
  return `birth:v2:${params.birthDate}|${params.birthTime}|${latStr}|${lonStr}|${tzOffStr}|${tzIdStr}|${ayanStr}|${nodeStr}|${houseStr}`;
}

/**
 * Generates a canonical cache key for `calculateVedicPlanets`.
 */
export function createVedicPlanetsCacheKey(
  date: Date,
  lat: number,
  lon: number,
  ayanamshaChoice: string = 'Lahiri',
  nodeMode: string = 'Mean',
  houseSystemChoice: string = 'Equal'
): string {
  const timeMs = date instanceof Date ? date.getTime() : Number(date);
  return `vp:v2:${timeMs}|${String(Number(lat))}|${String(Number(lon))}|${ayanamshaChoice}|${nodeMode}|${houseSystemChoice}`;
}

/**
 * Generates a canonical cache key for `calculateDailyPanchang`.
 */
export function createDailyPanchangCacheKey(
  dateInput: Date | string,
  lat: number,
  lon: number,
  timezoneOffset?: number | string,
  timezoneId?: string,
  observerElevationMeters?: number
): string {
  const datePart = typeof dateInput === 'string'
    ? `str:${dateInput}`
    : `ms:${dateInput.getTime()}`;
  const tzOffPart = timezoneOffset !== undefined ? String(timezoneOffset) : '';
  const tzIdPart = timezoneId || '';
  // Distinguish the default sea-level assumption from explicitly supplied
  // height, so cached sunrise/Ishtakala never mixes elevations.
  const elevationPart = observerElevationMeters === undefined ? 'default-sea-level' : String(observerElevationMeters);
  return `dp:${datePart}|${String(Number(lat))}|${String(Number(lon))}|${tzOffPart}|${tzIdPart}|elevation:${elevationPart}`;
}

/**
 * Tracks active birth data in UI/engine workflows and automatically invalidates
 * cached derived chart computations when birth data changes.
 */
export function notifyBirthDataChanged(params: BirthDataCacheParams | string): {
  changed: boolean;
  key: string;
} {
  const nextKey = typeof params === 'string' ? params : createBirthDataCacheKey(params);
  if (stats.activeBirthKey !== null && stats.activeBirthKey !== nextKey) {
    derivedCache.clear();
    stats.invalidations++;
    stats.activeBirthKey = nextKey;
    return { changed: true, key: nextKey };
  }
  stats.activeBirthKey = nextKey;
  return { changed: false, key: nextKey };
}

/**
 * Explicitly invalidates calculation caches (e.g., when birth data is edited or reset).
 */
export function invalidateCalculationCache(scope: 'all' | 'derived' | 'planets' | 'panchang' = 'all'): void {
  if (scope === 'all' || scope === 'planets') {
    planetsCache.clear();
  }
  if (scope === 'all' || scope === 'panchang') {
    panchangCache.clear();
  }
  if (scope === 'all' || scope === 'derived') {
    derivedCache.clear();
  }
  stats.invalidations++;
}

/**
 * User-facing complete computed-cache purge. Removes L1 plus persistent L2,
 * offline Panchang and computed Kundli snapshots, but not saved Kundli records.
 * Repeats L1 invalidation after the async delete to avoid stale in-flight results.
 */
export async function clearPersistentCalculationCaches(): Promise<void> {
  invalidateCalculationCache('all');
  try {
    await clearIndexedDbCache('computed');
  } finally {
    invalidateCalculationCache('all');
  }
}

/**
 * Cached wrapper helper for `calculateVedicPlanets`.
 */
export function getOrComputeVedicPlanets<T>(
  key: string,
  computeFn: () => T
): T {
  const cached = planetsCache.get(key);
  if (cached !== undefined) {
    stats.planetsHits++;
    return cloneCachedValue(cached);
  }
  stats.planetsMisses++;
  const computed = computeFn();
  const cloned = cloneCachedValue(computed);
  planetsCache.set(key, cloned);
  void persistCalculationL2Entry('planets', key, cloned);
  return computed;
}

/**
 * Cached wrapper helper for `calculateDailyPanchang`.
 */
export function getOrComputeDailyPanchang<T>(
  key: string,
  computeFn: () => T
): T {
  const cached = panchangCache.get(key);
  if (cached !== undefined) {
    stats.panchangHits++;
    return cloneCachedValue(cached);
  }
  stats.panchangMisses++;
  const computed = computeFn();
  const cloned = cloneCachedValue(computed);
  panchangCache.set(key, cloned);
  void persistCalculationL2Entry('panchang', key, cloned);
  return computed;
}

/** Read an existing derived result without creating a placeholder cache entry. */
export function getCachedDerived<T>(key: string): T | undefined {
  const cached = derivedCache.get(key);
  if (cached === undefined) {
    stats.derivedMisses++;
    return undefined;
  }
  stats.derivedHits++;
  return cloneCachedValue(cached) as T;
}

/** Store a completed worker result without recomputing it. */
export function setCachedDerived<T>(key: string, value: T): void {
  if (value === undefined) return;
  const snapshot = cloneCachedValue(value);
  derivedCache.set(key, snapshot);
  void persistCalculationL2Entry('derived', key, snapshot);
}

/**
 * Cached wrapper helper for derived astrological calculations
 * (Divisional charts, Ashtakavarga, Shadbala, Jaimini, KP, BTR, Muhurat).
 */
export function getOrComputeDerived<T>(
  key: string,
  computeFn: () => T
): T {
  const cached = derivedCache.get(key);
  if (cached !== undefined) {
    stats.derivedHits++;
    return cloneCachedValue(cached);
  }
  stats.derivedMisses++;
  const computed = computeFn();
  const cloned = cloneCachedValue(computed);
  derivedCache.set(key, cloned);
  void persistCalculationL2Entry('derived', key, cloned);
  return computed;
}

/**
 * Hydrates L1 in-memory LRU caches (`planetsCache`, `panchangCache`, `derivedCache`)
 * from L2 IndexedDB storage so offline reloads immediately serve cached Kundli & Panchang data.
 */
export async function hydrateCalculationCacheFromIndexedDb(): Promise<{
  planetsHydrated: number;
  panchangHydrated: number;
  derivedHydrated: number;
}> {
  const entries = await loadAllCalculationL2EntriesFromIndexedDb();
  let planetsHydrated = 0;
  let panchangHydrated = 0;
  let derivedHydrated = 0;

  for (const item of entries) {
    if (!item || !item.key) continue;
    if (item.scope === 'planets') {
      planetsCache.set(item.key, cloneCachedValue(item.value));
      planetsHydrated++;
    } else if (item.scope === 'panchang') {
      panchangCache.set(item.key, cloneCachedValue(item.value));
      panchangHydrated++;
    } else if (item.scope === 'derived') {
      derivedCache.set(item.key, cloneCachedValue(item.value));
      derivedHydrated++;
    }
  }

  return { planetsHydrated, panchangHydrated, derivedHydrated };
}

/**
 * Returns current cache hit/miss/invalidation statistics.
 */
export function getCalculationCacheStats(): CalculationCacheStats {
  return {
    ...stats,
    planetsCacheSize: planetsCache.size,
    panchangCacheSize: panchangCache.size,
    derivedCacheSize: derivedCache.size
  };
}

/**
 * Resets cache statistics and optionally clears all cached entries.
 */
export function resetCalculationCacheStats(clearEntries: boolean = false): void {
  if (clearEntries) {
    planetsCache.clear();
    panchangCache.clear();
    derivedCache.clear();
  }
  stats = {
    planetsHits: 0,
    planetsMisses: 0,
    panchangHits: 0,
    panchangMisses: 0,
    derivedHits: 0,
    derivedMisses: 0,
    invalidations: 0,
    activeBirthKey: null
  };
}
