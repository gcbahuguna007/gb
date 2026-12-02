/**
 * Phase391 — independently testable mathematical part of Upagraha positions.
 * Fractions here describe a specific classical school, not physical bodies.
 */
export const UPAGRAHA_WEEKDAY_LORDS = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'
] as const;
export type UpagrahaWeekdayLord = typeof UPAGRAHA_WEEKDAY_LORDS[number];
export type MandiCalculationMethod = 'phaladeepika' | 'start' | 'middle' | 'end';

function finiteAngle(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('Non-finite sidereal longitude');
  return ((value % 360) + 360) % 360;
}

/** Phaladeepika XXV.5: Sun + 133°20′; complements; Upaketu = Sun − 30°. */
export function solarUpagrahaLongitudes(siderealSun: number) {
  const sun = finiteAngle(siderealSun);
  const dhuma = finiteAngle(sun + 133 + 1 / 3);
  const vyatipata = finiteAngle(360 - dhuma);
  const parivesha = finiteAngle(vyatipata + 180);
  const indrachapa = finiteAngle(360 - parivesha);
  const upaketu = finiteAngle(indrachapa + 16 + 2 / 3);
  return { dhuma, vyatipata, parivesha, indrachapa, upaketu };
}

/** BPHS III.66–70: weekday ruler first in daytime, 5th ruler at nighttime. */
export function getUpagrahaSegmentIndex(weekday: number, isDay: boolean, lord: UpagrahaWeekdayLord): number {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError('Invalid Hindu weekday');
  const first = (weekday + (isDay ? 0 : 4)) % 7;
  const target = UPAGRAHA_WEEKDAY_LORDS.indexOf(lord);
  if (target < 0) throw new RangeError('Invalid Upagraha lord');
  return (target - first + 7) % 7;
}

const MANDI_DAY_GHATI = [26, 22, 18, 14, 10, 6, 2] as const;
const MANDI_NIGHT_GHATI = [10, 6, 2, 26, 22, 18, 14] as const;

/** Phaladeepika XXV.2: ghatis from sunrise / sunset, scaled by actual day/night length. */
export function phaladeepikaMandiFraction(weekday: number, isDay: boolean): number {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError('Invalid Hindu weekday');
  return (isDay ? MANDI_DAY_GHATI[weekday] : MANDI_NIGHT_GHATI[weekday]) / 30;
}

/** Instants for the house rising at the appropriate time. No civil 06:00 approximation. */
export function upagrahaPointTimeMs(
  startMs: number, endMs: number, weekday: number, isDay: boolean,
  lord: UpagrahaWeekdayLord, method: 'start' | 'middle' | 'end' | 'phaladeepika' = 'start'
): number {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs)
    throw new RangeError('Invalid astronomical day/night interval');
  if (!['start', 'middle', 'end', 'phaladeepika'].includes(method))
    throw new RangeError('Unknown upagraha calculation method');
  if (method === 'phaladeepika' && lord !== 'saturn')
    throw new RangeError('Phaladeepika Mandi method applies to Saturn slot only');
  const fraction = method === 'phaladeepika'
    ? phaladeepikaMandiFraction(weekday, isDay)
    : (getUpagrahaSegmentIndex(weekday, isDay, lord) +
      (method === 'start' ? 0 : method === 'middle' ? 0.5 : 1)) / 8;
  return startMs + (endMs - startMs) * fraction;
}
