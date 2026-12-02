/** Lightweight in-memory navigation timings; never persists personal data. */
export interface NavigationSample { screen: string; durationMs: number; }
const samples: NavigationSample[] = [];
export function recordNavigationSample(screen: string, durationMs: number): void {
  if (!Number.isFinite(durationMs) || durationMs < 0) return;
  samples.push({ screen, durationMs: Math.round(durationMs * 10) / 10 });
  if (samples.length > 60) samples.shift();
}
export function getNavigationSamples(): NavigationSample[] { return samples.slice(); }

/** Measures when React has had a chance to commit and paint, not just the click handler's runtime. */
export function recordNavigationAfterPaint(
  screen: string,
  startedAt: number,
  scheduler: Pick<Window, 'requestAnimationFrame'> | null = typeof window === 'undefined' ? null : window,
  clock: () => number = () => typeof performance !== 'undefined' ? performance.now() : Date.now()
): void {
  const finish = () => recordNavigationSample(screen, clock() - startedAt);
  if (scheduler && typeof scheduler.requestAnimationFrame === 'function') {
    // Two frames give Suspense/loading placeholders time to enter the DOM.
    // This is a UI-response metric, not a full asynchronous feature-load benchmark.
    scheduler.requestAnimationFrame(() => scheduler.requestAnimationFrame(finish));
  } else {
    globalThis.setTimeout(finish, 16);
  }
}
