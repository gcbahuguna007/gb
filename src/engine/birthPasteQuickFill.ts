/** One-click paste gates. No guessed city, person, gender or birth instant is ever submitted. */
import type { CityLocation } from './citiesData.ts';
import type { OfflinePlaceResolution, ParsedBirthText, ParsedCoupleBirthText } from './offlineBirthTextParser.ts';
import { normalizeLocationSearchToken } from './locationDatabase.ts';
import { findMatchedCityIndex } from './birthplaceMatchedCitySelection.ts';
import { validateMatchmakingBirthDetails, validateMatchmakingBirthplace } from './matchmakingBirthValidation.ts';

export interface OneTapPerson {
  name: string;
  date: string;
  time: string;
  city: CityLocation;
}

/** Return an authoritative matched city, not the first search result or current device city. */
export function getUnambiguousPasteCity(res?: OfflinePlaceResolution): CityLocation | null {
  if (!res || res.status !== 'exact_city' || !res.matchedCity ||
      findMatchedCityIndex(res.candidateCities, res.matchedCity) < 0 ||
      validateMatchmakingBirthplace(res.matchedCity)) return null;
  const chosen = res.matchedCity;
  const matchesChosenName = (city: CityLocation) => {
    const a = [chosen.name, chosen.hindiName].map(normalizeLocationSearchToken).filter(Boolean);
    const b = [city.name, city.hindiName].map(normalizeLocationSearchToken).filter(Boolean);
    return a.some(name => b.includes(name));
  };
  // An identical town name can also occur in multiple districts of one state.
  // If those refer to different coordinates, a named-city match is NOT unique.
  const duplicates = res.candidateCities.filter(c =>
    c.state === chosen.state && c.country === chosen.country && matchesChosenName(c) &&
    ((typeof c.district === 'string' && typeof chosen.district === 'string' &&
      normalizeLocationSearchToken(c.district) !== normalizeLocationSearchToken(chosen.district)) ||
     Math.abs(c.latitude - chosen.latitude) > 0.001 ||
     Math.abs(c.longitude - chosen.longitude) > 0.001)
  );
  if (duplicates.length) return null;
  return chosen;
}

/** Single Kundli: only auto-submit an explicitly identified gender and verified birth facts. */
export function getSingleBirthQuickFill(parsed: ParsedBirthText): (OneTapPerson & { gender: 'पुरुष' | 'स्त्री' | 'अन्य' }) | null {
  if (!parsed.isFullyVerified || parsed.warnings.length || parsed.genderSource !== 'explicit' || !parsed.gender ||
      !parsed.name || !parsed.date || !parsed.time) return null;
  const city = getUnambiguousPasteCity(parsed.placeResolution);
  if (!city || validateMatchmakingBirthDetails(parsed.name, parsed.date, parsed.time, city)) return null;
  return { name: parsed.name.trim(), date: parsed.date, time: parsed.time, city, gender: parsed.gender };
}

/** Matchmaking: auto-submit only when groom/bride labels and BOTH birth instants are unambiguous. */
export function getCoupleBirthQuickFill(parsed: ParsedCoupleBirthText): { groom: OneTapPerson; bride: OneTapPerson } | null {
  if (!parsed.isBothFullyVerified || parsed.requiresRoleConfirmation ||
      parsed.groomRoleConfidence !== 'explicit' || parsed.warnings.length) return null;
  const groom = parsed.groom;
  const bride = parsed.bride;
  if (!groom.name || !groom.date || !groom.time || !bride.name || !bride.date || !bride.time) return null;
  const groomCity = getUnambiguousPasteCity(groom.placeResolution);
  const brideCity = getUnambiguousPasteCity(bride.placeResolution);
  if (!groomCity || !brideCity ||
      validateMatchmakingBirthDetails(groom.name, groom.date, groom.time, groomCity) ||
      validateMatchmakingBirthDetails(bride.name, bride.date, bride.time, brideCity)) return null;
  return {
    groom: { name: groom.name.trim(), date: groom.date, time: groom.time, city: groomCity },
    bride: { name: bride.name.trim(), date: bride.date, time: bride.time, city: brideCity }
  };
}
