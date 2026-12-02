/**
 * Festival Muhurat Screen Calculation Engine (त्योहार पूजा मुहूर्त इंजन)
 *
 * Computes accurate, location-sensitive astronomical Muhurat details for any clicked
 * Hindu festival or observance on a given date and city:
 *
 * 1. प्रदोष काल मुहूर्त (Pradosh Kaal Muhurat)
 *    - त्योहार का नाम, वार और तारीख
 *    - मुख्य पूजा मुहूर्त एवं उसकी अवधि
 *    - प्रदोष काल का प्रारम्भ और समाप्ति
 *    - वृषभ काल का प्रारम्भ और समाप्ति
 *    - संबंधित तिथि का प्रारम्भ और समाप्ति
 *
 * 2. निशीथ काल मुहूर्त (Nishita Kaal Muhurat)
 *    - मुख्य पूजा मुहूर्त एवं अवधि
 *    - निशीथ काल का समय
 *    - सिंह लग्न का समय
 *    - संबंधित तिथि का प्रारम्भ और समाप्ति
 *
 * 3. चौघड़िया पूजा मुहूर्त (Chaughadiya Puja Muhurat)
 *    - त्योहार के लिए शुभ चौघड़िया मुहूर्त
 *    - प्रातः, अपराह्न, सायाह्न, रात्रि और उषाकाल के समय
 */

import {
  calculateDailyPanchang,
  calculateAscendant,
  findTithiCrossing,
  getMoonSunDifference,
  getLahiriAyanamsha,
  normalizeDeg,
  type PanchangInfo
} from './astronomy.ts';
import {
  HINDI_GREGORIAN_MONTHS,
  HINDI_WEEKDAYS_FULL,
  TITHI_SHORT_HINDI,
  resolveLocalWallParts,
  formatPanchangTimestamp,
  type PanchangTimeFormat
} from './hinduCalendarPanchangEngine.ts';
import { type CalculatedFestival, calculateEkadashiParana } from './festivalsEngine.ts';
import {
  calculateAdvancedEkadashiParana,
  type ComprehensiveEkadashiParanaResult,
  type EkadashiTraditionParana
} from './ekadashiParanaEngine.ts';
import type { CityLocation } from './citiesData.ts';

export type FestivalMuhuratType =
  | 'ekadashi'
  | 'dhanteras'
  | 'pradosh'
  | 'diwali'
  | 'shivaratri'
  | 'janmashtami'
  | 'ganesh_chaturthi'
  | 'sankashti_karwa'
  | 'ram_navami'
  | 'chhath'
  | 'holika_dahan'
  | 'raksha_bandhan'
  | 'general';

export interface ChaughadiyaPeriodMuhuratRow {
  periodKey: 'pratah' | 'aparahna' | 'sayahna' | 'ratri' | 'ushakaal';
  periodLabelHindi: string; // e.g., "प्रातः मुहूर्त (चर, लाभ, अमृत)"
  chaughadiyaNamesHindi: string; // e.g., "चर, लाभ, अमृत"
  timeRangeHindi: string; // e.g., "08:02 ए.एम. से 12:10 पी.एम. तक"
  startTimeHindi: string;
  endTimeHindi: string;
}

export interface FestivalMuhuratScreenData {
  festivalId: string;
  festivalNameHindi: string;
  dateStr: string; // YYYY-MM-DD
  weekdayHindi: string;
  formattedDateHindi: string; // e.g., "रविवार, नवम्बर 8, 2026"
  cityNameHindi: string;
  effectiveTimezoneOffsetHours: number; // DST-aware offset at the selected local date
  tithiNumber: number; // 1..30
  tithiNameHindi: string; // e.g., "अमावस्या", "एकादशी", "त्रयोदशी"

  festivalType: FestivalMuhuratType;
  isEkadashi: boolean;
  isDhanteras: boolean;
  isPradosh: boolean;
  isDiwali: boolean;
  isShivaratri: boolean;
  isJanmashtami: boolean;
  isGaneshChaturthi: boolean;
  isSankashtiOrKarwa: boolean;
  isRamNavami: boolean;
  isChhath: boolean;
  isHolikaDahan: boolean;
  isRakshaBandhan: boolean;

  // Dhanteras Specific Section (Dhanvantari, Kuber, Yama Deepdan, Pradosh & Vrishabha Lagna)
  dhanterasSection?: {
    sectionTitleHindi: string;
    festivalTitleHindi: string;
    weekdayAndDateHindi: string;
    dhanvantariPujaLabelHindi: string;
    dhanvantariPujaTimeRangeHindi: string;
    dhanvantariPujaDurationHindi: string;
    kuberPujaLabelHindi: string;
    kuberPujaTimeRangeHindi: string;
    kuberPujaDurationHindi: string;
    yamaDeepdanLabelHindi: string;
    yamaDeepdanTimeRangeHindi: string;
    pradoshKaalLabelHindi: string;
    pradoshKaalTimeRangeHindi: string;
    vrishabhaKaalLabelHindi: string;
    vrishabhaKaalTimeRangeHindi: string;
    tithiStartLabelHindi: string;
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string;
    tithiEndTimeHindi: string;
  };

  // Chhath Puja Specific Section (Sandhya Arghya & Usha Arghya)
  chhathSection?: {
    sectionTitleHindi: string;
    festivalTitleHindi: string;
    sandhyaArghyaLabelHindi: string;
    sandhyaArghyaTimeHindi: string;
    sandhyaArghyaSunsetHindi: string;
    ushaArghyaLabelHindi: string;
    ushaArghyaTimeHindi: string;
    ushaArghyaSunriseHindi: string;
    tithiStartLabelHindi: string;
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string;
    tithiEndTimeHindi: string;
  };

  // Ekadashi Specific: Tithi duration & 100% Offline Parana Window (ONLY for Ekadashi)
  ekadashiSection?: {
    festivalTitleHindi: string;
    weekdayAndDateHindi: string;
    tithiStartLabelHindi: string;
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string;
    tithiEndTimeHindi: string;
    ekadashiStartMs: number;
    ekadashiEndMs: number;
    paranaDateHindi: string;
    paranaTimeRangeHindi: string;
    paranaDurationHindi: string;
    hariVasaraEndHindi: string;
    dwadashiEndHindi: string;
    paranaRulesHindi: string[];

    // 100% Offline Ekadashi Engine Detailed Fields (Points 1-9)
    sunriseTimeHindi?: string;
    pratahkaalEndHindi?: string;
    sangavaEndHindi?: string;
    madhyahnaStartHindi?: string;
    madhyahnaEndHindi?: string;
    aparahnaStartHindi?: string;
    dwadashiStartHindi?: string;
    ruleAppliedNameHindi?: string;
    ruleExplanationHindi?: string;
    shastricReferenceHindi?: string;
    areDatesSame?: boolean;
    smarthaParana?: EkadashiTraditionParana;
    vaishnavaParana?: EkadashiTraditionParana;
  };

  // Madhyahna Puja Section (for Ganesh Chaturthi, Ram Navami)
  madhyahnaSection?: {
    sectionTitleHindi: string;
    mainPujaLabelHindi: string;
    mainPujaTimeRangeHindi: string;
    mainPujaDurationHindi: string;
    tithiStartLabelHindi: string;
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string;
    tithiEndTimeHindi: string;
    notesHindi?: string;
  };

