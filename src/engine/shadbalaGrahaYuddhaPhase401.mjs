/**
 * Phase401 — Graha Yuddha inspection. This is a candidate-and-evidence ledger,
 * NOT an automatic classical winner calculation. BPHS 27.20 describes the
 * difference transfer only AFTER a victor has been independently established.
 * The common one-degree longitudinal screening rule is a review convention,
 * not a claim of an independently certified original-edition criterion.
 */
export const TARA_GRAHA_IDS_PHASE401 = Object.freeze(['mars', 'mercury', 'jupiter', 'venus', 'saturn']);
export const GRAHA_YUDDHA_REVIEW_ORB_DEGREES_PHASE401 = 1;
const isFiniteNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const normalize = (n) => ((n % 360) + 360) % 360;
const round = (n, precision = 6) => Number(n.toFixed(precision));
const reject = (reason) => ({ status: 'REVIEW_REQUIRED', reason, sourceVerified: false, appliedToShadbala: false });

/**
 * Inspect the FIVE visible tara grahas from one natal instant. In particular,
 * angular separation is circular: 359.7° and 0.2° have a gap of 0.5°, not 359.5°.
 * Ecliptic latitude is retained for later independent assessment, NEVER used
 * alone to declare the winner here. Reject duplicate or transit inputs.
 */
export function inspectGrahaYuddhaCandidatesPhase401(planets) {
  if (!Array.isArray(planets) || planets.length !== 5)
    throw new RangeError('Graha Yuddha inspection requires exactly five natal tara grahas.');
  const seen = new Set();
  const rows = planets.map((p) => {
    const id = String(p?.id ?? '').toLowerCase();
    if (!TARA_GRAHA_IDS_PHASE401.includes(id) || seen.has(id) || p?.isTransitOverlay)
      throw new RangeError('Graha Yuddha requires five distinct natal tara grahas only.');
    if (!isFiniteNumber(p.longitude)) throw new RangeError(`Missing observed longitude for ${id}.`);
    if (p.latitude !== undefined && (!isFiniteNumber(p.latitude) || Math.abs(p.latitude) > 90))
      throw new RangeError(`Invalid ecliptic latitude for ${id}.`);
    seen.add(id);
    return { id, longitude: normalize(p.longitude), latitude: p.latitude ?? null };
  });
  const candidates = [];
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      const delta = Math.abs(a.longitude - b.longitude);
      const rawGap = Math.min(delta, 360 - delta);
      // Compare unrounded degrees; 1.0000001 is NOT inside the 1-degree review orb.
      if (rawGap > GRAHA_YUDDHA_REVIEW_ORB_DEGREES_PHASE401) continue;
      candidates.push({
        firstPlanetId: a.id, secondPlanetId: b.id,
        longitudeSeparationDegrees: round(rawGap),
        firstLatitudeDegrees: a.latitude, secondLatitudeDegrees: b.latitude,
        latitudeEvidence: a.latitude === null || b.latitude === null ? 'MISSING' : 'AVAILABLE_NOT_WINNER_PROOF',
        decisionStatus: 'WINNER_REVIEW_REQUIRED',
        sourceVerified: false
      });
    }
  }
  // More than one pair involving a given planet needs a coherent multi-party
  // classical precedence rule, not independent transfers of the same strength.
  const frequency = new Map();
  for (const c of candidates) {
    frequency.set(c.firstPlanetId, (frequency.get(c.firstPlanetId) || 0) + 1);
    frequency.set(c.secondPlanetId, (frequency.get(c.secondPlanetId) || 0) + 1);
  }
  const overlappingIds = [...frequency].filter(([, n]) => n > 1).map(([id]) => id).sort();
  return {
    status: candidates.length === 0 ? 'NO_CLOSE_PAIR'
      : overlappingIds.length ? 'OVERLAPPING_CANDIDATES_REVIEW_REQUIRED' : 'CANDIDATES_REVIEW_REQUIRED',
    orbDegrees: GRAHA_YUDDHA_REVIEW_ORB_DEGREES_PHASE401,
    candidates,
    overlappingIds,
    sourceVerified: false,
    appliedToShadbala: false
  };
}

/**
 * Optional projection ONLY, with independently documented adjudication.
 * A caller-supplied citation is not cryptographic or editorial verification.
 * This function NEVER changes Shadbala totals, Bhava Bala or phalit.
 */
export function projectReviewedGrahaYuddhaPhase401({ledger, firstPlanetId, secondPlanetId,
  firstPreWarVirupas, secondPreWarVirupas, winnerId, sourceReference,
  winnerMethod} = {}) {
  if (!ledger || !Array.isArray(ledger.candidates)) return reject('MISSING_CANDIDATE_LEDGER');
  const pair = ledger.candidates.find(c =>
    (c.firstPlanetId === firstPlanetId && c.secondPlanetId === secondPlanetId) ||
    (c.secondPlanetId === firstPlanetId && c.firstPlanetId === secondPlanetId));
  if (!pair) return reject('NO_CLOSE_PAIR_FOR_THESE_GRAHAS');
  if (ledger.overlappingIds?.length) return reject('OVERLAPPING_WARS_NEED_EXPERT_PRECEDENCE');
  if (!isFiniteNumber(firstPreWarVirupas) || !isFiniteNumber(secondPreWarVirupas) ||
      firstPreWarVirupas < 0 || secondPreWarVirupas < 0)
    return reject('VALID_PRE_WAR_VIRUPAS_REQUIRED');
  if (winnerId !== firstPlanetId && winnerId !== secondPlanetId)
    return reject('INDEPENDENT_WINNER_DECISION_REQUIRED');
  if (typeof sourceReference !== 'string' || sourceReference.trim().length < 8 ||
      !['INDEPENDENT_OBSERVATION', 'EDITION_LOCKED_CLASSICAL_RULE'].includes(winnerMethod))
    return reject('DOCUMENTED_WINNER_PROVENANCE_REQUIRED');
  const difference = round(Math.abs(firstPreWarVirupas - secondPreWarVirupas), 2);
  const loserId = winnerId === firstPlanetId ? secondPlanetId : firstPlanetId;
  const raw = { [winnerId]: difference, [loserId]: -difference };
  return {
    status: 'DOCUMENTED_BUT_UNCERTIFIED_PROJECTION',
    differenceVirupas: difference, adjustments: raw,
    projectedTotals: {
      [firstPlanetId]: round(firstPreWarVirupas + raw[firstPlanetId], 2),
      [secondPlanetId]: round(secondPreWarVirupas + raw[secondPlanetId], 2)
    },
    winnerId, loserId, sourceReference: sourceReference.trim(), winnerMethod,
    appliedToShadbala: false, sourceVerified: false,
    source: 'BPHS-27:20 (difference transfer only)'
  };
}
