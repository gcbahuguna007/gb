/**
 * Phase396: pure, executable sidereal outer-planet coordinate/motion kernel.
 * Tropical/geocentric apparent observations are supplied by Astronomy Engine;
 * independent Swiss Ephemeris tests verify this projection/motion arithmetic.
 * This does not itself supply or certify an ephemeris.
 */
export type OuterPlanetMotionStatus = 'DIRECT' | 'RETROGRADE' | 'STATIONARY_UNCERTAIN';
export interface OuterPlanetObservation {
  tropicalLongitudeDeg: number;
  tropicalLatitudeDeg: number;
  apparentAyanamshaDeg: number;
}
export interface OuterPlanetMotionSample {
  minusShort: OuterPlanetObservation;
  plusShort: OuterPlanetObservation;
  minusWide: OuterPlanetObservation;
  plusWide: OuterPlanetObservation;
  shortHalfIntervalDays: number;
  wideHalfIntervalDays: number;
}
export interface OuterPlanetMeasurement {
  longitude: number;
  latitude: number;
  speed: number;
  speedCrossCheckDifferenceDegPerDay: number;
  motionStatus: OuterPlanetMotionStatus;
}

export const OUTER_PLANET_STATIONARY_SPEED_THRESHOLD_DEG_PER_DAY = 0.0001;
function finite(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('Outer planet observation must be finite');
  return value;
}
export function normalizeOuterLongitude(degrees: number): number {
  return ((finite(degrees) % 360) + 360) % 360;
}
function siderealLongitude(obs: OuterPlanetObservation): number {
  if (Math.abs(finite(obs.tropicalLatitudeDeg)) > 90) throw new RangeError('Impossible ecliptic latitude');
  return normalizeOuterLongitude(finite(obs.tropicalLongitudeDeg) - finite(obs.apparentAyanamshaDeg));
}
function circularDeltaDeg(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}
function centralSpeed(minus: OuterPlanetObservation, plus: OuterPlanetObservation, halfDays: number): number {
  if (!Number.isFinite(halfDays) || !(halfDays > 0 && halfDays < 1)) throw new RangeError('Invalid speed sampling interval');
  return circularDeltaDeg(siderealLongitude(plus), siderealLongitude(minus)) / (2 * halfDays);
}
export function calculateOuterPlanetMeasurement(center: OuterPlanetObservation, sample: OuterPlanetMotionSample): OuterPlanetMeasurement {
  const longitude = siderealLongitude(center);
  const shortSpeed = centralSpeed(sample.minusShort, sample.plusShort, sample.shortHalfIntervalDays);
  const wideSpeed = centralSpeed(sample.minusWide, sample.plusWide, sample.wideHalfIntervalDays);
  const speedCrossCheckDifferenceDegPerDay = Math.abs(shortSpeed - wideSpeed);
  // At station, the finite-difference sign can flip under ephemeris numerical
  // noise. Do not label such a boundary as certainly direct or retrograde.
  const nearStation = Math.abs(shortSpeed) <= OUTER_PLANET_STATIONARY_SPEED_THRESHOLD_DEG_PER_DAY
    || Math.abs(wideSpeed) <= OUTER_PLANET_STATIONARY_SPEED_THRESHOLD_DEG_PER_DAY
    || (shortSpeed < 0) !== (wideSpeed < 0);
  return {
    longitude,
    latitude: center.tropicalLatitudeDeg,
    speed: shortSpeed,
    speedCrossCheckDifferenceDegPerDay,
    motionStatus: nearStation ? 'STATIONARY_UNCERTAIN' : shortSpeed < 0 ? 'RETROGRADE' : 'DIRECT'
  };
}