  // Chandrodaya & Evening Puja Section (for Sankashti Chaturthi, Karwa Chauth)
  chandrodayaSection?: {
    sectionTitleHindi: string;
    pujaTimeRangeHindi: string;
    moonriseTimeHindi: string;
    tithiStartLabelHindi: string;
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string;
    tithiEndTimeHindi: string;
  };

  pradoshSection: {
    sectionTitleHindi: string; // "प्रदोष काल मुहूर्त"
    festivalTitleHindi: string;
    weekdayAndDateHindi: string;
    mainPujaLabelHindi: string; // e.g., "लक्ष्मी पूजा मुहूर्त"
    mainPujaTimeRangeHindi: string;
    mainPujaDurationHindi: string; // e.g., "01 घण्टा 56 मिनट"
    pradoshKaalLabelHindi: string; // "प्रदोष काल"
    pradoshKaalTimeRangeHindi: string;
    vrishabhaKaalLabelHindi: string; // "वृषभ काल"
    vrishabhaKaalTimeRangeHindi: string;
    tithiStartLabelHindi: string; // "<तिथि> तिथि प्रारम्भ"
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string; // "<तिथि> तिथि समाप्त"
    tithiEndTimeHindi: string;
  };

  nishitaSection: {
    sectionTitleHindi: string; // "निशीथ काल मुहूर्त"
    mainPujaLabelHindi: string; // "मुख्य पूजा मुहूर्त"
    mainPujaTimeRangeHindi: string;
    mainPujaDurationHindi: string; // e.g., "00 घण्टा 52 मिनट"
    nishitaKaalLabelHindi: string; // "निशीथ काल"
    nishitaKaalTimeRangeHindi: string;
    simhaLagnaLabelHindi: string; // "सिंह लग्न"
    simhaLagnaTimeRangeHindi: string;
    tithiStartLabelHindi: string; // "<तिथि> तिथि प्रारम्भ"
    tithiStartTimeHindi: string;
    tithiEndLabelHindi: string; // "<तिथि> तिथि समाप्त"
    tithiEndTimeHindi: string;
  };

  chaughadiyaSection: {
    sectionTitleHindi: string; // "चौघड़िया पूजा मुहूर्त"
    subHeadingHindi: string; // "<त्योहार> पूजा के लिए शुभ चौघड़िया मुहूर्त"
    rows: ChaughadiyaPeriodMuhuratRow[];
  };
}

/**
 * Formats a duration in milliseconds as "XX घण्टा YY मिनट"
 */
export function formatMuhuratDurationHindi(durationMs: number): string {
  const safeMinutes = Math.max(1, Math.round(Math.abs(durationMs) / 60000));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  return `${String(hours).padStart(2, '0')} घण्टा ${String(minutes).padStart(2, '0')} मिनट`;
}

/**
 * Formats an exact Tithi start/end timestamp in classical Panchang style:
 * e.g., "नवम्बर 08, 2026 को 11:27 ए.एम. बजे"
 */
export function formatTithiBoundaryDateTimeHindi(
  utcMs: number,
  effectiveTzOffset: number,
  timezoneId?: string,
  timeFormat: PanchangTimeFormat = '12h'
): string {
  const parts = resolveLocalWallParts(utcMs, effectiveTzOffset, timezoneId);
  const monthHindi = HINDI_GREGORIAN_MONTHS[(parts.month - 1 + 12) % 12];
  const dayStr = String(parts.day).padStart(2, '0');
  const dateIso = `${parts.year}-${String(parts.month).padStart(2, '0')}-${dayStr}`;
  const timeStr = formatPanchangTimestamp(
    utcMs,
    dateIso,
    effectiveTzOffset,
    timezoneId,
    timeFormat === '24plus' ? '24h' : timeFormat,
    false
  );
  return `${monthHindi} ${dayStr}, ${parts.year} को ${timeStr} बजे`;
}

/**
 * Resolves the target Tithi number (1..30) associated with a clicked festival or observance.
 */
export function resolveFestivalTargetTithiNumber(
  panchang: PanchangInfo,
  festival?: CalculatedFestival | null,
  customFestivalNameHindi?: string
): { tithiNumber: number; tithiNameHindi: string } {
  const id = (festival?.id || '').toLowerCase();
  const name = `${customFestivalNameHindi || ''} ${festival?.hindiName || ''} ${festival?.tithiHindi || ''}`.trim();
  const isShukla =
    festival?.pakshaHindi?.includes('शुक्ल') ??
    (panchang.tithi.paksha === 'Shukla');

  let tNum = panchang.tithi.number;

  if (
    id.includes('diwali') ||
    id.includes('amavasya') ||
    name.includes('लक्ष्मी पूजा') ||
    name.includes('दीपावली') ||
    name.includes('दीवाली') ||
    name.includes('अमावस्या')
  ) {
    tNum = 30;
  } else if (
    id.includes('purnima') ||
    name.includes('पूर्णिमा') ||
    name.includes('होलिका') ||
    name.includes('रक्षा बन्धन') ||
    name.includes('राखी')
  ) {
    tNum = 15;
  } else if (id.startsWith('parana_') || name.includes('पारण')) {
    tNum = isShukla ? 12 : 27;
  } else if (
    festival?.category === 'Ekadashi' ||
    id.includes('ekadashi') ||
    name.includes('एकादशी')
  ) {
    tNum = isShukla ? 11 : 26;
  } else if (
    id.startsWith('pradosh_') ||
    name.includes('प्रदोष') ||
    name.includes('धनतेरस') ||
    name.includes('त्रयोदशी')
  ) {
    tNum = isShukla ? 13 : 28;
  } else if (
    id.includes('shivaratri') ||
    name.includes('शिवरात्रि') ||
    name.includes('नरक चतुर्दशी') ||
    name.includes('छोटी दीपावली')
  ) {
    tNum = 29;
  } else if (name.includes('चतुर्दशी') || name.includes('अनन्त चतुर्दशी') || name.includes('बैकुण्ठ चतुर्दशी')) {
    tNum = isShukla ? 14 : 29;
  } else if (
    id.includes('sankashti') ||
    name.includes('संकष्टी') ||
    name.includes('करवा चौथ') ||
    name.includes('सकट चौथ')
  ) {
    tNum = 19;
  } else if (
    id.includes('vinayaka') ||
    name.includes('विनायक') ||
    name.includes('गणेश चतुर्थी')
  ) {
    tNum = 4;
  } else if (name.includes('चतुर्थी')) {
    tNum = isShukla ? 4 : 19;
  } else if (
    id.includes('janmashtami') ||
    name.includes('जन्माष्टमी') ||
    name.includes('अहोई अष्टमी') ||
    name.includes('कालभैरव') ||
    name.includes('कालाष्टमी')
  ) {
    tNum = 23;
  } else if (name.includes('दुर्गाष्टमी') || name.includes('महाष्टमी') || name.includes('राधाष्टमी')) {
    tNum = 8;
  } else if (name.includes('अष्टमी')) {
    tNum = isShukla ? 8 : 23;
  } else if (
    id.includes('ram_navami') ||
    name.includes('रामनवमी') ||
    name.includes('राम नवमी') ||
    name.includes('महानवमी') ||
    name.includes('अक्षय नवमी') ||
    name.includes('आंवला नवमी')
  ) {
    tNum = 9;
  } else if (name.includes('नवमी')) {
    tNum = isShukla ? 9 : 24;
  } else if (name.includes('विजयादशमी') || name.includes('दशहरा') || name.includes('गंगा दशहरा')) {
    tNum = 10;
  } else if (name.includes('दशमी')) {
    tNum = isShukla ? 10 : 25;
  } else if (
    name.includes('गोवर्धन') ||
    name.includes('गुड़ी पड़वा') ||
    name.includes('घटस्थापना') ||
    name.includes('नवरात्रि')
  ) {
    tNum = 1;
  } else if (name.includes('प्रतिपदा') || name.includes('इष्टि')) {
    tNum = isShukla ? 1 : 16;
  } else if (name.includes('भाई दूज') || name.includes('यम द्वितीया') || name.includes('चन्द्र दर्शन') || name.includes('फुलेरा दूज')) {
    tNum = 2;
  } else if (name.includes('द्वितीया')) {
    tNum = isShukla ? 2 : 17;
  } else if (name.includes('अक्षय तृतीया') || name.includes('हरियाली तीज') || name.includes('हरितालिका तीज') || name.includes('गणगौर')) {
    tNum = 3;
  } else if (name.includes('कजरी तीज')) {
    tNum = 18;
  } else if (name.includes('तृतीया')) {
    tNum = isShukla ? 3 : 18;
  } else if (name.includes('बसंत पंचमी') || name.includes('नाग पंचमी') || name.includes('ऋषि पंचमी') || name.includes('विवाह पंचमी') || name.includes('लाभ पंचमी')) {
    tNum = 5;
  } else if (name.includes('रंग पंचमी')) {
    tNum = 20;
  } else if (name.includes('पंचमी')) {
    tNum = isShukla ? 5 : 20;
  } else if (name.includes('छठ') || name.includes('स्कन्द षष्ठी') || name.includes('सूर्य षष्ठी')) {
    tNum = 6;
  } else if (name.includes('षष्ठी')) {
    tNum = isShukla ? 6 : 21;
  } else if (name.includes('भानु सप्तमी') || name.includes('रथ सप्तमी') || name.includes('सप्तमी')) {
    tNum = isShukla ? 7 : 22;
  } else if (name.includes('द्वादशी')) {
    tNum = isShukla ? 12 : 27;
  }

  const tithiNameHindi = TITHI_SHORT_HINDI[(tNum - 1 + 30) % 30] || panchang.tithi.hindiName;
  return { tithiNumber: tNum, tithiNameHindi };
}

