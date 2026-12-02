/**
 * IndexedDB Local Caching & Offline Persistence Engine
 * (कुंडली डेटा और पंचांग के लिए IndexedDB आधारित लोकल कैशिंग लेयर)
 *
 * Provides a zero-dependency, two-tier (L1 Memory + L2 IndexedDB) local caching layer for:
 * 1. Previously viewed & saved Kundlis (`kundli_history` store) with per-user isolation (`userId`),
 *    `lastAccessedAt` ordering, view counts, and quick Vedic summaries (Lagna, Rashi, Nakshatra, Dasha).
 * 2. Full computed Kundli snapshots (`kundli_snapshots` store) including D1 chart, D9 Navamsha,
 *    Vimshottari Dashas, and Ashtakavarga with lossless Date serialization/revival.
 * 3. Daily Panchang & Muhurat/Choghadiya payloads (`panchang_cache` store) keyed by date + coordinates + timezone.
 * 4. Low-level L2 astronomical calculation cache (`calculation_l2_cache` store) backing `calculationCache.ts`.
 *
 * Automatically falls back to an in-memory store when `indexedDB` is unavailable (e.g. Node.js test runner),
 * while using native browser `window.indexedDB` in all browser / offline PWA contexts.
 */

import type { SavedKundli } from './kundliStorageEngine.ts';
import type { CityLocation } from './citiesData.ts';

export const IDB_CACHE_DB_NAME = 'jyotish_offline_cache_idb_v1';
export const IDB_CACHE_DB_VERSION = 1;

export const IDB_STORE_KUNDLI_HISTORY = 'kundli_history';
export const IDB_STORE_KUNDLI_SNAPSHOTS = 'kundli_snapshots';
export const IDB_STORE_PANCHANG_CACHE = 'panchang_cache';
export const IDB_STORE_CALCULATION_L2 = 'calculation_l2_cache';

const MAX_KUNDLI_HISTORY_PER_USER = 100;
const MAX_KUNDLI_SNAPSHOTS_TOTAL = 150;
const MAX_PANCHANG_CACHE_ENTRIES = 180;
const MAX_CALCULATION_L2_ENTRIES = 400;

export interface KundliQuickSummary {
  lagnaHindi: string;
  rashiHindi: string;
  nakshatraHindi: string;
  activeMahadashaHindi?: string;
  activeAntardashaHindi?: string;
}

export interface IndexedDbKundliHistoryEntry {
  entryKey: string; // `${userId}::${kundliId}`
  userId: string;
  kundliId: string;
  kundli: SavedKundli;
  birthCacheKey: string;
  lastAccessedAt: string; // ISO string
  accessCount: number;
  summary?: KundliQuickSummary;
}

export interface IndexedDbKundliSnapshot {
  snapshotKey: string; // `${userId}::${birthCacheKey}`
  userId: string;
  kundliId?: string;
  birthCacheKey: string;
  personName: string;
  birthDate: string;
  birthTime: string;
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  summary?: KundliQuickSummary;
  planetsPayload: unknown;
  d9Payload?: unknown;
  dashaPayload?: unknown;
  ashtakavargaPayload?: unknown;
  updatedAt: string; // ISO string
  lastAccessedAt: string; // ISO string
}

export interface IndexedDbPanchangEntry {
  cacheKey: string;
  dateStr: string; // YYYY-MM-DD
  locationName: string;
  hindiLocationName: string;
  latitude: number;
  longitude: number;
  timezone: number;
  timezoneId?: string;
  tithiSummary?: string;
  nakshatraSummary?: string;
  varaSummary?: string;
  sunrise?: string;
  sunset?: string;
  panchangPayload: unknown;
  choghadiyaPayload?: unknown;
  inauspiciousPayload?: unknown;
  auspiciousPayload?: unknown;
  festivalsPayload?: unknown;
  updatedAt: string; // ISO string
  lastAccessedAt: string; // ISO string
}

export type CalculationL2Scope = 'planets' | 'panchang' | 'derived';

export interface IndexedDbCalculationL2Entry {
  entryId: string; // `${scope}::${key}`
  scope: CalculationL2Scope;
  key: string;
  payload: unknown;
  updatedAt: number;
}

export interface IndexedDbCacheStats {
  backend: 'indexeddb' | 'memory';
  isReady: boolean;
  kundliHistoryCount: number;
  kundliSnapshotCount: number;
  panchangCacheCount: number;
  calculationL2Count: number;
  lastSyncedAt: string | null;
}

