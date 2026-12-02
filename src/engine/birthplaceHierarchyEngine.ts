/** Offline administrative navigation and safe GeoNames → Kundli selection. */
import type { CityLocation } from './citiesData.ts';
import { GEONAMES_INDIA_STATE_NAMES } from './indiaCityImport.ts';
import type { IndiaBirthplaceMatch } from './indiaBundledBirthplaces.ts';
import {
  INTERNATIONAL_ADMIN1_NAMES,
  INTERNATIONAL_COUNTRY_LABELS, INTERNATIONAL_COUNTRY_CODES,
  type InternationalBirthplaceMatch,
  type InternationalCountryCode
} from './internationalBundledBirthplaces.ts';
import { resolveTimezoneOffset } from './timezoneEngine.ts';

export type BirthplaceCountryCode = 'ALL' | 'IN' | InternationalCountryCode;
export type BirthplaceRegionTuple = [code: string, name: string, districts: string[]];
export interface BirthplaceHierarchyManifest {
  version: number;
  source: string;
  license: string;
  countries: Partial<Record<Exclude<BirthplaceCountryCode, 'ALL'>, BirthplaceRegionTuple[]>>;
}

let manifestPromise: Promise<BirthplaceHierarchyManifest | null> | undefined;
export function getBirthplaceHierarchyManifest(): Promise<BirthplaceHierarchyManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch('/birthplace-hierarchy/v1.json')
      .then(response => response.ok ? response.json() as Promise<BirthplaceHierarchyManifest> : null)
      .catch(() => null);
  }
  return manifestPromise;
}

export const BIRTHPLACE_COUNTRIES: ReadonlyArray<{ code: BirthplaceCountryCode; label: string }> = [
  { code: 'ALL', label: 'सभी देश' },
  { code: 'IN', label: 'भारत (India)' },
  ...INTERNATIONAL_COUNTRY_CODES.map(code => ({
    code, label: `${INTERNATIONAL_COUNTRY_LABELS[code].hi} (${INTERNATIONAL_COUNTRY_LABELS[code].en})`
  }))
];

export function getBirthplaceRegions(
  hierarchy: BirthplaceHierarchyManifest | null,
  country: BirthplaceCountryCode
): Array<{ code: string; name: string; label: string; districts: string[] }> {
  if (country === 'ALL') return [];
  return (hierarchy?.countries[country] || []).map(([code, nativeName, districts]) => {
    const name = country === 'IN'
      ? GEONAMES_INDIA_STATE_NAMES[code] || nativeName
      : nativeName || INTERNATIONAL_ADMIN1_NAMES[country]?.[code] || '';
    return { code, name, label: name ? `${name}` : `प्रान्त कोड ${code} (GeoNames)`, districts };
  }).sort((a, b) => a.label.localeCompare(b.label));
}

export function isValidBirthplaceLocation(city: Pick<CityLocation, 'latitude' | 'longitude' | 'timezone' | 'timezoneId' | 'isCustom'>): boolean {
  const isNumericField = (value: unknown): boolean =>
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()));
  if (![city.latitude, city.longitude, city.timezone].every(isNumericField)) return false;
  const lat = Number(city.latitude);
  const lon = Number(city.longitude);
  const tz = Number(city.timezone);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 ||
      (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001) || !Number.isFinite(tz) || tz < -14 || tz > 14) return false;
  // For manually supplied coordinates an explicitly entered fixed UTC offset is permitted.
  if (city.isCustom && !city.timezoneId) return true;
  if (!city.timezoneId?.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: city.timezoneId });
    return true;
  } catch {
    return false;
  }
}

export function normalizeBirthplaceForSelection(city: CityLocation): CityLocation {
  if (!isValidBirthplaceLocation(city)) {
    throw new Error('इस स्थान के निर्देशांक या IANA समय-क्षेत्र अमान्य/अधूरे हैं। कृपया सही स्थान चुनें या प्रमाणित विवरण भरें।');
  }
  return { ...city, latitude: Number(city.latitude), longitude: Number(city.longitude), timezone: Number(city.timezone) };
}

export function convertIndiaBirthplace(city: IndiaBirthplaceMatch): CityLocation {
  return {
    locationId: `GEONAMES-IN-${city.id}`,
    name: city.asciiName || city.name,
    hindiName: city.hindiName || city.name,
    // GeoNames admin2 code is not an LGD district ID; never invent a district name.
    district: '',
    state: city.stateName,
    stateHindi: city.stateName,
    country: 'India', countryHindi: 'भारत',
    latitude: city.latitude, longitude: city.longitude,
    timezone: 5.5, timezoneId: 'Asia/Kolkata',
    aliases: city.name !== city.asciiName ? [city.name] : undefined
  };
}

export function convertInternationalBirthplace(city: InternationalBirthplaceMatch): CityLocation {
  const place: CityLocation = {
    locationId: `${city.source==='curated'?'CURATED-WORLD':'GEONAMES'}-${city.countryCode}-${city.id}`,
    name: city.asciiName || city.name,
    hindiName: city.hindiName || city.name,
    district: '', // Source only guarantees an opaque admin2 code.
    state: city.admin1Name || `GeoNames ${city.admin1Code}`,
    stateHindi: city.admin1Name || `प्रान्त कोड ${city.admin1Code}`,
    country: city.countryName,
    countryHindi: INTERNATIONAL_COUNTRY_LABELS[city.countryCode]?.hi||city.countryName,
    latitude: city.latitude, longitude: city.longitude,
    timezoneId: city.timezoneId,
    timezone: resolveTimezoneOffset(new Date(), city.timezoneId, Number.NaN),
    aliases: city.name !== city.asciiName ? [city.name] : undefined
  };
  return normalizeBirthplaceForSelection(place);
}

export function matchesBirthplaceRegion(
  city: Pick<CityLocation, 'country' | 'state' | 'district'>,
  country: BirthplaceCountryCode,
  stateName: string,
  districtName: string
): boolean {
  if (country !== 'ALL') {
    const codeByCountry: Record<string, string> = {
      India: 'IN', Nepal: 'NP', Canada: 'CA', 'United States': 'US', USA: 'US',
      Australia: 'AU', 'United Arab Emirates': 'AE', Malaysia: 'MY',
      'Saudi Arabia': 'SA', 'United Kingdom': 'GB', UK: 'GB', England: 'GB'
    };
    const resolvedCode=codeByCountry[city.country] || INTERNATIONAL_COUNTRY_CODES.find(code=>INTERNATIONAL_COUNTRY_LABELS[code]?.en===city.country);
    if (resolvedCode !== country) return false;
  }
  if (stateName && city.state.trim().toLowerCase() !== stateName.toLowerCase()) return false;
  if (districtName && city.district?.trim().toLowerCase() !== districtName.toLowerCase()) return false;
  return true;
}

export function matchesGeoNamesDistrict(
  admin2Code: string,
  chosenDistrict: string
): boolean {
  return !chosenDistrict || (chosenDistrict.startsWith('geo:') && admin2Code === chosenDistrict.slice(4));
}