/**
 * Finds the exact UTC start and end timestamps of the target Tithi near the given date's Ahoratra.
 */
function findExactTithiWindowMs(
  targetTithiNum: number,
  sunriseMs: number,
  nextSunriseMs: number
): { tithiStartMs: number; tithiEndMs: number } {
  const startBoundaryDeg = ((targetTithiNum - 1) * 12) % 360;
  const endBoundaryDeg = (targetTithiNum * 12) % 360;

  // Scan across [sunriseMs - 24h, nextSunriseMs + 24h] in 1-hour steps to find an interior point of targetTithiNum
  let interiorMs: number | null = null;
  const scanStart = sunriseMs - 24 * 3600000;
  const scanEnd = nextSunriseMs + 24 * 3600000;

  // Prefer interior point inside [sunriseMs, nextSunriseMs] first
  for (let ms = sunriseMs; ms <= nextSunriseMs; ms += 1800000) {
    const diff = getMoonSunDifference(new Date(ms));
    const tAtMs = Math.floor(diff / 12) + 1;
    if (tAtMs === targetTithiNum) {
      interiorMs = ms;
      break;
    }
  }

  if (interiorMs === null) {
    for (let ms = scanStart; ms <= scanEnd; ms += 1800000) {
      const diff = getMoonSunDifference(new Date(ms));
      const tAtMs = Math.floor(diff / 12) + 1;
      if (tAtMs === targetTithiNum) {
        interiorMs = ms;
        break;
      }
    }
  }

  const refDate = new Date(interiorMs ?? sunriseMs + 6 * 3600000);
  const startDate = findTithiCrossing(refDate, startBoundaryDeg, false);
  const endDate = findTithiCrossing(refDate, endBoundaryDeg, true);

  let sMs = startDate.getTime();
  let eMs = endDate.getTime();
  if (eMs <= sMs) {
    eMs = sMs + 22 * 3600000;
  }
  return { tithiStartMs: sMs, tithiEndMs: eMs };
}

/**
 * Computes exact sidereal Ascendant longitude (0..360) at a given UTC timestamp and location.
 */
function getSiderealAscendantDegAtMs(
  utcMs: number,
  latitude: number,
  longitude: number,
  lahiriDeg: number
): number {
  const jdAtTime = utcMs / 86400000 + 2440587.5;
  const gmstDeg = normalizeDeg(280.46061837 + 360.98564736629 * (jdAtTime - 2451545.0));
  const ramcDeg = normalizeDeg(gmstDeg + longitude);
  const tropAscDeg = calculateAscendant(ramcDeg, latitude, 23.4392911);
  return normalizeDeg(tropAscDeg - lahiriDeg);
}

/**
 * Finds the exact start and end UTC timestamps for a specific Sidereal Rashi Lagna (0=Mesha..11=Meena)
 * closest to `targetReferenceMs` within `[searchStartMs, searchEndMs]`.
 */
function findExactLagnaWindowMs(
  targetSignIdx: number,
  searchStartMs: number,
  searchEndMs: number,
  targetReferenceMs: number,
  latitude: number,
  longitude: number,
  lahiriDeg: number
): { startMs: number; endMs: number } {
  const stepMs = 4 * 60000; // 4-minute coarse scan
  const windows: { startMs: number; endMs: number }[] = [];

  const signAt = (ms: number) =>
    Math.floor(getSiderealAscendantDegAtMs(ms, latitude, longitude, lahiriDeg) / 30) % 12;

  const refineCrossing = (t1: number, t2: number, targetS: number, entering: boolean): number => {
    let lo = t1;
    let hi = t2;
    for (let i = 0; i < 20; i++) {
      const mid = 0.5 * (lo + hi);
      const sMid = signAt(mid);
      const isInside = sMid === targetS;
      if (entering) {
        if (isInside) hi = mid;
        else lo = mid;
      } else {
        if (isInside) lo = mid;
        else hi = mid;
      }
    }
    return Math.round(0.5 * (lo + hi));
  };

  let inTarget = signAt(searchStartMs) === targetSignIdx;
  let currentStartMs = inTarget ? searchStartMs : 0;

  for (let ms = searchStartMs + stepMs; ms <= searchEndMs; ms += stepMs) {
    const s = signAt(ms);
    if (!inTarget && s === targetSignIdx) {
      currentStartMs = refineCrossing(ms - stepMs, ms, targetSignIdx, true);
      inTarget = true;
    } else if (inTarget && s !== targetSignIdx) {
      const exitMs = refineCrossing(ms - stepMs, ms, targetSignIdx, false);
      windows.push({ startMs: currentStartMs, endMs: exitMs });
      inTarget = false;
    }
  }
  if (inTarget) {
    windows.push({ startMs: currentStartMs, endMs: searchEndMs });
  }

  if (windows.length === 0) {
    return {
      startMs: targetReferenceMs,
      endMs: targetReferenceMs + 116 * 60000
    };
  }

  // Pick the window whose midpoint is closest to targetReferenceMs
  windows.sort((a, b) => {
    const midA = 0.5 * (a.startMs + a.endMs);
    const midB = 0.5 * (b.startMs + b.endMs);
    return Math.abs(midA - targetReferenceMs) - Math.abs(midB - targetReferenceMs);
  });

  return windows[0];
}