// --- Lossless Date Serialization & Revival ---

const DATE_TAG_KEY = '__jyotishDateIso';

interface SerializedDateTag {
  [DATE_TAG_KEY]: string;
}

function isSerializedDateTag(val: unknown): val is SerializedDateTag {
  return (
    Boolean(val) &&
    typeof val === 'object' &&
    !Array.isArray(val) &&
    Object.keys(val as Record<string, unknown>).length === 1 &&
    typeof (val as Record<string, unknown>)[DATE_TAG_KEY] === 'string'
  );
}

/**
 * Recursively transforms `Date` instances into `{ __jyotishDateIso: string }` so structured
 * clones and JSON/IndexedDB storage preserve exact timestamps across sessions.
 */
export function serializeForIndexedDb<T>(value: T): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return { [DATE_TAG_KEY]: Number.isFinite(ms) ? value.toISOString() : new Date(0).toISOString() };
  }
  if (Array.isArray(value)) {
    const len = value.length;
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = serializeForIndexedDb(value[i]);
    }
    return out;
  }
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out[k] = serializeForIndexedDb(src[k]);
  }
  return out;
}

/**
 * Recursively revives `{ __jyotishDateIso: string }` tags back into native `Date` objects,
 * while also handling native `Date` instances stored by structured clone in IndexedDB.
 */
export function deserializeFromIndexedDb<T>(raw: unknown): T {
  if (raw === null || raw === undefined || typeof raw !== 'object') {
    return raw as T;
  }
  if (raw instanceof Date) {
    return new Date(raw.getTime()) as unknown as T;
  }
  if (isSerializedDateTag(raw)) {
    return new Date(raw[DATE_TAG_KEY]) as unknown as T;
  }
  if (Array.isArray(raw)) {
    const len = raw.length;
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = deserializeFromIndexedDb(raw[i]);
    }
    return out as unknown as T;
  }
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out[k] = deserializeFromIndexedDb(src[k]);
  }
  return out as T;
}

// --- In-Memory Mirror & Fallback Store ---
// Always kept in sync so synchronous lookups and headless Node.js unit tests work seamlessly.

const memoryKundliHistory = new Map<string, IndexedDbKundliHistoryEntry>();
const memoryKundliSnapshots = new Map<string, IndexedDbKundliSnapshot>();
const memoryPanchangCache = new Map<string, IndexedDbPanchangEntry>();
const memoryCalculationL2 = new Map<string, IndexedDbCalculationL2Entry>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastSyncedAtIso: string | null = null;
let isHydrated = false;
// Invalidate an IndexedDB hydration snapshot if cache cleanup begins mid-read.
let cacheResetEpoch = 0;
let cacheClearInProgress = false;

function hasNativeIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null && typeof indexedDB.open === 'function';
  } catch {
    return false;
  }
}

function idbRequestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function idbTransactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction error'));
  });
}

/**
 * Opens (or reuses) the IndexedDB connection, creating object stores and indexes if needed.
 * Returns `null` gracefully in environments without IndexedDB (e.g. Node.js tests).
 */
