/**
 * Web Worker Client & Safe Fallback Dispatcher for Heavy Astrological Calculations
 *
 * Uses a dedicated Web Worker (`astrologyWorker.ts`) in compatible browser environments
 * while automatically falling back to synchronous execution (`executeAstrologyWorkerTask`)
 * in Node.js unit tests or environments where Web Workers are unavailable.
 * Also integrates with `calculationCache.ts` so identical worker requests resolve immediately.
 */

import {
  type AstrologyWorkerRequest,
  type AstrologyWorkerResponse,
  executeAstrologyWorkerTask,
  type KundliDeepAnalysisPayload
} from './astrologyWorker.ts';
import type { BTRInput, BTRResult } from './btrEngine.ts';
import type { MuhuratItem } from './muhuratEngine.ts';
import type { CityLocation } from './citiesData.ts';
import { getOrComputeDerived, getCachedDerived, setCachedDerived } from './calculationCache.ts';

let sharedWorker: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;

const pendingRequests = new Map<
  number,
  {
    resolve: (val: any) => void;
    reject: (err: any) => void;
    request: AstrologyWorkerRequest;
    timer: ReturnType<typeof setTimeout>;
  }
>();

// Share in-flight work so rapid tab changes cannot start identical calculations.
const inFlight = new Map<string, Promise<unknown>>();

function getOrCreateWorker(): Worker | null {
  if (workerUnavailable || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (sharedWorker) {
    return sharedWorker;
  }
  try {
    sharedWorker = new Worker(new URL('./astrologyWorker.ts', import.meta.url), {
      type: 'module'
    });
    sharedWorker.onmessage = (event: MessageEvent<AstrologyWorkerResponse>) => {
      const msg = event.data;
      if (!msg || typeof msg.id !== 'number') return;
      const pending = pendingRequests.get(msg.id);
      if (!pending) return;
      pendingRequests.delete(msg.id);
      clearTimeout(pending.timer);
      if (msg.ok) {
        pending.resolve(msg.result);
      } else {
        pending.reject(new Error(msg.error));
      }
    };
    sharedWorker.onerror = () => {
      // A worker crash must settle every pending request, not leave screens loading.
      workerUnavailable = true;
      sharedWorker?.terminate();
      sharedWorker = null;
      for (const [id, pending] of pendingRequests) {
        pendingRequests.delete(id);
        clearTimeout(pending.timer);
        try {
          pending.resolve(executeAstrologyWorkerTask(pending.request));
        } catch (error) {
          pending.reject(error);
        }
      }
    };
    sharedWorker.onmessageerror = () => {
      sharedWorker?.terminate();
      sharedWorker = null;
      for (const pending of pendingRequests.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('गणना का परिणाम पढ़ा नहीं जा सका। फिर प्रयास करें।'));
      }
      pendingRequests.clear();
    };
    return sharedWorker;
  } catch {
    workerUnavailable = true;
    sharedWorker = null;
    return null;
  }
}

/**
 * Dispatches a heavy astrology task to the Web Worker if available, or executes
 * synchronously via fallback without losing accuracy or offline capability.
 */
export async function dispatchAstrologyWorkerTask<T>(
  type: AstrologyWorkerRequest['type'],
  payload: any,
  cacheKey?: string
): Promise<T> {
  // Namespace by task type to prevent accidental collisions between callers.
  const requestKey = cacheKey ? `${type}:${cacheKey}` : undefined;
  if (requestKey) {
    const cached = getCachedDerived<T>(requestKey);
    if (cached !== undefined) return cached;
    const existing = inFlight.get(requestKey);
    if (existing) return existing as Promise<T>;
  }

  const task = (async (): Promise<T> => {
    const id = nextRequestId++;
    const req = { id, type, payload } as AstrologyWorkerRequest;
    const worker = getOrCreateWorker();

    if (!worker) {
      return executeAstrologyWorkerTask(req) as T;
    }

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        sharedWorker?.terminate();
        sharedWorker = null;
        for (const pending of pendingRequests.values()) {
          clearTimeout(pending.timer);
          pending.reject(new Error('गणना में अधिक समय लगा। कृपया फिर प्रयास करें।'));
        }
        pendingRequests.clear();
      }, 30000);
      pendingRequests.set(id, { resolve, reject, request: req, timer });
      try {
        worker.postMessage(req);
      } catch {
        // DataCloneError or terminated worker: complete synchronously instead.
        pendingRequests.delete(id);
        clearTimeout(timer);
        try { resolve(executeAstrologyWorkerTask(req) as T); }
        catch (error) { reject(error); }
      }
    });
  })();

  const cachedTask = task.then(result => {
    if (requestKey) setCachedDerived(requestKey, result);
    return result;
  });
  if (requestKey) {
    inFlight.set(requestKey, cachedTask);
    void cachedTask.then(
      () => { if (inFlight.get(requestKey) === cachedTask) inFlight.delete(requestKey); },
      () => { if (inFlight.get(requestKey) === cachedTask) inFlight.delete(requestKey); }
    );
  }
  return cachedTask;
}