/**
 * Computes the 5 Auspicious Chaughadiya periods (प्रातः, अपराह्न, सायाह्न, रात्रि, उषाकाल)
 * for the given Hindu day and location.
 */
function computeFestivalChaughadiyaPeriods(
  varaIdx: number,
  sunriseMs: number,
  sunsetMs: number,
  nextSunriseMs: number,
  fmtTs: (ms: number) => string
): ChaughadiyaPeriodMuhuratRow[] {
  const DAY_ORDER = ['उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग'] as const;
  const NIGHT_ORDER = ['शुभ', 'अमृत', 'चर', 'रोग', 'काल', 'लाभ', 'उद्वेग'] as const;
  const DAY_START = [0, 3, 6, 2, 5, 1, 4];
  const NIGHT_START = [0, 2, 4, 6, 1, 3, 5];

  const v = ((varaIdx % 7) + 7) % 7;
  const daySlotMs = (sunsetMs - sunriseMs) / 8;
  const nightSlotMs = (nextSunriseMs - sunsetMs) / 8;

  const getDaySlot = (idx: number) => ({
    nameHindi: DAY_ORDER[(DAY_START[v] + idx) % 7],
    startMs: sunriseMs + idx * daySlotMs,
    endMs: sunriseMs + (idx + 1) * daySlotMs
  });

  const getNightSlot = (idx: number) => ({
    nameHindi: NIGHT_ORDER[(NIGHT_START[v] + idx) % 7],
    startMs: sunsetMs + idx * nightSlotMs,
    endMs: sunsetMs + (idx + 1) * nightSlotMs
  });

  // For each weekday 0..6, map the auspicious Chaughadiya slots (चर, लाभ, अमृत, शुभ)
  // into the 5 classical periods: प्रातः, अपराह्न, सायाह्न, रात्रि, उषाकाल.
  type SlotRef = { isNight: boolean; idx: number };
  const PERIOD_SLOTS_BY_WEEKDAY: Record<
    number,
    {
      pratah: SlotRef[];
      aparahna: SlotRef[];
      sayahna: SlotRef[];
      ratri: SlotRef[];
      ushakaal: SlotRef[];
    }
  > = {
    0: {
      // Sunday: प्रातः (चर, लाभ, अमृत), अपराह्न (शुभ), सायाह्न (शुभ, अमृत, चर), रात्रि (लाभ), उषाकाल (शुभ)
      pratah: [
        { isNight: false, idx: 1 },
        { isNight: false, idx: 2 },
        { isNight: false, idx: 3 }
      ],
      aparahna: [{ isNight: false, idx: 5 }],
      sayahna: [
        { isNight: true, idx: 0 },
        { isNight: true, idx: 1 },
        { isNight: true, idx: 2 }
      ],
      ratri: [{ isNight: true, idx: 5 }],
      ushakaal: [{ isNight: true, idx: 7 }]
    },
    1: {
      // Monday
      pratah: [
        { isNight: false, idx: 0 },
        { isNight: false, idx: 2 }
      ],
      aparahna: [{ isNight: false, idx: 5 }],
      sayahna: [
        { isNight: false, idx: 6 },
        { isNight: false, idx: 7 },
        { isNight: true, idx: 0 }
      ],
      ratri: [{ isNight: true, idx: 3 }],
      ushakaal: [
        { isNight: true, idx: 5 },
        { isNight: true, idx: 6 },
        { isNight: true, idx: 7 }
      ]
    },
    2: {
      // Tuesday
      pratah: [{ isNight: false, idx: 2 }],
      aparahna: [
        { isNight: false, idx: 3 },
        { isNight: false, idx: 4 }
      ],
      sayahna: [{ isNight: false, idx: 6 }],
      ratri: [
        { isNight: true, idx: 1 },
        { isNight: true, idx: 3 },
        { isNight: true, idx: 4 }
      ],
      ushakaal: [{ isNight: true, idx: 5 }]
    },
    3: {
      // Wednesday
      pratah: [
        { isNight: false, idx: 0 },
        { isNight: false, idx: 1 }
      ],
      aparahna: [{ isNight: false, idx: 3 }],
      sayahna: [
        { isNight: false, idx: 6 },
        { isNight: false, idx: 7 }
      ],
      ratri: [
        { isNight: true, idx: 1 },
        { isNight: true, idx: 2 },
        { isNight: true, idx: 3 }
      ],
      ushakaal: [{ isNight: true, idx: 6 }]
    },
    4: {
      // Thursday
      pratah: [{ isNight: false, idx: 0 }],
      aparahna: [
        { isNight: false, idx: 3 },
        { isNight: false, idx: 4 },
        { isNight: false, idx: 5 }
      ],
      sayahna: [
        { isNight: false, idx: 7 },
        { isNight: true, idx: 0 },
        { isNight: true, idx: 1 }
      ],
      ratri: [{ isNight: true, idx: 4 }],
      ushakaal: [
        { isNight: true, idx: 6 },
        { isNight: true, idx: 7 }
      ]
    },
    5: {
      // Friday
      pratah: [
        { isNight: false, idx: 0 },
        { isNight: false, idx: 1 },
        { isNight: false, idx: 2 }
      ],
      aparahna: [{ isNight: false, idx: 4 }],
      sayahna: [{ isNight: false, idx: 7 }],
      ratri: [
        { isNight: true, idx: 2 },
        { isNight: true, idx: 4 }
      ],
      ushakaal: [
        { isNight: true, idx: 5 },
        { isNight: true, idx: 6 }
      ]
    },
    6: {
      // Saturday
      pratah: [{ isNight: false, idx: 1 }],
      aparahna: [
        { isNight: false, idx: 4 },
        { isNight: false, idx: 5 }
      ],
      sayahna: [
        { isNight: false, idx: 6 },
        { isNight: true, idx: 0 }
      ],
      ratri: [
        { isNight: true, idx: 2 },
        { isNight: true, idx: 3 },
        { isNight: true, idx: 4 }
      ],
      ushakaal: [{ isNight: true, idx: 7 }]
    }
  };

  const config = PERIOD_SLOTS_BY_WEEKDAY[v];
  const PERIOD_META: {
    key: 'pratah' | 'aparahna' | 'sayahna' | 'ratri' | 'ushakaal';
    title: string;
    refs: SlotRef[];
  }[] = [
    { key: 'pratah', title: 'प्रातः मुहूर्त', refs: config.pratah },
    { key: 'aparahna', title: 'अपराह्न मुहूर्त', refs: config.aparahna },
    { key: 'sayahna', title: 'सायाह्न मुहूर्त', refs: config.sayahna },
    { key: 'ratri', title: 'रात्रि मुहूर्त', refs: config.ratri },
    { key: 'ushakaal', title: 'उषाकाल मुहूर्त', refs: config.ushakaal }
  ];

  return PERIOD_META.map(p => {
    const resolved = p.refs.map(r => (r.isNight ? getNightSlot(r.idx) : getDaySlot(r.idx)));
    // Group contiguous slots into intervals
    const groups: { names: string[]; startMs: number; endMs: number }[] = [];
    for (const s of resolved) {
      const prev = groups[groups.length - 1];
      if (prev && Math.abs(s.startMs - prev.endMs) < 120000) {
        prev.names.push(s.nameHindi);
        prev.endMs = s.endMs;
      } else {
        groups.push({ names: [s.nameHindi], startMs: s.startMs, endMs: s.endMs });
      }
    }

    const allNames = resolved.map(s => s.nameHindi).join(', ');
    const rangeParts = groups.map(g => `${fmtTs(g.startMs)} से ${fmtTs(g.endMs)} तक`);
    const firstStart = fmtTs(groups[0].startMs);
    const lastEnd = fmtTs(groups[groups.length - 1].endMs);

    return {
      periodKey: p.key,
      periodLabelHindi: `${p.title} (${allNames})`,
      chaughadiyaNamesHindi: allNames,
      timeRangeHindi: rangeParts.join(' • '),
      startTimeHindi: firstStart,
      endTimeHindi: lastEnd
    };
  });
}

