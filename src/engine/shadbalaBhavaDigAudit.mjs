/**
 * Source-anchored BPHS 27.26–28 Bhava Dig Bala calculation.
 * The Sanskrit names four reference cusps for the sign groups:
 *   Nara: 7th; Chatushpada: 4th; Cancer/Scorpio: Lagna;
 *   latter half Capricorn/Pisces: 10th.
 * The circular separation is folded to <=180° and divided by 3.
 * No arbitrary +30 baseline or equidistant-cusp assumption is used here.
 *
 * Reference: https://indike.org/pramana/in.astro.hora.yavana.brhatparasara.27
 */
export const BHAVA_DIG_METHOD = 'BPHS-27.26-28-FOUR-CUSP-DEGREE-DIV3-V1';
const modulo360 = angle => ((angle % 360) + 360) % 360;
const circularSeparation = (a, b) => {
  const delta = Math.abs(modulo360(a) - modulo360(b));
  return Math.min(delta, 360 - delta);
};

/** @returns {'seventh'|'fourth'|'lagna'|'tenth'} */
export function getBhavaDigReference(cuspLongitude) {
  if (!Number.isFinite(cuspLongitude)) throw new RangeError('Bhava Dig Bala needs a finite cusp longitude.');
  const normalized = modulo360(cuspLongitude);
  const signIndex = Math.floor(normalized / 30);
  const withinSign = normalized - signIndex * 30;
  if ([2, 5, 6, 10].includes(signIndex) || (signIndex === 8 && withinSign < 15)) {
    return 'seventh'; // Mithuna, Kanya, Tula, Kumbha, first half Dhanu
  }
  if ([0, 1, 4].includes(signIndex) || (signIndex === 8 && withinSign >= 15) ||
      (signIndex === 9 && withinSign < 15)) {
    return 'fourth'; // Mesha, Vrishabha, Simha, latter Dhanu, first Makara
  }
  if (signIndex === 3 || signIndex === 7) return 'lagna'; // Karka and Vrischika
  if (signIndex === 11 || (signIndex === 9 && withinSign >= 15)) return 'tenth';
  throw new RangeError('Bhava Dig Bala sign category is not covered.');
}

/**
 * @param {number} cuspLongitude Sidereal longitude of the bhava madhya.
 * @param {{lagna:number, fourth:number, seventh:number, tenth:number}} cusps
 * The four positions must come from the actual D1 house cusps, not a fixed
 * +/-90° proxy in uneven house systems.
 */
export function calculateClassicalBhavaDigBala(cuspLongitude, cusps) {
  const ref = getBhavaDigReference(cuspLongitude);
  if (!cusps || ['lagna', 'fourth', 'seventh', 'tenth'].some(key => !Number.isFinite(cusps[key]))) {
    throw new RangeError('Bhava Dig Bala needs four verified cardinal cusp longitudes.');
  }
  const referenceLongitude = modulo360(cusps[ref]);
  const separationDegrees = circularSeparation(cuspLongitude, referenceLongitude);
  return {
    virupas: Number((separationDegrees / 3).toFixed(2)),
    reference: ref,
    referenceLongitude,
    separationDegrees: Number(separationDegrees.toFixed(6)),
    method: BHAVA_DIG_METHOD
  };
}
