/** Shared offline validation for matchmaking and couple paste; never guess a local birth instant. */
import type { CityLocation } from './citiesData.ts';
import { localTimeToUtc } from './timezoneEngine.ts';

export function validateMatchmakingBirthDate(birthDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return 'कृपया सही जन्मतिथि भरें।';
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (year < 1 || year > 9999 || date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    return 'जन्मतिथि कैलेंडर के अनुसार मान्य नहीं है।';
  }
  return null;
}

export function validateMatchmakingBirthTime(birthTime: string): string | null {
  const parts = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(birthTime);
  if (!parts || Number(parts[1]) > 23 || Number(parts[2]) > 59 ||
    Number(parts[3] ?? 0) > 59) return 'जन्म-समय HH:MM या HH:MM:SS में सही भरें।';
  return null;
}

export function validateMatchmakingBirthplace(city: CityLocation | null | undefined): string | null {
  if (!city || !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
    !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180 ||
    !city.timezoneId?.trim()) return 'जन्मस्थान के निर्देशांक और समय क्षेत्र जाँचें।';
  return null;
}

/** Same strict gate used to calculate/save matchmaking profiles and to enable paste Auto-Fill. */
export function validateMatchmakingBirthDetails(
  name: string, birthDate: string, birthTime: string, city: CityLocation
): string | null {
  if (!name.trim()) return 'कृपया दोनों व्यक्तियों के नाम दर्ज करें।';
  const dateError = validateMatchmakingBirthDate(birthDate);
  if (dateError) return dateError;
  const timeError = validateMatchmakingBirthTime(birthTime);
  if (timeError) return timeError;
  const cityError = validateMatchmakingBirthplace(city);
  if (cityError) return cityError;
  // Historical timezone transitions, ambiguous DST folds and nonexistent gaps must fail closed.
  try {
    localTimeToUtc(birthDate, birthTime, city);
  } catch (error) {
    return error instanceof Error ? error.message : 'जन्म समय और समय क्षेत्र जाँचें।';
  }
  return null;
}
