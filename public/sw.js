const PREFIX = 'jyotish-offline-';
const CACHE_NAME = PREFIX + '__BUILD_ID__';
const FILES = /* PRECACHE_FILES */ [];
// Avoid hundreds of simultaneous cache writes on entry-level Android/PWA browsers.
// All offline resources remain in the manifest; only request concurrency changes.
const OPTIONAL_CACHE_BATCH_SIZE = 6;
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
    const core = FILES.filter(path => /\.(?:html|js|css)$/.test(path));
    const media = FILES.filter(path => !core.includes(path));
    await cache.addAll(core);
    const retry = [];
    for (let i = 0; i < media.length; i += OPTIONAL_CACHE_BATCH_SIZE) {
      const batch = media.slice(i, i + OPTIONAL_CACHE_BATCH_SIZE);
      const results = await Promise.allSettled(batch.map(path => cache.add(path)));
      results.forEach((result, index) => {
        if (result.status === 'rejected') retry.push(batch[index]);
      });
    }
    // One bounded retry recovers transient network errors without blocking the
    // offline shell when an optional resource is genuinely unavailable.
    for (let i = 0; i < retry.length; i += OPTIONAL_CACHE_BATCH_SIZE) {
      await Promise.allSettled(retry.slice(i, i + OPTIONAL_CACHE_BATCH_SIZE).map(path => cache.add(path)));
    }
  }));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match('/index.html')) || fetch(request)));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match(url.pathname)) || fetch(request)));
  }
});
