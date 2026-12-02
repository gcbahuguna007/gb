/**
 * Phase407 — observational (actual ascendant evaluator) bracket search.
 *
 * Phase406's linear interpolation only estimates possible cusp times. This
 * module bisects a REAL ascendant function in INTEGER UTC-second offsets and
 * retains the two observed samples straddling a D1/D9/D10/D60 boundary.
 * It deliberately does not claim a fractional-second astronomical root,
 * certify global monotonicity between unobserved samples, or validate D60's
 * underlying classical sign mapping.
 */
const wrap = value => ((value % 360) + 360) % 360;
const signedDelta = (from, to) => ((wrap(to) - wrap(from) + 540) % 360) - 180;
const EPS = 1e-9;
const DIVISIONS = Object.freeze([1, 9, 10, 60]);

export function bracketBtrVargaBoundaries({
  coarseCandidates, uncertaintySeconds, getLongitudeAtOffset,
  maxAstronomyProbes = 64, maxBoundaryCandidates = 24
}) {
  if (!Array.isArray(coarseCandidates) || coarseCandidates.length < 2 ||
      !Number.isSafeInteger(uncertaintySeconds) || uncertaintySeconds < 1 ||
      typeof getLongitudeAtOffset !== 'function' ||
      !Number.isSafeInteger(maxAstronomyProbes) || maxAstronomyProbes < 0 || maxAstronomyProbes > 128 ||
      !Number.isSafeInteger(maxBoundaryCandidates) || maxBoundaryCandidates < 0 || maxBoundaryCandidates > 48) {
    throw new Error('BTR: वास्तविक संधि-जाँच के नमूने या बजट अमान्य हैं।');
  }
  const coarse = [...coarseCandidates].sort((a, b) => a.offsetSeconds - b.offsetSeconds);
  const cached = new Map();
  for (const candidate of coarse) {
    if (!Number.isSafeInteger(candidate?.offsetSeconds) ||
        Math.abs(candidate.offsetSeconds) > uncertaintySeconds ||
        !Number.isFinite(candidate.lagnaLongitudeDegrees) ||
        candidate.lagnaLongitudeDegrees < 0 || candidate.lagnaLongitudeDegrees >= 360 ||
        cached.has(candidate.offsetSeconds)) {
      throw new Error('BTR: वास्तविक संधि-जाँच के लग्न या समय में अमान्य/दोहराया मान है।');
    }
    cached.set(candidate.offsetSeconds, candidate.lagnaLongitudeDegrees);
  }
  if (coarse[0].offsetSeconds !== -uncertaintySeconds ||
      coarse[coarse.length - 1].offsetSeconds !== uncertaintySeconds || !cached.has(0)) {
    throw new Error('BTR: वास्तविक संधि-जाँच के लिए दोनों छोर और मूल समय अनिवार्य हैं।');
  }
  let engineProbeCount = 0;
  const read = offset => {
    if (cached.has(offset)) return cached.get(offset);
    if (engineProbeCount >= maxAstronomyProbes) return null;
    const longitude = getLongitudeAtOffset(offset);
    engineProbeCount++;
    if (!Number.isFinite(longitude) || longitude < 0 || longitude >= 360) {
      throw new Error('BTR: वास्तविक संधि-जाँच के खगोलीय इंजन ने अमान्य लग्न लौटाया।');
    }
    cached.set(offset, longitude);
    return longitude;
  };

  const proposals = new Map();
  let suspiciousIntervals = 0;
  for (let i = 1; i < coarse.length; i++) {
    const left = coarse[i - 1], right = coarse[i];
    const motion = signedDelta(left.lagnaLongitudeDegrees, right.lagnaLongitudeDegrees);
    // A large jump may alias multiple full revolutions or a discontinuity.
    // Do NOT interpret its shortest arc as a proven astronomical trajectory.
    if (Math.abs(motion) > 10) { suspiciousIntervals++; continue; }
    if (Math.abs(motion) < EPS) continue;
    const start = left.lagnaLongitudeDegrees;
    const end = start + motion;
    const low = Math.min(start, end), high = Math.max(start, end);
    for (const division of DIVISIONS) {
      const span = 30 / division;
      const first = Math.ceil((low - EPS) / span);
      const last = Math.floor((high + EPS) / span);
      for (let index = first; index <= last && index - first < 512; index++) {
        const boundary = index * span;
        if (boundary < low - EPS || boundary > high + EPS) continue;
        const ratio = (boundary - start) / motion;
        const estimate = left.offsetSeconds + ratio * (right.offsetSeconds - left.offsetSeconds);
        // Both ends may coincide with a cusp: retain the endpoint case rather
        // than silently discarding it as the former interpolation did.
        if (ratio < -EPS || ratio > 1 + EPS) continue;
        const key = `${left.offsetSeconds}:${right.offsetSeconds}:${Math.round(boundary * 1e9)}`;
        const existing = proposals.get(key);
        if (existing) existing.divisions.add(division);
        else proposals.set(key, { left, right, boundary, estimate, divisions: new Set([division]) });
      }
    }
  }
  const targets = [...proposals.values()].sort((a,b) =>
    Math.abs(a.estimate) - Math.abs(b.estimate) || a.estimate - b.estimate || a.boundary - b.boundary);
  const roots = [];
  const candidates = new Set();
  let unresolvedCount = 0;
  let budgetTruncated = false;
  let nonMonotonicCount = 0;
  for (let i = 0; i < targets.length; i++) {
    const p = targets[i];
    if (candidates.size >= maxBoundaryCandidates) {
      budgetTruncated = true;
      unresolvedCount += targets.length - i;
      break;
    }
    let lo = p.left.offsetSeconds, hi = p.right.offsetSeconds;
    const start = p.left.lagnaLongitudeDegrees;
    const endUnwrapped = start + signedDelta(start, p.right.lagnaLongitudeDegrees);
    const rising = endUnwrapped >= start;
    let loUnwrapped = start, hiUnwrapped = endUnwrapped;
    let unresolved = false;
    while (hi - lo > 1) {
      const mid = lo + Math.floor((hi - lo) / 2);
      const midLongitude = read(mid);
      if (midLongitude === null) { budgetTruncated = true; unresolved = true; break; }
      const unwrapped = start + signedDelta(start, midLongitude);
      // Neither interpolation nor bisection can justify a bracket if actual
      // midpoints are outside the observed local monotonic envelope.
      if (unwrapped < Math.min(loUnwrapped, hiUnwrapped) - EPS ||
          unwrapped > Math.max(loUnwrapped, hiUnwrapped) + EPS) {
        nonMonotonicCount++;
        unresolved = true;
        break;
      }
      if ((rising && unwrapped < p.boundary - EPS) ||
          (!rising && unwrapped > p.boundary + EPS)) {
        lo = mid; loUnwrapped = unwrapped;
      } else {
        hi = mid; hiUnwrapped = unwrapped;
      }
    }
    if (unresolved) { unresolvedCount++; continue; }
    // Exact cusp on the start/end is only certified as a *sample* here. For
    // a true transition, we need both sides inside the user's time interval.
    if (Math.abs(loUnwrapped - p.boundary) <= EPS && lo > -uncertaintySeconds) {
      const previous = read(lo - 1);
      if (previous === null) { budgetTruncated = true; unresolvedCount++; continue; }
      hi = lo; hiUnwrapped = loUnwrapped; lo--;
      loUnwrapped = start + signedDelta(start, previous);
    }
    // On a decreasing path an exact cusp sample still belongs to the
    // pre-transition division. Probe the following integer second so both
    // *different* varga sides, rather than the zero itself, are observed.
    if (!rising && Math.abs(hiUnwrapped - p.boundary) <= EPS) {
      if (hi >= uncertaintySeconds) { unresolvedCount++; continue; }
      const following = read(hi + 1);
      if (following === null) { budgetTruncated = true; unresolvedCount++; continue; }
      lo = hi; loUnwrapped = hiUnwrapped; hi++;
      hiUnwrapped = start + signedDelta(start, following);
    }
    // Phase408: comparisons with ±EPS previously allowed BOTH observed
    // longitudes on the same side of a boundary to pass as a confirmed root.
    // The integer-second pair must STRICTLY occupy opposite half-open sides
    // (a sample exactly at the cusp belongs to the new rising-side division).
    const straddled = rising
      ? loUnwrapped < p.boundary && hiUnwrapped >= p.boundary
      : loUnwrapped >= p.boundary && hiUnwrapped < p.boundary;
    if (!straddled || hi - lo !== 1 || lo < -uncertaintySeconds || hi > uncertaintySeconds) {
      unresolvedCount++; continue;
    }
    const needed = [lo, hi].filter(offset => !coarse.some(c => c.offsetSeconds === offset) && !candidates.has(offset));
    if (candidates.size + needed.length > maxBoundaryCandidates) {
      budgetTruncated = true; unresolvedCount++;
      continue;
    }
    for (const offset of needed) candidates.add(offset);
    roots.push({
      leftOffsetSeconds: lo, rightOffsetSeconds: hi,
      boundaryLongitudeDegrees: wrap(p.boundary),
      divisions: [...p.divisions].sort((a,b)=>a-b),
      leftLongitudeDegrees: cached.get(lo), rightLongitudeDegrees: cached.get(hi),
      widthSeconds: 1,
    });
  }
  const candidateOffsets = [...candidates].sort((a,b)=>a-b);
  return {
    candidateOffsets, roots,
    evidence: {
      proposedBoundaryCount: targets.length,
      verifiedBracketCount: roots.length,
      unresolvedBoundaryCount: unresolvedCount + suspiciousIntervals,
      suspiciousCoarseIntervals: suspiciousIntervals,
      nonMonotonicIntervalCount: nonMonotonicCount,
      astronomyProbeCount: engineProbeCount,
      additionalScoringCandidates: candidateOffsets.length,
      budgetTruncated,
      allProposedBoundariesBracketed: targets.length > 0 && roots.length === targets.length && suspiciousIntervals === 0,
      convention: 'astronomy-engine-observed-sidereal-ascendant-integer-utc-second-brackets',
    }
  };
}