export function openOfflineCacheDb(): Promise<IDBDatabase | null> {
  if (!hasNativeIndexedDb()) {
    return Promise.resolve(null);
  }
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(IDB_CACHE_DB_NAME, IDB_CACHE_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(IDB_STORE_KUNDLI_HISTORY)) {
          const historyStore = db.createObjectStore(IDB_STORE_KUNDLI_HISTORY, { keyPath: 'entryKey' });
          historyStore.createIndex('byUserLastAccessed', ['userId', 'lastAccessedAt'], { unique: false });
          historyStore.createIndex('byUserId', ['userId', 'kundliId'], { unique: true });
        }

        if (!db.objectStoreNames.contains(IDB_STORE_KUNDLI_SNAPSHOTS)) {
          const snapshotStore = db.createObjectStore(IDB_STORE_KUNDLI_SNAPSHOTS, { keyPath: 'snapshotKey' });
          snapshotStore.createIndex('byUserUpdated', ['userId', 'updatedAt'], { unique: false });
          snapshotStore.createIndex('byKundliId', ['userId', 'kundliId'], { unique: false });
        }

        if (!db.objectStoreNames.contains(IDB_STORE_PANCHANG_CACHE)) {
          const panchangStore = db.createObjectStore(IDB_STORE_PANCHANG_CACHE, { keyPath: 'cacheKey' });
          panchangStore.createIndex('byDate', 'dateStr', { unique: false });
          panchangStore.createIndex('byUpdatedAt', 'updatedAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(IDB_STORE_CALCULATION_L2)) {
          const calcStore = db.createObjectStore(IDB_STORE_CALCULATION_L2, { keyPath: 'entryId' });
          calcStore.createIndex('byScope', ['scope', 'updatedAt'], { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function dispatchCacheUpdatedEvent(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('jyotish_indexeddb_cache_updated'));
    } catch {
      // Ignore event dispatch errors in restricted environments
    }
  }
}

/**
 * Initializes the IndexedDB caching layer and hydrates the in-memory mirror from IndexedDB
 * so all cached Kundlis, snapshots, Panchangs, and L2 calculation entries are ready immediately.
 */
export async function initIndexedDbCache(): Promise<IndexedDbCacheStats> {
  const hydrateEpoch = cacheResetEpoch;
  const db = await openOfflineCacheDb();
  if (db) {
    try {
      const tx = db.transaction(
        [
          IDB_STORE_KUNDLI_HISTORY,
          IDB_STORE_KUNDLI_SNAPSHOTS,
          IDB_STORE_PANCHANG_CACHE,
          IDB_STORE_CALCULATION_L2
        ],
        'readonly'
      );

      const [historyRows, snapshotRows, panchangRows, calcRows] = await Promise.all([
        idbRequestToPromise(tx.objectStore(IDB_STORE_KUNDLI_HISTORY).getAll()),
        idbRequestToPromise(tx.objectStore(IDB_STORE_KUNDLI_SNAPSHOTS).getAll()),
        idbRequestToPromise(tx.objectStore(IDB_STORE_PANCHANG_CACHE).getAll()),
        idbRequestToPromise(tx.objectStore(IDB_STORE_CALCULATION_L2).getAll())
      ]);

      // Never resurrect rows read before/during a user-requested persistent clear.
      if (hydrateEpoch !== cacheResetEpoch || cacheClearInProgress) return getIndexedDbCacheStatsSync();
      for (const row of (historyRows as IndexedDbKundliHistoryEntry[]) || []) {
        if (row && row.entryKey) {
          memoryKundliHistory.set(row.entryKey, row);
        }
      }
      for (const row of (snapshotRows as IndexedDbKundliSnapshot[]) || []) {
        if (row && row.snapshotKey) {
          memoryKundliSnapshots.set(row.snapshotKey, row);
        }
      }
      for (const row of (panchangRows as IndexedDbPanchangEntry[]) || []) {
        if (row && row.cacheKey) {
          memoryPanchangCache.set(row.cacheKey, row);
        }
      }
      for (const row of (calcRows as IndexedDbCalculationL2Entry[]) || []) {
        if (row && row.entryId) {
          memoryCalculationL2.set(row.entryId, row);
        }
      }
      lastSyncedAtIso = new Date().toISOString();
    } catch {
      // Ignore read errors and fall back to memory mirror
    }
  }

  isHydrated = true;
  if (!lastSyncedAtIso) {
    lastSyncedAtIso = new Date().toISOString();
  }
  return getIndexedDbCacheStats();
}

// --- 1. Kundli History & Snapshot Caching ---

export interface CacheKundliOptions {
  userId?: string;
  birthCacheKey?: string;
  summary?: KundliQuickSummary;
  bumpAccess?: boolean;
  planetsPayload?: unknown;
  d9Payload?: unknown;
  dashaPayload?: unknown;
  ashtakavargaPayload?: unknown;
}

function normalizeUserScope(userId?: string, kundliUserId?: string): string {
  const candidate = (userId || kundliUserId || 'guest_local').trim();
  return candidate || 'guest_local';
}

export function buildDefaultBirthCacheKeyFromKundli(kundli: SavedKundli): string {
  const lat = Number(kundli.coordinates?.latitude ?? kundli.city?.latitude ?? 0).toFixed(4);
  const lon = Number(kundli.coordinates?.longitude ?? kundli.city?.longitude ?? 0).toFixed(4);
  const tz = Number(kundli.timezoneOffset ?? kundli.city?.timezone ?? 5.5).toFixed(4);
  const tzId = (kundli.timezoneId ?? kundli.city?.timezoneId ?? '').trim();
  return `birth:${kundli.birthDate}|${kundli.birthTime}|${lat},${lon}|tz:${tz}|${tzId}|ayan:${kundli.ayanamsha || 'Lahiri'}`;
}

/**
 * Persists a `SavedKundli` profile (and optional computed chart snapshot) into IndexedDB
 * so the user can immediately access previously viewed Kundlis without an internet connection.
 */
export async function cacheKundliToIndexedDb(
  kundli: SavedKundli,
  options: CacheKundliOptions = {}
): Promise<IndexedDbKundliHistoryEntry> {
  const userId = normalizeUserScope(options.userId, kundli.userId);
  const kundliId = kundli.id;
  const entryKey = `${userId}::${kundliId}`;
  const birthCacheKey = options.birthCacheKey || buildDefaultBirthCacheKeyFromKundli(kundli);
  const nowIso = new Date().toISOString();
  const writeEpoch = cacheResetEpoch;

  const existing = memoryKundliHistory.get(entryKey);
  const accessCount = options.bumpAccess === false
    ? Math.max(1, existing?.accessCount ?? 1)
    : (existing?.accessCount ?? 0) + 1;

  const lastAccessedAt = options.bumpAccess === false && existing?.lastAccessedAt
    ? existing.lastAccessedAt
    : nowIso;

  const entry: IndexedDbKundliHistoryEntry = {
    entryKey,
    userId,
    kundliId,
    kundli: deserializeFromIndexedDb<SavedKundli>(serializeForIndexedDb({ ...kundli, userId })),
    birthCacheKey,
    lastAccessedAt,
    accessCount,
    summary: options.summary ?? existing?.summary
  };

  memoryKundliHistory.set(entryKey, entry);

  // Evict oldest per-user entries if above limit
  const userEntries = Array.from(memoryKundliHistory.values()).filter(e => e.userId === userId);
  if (userEntries.length > MAX_KUNDLI_HISTORY_PER_USER) {
    userEntries.sort((a, b) => a.lastAccessedAt.localeCompare(b.lastAccessedAt));
    const toRemove = userEntries.slice(0, userEntries.length - MAX_KUNDLI_HISTORY_PER_USER);
    for (const oldEntry of toRemove) {
      memoryKundliHistory.delete(oldEntry.entryKey);
    }
  }

  let snapshotRecord: IndexedDbKundliSnapshot | null = null;
  if (options.planetsPayload !== undefined) {
    const snapshotKey = `${userId}::${birthCacheKey}`;
    snapshotRecord = {
      snapshotKey,
      userId,
      kundliId,
      birthCacheKey,
      personName: kundli.personName,
      birthDate: kundli.birthDate,
      birthTime: kundli.birthTime,
      city: kundli.city,
      ayanamsha: kundli.ayanamsha || 'Lahiri',
      summary: options.summary ?? existing?.summary,
      planetsPayload: serializeForIndexedDb(options.planetsPayload),
      d9Payload: options.d9Payload !== undefined ? serializeForIndexedDb(options.d9Payload) : undefined,
      dashaPayload: options.dashaPayload !== undefined ? serializeForIndexedDb(options.dashaPayload) : undefined,
      ashtakavargaPayload:
        options.ashtakavargaPayload !== undefined
          ? serializeForIndexedDb(options.ashtakavargaPayload)
          : undefined,
      updatedAt: nowIso,
      lastAccessedAt: nowIso
    };
    memoryKundliSnapshots.set(snapshotKey, snapshotRecord);

    if (memoryKundliSnapshots.size > MAX_KUNDLI_SNAPSHOTS_TOTAL) {
      const allSnaps = Array.from(memoryKundliSnapshots.values()).sort((a, b) =>
        a.lastAccessedAt.localeCompare(b.lastAccessedAt)
      );
      const excess = allSnaps.slice(0, memoryKundliSnapshots.size - MAX_KUNDLI_SNAPSHOTS_TOTAL);
      for (const s of excess) {
        memoryKundliSnapshots.delete(s.snapshotKey);
      }
    }
  }

  lastSyncedAtIso = nowIso;

  const db = await openOfflineCacheDb();
  if (db) {
    try {
      // A cache purge must not be undone by a stale snapshot write.
      const keepSnapshot = snapshotRecord !== null && writeEpoch === cacheResetEpoch && !cacheClearInProgress;
      const storeNames = keepSnapshot
        ? [IDB_STORE_KUNDLI_HISTORY, IDB_STORE_KUNDLI_SNAPSHOTS]
        : [IDB_STORE_KUNDLI_HISTORY];
      const tx = db.transaction(storeNames, 'readwrite');
      const done = idbTransactionDone(tx);
      tx.objectStore(IDB_STORE_KUNDLI_HISTORY).put(entry);
      if (keepSnapshot && snapshotRecord) {
        tx.objectStore(IDB_STORE_KUNDLI_SNAPSHOTS).put(snapshotRecord);
      }
      await done;
    } catch {
      // Keep memory mirror intact even if IndexedDB write fails
    }
  }

  dispatchCacheUpdatedEvent();
  return entry;
}

/**
 * Synchronously returns recently viewed/saved Kundlis for the given `userId` from the hydrated
 * local cache, sorted by `lastAccessedAt` descending.
 */
export function getRecentlyViewedKundlisSync(
  userId = 'guest_local',
  limit = 25
): IndexedDbKundliHistoryEntry[] {
  const scope = normalizeUserScope(userId);
  const matching: IndexedDbKundliHistoryEntry[] = [];
  for (const entry of memoryKundliHistory.values()) {
    if (entry.userId === scope) {
      matching.push({
        ...entry,
        kundli: deserializeFromIndexedDb<SavedKundli>(entry.kundli)
      });
    }
  }
  matching.sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt));
  return matching.slice(0, Math.max(1, limit));
}

