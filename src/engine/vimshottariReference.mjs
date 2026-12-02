/**
 * Standalone Vimshottari duration REFERENCE — no birth chart or calendar dates.
 * Conventional reference basis: 1 year = 360 days, 1 month = 30 days,
 * 1 day = 60 ghatis, 1 ghati = 60 palas (24 minutes / 24 seconds).
 * All reference periods are exact integer palas at Maha/Antar/Pratyantar levels.
 * Never import the natal dasha engine here.
 */
export const planets = [
  ['सूर्य', 6], ['चन्द्र', 10], ['मंगल', 7], ['राहु', 18],
  ['बृहस्पति', 16], ['शनि', 19], ['बुध', 17], ['केतु', 7], ['शुक्र', 20],
].map(([name, years]) => ({ name, years }));

export const referenceUnits = Object.freeze({
  daysPerYear: 360,
  daysPerMonth: 30,
  ghatisPerDay: 60,
  palasPerGhati: 60,
  minutesPerGhati: 24,
  secondsPerPala: 24,
});

const PALAS_PER_DAY = referenceUnits.ghatisPerDay * referenceUnits.palasPerGhati;
const PALAS_PER_MONTH = referenceUnits.daysPerMonth * PALAS_PER_DAY;
const PALAS_PER_YEAR = referenceUnits.daysPerYear * PALAS_PER_DAY;
const TOTAL_CYCLE_YEARS = 120;

export function cycle(start) {
  if (!Number.isInteger(start) || start < 0 || start >= planets.length) {
    throw new RangeError('दशा क्रम के लिए 0 से 8 तक ग्रह अंक आवश्यक है');
  }
  return Array.from({ length: planets.length }, (_, i) => (start + i) % planets.length);
}

export function durationPalas(indices) {
  if (!Array.isArray(indices) || indices.length < 1 || indices.length > 3 ||
      indices.some(i => !Number.isInteger(i) || i < 0 || i >= planets.length)) {
    throw new RangeError('संदर्भ दशा में महादशा, अन्तर्दशा, प्रत्यन्तर्दशा के 1–3 वैध ग्रह चाहिए');
  }
  const numerator = indices.reduce((value, i) => value * planets[i].years, PALAS_PER_YEAR);
  const result = numerator / TOTAL_CYCLE_YEARS ** (indices.length - 1);
  if (!Number.isSafeInteger(result)) throw new Error('अवधि पूर्णांक पल में नहीं निकली');
  return result;
}

/** Compatibility with the previous reference API; tests can still inspect days. */
export const days = indices => durationPalas(indices) / PALAS_PER_DAY;

export function durationParts(indices) {
  let remaining = durationPalas(indices);
  const years = Math.floor(remaining / PALAS_PER_YEAR);
  remaining %= PALAS_PER_YEAR;
  const months = Math.floor(remaining / PALAS_PER_MONTH);
  remaining %= PALAS_PER_MONTH;
  const days = Math.floor(remaining / PALAS_PER_DAY);
  remaining %= PALAS_PER_DAY;
  const ghatis = Math.floor(remaining / referenceUnits.palasPerGhati);
  const palas = remaining % referenceUnits.palasPerGhati;
  return { years, months, days, ghatis, palas };
}

export function duration(indices) {
  const units = durationParts(indices);
  return [
    [units.years, 'वर्ष'], [units.months, 'मास'], [units.days, 'दिन'],
    [units.ghatis, 'घटिका'], [units.palas, 'पल'],
  ].filter(([n]) => n !== 0).map(([n, label]) => `${n} ${label}`).join(' ');
}

/** Automated release gate: exact conservation across 9, 81 and 729 combinations. */
export function verifyReferenceConservation() {
  const errors = [];
  if (planets.reduce((sum, p) => sum + p.years, 0) !== TOTAL_CYCLE_YEARS) {
    errors.push('नौ महादशाओं का कुल 120 वर्ष नहीं है');
  }
  for (const maha of cycle(0)) {
    const antarOrder = cycle(maha);
    const antarTotal = antarOrder.reduce((sum, antar) => sum + durationPalas([maha, antar]), 0);
    if (antarTotal !== durationPalas([maha])) errors.push(`महादशा ${planets[maha].name}: अन्तर्दशा योग असमान`);
    for (const antar of antarOrder) {
      const pratyantarOrder = cycle(antar);
      const total = pratyantarOrder.reduce((sum, pratyantar) => sum + durationPalas([maha, antar, pratyantar]), 0);
      if (total !== durationPalas([maha, antar])) {
        errors.push(`${planets[maha].name}–${planets[antar].name}: प्रत्यन्तर्दशा योग असमान`);
      }
    }
  }
  return errors;
}
