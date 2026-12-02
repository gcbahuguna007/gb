/*
 * Native-only, best-effort recovery for APKs installed over a legacy build
 * that had registered the web PWA /sw.js in Android WebView.
 * Executed by MainActivity from an APK asset, even if the WebView is currently
 * displaying an OLD cached HTML/JS shell. Never clear localStorage, IndexedDB,
 * Capacitor Preferences or arbitrary browser storage/caches.
 */
(async () => {
  if (window.__jyotishNativeSwRepairStarted) return;
  window.__jyotishNativeSwRepairStarted = true;

  try {
    if (!navigator.serviceWorker?.getRegistrations) return;
    const origin = window.location.origin;
    const registrations = await navigator.serviceWorker.getRegistrations();
    const oldAppWorkers = registrations.filter(registration => {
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
    });
    if (oldAppWorkers.length === 0) return;

    let removed = true;
    for (const worker of oldAppWorkers) {
      try {
        if (!await worker.unregister()) removed = false;
      } catch {
        removed = false;
      }
    }
    // A partial failure means an old worker might still control a page.
    // Do not evict its app shell or force an unsafe reload.
    if (!removed) return;

    if (window.caches?.keys) {
      try {
        const names = await window.caches.keys();
        for (const name of names) {
          if (name.startsWith('jyotish-offline-')) {
            try { await window.caches.delete(name); } catch { /* non-fatal */ }
          }
        }
      } catch { /* CacheStorage not available */ }
    }

    // One navigation is enough to load the APK's fresh bundled assets. A
    // session-scoped flag prevents update/reload loops if an old worker lingers.
    const flag = 'jyotish_native_sw_recovered_v72';
    try {
      if (window.sessionStorage.getItem(flag) === '1') return;
      window.sessionStorage.setItem(flag, '1');
    } catch { return; } // Safer to stay open than enter a reload loop.
    window.location.replace(window.location.href);
  } catch {
    // A failed recovery must never prevent normal app startup.
  } finally {
    // Allow the second native delayed attempt when the first was too early.
    window.__jyotishNativeSwRepairStarted = false;
  }
})();