/**
 * Cached synchronous/worker-compatible BTR computation helper
 */
/**
 * Exact semantic cache identity. Never round coordinates or omit second,
 * timezone, calculation options, event day/notes: all can change a BTR score.
 * A version prefix invalidates results from earlier incomplete cache keys.
 */
export function getBTRCacheKey(input: BTRInput): string {
  return 'btr:v10:phase409-multimode-kpnew-sensitivity:' + JSON.stringify({
    instantMs: input.date.getTime(), gender: input.gender,
    latitude: input.latitude, longitude: input.longitude,
    timezoneOffsetHours: input.timezoneOffsetHours ?? null,
    timezoneId: input.timezoneId ?? null,
    localHour: input.localHour ?? null,
    localMinute: input.localMinute ?? null,
    localSecond: input.localSecond ?? null,
    uncertaintyMinutes: input.uncertaintyMinutes ?? null,
    stepSeconds: input.stepSeconds ?? null,
    ayanamsha: input.ayanamsha ?? 'Lahiri',
    houseSystem: input.houseSystem ?? 'Placidus',
    knownLifeEvents: (input.knownLifeEvents ?? []).map(event => ({
      event: event.event, eventType: event.eventType ?? null,
      approxYear: event.approxYear, month: event.month ?? null,
      day: event.day ?? null, notes: event.notes ?? null
    }))
  });
}

/** Cached synchronous/worker-compatible BTR computation helper. */
export function computeBTRCached(input: BTRInput): BTRResult {
  const cacheKey = getBTRCacheKey(input);
  // Same namespace used by dispatchAstrologyWorkerTask: avoid redundant BTR recomputation.
  return getOrComputeDerived(`BTR_COMPUTE:${cacheKey}`, () =>
    executeAstrologyWorkerTask({
      id: 0, type: 'BTR_COMPUTE',
      payload: { ...input, dateMs: input.date.getTime() }
    }) as BTRResult
  );
}

/** Async Web Worker BTR computation helper with the identical cache identity. */
export function computeBTRAsync(input: BTRInput): Promise<BTRResult> {
  const cacheKey = getBTRCacheKey(input);
  const { date, ...rest } = input;
  return dispatchAstrologyWorkerTask<BTRResult>(
    'BTR_COMPUTE',
    { ...rest, dateMs: date.getTime() },
    cacheKey
  );
}

/**
 * Cached synchronous/worker-compatible Ceremony Muhurat scan helper
 */
export function computeCeremonyMuhuratsCached(
  startDateStr: string,
  city: CityLocation,
  rangeDays: number
): MuhuratItem[] {
  const cacheKey = `muhurat:${startDateStr}|${city.latitude.toFixed(4)}|${city.longitude.toFixed(4)}|${city.timezone}|${city.timezoneId || ''}|${rangeDays}`;
  return getOrComputeDerived(cacheKey, () =>
    executeAstrologyWorkerTask({
      id: 0,
      type: 'MUHURAT_SCAN',
      payload: { startDateStr, city, rangeDays }
    }) as MuhuratItem[]
  );
}

/**
 * Async Web Worker Ceremony Muhurat scan helper with cache
 */
export function computeCeremonyMuhuratsAsync(
  startDateStr: string,
  city: CityLocation,
  rangeDays: number
): Promise<MuhuratItem[]> {
  const cacheKey = `muhurat:${startDateStr}|${city.latitude.toFixed(4)}|${city.longitude.toFixed(4)}|${city.timezone}|${city.timezoneId || ''}|${rangeDays}`;
  return dispatchAstrologyWorkerTask<MuhuratItem[]>(
    'MUHURAT_SCAN',
    { startDateStr, city, rangeDays },
    cacheKey
  );
}

/**
 * Async Web Worker Deep Kundli Analysis helper
 */
export function computeKundliDeepAnalysisAsync(params: {
  dateMs: number;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  timezoneId?: string;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
        houseSystem?: 'WholeSign' | 'Equal' | 'Placidus';
        nodeMode?: 'Mean' | 'True';
}): Promise<KundliDeepAnalysisPayload> {
  const cacheKey = `deep:v2:${params.dateMs}|${params.latitude.toFixed(6)}|${params.longitude.toFixed(6)}|${params.timezoneOffsetHours}|${params.timezoneId || ''}|${params.ayanamsha}|${params.houseSystem || 'Equal'}|${params.nodeMode || 'Mean'}`;
  return dispatchAstrologyWorkerTask<KundliDeepAnalysisPayload>(
    'KUNDLI_DEEP_ANALYSIS',
    params,
    cacheKey
  );
}
