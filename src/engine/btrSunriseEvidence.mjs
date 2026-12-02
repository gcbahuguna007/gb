/**
 * Phase405: BTR Pranapada sunrise evidence and complete candidate grid.
 * No visible/panchang clock-string rounding, synthetic 06:00 sunrise, or
 * "same sunrise for all candidates" shortcut is accepted here.
 */
import { resolveVerifiedIshtakala } from './phase375SunriseIshtakala.mjs';

export function resolveBtrCandidateSunrise({ candidateUtcMs, astronomicalTimestamps }) {
  const timestamps = astronomicalTimestamps ?? {};
  const evidence = resolveVerifiedIshtakala({
    birthUtcMs: candidateUtcMs,
    sunriseUtcMs: timestamps.hinduSunriseMs,
    previousSunriseUtcMs: timestamps.previousHinduSunriseMs,
    sunriseObserved: timestamps.hinduSunriseObserved,
    previousSunriseObserved: timestamps.previousHinduSunriseObserved
  });
  if (!evidence.verified || !Number.isFinite(evidence.referenceSunriseUtcMs) ||
      !Number.isFinite(evidence.elapsedMs)) {
    throw new Error(`BTR: वास्तविक हिन्दू सूर्योदय अनुपलब्ध; प्राणपद गणना रोकी गई। ${evidence.reasonHindi ?? ''}`);
  }
  return {
    sunriseReferenceUtcMs: evidence.referenceSunriseUtcMs,
    elapsedSeconds: evidence.elapsedMs / 1000,
    minutesFromSunrise: evidence.elapsedMs / 60_000,
    beforeSunrise: evidence.beforeSunrise,
    convention: 'geometric-solar-centre-no-refraction',
  };
}

/** Exact inclusive [-uncertainty, +uncertainty] grid, with a guaranteed 0. */
export function generateBtrCandidateOffsets(uncertaintySeconds, stepSeconds) {
  if (!Number.isSafeInteger(uncertaintySeconds) || uncertaintySeconds < 0 ||
      !Number.isSafeInteger(stepSeconds) || stepSeconds < 1) {
    throw new Error('BTR: समय-जाँच की सीमा और कदम पूर्णांक सेकंड होने चाहिए।');
  }
  const offsets = new Set([-uncertaintySeconds, 0, uncertaintySeconds]);
  // A non-divisible step must not silently drop the final + boundary.
  for (let off = -uncertaintySeconds; off <= uncertaintySeconds; off += stepSeconds) offsets.add(off);
  return [...offsets].sort((a, b) => a - b);
}
