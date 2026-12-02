/**
 * Worldwide Timezone & Location Engine
 * Handles high-precision conversion of local birth/event times to UTC across all global coordinates.
 * Features:
 * - Full IANA Timezone identifier support (e.g. 'Asia/Kolkata', 'America/New_York', 'Europe/London')
 * - Automatic Daylight Saving Time (DST) transitions (spring forward, fall back)
 * - Historical timezone rules (e.g. Indian War Time, British Double Summer Time, 1947 boundaries)
 * - Fractional and quarter-hour timezone offsets (e.g. Nepal UTC+5:45, Chatham UTC+12:45, India UTC+5:30)
 * - Safe midnight boundary handling (00:00:00) without browser/device timezone skewing
 * - Current device location resolution with graceful permission and fallback
 * - 100% offline-first architecture with zero external network requests
 */

import { resolveBirthTimeUTC } from './astroTimeResolution.ts';
import { CityLocation, OFFLINE_CITIES } from './citiesData.ts';

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
  timezone?: number;      // UTC offset in decimal hours (e.g. +5.5, -4.0)
  timezoneId?: string;    // IANA timezone identifier
  name?: string;
  hindiName?: string;
}

/**
 * Validates and normalizes a CityLocation or partial coordinate object.
 * Falls back safely to Ujjain (OFFLINE_CITIES[0]) if null/undefined, or throws if explicitly invalid coordinates are checked via strict mode.
 */
