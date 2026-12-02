/**
 * Phase399: source-review-only Ayana Bala computed from true, apparent
 * geocentric ecliptic coordinates in the SAME true-equator/equinox frame.
 * The classical BPHS khanda / recension has NOT been independently certified.
 */
import { evaluateCommentarialAyanaFromEcliptic } from './shadbalaTextualAuditPhase301.mjs';

const finite = x => typeof x === 'number' && Number.isFinite(x);
const wrap360 = v => ((v % 360) + 360) % 360;

/**
 * `siderealLongitude` must be the app's apparent-geocentric longitude with
 * (mean selected ayanamsha + nutation longitude) already removed.
 * `eclipticLatitude` must be the ACTUAL geocentric apparent latitude.
 * `trueObliquityDegrees` and `nutationLongitudeDegrees` must refer to the
 * exact birth instant, not a fixed epoch or a noon approximation.
 * Do NOT replace a missing latitude by 0°.
 */
export function evaluateSourceBoundAyanaPhase399({
  planetId, siderealLongitude, eclipticLatitude, meanAyanamsha,
  nutationLongitudeDegrees, trueObliquityDegrees
} = {}) {
  if (!finite(siderealLongitude)) throw new RangeError('AYANA_SIDEREAL_LONGITUDE_MISSING');
  if (!finite(eclipticLatitude) || Math.abs(eclipticLatitude) > 90)
    throw new RangeError('AYANA_ECLIPTIC_LATITUDE_MISSING: true measured ecliptic latitude is required; 0-degree fallback prohibited.');
  if (!finite(meanAyanamsha) || Math.abs(meanAyanamsha) > 180)
    throw new RangeError('AYANA_SELECTED_AYANAMSHA_INVALID');
  if (!finite(nutationLongitudeDegrees) || Math.abs(nutationLongitudeDegrees) > 0.1)
    throw new RangeError('AYANA_NUTATION_UNAVAILABLE');
  if (!finite(trueObliquityDegrees) || trueObliquityDegrees < 20 || trueObliquityDegrees > 26)
    throw new RangeError('AYANA_TRUE_OBLIQUITY_UNAVAILABLE');

  const apparentTropicalLongitude = wrap360(
    siderealLongitude + meanAyanamsha + nutationLongitudeDegrees
  );
  const evaluated = evaluateCommentarialAyanaFromEcliptic({
    planetId, tropicalLongitude: apparentTropicalLongitude,
    eclipticLatitude, obliquityDegrees: trueObliquityDegrees
  });
  if (!finite(evaluated.virupas))
    throw new RangeError(`AYANA_SOURCE_INPUT_INVALID: ${evaluated.missingInputs?.join(',') || planetId}`);

  // Extreme lunar declinations can exceed the ecliptic obliquity.
  // Retain a bounded *study* column for compatible legacy reports, but
  // expose the unbounded calculation and a mandatory review flag.
  const unboundedVirupas = evaluated.virupas;
  const wasBounded = unboundedVirupas < 0 || unboundedVirupas > 60;
  const studyVirupas = Math.min(60, Math.max(0, unboundedVirupas));
  return {
    planetId, apparentTropicalLongitude, eclipticLatitude,
    declinationDegrees: evaluated.declinationDegrees,
    trueObliquityDegrees, nutationLongitudeDegrees,
    unboundedVirupas, virupas: studyVirupas,
    wasBounded,
    status: wasBounded ? 'OUTSIDE_EXPECTED_RANGE_REVIEW' : 'COMMENTARIAL_NUMERIC_REVIEW',
    sourceVerified: false,
    source: evaluated.source
  };
}