/**
 * Calculates the complete 3-Section Festival Muhurat Screen data for a clicked festival, date, and city.
 */
export function calculateFestivalMuhuratScreenData(
  dateStr: string,
  city: CityLocation,
  festival?: CalculatedFestival | null,
  customFestivalNameHindi?: string,
  timeFormat: PanchangTimeFormat = '12h'
): FestivalMuhuratScreenData {
  if (typeof dateStr !== 'string' || !dateStr.trim()) {
    throw new Error('अमान्य तिथि (Invalid date argument in calculateFestivalMuhuratScreenData).');
  }
  const [year, month, day] = dateStr.trim().split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`अमान्य तिथि प्रारूप: "${dateStr}" (YYYY-MM-DD आवश्यक है)`);
  }
  if (!city || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) {
    throw new Error('अमान्य स्थान निर्देशांक (Invalid city coordinates in calculateFestivalMuhuratScreenData).');
  }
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
  const dayMs = Math.max(3600000, sunsetMs - sunriseMs);
  const nightMs = Math.max(3600000, nextSunriseMs - sunsetMs);

  const pradoshaStartMs = ts.pradoshaStartMs ?? sunsetMs;
  const pradoshaEndMs = ts.pradoshaEndMs ?? sunsetMs + 0.2 * nightMs;
  const nishitaStartMs = ts.nishitaStartMs ?? sunsetMs + (7 / 15) * nightMs;
  const nishitaEndMs = ts.nishitaEndMs ?? sunsetMs + (8 / 15) * nightMs;
  const madhyahnaStartMs = ts.madhyahnaStartMs ?? sunriseMs + 0.4 * dayMs;
  const madhyahnaEndMs = ts.madhyahnaEndMs ?? sunriseMs + 0.6 * dayMs;
  const aparahnaStartMs = ts.aparahnaStartMs ?? sunriseMs + 0.6 * dayMs;
  const aparahnaEndMs = ts.aparahnaEndMs ?? sunriseMs + 0.8 * dayMs;

  const fmtTs = (ms: number, includeDateIfNextDay: boolean = true) =>
    formatPanchangTimestamp(
      ms,
      dateStr,
      effectiveTzOffset,
      timezoneId,
      timeFormat,
      includeDateIfNextDay
    );

  // Clean display name of the clicked festival
  const rawFestName = (
    customFestivalNameHindi ||
    festival?.hindiName ||
    panchang.tithi.hindiName
  ).trim();
  const cleanFestivalName =
    rawFestName === 'दीपावली (महालक्ष्मी पूजन)'
      ? 'लक्ष्मी पूजा (दीपावली)'
      : rawFestName;

  const weekdayIdx = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const weekdayHindi = HINDI_WEEKDAYS_FULL[weekdayIdx] || panchang.vara.hindiName;
  const monthHindi = HINDI_GREGORIAN_MONTHS[(month - 1 + 12) % 12];
  const formattedDateHindi = `${weekdayHindi}, ${monthHindi} ${day}, ${year}`;

  // 1. Resolve Festival Target Tithi & its exact start/end timestamps
  const { tithiNumber, tithiNameHindi } = resolveFestivalTargetTithiNumber(
    panchang,
    festival,
    cleanFestivalName
  );
  const { tithiStartMs, tithiEndMs } = findExactTithiWindowMs(
    tithiNumber,
    sunriseMs,
    nextSunriseMs
  );

  const tithiStartFormatted = formatTithiBoundaryDateTimeHindi(
    tithiStartMs,
    effectiveTzOffset,
    timezoneId,
    timeFormat
  );
  const tithiEndFormatted = formatTithiBoundaryDateTimeHindi(
    tithiEndMs,
    effectiveTzOffset,
    timezoneId,
    timeFormat
  );

  // 2. Compute exact Vrishabha Kaal (Vrishabha Lagna, sign index 1) and Simha Lagna (sign index 4)
  const jdAtSunrise = sunriseMs / 86400000 + 2440587.5;
  const lahiriDeg = getLahiriAyanamsha(jdAtSunrise);

  const vrishabhaWindow = findExactLagnaWindowMs(
    1, // Vrishabha (Taurus: 30°..60°)
    sunriseMs - 4 * 3600000,
    nextSunriseMs + 4 * 3600000,
    pradoshaStartMs + 3600000,
    city.latitude,
    city.longitude,
    lahiriDeg
  );

  const simhaWindow = findExactLagnaWindowMs(
    4, // Simha (Leo: 120°..150°)
    sunsetMs - 2 * 3600000,
    nextSunriseMs + 6 * 3600000,
    0.5 * (nishitaStartMs + nishitaEndMs),
    city.latitude,
    city.longitude,
    lahiriDeg
  );

  // 3. Compute Festival-Specific Main Puja Muhurat in Section 1 (Pradosh Kaal Muhurat)
  const intersect = (aStart: number, aEnd: number, bStart: number, bEnd: number) => {
    const s = Math.max(aStart, bStart);
    const e = Math.min(aEnd, bEnd);
    return e > s + 5 * 60000 ? { startMs: s, endMs: e } : null;
  };

  const shortFestTitle = cleanFestivalName.replace(/\s*\(.*?\)/g, '').trim();
  let mainPujaStartMs = pradoshaStartMs;
  let mainPujaEndMs = pradoshaEndMs;
  const mainPujaLabelHindi = shortFestTitle.endsWith('पूजा')
    ? `${shortFestTitle} मुहूर्त`
    : `${shortFestTitle} पूजा मुहूर्त`;

  const festId = (festival?.id || '').toLowerCase();
  const isNarakaOrKaliChaudas =
    festId.includes('naraka_chaturdashi') ||
    festId.includes('kali_chaudas') ||
    cleanFestivalName.includes('नरक चतुर्दशी') ||
    cleanFestivalName.includes('काली चौदस') ||
    cleanFestivalName.includes('छोटी दीपावली') ||
    cleanFestivalName.includes('रूप चौदस');
  const isLakshmiOrDiwali =
    !isNarakaOrKaliChaudas && (
      festId.includes('diwali') ||
      cleanFestivalName.includes('लक्ष्मी पूजा') ||
      cleanFestivalName.includes('महालक्ष्मी') ||
      cleanFestivalName.includes('दीपावली') ||
      cleanFestivalName.includes('दीवाली')
    );

  if (isLakshmiOrDiwali) {
    const pvOverlap = intersect(
      pradoshaStartMs,
      pradoshaEndMs,
      vrishabhaWindow.startMs,
      vrishabhaWindow.endMs
    );
    if (pvOverlap) {
      const pvtOverlap = intersect(
        pvOverlap.startMs,
        pvOverlap.endMs,
        tithiStartMs,
        tithiEndMs
      );
      mainPujaStartMs = pvtOverlap ? pvtOverlap.startMs : pvOverlap.startMs;
      mainPujaEndMs = pvtOverlap ? pvtOverlap.endMs : pvOverlap.endMs;
    } else {
      const ptOverlap = intersect(pradoshaStartMs, pradoshaEndMs, tithiStartMs, tithiEndMs);
      mainPujaStartMs = ptOverlap ? ptOverlap.startMs : pradoshaStartMs;
      mainPujaEndMs = ptOverlap ? ptOverlap.endMs : pradoshaEndMs;
    }
  } else if (
    festId.includes('ram_navami') ||
    cleanFestivalName.includes('रामनवमी') ||
    cleanFestivalName.includes('विनायक') ||
    cleanFestivalName.includes('गणेश चतुर्थी')
  ) {
    // Madhyahna-vyapini festivals: show Madhyahna Puja Muhurat (or its overlap with Tithi)
    const mtOverlap = intersect(madhyahnaStartMs, madhyahnaEndMs, tithiStartMs, tithiEndMs);
    mainPujaStartMs = mtOverlap ? mtOverlap.startMs : madhyahnaStartMs;
    mainPujaEndMs = mtOverlap ? mtOverlap.endMs : madhyahnaEndMs;
  } else if (
    cleanFestivalName.includes('विजयादशमी') ||
    cleanFestivalName.includes('दशहरा')
  ) {
    const atOverlap = intersect(aparahnaStartMs, aparahnaEndMs, tithiStartMs, tithiEndMs);
    mainPujaStartMs = atOverlap ? atOverlap.startMs : aparahnaStartMs;
    mainPujaEndMs = atOverlap ? atOverlap.endMs : aparahnaEndMs;
  } else if (
    festId.includes('sankashti') ||
    cleanFestivalName.includes('संकष्टी') ||
    cleanFestivalName.includes('करवा चौथ')
  ) {
    // Chandrodaya / Pradosh Puja window
    const moonriseMs = ts.eveningMoonriseMs ?? ts.moonriseMs ?? pradoshaStartMs;
    const effectiveStart =
      moonriseMs >= sunsetMs - 3600000 && moonriseMs <= nextSunriseMs
        ? Math.min(pradoshaStartMs, moonriseMs)
        : pradoshaStartMs;
    const effectiveEnd =
      moonriseMs >= sunsetMs - 3600000 && moonriseMs <= nextSunriseMs
        ? Math.max(pradoshaEndMs, moonriseMs + 60 * 60000)
        : pradoshaEndMs;
    const ctOverlap = intersect(effectiveStart, effectiveEnd, tithiStartMs, tithiEndMs);
    mainPujaStartMs = ctOverlap ? ctOverlap.startMs : effectiveStart;
    mainPujaEndMs = ctOverlap ? ctOverlap.endMs : effectiveEnd;
  } else {
    // Standard Pradosh / Evening overlap with the festival's Tithi (or Pradosh + Vrishabha overlap)
    const ptOverlap = intersect(pradoshaStartMs, pradoshaEndMs, tithiStartMs, tithiEndMs);
    if (ptOverlap) {
      const pvt = intersect(
        ptOverlap.startMs,
        ptOverlap.endMs,
        vrishabhaWindow.startMs,
        vrishabhaWindow.endMs
      );
      mainPujaStartMs = pvt ? pvt.startMs : ptOverlap.startMs;
      mainPujaEndMs = pvt ? pvt.endMs : ptOverlap.endMs;
    } else {
      const pvOverlap = intersect(
        pradoshaStartMs,
        pradoshaEndMs,
        vrishabhaWindow.startMs,
        vrishabhaWindow.endMs
      );
      mainPujaStartMs = pvOverlap ? pvOverlap.startMs : pradoshaStartMs;
      mainPujaEndMs = pvOverlap ? pvOverlap.endMs : pradoshaEndMs;
    }
  }

  // 4. Compute Nishita Kaal Main Puja Muhurat in Section 2
  const ntOverlap = intersect(nishitaStartMs, nishitaEndMs, tithiStartMs, tithiEndMs);
  const nishitaPujaStartMs = ntOverlap ? ntOverlap.startMs : nishitaStartMs;
  const nishitaPujaEndMs = ntOverlap ? ntOverlap.endMs : nishitaEndMs;

  // 5. Compute Chaughadiya Puja Muhurat rows for Section 3
  const chaughadiyaRows = computeFestivalChaughadiyaPeriods(
    weekdayIdx,
    sunriseMs,
    sunsetMs,
    nextSunriseMs,
    ms => fmtTs(ms, true)
  );

  const chaughadiyaSubHeadingHindi = shortFestTitle.endsWith('पूजा')
    ? `${shortFestTitle} के लिए शुभ चौघड़िया मुहूर्त`
    : `${shortFestTitle} पूजा के लिए शुभ चौघड़िया मुहूर्त`;

  // Determine festival archetype
  const isDhanteras =
    festId.includes('dhanteras') ||
    cleanFestivalName.includes('धनतेरस') ||
    cleanFestivalName.includes('धन्वंतरि');

  const isEkadashi =
    festId.includes('ekadashi') ||
    cleanFestivalName.includes('एकादशी');

  const isPradosh =
    (festId.includes('pradosh') || cleanFestivalName.includes('प्रदोष')) &&
    !isEkadashi &&
    !isDhanteras;

  const isDiwali =
    !isDhanteras &&
    isLakshmiOrDiwali;

  const isShivaratri =
    festId.includes('shivaratri') || cleanFestivalName.includes('शिवरात्रि');

  const isJanmashtami =
    festId.includes('janm') || cleanFestivalName.includes('जन्माष्टमी');

  const isSankashtiOrKarwa =
    cleanFestivalName.includes('संकष्टी') ||
    cleanFestivalName.includes('संकट चतुर्थी') ||
    cleanFestivalName.includes('करवा चौथ') ||
    festId.includes('sankashti');

  const isGaneshChaturthi = !isSankashtiOrKarwa && (
    cleanFestivalName.includes('गणेश चतुर्थी') ||
    cleanFestivalName.includes('विनायक') ||
    festId.includes('vinayaka') ||
    festId.includes('ganesh_chaturthi')
  );

  const isRamNavami =
    cleanFestivalName.includes('रामनवमी') || festId.includes('ram_navami');

  const isChhath =
    cleanFestivalName.includes('छठ') ||
    cleanFestivalName.includes('सूर्य षष्ठी') ||
    festId.includes('chhath');

  const isHolikaDahan =
    cleanFestivalName.includes('होलिका') || festId.includes('holika');

  const isRakshaBandhan =
    cleanFestivalName.includes('रक्षा बन्धन') ||
    cleanFestivalName.includes('राखी') ||
    festId.includes('raksha');

  let festivalType: FestivalMuhuratType = 'general';
  if (isEkadashi) festivalType = 'ekadashi';
  else if (isDhanteras) festivalType = 'dhanteras';
  else if (isDiwali) festivalType = 'diwali';
  else if (isPradosh) festivalType = 'pradosh';
  else if (isShivaratri) festivalType = 'shivaratri';
  else if (isJanmashtami) festivalType = 'janmashtami';
  else if (isGaneshChaturthi) festivalType = 'ganesh_chaturthi';
  else if (isSankashtiOrKarwa) festivalType = 'sankashti_karwa';
  else if (isRamNavami) festivalType = 'ram_navami';
  else if (isChhath) festivalType = 'chhath';
  else if (isHolikaDahan) festivalType = 'holika_dahan';
  else if (isRakshaBandhan) festivalType = 'raksha_bandhan';

  // Ekadashi Specific Calculation (100% Offline Ekadashi Parana Engine)
  let ekadashiSection: FestivalMuhuratScreenData['ekadashiSection'] = undefined;
  if (isEkadashi) {
    const advParana = calculateAdvancedEkadashiParana(
      dateStr,
      city,
      cleanFestivalName,
      timeFormat
    );

    const ekaStartFormatted = formatTithiBoundaryDateTimeHindi(
      advParana.ekadashiStartMs,
      effectiveTzOffset,
      timezoneId,
      timeFormat
    );
    const ekaEndFormatted = formatTithiBoundaryDateTimeHindi(
      advParana.ekadashiEndMs,
      effectiveTzOffset,
      timezoneId,
      timeFormat
    );

    ekadashiSection = {
      festivalTitleHindi: cleanFestivalName,
      weekdayAndDateHindi: formattedDateHindi,
      tithiStartLabelHindi: 'एकादशी तिथि प्रारम्भ',
      tithiStartTimeHindi: ekaStartFormatted,
      tithiEndLabelHindi: 'एकादशी तिथि समाप्त',
      tithiEndTimeHindi: ekaEndFormatted,
      ekadashiStartMs: advParana.ekadashiStartMs,
      ekadashiEndMs: advParana.ekadashiEndMs,
      paranaDateHindi: advParana.primaryParana.paranaDateFormattedHindi,
      paranaTimeRangeHindi: advParana.primaryParana.paranaTimeRangeFormatted,
      paranaDurationHindi: advParana.primaryParana.paranaDurationFormatted,
      hariVasaraEndHindi: advParana.primaryParana.isHariVasaraAfterSunrise
        ? `${advParana.primaryParana.hariVasaraEndTimeFormatted} बजे`
        : 'प्रातः सूर्योदय पूर्व समाप्त',
      dwadashiEndHindi: `${advParana.primaryParana.dwadashiEndTimeFormatted} बजे`,
      paranaRulesHindi: advParana.shastricNotesHindi,

      // 100% Offline Detailed Fields
      sunriseTimeHindi: advParana.primaryParana.sunriseTimeFormatted,
      pratahkaalEndHindi: advParana.primaryParana.pratahkaalEndTimeFormatted,
      sangavaEndHindi: advParana.primaryParana.sangavaEndTimeFormatted,
      madhyahnaStartHindi: advParana.primaryParana.madhyahnaStartTimeFormatted,
      madhyahnaEndHindi: advParana.primaryParana.madhyahnaEndTimeFormatted,
      aparahnaStartHindi: advParana.primaryParana.aparahnaStartTimeFormatted,
      dwadashiStartHindi: advParana.primaryParana.dwadashiStartTimeFormatted,
      ruleAppliedNameHindi: advParana.primaryParana.ruleApplied,
      ruleExplanationHindi: advParana.primaryParana.ruleExplanationHindi,
      shastricReferenceHindi: advParana.primaryParana.shastricReferenceHindi,
      areDatesSame: advParana.areDatesSame,
      smarthaParana: advParana.smartha,
      vaishnavaParana: advParana.vaishnava
    };
  }

  // Madhyahna Section
  let madhyahnaSection: FestivalMuhuratScreenData['madhyahnaSection'] = undefined;
  if (isGaneshChaturthi || isRamNavami) {
    const mainLabel = isGaneshChaturthi ? 'गणेश पूजा मुहूर्त' : 'श्रीराम जन्म मुहूर्त';
    const mtOverlap = intersect(madhyahnaStartMs, madhyahnaEndMs, tithiStartMs, tithiEndMs);
    const mStart = mtOverlap ? mtOverlap.startMs : madhyahnaStartMs;
    const mEnd = mtOverlap ? mtOverlap.endMs : madhyahnaEndMs;
    madhyahnaSection = {
      sectionTitleHindi: 'मध्याह्न पूजा मुहूर्त',
      mainPujaLabelHindi: mainLabel,
      mainPujaTimeRangeHindi: `${fmtTs(mStart)} से ${fmtTs(mEnd)} तक`,
      mainPujaDurationHindi: `अवधि - ${formatMuhuratDurationHindi(mEnd - mStart)}`,
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted,
      notesHindi: isGaneshChaturthi
        ? 'भगवान गणेश जी का प्राकट्य मध्याह्न काल में हुआ था, अतः इसी समय स्थापना व पूजन सर्वश्रेष्ठ है।'
        : 'भगवान श्रीराम का जन्म चैत्र शुक्ल नवमी के मध्याह्न काल में हुआ था।'
    };
  }

  // Chandrodaya Section
  let chandrodayaSection: FestivalMuhuratScreenData['chandrodayaSection'] = undefined;
  if (isSankashtiOrKarwa) {
    const moonriseMs = ts.eveningMoonriseMs ?? ts.moonriseMs ?? sunsetMs;
    chandrodayaSection = {
      sectionTitleHindi: 'सायंकाल पूजन एवं चन्द्र दर्शन मुहूर्त',
      pujaTimeRangeHindi: `${fmtTs(pradoshaStartMs)} से ${fmtTs(pradoshaEndMs)} तक`,
      moonriseTimeHindi: fmtTs(moonriseMs),
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted
    };
  }

  // Dhanteras Section
  let dhanterasSection: FestivalMuhuratScreenData['dhanterasSection'] = undefined;
  if (isDhanteras) {
    const pvOverlap = intersect(
      pradoshaStartMs,
      pradoshaEndMs,
      vrishabhaWindow.startMs,
      vrishabhaWindow.endMs
    );
    let dhanStart = pradoshaStartMs;
    let dhanEnd = pradoshaEndMs;
    if (pvOverlap) {
      const pvtOverlap = intersect(pvOverlap.startMs, pvOverlap.endMs, tithiStartMs, tithiEndMs);
      dhanStart = pvtOverlap ? pvtOverlap.startMs : pvOverlap.startMs;
      dhanEnd = pvtOverlap ? pvtOverlap.endMs : pvOverlap.endMs;
    } else {
      const ptOverlap = intersect(pradoshaStartMs, pradoshaEndMs, tithiStartMs, tithiEndMs);
      dhanStart = ptOverlap ? ptOverlap.startMs : pradoshaStartMs;
      dhanEnd = ptOverlap ? ptOverlap.endMs : pradoshaEndMs;
    }

    let kuberStart = pradoshaStartMs;
    let kuberEnd = pradoshaEndMs;
    const ptOverlap = intersect(pradoshaStartMs, pradoshaEndMs, tithiStartMs, tithiEndMs);
    if (ptOverlap) {
      kuberStart = ptOverlap.startMs;
      kuberEnd = ptOverlap.endMs;
    }

    const yamaStartMs = sunsetMs;
    const yamaEndMs = sunsetMs + 48 * 60000;

    dhanterasSection = {
      sectionTitleHindi: 'धनतेरस (धनत्रयोदशी) पूजा मुहूर्त',
      festivalTitleHindi: cleanFestivalName,
      weekdayAndDateHindi: formattedDateHindi,
      dhanvantariPujaLabelHindi: 'भगवान धन्वंतरि पूजा मुहूर्त',
      dhanvantariPujaTimeRangeHindi: `${fmtTs(dhanStart)} से ${fmtTs(dhanEnd)} तक`,
      dhanvantariPujaDurationHindi: `अवधि - ${formatMuhuratDurationHindi(dhanEnd - dhanStart)}`,
      kuberPujaLabelHindi: 'भगवान कुबेर पूजा मुहूर्त',
      kuberPujaTimeRangeHindi: `${fmtTs(kuberStart)} से ${fmtTs(kuberEnd)} तक`,
      kuberPujaDurationHindi: `अवधि - ${formatMuhuratDurationHindi(kuberEnd - kuberStart)}`,
      yamaDeepdanLabelHindi: 'यम दीपदान समय',
      yamaDeepdanTimeRangeHindi: `${fmtTs(yamaStartMs)} से ${fmtTs(yamaEndMs)} तक`,
      pradoshKaalLabelHindi: 'प्रदोष काल',
      pradoshKaalTimeRangeHindi: `${fmtTs(pradoshaStartMs)} से ${fmtTs(pradoshaEndMs)} तक`,
      vrishabhaKaalLabelHindi: 'वृषभ काल (स्थिर लग्न)',
      vrishabhaKaalTimeRangeHindi: `${fmtTs(vrishabhaWindow.startMs)} से ${fmtTs(vrishabhaWindow.endMs)} तक`,
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted
    };
  }

  // Chhath Section
  let chhathSection: FestivalMuhuratScreenData['chhathSection'] = undefined;
  if (isChhath) {
    const sandhyaStart = sunsetMs - 35 * 60000;
    const sandhyaEnd = sunsetMs;
    const ushaStart = nextSunriseMs;
    const ushaEnd = nextSunriseMs + 45 * 60000;

    chhathSection = {
      sectionTitleHindi: 'छठ पूजा अर्घ्य मुहूर्त',
      festivalTitleHindi: cleanFestivalName,
      sandhyaArghyaLabelHindi: 'सायंकालीन (संध्या) अर्घ्य मुहूर्त',
      sandhyaArghyaTimeHindi: `${fmtTs(sandhyaStart)} से ${fmtTs(sandhyaEnd)} तक`,
      sandhyaArghyaSunsetHindi: `सूर्यास्त: ${fmtTs(sunsetMs)}`,
      ushaArghyaLabelHindi: 'प्रातःकालीन (उषा) अर्घ्य मुहूर्त',
      ushaArghyaTimeHindi: `${fmtTs(ushaStart)} से ${fmtTs(ushaEnd)} तक`,
      ushaArghyaSunriseHindi: `सूर्योदय: ${fmtTs(nextSunriseMs)}`,
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted
    };
  }

  return {
    festivalId: festival?.id || `fest_${dateStr}_${cleanFestivalName}`,
    festivalNameHindi: cleanFestivalName,
    dateStr,
    weekdayHindi,
    formattedDateHindi,
    cityNameHindi: city.hindiName,
    effectiveTimezoneOffsetHours: effectiveTzOffset,
    tithiNumber,
    tithiNameHindi,

    festivalType,
    isEkadashi,
    isDhanteras,
    isPradosh,
    isDiwali,
    isShivaratri,
    isJanmashtami,
    isGaneshChaturthi,
    isSankashtiOrKarwa,
    isRamNavami,
    isChhath,
    isHolikaDahan,
    isRakshaBandhan,

    ekadashiSection,
    dhanterasSection,
    chhathSection,
    madhyahnaSection,
    chandrodayaSection,

    pradoshSection: {
      sectionTitleHindi: 'प्रदोष काल मुहूर्त',
      festivalTitleHindi: cleanFestivalName,
      weekdayAndDateHindi: formattedDateHindi,
      mainPujaLabelHindi,
      mainPujaTimeRangeHindi: `${fmtTs(mainPujaStartMs)} से ${fmtTs(mainPujaEndMs)} तक`,
      mainPujaDurationHindi: `अवधि - ${formatMuhuratDurationHindi(mainPujaEndMs - mainPujaStartMs)}`,
      pradoshKaalLabelHindi: 'प्रदोष काल',
      pradoshKaalTimeRangeHindi: `${fmtTs(pradoshaStartMs)} से ${fmtTs(pradoshaEndMs)} तक`,
      vrishabhaKaalLabelHindi: 'वृषभ काल',
      vrishabhaKaalTimeRangeHindi: `${fmtTs(vrishabhaWindow.startMs)} से ${fmtTs(vrishabhaWindow.endMs)} तक`,
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted
    },

    nishitaSection: {
      sectionTitleHindi: 'निशीथ काल मुहूर्त',
      mainPujaLabelHindi: 'मुख्य पूजा मुहूर्त',
      mainPujaTimeRangeHindi: `${fmtTs(nishitaPujaStartMs)} से ${fmtTs(nishitaPujaEndMs)} तक`,
      mainPujaDurationHindi: `अवधि - ${formatMuhuratDurationHindi(nishitaPujaEndMs - nishitaPujaStartMs)}`,
      nishitaKaalLabelHindi: 'निशीथ काल',
      nishitaKaalTimeRangeHindi: `${fmtTs(nishitaStartMs)} से ${fmtTs(nishitaEndMs)} तक`,
      simhaLagnaLabelHindi: 'सिंह लग्न',
      simhaLagnaTimeRangeHindi: `${fmtTs(simhaWindow.startMs)} से ${fmtTs(simhaWindow.endMs)} तक`,
      tithiStartLabelHindi: `${tithiNameHindi} तिथि प्रारम्भ`,
      tithiStartTimeHindi: tithiStartFormatted,
      tithiEndLabelHindi: `${tithiNameHindi} तिथि समाप्त`,
      tithiEndTimeHindi: tithiEndFormatted
    },

    chaughadiyaSection: {
      sectionTitleHindi: 'चौघड़िया पूजा मुहूर्त',
      subHeadingHindi: chaughadiyaSubHeadingHindi,
      rows: chaughadiyaRows
    }
  };
}