/**
 * Asynchronously reads recently viewed/saved Kundlis from IndexedDB for the given `userId`,
 * sorted by `lastAccessedAt` descending.
 */
export async function getRecentlyViewedKundlisFromIndexedDb(
  userId = 'guest_local',
  limit = 25
): Promise<IndexedDbKundliHistoryEntry[]> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  return getRecentlyViewedKundlisSync(userId, limit);
}

/**
 * Retrieves a full computed Kundli snapshot from IndexedDB by `birthCacheKey` or `kundliId`
 * for the specified `userId`, reviving all `Date` instances losslessly.
 */
export async function getCachedKundliSnapshotFromIndexedDb(
  keyOrKundliId: string,
  userId = 'guest_local'
): Promise<{
  snapshotKey: string;
  kundliId?: string;
  birthCacheKey: string;
  personName: string;
  birthDate: string;
  birthTime: string;
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  summary?: KundliQuickSummary;
  planetsPayload: any;
  d9Payload?: any;
  dashaPayload?: any;
  ashtakavargaPayload?: any;
  updatedAt: string;
  lastAccessedAt: string;
} | null> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  const scope = normalizeUserScope(userId);
  const directKey = `${scope}::${keyOrKundliId}`;
  let found = memoryKundliSnapshots.get(directKey);

  if (!found) {
    for (const snap of memoryKundliSnapshots.values()) {
      if (snap.userId === scope && (snap.kundliId === keyOrKundliId || snap.birthCacheKey === keyOrKundliId)) {
        found = snap;
        break;
      }
    }
  }

  if (!found) return null;

  return {
    ...found,
    planetsPayload: deserializeFromIndexedDb(found.planetsPayload),
    d9Payload: found.d9Payload !== undefined ? deserializeFromIndexedDb(found.d9Payload) : undefined,
    dashaPayload: found.dashaPayload !== undefined ? deserializeFromIndexedDb(found.dashaPayload) : undefined,
    ashtakavargaPayload:
      found.ashtakavargaPayload !== undefined
        ? deserializeFromIndexedDb(found.ashtakavargaPayload)
        : undefined
  };
}

