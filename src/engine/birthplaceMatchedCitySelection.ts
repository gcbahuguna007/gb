import type { CityLocation } from './citiesData.ts';

/** Resolve the parser's chosen city in a ranked candidate list by identity, never by list order. */
export function findMatchedCityIndex(candidates: readonly CityLocation[], matchedCity?: CityLocation): number {
  if (!matchedCity) return -1;
  const locationId = matchedCity.locationId?.trim();
  if (locationId) {
    // A present stable locationId is authoritative; no fallback to another city with a similar name.
    return candidates.findIndex(c => c.locationId === locationId);
  }
  return candidates.findIndex(c => !c.locationId &&
    c.name.trim().toLocaleLowerCase() === matchedCity.name.trim().toLocaleLowerCase() &&
    c.state === matchedCity.state && c.country === matchedCity.country &&
    c.latitude === matchedCity.latitude && c.longitude === matchedCity.longitude &&
    c.timezoneId === matchedCity.timezoneId);
}
