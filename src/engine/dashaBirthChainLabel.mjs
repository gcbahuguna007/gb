/**
 * Only UI abbreviations for the birth-time Mahadasha / Antardasha /
 * Pratyantardasha chain. Never changes the Dasha engine's calculations.
 * Every level must actually cover the supplied birth instant; do not guess
 * a lord from the current date or an unrelated first row.
 */
const LORD_SHORT_HI = Object.freeze({
  Ketu: 'के', Venus: 'शु', Sun: 'सू', Moon: 'चं', Mars: 'मं',
  Rahu: 'रा', Jupiter: 'गु', Saturn: 'श', Mercury: 'बु'
});

export function getBirthDashaPlanetChain(periods, birthDate) {
  const instant = birthDate instanceof Date ? birthDate.getTime() : Number.NaN;
  if (!Number.isFinite(instant) || !Array.isArray(periods)) return '—';
  const names = [];
  let candidates = periods;
  for (let level = 0; level < 3; level += 1) {
    const activeAtBirth = candidates.find(period =>
      period?.startDate instanceof Date && period?.endDate instanceof Date &&
      period.startDate.getTime() <= instant && instant < period.endDate.getTime()
    );
    if (!activeAtBirth) break;
    const lord = activeAtBirth.planetLord || activeAtBirth.lord;
    const shortName = LORD_SHORT_HI[lord];
    if (!shortName) break;
    names.push(shortName);
    candidates = activeAtBirth.subPeriods || [];
  }
  return names.length ? names.join('/') : '—';
}
