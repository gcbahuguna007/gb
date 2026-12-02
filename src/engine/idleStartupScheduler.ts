/** Defer non-critical offline cache hydration until the first screen is responsive. */
export interface IdleStartupOptions {
  timeoutMs?: number;
  fallbackDelayMs?: number;
}

export function scheduleIdleStartup(task: () => void, options: IdleStartupOptions = {}): () => void {
  let cancelled = false;
  const view = typeof window === 'undefined' ? undefined : window;
  if (view && typeof view.requestIdleCallback === 'function') {
    const handle = view.requestIdleCallback(() => {
      if (!cancelled) task();
    }, { timeout: options.timeoutMs ?? 4000 });
    return () => {
      cancelled = true;
      view.cancelIdleCallback?.(handle);
    };
  }
  const handle = globalThis.setTimeout(() => {
    if (!cancelled) task();
  }, options.fallbackDelayMs ?? 1500);
  return () => {
    cancelled = true;
    globalThis.clearTimeout(handle);
  };
}