export function sanitizeCityLocation(
  loc?: Partial<CityLocation> | { latitude?: number; longitude?: number; timezone?: number; timezoneId?: string } | null
): CityLocation {
  const defaultCity = OFFLINE_CITIES[0];
  if (!loc || typeof loc !== 'object') {
    return defaultCity;
  }
  const lat = Number(loc.latitude);
  const lon = Number(loc.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return defaultCity;
  }
  const rawTz = loc.timezone !== undefined && loc.timezone !== null ? Number(loc.timezone) : undefined;
  const safeTz = rawTz !== undefined && Number.isFinite(rawTz) && rawTz >= -14 && rawTz <= 14
    ? rawTz
    : Math.round((lon / 15) * 2) / 2;
  const rawTzId = typeof loc.timezoneId === 'string' && loc.timezoneId.trim().length > 0
    ? loc.timezoneId.trim()
    : undefined;

  const typedLoc = loc as CityLocation;
  return {
    locationId: typedLoc.locationId,
    name: typedLoc.name || `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    hindiName: typedLoc.hindiName || typedLoc.name || 'चयनित स्थान',
    state: typedLoc.state || '',
    stateHindi: typedLoc.stateHindi,
    district: typedLoc.district,
    districtHindi: typedLoc.districtHindi,
    country: typedLoc.country || 'India',
    countryHindi: typedLoc.countryHindi,
    latitude: lat,
    longitude: lon,
    timezone: safeTz,
    timezoneId: rawTzId || (Math.abs(safeTz - 5.5) < 0.01 ? 'Asia/Kolkata' : ''),
    aliases: typedLoc.aliases,
    isCustom: typedLoc.isCustom
  };
}

/**
 * Parses and strictly validates a calendar date string ('YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY', or ISO string).
 * Throws a clear Hindi/English error message if the date string is null, empty, or represents a non-existent calendar date (e.g. Feb 30).
 */
export function parseAndValidateLocalDateParts(dateStr: unknown): {
  year: number;
  month: number;
  day: number;
  normalizedDateStr: string;
} {
  if (typeof dateStr !== 'string' || !dateStr.trim()) {
    throw new Error('कृपया मान्य दिनांक दर्ज करें (अमान्य दिनांक / Empty or invalid Date input)।');
  }
  const clean = dateStr.trim().split('T')[0].trim();
  let y = NaN;
  let m = NaN;
  let d = NaN;

  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(clean)) {
    const parts = clean.split('-').map(Number);
    y = parts[0];
    m = parts[1];
    d = parts[2];
  } else if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(clean)) {
    const parts = clean.split(/[\/\-]/).map(Number);
    d = parts[0];
    m = parts[1];
    y = parts[2];
  } else {
    throw new Error(`अमान्य दिनांक प्रारूप "${dateStr}" — कृपया YYYY-MM-DD प्रारूप का उपयोग करें।`);
  }

  if (!Number.isInteger(y) || y < 1 || y > 9999 || !Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(d) || d < 1 || d > 31) {
    throw new Error(`अमान्य दिनांक मान "${dateStr}" — वर्ष, मास अथवा दिन सीमा से बाहर है।`);
  }

  const checkDate = createSafeUtcDate(y, m - 1, d, 12, 0, 0);
  if (
    Number.isNaN(checkDate.getTime()) ||
    checkDate.getUTCFullYear() !== y ||
    checkDate.getUTCMonth() + 1 !== m ||
    checkDate.getUTCDate() !== d
  ) {
    throw new Error(`अमान्य कैलेंडर दिनांक "${dateStr}" — यह तिथि कैलेंडर में अस्तित्व में नहीं है।`);
  }

  const normalizedDateStr = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { year: y, month: m, day: d, normalizedDateStr };
}

/**
 * Parses and strictly validates a local wall-clock time string ('HH:mm', 'HH:mm:ss', or 'HH:mm AM/PM').
 */
export function parseAndValidateLocalTimeParts(timeStr: unknown): {
  hour: number;
  minute: number;
  second: number;
} {
  if (typeof timeStr !== 'string' || !timeStr.trim()) {
    throw new Error('कृपया मान्य समय दर्ज करें (अमान्य समय / Empty or invalid Time input)।');
  }
  const clean = timeStr.trim();
  const match = clean.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\s*(AM|PM|am|pm|ए\.?एम\.?|पी\.?एम\.?))?$/);
  if (!match) {
    throw new Error(`अमान्य समय प्रारूप "${timeStr}" — कृपया HH:MM प्रारूप का उपयोग करें।`);
  }

  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const second = match[3] ? parseInt(match[3], 10) : 0;
  const meridiem = match[4] ? match[4].toUpperCase() : '';

  if (meridiem) {
    if (hour < 1 || hour > 12) {
      throw new Error(`अमान्य 12-घंटे समय मान "${timeStr}"।`);
    }
    const isPm = meridiem === 'PM' || meridiem.includes('पी');
    const isAm = meridiem === 'AM' || meridiem.includes('ए');
    if (isPm && hour < 12) hour += 12;
    if (isAm && hour === 12) hour = 0;
  }

  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59 ||
    !Number.isInteger(second) ||
    second < 0 ||
    second > 59
  ) {
    throw new Error(`अमान्य समय मान "${timeStr}" — घंटा (0-23) या मिनट (0-59) सीमा से बाहर है।`);
  }

  return { hour, minute, second };
}

/**
 * Resolves the exact UTC offset in decimal hours for a specific Date in a given IANA timezone.
 * Takes into account daylight saving time (DST) and historical timezone offsets.
 */
export function resolveTimezoneOffset(date: Date, timezoneId?: string, fallbackHours: number = 5.5): number {
  const safeFallback = Number.isFinite(fallbackHours) && fallbackHours >= -14 && fallbackHours <= 14 ? fallbackHours : 5.5;
  if (!timezoneId || typeof timezoneId !== 'string' || !timezoneId.trim()) return safeFallback;
  const safeDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();

  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: timezoneId.trim(),
      timeZoneName: 'longOffset',
      year: 'numeric'
    });
    const parts = dtf.formatToParts(safeDate);
    const tzPart = parts.find(p => p.type === 'timeZoneName')?.value;

    if (!tzPart || tzPart === 'GMT' || tzPart === 'UTC') {
      return 0;
    }

    // Matches formats like GMT+05:30, GMT-04:00, GMT+1, GMT-8
    const match = tzPart.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hours = parseInt(match[2], 10);
      const minutes = match[3] ? parseInt(match[3], 10) : 0;
      const seconds = match[4] ? parseInt(match[4], 10) : 0;
      const resolved = sign * (hours + minutes / 60 + seconds / 3600);
      if (Number.isFinite(resolved) && resolved >= -14 && resolved <= 14) {
        return resolved;
      }
    }
  } catch {
    // If IANA identifier is invalid or unsupported, gracefully fall back
  }

  return safeFallback;
}

/**
 * Converts a local wall-clock date and time string to an exact UTC Date object.
 * Solves the critical issue where local birth times were previously converted
 * using hardcoded IST (-5:30) or browser-local timezone conversions.
 *
 * @param dateStr Date in 'YYYY-MM-DD' format
 * @param timeStr Time in 'HH:mm' or 'HH:mm:ss' format
 * @param location Location object containing timezoneId and/or timezone offset
 */
export function localTimeToUtc(
  dateStr: string,
  timeStr: string,
  location?: { timezone?: number; timezoneId?: string } | CityLocation | null
): Date {
  const { normalizedDateStr } = parseAndValidateLocalDateParts(dateStr);
  const { hour, minute, second } = parseAndValidateLocalTimeParts(timeStr);
  const timezoneId = location?.timezoneId?.trim() || undefined;
  const utcOffset = location?.timezone;
  const result = resolveBirthTimeUTC({
    date: normalizedDateStr,
    time: [hour, minute, second].map(v => String(v).padStart(2, '0')).join(':'),
    latitude: 0, longitude: 0, timezoneId, utcOffset,
  });
  if (result.status === 'RESOLVED') return new Date(result.utcISO);
  if (result.status === 'AMBIGUOUS_LOCAL_TIME') {
    throw new Error('यह स्थानीय समय DST के कारण दो बार आता है। सही UTC offset चुनकर timezoneId हटाएँ। [AMBIGUOUS_LOCAL_TIME]');
  }
  if (result.status === 'NONEXISTENT_LOCAL_TIME') {
    throw new Error('यह स्थानीय समय घड़ी बदलने के कारण अस्तित्व में नहीं है। जन्म-समय जाँचें। [NONEXISTENT_LOCAL_TIME]');
  }
  throw new Error(`अमान्य जन्म-समय या टाइमज़ोन: ${result.issues.join(', ')}`);
}

/**
 * Creates a UTC Date safely preserving 2-digit historical years (e.g. year 75 CE).
 */
export function createSafeUtcDate(
  year: number,
  monthIndex: number,
  day: number,
  hour: number = 0,
  minute: number = 0,
  second: number = 0
): Date {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, day);
  d.setUTCHours(hour, minute, second, 0);
  return d;
}

/**
 * Computes millisecond timestamp for a UTC date, safe for years < 100.
 */
export function getSafeUtcTimeMs(
  year: number,
  monthIndex: number,
  day: number,
  hour: number = 0,
  minute: number = 0,
  second: number = 0
): number {
  return createSafeUtcDate(year, monthIndex, day, hour, minute, second).getTime();
}

/**
 * Converts a UTC Date into local wall-clock components for a specific timezone.
 */
export function utcToLocalDetails(
  utcDate: Date,
  timezoneId?: string,
  fallbackHours: number = 5.5
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  offsetHours: number;
  formattedDate: string;
  formattedTime: string;
  isDST: boolean;
} {
  if (!(utcDate instanceof Date) || Number.isNaN(utcDate.getTime())) {
    throw new Error('अमान्य UTC दिनांक (Invalid UTC Date object provided to utcToLocalDetails)।');
  }
  const offset = resolveTimezoneOffset(utcDate, timezoneId, fallbackHours);

  if (timezoneId && typeof timezoneId === 'string' && timezoneId.trim()) {
    try {
      const cleanTz = timezoneId.trim();
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: cleanTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      });

      const parts = dtf.formatToParts(utcDate);
      const map: Record<string, number> = {};
      for (const p of parts) {
        if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
      }

      const y = map.year;
      const m = map.month;
      const d = map.day;
      const h = map.hour;
      const min = map.minute;
      const sec = map.second;

      // Check DST by comparing offset in January vs July for the same year
      const janOffset = resolveTimezoneOffset(new Date(Date.UTC(y, 0, 15)), cleanTz, offset);
      const julOffset = resolveTimezoneOffset(new Date(Date.UTC(y, 6, 15)), cleanTz, offset);
      const standardOffset = Math.min(janOffset, julOffset);
      const isDST = offset > standardOffset;

      const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;

      return {
        year: y,
        month: m,
        day: d,
        hour: h,
        minute: min,
        second: sec,
        offsetHours: offset,
        formattedDate: `${y}-${pad(m)}-${pad(d)}`,
        formattedTime: `${pad(h12)}:${pad(min)} ${ampm}`,
        isDST
      };
    } catch {
      // Fall through to manual offset
    }
  }

  // Fallback to manual offset
  const localMs = utcDate.getTime() + offset * 3600000;
  const localD = new Date(localMs);
  const y = localD.getUTCFullYear();
  const m = localD.getUTCMonth() + 1;
  const d = localD.getUTCDate();
  const h = localD.getUTCHours();
  const min = localD.getUTCMinutes();
  const sec = localD.getUTCSeconds();

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;

  return {
    year: y,
    month: m,
    day: d,
    hour: h,
    minute: min,
    second: sec,
    offsetHours: offset,
    formattedDate: `${y}-${pad(m)}-${pad(d)}`,
    formattedTime: `${pad(h12)}:${pad(min)} ${ampm}`,
    isDST: false
  };
}

/**
 * Formats decimal timezone hours into clean standardized string (e.g. "+05:30", "-04:00", "+00:00")
 */
export function formatTimezoneOffset(offsetHours: number): string {
  const sign = offsetHours < 0 ? '-' : '+';
  const abs = Math.abs(offsetHours);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  return `${sign}${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

/**
 * Formats a comprehensive timezone label for UI display
 */
export function formatTimezoneDisplay(timezoneId?: string, offsetHours?: number): string {
  const offset = offsetHours !== undefined ? offsetHours : (timezoneId ? resolveTimezoneOffset(new Date(), timezoneId) : 5.5);
  const offsetStr = `UTC${formatTimezoneOffset(offset)}`;
  if (!timezoneId) return offsetStr;
  return `${offsetStr} (${timezoneId})`;
}

/**
 * Calculates Euclidean / Great-Circle distance in km between two coordinate points
 */
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Finds the nearest offline city to given latitude and longitude coordinates
 */
export function getNearestCity(lat: number, lon: number): CityLocation {
  let nearest = OFFLINE_CITIES[0];
  let minDistance = Infinity;

  for (const city of OFFLINE_CITIES) {
    const dist = calculateDistanceKm(lat, lon, city.latitude, city.longitude);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = city;
    }
  }

  return nearest;
}

/**
 * Validates whether user-entered geographic coordinates are valid numbers and inside earth limits.
 */
export function validateCoordinates(lat: number, lon: number): { valid: boolean; error?: string } {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { valid: false, error: 'अक्षांश एवं रेखांश वैध संख्या होने चाहिए।' };
  }
  if (lat < -90 || lat > 90) {
    return { valid: false, error: 'अक्षांश -90° से +90° के मध्य होना चाहिए।' };
  }
  if (lon < -180 || lon > 180) {
    return { valid: false, error: 'रेखांश -180° से +180° के मध्य होना चाहिए।' };
  }
  return { valid: true };
}

/**
 * Keeps the GPS fix itself, never substitutes the closest gazetteer city.
 * Timezone comes from device settings, not from the geographic coordinates:
 * callers should ask the user to confirm the timezone for historical birth dates.
 */
export function createGpsCoordinateLocation(
  latitude: number,
  longitude: number,
  deviceTimezoneId: string
): CityLocation {
  const check = validateCoordinates(latitude, longitude);
  if (!check.valid) throw new Error(check.error || 'GPS निर्देशांक अमान्य हैं।');
  if (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001) {
    throw new Error('GPS ने संदिग्ध 0°, 0° स्थिति दी है; कृपया वास्तविक स्थान की पुष्टि करें।');
  }
  const tzId = deviceTimezoneId.trim();
  if (!tzId) throw new Error('डिवाइस का समय-क्षेत्र उपलब्ध नहीं है; कृपया स्थान और समय-क्षेत्र मैन्युअली दर्ज करें।');
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tzId });
  } catch {
    throw new Error('डिवाइस का समय-क्षेत्र अमान्य है; कृपया समय-क्षेत्र मैन्युअली चुनें।');
  }
  const offset = resolveTimezoneOffset(new Date(), tzId, 0);
  // No toFixed() here: GPS coordinates are measurement data, not city-display coordinates.
  return {
    locationId: `GPS-${latitude}-${longitude}`,
    name: `GPS Coordinates (${latitude}°, ${longitude}°)`,
    hindiName: `GPS निर्देशांक (${latitude}°, ${longitude}°)`,
    state: 'GPS coordinates',
    stateHindi: 'वास्तविक GPS निर्देशांक',
    country: 'Unverified',
    countryHindi: 'देश की पुष्टि करें',
    latitude,
    longitude,
    timezone: offset,
    timezoneId: tzId,
    isCustom: true
  };
}

