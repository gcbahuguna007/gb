/**
 * Phase406: bounded, reproducible BTR second-pass sampling.
 *
 * A coarse 15–180s grid is not evidence that D9/D10/D60 boundaries are stable
 * between samples. Predict 0.5-degree Ascendant crossings (encompassing D60,
 * D10, D9 and D1 sign boundaries) and probe their neighbourhood at SECOND
 * precision, plus a small neighbourhood of leading scores. Interpolation
 * proposes test timestamps; it is NOT a solved astronomical boundary.
 *
 * The output includes the largest still-unchecked time gap. No sampled sweep
 * is allowed to claim exhaustive one-second coverage unless it really has it.
 */
const wrap = degree => ((degree % 360) + 360) % 360;
const signedDelta = (from, to) => ((wrap(to) - wrap(from) + 540) % 360) - 180;

export function planBtrAdaptiveRefinement({ coarseCandidates, uncertaintySeconds, maxAdditional = 48 }) {
  if (!Array.isArray(coarseCandidates) || coarseCandidates.length < 2 ||
      !Number.isSafeInteger(uncertaintySeconds) || uncertaintySeconds < 0 ||
      !Number.isSafeInteger(maxAdditional) || maxAdditional < 0 || maxAdditional > 128) {
    throw new Error('BTR: सूक्ष्म-जाँच के नमूने, सीमा या बजट अमान्य हैं।');
  }
  const coarse = [...coarseCandidates].sort((a, b) => a.offsetSeconds - b.offsetSeconds);
  for (let i = 0; i < coarse.length; i++) {
    const c = coarse[i];
    if (!Number.isSafeInteger(c?.offsetSeconds) || Math.abs(c.offsetSeconds) > uncertaintySeconds ||
        !Number.isFinite(c.lagnaLongitudeDegrees) || c.lagnaLongitudeDegrees < 0 || c.lagnaLongitudeDegrees >= 360 ||
        !Number.isFinite(c.score) || c.score < 0 || c.score > 100 ||
        (i > 0 && coarse[i - 1].offsetSeconds === c.offsetSeconds)) {
      throw new Error('BTR: सूक्ष्म-जाँच के लिए अमान्य लग्न, अंक या समय नमूना।');
    }
  }

  if (coarse[0].offsetSeconds !== -uncertaintySeconds ||
      coarse[coarse.length - 1].offsetSeconds !== uncertaintySeconds ||
      !coarse.some(c => c.offsetSeconds === 0)) {
    throw new Error('BTR: मूल समय और दोनों खोज-सीमाओं के नमूने अनिवार्य हैं।');
  }
  const occupied = new Set(coarse.map(c => c.offsetSeconds));
  // Candidates are ordered by priority: boundary neighbourhood first, then
  // score-led local probes. Every additional evaluation has a strict budget.
  const requested = new Map();
  const push = (offset, priority) => {
    if (!Number.isFinite(offset)) return;
    const value = Math.round(offset);
    if (Math.abs(value) > uncertaintySeconds || occupied.has(value)) return;
    const previous = requested.get(value);
    if (previous === undefined || priority > previous) requested.set(value, priority);
  };

  let predictedBoundaryCount = 0;
  let suspiciousCoarseIntervals = 0;
  for (let i = 1; i < coarse.length; i++) {
    const left = coarse[i - 1], right = coarse[i];
    const motion = signedDelta(left.lagnaLongitudeDegrees, right.lagnaLongitudeDegrees);
    if (Math.abs(motion) > 10) suspiciousCoarseIntervals++;
    if (Math.abs(motion) < 1e-10) continue;
    const start = wrap(left.lagnaLongitudeDegrees);
    const end = start + motion;
    const low = Math.min(start, end), high = Math.max(start, end);
    // All 0.5 degree endpoints are candidate D60 divisions. D9 and D10
    // subdivisions can lie between these endpoints, so add them explicitly.
    const boundaries = new Set();
    for (const division of [60, 10, 9, 1]) {
      const span = 30 / division;
      const from = Math.ceil((low + 1e-11) / span);
      const to = Math.floor((high - 1e-11) / span);
      for (let n = from; n <= to && n - from < 512; n++) boundaries.add(Number((n * span).toFixed(12)));
    }
    const scored = Math.max(left.score, right.score);
    for (const boundary of boundaries) {
      const ratio = (boundary - start) / motion;
      if (ratio < 0 || ratio > 1) continue;
      const estimate = left.offsetSeconds + ratio * (right.offsetSeconds - left.offsetSeconds);
      predictedBoundaryCount++;
      // ±10s probes guard modest non-linear drift; however they are not a
      // certified root. Flag the remaining gaps for human review.
      for (const delta of [-10, -5, -2, -1, 0, 1, 2, 5, 10]) {
        push(estimate + delta, 1000 + scored - Math.abs(delta) * 0.1);
      }
    }
  }
  // Also sample around the leading coarse scores, even when the sign labels
  // on both ends of a coarse interval happen to agree.
  const ranked = [...coarse].sort((a, b) => b.score - a.score || Math.abs(a.offsetSeconds) - Math.abs(b.offsetSeconds));
  for (let index = 0; index < Math.min(3, ranked.length); index++) {
    const candidate = ranked[index];
    for (const delta of [-30, -15, -10, -5, -2, -1, 1, 2, 5, 10, 15, 30]) {
      push(candidate.offsetSeconds + delta, 500 - index * 20 - Math.abs(delta));
    }
  }
  const scoredOffsets = [...requested].sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]) || a[0] - b[0]);
  const offsets = scoredOffsets.slice(0, maxAdditional).map(([value]) => value).sort((a, b) => a - b);
  const union = [...occupied, ...offsets].sort((a, b) => a - b);
  let maxUncheckedSpanSeconds = 0;
  for (let i = 1; i < union.length; i++) maxUncheckedSpanSeconds = Math.max(maxUncheckedSpanSeconds, union[i] - union[i - 1]);
  return {
    offsets,
    evidence: {
      coarseSampleCount: coarse.length,
      refinedSampleCount: offsets.length,
      predictedBoundaryCount,
      suspiciousCoarseIntervals,
      budgetTruncated: scoredOffsets.length > offsets.length,
      maxUncheckedSpanSeconds,
      oneSecondExhaustive: maxUncheckedSpanSeconds <= 1,
      method: 'bounded-coarse-varga-cusp-and-top-score-neighbourhood',
    }
  };
}
