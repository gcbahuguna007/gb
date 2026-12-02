import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanupLegacyNativeOffline,
  shouldEnablePwaUpdates,
  JYOTISH_OFFLINE_CACHE_PREFIX
} from '../engine/nativeOfflineCleanup.ts';

describe('Phase 56 — Android update-banner and Service Worker migration', () => {
  it('native app never enables website PWA updates; production website continues to do so', () => {
    assert.equal(shouldEnablePwaUpdates(true, true, true), false);
    assert.equal(shouldEnablePwaUpdates(true, false, true), false);
    assert.equal(shouldEnablePwaUpdates(false, true, true), true);
    assert.equal(shouldEnablePwaUpdates(false, false, true), false);
    assert.equal(shouldEnablePwaUpdates(false, true, false), false);
  });

  it('cleans only the exact old root /sw.js registration and app-prefixed caches', async () => {
    const origin = 'https://app.jyotishacharyaganeshbahuguna.in';
    const unregistered: string[] = [];
    const registration = (scope: string, scriptURL: string, label: string) => ({
      scope,
      active: { scriptURL },
      async unregister() { unregistered.push(label); return true; }
    });
    const workerContainer = {
      async getRegistrations() {
        return [
          registration(`${origin}/`, `${origin}/sw.js`, 'app'),
          registration(`${origin}/other/`, `${origin}/other/sw.js`, 'other-scope'),
          registration(`${origin}/`, `${origin}/third-party-worker.js`, 'other-script'),
          registration('https://other.example/', 'https://other.example/sw.js', 'other-origin')
        ];
      }
    };
    const deleted: string[] = [];
    const cacheStorage = {
      async keys() { return [`${JYOTISH_OFFLINE_CACHE_PREFIX}old`, 'kundli-user-files', 'workbox-other', `${JYOTISH_OFFLINE_CACHE_PREFIX}current`]; },
      async delete(key: string) { deleted.push(key); return true; }
    };
    const result = await cleanupLegacyNativeOffline(origin, workerContainer, cacheStorage);
    assert.deepEqual(unregistered, ['app']);
    assert.deepEqual(deleted, [`${JYOTISH_OFFLINE_CACHE_PREFIX}old`, `${JYOTISH_OFFLINE_CACHE_PREFIX}current`]);
    assert.deepEqual(result, {
      unregistered: 1, cachesDeleted: 2, registrationCheckFailed: false, cacheCheckFailed: false
    });
  });

  it('cannot list old workers: keeps their caches intact to avoid an APK startup blank screen', async () => {
    const deleted: string[] = [];
    const result = await cleanupLegacyNativeOffline('https://example.test', {
      async getRegistrations() { throw new Error('browser denied registration listing'); }
    }, {
      async keys() { return ['jyotish-offline-legacy', 'user-appdata']; },
      async delete(key: string) { deleted.push(key); return true; }
    });
    assert.deepEqual(deleted, []);
    assert.equal(result.registrationCheckFailed, true);
    assert.equal(result.cachesDeleted, 0);
  });

  it('does not delete an app-shell cache when unregister returns false or SW API is missing', async () => {
    const removed: string[] = [];
    const cacheStorage = {
      async keys() { return ['jyotish-offline-old']; },
      async delete(key: string) { removed.push(key); return true; }
    };
    const origin = 'https://localhost';
    const failed = await cleanupLegacyNativeOffline(origin, {
      async getRegistrations() { return [{
        scope: `${origin}/`, active: { scriptURL: `${origin}/sw.js` },
        async unregister() { return false; }
      }]; }
    }, cacheStorage);
    const unsupported = await cleanupLegacyNativeOffline(origin, undefined, cacheStorage);
    assert.deepEqual(removed, []);
    assert.equal(failed.registrationCheckFailed, true);
    assert.equal(unsupported.registrationCheckFailed, true);
  });

  it('the offline web service worker and website update action remain bundled', () => {
    const sw = readFileSync('public/sw.js', 'utf8');
    const notice = readFileSync('src/components/OfflineUpdateNotice.tsx', 'utf8');
    assert.match(sw, /event\.data\?\.type === 'ACTIVATE_UPDATE'/);
    assert.match(sw, /cache\.addAll\(core\)/);
    assert.match(sw, /request\.mode === 'navigate'/);
    assert.match(notice, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
    assert.match(notice, /if \(isPackagedApp\) return null/);
    assert.match(notice, /safe-area-inset-top/);
    assert.match(notice, /safe-area-inset-left/);
    assert.match(notice, /safe-area-inset-right/);
  });
});