/**
 * Requests the device GPS position without replacing it by a nearby city.
 * Returns the device's configured timezone, not a GPS-verified timezone.
 */
export function getCurrentDeviceLocation(): Promise<CityLocation> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('इस उपकरण/ब्राउज़र में GPS भू-स्थिति समर्थित नहीं है।'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        try {
          const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
          resolve(createGpsCoordinateLocation(pos.coords.latitude, pos.coords.longitude, deviceTz));
        } catch (error) {
          reject(error);
        }
      },
      (err) => {
        let msg = 'स्थान अनुमति प्राप्त नहीं हो सकी।';
        if (err.code === 1) msg = 'स्थान अनुमति अस्वीकार कर दी गई। कृपया निर्देशांक स्वयं भरें।';
        else if (err.code === 2) msg = 'GPS स्थान अनुपलब्ध है।';
        else if (err.code === 3) msg = 'GPS अनुरोध का समय समाप्त हो गया।';
        reject(new Error(msg));
      },
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 0 }
    );
  });
}

export const DEFAULT_LOCATION_STORAGE_KEY = 'jyotish_default_location_v1';
const ACTIVE_LOCATION_STORAGE_KEY = 'vedic_active_location';
const ACTIVE_LOCATION_V2_KEY = 'jyotish_active_location_v2';
export const DEFAULT_LOCATION_CHANGED_EVENT = 'jyotish_default_location_changed';

