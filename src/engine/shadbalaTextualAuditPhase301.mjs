/**
 * BPHS chapter 27 source-bound helper functions. These functions evaluate the
 * mathematics of supplied inputs; they do NOT verify an ephemeris, a published
 * recension, a graha-war winner, or the epoch of an Ahargana.
 *
 * Textual anchors: 27.15-18 Ayana and luminary Cheshta; 27.20 graha war;
 * 27.24-25 mean + sphuta + seeghrocha Cheshta Kendra.
 */
export const BPHS_STRENGTH_SOURCE = 'BPHS-27:15-18,20,24-25';
const finite = value => typeof value === 'number' && Number.isFinite(value);
const round2 = value => Math.round((value + Number.EPSILON) * 100) / 100;
const normalize = value => ((value % 360) + 360) % 360;
const arc = (a, b) => {
  const d = Math.abs(normalize(a) - normalize(b));
  return d > 180 ? 360 - d : d;
};
const needsInput = (...labels) => ({
  status: 'INSUFFICIENT_SOURCE_INPUT',
  virupas: null,
  missingInputs: labels,
  source: BPHS_STRENGTH_SOURCE
});

/**
 * BPHS 27.24-25: mean and true planet positions must be supplied separately;
 * the seeghrocha cannot be replaced with the Sun-planet angular separation.
 * The midpoint is formed over the short unwrapped arc, so 359° and 1° -> 0°.
 */
export function evaluateCheshtaKendraFromText({meanLongitude, trueLongitude, seeghrochaLongitude} = {}) {
  const missing = [];
  if (!finite(meanLongitude)) missing.push('MEAN_LONGITUDE');
  if (!finite(trueLongitude)) missing.push('TRUE_LONGITUDE');
  if (!finite(seeghrochaLongitude)) missing.push('SEEGHROCHA_LONGITUDE');
  if (missing.length) return needsInput(...missing);
  const mean = normalize(meanLongitude), truePos = normalize(trueLongitude);
  let delta = ((truePos - mean + 540) % 360) - 180;
  if (Math.abs(delta) === 180) return needsInput('UNAMBIGUOUS_MEAN_TRUE_ARC');
  const midpoint = normalize(mean + delta / 2);
  const cheshtaKendraDegrees = arc(seeghrochaLongitude, midpoint);
  return {
    status: 'NUMERICALLY_EVALUATED_SOURCE_REVIEW',
    virupas: round2(cheshtaKendraDegrees / 3),
    cheshtaKendraDegrees: round2(cheshtaKendraDegrees),
    midpointDegrees: round2(midpoint),
    missingInputs: [],
    source: 'BPHS-27:24-25',
    // Modern mean longitude / seeghrocha must be independently anchored.
    sourceVerified: false
  };
}

/** BPHS 27.18: Sun Cheshta equals Sun Ayana; Moon Cheshta equals its Paksha. */
export function evaluateLuminaryCheshtaFromText(planetId, {ayanaBala, pakshaBala} = {}) {
  if (planetId !== 'sun' && planetId !== 'moon') throw new RangeError('Only Sun and Moon have the 27.18 shortcut.');
  const value = planetId === 'sun' ? ayanaBala : pakshaBala;
  if (!finite(value) || value < 0) return needsInput(planetId === 'sun' ? 'SUN_AYANA_BALA' : 'MOON_PAKSHA_BALA');
  return {
    status: 'NUMERICALLY_EVALUATED_SOURCE_REVIEW',
    virupas: round2(value),
    missingInputs: [],
    source: 'BPHS-27:18',
    sourceVerified: false
  };
}

/**
 * A Kranti-based calculation described by Santanam's English commentary,
 * NOT a claim that this substitutes for the khanda procedure of BPHS 27.15-17.
 * Uses supplied (not invented) obliquity and true ecliptic latitude.
 */
export function evaluateCommentarialAyanaFromEcliptic({planetId, tropicalLongitude, eclipticLatitude, obliquityDegrees} = {}) {
  const missing = [];
  if (!['sun','moon','mars','mercury','jupiter','venus','saturn'].includes(planetId)) missing.push('KNOWN_GRAHA');
  if (!finite(tropicalLongitude)) missing.push('TROPICAL_LONGITUDE');
  if (!finite(eclipticLatitude) || Math.abs(eclipticLatitude) > 90) missing.push('TRUE_ECLIPTIC_LATITUDE');
  if (!finite(obliquityDegrees) || obliquityDegrees < 20 || obliquityDegrees > 26) missing.push('OBLIQUITY_OF_DATE');
  if (missing.length) return needsInput(...missing);
  const rad = Math.PI / 180;
  const lambda = normalize(tropicalLongitude) * rad;
  const beta = eclipticLatitude * rad;
  const eps = obliquityDegrees * rad;
  const sinDeclination = Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda);
  const declination = Math.asin(Math.max(-1, Math.min(1, sinDeclination))) / rad;
  const signedKranti = ['sun','mars','jupiter','venus'].includes(planetId)
    ? declination
    : ['moon','saturn'].includes(planetId) ? -declination : Math.abs(declination);
  const rawVirupas = 30 * (1 + signedKranti / obliquityDegrees);
  return {
    status: rawVirupas >= 0 && rawVirupas <= 60 ? 'NUMERICALLY_EVALUATED_SOURCE_REVIEW' : 'OUTSIDE_EXPECTED_RANGE_REVIEW',
    virupas: round2(rawVirupas),
    declinationDegrees: round2(declination),
    obliquityDegrees: round2(obliquityDegrees),
    missingInputs: [],
    source: 'SANTANAM-COMMENTARY-ON-BPHS-27:15-17',
    sourceVerified: false
  };
}

/** Mean obliquity by the same Meeus polynomial used in kundliPanchangVivaranEngine.ts. */
export function meanObliquityOfDate(julianDay) {
  if (!finite(julianDay) || julianDay < 1700000 || julianDay > 3000000) return null;
  const t = (julianDay - 2451545) / 36525;
  return (84381.448 - 46.8150*t - 0.00059*t*t + 0.001813*t*t*t) / 3600;
}

/**
 * BPHS 27.20 states a victor gains and vanquished loses the strength
 * difference. Winner identification is NOT supplied by the verse itself.
 * Never derive it from longitude, retrogression, or a generic orb here.
 */
export function evaluateGrahaWarAdjustment({firstPlanetId, secondPlanetId, firstVirupas, secondVirupas, verifiedWinnerId} = {}) {
  const tara = ['mars','mercury','jupiter','venus','saturn'];
  if (!tara.includes(firstPlanetId) || !tara.includes(secondPlanetId) || firstPlanetId === secondPlanetId ||
      !finite(firstVirupas) || !finite(secondVirupas)) {
    return needsInput('TWO_DISTINCT_TARA_GRAHAS_AND_PRE_WAR_STRENGTHS');
  }
  if (verifiedWinnerId !== firstPlanetId && verifiedWinnerId !== secondPlanetId) {
    return needsInput('INDEPENDENTLY_VERIFIED_WAR_WINNER');
  }
  const difference = round2(Math.abs(firstVirupas - secondVirupas));
  const loserId = verifiedWinnerId === firstPlanetId ? secondPlanetId : firstPlanetId;
  return {
    status:'NUMERICALLY_EVALUATED_SOURCE_REVIEW',
    adjustments: { [verifiedWinnerId]: difference, [loserId]: -difference },
    differenceVirupas: difference,
    source: 'BPHS-27:20',
    sourceVerified: false
  };
}
