/**
 * One-time migration of the old web-PWA service worker from a packaged Capacitor app.
 * Called ONLY in native mode. It never touches IndexedDB, localStorage, kundli
 * records, browser HTTP cache or service workers belonging to other applications.
 * The web/PWA build retains its own service worker and offline cache lifecycle.
 */

export const JYOTISH_OFFLINE_CACHE_PREFIX = 'jyotish-offline-';

/** Website PWA updates remain enabled; packaged app updates belong to the store/APK. */
export function shouldEnablePwaUpdates(isPackagedApp: boolean, isProduction: boolean, supportsServiceWorker: boolean): boolean {
  return !isPackagedApp && isProduction && supportsServiceWorker;
}

type WorkerScript = { scriptURL: string };

interface ScopedWorkerRegistration {
  scope: string;
  active?: WorkerScript | null;
  waiting?: WorkerScript | null;
  installing?: WorkerScript | null;
  unregister(): Promise<boolean>;
}

interface ScopedWorkerContainer {
  getRegistrations(): Promise<readonly ScopedWorkerRegistration[]>;
}

interface ScopedCacheStorage {
  keys(): Promise<string[]>;
  delete(cacheName: string): Promise<boolean>;
}

export interface NativeOfflineCleanupResult {
  unregistered: number;
  cachesDeleted: number;
  registrationCheckFailed: boolean;
  cacheCheckFailed: boolean;
}

function isOurOldWorker(registration: ScopedWorkerRegistration, origin: string): boolean {
  if (registration.scope !== `${origin}/`) return false;
  return [registration.active, registration.waiting, registration.installing].some(worker => {
    if (!worker?.scriptURL) return false;
    try {
      const url = new URL(worker.scriptURL);
      return url.origin === origin && url.pathname === '/sw.js';
    } catch {
      return false;
    }
  });
}

/** Operates only on this application's exact `/sw.js` and prefixed cache names. */
export async function cleanupLegacyNativeOffline(
  origin: string,
  workerContainer?: ScopedWorkerContainer,
  cacheStorage?: ScopedCacheStorage
): Promise<NativeOfflineCleanupResult> {
  const result: NativeOfflineCleanupResult = {
    unregistered: 0,
    cachesDeleted: 0,
    registrationCheckFailed: false,
    cacheCheckFailed: false
  };

  if (!workerContainer) {
    result.registrationCheckFailed = true;
    return result;
  }
  try {
    const registrations = await workerContainer.getRegistrations();
    for (const registration of registrations) {
      if (!isOurOldWorker(registration, origin)) continue;
      try {
        if (await registration.unregister()) result.unregistered++;
        else result.registrationCheckFailed = true;
      } catch {
        result.registrationCheckFailed = true;
      }
    }
  } catch {
    result.registrationCheckFailed = true;
  }

  // Never evict the shell cache if an old worker might still be registered:
  // otherwise an APK can relaunch into a blank page before the new shell loads.
  if (result.registrationCheckFailed) return result;

  if (cacheStorage) {
    try {
      const names = await cacheStorage.keys();
      for (const cacheName of names) {
        if (!cacheName.startsWith(JYOTISH_OFFLINE_CACHE_PREFIX)) continue;
        try {
          if (await cacheStorage.delete(cacheName)) result.cachesDeleted++;
        } catch {
          result.cacheCheckFailed = true;
        }
      }
    } catch {
      result.cacheCheckFailed = true;
    }
  }

  return result;
}
