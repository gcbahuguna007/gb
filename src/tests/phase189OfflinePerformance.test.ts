import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { scheduleIdleStartup } from '../engine/idleStartupScheduler.ts';

test('Phase 189: background hydration uses idle callback and cancellation is safe', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let callback: (() => void) | undefined;
  let cancelledId = 0;
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: {
      requestIdleCallback: (fn: () => void) => { callback = fn; return 7; },
      cancelIdleCallback: (id: number) => { cancelledId = id; }
    }
  });
  try {
    let fired = 0;
    const cancel = scheduleIdleStartup(() => { fired++; });
    assert.equal(fired, 0, 'hydration must not run synchronously during app mount');
    callback?.();
    assert.equal(fired, 1);
    cancel();
    assert.equal(cancelledId, 7);
    callback?.();
    assert.equal(fired, 1, 'cleanup must prevent work after unmount');
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('Phase 189: timers work when requestIdleCallback is absent', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Reflect.deleteProperty(globalThis, 'window');
  try {
    let fired = 0;
    const cancel = scheduleIdleStartup(() => { fired++; }, { fallbackDelayMs: 1 });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(fired, 1);
    cancel();
    const never = scheduleIdleStartup(() => { fired++; }, { fallbackDelayMs: 5 });
    never();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(fired, 1);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
  }
});

test('Phase 189: PWA caches all offline bundles with bounded concurrency', async () => {
  const assets = Array.from({ length: 31 }, (_, i) => `/india-places/cache-${i}.json`);
  const files = ['/index.html', '/assets/index-current.js', ...assets, '/india-places/a.json.gz'];
  const callbacks: Record<string, (evt: { waitUntil: (promise: Promise<unknown>) => void }) => void> = {};
  let active = 0;
  let maximum = 0;
  const added: string[] = [];
  const cache = {
    async addAll(requests: string[]) { assert.deepEqual([...requests], ['/index.html', '/assets/index-current.js']); },
    async add(url: string) {
      active++;
      maximum = Math.max(maximum, active);
      await new Promise(resolve => setTimeout(resolve, 1));
      added.push(url);
      active--;
    }
  };
  const sw = readFileSync('public/sw.js', 'utf8').replace('/* PRECACHE_FILES */ []', JSON.stringify(files));
  vm.runInNewContext(sw, {
    self: { addEventListener: (event: string, fn: typeof callbacks[string]) => { callbacks[event] = fn; } },
    caches: { async open() { return cache; } }, URL
  });
  let installPromise: Promise<unknown> | undefined;
  callbacks.install({ waitUntil: promise => { installPromise = promise; } });
  await installPromise;
  assert.equal(maximum <= 6, true, `Too many concurrent offline requests: ${maximum}`);
  assert.equal(maximum >= 2, true, 'Media should still load concurrently');
  assert.deepEqual(added.sort(), [...assets, '/india-places/a.json.gz'].sort());
});

test('Phase 189: Android update version never regresses below the Phase 189 baseline', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  const currentCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
  assert.ok(currentCode >= 10);
  assert.match(gradle, /versionName "1\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});

test('Phase 189: one failed optional dataset is retried and does not block first load', async () => {
  const events: Record<string, (evt: { waitUntil: (promise: Promise<unknown>) => void }) => void> = {};
  const requests = new Map<string, number>();
  const sw = readFileSync('public/sw.js', 'utf8').replace('/* PRECACHE_FILES */ []',
    JSON.stringify(['/index.html', '/india-places/required-offline.json', '/assets/logo.png']));
  vm.runInNewContext(sw, {
    self: { addEventListener: (event: string, fn: typeof events[string]) => { events[event] = fn; } },
    caches: { async open() {
      return {
        async addAll() {},
        async add(path: string) {
          const count = (requests.get(path) ?? 0) + 1;
          requests.set(path, count);
          if (path.includes('required-offline') && count === 1) throw new Error('transient network');
        }
      };
    } }, URL
  });
  let installPromise: Promise<unknown> | undefined;
  events.install({ waitUntil: p => { installPromise = p; } });
  await installPromise;
  assert.equal(requests.get('/india-places/required-offline.json'), 2);
  assert.equal(requests.get('/assets/logo.png'), 1);
});
