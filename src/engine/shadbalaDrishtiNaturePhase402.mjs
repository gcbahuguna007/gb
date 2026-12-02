/**
 * Phase402: source-review guard for special-aspect edition boundaries and
 * natal, conditional benefic/malefic nature in Drik/Bhava Drishti Bala.
 * The 1/4 aspect rule is unchanged. Mixed/unknown nature is scored as the
 * midpoint of a visible +/- range, NOT a source-verified result.
 *
 * Moon rule: waxing (0<Moon-Sun<180) benefic; waning (180<...<360)
 * malefic. Exact new/full boundaries are explicitly undecidable.
 * Mercury: same-RASHI association with an unambiguously malefic planet
 * makes it malefic, with benefics alone benefic; mixed associations stay
 * undecidable. This is one reviewable convention, not an edition lock.
 *
 * Nodal conjunction and special lunar aspects require separate review.
 */
import { calculateClassicalSphutaDrishti } from './shadbalaDrishtiAudit.mjs';

export const PHASE402_NATURE_METHOD = 'BPHS-NATURAL-GRAHA-CONDITIONAL-PAKSHA-RASHI-ASSOCIATION-REVIEW';
export const PHASE402_BOUNDARY_ORB_DEGREES = 0.01;
const CLASSICAL = Object.freeze(['sun','moon','mars','mercury','jupiter','venus','saturn']);
const FIXED_MALEFICS = new Set(['sun','mars','saturn']);
const FIXED_BENEFICS = new Set(['jupiter','venus']);
const normal = angle => ((angle % 360) + 360) % 360;
const round = value => Number(value.toFixed(6));

export function resolveShadbalaGrahaNaturePhase402(planets) {
  if (!Array.isArray(planets)) throw new RangeError('Phase402 nature needs natal planet positions.');
  const byId = new Map();
  for (const planet of planets) {
    if (planet?.isTransitOverlay === true) continue;
    const id = typeof planet?.id === 'string' ? planet.id.toLowerCase() : '';
    if (!CLASSICAL.includes(id)) continue;
    if (byId.has(id) || !Number.isFinite(planet.longitude) || planet.longitude < 0 || planet.longitude >= 360 ||
        !Number.isInteger(planet.signIndex) || planet.signIndex < 0 || planet.signIndex > 11 ||
        Math.floor(planet.longitude / 30) !== planet.signIndex) {
      throw new RangeError(`Phase402 invalid or duplicate natal ${id} longitude/sign.`);
    }
    byId.set(id, planet);
  }
  if (byId.size !== 7) throw new RangeError('Phase402 nature needs exactly seven verified natal grahas.');
  const values = {};
  for (const id of CLASSICAL) {
    if (FIXED_MALEFICS.has(id)) values[id] = {nature:'MALEFIC', basis:'FIXED_MALEFIC'};
    if (FIXED_BENEFICS.has(id)) values[id] = {nature:'BENEFIC', basis:'FIXED_BENEFIC'};
  }
  const lunarElongation = normal(byId.get('moon').longitude - byId.get('sun').longitude);
  const phaseBoundary = lunarElongation < 1e-9 || Math.abs(lunarElongation-180) < 1e-9 || 360-lunarElongation < 1e-9;
  values.moon = {nature:phaseBoundary ? 'UNKNOWN' : lunarElongation < 180 ? 'BENEFIC' : 'MALEFIC',
    basis:phaseBoundary ? 'LUNAR_PAKSHA_BOUNDARY_REVIEW' : lunarElongation < 180 ? 'WAXING_PAKSHA' : 'WANING_PAKSHA',
    lunarElongationDegrees:round(lunarElongation)};
  const mercurySign = byId.get('mercury').signIndex;
  const conjunctIds = CLASSICAL.filter(id => id !== 'mercury' && byId.get(id).signIndex === mercurySign);
  const maleficIds = conjunctIds.filter(id => values[id].nature === 'MALEFIC');
  const beneficIds = conjunctIds.filter(id => values[id].nature === 'BENEFIC');
  const unresolvedIds = conjunctIds.filter(id => values[id].nature === 'UNKNOWN' || values[id].nature === 'MIXED');
  const mercuryNature = unresolvedIds.length ? 'UNKNOWN' : maleficIds.length && beneficIds.length ? 'MIXED' :
    maleficIds.length ? 'MALEFIC' : 'BENEFIC';
  values.mercury = {nature:mercuryNature,
    basis:unresolvedIds.length ? 'CONJUNCTION_UNKNOWN' : maleficIds.length && beneficIds.length ? 'MIXED_CONJUNCTION_REVIEW' :
      maleficIds.length ? 'MALEFIC_CONJUNCTION' : conjunctIds.length ? 'BENEFIC_CONJUNCTION' : 'NO_SEVEN_GRAHA_CONJUNCTION',
    conjunctIds, maleficIds, beneficIds, unresolvedIds};
  return {method:PHASE402_NATURE_METHOD, values,
    lunarElongationDegrees:round(lunarElongation),
    nodalConjunctionsIncluded:false, // callers use seven grahas; not an invented all-nine judgment
    sourceVerified:false};
}

/** Keep a visible uncertainty interval instead of silently treating mixed as benefic. */
export function evaluateSignedAspectPhase402(nature, aspectVirupas) {
  if (!['BENEFIC','MALEFIC','MIXED','UNKNOWN'].includes(nature) ||
      typeof aspectVirupas !== 'number' || !Number.isFinite(aspectVirupas) || aspectVirupas < 0 || aspectVirupas > 60) {
    throw new RangeError('Phase402 signed aspect requires a valid nature and 0..60 virupas.');
  }
  const quarter = aspectVirupas/4;
  if (nature === 'BENEFIC') return {estimate:quarter,minimum:quarter,maximum:quarter,uncertain:false};
  if (nature === 'MALEFIC') return {estimate:-quarter,minimum:-quarter,maximum:-quarter,uncertain:false};
  return {estimate:0,minimum:-quarter,maximum:quarter,uncertain:quarter>0};
}

/** Existing piecewise source curve is preserved pending a locked textual edition. */
export function inspectSphutaBoundaryPhase402(planetId, differenceDegrees, orbDegrees=PHASE402_BOUNDARY_ORB_DEGREES) {
  if (!Number.isFinite(differenceDegrees) || !Number.isFinite(orbDegrees) || orbDegrees < 0 || orbDegrees > 0.5) {
    throw new RangeError('Phase402 boundary needs finite angles and a valid review orb.');
  }
  // This helper screens only the two *observed* edition jumps.
  // The base aspect calculator validates planetId itself.
  const value = calculateClassicalSphutaDrishti(planetId, differenceDegrees);
  const id = planetId.toLowerCase();
  const point = id === 'mars' ? 210 : id === 'jupiter' ? 270 : null;
  const d = normal(differenceDegrees);
  if (point === null || Math.abs(d-point) > orbDegrees) return {reviewRequired:false,valueVirupas:value};
  const left = calculateClassicalSphutaDrishti(id,point-0.000001);
  const right = calculateClassicalSphutaDrishti(id,point+0.000001);
  return {reviewRequired:true, status:'SPECIAL_ASPECT_EDITION_BOUNDARY_REVIEW', planetId:id,
    boundaryDegrees:point, actualDifferenceDegrees:round(d), valueVirupas:value,
    leftLimitVirupas:left,rightLimitVirupas:right,
    approxJumpVirupas:round(Math.abs(right-left)),
    note:'The special-drishṭi piecewise edition has a discontinuity; do not auto-smooth or certify.'};
}