/**
 * Removes a Kundli record and its associated snapshots from IndexedDB for the given `userId`.
 */
export async function removeKundliFromIndexedDb(
  kundliId: string,
  userId = 'guest_local'
): Promise<boolean> {
  const scope = normalizeUserScope(userId);
  const entryKey = `${scope}::${kundliId}`;
  const existed = memoryKundliHistory.delete(entryKey);

  const snapshotKeysToDelete: string[] = [];
  for (const [sKey, snap] of memoryKundliSnapshots.entries()) {
    if (snap.userId === scope && snap.kundliId === kundliId) {
      snapshotKeysToDelete.push(sKey);
      memoryKundliSnapshots.delete(sKey);
    }
  }

  const db = await openOfflineCacheDb();
  if (db) {
    try {
      const tx = db.transaction([IDB_STORE_KUNDLI_HISTORY, IDB_STORE_KUNDLI_SNAPSHOTS], 'readwrite');
      const done = idbTransactionDone(tx);
      tx.objectStore(IDB_STORE_KUNDLI_HISTORY).delete(entryKey);
      const snapStore = tx.objectStore(IDB_STORE_KUNDLI_SNAPSHOTS);
      for (const sKey of snapshotKeysToDelete) {
        snapStore.delete(sKey);
      }
      await done;
    } catch {
      // Ignore delete error on fallback
    }
  }

  dispatchCacheUpdatedEvent();
  return existed || snapshotKeysToDelete.length > 0;
}

