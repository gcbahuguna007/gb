/** Device compass samples are transient; never represent an old heading as LIVE. */
export const COMPASS_SENSOR_STALE_MS = 6000;

export function isCompassSampleFresh(
  lastSampleAt: number | null,
  now: number,
  paused: boolean,
  maxAgeMs: number = COMPASS_SENSOR_STALE_MS
): boolean {
  return !paused && lastSampleAt !== null &&
    Number.isFinite(lastSampleAt) && Number.isFinite(now) &&
    now >= lastSampleAt && now - lastSampleAt <= maxAgeMs;
}

/** Pan stays within the visible wheel even at maximum pinch zoom. */
export function clampCompassPan(
  value: { x: number; y: number },
  scale: number,
  viewportSize: { width: number; height: number }
): { x: number; y: number } {
  if (!Number.isFinite(scale) || scale <= 1) return { x: 0, y: 0 };
  const maxX = Math.max(0, (viewportSize.width * (scale - 1)) / 2);
  const maxY = Math.max(0, (viewportSize.height * (scale - 1)) / 2);
  const clamp = (v: number, max: number) => Number.isFinite(v) ? Math.min(max, Math.max(-max, v)) : 0;
  return { x: clamp(value.x, maxX), y: clamp(value.y, maxY) };
}

/** Unknown accuracy is not a 3°/4° measurement: never fabricate precision. */
export function normalizeCompassAccuracyDeg(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 180
    ? value
    : null;
}

/**
 * Prefer a recently reporting, higher-quality sensor over duplicate browser
 * orientation events. Once that preferred stream stops, the fallback can take
 * over without requiring users to reopen the compass.
 */
export const COMPASS_SENSOR_SOURCE_PRIORITY_MS = 2000;

export function hasRecentPreferredCompassSample(
  lastPreferredAt: number | null,
  now: number,
  maxAgeMs: number = COMPASS_SENSOR_SOURCE_PRIORITY_MS
): boolean {
  return lastPreferredAt !== null && Number.isFinite(lastPreferredAt) &&
    Number.isFinite(now) && Number.isFinite(maxAgeMs) && maxAgeMs > 0 &&
    now >= lastPreferredAt && now - lastPreferredAt <= maxAgeMs;
}
