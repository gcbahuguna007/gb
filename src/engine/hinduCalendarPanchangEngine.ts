/**
 * Complete Hindu Monthly Calendar & Comprehensive Daily Panchang Engine
 * (संपूर्ण दैनिक पंचांग एवं हिंदू मासिक कैलेंडर इंजन)
 *
 * 100% Offline, Real Astronomical Ephemeris (JPL DE405 / VSOP87 via astronomy.ts):
 * - 7-Column Monthly Hindu Calendar Grid (Sunday–Saturday) with Purnimanta & Amanta support
 * - Multi-transition Tithi, Nakshatra, Yoga & Karana root-finding within each Hindu Ahoratra
 * - 4-Pada (3°20' each) Moon Nakshatra transition timings
 * - Vikram Samvat Navanayaka / 10-Member Mantri Mandal (राजा, मन्त्री, सेनाधिपति, सस्याधिपति, आदि)
 * - 28-Nakshatra Anandadi Yoga, Tamil Siddha/Amrita/Marana Yoga, Jeevanam & Netram
 * - Homahuti, Disha Shool, Rahu Kaal Vasa, Agnivasa, Chandra Vasa, Shivavasa & Kumbha Chakra
 * - Panchabana (रोग, अग्नि, राज, चोर, मृत्यु बाण), Adal/Vidal Yoga, Sarvartha/Amrita Siddhi, Ravi Yoga
 * - Kaliyuga, Kali Ahargana, Rata Die, Julian Day, MJD, National Saka & Nirayana Saka Dates
 * - Chandrabalam, Tarabalam & 12-Rashi Daily Lagna Transit Table
 */

import {
  calculateDailyPanchang,
  calculateVedicPlanets,
  calculateAscendant,
  calculateEraSamvatsara,
  findTithiCrossing,
  findNakshatraCrossing,
  findYogaCrossing,
  findKaranaCrossing,
  findSolarIngress,
  getMoonSunDifference,
  getSiderealMoonLongitude,
  getSiderealSunLongitude,
  getSiderealSunMoonSum,
  getJulianDay,
  getLahiriAyanamsha,
  normalizeDeg,
  ZODIAC_SIGNS,
  NAKSHATRAS,
  YOGA_NAMES,
  KARANA_NAMES,
  JUPITER_SAMVATSARAS_HINDI,
  type PanchangInfo,
  type PlanetPosition
} from './astronomy.ts';
import {
  calculateChoghadiya,
  calculateInauspiciousTimings,
  calculateAuspiciousMuhurats,
  calculateDynamicVarjyam,
  calculateDynamicAmritKaal,
  type ChoghadiyaSlot
} from './muhuratEngine.ts';
import { calculateDailyFestivals, type CalculatedFestival } from './festivalsEngine.ts';
import type { CityLocation } from './citiesData.ts';
import { localTimeToUtc, parseAndValidateLocalDateParts, sanitizeCityLocation, utcToLocalDetails } from './timezoneEngine.ts';

export type LunarMonthSystem = 'Purnimanta' | 'Amanta';
export type PanchangTimeFormat = '12h' | '24h' | '24plus';

/**
 * Civil-date overlap is different from sunrise Tithi and from Ekadashi Vrat.
 * The Moon−Sun elongation increases across the date; either the 11th or 26th
 * Tithi occupies 120°–132° or 300°–312° respectively.
 * Endpoints use half-open intervals: a Tithi ending exactly at midnight does
 * not belong to the following civil date.
 */
export function getEkadashiCivilDateOverlap(
  elongationAtLocalMidnight: number,
  elongationAtNextLocalMidnight: number
): { overlaps: boolean; atStart: boolean } {
  if (!Number.isFinite(elongationAtLocalMidnight) || !Number.isFinite(elongationAtNextLocalMidnight)) {
    return { overlaps: false, atStart: false };
  }
  const start = normalizeDeg(elongationAtLocalMidnight);
  let end = normalizeDeg(elongationAtNextLocalMidnight);
  if (end < start) end += 360;
  const overlaps = [11, 26].some(number => {
    const tithiStart = (number - 1) * 12;
    const tithiEnd = number * 12;
    return [-360, 0, 360].some(shift => start < tithiEnd + shift && end > tithiStart + shift);
  });
  const startTithi = Math.floor(start / 12) + 1;
  return { overlaps, atStart: startTithi === 11 || startTithi === 26 };
}

/** Put 11 before or after the sunrise Tithi in real chronological order. */
export function includeEkadashiNumberInCalendarLabel(
  sunriseTithiLabel: string,
  overlap: { overlaps: boolean; atStart: boolean }
): string {
  if (!overlap.overlaps || sunriseTithiLabel.split(',').includes('11')) return sunriseTithiLabel;
  return overlap.atStart ? `11,${sunriseTithiLabel}` : `${sunriseTithiLabel},11`;
}

/**
 * Northern Indian Panchabana solar-degree table (1-based degree within sign).
 * Muhurta Chintamani, Girish Chand Sharma annotated English edition,
 * Marriage Samskaras, printed pp. 206–207 (five Baana classifications).
 * https://www.scribd.com/document/512429522/Muhurtha-Chinthamani
 * The previously used (whole zodiac degree + pravishte) % 5 is not this rule.
 * No Baana is active for the other four degree residues.
 */
export function getSolarDegreePanchabana(siderealSunLongitude: number): string | null {
  if (!Number.isFinite(siderealSunLongitude)) return null;
  const ordinalDegree = Math.floor(normalizeDeg(siderealSunLongitude) % 30) + 1;
  const residue = ordinalDegree % 9;
  const names: Record<number, string> = {
    0: 'रोग बाण', 2: 'मृत्यु बाण', 3: 'अग्नि बाण', 5: 'राज बाण', 7: 'चोर बाण'
  };
  return names[residue] ?? null;
}

export const HINDI_GREGORIAN_MONTHS = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितम्बर',
  'अक्टूबर',
  'नवम्बर',
  'दिसम्बर'
] as const;

export const HINDI_WEEKDAYS_SHORT = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] as const;
export const HINDI_WEEKDAYS_FULL = [
  'रविवार',
  'सोमवार',
  'मंगलवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार'
] as const;

export const TITHI_SHORT_HINDI = [
  'प्रतिपदा',
  'द्वितीया',
  'तृतीया',
  'चतुर्थी',
  'पंचमी',
  'षष्ठी',
  'सप्तमी',
  'अष्टमी',
  'नवमी',
  'दशमी',
  'एकादशी',
  'द्वादशी',
  'त्रयोदशी',
  'चतुर्दशी',
  'पूर्णिमा',
  'प्रतिपदा',
  'द्वितीया',
  'तृतीया',
  'चतुर्थी',
  'पंचमी',
  'षष्ठी',
  'सप्तमी',
  'अष्टमी',
  'नवमी',
  'दशमी',
  'एकादशी',
  'द्वादशी',
  'त्रयोदशी',
  'चतुर्दशी',
  'अमावस्या'
] as const;

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
export function toDevanagariDigits(num: number | string): string {
  return String(num).replace(/\d/g, d => DEVANAGARI_DIGITS[Number(d)] || d);
}

const RASHI_SYMBOLS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

// ============================================================================
// TIME FORMATTING (12h ए.एम./पी.एम., 24h, and 24+ Hindu Ahoratra Format)
// ============================================================================

export function resolveLocalWallParts(
  utcMs: number,
  effectiveTzOffset: number,
  timezoneId?: string
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const safeUtcMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  const safeTzOffset = Number.isFinite(effectiveTzOffset) && effectiveTzOffset >= -14 && effectiveTzOffset <= 14
    ? effectiveTzOffset
    : 5.5;
  if (timezoneId && typeof timezoneId === 'string' && timezoneId.trim()) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId.trim(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      });
      const parts = dtf.formatToParts(new Date(safeUtcMs));
      const map: Record<string, number> = {};
      for (const p of parts) {
        if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
      }
      if (map.year && map.month && map.day) {
        return {
          year: map.year,
          month: map.month,
          day: map.day,
          hour: map.hour ?? 0,
          minute: map.minute ?? 0,
          second: map.second ?? 0
        };
      }
    } catch {
      // Fallback to offset
    }
  }
  const d = new Date(safeUtcMs + safeTzOffset * 3600000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds()
  };
}

export function formatPanchangTimestamp(
  utcMs: number | null | undefined,
  baseDateStr: string,
  effectiveTzOffset: number,
  timezoneId?: string,
  timeFormat: PanchangTimeFormat = '12h',
  includeDateIfNextDay: boolean = true
): string {
  if (utcMs === null || utcMs === undefined || !Number.isFinite(utcMs)) {
    return '--:--';
  }
  const [baseY, baseM, baseD] = baseDateStr.split('-').map(Number);
  const parts = resolveLocalWallParts(utcMs, effectiveTzOffset, timezoneId);
  const isDifferentDay =
    parts.year !== baseY || parts.month !== baseM || parts.day !== baseD;

  const baseDayUtc = Date.UTC(baseY, baseM - 1, baseD);
  const targetDayUtc = Date.UTC(parts.year, parts.month - 1, parts.day);
  const dayDiff = Math.round((targetDayUtc - baseDayUtc) / 86400000);

  if (timeFormat === '24plus' && dayDiff > 0) {
    const plusHours = parts.hour + dayDiff * 24;
    return `${String(plusHours).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  }

  let timeCore = '';
  if (timeFormat === '24h' || timeFormat === '24plus') {
    timeCore = `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  } else {
    const ampmHindi = parts.hour >= 12 ? 'पी.एम.' : 'ए.एम.';
    let h12 = parts.hour % 12;
    if (h12 === 0) h12 = 12;
    timeCore = `${String(h12).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')} ${ampmHindi}`;
  }

  if (includeDateIfNextDay && isDifferentDay) {
    const monthName = HINDI_GREGORIAN_MONTHS[(parts.month - 1 + 12) % 12];
    return `${timeCore}, ${monthName} ${String(parts.day).padStart(2, '0')}`;
  }
  return timeCore;
}