// --- 2. Daily Panchang & Muhurat Caching ---

export interface CachePanchangInput {
  cacheKey: string;
  dateStr: string;
  locationName: string;
  hindiLocationName?: string;
  latitude: number;
  longitude: number;
  timezone: number;
  timezoneId?: string;
  panchangPayload: any;
  choghadiyaPayload?: any;
  inauspiciousPayload?: any;
  auspiciousPayload?: any;
  festivalsPayload?: any;
}

/**
 * Stores a computed Daily Panchang and its derived Muhurat/Choghadiya/Festival data into IndexedDB.
 */
export async function cachePanchangToIndexedDb(
  input: CachePanchangInput
): Promise<IndexedDbPanchangEntry> {
  const writeEpoch = cacheResetEpoch;
  const nowIso = new Date().toISOString();
  const panchangObj = input.panchangPayload as Record<string, any> | undefined;

  const entry: IndexedDbPanchangEntry = {
    cacheKey: input.cacheKey,
    dateStr: input.dateStr,
    locationName: input.locationName,
    hindiLocationName: input.hindiLocationName || input.locationName,
    latitude: input.latitude,
    longitude: input.longitude,
    timezone: input.timezone,
    timezoneId: input.timezoneId,
    tithiSummary: panchangObj?.tithi?.hindiName
      ? String(panchangObj.tithi.hindiName).includes('(')
        ? String(panchangObj.tithi.hindiName).trim()
        : `${panchangObj.tithi.pakshaHindi || ''} ${panchangObj.tithi.hindiName}`.trim()
      : undefined,
    nakshatraSummary: panchangObj?.nakshatra?.hindiName,
    varaSummary: panchangObj?.vara?.hindi,
    sunrise: panchangObj?.sunrise,
    sunset: panchangObj?.sunset,
    panchangPayload: serializeForIndexedDb(input.panchangPayload),
    choghadiyaPayload:
      input.choghadiyaPayload !== undefined ? serializeForIndexedDb(input.choghadiyaPayload) : undefined,
    inauspiciousPayload:
      input.inauspiciousPayload !== undefined ? serializeForIndexedDb(input.inauspiciousPayload) : undefined,
    auspiciousPayload:
      input.auspiciousPayload !== undefined ? serializeForIndexedDb(input.auspiciousPayload) : undefined,
    festivalsPayload:
      input.festivalsPayload !== undefined ? serializeForIndexedDb(input.festivalsPayload) : undefined,
    updatedAt: nowIso,
    lastAccessedAt: nowIso
  };

  memoryPanchangCache.set(input.cacheKey, entry);

  if (memoryPanchangCache.size > MAX_PANCHANG_CACHE_ENTRIES) {
    const sorted = Array.from(memoryPanchangCache.values()).sort((a, b) =>
      a.lastAccessedAt.localeCompare(b.lastAccessedAt)
    );
    const excess = sorted.slice(0, memoryPanchangCache.size - MAX_PANCHANG_CACHE_ENTRIES);
    for (const item of excess) {
      memoryPanchangCache.delete(item.cacheKey);
    }
  }

  lastSyncedAtIso = nowIso;

  const db = await openOfflineCacheDb();
  if (db && writeEpoch === cacheResetEpoch && !cacheClearInProgress) {
    try {
      const tx = db.transaction(IDB_STORE_PANCHANG_CACHE, 'readwrite');
      const done = idbTransactionDone(tx);
      tx.objectStore(IDB_STORE_PANCHANG_CACHE).put(entry);
      await done;
    } catch {
      // Keep memory mirror intact
    }
  }

  dispatchCacheUpdatedEvent();
  return entry;
}

/**
 * Retrieves a cached Daily Panchang entry from IndexedDB by `cacheKey` (or `dateStr` + coordinates).
 */
