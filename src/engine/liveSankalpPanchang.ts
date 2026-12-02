/**
 * Phase 75: distinguish the sunrise-anchored Hindu Panchang day from the
 * astronomical Tithi/Nakshatra/Yoga/Karana prevailing at the ritual instant.
 * All longitudes/crossings use the same Lahiri astronomy engine as the daily
 * Panchang; this module introduces no independent ephemeris or guessed dates.
 */
import type { CityLocation } from './citiesData.ts';
import {
  calculateDailyPanchang, getMoonSunDifference, getSiderealMoonLongitude,
  getSiderealSunLongitude, getSiderealSunMoonSum, normalizeDeg,
  findTithiCrossing, findNakshatraCrossing, findYogaCrossing, findKaranaCrossing,
  formatLocalTimeWithDayOffset, TITHI_NAMES, TITHI_HINDI_NAMES,
  NAKSHATRAS, YOGA_NAMES, KARANA_NAMES, ZODIAC_SIGNS,
  type PanchangInfo
} from './astronomy.ts';
import { utcToLocalDetails, resolveTimezoneOffset } from './timezoneEngine.ts';

export interface LiveSankalpPanchang {
  /** Sunrise-based civil date information, including local sunrise and sunset. */
  civilDay: PanchangInfo;
  /** Hindu day beginning at the most recent sunrise. */
  sunriseDay: PanchangInfo;
  /** Panchang five angas prevailing at the exact selected UTC instant. */
  atMoment: PanchangInfo;
  beforeTodaySunrise: boolean;
  sunriseUnavailable: boolean;
  utcInstant: Date;
}

const previousLocalDateIso = (moment: Date, city: CityLocation): string => {
  // Subtract the local calendar date rather than 24 hours: avoids DST-boundary
  // assumptions at midnight in America/Canada/Australia.
  const current = utcToLocalDetails(moment, city.timezoneId, city.timezone);
  const yesterday = new Date(Date.UTC(current.year, current.month - 1, current.day - 1, 12));
  return `${yesterday.getUTCFullYear()}-${String(yesterday.getUTCMonth() + 1).padStart(2, '0')}-${String(yesterday.getUTCDate()).padStart(2, '0')}`;
};

