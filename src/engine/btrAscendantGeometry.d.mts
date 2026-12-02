export function calculateTropicalAscendantGeometry(
  ramcDegrees: number, latitudeDegrees: number, trueObliquityDegrees: number
): number;
export function calculateLahiriSiderealAscendantGeometry(
  ramcDegrees: number, latitudeDegrees: number, trueObliquityDegrees: number,
  meanLahiriAyanamshaDegrees: number, nutationLongitudeDegrees: number
): number;
export function siderealAscendantResidualArcseconds(observedDegrees: number, referenceDegrees: number): number;
