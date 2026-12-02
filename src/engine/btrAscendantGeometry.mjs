/**
 * Phase408: the SAME tropical ascendant geometry as astronomy.ts, separated
 * from astronomy-engine so it can be compared against independent Swiss
 * GAST/true-obliquity inputs without claiming a successful app runtime.
 *
 * A Swiss sidereal-house ASC uses apparent tropical ASC - (mean ayanamsha +
 * nutation in longitude). This tests that geometric transformation only.
 */
const RAD = Math.PI / 180;
const wrap = value => ((value % 360) + 360) % 360;

export function calculateTropicalAscendantGeometry(ramcDegrees, latitudeDegrees, trueObliquityDegrees) {
  if (![ramcDegrees, latitudeDegrees, trueObliquityDegrees].every(Number.isFinite) ||
      Math.abs(latitudeDegrees) > 90 || Math.abs(trueObliquityDegrees) > 90) {
    throw new RangeError('BTR: लग्न के लिए RAMC, अक्षांश और वास्तविक क्रांतिवृत्त झुकाव मान्य होने चाहिए।');
  }
  // Preserve the existing application's pole clamp; it is NOT a verified
  // geometric polar Ascendant, so BTR itself rejects polar rectification.
  const phi = Math.max(-89.89, Math.min(89.89, latitudeDegrees)) * RAD;
  const ramc = ramcDegrees * RAD;
  const eps = trueObliquityDegrees * RAD;
  const y = Math.cos(ramc);
  const x = -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  return wrap(Math.atan2(y, x) / RAD);
}

export function calculateLahiriSiderealAscendantGeometry(
  ramcDegrees, latitudeDegrees, trueObliquityDegrees,
  meanLahiriAyanamshaDegrees, nutationLongitudeDegrees
) {
  if (![meanLahiriAyanamshaDegrees, nutationLongitudeDegrees].every(Number.isFinite)) {
    throw new RangeError('BTR: निरयन लग्न के लिए अयनांश और नुटेशन उपलब्ध होना आवश्यक है।');
  }
  return wrap(calculateTropicalAscendantGeometry(ramcDegrees, latitudeDegrees, trueObliquityDegrees) -
    meanLahiriAyanamshaDegrees - nutationLongitudeDegrees);
}

/** Signed shortest-arc error, including the 359.999° → 0.001° wrap. */
export function siderealAscendantResidualArcseconds(observedDegrees, referenceDegrees) {
  if (![observedDegrees, referenceDegrees].every(Number.isFinite) ||
      observedDegrees < 0 || observedDegrees >= 360 || referenceDegrees < 0 || referenceDegrees >= 360) {
    throw new RangeError('BTR: स्वतंत्र लग्न तुलना के लिए 0–360° के भीतर दोनों अंक आवश्यक हैं।');
  }
  return (((observedDegrees - referenceDegrees + 540) % 360) - 180) * 3600;
}
