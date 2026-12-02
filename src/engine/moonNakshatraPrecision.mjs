/**
 * Phase374: narrow, explicitly non-certifying warning near a lunar-nakshatra cusp.
 * A small shift in the Moon's sidereal longitude can change the selected
 * birth nakshatra and consequently Vimshottari / Yogini starting lords.
 * This guard does NOT claim a numeric error bound for Astronomy Engine.
 */
export const MOON_NAKSHATRA_REVIEW_THRESHOLD_ARCMIN = 1;
export const NAKSHATRA_SPAN_DEGREES = 360 / 27;

export function assessMoonNakshatraBoundary(
  siderealLongitudeDeg,
  siderealSpeedDegPerDay,
  thresholdArcMinutes = MOON_NAKSHATRA_REVIEW_THRESHOLD_ARCMIN
) {
  if (!Number.isFinite(siderealLongitudeDeg)) {
    throw new RangeError('Moon longitude must be a finite number of degrees.');
  }
  if (!Number.isFinite(thresholdArcMinutes) || thresholdArcMinutes < 0 || thresholdArcMinutes > 400) {
    throw new RangeError('Moon cusp review threshold must be between 0 and 400 arcminutes.');
  }
  const normalizedLongitude = ((siderealLongitudeDeg % 360) + 360) % 360;
  const closestBoundaryNumber = Math.round(normalizedLongitude / NAKSHATRA_SPAN_DEGREES);
  const boundaryLongitudeDeg = (closestBoundaryNumber % 27) * NAKSHATRA_SPAN_DEGREES;
  const distanceDeg = Math.abs(((normalizedLongitude - boundaryLongitudeDeg + 540) % 360) - 180);
  const withinThreshold = distanceDeg <= thresholdArcMinutes / 60 + 1e-12;
  const approximateMinutesToBoundary = Number.isFinite(siderealSpeedDegPerDay) && Math.abs(siderealSpeedDegPerDay) > 1e-8
    ? distanceDeg * 1440 / Math.abs(siderealSpeedDegPerDay)
    : null;
  return {
    normalizedLongitude,
    boundaryLongitudeDeg,
    distanceArcSeconds: distanceDeg * 3600,
    withinThreshold,
    approximateMinutesToBoundary,
    reviewThresholdArcMinutes: thresholdArcMinutes
  };
}


/**
 * Phase379: One sidereal Moon transform for BOTH the natal planetary chart
 * and the standalone panchang Moon accessor. The astronomical input must be
 * an apparent geocentric tropical longitude referred to the true equinox
 * of date (Astronomy.Ecliptic(GeoVector(..., true)).elon).
 *
 * The ayanamsha is the selected MEAN convention; add dpsi to obtain the
 * apparent offset. This is a coordinate-transform check, NOT an independent
 * astronomical ephemeris or an error estimate.
 */
export function siderealMoonFromApparentTropical(
  tropicalLongitudeDeg, meanAyanamshaDeg, nutationLongitudeDeg
) {
  if (![tropicalLongitudeDeg, meanAyanamshaDeg, nutationLongitudeDeg].every(Number.isFinite)) {
    throw new RangeError('Moon apparent longitude, mean ayanamsha and nutation must be finite degrees.');
  }
  const longitude = tropicalLongitudeDeg - meanAyanamshaDeg - nutationLongitudeDeg;
  let normalized = longitude % 360;
  if (normalized < 0) normalized += 360;
  if (normalized >= 360 || Object.is(normalized, -0)) normalized = 0;
  return normalized;
}

/** One arcminute is a manual-review trigger, NOT the claimed Moon accuracy. */
export function assessMoonPadaBoundary(
  siderealLongitudeDeg,
  siderealSpeedDegPerDay,
  thresholdArcMinutes = MOON_NAKSHATRA_REVIEW_THRESHOLD_ARCMIN
) {
  if (!Number.isFinite(siderealLongitudeDeg)) {
    throw new RangeError('Moon longitude must be finite.');
  }
  if (!Number.isFinite(thresholdArcMinutes) || thresholdArcMinutes < 0 || thresholdArcMinutes > 400) {
    throw new RangeError('Moon pada review threshold must be between 0 and 400 arcminutes.');
  }
  const longitude = ((siderealLongitudeDeg % 360) + 360) % 360;
  const span = 360 / 108;
  const nearest = Math.round(longitude / span);
  const boundaryLongitudeDeg = (nearest % 108) * span;
  const distanceDeg = Math.abs(((longitude - boundaryLongitudeDeg + 540) % 360) - 180);
  return {
    boundaryLongitudeDeg,
    distanceArcSeconds: distanceDeg * 3600,
    withinThreshold: distanceDeg <= thresholdArcMinutes / 60 + 1e-12,
    approximateMinutesToBoundary: Number.isFinite(siderealSpeedDegPerDay)
      && Math.abs(siderealSpeedDegPerDay) > 1e-8
      ? distanceDeg * 1440 / Math.abs(siderealSpeedDegPerDay)
      : null,
    reviewThresholdArcMinutes: thresholdArcMinutes
  };
}
