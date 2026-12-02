import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function harness(failCore = false) {
  const handlers = {};
  const calls = [];
  const cache = {
    async addAll(files) { calls.push(files); if (failCore) throw new Error('offline'); },
    async add() { throw new Error('optional image missing'); },
    async match(key) { return key === '/index.html' ? 'cached-shell' : undefined; }
  };
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener(type, handler) { handlers[type] = handler; },
    async skipWaiting() { calls.push('activate'); },
    clients: { async claim() {} }
  };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8').replace('/* PRECACHE_FILES */ []',
    JSON.stringify(['/index.html', '/assets/app.js', '/assets/logo.png'])), {
    self, caches: { async open() { return cache; }, async keys() { return []; } },
    URL, fetch: async () => { throw new Error('network unavailable'); }
  });
  return { handlers, calls };
}
test('optional image failures do not prevent offline shell installation', async () => {
  const { handlers, calls } = harness();
  let pending;
  handlers.install({ waitUntil(promise) { pending = promise; } });
  await pending;
  assert.deepEqual(Array.from(calls[0]), ['/index.html', '/assets/app.js']);
});
test('failed core download prevents incomplete version activation', async () => {
  const { handlers } = harness(true);
  let pending;
  handlers.install({ waitUntil(promise) { pending = promise; } });
  await assert.rejects(pending, /offline/);
});
test('navigation serves installed shell without network', async () => {
  const { handlers } = harness();
  let result;
  handlers.fetch({ request: { method: 'GET', url: 'https://example.test/', mode: 'navigate' },
    respondWith(promise) { result = promise; } });
  assert.equal(await result, 'cached-shell');
});
test('update activation requires explicit update message', async () => {
  const { handlers, calls } = harness();
  handlers.message({ data: { type: 'OTHER' } });
  assert.equal(calls.length, 0);
  handlers.message({ data: { type: 'ACTIVATE_UPDATE' } });
  assert.equal(calls[0], 'activate');
});