let inMemoryDefaultLocation: CityLocation | null = null;
const defaultLocationListeners = new Set<(city: CityLocation) => void>();

/**
 * Retrieves the currently active Default Location from persistent offline storage.
 * Falls back to Ujjain (Vedic zero meridian) if no location is stored or if stored coordinates are invalid.
 */
export function getDefaultLocation(): CityLocation {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored =
        window.localStorage.getItem(DEFAULT_LOCATION_STORAGE_KEY) ||
        window.localStorage.getItem(ACTIVE_LOCATION_V2_KEY) ||
        window.localStorage.getItem(ACTIVE_LOCATION_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (
          parsed &&
          typeof parsed.latitude === 'number' &&
          Number.isFinite(parsed.latitude) &&
          parsed.latitude >= -90 &&
          parsed.latitude <= 90 &&
          typeof parsed.longitude === 'number' &&
          Number.isFinite(parsed.longitude) &&
          parsed.longitude >= -180 &&
          parsed.longitude <= 180
        ) {
          const sanitized = sanitizeCityLocation(parsed);
          inMemoryDefaultLocation = sanitized;
          return sanitized;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (inMemoryDefaultLocation) {
    return inMemoryDefaultLocation;
  }
  return OFFLINE_CITIES[0];
}

/**
 * Updates the globally active Default Location in persistent offline storage and notifies
 * Panchang, Muhurat, Festivals, Puja Timings, and New Kundli form subscribers.
 * Never mutates previously saved Kundli records.
 */
export function setDefaultLocation(loc: CityLocation): CityLocation {
  if (!loc || typeof loc !== 'object') {
    return getDefaultLocation();
  }
  const check = validateCoordinates(Number(loc.latitude), Number(loc.longitude));
  if (!check.valid) {
    return getDefaultLocation();
  }
  const safeLoc = sanitizeCityLocation(loc);
  inMemoryDefaultLocation = safeLoc;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const serialized = JSON.stringify(safeLoc);
      window.localStorage.setItem(DEFAULT_LOCATION_STORAGE_KEY, serialized);
      window.localStorage.setItem(ACTIVE_LOCATION_STORAGE_KEY, serialized);
      window.localStorage.setItem(ACTIVE_LOCATION_V2_KEY, serialized);
    } catch {
      // ignore storage errors
    }
  }

  for (const listener of defaultLocationListeners) {
    try {
      listener(safeLoc);
    } catch {
      // ignore listener errors
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(DEFAULT_LOCATION_CHANGED_EVENT, { detail: safeLoc }));
    } catch {
      // ignore event errors
    }
  }

  return safeLoc;
}

