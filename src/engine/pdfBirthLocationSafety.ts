/** Phase465: natal PDF must use confirmed coordinates, never a default city. */
import type { CityLocation } from './citiesData.ts';

export function isConfirmedPdfBirthCity(city: CityLocation | null | undefined): city is CityLocation {
  if (!city || typeof city.name !== 'string' || !city.name.trim() ||
      !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
      !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180 ||
      !Number.isFinite(city.timezone) || city.timezone < -12 || city.timezone > 14 ||
      typeof city.timezoneId !== 'string' || !city.timezoneId.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: city.timezoneId });
    return true;
  } catch { return false; }
}

/** A city name alone does not identify a unique birthplace. Do not resolve by first match. */
export function confirmedPdfBirthCity(
  selected: CityLocation | null | undefined,
  reportCity?: CityLocation | null
): CityLocation | null {
  const candidate = reportCity === undefined ? selected : reportCity;
  return isConfirmedPdfBirthCity(candidate) ? candidate : null;
}
