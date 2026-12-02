/**
 * Phase409 BTR: selected-ayanamsha sensitivity audit based on the SAME
 * observed tropical Ascendant, with mean ayanamsha shifts only.
 *
 * This is an exact angular frame transformation for a shared astronomical
 * instant; it is NOT a substitute for independently running the astronomy
 * engine for all modes or for a Swiss runtime validation.
 *
 * 'KP' is the application's legacy compatibility mode, distinct from BOTH
 * Swiss KP_Old and Swiss KP_New; the KP sub-lord evidence is KP_New-fixed.
 */
const MODES = Object.freeze(['Lahiri', 'Raman', 'KP', 'KP_Old', 'KP_New']);
const SELECTABLE_MODES = Object.freeze(['Lahiri', 'Raman', 'KP']);
const wrap = n => ((n % 360) + 360) % 360;
const signedDelta = (from, to) => ((wrap(to - from) + 540) % 360) - 180;

const sector = (longitude, division) => Math.floor(wrap(longitude) * division / 30);

/**
 * Compare the actual selected sidereal Ascendant with other frame choices.
 * `meanAyanamshaByMode` MUST be calculated at the SAME UTC instant.
 */
export function buildBtrAyanamshaSensitivity({
  selectedMode, selectedSiderealAscendantDegrees, meanAyanamshaByMode,
  birthYearUtc, instantUtc,
}) {
  if (!SELECTABLE_MODES.includes(selectedMode) ||
      !Number.isFinite(selectedSiderealAscendantDegrees) ||
      selectedSiderealAscendantDegrees < 0 || selectedSiderealAscendantDegrees >= 360 ||
      !meanAyanamshaByMode || typeof meanAyanamshaByMode !== 'object' ||
      !Number.isSafeInteger(birthYearUtc) ||
      typeof instantUtc !== 'string' || !Number.isFinite(Date.parse(instantUtc))) {
    throw new RangeError('BTR: अयनांश संवेदनशीलता-जाँच के चयन, लग्न या जन्मक्षण का प्रमाण अमान्य है।');
  }
  for (const mode of MODES) {
    if (!Number.isFinite(meanAyanamshaByMode[mode]) ||
        Math.abs(meanAyanamshaByMode[mode]) > 360) {
      throw new RangeError(`BTR: ${mode} अयनांश का परिमित मान उपलब्ध नहीं है।`);
    }
  }
  const selectedAya = meanAyanamshaByMode[selectedMode];
  const readings = MODES.map(mode => {
    const ascendantDegrees = wrap(selectedSiderealAscendantDegrees + selectedAya - meanAyanamshaByMode[mode]);
    const deltaArcseconds = signedDelta(selectedSiderealAscendantDegrees, ascendantDegrees) * 3600;
    return {
      mode,
      meanAyanamshaDegrees: meanAyanamshaByMode[mode],
      ascendantDegrees,
      shiftArcsecondsFromSelected: deltaArcseconds,
      d1Sector: sector(ascendantDegrees, 1),
      d9Sector: sector(ascendantDegrees, 9),
      d60Sector: sector(ascendantDegrees, 60),
    };
  });
  const chosen = readings.find(r => r.mode === selectedMode);
  const comparisons = readings.map(reading => ({
    ...reading,
    differsD1: reading.d1Sector !== chosen.d1Sector,
    differsD9: reading.d9Sector !== chosen.d9Sector,
    differsD60: reading.d60Sector !== chosen.d60Sector,
  }));
  return {
    selectedMode,
    instantUtc,
    birthYearUtc,
    withinSwissFitRange1600To2100: birthYearUtc >= 1600 && birthYearUtc <= 2100,
    selectedSiderealAscendantDegrees,
    selectedMeanAyanamshaDegrees: selectedAya,
    readings: comparisons,
    kpCompatibilityVsSwissOldArcseconds: (meanAyanamshaByMode.KP - meanAyanamshaByMode.KP_Old) * 3600,
    kpCompatibilityVsSwissNewArcseconds: (meanAyanamshaByMode.KP - meanAyanamshaByMode.KP_New) * 3600,
    comparisonScope: 'same-tropical-ascendant-alternate-mean-ayanamsha-projection-not-independent-app-runtime',
  };
}
