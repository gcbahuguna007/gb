/**
 * Phase382: independent comparison/aggregation for observations emitted by the
 * REAL application Astronomy Engine. This module does not calculate astronomy
 * or assert that the production engine ran; the runtime gate supplies samples.
 */
export const PHASE382_EXPECTED_COUNTS = Object.freeze({
  'moon-vs-swiss': 48,
  'moon-chart-vs-panchang': 48,
  'sunrise-visible-vs-swiss': 12,
  'sunrise-hindu-vs-swiss': 12,
  'sunrise-previous-hindu-vs-swiss': 12,
  'sunrise-1500m-vs-swiss': 12
});
export const PHASE382_LIMITS = Object.freeze({
  moonSwissArcMinutes: 2,
  moonInternalArcMinutes: 1e-8,
  visibleSunriseSeconds: 180,
  hinduSunriseSeconds: 90,
  raisedSunriseSeconds: 180
});

export function comparePhase382Observation({group, id, actual, reference, tolerance, unit, circular = false, problem = null}) {
  if (typeof group !== 'string' || !group || typeof id !== 'string' || !id ||
      !Number.isFinite(reference) || !Number.isFinite(tolerance) || tolerance < 0 ||
      !['seconds', 'arcminutes'].includes(unit)) {
    throw new TypeError('Invalid Phase382 observation specification.');
  }
  const measured = Number.isFinite(actual);
  const difference = measured
    ? (circular
      ? Math.abs(((actual - reference + 540) % 360) - 180) * 60
      : Math.abs(actual - reference))
    : null;
  return {
    group, id, unit, actual: measured ? actual : null, reference,
    difference, tolerance, pass: difference !== null && difference <= tolerance && !problem,
    ...(problem ? {problem: String(problem)} : {})
  };
}

export function summarizePhase382Observations(observations, expectedCounts = PHASE382_EXPECTED_COUNTS) {
  const groups = {};
  const failures = [];
  const allKinds = Object.keys(expectedCounts);
  const duplicates = new Set();
  const seen = new Set();
  let validShape = Array.isArray(observations);
  for (const group of allKinds) groups[group] = {expected: expectedCounts[group], measured: 0, passing: 0, maxDifference: null, worstId: null};
  if (validShape) for (const item of observations) {
    if (!item || !groups[item.group] || typeof item.id !== 'string' || !item.id ||
        typeof item.pass !== 'boolean') {validShape = false; continue;}
    const identity = `${item.group}/${item.id}`;
    if (seen.has(identity)) duplicates.add(identity);
    seen.add(identity);
    const tally = groups[item.group];
    tally.measured++;
    if (item.pass) tally.passing++;
    else failures.push({group: item.group, id: item.id, reason: item.problem || 'Difference exceeds threshold or measurement missing', difference: item.difference});
    if (Number.isFinite(item.difference) && (tally.maxDifference === null || item.difference > tally.maxDifference)) {
      tally.maxDifference = item.difference;
      tally.worstId = item.id;
    }
  }
  const allPresent = allKinds.every(key => groups[key].measured === groups[key].expected);
  const allPassed = allKinds.every(key => groups[key].passing === groups[key].expected);
  const status = !Array.isArray(observations) || observations.length === 0 ? 'BLOCKED'
    : (validShape && allPresent && allPassed && duplicates.size === 0 ? 'PASS' : 'FAIL');
  return {
    status, source: 'DIRECT_APP_RUNTIME_ONLY', totalExpected: allKinds.reduce((n, key) => n + expectedCounts[key], 0),
    totalMeasured: Array.isArray(observations) ? observations.length : 0,
    groups, duplicateSampleIds: [...duplicates], invalidSampleShape: !validShape,
    failures: failures.slice(0, 100)
  };
}