export async function getCachedPanchangFromIndexedDb(
  cacheKey: string
): Promise<IndexedDbPanchangEntry | null> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  const found = memoryPanchangCache.get(cacheKey);
  if (!found) return null;

  return {
    ...found,
    panchangPayload: deserializeFromIndexedDb(found.panchangPayload),
    choghadiyaPayload:
      found.choghadiyaPayload !== undefined
        ? deserializeFromIndexedDb(found.choghadiyaPayload)
        : undefined,
    inauspiciousPayload:
      found.inauspiciousPayload !== undefined
        ? deserializeFromIndexedDb(found.inauspiciousPayload)
        : undefined,
    auspiciousPayload:
      found.auspiciousPayload !== undefined
        ? deserializeFromIndexedDb(found.auspiciousPayload)
        : undefined,
    festivalsPayload:
      found.festivalsPayload !== undefined
        ? deserializeFromIndexedDb(found.festivalsPayload)
        : undefined
  };
}

/**
 * Synchronously returns recently cached Panchang entries sorted by `lastAccessedAt` descending.
 */
export function getRecentPanchangEntriesSync(limit = 15): IndexedDbPanchangEntry[] {
  const list = Array.from(memoryPanchangCache.values()).map(entry => ({
    ...entry,
    panchangPayload: deserializeFromIndexedDb(entry.panchangPayload)
  }));
  list.sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt));
  return list.slice(0, Math.max(1, limit));
}

export async function getRecentPanchangEntriesFromIndexedDb(
  limit = 15
): Promise<IndexedDbPanchangEntry[]> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  return getRecentPanchangEntriesSync(limit);
}

// --- 3. Low-Level L2 Calculation Cache Backing (`calculationCache.ts`) ---

const pendingL2Writes = new Map<string, { scope: CalculationL2Scope; key: string; value: unknown }>();
let l2FlushScheduled = false;
let l2FlushInFlight: Promise<void> | null = null;
let l2WriteGeneration = 0;

async function flushL2Batch(): Promise<void> {
  if (cacheClearInProgress || pendingL2Writes.size === 0) return;
  const generation = l2WriteGeneration;
  const currentBatch = Array.from(pendingL2Writes.values());
  pendingL2Writes.clear();

  const nowMs = Date.now();
  const entries: IndexedDbCalculationL2Entry[] = [];
  for (const item of currentBatch) {
    const entryId = `${item.scope}::${item.key}`;
    const entry: IndexedDbCalculationL2Entry = {
      entryId, scope: item.scope, key: item.key,
      payload: serializeForIndexedDb(item.value), updatedAt: nowMs
    };
    memoryCalculationL2.set(entryId, entry);
    entries.push(entry);
  }
  const evictedIds: string[] = [];
  if (memoryCalculationL2.size > MAX_CALCULATION_L2_ENTRIES) {
    const sorted = Array.from(memoryCalculationL2.values()).sort((a, b) => a.updatedAt - b.updatedAt);
    for (const old of sorted.slice(0, memoryCalculationL2.size - MAX_CALCULATION_L2_ENTRIES)) {
      memoryCalculationL2.delete(old.entryId);
      evictedIds.push(old.entryId);
    }
  }
  lastSyncedAtIso = new Date(nowMs).toISOString();

  const db = await openOfflineCacheDb();
  // A clear occurring while the database opened cancels this obsolete batch.
  if (generation !== l2WriteGeneration || cacheClearInProgress) return;
  if (db) {
    try {
      const tx = db.transaction(IDB_STORE_CALCULATION_L2, 'readwrite');
      const store = tx.objectStore(IDB_STORE_CALCULATION_L2);
      for (const e of entries) if (memoryCalculationL2.has(e.entryId)) store.put(e);
      // LRU eviction must remove persistent rows, not only the RAM mirror.
      for (const id of evictedIds) store.delete(id);
      await idbTransactionDone(tx);
    } catch {
      // Noncritical background persistence errors are not reported as successful clears.
    }
  }
}

export async function flushPendingCalculationL2Writes(): Promise<void> {
  l2FlushScheduled = false;
  if (cacheClearInProgress) return;
  if (l2FlushInFlight) {
    await l2FlushInFlight;
    if (pendingL2Writes.size && !cacheClearInProgress) return flushPendingCalculationL2Writes();
    return;
  }
  const task = flushL2Batch();
  l2FlushInFlight = task;
  try {
    await task;
  } finally {
    if (l2FlushInFlight === task) l2FlushInFlight = null;
  }
  if (pendingL2Writes.size && !cacheClearInProgress) return flushPendingCalculationL2Writes();
}