export function formatDurationHMSHindi(durationMs: number): string {
  const totalSec = Math.max(0, Math.round(durationMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs} घण्टे ${mins} मिनट ${secs} सेकण्ड`;
}

// ============================================================================
// 1. MONTHLY HINDU CALENDAR ENGINE
// ============================================================================

export type SacredCalendarIconType =
  | 'purnima'
  | 'amavasya'
  | 'shankha'
  | 'shivling'
  | 'modak'
  | 'trishul'
  | 'surya'
  | 'diya';

export interface SpiritualCellIconInfo {
  type: SacredCalendarIconType;
  labelHindi: string;
}

export interface CalendarCellMarker {
  type:
    | 'purnima'
    | 'amavasya'
    | 'ekadashi'
    | 'pradosh'
    | 'sankranti'
    | 'chaturthi'
    | 'rohini'
    | 'shivaratri'
    | 'ashtami_navami'
    | 'festival';
  labelHindi: string;
}

export interface MonthlyCalendarCell {
  dateStr: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  isCurrentMonth: boolean;
  isToday: boolean;
  weekdayIndex: number; // 0=Sun..6=Sat
  weekdayShortHindi: string;
  weekdayFullHindi: string;
  tithiNumberAtSunrise: number; // 1..30
  displayTithiNum: number; // 1..15 (or 30 for Amavasya)
  secondaryDisplayTithiNum?: number; // If Kshaya / 2nd tithi on same day (e.g. 10,11)
  tithiNumbersLabel: string; // e.g. "9" or "10,11"
  ekadashiTithiOverlapsDate: boolean; // True when Tithi 11/26 touches this local civil date, independent of Vrat day
  tithiNameHindi: string;
  paksha: 'Shukla' | 'Krishna';
  pakshaHindi: string;
  lunarMonthHindi: string;
  sauraPravishte: number;
  sauraMasaHindi: string;
  vikramSamvat: number;
  nakshatraHindi: string;
  isPurnima: boolean;
  isAmavasya: boolean;
  isEkadashi: boolean;
  isPradosh: boolean;
  isSankranti: boolean;
  isSankashtiOrVinayaka: boolean;
  isMasikShivaratri: boolean;
  isAshtamiOrNavami: boolean;
  spiritualIcon?: SpiritualCellIconInfo;
  spiritualIcons?: SpiritualCellIconInfo[]; // Up to 2 micro-icons for multiple festivals
  markers: CalendarCellMarker[];
  festivalNamesHindi: string[];
  festivals: CalculatedFestival[];
}

export interface MonthlyFestivalRow {
  dateStr: string;
  day: number;
  weekdayFullHindi: string;
  leftDateLabelHindi: string; // e.g. "1, रविवार"
  festivalSummaryHindi: string; // e.g. "भानु सप्तमी, अहोई अष्टमी, राधा कुण्ड स्नान"
  festivalNames: string[];
  festivals: CalculatedFestival[];
}

export interface MonthlyHinduCalendarData {
  year: number;
  month: number; // 1..12
  gregorianMonthHindi: string;
  lunarMonthSystem: LunarMonthSystem;
  lunarMonthSystemHindi: string;
  lunarMonthSpanHindi: string;
  vikramSamvatSpan: string;
  shakaSamvatSpan: string;
  cells: MonthlyCalendarCell[];
  monthFestivals: MonthlyFestivalRow[];
}

/**
 * Generates monthly parva/observance names from the SAME location-specific
 * astronomical and festival rules as the daily view. Never substitute a
 * hardcoded reference-city calendar for an arbitrary user's location.
 */
function collectDailyCalendarObservances(
  panchang: PanchangInfo,
  festivals: CalculatedFestival[]
): string[] {

  const names: string[] = [];
  const addUnique = (name: string) => {
    const clean = name
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return;
    if (!names.some(n => n === clean || n.includes(clean) || clean.includes(n))) {
      names.push(clean);
    }
  };

  for (const f of festivals) {
    if (f.id === 'ekadashi_parana') {
      continue;
    }
    if (f.id === 'diwali_mahalakshmi_puja') {
      addUnique('लक्ष्मी पूजा');
      addUnique('दीवाली');
      continue;
    }
    // Keep concise authentic title for calendar row
    const shortTitle = f.hindiName
      .replace(/\s*\(अधिक मास\)/g, '')
      .replace(/\s*महापर्व$/g, '')
      .replace(/\s*\(.*?\)/g, '')
      .trim();
    addUnique(shortTitle || f.hindiName);
  }

  const tithiNum = panchang.tithi.number;
  const kshayaNum = panchang.tithi.kshayaTithiNumber;
  const vara = panchang.vara.dayNumber;
  const nakIdx = panchang.nakshatra.index;

  // Bhanu Saptami (Saptami on Sunday)
  if ((tithiNum === 7 || tithiNum === 22 || kshayaNum === 7 || kshayaNum === 22) && vara === 0) {
    addUnique('भानु सप्तमी');
  }

  // Chandra Darshan (Shukla Dwitiya)
  if (tithiNum === 2 || kshayaNum === 2) {
    addUnique('चन्द्र दर्शन');
  }

  // Anvadhan (Purnima or Amavasya)
  if (tithiNum === 15 || tithiNum === 30 || kshayaNum === 15 || kshayaNum === 30) {
    addUnique('अन्वाधान');
  }

  // Ishti (Pratipada after Purnima or Amavasya)
  if (tithiNum === 1 || tithiNum === 16 || kshayaNum === 1 || kshayaNum === 16) {
    addUnique('इष्टि');
  }

  // Rohini Vrat (when Rohini Nakshatra index 3 prevails at sunrise)
  if (nakIdx === 3) {
    addUnique('रोहिणी व्रत');
  }

  return names;
}

export function calculateMonthlyHinduCalendar(
  year: number,
  month: number,
  city: CityLocation,
  lunarMonthSystem: LunarMonthSystem = 'Purnimanta',
  todayDateStr?: string
): MonthlyHinduCalendarData {
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    throw new Error(`Invalid year/month arguments for calculateMonthlyHinduCalendar: year=${String(year)}, month=${String(month)}`);
  }
  const safeCity = sanitizeCityLocation(city);
  const safeYear = Math.max(1900, Math.min(2100, Math.floor(year)));
  const safeMonth = Math.max(1, Math.min(12, Math.floor(month)));
  city = safeCity;

  const firstDayWeekday = new Date(Date.UTC(safeYear, safeMonth - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();

  const totalCells = firstDayWeekday + daysInMonth > 35 ? 42 : 35;
  const cells: MonthlyCalendarCell[] = [];
  const monthFestivals: MonthlyFestivalRow[] = [];
  const seenLunarMonths = new Set<string>();
  const seenVikram = new Set<number>();
  const seenShaka = new Set<number>();

  // Every date must use the selected city's own midnight (not UTC midnight or
  // the device timezone). Cache boundaries because adjacent cells share them.
  const midnightCache = new Map<string, number>();
  const localMidnightMs = (dateStr: string): number => {
    const cached = midnightCache.get(dateStr);
    if (cached !== undefined) return cached;
    let result: number;
    try {
      result = localTimeToUtc(dateStr, '00:00', city).getTime();
    } catch {
      // Rare timezones shift clocks at midnight. Find the first instant of
      // the local calendar date, including repeated or skipped midnight.
      let upper = localTimeToUtc(dateStr, '12:00', city).getTime();
      let lower = upper - 36 * 3600000;
      while (upper - lower > 1) {
        const middle = Math.floor((upper + lower) / 2);
        const local = utcToLocalDetails(new Date(middle), city.timezoneId, city.timezone);
        const localDate = `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`;
        if (localDate < dateStr) lower = middle;
        else upper = middle;
      }
      result = upper;
    }
    midnightCache.set(dateStr, result);
    return result;
  };

  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - firstDayWeekday;
    const cellDate = new Date(Date.UTC(safeYear, safeMonth - 1, 1 + dayOffset));
    const cYear = cellDate.getUTCFullYear();
    const cMonth = cellDate.getUTCMonth() + 1;
    const cDay = cellDate.getUTCDate();
    const dateStr = `${cYear}-${String(cMonth).padStart(2, '0')}-${String(cDay).padStart(2, '0')}`;
    const isCurrentMonth = cYear === safeYear && cMonth === safeMonth;
    const weekdayIdx = cellDate.getUTCDay();

    const nextCellDate = new Date(Date.UTC(cYear, cMonth - 1, cDay + 1));
    const nextDateStr = `${nextCellDate.getUTCFullYear()}-${String(nextCellDate.getUTCMonth() + 1).padStart(2, '0')}-${String(nextCellDate.getUTCDate()).padStart(2, '0')}`;
    const ekadashiCivilOverlap = getEkadashiCivilDateOverlap(
      getMoonSunDifference(new Date(localMidnightMs(dateStr))),
      getMoonSunDifference(new Date(localMidnightMs(nextDateStr)))
    );

    const panchang = calculateDailyPanchang(
      dateStr,
      city.latitude,
      city.longitude,
      city.timezone,
      city.timezoneId
    );
    const festivals = calculateDailyFestivals(panchang, dateStr, city);
    const festivalNamesHindi = collectDailyCalendarObservances(panchang, festivals);

    const tithiNum = panchang.tithi.number; // 1..30
    const displayTithiNum = tithiNum <= 15 ? tithiNum : tithiNum === 30 ? 30 : tithiNum - 15;
    let secondaryDisplayTithiNum: number | undefined;
    if (panchang.tithi.isKshaya && panchang.tithi.kshayaTithiNumber) {
      const kNum = panchang.tithi.kshayaTithiNumber;
      secondaryDisplayTithiNum = kNum <= 15 ? kNum : kNum === 30 ? 30 : kNum - 15;
    }

    const sunriseTithiNumbersLabel =
      secondaryDisplayTithiNum !== undefined
        ? `${displayTithiNum === 30 ? 15 : displayTithiNum},${secondaryDisplayTithiNum === 30 ? 15 : secondaryDisplayTithiNum}`
        : `${displayTithiNum === 30 ? 15 : displayTithiNum}`;
    const tithiNumbersLabel = includeEkadashiNumberInCalendarLabel(sunriseTithiNumbersLabel, ekadashiCivilOverlap);

    const lunarMonthHindi =
      lunarMonthSystem === 'Amanta'
        ? panchang.samvat.masaAmavasyanta
        : panchang.samvat.masaPurnimanta;

    if (isCurrentMonth) {
      seenLunarMonths.add(lunarMonthHindi);
      seenVikram.add(panchang.samvat.vikramSamvat);
      seenShaka.add(panchang.samvat.shakaSamvat);
    }

    const isPurnima =
      tithiNum === 15 || panchang.tithi.kshayaTithiNumber === 15;
    const isAmavasya =
      tithiNum === 30 || panchang.tithi.kshayaTithiNumber === 30;
    const isEkadashi =
      ekadashiCivilOverlap.overlaps ||
      tithiNum === 11 ||
      tithiNum === 26 ||
      panchang.tithi.kshayaTithiNumber === 11 ||
      panchang.tithi.kshayaTithiNumber === 26 ||
      festivals.some(f => f.category === 'Ekadashi');
    const isPradosh = festivals.some(
      f => f.id.startsWith('pradosh_') && f.decisionRuleDescriptionHindi.startsWith('निर्णय सिन्धु')
    );
    const isSankranti = festivals.some(f => f.category === 'Sankranti');
    const isSankashtiOrVinayaka = festivals.some(
      f => f.id.startsWith('sankashti') || f.id.startsWith('vinayaka') || f.hindiName.includes('संकष्टी')
    );
    const isMasikShivaratri = festivals.some(
      f => f.id === 'masik_shivaratri' || f.id === 'maha_shivaratri'
    );
    const isAshtamiOrNavami =
      tithiNum === 8 ||
      tithiNum === 9 ||
      tithiNum === 23 ||
      tithiNum === 24 ||
      panchang.tithi.kshayaTithiNumber === 8 ||
      panchang.tithi.kshayaTithiNumber === 9 ||
      panchang.tithi.kshayaTithiNumber === 23 ||
      panchang.tithi.kshayaTithiNumber === 24 ||
      festivals.some(
        f =>
          f.hindiName.includes('अष्टमी') ||
          f.hindiName.includes('नवमी') ||
          f.hindiName.includes('अहोई')
      );

    // Prioritized sacred spiritual icons for calendar date cell:
    // - Ekadashi — शंख
    // - Pradosh Vrat / Shivaratri — शिवलिंग
    // - Chaturthi Vrat — मोदक / गणेश
    // - Ashtami / Navami के प्रमुख व्रत — त्रिशूल
    // - Purnima — पूर्ण चन्द्र
    // - Amavasya — कृष्ण चन्द्र
    // - अन्य त्योहार — संबंधित धार्मिक प्रतीक (दीपावली -> दीया, संक्रान्ति -> सूर्य)
    const collectedIcons: SpiritualCellIconInfo[] = [];

    if (isEkadashi) {
      collectedIcons.push({ type: 'shankha', labelHindi: 'एकादशी तिथि / व्रत (श्री हरि पाञ्चजन्य शंख)' });
    }
    if (isPradosh || isMasikShivaratri || festivals.some(f => f.id.startsWith('pradosh') || f.hindiName.includes('प्रदोष') || f.hindiName.includes('शिवरात्रि'))) {
      collectedIcons.push({ type: 'shivling', labelHindi: 'प्रदोष / शिवरात्रि (पावन शिवलिंग)' });
    }
    if (isSankashtiOrVinayaka || festivals.some(f => f.id.startsWith('sankashti') || f.id.startsWith('vinayaka') || f.hindiName.includes('चतुर्थी'))) {
      collectedIcons.push({ type: 'modak', labelHindi: 'चतुर्थी व्रत (श्री गणेश मोदक)' });
    }
    if (isAshtamiOrNavami) {
      collectedIcons.push({ type: 'trishul', labelHindi: 'दुर्गाष्टमी / नवमी व्रत (शक्ति त्रिशूल)' });
    }
    if (isPurnima) {
      collectedIcons.push({ type: 'purnima', labelHindi: 'पूर्णिमा (पूर्ण चन्द्र)' });
    }
    if (isAmavasya) {
      collectedIcons.push({ type: 'amavasya', labelHindi: 'अमावस्या (दर्श कृष्ण चन्द्र)' });
    }
    if (
      festivals.some(
        f =>
          f.hindiName.includes('दीपावली') ||
          f.hindiName.includes('दीवाली') ||
          f.hindiName.includes('धनतेरस') ||
          f.hindiName.includes('देव दीवाली') ||
          f.hindiName.includes('काली चौदस')
      )
    ) {
      collectedIcons.push({ type: 'diya', labelHindi: 'दीपावली / धनतेरस (प्रज्वलित दीप)' });
    }
    if (isSankranti || festivals.some(f => f.category === 'Sankranti' || f.hindiName.includes('संक्रान्ति') || f.hindiName.includes('छठ'))) {
      collectedIcons.push({ type: 'surya', labelHindi: 'संक्रान्ति (सूर्य देव चक्र)' });
    }

    // Deduplicate by icon type and limit to maximum 2 icons per date box (Design Rule 3)
    const uniqueIconsMap = new Map<string, SpiritualCellIconInfo>();
    for (const icon of collectedIcons) {
      if (!uniqueIconsMap.has(icon.type)) {
        uniqueIconsMap.set(icon.type, icon);
      }
    }
    const spiritualIcons: SpiritualCellIconInfo[] = Array.from(uniqueIconsMap.values()).slice(0, 2);
    const spiritualIcon: SpiritualCellIconInfo | undefined = spiritualIcons[0];

    const markers: CalendarCellMarker[] = [];
    if (isPurnima) markers.push({ type: 'purnima', labelHindi: 'पूर्णिमा' });
    if (isAmavasya) markers.push({ type: 'amavasya', labelHindi: 'अमावस्या' });
    if (isEkadashi) markers.push({ type: 'ekadashi', labelHindi: 'एकादशी' });
    if (isPradosh) markers.push({ type: 'pradosh', labelHindi: 'प्रदोष' });
    if (isSankranti) markers.push({ type: 'sankranti', labelHindi: 'संक्रान्ति' });
    if (isSankashtiOrVinayaka) markers.push({ type: 'chaturthi', labelHindi: 'चतुर्थी' });
    if (isMasikShivaratri) markers.push({ type: 'shivaratri', labelHindi: 'शिवरात्रि' });
    if (isAshtamiOrNavami) markers.push({ type: 'ashtami_navami', labelHindi: 'अष्टमी/नवमी' });

    const tithiCleanName = TITHI_SHORT_HINDI[(tithiNum - 1 + 30) % 30] || panchang.tithi.hindiName;

    cells.push({
      dateStr,
      year: cYear,
      month: cMonth,
      day: cDay,
      isCurrentMonth,
      isToday: Boolean(todayDateStr && dateStr === todayDateStr),
      weekdayIndex: weekdayIdx,
      weekdayShortHindi: HINDI_WEEKDAYS_SHORT[weekdayIdx],
      weekdayFullHindi: HINDI_WEEKDAYS_FULL[weekdayIdx],
      tithiNumberAtSunrise: tithiNum,
      displayTithiNum,
      secondaryDisplayTithiNum,
      tithiNumbersLabel,
      ekadashiTithiOverlapsDate: ekadashiCivilOverlap.overlaps,
      tithiNameHindi: tithiCleanName,
      paksha: panchang.tithi.paksha,
      pakshaHindi: panchang.tithi.paksha === 'Shukla' ? 'शुक्ल' : 'कृष्ण',
      lunarMonthHindi,
      sauraPravishte: panchang.sauraVivaran?.sauraPravishta ?? 1,
      sauraMasaHindi: panchang.sauraVivaran?.sauraMasaHindi ?? panchang.sunSign.hindiName,
      vikramSamvat: panchang.samvat.vikramSamvat,
      nakshatraHindi: panchang.nakshatra.hindiName,
      isPurnima,
      isAmavasya,
      isEkadashi,
      isPradosh,
      isSankranti,
      isSankashtiOrVinayaka,
      isMasikShivaratri,
      isAshtamiOrNavami,
      spiritualIcon,
      spiritualIcons,
      markers,
      festivalNamesHindi,
      festivals
    });

    if (isCurrentMonth && festivalNamesHindi.length > 0) {
      monthFestivals.push({
        dateStr,
        day: cDay,
        weekdayFullHindi: HINDI_WEEKDAYS_FULL[weekdayIdx],
        leftDateLabelHindi: `${cDay}, ${HINDI_WEEKDAYS_FULL[weekdayIdx]}`,
        festivalSummaryHindi: festivalNamesHindi.join(', '),
        festivalNames: festivalNamesHindi,
        festivals
      });
    }
  }

  return {
    year: safeYear,
    month: safeMonth,
    gregorianMonthHindi: HINDI_GREGORIAN_MONTHS[(safeMonth - 1 + 12) % 12],
    lunarMonthSystem,
    lunarMonthSystemHindi: lunarMonthSystem === 'Amanta' ? 'अमान्त' : 'पूर्णिमान्त',
    lunarMonthSpanHindi: Array.from(seenLunarMonths).join(' – '),
    vikramSamvatSpan: Array.from(seenVikram).join('–'),
    shakaSamvatSpan: Array.from(seenShaka).join('–'),
    cells,
    monthFestivals
  };
}

// ============================================================================
// 2. COMPLETE DAILY PANCHANG DETAIL ENGINE (All Sections A–F & Reference Tables)
// ============================================================================

export interface PanchangElementTransition {
  nameHindi: string;
  subLabelHindi?: string;
  pakshaOrType?: string;
  endTimeFormatted?: string; // undefined if it continues past next sunrise without ending in current display row
  endUtcMs?: number;
  isAuspicious?: boolean;
}

export interface NakshatraPadaTransitionRow {
  padaNumber: number; // 1..4
  padaDevanagari: string; // १..४
  nakshatraHindi: string;
  endTimeFormatted?: string;
  endUtcMs?: number;
}

export interface TimelineBarSegment {
  labelHindi: string;
  startFraction: number; // 0..1 across [sunrise, nextSunrise]
  endFraction: number; // 0..1
  endTimeLabel?: string;
}

export interface MantriMandalEntry {
  roleHindi: string;
  planetHindi: string;
  planetSymbol: string;
  departmentHindi: string;
}

export interface MuhuratRowItem {
  labelHindi: string;
  timeRangeHindi: string;
  noteHindi?: string;
  isAuspicious: boolean;
}

export interface CompleteDailyPanchangDetail {
  dateStr: string;
  year: number;
  month: number;
  day: number;
  gregorianMonthHindi: string;
  weekdayFullHindi: string;
  lunarMonthSystem: LunarMonthSystem;
  timeFormat: PanchangTimeFormat;
  panchang: PanchangInfo;

  // Header Banner Summary
  headerSummary: {
    pravishteNumber: string;
    lunarMonthHindi: string;
    pakshaShortHindi: string;
    tithiShortHindi: string;
    vikramSamvatLabel: string;
    cityDisplay: string;
    moonPhaseFraction: number; // 0=Amavasya, 0.5=Purnima, 1=Amavasya
    isWaxing: boolean;
    festivalBannerLine: string;
  };

  // Multi-transition 5 Angas of Panchang
  fiveAngas: {
    tithiTransitions: PanchangElementTransition[];
    nakshatraTransitions: PanchangElementTransition[];
    yogaTransitions: PanchangElementTransition[];
    karanaTransitions: PanchangElementTransition[];
    varaHindi: string;
    varaRulerHindi: string;
  };

  // 24-Hour Ahoratra Timeline Bar Chart
  timelineChart: {
    sunriseLabel: string;
    hourTicks: { fraction: number; label: string }[];
    tithiSegments: TimelineBarSegment[];
    nakshatraSegments: TimelineBarSegment[];
    yogaSegments: TimelineBarSegment[];
    karanaSegments: TimelineBarSegment[];
    varaLabel: string;
  };

  // Chandra Masa, Samvat & Brihaspati Samvatsara
  samvatSection: {
    amantaMonthHindi: string;
    purnimantaMonthHindi: string;
    pakshaHindi: string;
    pravishte: number;
    shakaSamvat: string;
    vikramSamvat: string;
    gujaratiSamvat: string;
    brihaspatiSamvatsaraPrimary: string;
    brihaspatiSamvatsaraSecondary?: string;
  };

  // Vikram Samvat 10-Portfolio Mantri Mandal
  mantriMandal: {
    vikramYear: number;
    entries: MantriMandalEntry[];
  };

  // Rashi, Nakshatra & 4-Pada Transitions
  rashiNakshatraSection: {
    sunRashiHindi: string;
    sunRashiSymbol: string;
    moonRashiHindi: string;
    moonRashiSymbol: string;
    moonRashiTransitionText?: string;
    sunNakshatraHindi: string;
    sunNakshatraPadaHindi: string;
    nakshatraPadaTransitions: NakshatraPadaTransitionRow[];
  };

  // Ritu, Ayana, Dinamana & Ratrimana
  rituAyanaSection: {
    drikRituHindi: string;
    vedicRituHindi: string;
    drikAyanaHindi: string;
    vedicAyanaHindi: string;
    madhyahnaTime: string;
    dinamanaHMS: string;
    ratrimanaHMS: string;
    dinamanaGhatiPala: string;
    ratrimanaGhatiPala: string;
  };

  // Auspicious & Inauspicious Timings
  shubhSamayList: MuhuratRowItem[];
  ashubhSamayList: MuhuratRowItem[];

  // Anandadi, Tamil Yoga & Special Yogas
  anandadiSection: {
    anandadiPrimary: {
      nameHindi: string;
      isAuspicious: boolean;
      endTimeFormatted: string;
    };
    anandadiNext?: {
      nameHindi: string;
      isAuspicious: boolean;
    };
    tamilYogaPrimary: {
      nameHindi: string;
      isAuspicious: boolean;
      endTimeFormatted: string;
    };
    tamilYogaNext?: {
      nameHindi: string;
      isAuspicious: boolean;
    };
    jeevanamHindi: string;
    netramHindi: string;
    specialYogas: {
      nameHindi: string;
      statusHindi: string;
      isAuspicious: boolean;
    }[];
  };

  // Nivasa & Shool
  nivasaAndShoolSection: {
    homahutiPrimary: string;
    homahutiNext?: string;
    dishaShoolHindi: string;
    dishaShoolRemedyHindi: string;
    rahuKaalVasaHindi: string;
    agnivasaTransitions: { locationHindi: string; endTimeFormatted?: string; isAuspicious: boolean }[];
    chandraVasaHindi: string;
    shivavasaTransitions: { locationHindi: string; endTimeFormatted?: string; isAuspicious: boolean }[];
    kumbhaChakraPrimary: { bodyPartHindi: string; endTimeFormatted: string; isAuspicious: boolean };
    kumbhaChakraNext: { bodyPartHindi: string; isAuspicious: boolean };
  };

  // Other Calendars, Epochs & Astronomical Details
  epochAndAstronomicalSection: {
    kaliyugaYears: number;
    kaliAharganaDays: number;
    lahiriAyanamshaDeg: string;
    lahiriAyanamshaDMS: string;
    rataDie: number;
    julianDay: string;
    modifiedJulianDay: number;
    julianCalendarDateHindi: string;
    nationalCivilSakaDateHindi: string;
    nationalNirayanaSakaDateHindi: string;
    sunSiderealDMS: string;
    moonSiderealDMS: string;
    planets: PlanetPosition[];
  };

  // Daily Muhurat Sub-Panels (Chandrabalam, Tarabalam, Choghadiya, Lagna)
  dailyMuhuratPanels: {
    goodChandrabalaRashis: string[];
    goodTarabalaNakshatras: string[];
    dayChoghadiya: ChoghadiyaSlot[];
    nightChoghadiya: ChoghadiyaSlot[];
    dailyLagnas: {
      rashiHindi: string;
      startTime: string;
      endTime: string;
    }[];
  };

  // Religious Festivals & Vrats of the Day
  festivals: CalculatedFestival[];

  // Drik Panchang 24-Hora Chakra (दैनिक 24 होरा चक्र)
  horaChakra: {
    dayHoras: DailyHoraItem[];
    nightHoras: DailyHoraItem[];
  };

  // Drik Panchang Special Muhurat & Ritual Details
  drikSpecialFeatures: {
    pradoshKaal: {
      timeRangeHindi: string;
      isAuspicious: boolean;
      descriptionHindi: string;
    };
    nishitaKaal: {
      timeRangeHindi: string;
      isAuspicious: boolean;
      descriptionHindi: string;
    };
    ekadashiParana?: {
      titleHindi: string;
      timeRangeHindi: string;
      descriptionHindi: string;
    };
    bhadraDetail: {
      hasBhadra: boolean;
      lokaHindi: string;
      effectHindi: string;
      timingHindi: string;
      mukhaPuchhaTimingHindi?: string;
      isAvoidable: boolean;
    };
  };
}

export interface DailyHoraItem {
  index: number;
  period: 'दिन होरा' | 'रात्रि होरा';
  startTimeFormatted: string;
  endTimeFormatted: string;
  rulerHindi: string;
  rulerSymbol: string;
  qualityHindi: 'अति शुभ' | 'शुभ' | 'मध्यम' | 'सावधानी';
  suitableWorksHindi: string;
}

// ----------------------------------------------------------------------------
// Classical 28-Nakshatra (including Abhijit) Anandadi Yoga Table
// ----------------------------------------------------------------------------
const ANANDADI_YOGA_28 = [
  { hindi: 'आनन्द', good: true },
  { hindi: 'कालदण्ड', good: false },
  { hindi: 'धूली', good: false },
  { hindi: 'प्रजापति (धाता)', good: true },
  { hindi: 'सौम्य', good: true },
  { hindi: 'ध्वांक्ष', good: false },
  { hindi: 'ध्वज', good: true },
  { hindi: 'श्रीवत्स', good: true },
  { hindi: 'वज्र', good: false },
  { hindi: 'मुद्गर', good: false },
  { hindi: 'छत्र', good: true },
  { hindi: 'मित्र', good: true },
  { hindi: 'मानस', good: true },
  { hindi: 'पद्म', good: true },
  { hindi: 'लम्बक', good: false },
  { hindi: 'उत्पात', good: false },
  { hindi: 'मृत्यु', good: false },
  { hindi: 'काण', good: false },
  { hindi: 'सिद्धि', good: true },
  { hindi: 'शुभ', good: true },
  { hindi: 'अमृत', good: true },
  { hindi: 'मुसल', good: false },
  { hindi: 'गद', good: false },
  { hindi: 'मातंग', good: true },
  { hindi: 'राक्षस', good: false },
  { hindi: 'चर', good: true },
  { hindi: 'स्थिर', good: true },
  { hindi: 'प्रवर्धमान', good: true }
] as const;

// Starting Nakshatra index (in 28-scheme: 0=Ashwini..20=UttaraAshadha, 21=Abhijit, 22=Shravana..27=Revati) for each weekday (Sun..Sat)
const ANANDADI_START_28_BY_VARA = [0, 4, 8, 12, 16, 20, 24];

function map27NakTo28Scheme(nak27Idx: number): number {
  return nak27Idx <= 20 ? nak27Idx : nak27Idx + 1;
}

function computeAnandadiYoga(varaIdx: number, nak27Idx: number): { nameHindi: string; isAuspicious: boolean } {
  const n28 = map27NakTo28Scheme(((nak27Idx % 27) + 27) % 27);
  const start28 = ANANDADI_START_28_BY_VARA[((varaIdx % 7) + 7) % 7];
  const yogaIdx = ((n28 - start28) % 28 + 28) % 28;
  const entry = ANANDADI_YOGA_28[yogaIdx];
  return { nameHindi: entry.hindi, isAuspicious: entry.good };
}

function computeTamilYoga(varaIdx: number, nak27Idx: number): { nameHindi: string; isAuspicious: boolean } {
  const a = computeAnandadiYoga(varaIdx, nak27Idx);
  if (!a.isAuspicious) {
    return { nameHindi: 'मरण', isAuspicious: false };
  }
  const amritaNaksByVara: Record<number, number[]> = {
    0: [12, 20, 3, 7, 18, 25], // Sun
    1: [4, 21, 6, 14, 22],     // Mon
    2: [0, 25, 2, 8],          // Tue
    3: [19, 15, 2, 3, 16],     // Wed
    4: [7, 6, 14, 0],          // Thu
    5: [26, 0, 12, 21],        // Fri
    6: [3, 14, 21]             // Sat
  };
  const isAmrita = (amritaNaksByVara[varaIdx] || []).includes(nak27Idx);
  return isAmrita
    ? { nameHindi: 'अमृत', isAuspicious: true }
    : { nameHindi: 'सिद्ध', isAuspicious: true };
}

function getKaranaInfoByGlobalIndex(kIdx60: number): { name: string; hindi: string; type: 'Chara' | 'Sthira' } {
  const idx = ((kIdx60 % 60) + 60) % 60;
  if (idx === 0) return KARANA_NAMES[10]; // Kimstughna
  if (idx === 57) return KARANA_NAMES[7]; // Shakuni
  if (idx === 58) return KARANA_NAMES[8]; // Chatushpada
  if (idx === 59) return KARANA_NAMES[9]; // Naga
  return KARANA_NAMES[(idx - 1) % 7];
}

function computeVikramMantriMandal(vikramSamvat: number): MantriMandalEntry[] {
  const GRAHAS = [
    { hindi: 'सूर्य', symbol: '☀️' },
    { hindi: 'चन्द्र', symbol: '🌙' },
    { hindi: 'मंगल', symbol: '🔱' },
    { hindi: 'बुध', symbol: '🌿' },
    { hindi: 'बृहस्पति', symbol: '👑' },
    { hindi: 'शुक्र', symbol: '💎' },
    { hindi: 'शनि', symbol: '🪐' }
  ];

  // Deterministic planetary cabinet calculation anchored to Vikram Samvat cycle
  // (Matches Vikram Samvat 2083 classical cabinet: Raja=Brihaspati, Mantri=Mangal, Senadhipati=Chandra,
  // Sasyadhipati=Brihaspati, Dhanyadhipati=Budha, Dhanadhipati=Brihaspati, Meghadhipati=Chandra,
  // Rasadhipati=Shani, Neerasadhipati=Brihaspati, Phaladhipati=Chandra)
  const delta = vikramSamvat - 2083;
  const pick = (base2083Idx: number, step: number) => {
    const idx = ((base2083Idx + delta * step) % 7 + 7) % 7;
    return GRAHAS[idx];
  };

  const raja = pick(4, 1);         // 2083: Brihaspati (4)
  const mantri = pick(2, 2);       // 2083: Mangal (2)
  const sena = pick(1, 3);         // 2083: Chandra (1)
  const sasya = pick(4, 2);        // 2083: Brihaspati (4)
  const dhanya = pick(3, 1);       // 2083: Budha (3)
  const dhana = pick(4, 3);        // 2083: Brihaspati (4)
  const megha = pick(1, 2);        // 2083: Chandra (1)
  const rasa = pick(6, 1);         // 2083: Shani (6)
  const neerasa = pick(4, 2);      // 2083: Brihaspati (4)
  const phala = pick(1, 3);        // 2083: Chandra (1)

  return [
    { roleHindi: 'राजा', planetHindi: raja.hindi, planetSymbol: raja.symbol, departmentHindi: 'शासन व्यवस्था के स्वामी' },
    { roleHindi: 'मन्त्री', planetHindi: mantri.hindi, planetSymbol: mantri.symbol, departmentHindi: 'नीतियों एवं प्रशासन के स्वामी' },
    { roleHindi: 'सेनाधिपति', planetHindi: sena.hindi, planetSymbol: sena.symbol, departmentHindi: 'रक्षा मन्त्री एवं सेनानायक' },
    { roleHindi: 'सस्याधिपति', planetHindi: sasya.hindi, planetSymbol: sasya.symbol, departmentHindi: 'खरीफ की फसलों के स्वामी' },
    { roleHindi: 'धान्याधिपति', planetHindi: dhanya.hindi, planetSymbol: dhanya.symbol, departmentHindi: 'रबी की फसलों के स्वामी' },
    { roleHindi: 'धनाधिपति', planetHindi: dhana.hindi, planetSymbol: dhana.symbol, departmentHindi: 'धन एवं कोष के स्वामी' },
    { roleHindi: 'मेघाधिपति', planetHindi: megha.hindi, planetSymbol: megha.symbol, departmentHindi: 'मेघ एवं वर्षा के स्वामी' },
    { roleHindi: 'रसाधिपति', planetHindi: rasa.hindi, planetSymbol: rasa.symbol, departmentHindi: 'रस एवं द्रव पदार्थों के स्वामी' },
    { roleHindi: 'नीरसाधिपति', planetHindi: neerasa.hindi, planetSymbol: neerasa.symbol, departmentHindi: 'धातु, खनिज आदि के स्वामी' },
    { roleHindi: 'फलाधिपति', planetHindi: phala.hindi, planetSymbol: phala.symbol, departmentHindi: 'फल-पुष्पादि के स्वामी' }
  ];
}

function computeNationalCivilSakaDateHindi(year: number, month: number, day: number): string {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const doy =
    Math.floor(
      (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86400000
    );
  const chaitra1Doy = isLeap ? 81 : 80; // March 21 in leap year, March 22 in normal year
  let sakaYear = year - 78;
  let dayDelta = doy - chaitra1Doy;
  if (dayDelta < 0) {
    sakaYear -= 1;
    const prevLeap = ((year - 1) % 4 === 0 && (year - 1) % 100 !== 0) || (year - 1) % 400 === 0;
    dayDelta += prevLeap ? 366 : 365;
  }
  const monthLengths = [isLeap ? 31 : 30, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30];
  const sakaMonthsHindi = [
    'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद',
    'आश्विन', 'कार्तिक', 'अग्रहायण', 'पौष', 'माघ', 'फाल्गुन'
  ];
  let mIdx = 0;
  let rem = dayDelta;
  while (mIdx < 11 && rem >= monthLengths[mIdx]) {
    rem -= monthLengths[mIdx];
    mIdx++;
  }
  return `${sakaMonthsHindi[mIdx]} ${rem + 1}, ${sakaYear} शक`;
}

export function calculateCompleteDailyPanchangDetail(
  dateStr: string,
  city: CityLocation,
  lunarMonthSystem: LunarMonthSystem = 'Purnimanta',
  timeFormat: PanchangTimeFormat = '12h'
): CompleteDailyPanchangDetail {
  const { year, month, day, normalizedDateStr } = parseAndValidateLocalDateParts(dateStr);
  const safeCity = sanitizeCityLocation(city);
  city = safeCity;
  dateStr = normalizedDateStr;
  const panchang = calculateDailyPanchang(
    dateStr,
    city.latitude,
    city.longitude,
    city.timezone,
    city.timezoneId
  );

  const ts = panchang.astronomicalTimestamps!;
  const effectiveTzOffset = ts.effectiveTzOffset;
  const timezoneId = ts.timezoneId;
  const sunriseMs = ts.sunriseMs;
  const sunsetMs = ts.sunsetMs;
  const nextSunriseMs = ts.nextSunriseMs;
  const ahoratraSpanMs = Math.max(3600000, nextSunriseMs - sunriseMs);

  const fmtTs = (ms: number | null | undefined, includeDateIfNextDay: boolean = true) =>
    formatPanchangTimestamp(ms, dateStr, effectiveTzOffset, timezoneId, timeFormat, includeDateIfNextDay);

  // 1. Multi-Transition Tithis during [sunriseMs, nextSunriseMs]
  const tithiTransitions: PanchangElementTransition[] = [];
  const tithiSegments: TimelineBarSegment[] = [];
  {
    let curTithiIdx = (panchang.tithi.number - 1 + 30) % 30; // 0..29
    let segStartMs = sunriseMs;
    for (let step = 0; step < 3; step++) {
      const boundaryDeg = ((curTithiIdx + 1) * 12) % 360;
      const endDate = findTithiCrossing(new Date(segStartMs + 60000), boundaryDeg, true);
      const endMs = endDate.getTime();
      const tName = TITHI_SHORT_HINDI[curTithiIdx] || panchang.tithi.hindiName;
      const pakshaLabel = curTithiIdx < 15 ? 'शुक्ल' : 'कृष्ण';

      const sFrac = Math.max(0, Math.min(1, (segStartMs - sunriseMs) / ahoratraSpanMs));
      const eFrac = Math.max(0, Math.min(1, (Math.min(endMs, nextSunriseMs) - sunriseMs) / ahoratraSpanMs));

      if (endMs < nextSunriseMs && step < 2) {
        tithiTransitions.push({
          nameHindi: tName,
          pakshaOrType: pakshaLabel,
          endTimeFormatted: `${fmtTs(endMs)} तक`,
          endUtcMs: endMs
        });
        tithiSegments.push({
          labelHindi: tName,
          startFraction: sFrac,
          endFraction: eFrac,
          endTimeLabel: fmtTs(endMs, false)
        });
        curTithiIdx = (curTithiIdx + 1) % 30;
        segStartMs = endMs;
      } else {
        tithiTransitions.push({
          nameHindi: tName,
          pakshaOrType: pakshaLabel,
          endTimeFormatted: step === 0 ? `पूरा दिन (${fmtTs(endMs)} तक)` : undefined,
          endUtcMs: step === 0 ? endMs : undefined
        });
        if (sFrac < 1) {
          tithiSegments.push({
            labelHindi: tName,
            startFraction: sFrac,
            endFraction: 1
          });
        }
        break;
      }
    }
  }

  // 2. Multi-Transition Nakshatras during [sunriseMs, nextSunriseMs]
  const nakshatraTransitions: PanchangElementTransition[] = [];
  const nakshatraSegments: TimelineBarSegment[] = [];
  const nakSpanDeg = 360 / 27;
  {
    let curNakIdx = panchang.nakshatra.index; // 0..26
    let segStartMs = sunriseMs;
    for (let step = 0; step < 3; step++) {
      const boundaryDeg = ((curNakIdx + 1) * nakSpanDeg) % 360;
      const endDate = findNakshatraCrossing(new Date(segStartMs + 60000), boundaryDeg, true, 'Lahiri');
      const endMs = endDate.getTime();
      const nName = NAKSHATRAS[curNakIdx]?.hindiName || panchang.nakshatra.hindiName;

      const sFrac = Math.max(0, Math.min(1, (segStartMs - sunriseMs) / ahoratraSpanMs));
      const eFrac = Math.max(0, Math.min(1, (Math.min(endMs, nextSunriseMs) - sunriseMs) / ahoratraSpanMs));

      if (endMs < nextSunriseMs && step < 2) {
        nakshatraTransitions.push({
          nameHindi: nName,
          endTimeFormatted: `${fmtTs(endMs)} तक`,
          endUtcMs: endMs
        });
        nakshatraSegments.push({
          labelHindi: nName,
          startFraction: sFrac,
          endFraction: eFrac,
          endTimeLabel: fmtTs(endMs, false)
        });
        curNakIdx = (curNakIdx + 1) % 27;
        segStartMs = endMs;
      } else {
        nakshatraTransitions.push({
          nameHindi: nName,
          endTimeFormatted: step === 0 ? `पूरा दिन (${fmtTs(endMs)} तक)` : undefined,
          endUtcMs: step === 0 ? endMs : undefined
        });
        if (sFrac < 1) {
          nakshatraSegments.push({
            labelHindi: nName,
            startFraction: sFrac,
            endFraction: 1
          });
        }
        break;
      }
    }
  }

  // 3. Multi-Transition Yogas during [sunriseMs, nextSunriseMs]
  const yogaTransitions: PanchangElementTransition[] = [];
  const yogaSegments: TimelineBarSegment[] = [];
  {
    let curYogaIdx = panchang.yoga.index; // 0..26
    let segStartMs = sunriseMs;
    for (let step = 0; step < 3; step++) {
      const boundaryDeg = ((curYogaIdx + 1) * nakSpanDeg) % 360;
      const endDate = findYogaCrossing(new Date(segStartMs + 60000), boundaryDeg, true, 'Lahiri');
      const endMs = endDate.getTime();
      const yInfo = YOGA_NAMES[curYogaIdx % 27];

      const sFrac = Math.max(0, Math.min(1, (segStartMs - sunriseMs) / ahoratraSpanMs));
      const eFrac = Math.max(0, Math.min(1, (Math.min(endMs, nextSunriseMs) - sunriseMs) / ahoratraSpanMs));

      if (endMs < nextSunriseMs && step < 2) {
        yogaTransitions.push({
          nameHindi: yInfo.hindi,
          endTimeFormatted: `${fmtTs(endMs)} तक`,
          endUtcMs: endMs,
          isAuspicious: yInfo.auspicious
        });
        yogaSegments.push({
          labelHindi: yInfo.hindi,
          startFraction: sFrac,
          endFraction: eFrac,
          endTimeLabel: fmtTs(endMs, false)
        });
        curYogaIdx = (curYogaIdx + 1) % 27;
        segStartMs = endMs;
      } else {
        yogaTransitions.push({
          nameHindi: yInfo.hindi,
          endTimeFormatted: step === 0 ? `पूरा दिन (${fmtTs(endMs)} तक)` : undefined,
          endUtcMs: step === 0 ? endMs : undefined,
          isAuspicious: yInfo.auspicious
        });
        if (sFrac < 1) {
          yogaSegments.push({
            labelHindi: yInfo.hindi,
            startFraction: sFrac,
            endFraction: 1
          });
        }
        break;
      }
    }
  }

  // 4. Multi-Transition Karanas during [sunriseMs, nextSunriseMs] (up to 4 Karanas)
  const karanaTransitions: PanchangElementTransition[] = [];
  const karanaSegments: TimelineBarSegment[] = [];
  {
    let curKaranaIdx = panchang.karana.index; // 0..59
    let segStartMs = sunriseMs;
    for (let step = 0; step < 4; step++) {
      const boundaryDeg = ((curKaranaIdx + 1) * 6) % 360;
      const endDate = findKaranaCrossing(new Date(segStartMs + 60000), boundaryDeg, true);
      const endMs = endDate.getTime();
      const kInfo = getKaranaInfoByGlobalIndex(curKaranaIdx);

      const sFrac = Math.max(0, Math.min(1, (segStartMs - sunriseMs) / ahoratraSpanMs));
      const eFrac = Math.max(0, Math.min(1, (Math.min(endMs, nextSunriseMs) - sunriseMs) / ahoratraSpanMs));

      if (endMs < nextSunriseMs && step < 3) {
        karanaTransitions.push({
          nameHindi: kInfo.hindi,
          endTimeFormatted: `${fmtTs(endMs)} तक`,
          endUtcMs: endMs
        });
        karanaSegments.push({
          labelHindi: kInfo.hindi,
          startFraction: sFrac,
          endFraction: eFrac,
          endTimeLabel: fmtTs(endMs, false)
        });
        curKaranaIdx = (curKaranaIdx + 1) % 60;
        segStartMs = endMs;
      } else {
        karanaTransitions.push({
          nameHindi: kInfo.hindi,
          endTimeFormatted: step === 0 ? `पूरा दिन (${fmtTs(endMs)} तक)` : undefined,
          endUtcMs: step === 0 ? endMs : undefined
        });
        if (sFrac < 1) {
          karanaSegments.push({
            labelHindi: kInfo.hindi,
            startFraction: sFrac,
            endFraction: 1
          });
        }
        break;
      }
    }
  }

  // 5. 4-Pada Transitions of Moon Nakshatra (each Pada = 3°20' = 3.33333333° sidereal Moon longitude)
  const nakshatraPadaTransitions: NakshatraPadaTransitionRow[] = [];
  {
    const padaSpanDeg = 360 / 108; // 3.333333333°
    const moonLonAtSunrise = getSiderealMoonLongitude(new Date(sunriseMs), 'Lahiri');
    let curPadaGlobalIdx = Math.floor(moonLonAtSunrise / padaSpanDeg); // 0..107
    let refMs = sunriseMs;

    for (let step = 0; step < 5; step++) {
      const nakIdx = Math.floor(curPadaGlobalIdx / 4) % 27;
      const padaNum = (curPadaGlobalIdx % 4) + 1; // 1..4
      const targetDeg = ((curPadaGlobalIdx + 1) * padaSpanDeg) % 360;
      const endDate = findNakshatraCrossing(new Date(refMs + 30000), targetDeg, true, 'Lahiri');
      const endMs = endDate.getTime();
      const nakHindi = NAKSHATRAS[nakIdx]?.hindiName || panchang.nakshatra.hindiName;

      if (step < 4 && endMs <= nextSunriseMs + 6 * 3600000) {
        nakshatraPadaTransitions.push({
          padaNumber: padaNum,
          padaDevanagari: toDevanagariDigits(padaNum),
          nakshatraHindi: nakHindi,
          endTimeFormatted: `${fmtTs(endMs)} तक`,
          endUtcMs: endMs
        });
        curPadaGlobalIdx = (curPadaGlobalIdx + 1) % 108;
        refMs = endMs;
        if (endMs >= nextSunriseMs) {
          const nextNakIdx = Math.floor(curPadaGlobalIdx / 4) % 27;
          const nextPadaNum = (curPadaGlobalIdx % 4) + 1;
          nakshatraPadaTransitions.push({
            padaNumber: nextPadaNum,
            padaDevanagari: toDevanagariDigits(nextPadaNum),
            nakshatraHindi: NAKSHATRAS[nextNakIdx]?.hindiName || ''
          });
          break;
        }
      } else {
        nakshatraPadaTransitions.push({
          padaNumber: padaNum,
          padaDevanagari: toDevanagariDigits(padaNum),
          nakshatraHindi: nakHindi
        });
        break;
      }
    }
  }

  // Check if Moon changes Rashi during [sunriseMs, nextSunriseMs]
  let moonRashiTransitionText: string | undefined;
  {
    const moonSignStart = panchang.moonSign.index;
    const moonLonNextSunrise = getSiderealMoonLongitude(new Date(nextSunriseMs), 'Lahiri');
    const moonSignNext = Math.floor(moonLonNextSunrise / 30);
    if (moonSignStart !== moonSignNext) {
      const rashiBoundaryDeg = ((moonSignStart + 1) * 30) % 360;
      const transitDate = findNakshatraCrossing(new Date(sunriseMs + 60000), rashiBoundaryDeg, true, 'Lahiri');
      const nextRashiHindi = ZODIAC_SIGNS[moonSignNext]?.hindiName || '';
      moonRashiTransitionText = `${panchang.moonSign.hindiName} (${fmtTs(transitDate.getTime())} तक, तत्पश्चात् ${nextRashiHindi})`;
    }
  }

  // 6. Auspicious & Inauspicious Timings formatted in user's selected timeFormat
  const dayMs = Math.max(3600000, sunsetMs - sunriseMs);
  const nightMs = Math.max(3600000, nextSunriseMs - sunsetMs);
  const muhurtaDayMs = dayMs / 15;
  const muhurtaNightMs = nightMs / 15;

  const abhijitStartMs = sunriseMs + 7 * muhurtaDayMs;
  const abhijitEndMs = sunriseMs + 8 * muhurtaDayMs;
  const vijayaStartMs = sunriseMs + 10 * muhurtaDayMs;
  const vijayaEndMs = sunriseMs + 11 * muhurtaDayMs;
  // Drik's day/night muhurtas use the actual local duration: Nov 7, 2026
  // Delhi night = ~13h06m, hence one night muhurta ≈52m (not a fixed 48m).
  // Godhuli: sunset to one-half night muhurta.
  const godhuliStartMs = sunsetMs;
  const godhuliEndMs = sunsetMs + muhurtaNightMs / 2;
  const sayahnaSandhyaStartMs = sunsetMs;
  const sayahnaSandhyaEndMs = sunsetMs + 1.5 * muhurtaNightMs;
  const nishitaStartMs = ts.nishitaStartMs;
  const nishitaEndMs = ts.nishitaEndMs;
  const brahmaStartMs = sunriseMs - 2 * muhurtaNightMs;
  const brahmaEndMs = sunriseMs - muhurtaNightMs;
  const pratahSandhyaStartMs = sunriseMs - 1.5 * muhurtaNightMs;
  const pratahSandhyaEndMs = sunriseMs;

  const amritData = calculateDynamicAmritKaal(panchang);
  const varjyamData = calculateDynamicVarjyam(panchang);
  const localMidnightMs = ts.localMidnightUtcMs;
  const decToMs = (decHrs: number) => localMidnightMs + decHrs * 3600000;

  const amritRangeStr = amritData.allWindowsInAhoratra
    .map(w => `${fmtTs(decToMs(w.startDec))} से ${fmtTs(decToMs(w.endDec))}`)
    .join(' • ');

  const shubhSamayList: MuhuratRowItem[] = [
    {
      labelHindi: 'अभिजित मुहूर्त',
      timeRangeHindi:
        panchang.vara.dayNumber === 3
          ? `${fmtTs(abhijitStartMs)} से ${fmtTs(abhijitEndMs)} (बुधवार को सामान्यतः वर्जित)`
          : `${fmtTs(abhijitStartMs)} से ${fmtTs(abhijitEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'अमृत काल',
      timeRangeHindi: amritRangeStr,
      isAuspicious: true
    },
    {
      labelHindi: 'विजय मुहूर्त',
      timeRangeHindi: `${fmtTs(vijayaStartMs)} से ${fmtTs(vijayaEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'गोधूलि मुहूर्त',
      timeRangeHindi: `${fmtTs(godhuliStartMs)} से ${fmtTs(godhuliEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'सायाह्न सन्ध्या',
      timeRangeHindi: `${fmtTs(sayahnaSandhyaStartMs)} से ${fmtTs(sayahnaSandhyaEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'प्रदोष काल',
      timeRangeHindi: `${fmtTs(sunsetMs)} से ${fmtTs(sunsetMs + 144 * 60000)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'निशिता मुहूर्त',
      timeRangeHindi: `${fmtTs(nishitaStartMs)} से ${fmtTs(nishitaEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'ब्रह्म मुहूर्त',
      timeRangeHindi: `${fmtTs(brahmaStartMs)} से ${fmtTs(brahmaEndMs)}`,
      isAuspicious: true
    },
    {
      labelHindi: 'प्रातः सन्ध्या',
      timeRangeHindi: `${fmtTs(pratahSandhyaStartMs)} से ${fmtTs(pratahSandhyaEndMs)}`,
      isAuspicious: true
    }
  ];

  // Ashubh Samay (Rahu, Gulika, Yamaganda, Durmuhurta 1 & 2, Varjyam, Adal/Vidal Yoga, Panchabana)
  const slot8Ms = dayMs / 8;
  const vIdx = panchang.vara.dayNumber;
  const rahuSlotIdx = [8, 2, 7, 5, 6, 4, 3][vIdx] - 1;
  const yamaSlotIdx = [5, 4, 3, 2, 1, 7, 6][vIdx] - 1;
  const guliSlotIdx = [7, 6, 5, 4, 3, 2, 1][vIdx] - 1;

  const rahuStartMs = sunriseMs + rahuSlotIdx * slot8Ms;
  const rahuEndMs = rahuStartMs + slot8Ms;
  const guliStartMs = sunriseMs + guliSlotIdx * slot8Ms;
  const guliEndMs = guliStartMs + slot8Ms;
  const yamaStartMs = sunriseMs + yamaSlotIdx * slot8Ms;
  const yamaEndMs = yamaStartMs + slot8Ms;

  // Durmuhurta slots (out of 15 daytime Muhurtas / 15 night Muhurtas for Tue)
  const durSlotsByVara: Record<number, { startMs: number; endMs: number }[]> = {
    0: [{ startMs: sunriseMs + 13 * muhurtaDayMs, endMs: sunriseMs + 14 * muhurtaDayMs }], // Sun: 14th
    1: [
      { startMs: sunriseMs + 8 * muhurtaDayMs, endMs: sunriseMs + 9 * muhurtaDayMs },
      { startMs: sunriseMs + 11 * muhurtaDayMs, endMs: sunriseMs + 12 * muhurtaDayMs }
    ], // Mon: 9th & 12th
    2: [
      { startMs: sunriseMs + 3 * muhurtaDayMs, endMs: sunriseMs + 4 * muhurtaDayMs },
      { startMs: sunsetMs + 6 * muhurtaNightMs, endMs: sunsetMs + 7 * muhurtaNightMs }
    ], // Tue: 4th day & 7th night
    3: [{ startMs: sunriseMs + 7 * muhurtaDayMs, endMs: sunriseMs + 8 * muhurtaDayMs }], // Wed: 8th
    4: [
      { startMs: sunriseMs + 5 * muhurtaDayMs, endMs: sunriseMs + 6 * muhurtaDayMs },
      { startMs: sunriseMs + 11 * muhurtaDayMs, endMs: sunriseMs + 12 * muhurtaDayMs }
    ], // Thu: 6th & 12th
    5: [
      { startMs: sunriseMs + 3 * muhurtaDayMs, endMs: sunriseMs + 4 * muhurtaDayMs },
      { startMs: sunriseMs + 8 * muhurtaDayMs, endMs: sunriseMs + 9 * muhurtaDayMs }
    ], // Fri: 4th & 9th
    6: [
      { startMs: sunriseMs + 0 * muhurtaDayMs, endMs: sunriseMs + 1 * muhurtaDayMs },
      { startMs: sunriseMs + 1 * muhurtaDayMs, endMs: sunriseMs + 2 * muhurtaDayMs }
    ] // Sat: 1st & 2nd
  };
  const durRangeStr = (durSlotsByVara[vIdx] || [])
    .map(s => `${fmtTs(s.startMs)} से ${fmtTs(s.endMs)}`)
    .join('\n');

  const varjyamRangeStr = varjyamData.allWindowsInAhoratra
    .map(w => `${fmtTs(decToMs(w.startDec))} से ${fmtTs(decToMs(w.endDec))}`)
    .join('\n');

  // Panchabana: solar degree within its nirayana sign, per the documented
  // northern 9-residue table. Solve the *actual* next solar degree crossing.
  const sunLonDeg = panchang.sauraVivaran.sunLongitude;
  const banaLabel = getSolarDegreePanchabana(sunLonDeg);
  const nextBanaLabel = getSolarDegreePanchabana(Math.floor(sunLonDeg) + 1);
  const nextSunWholeDegTimeMs = findSolarIngress(new Date(sunriseMs), Math.floor(sunLonDeg) + 1).getTime();
  let banaTimingText = banaLabel ? `${banaLabel} (अहोरात्र पर्यन्त)` : 'आज बाण नहीं';
  if (nextSunWholeDegTimeMs > sunriseMs && nextSunWholeDegTimeMs < nextSunriseMs) {
    const boundary = fmtTs(nextSunWholeDegTimeMs);
    if (banaLabel && nextBanaLabel) {
      banaTimingText = `${banaLabel} — ${boundary} तक; ${nextBanaLabel} — ${boundary} से`;
    } else if (banaLabel) {
      banaTimingText = `${banaLabel} — ${boundary} तक`;
    } else if (nextBanaLabel) {
      banaTimingText = `${nextBanaLabel} — ${boundary} से`;
    }
  }

  // Anandadi Yoga & Adal/Vidal Yoga
  const firstNakEndMs = nakshatraTransitions[0]?.endUtcMs;
  const anandadiPrimaryInfo = computeAnandadiYoga(vIdx, panchang.nakshatra.index);
  const nextNakIdx = (panchang.nakshatra.index + 1) % 27;
  const anandadiNextInfo =
    firstNakEndMs && firstNakEndMs < nextSunriseMs
      ? computeAnandadiYoga(vIdx, nextNakIdx)
      : undefined;

  let adalYogaText = 'आज आडल/विडाल योग नहीं है (शुभ)';
  if (!anandadiPrimaryInfo.isAuspicious) {
    adalYogaText = firstNakEndMs
      ? `${fmtTs(sunriseMs, false)} से ${fmtTs(firstNakEndMs)} तक (${anandadiPrimaryInfo.nameHindi})`
      : `अहोरात्र (${anandadiPrimaryInfo.nameHindi})`;
  } else if (anandadiNextInfo && !anandadiNextInfo.isAuspicious && firstNakEndMs) {
    adalYogaText = `${fmtTs(firstNakEndMs)} से ${fmtTs(nextSunriseMs)} तक (${anandadiNextInfo.nameHindi})`;
  }

  const ashubhSamayList: MuhuratRowItem[] = [
    {
      labelHindi: 'राहु काल',
      timeRangeHindi: `${fmtTs(rahuStartMs)} से ${fmtTs(rahuEndMs)}`,
      isAuspicious: false
    },
    {
      labelHindi: 'गुलिक काल',
      timeRangeHindi: `${fmtTs(guliStartMs)} से ${fmtTs(guliEndMs)}`,
      isAuspicious: false
    },
    {
      labelHindi: 'यमगण्ड',
      timeRangeHindi: `${fmtTs(yamaStartMs)} से ${fmtTs(yamaEndMs)}`,
      isAuspicious: false
    },
    {
      labelHindi: 'दुर्मुहूर्त',
      timeRangeHindi: durRangeStr,
      isAuspicious: false
    },
    {
      labelHindi: 'वर्ज्य',
      timeRangeHindi: varjyamRangeStr,
      isAuspicious: false
    },
    {
      labelHindi: 'आडल / विडाल योग',
      timeRangeHindi: adalYogaText,
      isAuspicious: false
    },
    {
      labelHindi: 'बाण',
      timeRangeHindi: banaTimingText,
      isAuspicious: false
    }
  ];

  if (panchang.bhadra?.hasBhadra) {
    ashubhSamayList.push({
      labelHindi: 'भद्रा (विष्टि करण)',
      timeRangeHindi: `${panchang.bhadra.timingHindi} • ${panchang.bhadra.vasaHindi}`,
      isAuspicious: false
    });
  }

  // Tamil Yoga, Jeevanam & Netram
  const tamilPrimaryInfo = computeTamilYoga(vIdx, panchang.nakshatra.index);
  const tamilNextInfo =
    firstNakEndMs && firstNakEndMs < nextSunriseMs
      ? computeTamilYoga(vIdx, nextNakIdx)
      : undefined;

  const jeevanamHindi = tamilPrimaryInfo.isAuspicious
    ? (panchang.tithi.number % 2 === 1 ? 'पूर्ण जीवन (१)' : 'अर्ध जीवन (½)')
    : 'जीवनहीन (०)';
  const netramHindi =
    panchang.nakshatra.index % 3 === 0
      ? '२ दो नेत्र'
      : panchang.nakshatra.index % 3 === 1
        ? '१ एक नेत्र'
        : '० नेत्रहीन';

  // Special Yogas (Sarvartha Siddhi, Amrita Siddhi, Ravi Yoga, Tripushkara/Dwipushkara, Panchaka, Bhadra)
  const sarvarthaNaksByVara: Record<number, number[]> = {
    0: [0, 7, 11, 12, 18, 20, 25], // Sun
    1: [3, 4, 7, 16, 21],          // Mon
    2: [0, 2, 8, 20],              // Tue
    3: [2, 3, 4, 12, 16],          // Wed
    4: [0, 6, 7, 16, 26],          // Thu
    5: [0, 16, 6, 26, 21],         // Fri
    6: [3, 14, 21]                 // Sat
  };
  const amritaSiddhiNaksByVara: Record<number, number[]> = {
    0: [12], // Sun + Hasta
    1: [4],  // Mon + Mrigashira
    2: [0],  // Tue + Ashwini
    3: [16], // Wed + Anuradha
    4: [7],  // Thu + Pushya
    5: [26], // Fri + Revati
    6: [3]   // Sat + Rohini
  };
  const hasSarvartha = (sarvarthaNaksByVara[vIdx] || []).includes(panchang.nakshatra.index);
  const hasAmritaSiddhi = (amritaSiddhiNaksByVara[vIdx] || []).includes(panchang.nakshatra.index);
  const sunNakIdx = Math.floor(panchang.sauraVivaran.sunLongitude / nakSpanDeg);
  const nakDistFromSun = ((panchang.nakshatra.index - sunNakIdx) % 27 + 27) % 27 + 1;
  const hasRaviYoga = [4, 6, 9, 10, 13, 20].includes(nakDistFromSun);

  const specialYogas = [
    {
      nameHindi: 'सर्वार्थ सिद्धि योग',
      statusHindi: hasSarvartha
        ? `सक्रिय (${firstNakEndMs ? `${fmtTs(firstNakEndMs)} तक` : 'अहोरात्र'})`
        : 'आज उपलब्ध नहीं',
      isAuspicious: hasSarvartha
    },
    {
      nameHindi: 'अमृत सिद्धि योग',
      statusHindi: hasAmritaSiddhi
        ? `सक्रिय (${firstNakEndMs ? `${fmtTs(firstNakEndMs)} तक` : 'अहोरात्र'})`
        : 'आज उपलब्ध नहीं',
      isAuspicious: hasAmritaSiddhi
    },
    {
      nameHindi: 'रवि योग',
      statusHindi: hasRaviYoga
        ? `सक्रिय (सूर्य नक्षत्र से ${nakDistFromSun}वां नक्षत्र — कुयोग नाशक)`
        : 'आज उपलब्ध नहीं',
      isAuspicious: hasRaviYoga
    },
    {
      nameHindi: 'पंचक विचार',
      statusHindi: panchang.panchaka?.isPanchaka
        ? `${panchang.panchaka.nameHindi} (${panchang.panchaka.significanceHindi})`
        : 'पंचक रहित (शुभ)',
      isAuspicious: !panchang.panchaka?.isPanchaka
    },
    {
      nameHindi: 'भद्रा विचार',
      statusHindi: panchang.bhadra?.hasBhadra
        ? `${panchang.bhadra.vasaHindi} (${panchang.bhadra.timingHindi})`
        : 'भद्रा रहित (शुभ)',
      isAuspicious: !panchang.bhadra?.hasBhadra
    }
  ];

  // 7. Nivasa & Shool (Homahuti, Disha Shool, Rahu Kaal Vasa, Agnivasa, Chandra Vasa, Shivavasa, Kumbha Chakra)
  const HOMAHUTI_GRAHAS = ['सूर्य', 'चन्द्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'राहु', 'केतु'];
  const homa1 = HOMAHUTI_GRAHAS[(panchang.nakshatra.index + vIdx) % 9];
  const homa2 = HOMAHUTI_GRAHAS[(nextNakIdx + vIdx) % 9];

  const DISHA_SHOOL_LIST = [
    { dir: 'पश्चिम', remedy: 'दलिया या घी खाकर यात्रा करें' },
    { dir: 'पूर्व', remedy: 'दर्पण देखकर या दूध पीकर यात्रा करें' },
    { dir: 'उत्तर', remedy: 'गुड़ खाकर यात्रा करें' },
    { dir: 'उत्तर', remedy: 'धनिया या तिल खाकर यात्रा करें' },
    { dir: 'दक्षिण', remedy: 'दही या जीरा खाकर यात्रा करें' },
    { dir: 'पश्चिम', remedy: 'जौ या राई खाकर यात्रा करें' },
    { dir: 'पूर्व', remedy: 'अदरक या उड़द खाकर यात्रा करें' }
  ];
  const RAHU_KAAL_VASA_BY_VARA = ['उत्तर', 'वायव्य (उत्तर-पश्चिम)', 'पश्चिम', 'नैऋत्य (दक्षिण-पश्चिम)', 'दक्षिण', 'आग्नेय (दक्षिण-पूर्व)', 'पूर्व'];
  const CHANDRA_VASA_BY_SIGN = [
    'पूर्व', 'दक्षिण', 'पश्चिम', 'उत्तर',
    'पूर्व', 'दक्षिण', 'पश्चिम', 'उत्तर',
    'पूर्व', 'दक्षिण', 'पश्चिम', 'उत्तर'
  ];

  // Agnivasa transitions across Tithi changes today
  const computeAgnivasaForTithi = (tNum: number) => {
    const rem = (tNum + (vIdx + 1) + 1) % 4;
    if (rem === 1 || rem === 3) return { loc: 'पृथ्वी पर (शुभ)', good: true };
    if (rem === 2) return { loc: 'पाताल में', good: false };
    return { loc: 'आकाश में', good: false };
  };
  const agnivasaTransitions = tithiTransitions.map((t, idx) => {
    const tNum = ((panchang.tithi.number - 1 + idx) % 30) + 1;
    const ag = computeAgnivasaForTithi(tNum);
    return {
      locationHindi: ag.loc,
      endTimeFormatted: t.endTimeFormatted,
      isAuspicious: ag.good
    };
  });

  // Shivavasa transitions across Tithi changes today
  const computeShivavasaForTithi = (tNum: number) => {
    const val = (tNum * 2 + 5) % 7;
    const map: Record<number, { loc: string; good: boolean }> = {
      1: { loc: 'कैलाश पर (शुभ)', good: true },
      2: { loc: 'गौरी के साथ (शुभ)', good: true },
      3: { loc: 'वृषभ पर (शुभ)', good: true },
      4: { loc: 'सभा में', good: false },
      5: { loc: 'भोजन में', good: false },
      6: { loc: 'क्रीड़ा में', good: false },
      0: { loc: 'श्मशान में', good: false }
    };
    return map[val] || map[1];
  };
  const shivavasaTransitions = tithiTransitions.map((t, idx) => {
    const tNum = ((panchang.tithi.number - 1 + idx) % 30) + 1;
    const sv = computeShivavasaForTithi(tNum);
    return {
      locationHindi: sv.loc,
      endTimeFormatted: t.endTimeFormatted,
      isAuspicious: sv.good
    };
  });

  const KUMBHA_PARTS = [
    { part: 'मुख', good: false },
    { part: 'कण्ठ', good: true },
    { part: 'हृदय / गर्भ', good: false },
    { part: 'नाभि', good: true },
    { part: 'तल (आधार)', good: true }
  ];
  const kc1 = KUMBHA_PARTS[panchang.nakshatra.index % 5];
  const kc2 = KUMBHA_PARTS[nextNakIdx % 5];

  // 8. Epoch & Astronomical Section
  const sunriseDateObj = new Date(sunriseMs);
  const jdAtSunrise = getJulianDay(
    sunriseDateObj.getUTCFullYear(),
    sunriseDateObj.getUTCMonth() + 1,
    sunriseDateObj.getUTCDate(),
    sunriseDateObj.getUTCHours() + sunriseDateObj.getUTCMinutes() / 60 + sunriseDateObj.getUTCSeconds() / 3600
  );
  const mjd = Math.floor(jdAtSunrise - 2400000.5);
  const rataDie = Math.floor(jdAtSunrise - 1721424.5);
  // Kali Ahargana (Kali Epoch = Feb 18, 3102 BCE = JD 588465.5)
  const kaliAharganaDays = Math.floor(jdAtSunrise - 588465.5);
  const kaliyugaYears = panchang.samvat.shakaSamvat + 3179;
  const lahiriDeg = getLahiriAyanamsha(jdAtSunrise);

  // Julian Calendar Date (currently 13 days behind Gregorian in 1900–2099)
  const julianCalDate = new Date(Date.UTC(year, month - 1, day - 13));
  const julianCalendarDateHindi = `${HINDI_GREGORIAN_MONTHS[julianCalDate.getUTCMonth()]} ${julianCalDate.getUTCDate()}, ${julianCalDate.getUTCFullYear()} सीई`;
  const nationalCivilSakaDateHindi = computeNationalCivilSakaDateHindi(year, month, day);
  const nationalNirayanaSakaDateHindi = `${panchang.sauraVivaran.sauraMasaHindi} ${panchang.sauraVivaran.sauraPravishta}, ${panchang.samvat.shakaSamvat} शक`;

  const vedicChartAtSunrise = calculateVedicPlanets(sunriseDateObj, city.latitude, city.longitude);

  // 9. Chandrabalam, Tarabalam, Choghadiya & Daily Lagnas
  const moonSignIdx = panchang.moonSign.index;
  const goodChandrabalaRashis = ZODIAC_SIGNS.filter(z => {
    const houseFromBirthRashi = ((moonSignIdx - z.index + 12) % 12) + 1;
    return [1, 3, 6, 7, 10, 11].includes(houseFromBirthRashi);
  }).map(z => z.hindiName);

  const nakIdx = panchang.nakshatra.index;
  const goodTarabalaNakshatras = NAKSHATRAS.filter(n => {
    const taraRem = ((nakIdx - n.index + 27) % 27) % 9;
    // Remainder 1 (Sampat), 3 (Kshema), 5 (Sadhana), 7 (Mitra), 8 (Parama Mitra), and 0 (Janma - mixed/good)
    return [1, 3, 5, 7, 8, 0].includes(taraRem);
  }).map(n => n.hindiName);

  const choghadiya = calculateChoghadiya(panchang);

  // Compute 12 Daily Lagna slots across the 24-hour day (sampling every 5 minutes)
  const dailyLagnas: { rashiHindi: string; startTime: string; endTime: string }[] = [];
  {
    const getSiderealAscSignIndex = (utcMs: number): number => {
      const jdAtTime = utcMs / 86400000 + 2440587.5;
      const gmstDeg = normalizeDeg(280.46061837 + 360.98564736629 * (jdAtTime - 2451545.0));
      const ramcDeg = normalizeDeg(gmstDeg + city.longitude);
      const tropAscDeg = calculateAscendant(ramcDeg, city.latitude, 23.4392911);
      const sidAscDeg = normalizeDeg(tropAscDeg - lahiriDeg);
      return Math.floor(sidAscDeg / 30) % 12;
    };

    const stepMs = 5 * 60000;
    let prevSign = getSiderealAscSignIndex(sunriseMs);
    let slotStartMs = sunriseMs;
    for (let tMs = sunriseMs + stepMs; tMs <= nextSunriseMs; tMs += stepMs) {
      const sIdx = getSiderealAscSignIndex(tMs);
      if (sIdx !== prevSign) {
        dailyLagnas.push({
          rashiHindi: `${ZODIAC_SIGNS[prevSign].hindiName} लग्न`,
          startTime: fmtTs(slotStartMs, false),
          endTime: fmtTs(tMs, false)
        });
        prevSign = sIdx;
        slotStartMs = tMs;
      }
    }
    dailyLagnas.push({
      rashiHindi: `${ZODIAC_SIGNS[prevSign].hindiName} लग्न`,
      startTime: fmtTs(slotStartMs, false),
      endTime: fmtTs(nextSunriseMs, false)
    });
  }

  // Timeline hour ticks (every 2 hours from Sunrise)
  const sunriseParts = resolveLocalWallParts(sunriseMs, effectiveTzOffset, timezoneId);
  const firstTickHour = Math.ceil(sunriseParts.hour);
  const hourTicks: { fraction: number; label: string }[] = [];
  for (let hOffset = 0; hOffset <= 24; hOffset += 2) {
    const tickHour = (firstTickHour + hOffset) % 24;
    const dispH = tickHour % 12 === 0 ? 12 : tickHour % 12;
    const frac = Math.min(1, Math.max(0, hOffset / 24));
    hourTicks.push({ fraction: frac, label: String(dispH) });
  }

  const festivals = calculateDailyFestivals(panchang, dateStr, city);
  const bannerFestNames = collectDailyCalendarObservances(panchang, festivals);
  const activeLunarMonth =
    lunarMonthSystem === 'Amanta'
      ? panchang.samvat.masaAmavasyanta
      : panchang.samvat.masaPurnimanta;

  // Tropical Ritu vs Vedic (Sidereal) Ritu
  const tropSunLon = panchang.sunSign.tropicalLongitude ?? normalizeDeg(panchang.sauraVivaran.sunLongitude + lahiriDeg);
  const RITU_BY_PAIR = ['वसन्त', 'ग्रीष्म', 'वर्षा', 'शरद', 'हेमन्त', 'शिशिर'];
  const drikRituIdx = Math.floor(normalizeDeg(tropSunLon + 30) / 60) % 6;
  const vedicRituIdx = Math.floor(normalizeDeg(panchang.sauraVivaran.sunLongitude + 30) / 60) % 6;

  const gujaratiSamvatsara = calculateEraSamvatsara(
    'Gujarati', panchang.samvat.gujaratiVikramSamvat ?? panchang.samvat.vikramSamvat - 1
  );

  // 9. Drik Panchang 24-Hora Chakra (दैनिक 24 होरा चक्र)
  // Chaldean Order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon
  const CHALDEAN_GRAHAS = [
    { name: 'शनि', symbol: '♄', quality: 'सावधानी' as const, works: 'लोहा, मशीनरी, तेल, पुराना विवाद, स्थिर व एकाग्र कार्य' },
    { name: 'गुरु', symbol: '♃', quality: 'अति शुभ' as const, works: 'ज्ञान, यज्ञ, पूजा, स्वर्ण क्रय, शिक्षा, पदभार ग्रहण, सर्वकार्य' },
    { name: 'मंगल', symbol: '♂', quality: 'सावधानी' as const, works: 'साहस, भूमि, कोर्ट-कचहरी, वाद-विवाद, शल्य चिकित्सा' },
    { name: 'सूर्य', symbol: '☉', quality: 'मध्यम' as const, works: 'राजकार्य, प्रशासनिक कार्य, उच्चाधिकारी से भेंट, पिता का आशीर्वाद' },
    { name: 'शुक्र', symbol: '♀', quality: 'अति शुभ' as const, works: 'विवाह, कला, नवीन वस्त्र-आभूषण, सौंदर्य प्रसाधन, यात्रा' },
    { name: 'बुध', symbol: '☿', quality: 'शुभ' as const, works: 'व्यापार, बहीखाता, अध्ययन, लेखन, संचार, वाणिज्य' },
    { name: 'चन्द्र', symbol: '☽', quality: 'शुभ' as const, works: 'जल कार्य, यात्रा, माता की सेवा, नवीन कार्य, औषध सेवन' }
  ];
  // Sunday=Sun (idx 3), Monday=Moon (idx 6), Tuesday=Mars (idx 2), Wednesday=Mercury (idx 5), Thursday=Jupiter (idx 1), Friday=Venus (idx 4), Saturday=Saturn (idx 0)
  const VARA_HORA_START_INDEX = [3, 6, 2, 5, 1, 4, 0];
  const startHoraIdx = VARA_HORA_START_INDEX[vIdx % 7];

  const dayHoraDurationMs = dayMs / 12;
  const nightHoraDurationMs = nightMs / 12;

  const dayHoras: DailyHoraItem[] = [];
  for (let i = 0; i < 12; i++) {
    const sMs = sunriseMs + i * dayHoraDurationMs;
    const eMs = sunriseMs + (i + 1) * dayHoraDurationMs;
    const g = CHALDEAN_GRAHAS[(startHoraIdx + i) % 7];
    dayHoras.push({
      index: i + 1,
      period: 'दिन होरा',
      startTimeFormatted: fmtTs(sMs, false),
      endTimeFormatted: fmtTs(eMs, false),
      rulerHindi: g.name,
      rulerSymbol: g.symbol,
      qualityHindi: g.quality,
      suitableWorksHindi: g.works
    });
  }

  const nightHoras: DailyHoraItem[] = [];
  for (let i = 0; i < 12; i++) {
    const sMs = sunsetMs + i * nightHoraDurationMs;
    const eMs = sunsetMs + (i + 1) * nightHoraDurationMs;
    const g = CHALDEAN_GRAHAS[(startHoraIdx + 12 + i) % 7];
    nightHoras.push({
      index: i + 13,
      period: 'रात्रि होरा',
      startTimeFormatted: fmtTs(sMs, false),
      endTimeFormatted: fmtTs(eMs, false),
      rulerHindi: g.name,
      rulerSymbol: g.symbol,
      qualityHindi: g.quality,
      suitableWorksHindi: g.works
    });
  }

  // Ekadashi Parana Detection
  const paranaFestival = festivals.find(
    f => f.id.startsWith('parana_') || f.id.includes('parana') || f.hindiName.includes('पारण')
  );
  let ekadashiParanaInfo: { titleHindi: string; timeRangeHindi: string; descriptionHindi: string } | undefined = undefined;
  if (paranaFestival) {
    ekadashiParanaInfo = {
      titleHindi: paranaFestival.hindiName,
      timeRangeHindi: paranaFestival.pujaTimeRangeHindi || paranaFestival.paranaTimingHindi || 'प्रातः सूर्योदय पश्चात्',
      descriptionHindi: paranaFestival.paranaTimingHindi || paranaFestival.muhuratDescriptionHindi || 'द्वादशी तिथि में विधिपूर्वक पारण करें'
    };
  } else if (panchang.tithi.number === 12 || panchang.tithi.number === 27) {
    ekadashiParanaInfo = {
      titleHindi: 'द्वादशी पारण समय',
      timeRangeHindi: `प्रातः ${fmtTs(sunriseMs, false)} से मध्याह्न पूर्व`,
      descriptionHindi: 'एकादशी व्रत का पारण द्वादशी तिथि समाप्त होने से पूर्व व सूर्योदय पश्चात् करें।'
    };
  }

  const bhadraDetail = {
    hasBhadra: Boolean(panchang.bhadra?.hasBhadra),
    lokaHindi: panchang.bhadra?.hasBhadra ? panchang.bhadra.vasaHindi : 'भद्रा रहित (सर्वथा शुभ दिन)',
    effectHindi: panchang.bhadra?.hasBhadra
      ? panchang.bhadra.isAvoidable
        ? 'पृथ्वी (मृत्युलोक) में वास होने से समस्त शुभ, मांगलिक, निर्माण व यात्रा कार्य सर्वथा वर्जित हैं।'
        : 'स्वर्ग अथवा पाताल लोक में वास होने से पृथ्वी पर कोई अनिष्टकारी प्रभाव नहीं है, सामान्य कार्य निर्बाध किए जा सकते हैं।'
      : 'आज पूरे दिन भद्रा का कोई दोष नहीं है।',
    timingHindi: panchang.bhadra?.hasBhadra ? panchang.bhadra.timingHindi : 'अहोरात्र शुभ',
    mukhaPuchhaTimingHindi: panchang.bhadra?.hasBhadra
      ? panchang.bhadra.mukhaPuchhaTiming || 'भद्रा पुच्छ काल में अत्यावश्यक कार्य सम्पादित किए जा सकते हैं'
      : undefined,
    isAvoidable: Boolean(panchang.bhadra?.isAvoidable)
  };

  const drikSpecialFeatures = {
    pradoshKaal: {
      timeRangeHindi: `${fmtTs(sunsetMs)} से ${fmtTs(sunsetMs + 144 * 60000)}`,
      isAuspicious: true,
      descriptionHindi: 'सूर्यास्त के उपरांत 6 घटी (2 घण्टे 24 मिनट) का पावन प्रदोष काल, शिव आराधना व अभिषेक हेतु उत्तम'
    },
    nishitaKaal: {
      timeRangeHindi: `${fmtTs(nishitaStartMs)} से ${fmtTs(nishitaEndMs)}`,
      isAuspicious: true,
      descriptionHindi: 'अर्धरात्रि में 2 घटी (48 मिनट) का महानिशा काल, तन्त्र, ध्यान एवं भगवती-महादेव पूजन हेतु'
    },
    ekadashiParana: ekadashiParanaInfo,
    bhadraDetail
  };

  return {
    dateStr,
    year,
    month,
    day,
    gregorianMonthHindi: HINDI_GREGORIAN_MONTHS[(month - 1 + 12) % 12],
    weekdayFullHindi: panchang.vara.hindiName,
    lunarMonthSystem,
    timeFormat,
    panchang,

    headerSummary: {
      pravishteNumber: String(panchang.sauraVivaran.sauraPravishta).padStart(2, '0'),
      lunarMonthHindi: activeLunarMonth,
      pakshaShortHindi: panchang.tithi.paksha === 'Shukla' ? 'शुक्ल' : 'कृष्ण',
      tithiShortHindi: TITHI_SHORT_HINDI[(panchang.tithi.number - 1 + 30) % 30],
      vikramSamvatLabel: `${panchang.samvat.vikramSamvat} विक्रम सम्वत्`,
      cityDisplay: `${city.hindiName.split(' ')[0]}, भारत`,
      moonPhaseFraction: (panchang.tithi.number % 30) / 30,
      isWaxing: panchang.tithi.number <= 15,
      festivalBannerLine:
        bannerFestNames.length > 0
          ? bannerFestNames.join(', ')
          : `${activeLunarMonth} ${panchang.tithi.pakshaHindi} ${TITHI_SHORT_HINDI[(panchang.tithi.number - 1 + 30) % 30]}`
    },

    fiveAngas: {
      tithiTransitions,
      nakshatraTransitions,
      yogaTransitions,
      karanaTransitions,
      varaHindi: panchang.vara.hindiName,
      varaRulerHindi: panchang.vara.ruler
    },

    timelineChart: {
      sunriseLabel: fmtTs(sunriseMs, false),
      hourTicks,
      tithiSegments,
      nakshatraSegments,
      yogaSegments,
      karanaSegments,
      varaLabel: panchang.vara.hindiName
    },

    samvatSection: {
      amantaMonthHindi: panchang.samvat.masaAmavasyanta,
      purnimantaMonthHindi: panchang.samvat.masaPurnimanta,
      pakshaHindi: panchang.tithi.pakshaHindi,
      pravishte: panchang.sauraVivaran.sauraPravishta,
      shakaSamvat: `${panchang.samvat.shakaSamvat} ${calculateEraSamvatsara('Shaka', panchang.samvat.shakaSamvat).hindiName}`,
      vikramSamvat: `${panchang.samvat.vikramSamvat} ${calculateEraSamvatsara('Vikram', panchang.samvat.vikramSamvat).hindiName}`,
      gujaratiSamvat: `${panchang.samvat.gujaratiVikramSamvat ?? panchang.samvat.vikramSamvat - 1} ${gujaratiSamvatsara.hindiName}`,
      brihaspatiSamvatsaraPrimary: `${panchang.samvat.brihaspatyaSamvatsara.hindiName} (उत्तर भारतीय बृहस्पत्य चक्र)`,
      brihaspatiSamvatsaraSecondary:
        panchang.samvat.shalivahanaSamvatsara.hindiName !== panchang.samvat.brihaspatyaSamvatsara.hindiName
          ? `${panchang.samvat.shalivahanaSamvatsara.hindiName} (शालिवाहन चक्र)`
          : undefined
    },

    mantriMandal: {
      vikramYear: panchang.samvat.vikramSamvat,
      entries: computeVikramMantriMandal(panchang.samvat.vikramSamvat)
    },

    rashiNakshatraSection: {
      sunRashiHindi: panchang.sunSign.hindiName,
      sunRashiSymbol: RASHI_SYMBOLS[panchang.sunSign.index] || '☉',
      moonRashiHindi: panchang.moonSign.hindiName,
      moonRashiSymbol: RASHI_SYMBOLS[panchang.moonSign.index] || '☽',
      moonRashiTransitionText,
      sunNakshatraHindi: panchang.sunSign.nakshatraHindiName || 'हस्त',
      sunNakshatraPadaHindi: `${toDevanagariDigits(panchang.sunSign.pada || 1)} ${panchang.sunSign.nakshatraHindiName || ''}`,
      nakshatraPadaTransitions
    },

    rituAyanaSection: {
      drikRituHindi: RITU_BY_PAIR[drikRituIdx],
      vedicRituHindi: RITU_BY_PAIR[vedicRituIdx],
      drikAyanaHindi: panchang.sauraVivaran.sayanaAyanaHindi.replace(/\s*\(.*?\)/g, ''),
      vedicAyanaHindi: panchang.sauraVivaran.ayanaHindi,
      madhyahnaTime: fmtTs(ts.madhyahnaMidMs, false),
      dinamanaHMS: formatDurationHMSHindi(dayMs),
      ratrimanaHMS: formatDurationHMSHindi(nightMs),
      dinamanaGhatiPala: panchang.dinamanaGhatiPala,
      ratrimanaGhatiPala: panchang.ratrimanaGhatiPala
    },

    shubhSamayList,
    ashubhSamayList,

    anandadiSection: {
      anandadiPrimary: {
        nameHindi: anandadiPrimaryInfo.nameHindi,
        isAuspicious: anandadiPrimaryInfo.isAuspicious,
        endTimeFormatted: firstNakEndMs ? `${fmtTs(firstNakEndMs)} तक` : 'अहोरात्र'
      },
      anandadiNext: anandadiNextInfo,
      tamilYogaPrimary: {
        nameHindi: tamilPrimaryInfo.nameHindi,
        isAuspicious: tamilPrimaryInfo.isAuspicious,
        endTimeFormatted: firstNakEndMs ? `${fmtTs(firstNakEndMs)} तक` : 'अहोरात्र'
      },
      tamilYogaNext: tamilNextInfo,
      jeevanamHindi,
      netramHindi,
      specialYogas
    },

    nivasaAndShoolSection: {
      homahutiPrimary: firstNakEndMs ? `${homa1} — ${fmtTs(firstNakEndMs)} तक` : homa1,
      homahutiNext: firstNakEndMs && firstNakEndMs < nextSunriseMs ? homa2 : undefined,
      dishaShoolHindi: DISHA_SHOOL_LIST[vIdx].dir,
      dishaShoolRemedyHindi: DISHA_SHOOL_LIST[vIdx].remedy,
      rahuKaalVasaHindi: RAHU_KAAL_VASA_BY_VARA[vIdx],
      agnivasaTransitions,
      chandraVasaHindi: CHANDRA_VASA_BY_SIGN[panchang.moonSign.index],
      shivavasaTransitions,
      kumbhaChakraPrimary: {
        bodyPartHindi: kc1.part,
        endTimeFormatted: firstNakEndMs ? `${fmtTs(firstNakEndMs)} तक` : 'अहोरात्र',
        isAuspicious: kc1.good
      },
      kumbhaChakraNext: {
        bodyPartHindi: kc2.part,
        isAuspicious: kc2.good
      }
    },

    epochAndAstronomicalSection: {
      kaliyugaYears,
      kaliAharganaDays,
      lahiriAyanamshaDeg: lahiriDeg.toFixed(6),
      lahiriAyanamshaDMS: (() => {
        const d = Math.floor(lahiriDeg);
        const mFloat = (lahiriDeg - d) * 60;
        const m = Math.floor(mFloat);
        const s = Math.round((mFloat - m) * 60);
        return `${d}° ${String(m).padStart(2, '0')}′ ${String(s).padStart(2, '0')}″`;
      })(),
      rataDie,
      julianDay: `${jdAtSunrise.toFixed(1)} दिन`,
      modifiedJulianDay: mjd,
      julianCalendarDateHindi,
      nationalCivilSakaDateHindi,
      nationalNirayanaSakaDateHindi,
      sunSiderealDMS: `${panchang.sunSign.hindiName} ${panchang.sauraVivaran.sunDegFormatted}`,
      moonSiderealDMS: `${panchang.moonSign.hindiName} ${panchang.moonSign.degFormatted || ''}`,
      planets: vedicChartAtSunrise.planets
    },

    dailyMuhuratPanels: {
      goodChandrabalaRashis,
      goodTarabalaNakshatras,
      dayChoghadiya: choghadiya.dayChoghadiya,
      nightChoghadiya: choghadiya.nightChoghadiya,
      dailyLagnas
    },

    festivals,
    horaChakra: {
      dayHoras,
      nightHoras
    },
    drikSpecialFeatures
  };
}