export function calculateSankalpInstantAngas(moment: Date, day: PanchangInfo): PanchangInfo {
  if (!(moment instanceof Date) || !Number.isFinite(moment.getTime())) throw new Error('संकल्प का UTC समय अमान्य है।');
  const stamps = day.astronomicalTimestamps;
  if (!stamps || !Number.isFinite(stamps.localMidnightUtcMs)) throw new Error('सूर्योदय पंचांग का समय-संदर्भ उपलब्ध नहीं है।');
  const tzId = stamps.timezoneId;
  const effectiveTz = resolveTimezoneOffset(moment, tzId, stamps.effectiveTzOffset);
  const fmt = (event: Date) => formatLocalTimeWithDayOffset(event, stamps.localMidnightUtcMs, effectiveTz, tzId);
  const elongation = getMoonSunDifference(moment);
  const tithiIndex = Math.floor(elongation / 12) % 30;
  const tithiNumber = tithiIndex + 1;
  const tithiStart = findTithiCrossing(moment, tithiIndex * 12, false);
  const tithiEnd = findTithiCrossing(moment, ((tithiIndex + 1) * 12) % 360, true);
  const moonLon = getSiderealMoonLongitude(moment);
  const sunLon = getSiderealSunLongitude(moment);
  const nakSpan = 360 / 27;
  const nakIndex = Math.floor(moonLon / nakSpan) % 27;
  const nakFraction = (moonLon % nakSpan) / nakSpan;
  const nakStart = findNakshatraCrossing(moment, nakIndex * nakSpan, false, 'Lahiri');
  const nakEnd = findNakshatraCrossing(moment, ((nakIndex + 1) * nakSpan) % 360, true, 'Lahiri');
  const yogaLon = getSiderealSunMoonSum(moment);
  const yogaIndex = Math.floor(yogaLon / nakSpan) % 27;
  const yogaStart = findYogaCrossing(moment, yogaIndex * nakSpan, false, 'Lahiri');
  const yogaEnd = findYogaCrossing(moment, ((yogaIndex + 1) * nakSpan) % 360, true, 'Lahiri');
  const karanaIndex = Math.floor(elongation / 6) % 60;
  const karanaNameIndex = karanaIndex === 0 ? 10
    : karanaIndex >= 57 ? karanaIndex - 50
    : (karanaIndex - 1) % 7;
  const karanaInfo = KARANA_NAMES[karanaNameIndex];
  const karanaStart = findKaranaCrossing(moment, karanaIndex * 6, false);
  const karanaEnd = findKaranaCrossing(moment, ((karanaIndex + 1) * 6) % 360, true);
  const sunSignIndex = Math.floor(sunLon / 30) % 12;
  const moonSignIndex = Math.floor(moonLon / 30) % 12;
  const tithiDurationHrs = (tithiEnd.getTime() - tithiStart.getTime()) / 3600000;
  const nakDurationHrs = (nakEnd.getTime() - nakStart.getTime()) / 3600000;
  const fmtDuration = (ms: number) => `${Math.floor(ms / 3600000)} घंटे ${Math.round((ms % 3600000) / 60000)} मिनट`;

  return {
    ...day,
    tithi: {
      ...day.tithi,
      index: tithiNumber, number: tithiNumber,
      name: TITHI_NAMES[tithiIndex], hindiName: TITHI_HINDI_NAMES[tithiIndex],
      paksha: tithiNumber <= 15 ? 'Shukla' : 'Krishna',
      pakshaHindi: tithiNumber <= 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      percentageLeft: Math.round((1 - (elongation % 12) / 12) * 100),
      startTime: fmt(tithiStart), endTime: fmt(tithiEnd),
      durationHours: Number(tithiDurationHrs.toFixed(3)),
      durationMinutes: Math.round(tithiDurationHrs * 60),
      durationFormatted: fmtDuration(tithiEnd.getTime() - tithiStart.getTime()),
      isKshaya: undefined, isVriddhi: undefined, isSecondDayOfVriddhi: undefined,
      kshayaTithiNumber: undefined, kshayaTithiName: undefined,
      kshayaTithiHindi: undefined, kshayaTithiStartTime: undefined, kshayaTithiEndTime: undefined,
      nextTithiName: undefined, nextTithiHindi: undefined, nextTithiEndTime: undefined
    },
    nakshatra: {
      ...day.nakshatra, index: nakIndex,
      name: NAKSHATRAS[nakIndex].name,
      hindiName: NAKSHATRAS[nakIndex].hindiName,
      lord: NAKSHATRAS[nakIndex].lord,
      pada: Math.min(4, Math.floor(nakFraction * 4) + 1),
      percentageLeft: Math.round((1 - nakFraction) * 100),
      startTime: fmt(nakStart), endTime: fmt(nakEnd),
      durationHours: Number(nakDurationHrs.toFixed(3)),
      durationFormatted: fmtDuration(nakEnd.getTime() - nakStart.getTime()),
      isKshaya: undefined, isVriddhi: undefined, kshayaNakshatraHindi: undefined,
      nextNakshatraName: undefined, nextNakshatraHindi: undefined, nextNakshatraEndTime: undefined,
      nextNakshatraDurationHours: undefined,
      // This Bhukta/Bhogya record is explicitly measured from sunrise.
      // Do not silently attach another Nakshatra's sunrise Bhoga to this one.
      bhoga: day.nakshatra.index === nakIndex ? day.nakshatra.bhoga : undefined
    },
    yoga: {
      ...day.yoga, index: yogaIndex,
      name: YOGA_NAMES[yogaIndex].name, hindiName: YOGA_NAMES[yogaIndex].hindi,
      isAuspicious: YOGA_NAMES[yogaIndex].auspicious,
      startTime: fmt(yogaStart), endTime: fmt(yogaEnd),
      durationHours: Number(((yogaEnd.getTime() - yogaStart.getTime()) / 3600000).toFixed(3)),
      durationFormatted: fmtDuration(yogaEnd.getTime() - yogaStart.getTime()),
      isKshaya: undefined, isVriddhi: undefined, nextYogaHindi: undefined
    },
    karana: {
      ...day.karana, index: karanaIndex,
      name: karanaInfo.name, hindiName: karanaInfo.hindi,
      category: karanaInfo.type,
      categoryHindi: karanaInfo.type === 'Chara' ? 'चर करण' : 'स्थिर करण',
      startTime: fmt(karanaStart), endTime: fmt(karanaEnd),
      durationFormatted: fmtDuration(karanaEnd.getTime() - karanaStart.getTime()),
      secondKarana: undefined, thirdKarana: undefined
    },
    sunSign: {
      ...day.sunSign, index: sunSignIndex,
      name: ZODIAC_SIGNS[sunSignIndex].name,
      hindiName: ZODIAC_SIGNS[sunSignIndex].hindiName,
      degree: sunLon % 30,
      degFormatted: `${(sunLon % 30).toFixed(3)}°`
    },
    moonSign: {
      ...day.moonSign, index: moonSignIndex,
      name: ZODIAC_SIGNS[moonSignIndex].name,
      hindiName: ZODIAC_SIGNS[moonSignIndex].hindiName,
      degree: moonLon % 30,
      degFormatted: `${(moonLon % 30).toFixed(3)}°`
    }
  };
}

export function calculateLiveSankalpPanchang(moment: Date, city: CityLocation): LiveSankalpPanchang {
  if (!Number.isFinite(moment.getTime())) throw new Error('संकल्प का समय अमान्य है।');
  const civilDay = calculateDailyPanchang(moment, city.latitude, city.longitude, city.timezone, city.timezoneId);
  const sunriseUnavailable = Boolean(civilDay.isPolarDay || civilDay.isPolarNight);
  const sunriseMs = civilDay.astronomicalTimestamps?.sunriseMs;
  if (!Number.isFinite(sunriseMs) && !sunriseUnavailable) throw new Error('स्थानीय सूर्योदय उपलब्ध नहीं है; संकल्प पंचांग की पुष्टि आवश्यक है।');
  const beforeTodaySunrise = !sunriseUnavailable && moment.getTime() < Number(sunriseMs);
  const sunriseDay = beforeTodaySunrise
    ? calculateDailyPanchang(previousLocalDateIso(moment, city), city.latitude, city.longitude, city.timezone, city.timezoneId)
    : civilDay;
  return { civilDay, sunriseDay, atMoment: calculateSankalpInstantAngas(moment, sunriseDay), beforeTodaySunrise, sunriseUnavailable, utcInstant: moment };
}