export function queueCalculationL2Persist(
  scope: CalculationL2Scope,
  key: string,
  value: unknown
): void {
  if (cacheClearInProgress) return; // Drop writes created during a user-initiated purge.
  const entryId = `${scope}::${key}`;
  pendingL2Writes.set(entryId, { scope, key, value });

  if (!l2FlushScheduled) {
    l2FlushScheduled = true;
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => void flushPendingCalculationL2Writes(), { timeout: 800 });
    } else {
      setTimeout(() => void flushPendingCalculationL2Writes(), 150);
    }
  }
}

export async function persistCalculationL2Entry(
  scope: CalculationL2Scope,
  key: string,
  value: unknown
): Promise<void> {
  queueCalculationL2Persist(scope, key, value);
}

export function getAllCalculationL2EntriesSync(): Array<{
  scope: CalculationL2Scope;
  key: string;
  value: unknown;
  updatedAt: number;
}> {
  const out: Array<{
    scope: CalculationL2Scope;
    key: string;
    value: unknown;
    updatedAt: number;
  }> = [];
  for (const entry of memoryCalculationL2.values()) {
    out.push({
      scope: entry.scope,
      key: entry.key,
      value: deserializeFromIndexedDb(entry.payload),
      updatedAt: entry.updatedAt
    });
  }
  out.sort((a, b) => a.updatedAt - b.updatedAt);
  return out;
}

export async function loadAllCalculationL2EntriesFromIndexedDb(): Promise<
  Array<{
    scope: CalculationL2Scope;
    key: string;
    value: unknown;
    updatedAt: number;
  }>
> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  await flushPendingCalculationL2Writes();
  return getAllCalculationL2EntriesSync();
}

// --- 4. Diagnostics, Stats & Cache Management ---

export function getIndexedDbCacheStatsSync(): IndexedDbCacheStats {
  return {
    backend: hasNativeIndexedDb() ? 'indexeddb' : 'memory',
    isReady: isHydrated,
    kundliHistoryCount: memoryKundliHistory.size,
    kundliSnapshotCount: memoryKundliSnapshots.size,
    panchangCacheCount: memoryPanchangCache.size,
    calculationL2Count: memoryCalculationL2.size,
    lastSyncedAt: lastSyncedAtIso
  };
}

export async function getIndexedDbCacheStats(): Promise<IndexedDbCacheStats> {
  if (!isHydrated) {
    await initIndexedDbCache();
  }
  return getIndexedDbCacheStatsSync();
}

/** Purge chosen cache stores. The 'computed' scope preserves saved Kundli history. */
export async function clearIndexedDbCache(
  target: 'all' | 'kundli' | 'panchang' | 'calculations' | 'computed' = 'all'
): Promise<void> {
  const clearCalc = target === 'all' || target === 'calculations' || target === 'computed';
  const clearPanchang = target === 'all' || target === 'panchang' || target === 'computed';
  const clearSnapshots = target === 'all' || target === 'kundli' || target === 'computed';
  const clearHistory = target === 'all' || target === 'kundli';
  cacheResetEpoch++;
  cacheClearInProgress = true;
  if (clearCalc) {
    l2WriteGeneration++;
    pendingL2Writes.clear();
  }
  try {
    // A queued background IDB write must finish before the clearing transaction.
    if (clearCalc && l2FlushInFlight) await l2FlushInFlight;
    if (clearHistory) memoryKundliHistory.clear();
    if (clearSnapshots) memoryKundliSnapshots.clear();
    if (clearPanchang) memoryPanchangCache.clear();
    if (clearCalc) {
      pendingL2Writes.clear();
      memoryCalculationL2.clear();
    }

    const db = await openOfflineCacheDb();
    if (db) {
      const storesToClear: string[] = [];
      if (clearHistory) storesToClear.push(IDB_STORE_KUNDLI_HISTORY);
      if (clearSnapshots) storesToClear.push(IDB_STORE_KUNDLI_SNAPSHOTS);
      if (clearPanchang) storesToClear.push(IDB_STORE_PANCHANG_CACHE);
      if (clearCalc) storesToClear.push(IDB_STORE_CALCULATION_L2);
      if (storesToClear.length > 0) {
        const tx = db.transaction(storesToClear, 'readwrite');
        const done = idbTransactionDone(tx);
        for (const name of storesToClear) tx.objectStore(name).clear();
        // Unlike the old cleanup path, never silently claim success after IDB failures.
        await done;
      }
    }
    lastSyncedAtIso = new Date().toISOString();
    dispatchCacheUpdatedEvent();
  } finally {
    cacheClearInProgress = false;
  }
}
