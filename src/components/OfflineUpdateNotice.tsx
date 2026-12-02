import React, { useEffect, useRef, useState } from 'react';
import { isNativeMobilePlatform } from '../engine/capacitorBridge.ts';
import { cleanupLegacyNativeOffline, shouldEnablePwaUpdates } from '../engine/nativeOfflineCleanup.ts';
import { claimPwaUpdateReload } from '../engine/pwaUpdateGuard.ts';

export function OfflineUpdateNotice() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const pendingActivationCleanup = useRef<(() => void) | null>(null);
  const isPackagedApp = isNativeMobilePlatform();

  useEffect(() => {
    // A native APK updates through Android installation, never through the PWA
    // service worker. Remove only legacy app-owned SW/cache entries left by APKs
    // that used to register /sw.js; do not delete kundli/local app data.
    if (isPackagedApp) {
      void cleanupLegacyNativeOffline(
        window.location.origin,
        'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
        'caches' in window ? window.caches : undefined
      );
      return;
    }

    if (!shouldEnablePwaUpdates(isPackagedApp, import.meta.env.PROD, 'serviceWorker' in navigator)) return;
    let disposed = false;
    let current: ServiceWorkerRegistration | undefined;
    let observedInstalling: ServiceWorker | null = null;
    const inspect = () => {
      if (!disposed) {
        // First-time PWA installation is not an update to an existing app.
        setRegistration(current?.waiting && navigator.serviceWorker.controller ? current : null);
      }
    };
    const updateFound = () => {
      if (observedInstalling) observedInstalling.removeEventListener('statechange', inspect);
      observedInstalling = current?.installing ?? null;
      observedInstalling?.addEventListener('statechange', inspect);
    };
    const register = async () => {
      try {
        current = await navigator.serviceWorker.register('/sw.js');
        if (disposed) return;
        inspect();
        current.addEventListener('updatefound', updateFound);
        updateFound();
      } catch {
        // The website remains usable without a service worker. Do not show a
        // permanent blocking banner on a first visit or in private browsing.
      }
    };
    void register();
    const onOnline = () => {
      if (current) void current.update().catch(() => {});
      else void register();
    };
    window.addEventListener('online', onOnline);
    return () => {
      disposed = true;
      window.removeEventListener('online', onOnline);
      current?.removeEventListener('updatefound', updateFound);
      observedInstalling?.removeEventListener('statechange', inspect);
      pendingActivationCleanup.current?.();
    };
  }, [isPackagedApp]);

  const applyUpdate = () => {
    if (!registration?.waiting || isUpdating) return;
    setUpdateFailed(false);
    setIsUpdating(true);
    pendingActivationCleanup.current?.();
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeoutId);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      pendingActivationCleanup.current = null;
    };
    const onControllerChange = () => {
      cleanup();
      if (claimPwaUpdateReload(window.sessionStorage)) {
        window.location.reload();
      } else {
        // A second forced reload in the same tab can strand an offline user
        // in an endless update loop. Keep the existing page usable instead.
        setIsUpdating(false);
        setUpdateFailed(true);
      }
    };
    // An activation can be blocked by a stale worker; never leave the button
    // disabled forever or start a loop of unconditional reloads.
    const timeoutId = window.setTimeout(() => {
      cleanup();
      setIsUpdating(false);
      setUpdateFailed(true);
    }, 12000);
    pendingActivationCleanup.current = cleanup;
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    try {
      registration.waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
    } catch {
      cleanup();
      setIsUpdating(false);
      setUpdateFailed(true);
    }
  };

  // Never render a PWA update prompt inside Android/iOS packaged apps.
  if (isPackagedApp) return null;
  if (!registration && !updateFailed) return null;
  return <div
    role="status"
    aria-live="polite"
    className="fixed z-50 p-3 bg-white border rounded-xl shadow text-center"
    style={{
      top: 'calc(env(safe-area-inset-top, 0px) + 0.5rem)',
      left: 'calc(env(safe-area-inset-left, 0px) + 0.5rem)',
      right: 'calc(env(safe-area-inset-right, 0px) + 0.5rem)'
    }}
  >
    {updateFailed ? <span className="block text-amber-900 mb-1">वेबसाइट अपडेट पूरा नहीं हुआ। इंटरनेट जाँचकर दोबारा प्रयास करें।</span> :
      'नया वेब संस्करण तैयार है। अपना काम सेव करके अपडेट करें।'}
    {registration?.waiting && <button type="button" disabled={isUpdating}
      className="ml-3 min-h-11 px-3 py-2 bg-teal-700 text-white rounded disabled:opacity-60"
      onClick={applyUpdate}>{isUpdating ? 'अपडेट हो रहा है…' : 'अपडेट करें'}</button>}
    <button type="button" className="ml-2 min-h-11 px-3 py-2 rounded border border-slate-300"
      onClick={() => { pendingActivationCleanup.current?.(); setIsUpdating(false); setUpdateFailed(false); setRegistration(null); }}>
      बाद में
    </button>
  </div>;
}