/**
 * Subscribes a callback to Default Location updates from Settings or Panchang/Muhurat.
 * Returns an unsubscribe function.
 */
export function subscribeToDefaultLocation(listener: (city: CityLocation) => void): () => void {
  defaultLocationListeners.add(listener);
  const handleWindowEvent = (e: Event) => {
    const customEvent = e as CustomEvent<CityLocation>;
    if (customEvent?.detail) {
      listener(sanitizeCityLocation(customEvent.detail));
    } else {
      listener(getDefaultLocation());
    }
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener(DEFAULT_LOCATION_CHANGED_EVENT, handleWindowEvent);
  }
  return () => {
    defaultLocationListeners.delete(listener);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener(DEFAULT_LOCATION_CHANGED_EVENT, handleWindowEvent);
    }
  };
}

/**
 * Retrieves the currently active application location from persistent storage.
 * Alias of getDefaultLocation() for backward compatibility across modules.
 */
export function getActiveAppLocation(): CityLocation {
  return getDefaultLocation();
}

/**
 * Updates the globally active application location in persistent storage.
 * Alias of setDefaultLocation() for backward compatibility across modules.
 */
export function setActiveAppLocation(loc: CityLocation): void {
  setDefaultLocation(loc);
}

/**
 * Returns today's calendar date in YYYY-MM-DD format according to the target timezone.
 * Prevents device/browser timezone shifts (e.g. UTC ISO string flipping date at midnight).
 */
export function getTodayDateString(timezoneId?: string, fallbackHours?: number, at: Date = new Date()): string {
  try {
    const tz = timezoneId || (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Kolkata');
    const dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    // Never depend on the locale's display order or separator. Some Android
    // ICU versions render en-CA as MM/DD/YYYY rather than YYYY-MM-DD.
    const parts = dtf.formatToParts(at);
    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    const day = parts.find(part => part.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    throw new Error('Missing locale date parts');
  } catch {
    const now = at;
    if (fallbackHours !== undefined) {
      const shifted = new Date(now.getTime() + fallbackHours * 3600000);
      const y = shifted.getUTCFullYear();
      const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
      const d = String(shifted.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}
