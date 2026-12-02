/**
 * Muhurat calculation engine (मुहूर्त इंजन): astronomical timing and conventional
 * lookup tables. Classical attribution of individual tables is NOT equivalent
 * to verse-by-verse verification of every recommendation.
 *
 * Classical Convention Documented:
 * - Primary Texts:
 *   1. Muhurta Chintamani (आचार्य राम दैवज्ञ कृत 'मुहूर्त चिन्तामणि' — शुभाशुभ प्रकरण, नक्षत्र प्रकरण, संस्कार प्रकरण, विवाह प्रकरण, वास्तु प्रकरण)
 *   2. Muhurta Martanda (नारायण भट्ट कृत 'मुहूर्त मार्तण्ड')
 *   3. Kalamrita & Dharma Sindhu (कालामृत एवं धर्मसिन्धु — वर्ज्यम्/विषघटी, अमृतघटी, भद्रा वास, गुरु-शुक्र मौढ्य एवं संक्रान्ति विचार)
 *
 * - Authoritative Astronomical Integration:
 *   Uses `calculateDailyPanchang`, `calculateVedicPlanets`, and `calculateAscendant` directly from
 *   `./astronomy.ts` (offline Astronomy Engine ephemeris with configured sidereal ayanamsha).
 *   Zero duplicate ephemeris calculations and zero static/sample ceremony Muhurat placeholders.
 */

import * as Astronomy from 'astronomy-engine';
import {
  calculateDailyPanchang,
  calculateVedicPlanets,
  calculateAscendant,
  normalizeDeg,
  getMoonSunDifference,
  getSiderealMoonLongitude,
  getSiderealSunMoonSum,
  PanchangInfo,
  PlanetPosition,
  ZODIAC_SIGNS,
  NAKSHATRAS,
  TITHI_HINDI_NAMES,
  YOGA_NAMES,
  KARANA_NAMES
} from './astronomy.ts';
import { CityLocation } from './citiesData.ts';
import { getActiveAppLocation, getTodayDateString, localTimeToUtc } from './timezoneEngine.ts';
import {VIVAH_MC_6_55_NAKSHATRAS,VIVAH_MC_6_55_TITHIS,
  MUNDAN_MC_5_29_NAKSHATRAS,MUNDAN_MC_5_29_TITHIS,
  MUHURAT_VERSIONED_VERIFICATION} from './muhuratVersionedRuleEngine.ts';

export type CeremonyCategory =
  | 'Vivah'
  | 'Griha Pravesh'
  | 'Namkaran'
  | 'Mundan'
  | 'Vehicle'
  | 'Property'
  | 'Business'
  | 'General';

export interface TimeIntervalDec {
  startDec: number; // Decimal hours from local midnight (can be < 0 or >= 24)
  endDec: number;
  startTime: string;
  endTime: string;
  labelHindi?: string;
}

export interface MuhuratItem {
  id: string;
  category: CeremonyCategory;
  categoryHindi: string;
  name: string;
  hindiName: string;
  dateStr: string;
  dateIso: string; // YYYY-MM-DD
  timeRange: string;
  startTime: string;
  endTime: string;
  sunrise: string;
  sunset: string;
  tithi: string;
  tithiNumber: number;
  paksha: 'Shukla' | 'Krishna';
  vara: string;
  varaNumber: number;
  nakshatra: string;
  nakshatraIndex: number;
  yoga: string;
  yogaIndex: number;
  karana: string;
  lagna: string;
  lagnaSignIndex: number;
  suitability: 'Most Auspicious (अति शुभ)' | 'Auspicious (शुभ)' | 'Average (मध्यम)';
  score: number;
  notesHindi: string;
  locationName?: string;
  timezoneId?: string;
  /** A ceremony's complete edition-wise validation is not yet available. */
  classicalSourceValidation?: 'PARTIAL' | 'UNVERIFIED';
  ruleSummary: {
    rahuKaalAvoided: boolean;
    varjyamAvoided: boolean;
    bhadraAvoided: boolean;
    sankrantiClear: boolean;
    guruShukraUdaya: boolean;
    eighthHouseLagnaShuddhi: boolean;
    agnivasaPrithvi?: boolean;
  };
}

export interface ChoghadiyaSlot {
  name: string;
  hindiName: string;
  type: 'Amrit' | 'Shubh' | 'Labh' | 'Char' | 'Rog' | 'Kaal' | 'Udveg';
  typeHindi: string;
  nature: 'Auspicious' | 'Neutral' | 'Inauspicious';
  natureHindi: string;
  startTime: string;
  endTime: string;
}

/**
 * Documented Classical Muhurta Shastra Convention
 */
export const MUHURAT_SHASTRA_CONVENTION = {
  authorityTexts: [
    'Muhurta Chintamani (Acharya Rama Daivajna)',
    'Muhurta Martanda (Narayana Bhatta)',
    'Kalamrita (Nakshatra Tyajya/Varjyam & Amrita Ghati Tables)',
    'Dharma Sindhu (Kasinatha Upadhyaya)'
  ],
  ayanamsha: 'Lahiri (Chitra Paksha) Continuous Sidereal',
  varjyamRule:
    'Classical 27-Nakshatra Vishaghati (Tyajya) onset table in Ghatis (out of 60 Ghatis of true Nakshatra span) with 4-Ghati (1/15th of Nakshatra duration) span.',
  amritKaalRule:
    'Classical 27-Nakshatra Amrita Ghati onset table in Ghatis (out of 60 Ghatis of true Nakshatra span) with 4-Ghati (1/15th of Nakshatra duration) span.',
  bhadraRule:
    'Vishti Karana (Chara Karana indices 7,14,21,28,35,42,49,56; not Vanija indices 6,13,...) with Moon-sign Bhadra Vasa at the interval midpoint: Mesha/Vrishabha/Mithuna/Vrishchika -> Svarga, Kanya/Tula/Dhanu/Makara -> Patala, Karka/Simha/Kumbha/Meena -> Mrityuloka (Prithvi, strictly avoided). Other traditions may still avoid all Bhadra.',
  guruShukraAstaRule:
    'Jupiter combust within 11° of Sun; Venus combust within 10° (direct) or 8° (retrograde) of Sun. Prohibits Vivah, Griha Pravesh, and Mundan (Maudhya Dosha).',
  sankrantiAndKharmasRule:
    'Solar Sankranti days prohibit auspicious Samskaras. Sun in Dhanu (8) or Meena (11) (Kharmas/Malamas) and Adhika/Kshaya Masa prohibit Vivah, Griha Pravesh, and Mundan.',
  lagnaRule:
    'True local sidereal Ascendant transit windows with 8th-house (Ashtama) malefic-free check, Kendra/Trikona benefic check, and subtraction of Rahu Kaal, Varjyam, and Bhadra.'
} as const;

/** Public, reproducible evidence ledger. A single dated comparison does not
 * validate every tradition/era or the entire ceremony recommendation system. */
export const MUHURAT_SOURCE_AUDIT = [
  {
    method:'विवाह नक्षत्र/रिक्ता-अमावस्या मूल श्लोक',status:'VERSE_LEVEL_PARTIAL',
    source:'मुहूर्त चिन्तामणि 6.55; संस्कृत पाठ, मुद्रित क्रमांक 53 का पाठांतर',
    url:MUHURAT_VERSIONED_VERIFICATION.Vivah.source,
    checks:'11 नक्षत्र सूची: पूर्व-अतिरिक्त अश्विनी और चित्रा हटाए; 23 तिथि अनुमत, 7 वर्जित।',
    limitation:'पंचशलाका वेध तथा वर-वधू तारा/चंद्रबल और लग्न-शुद्धि शेष हैं।'
  },
  {
    method:'चूड़ाकर्म/मुण्डन मूल श्लोक',status:'VERSE_LEVEL_PARTIAL',
    source:'मुहूर्त चिन्तामणि 5.29; बंबई 1906 संस्करण p.64',
    url:MUHURAT_VERSIONED_VERIFICATION.Mundan.source,
    checks:'12 नक्षत्र: अनुराधा/रोहिणी हटे; श्लोक के अष्टमी/द्वादशी/रिक्ता/षष्ठी/पर्व निषेधों का अलग तिथि-समुच्चय।',
    limitation:'शिशु की जन्मतिथि, गर्भ स्थिति, नवांश और सभी वर्ष/अयन/मास शर्तें इस सूची से पूरी नहीं होतीं।'
  },
  {
    method:'दिन-रात्रि चौघड़िया',
    status:'REFERENCE_COMPARED',
    source:'Drik Panchang weekday day/night canonical tables',
    url:'https://www.drikpanchang.com/tutorials/muhurat/daily/choghadiya-muhurat.html',
    checks:'7×8 daytime + 7×8 nighttime types; 2026-11-07 Delhi 16 nighttime endpoints (≤2 min).',
    limitation:'स्थानीय क्षितिज और IANA समय क्षेत्र पर निर्भर; सभी ऐतिहासिक स्थानों की तुलना नहीं।'
  },
  {
    method:'राहुकाल, यमगण्ड, गुलिक और दुर्मुहूर्त',
    status:'REFERENCE_COMPARED',
    source:'Drik Panchang: Delhi 2026-11-07, 2026-11-20',
    url:'https://www.drikpanchang.com/panchang/day-panchang.html',
    checks:'पहले के 32 प्रकाशित endpoint regression checks (≤2 min), संरचनात्मक सात-वार परीक्षण।',
    limitation:'दिनांक/स्थान नमूना सीमित; अलग परंपरा में नियम भिन्न हो सकते हैं।'
  },
  {
    method:'वर्ज्यम् एवं अमृत काल की 27 नक्षत्र सारणियाँ',
    status:'EDITION_NOT_INDEPENDENTLY_VERIFIED',
    source:'परंपरागत 27 नक्षत्र × घटी सारणी (वर्तमान ऐप)',
    url:null,
    checks:'गणितीय नक्षत्र-अवधि परीक्षण हैं; मूल संस्करण/सारणी की पूर्ण श्लोक तुलना शेष।',
    limitation:'पूर्ण शास्त्रीय प्रमाणन नहीं; अन्य पाठभेद संभव।'
  },
  {
    method:'विवाह, गृहप्रवेश आदि के समेकित शुभ-अशुभ निर्णय',
    status:'EDITION_NOT_INDEPENDENTLY_VERIFIED',
    source:'ऐप के परंपरागत बहु-नियम स्कोर',
    url:null,
    checks:'यह गणना-सुझाव है, स्वतंत्र रूप से प्रमाणित निर्णायक मुहूर्त नहीं।',
    limitation:'देशाचार, कुलाचार, जन्मकुंडली, पाठभेद और स्थानीय परंपरा अलग से जाँचें।'
  }
] as const;

/**
 * Classical 27-Nakshatra Varjyam (Tyajya / Vishaghati) Onset Table in Ghatis (out of 60 Ghatis)
 * Traditional table, sometimes attributed to Muhurta Chintamani and
 * Kalamrita. Exact shlokas, print edition, and independent table collation
 * remain UNVERIFIED (see MUHURAT_SOURCE_AUDIT).
 * Index 0 (Ashwini) to 26 (Revati). Duration = 4 Ghatis (4/60 of Nakshatra span).
 */
export const NAKSHATRA_VARJYAM_START_GHATIS: readonly number[] = [
  50, // 0: Ashwini
  24, // 1: Bharani
  30, // 2: Krittika
  40, // 3: Rohini
  14, // 4: Mrigashira
  21, // 5: Ardra
  30, // 6: Punarvasu
  20, // 7: Pushya
  32, // 8: Ashlesha
  30, // 9: Magha
  20, // 10: Purva Phalguni
  18, // 11: Uttara Phalguni
  21, // 12: Hasta
  20, // 13: Chitra
  14, // 14: Swati
  14, // 15: Vishakha
  10, // 16: Anuradha
  14, // 17: Jyeshtha
  20, // 18: Mula
  24, // 19: Purva Ashadha
  20, // 20: Uttara Ashadha
  10, // 21: Shravana
  10, // 22: Dhanishtha
  18, // 23: Shatabhisha
  16, // 24: Purva Bhadrapada
  24, // 25: Uttara Bhadrapada
  30  // 26: Revati
];

/**
 * Classical 27-Nakshatra Amrit Kaal (Amrita Ghati) Onset Table in Ghatis (out of 60 Ghatis)
 * Source: Kalamrita & Standard Drik Siddhanta Panchang
 * Index 0 (Ashwini) to 26 (Revati). Duration = 4 Ghatis (4/60 of Nakshatra span).
 */
export const NAKSHATRA_AMRIT_START_GHATIS: readonly number[] = [
  42, // 0: Ashwini
  48, // 1: Bharani
  54, // 2: Krittika
  52, // 3: Rohini
  38, // 4: Mrigashira
  45, // 5: Ardra
  54, // 6: Punarvasu
  44, // 7: Pushya
  56, // 8: Ashlesha
  54, // 9: Magha
  44, // 10: Purva Phalguni
  42, // 11: Uttara Phalguni
  45, // 12: Hasta
  44, // 13: Chitra
  38, // 14: Swati
  38, // 15: Vishakha
  34, // 16: Anuradha
  38, // 17: Jyeshtha
  44, // 18: Mula
  48, // 19: Purva Ashadha
  44, // 20: Uttara Ashadha
  34, // 21: Shravana
  34, // 22: Dhanishtha
  42, // 23: Shatabhisha
  40, // 24: Purva Bhadrapada
  48, // 25: Uttara Bhadrapada
  54  // 26: Revati
];

export const GHATI_DURATION_OF_VARJYAM_AND_AMRIT = 4; // 4 Ghatis out of 60 Ghatis

// -------------------------------------------------------------
// TIME PARSING & FORMATTING HELPERS
// -------------------------------------------------------------

/**
 * Parses a Panchang formatted time string (e.g., "06:15 AM", "10:45 PM (-1 दिन)", "01:20 AM (+1 दिन)")
 * into decimal hours relative to the current day's local midnight (0.0 to 24.0, or < 0 / >= 24 with day offset).
 */
export function parsePanchangTimeDec(timeStr?: string, fallbackDec: number = 6.0): number {
  if (!timeStr) return fallbackDec;
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return fallbackDec;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const ampm = match[3] ? match[3].toUpperCase() : '';
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;
  let dec = h + m / 60;
  const dayOffsetMatch = timeStr.match(/\(([+-]?\d+)\s*दिन\)/);
  if (dayOffsetMatch) {
    dec += parseInt(dayOffsetMatch[1], 10) * 24;
  }
  return dec;
}

/**
 * Formats decimal hours (relative to local midnight) into "HH:MM AM/PM",
 * optionally appending "(+1 दिन)" or "(-1 दिन)" when outside [0, 24).
 */
export function formatDecHours(decHours: number, includeDayOffset: boolean = false): string {
  const totalMinutes = Math.round(decHours * 60);
  const dayOffset = Math.floor(totalMinutes / 1440);
  const minsInDay = ((totalMinutes % 1440) + 1440) % 1440;
  let h = Math.floor(minsInDay / 60);
  const m = minsInDay % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  const base = `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m} ${ampm}`;
  if (includeDayOffset && dayOffset !== 0) {
    return `${base} (${dayOffset > 0 ? `+${dayOffset}` : dayOffset} दिन)`;
  }
  return base;
}

// -------------------------------------------------------------
// CHOGHADIYA CALCULATION
// -------------------------------------------------------------

const CHOGHADIYA_ORDER = ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'];
// Verified against the independently published weekday/nighttime schedule:
// https://www.drikpanchang.com/tutorials/muhurat/daily/choghadiya-muhurat.html
// Night uses a DIFFERENT cyclic order, not daytime offset +4.
const NIGHT_CHOGHADIYA_ORDER = ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg'];
const NIGHT_CHOGHADIYA_START_BY_WEEKDAY = [
  'Shubh', 'Char', 'Kaal', 'Udveg', 'Amrit', 'Rog', 'Labh'
] as const;
const CHOGHADIYA_META: Record<
  string,
  { hindi: string; nature: 'Auspicious' | 'Neutral' | 'Inauspicious'; natureHindi: string }
> = {
  Amrit: { hindi: 'अमृत', nature: 'Auspicious', natureHindi: 'सर्वोत्तम शुभ' },
  Shubh: { hindi: 'शुभ', nature: 'Auspicious', natureHindi: 'कल्याणकारी शुभ' },
  Labh: { hindi: 'लाभ', nature: 'Auspicious', natureHindi: 'उन्नति व लाभप्रद' },
  Char: { hindi: 'चर', nature: 'Neutral', natureHindi: 'सामान्य / यात्रा हेतु शुभ' },
  Rog: { hindi: 'रोग', nature: 'Inauspicious', natureHindi: 'अशुभ (रोग कारक)' },
  Kaal: { hindi: 'काल', nature: 'Inauspicious', natureHindi: 'अशुभ (हानिकारक)' },
  Udveg: { hindi: 'उद्वेग', nature: 'Inauspicious', natureHindi: 'अशुभ (चिंता कारक)' }
};

export function calculateChoghadiya(panchang: PanchangInfo): {
  dayChoghadiya: ChoghadiyaSlot[];
  nightChoghadiya: ChoghadiyaSlot[];
} {
  // No real sunrise/sunset at polar day/night: never invent a 06–18h cycle.
  if (panchang.isPolarDay || panchang.isPolarNight ||
      !/^\d{1,2}:\d{2}\s*(AM|PM)/i.test(panchang.sunrise) ||
      !/^\d{1,2}:\d{2}\s*(AM|PM)/i.test(panchang.sunset)) {
    return {dayChoghadiya:[],nightChoghadiya:[]};
  }
  const sunriseDec = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const sunsetDec = parsePanchangTimeDec(panchang.sunset, 18.0);

  const dayDuration = sunsetDec > sunriseDec ? sunsetDec - sunriseDec : 12.0;
  const daySlotHours = dayDuration / 8;

  // Actual next-day sunrise is not necessarily today's sunrise + 24 h.
  // When available, derive night duration from tomorrow's observed sunrise.
  const nextSunriseClock = panchang.nextSunrise
    ? parsePanchangTimeDec(panchang.nextSunrise, NaN) : NaN;
  const nextSunriseDec = Number.isFinite(nextSunriseClock)
    ? nextSunriseClock + (nextSunriseClock <= sunsetDec ? 24 : 0)
    : sunriseDec + 24;
  const nightDuration = nextSunriseDec > sunsetDec
    ? nextSunriseDec - sunsetDec : 24 - dayDuration;
  const nightSlotHours = nightDuration / 8;

  const dayOrderStart = [
    'Udveg', // Sun
    'Amrit', // Mon
    'Rog',   // Tue
    'Labh',  // Wed
    'Shubh', // Thu
    'Char',  // Fri
    'Kaal'   // Sat
  ][panchang.vara.dayNumber % 7];

  const startIndex = CHOGHADIYA_ORDER.indexOf(dayOrderStart);

  const dayChoghadiya: ChoghadiyaSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const type = CHOGHADIYA_ORDER[(startIndex + i) % 7];
    const meta = CHOGHADIYA_META[type];
    const sTime = sunriseDec + i * daySlotHours;
    const eTime = sTime + daySlotHours;
    dayChoghadiya.push({
      name: type,
      hindiName: meta.hindi,
      type: type as ChoghadiyaSlot['type'],
      typeHindi: meta.hindi,
      nature: meta.nature,
      natureHindi: meta.natureHindi,
      startTime: formatDecHours(sTime),
      endTime: formatDecHours(eTime)
    });
  }

  const nightStartIndex = NIGHT_CHOGHADIYA_ORDER.indexOf(
    NIGHT_CHOGHADIYA_START_BY_WEEKDAY[panchang.vara.dayNumber % 7]
  );
  const nightChoghadiya: ChoghadiyaSlot[] = [];
  for (let j = 0; j < 8; j++) {
    const type = NIGHT_CHOGHADIYA_ORDER[(nightStartIndex + j) % 7];
    const meta = CHOGHADIYA_META[type];
    const sTime = sunsetDec + j * nightSlotHours;
    const eTime = sTime + nightSlotHours;
    nightChoghadiya.push({
      name: type,
      hindiName: meta.hindi,
      type: type as ChoghadiyaSlot['type'],
      typeHindi: meta.hindi,
      nature: meta.nature,
      natureHindi: meta.natureHindi,
      startTime: formatDecHours(sTime, true),
      endTime: formatDecHours(eTime, true)
    });
  }

  return { dayChoghadiya, nightChoghadiya };
}

// -------------------------------------------------------------
// DYNAMIC VARJYAM & AMRIT KAAL ENGINE (NAKSHATRA-SPAN BASED)
// -------------------------------------------------------------

export interface NakshatraGhatiWindowResult {
  formatted: string;
  primaryWindow: TimeIntervalDec;
  allWindowsInAhoratra: TimeIntervalDec[];
  nakshatraIndex: number;
  nakshatraHindiName: string;
  onsetGhati: number;
  durationGhatis: number;
  nakshatraSpanHours: number;
}

/**
 * Resolves the exact start time (in decimal hours from local midnight) and total span (in hours)
 * of the sunrise Nakshatra from PanchangInfo.
 */
function resolveNakshatraTimingFromPanchang(panchang: PanchangInfo): {
  sRiseDec: number;
  nakStartDec: number;
  nakEndDec: number;
  nakSpanHours: number;
  nakIndex: number;
} {
  const sRiseDec = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const nakIndex = ((panchang.nakshatra.index % 27) + 27) % 27;

  const hasStartStr = Boolean(panchang.nakshatra.startTime && panchang.nakshatra.startTime !== '--:--');
  const hasEndStr = Boolean(panchang.nakshatra.endTime && panchang.nakshatra.endTime !== '--:--');

  let nakEndDec = hasEndStr
    ? parsePanchangTimeDec(panchang.nakshatra.endTime, sRiseDec + 12)
    : sRiseDec + ((panchang.nakshatra.percentageLeft || 50) / 100) * 24.3;

  let nakSpanHours = panchang.nakshatra.durationHours && panchang.nakshatra.durationHours > 10
    ? panchang.nakshatra.durationHours
    : 24.3;

  let nakStartDec: number;
  if (hasStartStr) {
    nakStartDec = parsePanchangTimeDec(panchang.nakshatra.startTime!, nakEndDec - nakSpanHours);
    if (nakEndDec > nakStartDec && (nakEndDec - nakStartDec) >= 12 && (nakEndDec - nakStartDec) <= 32) {
      nakSpanHours = nakEndDec - nakStartDec;
    } else {
      nakStartDec = nakEndDec - nakSpanHours;
    }
  } else {
    const pctLeft = Math.max(1, Math.min(100, panchang.nakshatra.percentageLeft || 50));
    nakEndDec = sRiseDec + (pctLeft / 100) * nakSpanHours;
    nakStartDec = nakEndDec - nakSpanHours;
  }

  return { sRiseDec, nakStartDec, nakEndDec, nakSpanHours, nakIndex };
}

/**
 * Computes a 4-Ghati Nakshatra window (either Varjyam or Amrit Kaal) dynamically
 * from the actual astronomical Nakshatra start, end, and span in PanchangInfo.
 * Also checks the subsequent Nakshatra if the first Nakshatra ends before next sunrise.
 */
function computeNakshatraGhatiWindow(
  panchang: PanchangInfo,
  onsetTable: readonly number[],
  windowTypeHindi: string
): NakshatraGhatiWindowResult {
  const { sRiseDec, nakStartDec, nakEndDec, nakSpanHours, nakIndex } =
    resolveNakshatraTimingFromPanchang(panchang);
  const nextSunriseDec = sRiseDec + 24;

  // 1. Window in the sunrise Nakshatra
  const onsetGhati1 = onsetTable[nakIndex];
  const startDec1 = nakStartDec + (onsetGhati1 / 60) * nakSpanHours;
  const endDec1 = startDec1 + (GHATI_DURATION_OF_VARJYAM_AND_AMRIT / 60) * nakSpanHours;
  const nak1Hindi = NAKSHATRAS[nakIndex]?.hindiName || panchang.nakshatra.hindiName;

  const win1: TimeIntervalDec = {
    startDec: startDec1,
    endDec: endDec1,
    startTime: formatDecHours(startDec1),
    endTime: formatDecHours(endDec1),
    labelHindi: `${nak1Hindi} (${windowTypeHindi})`
  };

  // 2. If sunrise Nakshatra ends during the current Hindu day (before nextSunriseDec),
  // compute the next Nakshatra's window as well.
  const allWindowsInAhoratra: TimeIntervalDec[] = [];
  if (endDec1 > sRiseDec && startDec1 < nextSunriseDec) {
    allWindowsInAhoratra.push(win1);
  }

  let primaryWindow = win1;
  let activeNakIdx = nakIndex;
  let activeNakHindi = nak1Hindi;
  let activeOnsetGhati = onsetGhati1;

  if (nakEndDec < nextSunriseDec) {
    const nextNakIdx = (nakIndex + 1) % 27;
    const onsetGhati2 = onsetTable[nextNakIdx];
    // The following Nakshatra has its OWN astronomical duration. Reusing the
    // preceding Nakshatra's span can shift Varjyam by 20+ minutes, especially
    // when the first Nakshatra expires just after sunrise.
    const nextNakEndDec = panchang.nakshatra.nextNakshatraEndTime
      ? parsePanchangTimeDec(panchang.nakshatra.nextNakshatraEndTime, nakEndDec + nakSpanHours)
      : nakEndDec + (panchang.nakshatra.nextNakshatraDurationHours ?? nakSpanHours);
    const nextSpanFromBoundary = nextNakEndDec - nakEndDec;
    const nextNakSpanHours = nextSpanFromBoundary > 10 && nextSpanFromBoundary < 33
      ? nextSpanFromBoundary : (panchang.nakshatra.nextNakshatraDurationHours ?? nakSpanHours);
    const startDec2 = nakEndDec + (onsetGhati2 / 60) * nextNakSpanHours;
    const endDec2 = startDec2 + (GHATI_DURATION_OF_VARJYAM_AND_AMRIT / 60) * nextNakSpanHours;
    const nak2Hindi = NAKSHATRAS[nextNakIdx]?.hindiName || panchang.nakshatra.nextNakshatraHindi || '';

    const win2: TimeIntervalDec = {
      startDec: startDec2,
      endDec: endDec2,
      startTime: formatDecHours(startDec2),
      endTime: formatDecHours(endDec2),
      labelHindi: `${nak2Hindi} (${windowTypeHindi})`
    };

    if (endDec2 > sRiseDec && startDec2 < nextSunriseDec) {
      allWindowsInAhoratra.push(win2);
      // If the first Nakshatra's window already ended before sunrise, the second Nakshatra's window is today's primary window
      if (endDec1 <= sRiseDec) {
        primaryWindow = win2;
        activeNakIdx = nextNakIdx;
        activeNakHindi = nak2Hindi;
        activeOnsetGhati = onsetGhati2;
      }
    }
  }

  if (allWindowsInAhoratra.length === 0) {
    allWindowsInAhoratra.push(primaryWindow);
  }

  const formatted = `${formatDecHours(primaryWindow.startDec, true)} से ${formatDecHours(primaryWindow.endDec, true)}`;

  return {
    formatted,
    primaryWindow,
    allWindowsInAhoratra,
    nakshatraIndex: activeNakIdx,
    nakshatraHindiName: activeNakHindi,
    onsetGhati: activeOnsetGhati,
    durationGhatis: GHATI_DURATION_OF_VARJYAM_AND_AMRIT,
    nakshatraSpanHours: Number(nakSpanHours.toFixed(2))
  };
}

/**
 * Calculates genuine dynamic Varjyam (Tyajya / Vishaghati) for the given Panchang
 */
export function calculateDynamicVarjyam(panchang: PanchangInfo): NakshatraGhatiWindowResult {
  return computeNakshatraGhatiWindow(panchang, NAKSHATRA_VARJYAM_START_GHATIS, 'वर्ज्यम्');
}

/**
 * Calculates genuine dynamic Amrit Kaal (Amrita Ghati) for the given Panchang
 */
export function calculateDynamicAmritKaal(panchang: PanchangInfo): NakshatraGhatiWindowResult {
  return computeNakshatraGhatiWindow(panchang, NAKSHATRA_AMRIT_START_GHATIS, 'अमृत काल');
}

// -------------------------------------------------------------
// INAUSPICIOUS & AUSPICIOUS DAILY TIMINGS
// -------------------------------------------------------------

/**
 * Calculates inauspicious periods (Rahu Kaal, Yamaganda, Gulika Kaal, Durmuhurta, Varjyam, Bhadra)
 * using real local sunrise/sunset, Nakshatra boundaries, and Karana boundaries.
 */
export function calculateInauspiciousTimings(panchang: PanchangInfo): {
  rahuKaal: string;
  yamaganda: string;
  gulikaKaal: string;
  durmuhurta: string;
  varjyam: string;
  bhadra: string;
  rahuKaalWindow: TimeIntervalDec;
  yamagandaWindow: TimeIntervalDec;
  gulikaWindow: TimeIntervalDec;
  durmuhurtaWindows: TimeIntervalDec[];
  varjyamWindows: TimeIntervalDec[];
  bhadraWindows: TimeIntervalDec[];
} {
  // Day order offsets for 8 equal parts of Dinamana (1 to 8):
  // Rahu Kaal: Sun=8, Mon=2, Tue=7, Wed=5, Thu=6, Fri=4, Sat=3
  const rahuSlots = [8, 2, 7, 5, 6, 4, 3];
  // Yamaganda: Sun=5, Mon=4, Tue=3, Wed=2, Thu=1, Fri=7, Sat=6
  const yamaSlots = [5, 4, 3, 2, 1, 7, 6];
  // Gulika: Sun=7, Mon=6, Tue=5, Wed=4, Thu=3, Fri=2, Sat=1
  const guliSlots = [7, 6, 5, 4, 3, 2, 1];

  const sRise = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const sSet = parsePanchangTimeDec(panchang.sunset, 18.0);
  const dinamana = sSet > sRise ? sSet - sRise : 12.0;
  const slotHours = dinamana / 8;
  const dayIdx = ((panchang.vara.dayNumber % 7) + 7) % 7;

  const buildEighthSlot = (slotNum: number, label: string): TimeIntervalDec => {
    const startDec = sRise + (slotNum - 1) * slotHours;
    const endDec = startDec + slotHours;
    return {
      startDec,
      endDec,
      startTime: formatDecHours(startDec),
      endTime: formatDecHours(endDec),
      labelHindi: label
    };
  };

  const rahuKaalWindow = buildEighthSlot(rahuSlots[dayIdx], 'राहुकाल');
  const yamagandaWindow = buildEighthSlot(yamaSlots[dayIdx], 'यमगण्ड');
  const gulikaWindow = buildEighthSlot(guliSlots[dayIdx], 'गुलिक काल');

  const rahuKaal = `${rahuKaalWindow.startTime} से ${rahuKaalWindow.endTime}`;
  const yamaganda = `${yamagandaWindow.startTime} से ${yamagandaWindow.endTime}`;
  const gulikaKaal = `${gulikaWindow.startTime} से ${gulikaWindow.endTime}`;

  // Classical Durmuhurta: Daytime is divided into 15 Muhurtas (muhurtaHours = dinamana / 15)
  // Weekday 1-based slots as also used by hinduCalendarPanchangEngine.
  // Tuesday's second slot is the seventh NIGHT muhurta, not a day slot.
  const muhurtaHours = dinamana / 15;
  const dayDurSlots = [[14], [9, 12], [4], [8], [6, 12], [4, 9], [1, 2]][dayIdx];
  const durmuhurtaWindows: TimeIntervalDec[] = dayDurSlots.map(slot => {
    const startDec = sRise + (slot - 1) * muhurtaHours;
    const endDec = startDec + muhurtaHours;
    return { startDec, endDec, startTime: formatDecHours(startDec), endTime: formatDecHours(endDec), labelHindi: 'दुर्मुहूर्त' };
  });
  if (dayIdx === 2) {
    const nightMuhurtaHours = (24 - dinamana) / 15;
    const startDec = sSet + 6 * nightMuhurtaHours;
    const endDec = startDec + nightMuhurtaHours;
    durmuhurtaWindows.push({
      startDec, endDec, startTime: formatDecHours(startDec), endTime: formatDecHours(endDec), labelHindi: 'दुर्मुहूर्त (रात्रि)'
    });
  }
  const durmuhurta = durmuhurtaWindows
    .map(w => `${w.startTime} से ${w.endTime}`)
    .join(' तथा ');

  // Genuine dynamic Varjyam from Nakshatra span & classical Ghati onset table
  const varjyamData = calculateDynamicVarjyam(panchang);
  const varjyam = varjyamData.formatted;

  // Genuine dynamic Bhadra (Vishti Karana) from authoritative PanchangInfo
  const bhadraWindows: TimeIntervalDec[] = [];
  let bhadra = 'आज भद्रा का वास नहीं है (शुभ दिन)';

  if (panchang.bhadra?.hasBhadra) {
    const isSecondVishti = !panchang.karana.name.includes('Vishti') &&
      Boolean(panchang.karana.secondKarana?.name.includes('Vishti'));
    const isThirdVishti = !panchang.karana.name.includes('Vishti') && !isSecondVishti &&
      Boolean(panchang.karana.thirdKarana?.name.includes('Vishti'));
    const kStart = isThirdVishti
      ? parsePanchangTimeDec(panchang.karana.secondKarana?.endTime, sSet)
      : isSecondVishti ? parsePanchangTimeDec(panchang.karana.endTime, sRise + 6)
        : parsePanchangTimeDec(panchang.karana.startTime, sRise);
    const kEnd = isThirdVishti
      ? parsePanchangTimeDec(panchang.karana.thirdKarana?.endTime, sSet + 12)
      : isSecondVishti ? parsePanchangTimeDec(panchang.karana.secondKarana?.endTime, sSet)
        : parsePanchangTimeDec(panchang.karana.endTime, sSet);
    if (panchang.bhadra.isAvoidable) {
      bhadraWindows.push({
        startDec: kStart,
        endDec: kEnd,
        startTime: formatDecHours(kStart, true),
        endTime: formatDecHours(kEnd, true),
        labelHindi: 'भद्रा (मृत्युलोक)'
      });
    }
    bhadra = `${panchang.bhadra.timingHindi} • ${panchang.bhadra.vasaHindi}`;
  } else if (panchang.karana.name.includes('Vishti')) {
    const kStart = parsePanchangTimeDec(panchang.karana.startTime, sRise);
    const kEnd = parsePanchangTimeDec(panchang.karana.endTime, sRise + 6);
    bhadraWindows.push({
      startDec: kStart,
      endDec: kEnd,
      startTime: formatDecHours(kStart),
      endTime: formatDecHours(kEnd),
      labelHindi: 'विष्टि करण (भद्रा)'
    });
    bhadra = `${formatDecHours(kStart, true)} से ${formatDecHours(kEnd, true)} तक भद्रा (विष्टि करण)`;
  } else if (panchang.karana.secondKarana?.name.includes('Vishti')) {
    const kStart = parsePanchangTimeDec(panchang.karana.endTime, sRise + 6);
    const kEnd = parsePanchangTimeDec(panchang.karana.secondKarana.endTime, sSet);
    const moonSignIdx = panchang.moonSign?.index ?? 0;
    const isPrithviBhadra = [3, 4, 10, 11].includes(moonSignIdx);
    if (isPrithviBhadra) {
      bhadraWindows.push({
        startDec: kStart,
        endDec: kEnd,
        startTime: formatDecHours(kStart),
        endTime: formatDecHours(kEnd),
        labelHindi: 'भद्रा (द्वितीय करण)'
      });
    }
    const vasaLabel = isPrithviBhadra
      ? 'मृत्युलोक (पृथ्वी) में वास (त्याज्य)'
      : 'स्वर्ग/पाताल वास (शुभ कार्य में दोष नहीं)';
    bhadra = `${formatDecHours(kStart, true)} से ${formatDecHours(kEnd, true)} तक • ${vasaLabel}`;
  }

  return {
    rahuKaal,
    yamaganda,
    gulikaKaal,
    durmuhurta,
    varjyam,
    bhadra,
    rahuKaalWindow,
    yamagandaWindow,
    gulikaWindow,
    durmuhurtaWindows,
    varjyamWindows: varjyamData.allWindowsInAhoratra,
    bhadraWindows
  };
}

/**
 * Calculates Auspicious Shubh Muhurats (Abhijit, Brahma Muhurat, Amrit Kaal, Vijaya, Godhuli, Nishita)
 * grounded in true local sunrise/sunset and dynamic Nakshatra Amrit Ghati.
 */
export function calculateAuspiciousMuhurats(panchang: PanchangInfo): {
  brahmaMuhurat: string;
  pratahSandhya: string;
  abhijitMuhurat: string;
  vijayaMuhurat: string;
  godhuliMuhurat: string;
  sayahnaSandhya: string;
  amritKaal: string;
  nishitaMuhurat: string;
  amritKaalWindow: TimeIntervalDec;
  abhijitWindow: TimeIntervalDec;
} {
  const sRise = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const sSet = parsePanchangTimeDec(panchang.sunset, 18.0);
  const dinamana = sSet > sRise ? sSet - sRise : 12.0;
  const dayMuhurtaHours = dinamana / 15;

  const nightDuration = sRise + 24 - sSet;
  const nightMuhurtaHours = nightDuration / 15;

  // Muhurta duration varies with local daytime/nighttime. Fixed 48-minute
  // periods disagree with published Drik times outside the equinox.
  const brahmaStart = sRise - 2 * nightMuhurtaHours;
  const brahmaEnd = sRise - nightMuhurtaHours;

  // Pratah Sandhya: last 1.5 night muhurtas to sunrise.
  const pratahStart = sRise - 1.5 * nightMuhurtaHours;
  const pratahEnd = sRise;

  // Abhijit Muhurat: Exact 8th Muhurta of the day (centered on solar noon: 7 * dayMuhurta to 8 * dayMuhurta)
  const abhijitStart = sRise + 7 * dayMuhurtaHours;
  const abhijitEnd = sRise + 8 * dayMuhurtaHours;

  // Vijaya Muhurat: Exact 11th Muhurta of the day (10 * dayMuhurta to 11 * dayMuhurta after sunrise)
  const vijayaStart = sRise + 10 * dayMuhurtaHours;
  const vijayaEnd = sRise + 11 * dayMuhurtaHours;

  // Godhuli: sunset to one-half night muhurta.
  const godhuliStart = sSet;
  const godhuliEnd = sSet + nightMuhurtaHours / 2;

  // Sayahna Sandhya: Sunset to 48 mins after sunset
  const sayahnaStart = sSet;
  const sayahnaEnd = sSet + 48 / 60;

  // Genuine dynamic Amrit Kaal based on Nakshatra span & classical Amrita Ghati onset table
  const amritData = calculateDynamicAmritKaal(panchang);

  // Nishita Kaal: Exact 8th Muhurta of the night (Ratri Ashtama Muhurta)
  const nishitaStart = (sSet + 7 * nightMuhurtaHours) % 24;
  const nishitaEnd = (sSet + 8 * nightMuhurtaHours) % 24;

  const abhijitWindow: TimeIntervalDec = {
    startDec: abhijitStart,
    endDec: abhijitEnd,
    startTime: formatDecHours(abhijitStart),
    endTime: formatDecHours(abhijitEnd),
    labelHindi: 'अभिजित मुहूर्त'
  };

  return {
    brahmaMuhurat: `${formatDecHours(brahmaStart)} से ${formatDecHours(brahmaEnd)}`,
    pratahSandhya: `${formatDecHours(pratahStart)} से ${formatDecHours(pratahEnd)}`,
    abhijitMuhurat:
      panchang.vara.dayNumber === 3 // Wednesday Abhijit is avoided in classical texts
        ? `${formatDecHours(abhijitStart)} से ${formatDecHours(abhijitEnd)} (बुधवार निषेध)`
        : `${formatDecHours(abhijitStart)} से ${formatDecHours(abhijitEnd)} (अति शुभ)`,
    vijayaMuhurat: `${formatDecHours(vijayaStart)} से ${formatDecHours(vijayaEnd)}`,
    godhuliMuhurat: `${formatDecHours(godhuliStart)} से ${formatDecHours(godhuliEnd)}`,
    sayahnaSandhya: `${formatDecHours(sayahnaStart)} से ${formatDecHours(sayahnaEnd)}`,
    amritKaal: amritData.formatted,
    nishitaMuhurat: `${formatDecHours(nishitaStart)} से ${formatDecHours(nishitaEnd)}`,
    amritKaalWindow: amritData.primaryWindow,
    abhijitWindow
  };
}

// -------------------------------------------------------------
// GURU / SHUKRA ASTA (COMBUSTION / MAUDHYA DOSHA) CHECK
// -------------------------------------------------------------

export interface GuruShukraAstaStatus {
  guruAsta: boolean;
  shukraAsta: boolean;
  guruAngularDist: number;
  shukraAngularDist: number;
  isMaudhyaDosha: boolean;
  statusHindi: string;
}

/**
 * Resolves local calendar date components and local midnight UTC timestamp for any location.
 */
function resolveLocalDayContext(
  dateInput: Date | string,
  lat: number,
  lon: number,
  timezoneOffset?: number,
  timezoneId?: string
): {
  year: number;
  month: number;
  day: number;
  dateIso: string;
  effectiveTzOffset: number;
  localMidnightUtcMs: number;
} {
  let year: number;
  let month: number;
  let day: number;

  if (typeof dateInput === 'string') {
    const parts = dateInput.split('-').map(Number);
    year = parts[0];
    month = parts[1] || 1;
    day = parts[2] || 1;
  } else if (timezoneId) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric'
      });
      const parts = dtf.formatToParts(dateInput);
      year = parseInt(parts.find(p => p.type === 'year')!.value, 10);
      month = parseInt(parts.find(p => p.type === 'month')!.value, 10);
      day = parseInt(parts.find(p => p.type === 'day')!.value, 10);
    } catch {
      year = dateInput.getUTCFullYear();
      month = dateInput.getUTCMonth() + 1;
      day = dateInput.getUTCDate();
    }
  } else {
    const off = timezoneOffset ?? lon / 15;
    const localD = new Date(dateInput.getTime() + off * 3600000);
    year = localD.getUTCFullYear();
    month = localD.getUTCMonth() + 1;
    day = localD.getUTCDate();
  }

  let effectiveTzOffset = timezoneOffset;
  if (effectiveTzOffset === undefined && timezoneId) {
    try {
      const refD = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId,
        timeZoneName: 'longOffset',
        year: 'numeric'
      });
      const tzPart = dtf.formatToParts(refD).find(p => p.type === 'timeZoneName')?.value;
      if (tzPart) {
        if (tzPart === 'GMT' || tzPart === 'UTC') {
          effectiveTzOffset = 0;
        } else {
          const m = tzPart.match(/(?:GMT|UTC)?([+-])(\d{1,2}):?(\d{2})?/i);
          if (m) {
            effectiveTzOffset =
              (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) + (m[3] ? parseInt(m[3], 10) : 0) / 60);
          }
        }
      }
    } catch {
      // Fallback below
    }
  }
  if (effectiveTzOffset === undefined) {
    effectiveTzOffset = Math.round((lon / 15) * 2) / 2;
  }

  let localMidnightUtcMs =
    Date.UTC(year, month - 1, day, 0, 0, 0) - effectiveTzOffset * 3600000;
  if (timezoneId) {
    try {
      const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      });
      const parts = dtf.formatToParts(utcGuess);
      const map: Record<string, number> = {};
      for (const p of parts) if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
      const guessWallMs = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
      const targetWallMs = Date.UTC(year, month - 1, day, 0, 0, 0);
      localMidnightUtcMs = utcGuess.getTime() + (targetWallMs - guessWallMs);
    } catch {
      // keep manual offset
    }
  }

  const dateIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateIso, effectiveTzOffset, localMidnightUtcMs };
}

/**
 * Checks whether Guru (Jupiter) or Shukra (Venus) is combust (Asta / Maudhya Dosha)
 * using authoritative planetary positions from `calculateVedicPlanets` in `./astronomy.ts`.
 */
export function checkGuruShukraAsta(
  dateInput: Date | string,
  lat: number = 23.1765,
  lon: number = 75.7885,
  timezoneOffset?: number,
  timezoneId?: string,
  precomputedPlanets?: PlanetPosition[]
): GuruShukraAstaStatus {
  let planets = precomputedPlanets;
  if (!planets) {
    const ctx = resolveLocalDayContext(dateInput, lat, lon, timezoneOffset, timezoneId);
    const sunriseApproxUtc = new Date(ctx.localMidnightUtcMs + 6.5 * 3600000);
    planets = calculateVedicPlanets(sunriseApproxUtc, lat, lon).planets;
  }

  const jupiter = planets.find(p => p.id === 'jupiter')!;
  const venus = planets.find(p => p.id === 'venus')!;

  const guruAsta = Boolean(jupiter?.isCombust);
  const shukraAsta = Boolean(venus?.isCombust);
  const guruAngularDist = jupiter?.angularDistanceToSun ?? 45;
  const shukraAngularDist = venus?.angularDistanceToSun ?? 30;
  const isMaudhyaDosha = guruAsta || shukraAsta;

  let statusHindi = 'गुरु एवं शुक्र दोनों तारा उदित (शुद्ध)';
  if (guruAsta && shukraAsta) {
    statusHindi = `गुरु अस्त (${guruAngularDist.toFixed(1)}°) एवं शुक्र अस्त (${shukraAngularDist.toFixed(1)}°) — मौढ्य दोष`;
  } else if (guruAsta) {
    statusHindi = `गुरु तारा अस्त (सूर्य से ${guruAngularDist.toFixed(1)}° अंतर) — विवाह/गृहप्रवेश वर्जित`;
  } else if (shukraAsta) {
    statusHindi = `शुक्र तारा अस्त (सूर्य से ${shukraAngularDist.toFixed(1)}° अंतर) — विवाह/गृहप्रवेश वर्जित`;
  }

  return {
    guruAsta,
    shukraAsta,
    guruAngularDist,
    shukraAngularDist,
    isMaudhyaDosha,
    statusHindi
  };
}

// -------------------------------------------------------------
// DAILY LAGNA TRANSIT & LAGNA SHUDDHI ENGINE
// -------------------------------------------------------------

export interface DailyLagnaWindow {
  signIndex: number; // 0 = Mesha .. 11 = Meena
  signName: string;
  signHindiName: string;
  rashiSwabhava: 'Chara' | 'Sthira' | 'Dwiswabhava';
  rashiSwabhavaHindi: string;
  startDec: number; // Decimal hours from local midnight
  endDec: number;
  startTime: string;
  endTime: string;
  eighthHouseVacant: boolean;
  eighthHouseMaleficsFree: boolean;
  kendraBeneficCount: number;
  trikonaBeneficCount: number;
  maleficsInUpachayaCount: number;
}

function getRashiSwabhava(signIndex: number): {
  type: 'Chara' | 'Sthira' | 'Dwiswabhava';
  hindi: string;
} {
  const mod = ((signIndex % 3) + 3) % 3;
  if (mod === 0) return { type: 'Chara', hindi: 'चर लग्न' };
  if (mod === 1) return { type: 'Sthira', hindi: 'स्थिर लग्न' };
  return { type: 'Dwiswabhava', hindi: 'द्विस्वभाव लग्न' };
}

/**
 * Computes exact sidereal Ascendant (Lagna) longitude in [0, 360) at a given UTC timestamp (ms),
 * using `Astronomy.SiderealTime` and `calculateAscendant` from `./astronomy.ts`.
 */
function computeSiderealAscendantAtUtcMs(
  utcMs: number,
  lat: number,
  lon: number,
  ayanamsha: number
): number {
  const astroTime = new Astronomy.AstroTime(new Date(utcMs));
  const gmstHours = Astronomy.SiderealTime(astroTime);
  const ramc = normalizeDeg(gmstHours * 15 + lon);
  const tropAsc = calculateAscendant(ramc, lat, 23.4392911);
  return normalizeDeg(tropAsc - ayanamsha);
}

/**
 * Computes all rising Lagna sign windows across the Hindu day [sunrise, sunrise + 24h)
 * for the specified date and location, evaluating classical Lagna Shuddhi (8th house, Kendra/Trikona, Upachaya)
 * against the day's authoritative planetary positions.
 */
export function calculateDailyLagnaWindows(
  dateInput: Date | string,
  lat: number,
  lon: number,
  timezoneOffset?: number,
  timezoneId?: string,
  precomputedPanchang?: PanchangInfo,
  precomputedPlanets?: PlanetPosition[]
): DailyLagnaWindow[] {
  const ctx = resolveLocalDayContext(dateInput, lat, lon, timezoneOffset, timezoneId);
  const panchang =
    precomputedPanchang ||
    calculateDailyPanchang(ctx.dateIso, lat, lon, ctx.effectiveTzOffset, timezoneId);

  const sRiseDec = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const sunriseUtcMs = ctx.localMidnightUtcMs + sRiseDec * 3600000;

  const planets =
    precomputedPlanets ||
    calculateVedicPlanets(new Date(sunriseUtcMs), lat, lon).planets;
  const ayanamsha = panchang.ayanicValue || 24.13;

  // Step through [sRiseDec, sRiseDec + 24] in 15-minute (0.25 hr) steps and bisect sign crossings
  const stepHours = 0.25;
  const totalSteps = Math.ceil(24 / stepHours);

  const transitions: { decHour: number; signIndex: number }[] = [];
  let prevDec = sRiseDec;
  let prevLon = computeSiderealAscendantAtUtcMs(
    ctx.localMidnightUtcMs + prevDec * 3600000,
    lat,
    lon,
    ayanamsha
  );
  let prevSign = Math.floor(prevLon / 30);

  transitions.push({ decHour: prevDec, signIndex: prevSign });

  for (let s = 1; s <= totalSteps; s++) {
    const curDec = Math.min(sRiseDec + 24, sRiseDec + s * stepHours);
    const curLon = computeSiderealAscendantAtUtcMs(
      ctx.localMidnightUtcMs + curDec * 3600000,
      lat,
      lon,
      ayanamsha
    );
    const curSign = Math.floor(curLon / 30);

    if (curSign !== prevSign) {
      // Binary search (bisection) for exact sign boundary crossing
      let lo = prevDec;
      let hi = curDec;
      for (let iter = 0; iter < 9; iter++) {
        const mid = (lo + hi) / 2;
        const midLon = computeSiderealAscendantAtUtcMs(
          ctx.localMidnightUtcMs + mid * 3600000,
          lat,
          lon,
          ayanamsha
        );
        if (Math.floor(midLon / 30) === prevSign) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      transitions.push({ decHour: hi, signIndex: curSign });
    }

    prevDec = curDec;
    prevSign = curSign;
  }

  // Evaluate planetary placements relative to each rising sign
  const maleficIds = new Set(['sun', 'mars', 'saturn', 'rahu', 'ketu']);
  const beneficIds = new Set(['jupiter', 'venus', 'mercury', 'moon']);

  const windows: DailyLagnaWindow[] = [];
  for (let i = 0; i < transitions.length; i++) {
    const startDec = transitions[i].decHour;
    const endDec = i + 1 < transitions.length ? transitions[i + 1].decHour : sRiseDec + 24;
    if (endDec - startDec < 0.15) continue;

    const signIndex = transitions[i].signIndex;
    const signMeta = ZODIAC_SIGNS[signIndex];
    const swabhava = getRashiSwabhava(signIndex);

    const eighthSign = (signIndex + 7) % 12;
    const planetsInEighth = planets.filter(p => p.signIndex === eighthSign);
    const eighthHouseVacant = planetsInEighth.length === 0;
    const eighthHouseMaleficsFree = !planetsInEighth.some(p => maleficIds.has(p.id));

    let kendraBeneficCount = 0;
    let trikonaBeneficCount = 0;
    let maleficsInUpachayaCount = 0;

    for (const p of planets) {
      const houseNum = ((p.signIndex - signIndex + 12) % 12) + 1;
      const isBenefic = beneficIds.has(p.id) && !p.isCombust;
      const isMalefic = maleficIds.has(p.id);

      if (isBenefic && (houseNum === 1 || houseNum === 4 || houseNum === 7 || houseNum === 10)) {
        kendraBeneficCount++;
      }
      if (isBenefic && (houseNum === 1 || houseNum === 5 || houseNum === 9)) {
        trikonaBeneficCount++;
      }
      if (isMalefic && (houseNum === 3 || houseNum === 6 || houseNum === 11)) {
        maleficsInUpachayaCount++;
      }
    }

    windows.push({
      signIndex,
      signName: signMeta.name,
      signHindiName: `${signMeta.hindiName} लग्न`,
      rashiSwabhava: swabhava.type,
      rashiSwabhavaHindi: swabhava.hindi,
      startDec,
      endDec,
      startTime: formatDecHours(startDec, true),
      endTime: formatDecHours(endDec, true),
      eighthHouseVacant,
      eighthHouseMaleficsFree,
      kendraBeneficCount,
      trikonaBeneficCount,
      maleficsInUpachayaCount
    });
  }

  return windows;
}

// -------------------------------------------------------------
// SHASTRIC CEREMONY RULES & CANDIDATE MUHURAT ENGINE
// -------------------------------------------------------------

export interface CeremonyShastricRuleSpec {
  category: Exclude<CeremonyCategory, 'General'>;
  categoryHindi: string;
  titleHindi: string;
  englishName: string;
  allowedTithis: readonly number[]; // 1..30 (1..15 Shukla, 16..30 Krishna)
  preferredTithis: readonly number[];
  allowedVaras: readonly number[]; // 0=Sun .. 6=Sat
  preferredVaras: readonly number[];
  allowedNakshatras: readonly number[]; // 0=Ashwini .. 26=Revati
  preferredNakshatras: readonly number[];
  prohibitedNakshatras: readonly number[];
  allowedLagnaSigns: readonly number[]; // 0=Mesha .. 11=Meena
  preferredLagnaSigns: readonly number[];
  requiresGuruShukraUdaya: boolean;
  prohibitsKharmas: boolean; // Dhanu (8) & Meena (11) Ravi
  requiresAgnivasaPrithvi: boolean;
  daytimeOnly: boolean; // Must be between local sunrise and sunset
}

/**
 * Classical Shastric Rule Specifications per Ceremony Category
 * Broad application-specific preliminary filters, NOT a fully collated
 * Muhurta Chintamani/Martanda edition or person-specific final muhurta.
 */
export const CEREMONY_SHASTRIC_RULES: Record<
  Exclude<CeremonyCategory, 'General'>,
  CeremonyShastricRuleSpec
> = {
  Vivah: {
    category: 'Vivah',
    categoryHindi: 'विवाह मुहूर्त',
    titleHindi: 'शुभ पाणिग्रहण विवाह मुहूर्त',
    englishName: 'Shubh Vivah Muhurat',
    // MC marriage 6.55: non-Rikta and non-Amavasya tithis (not merely
    // an unreferenced preferred shortlist).
    allowedTithis: VIVAH_MC_6_55_TITHIS,
    preferredTithis: [2, 3, 5, 7, 10, 11, 13],
    allowedVaras: [1,3,4,5], // Monday, Wednesday, Thursday, Friday — customary commentary, not the bare verse
    preferredVaras: [1, 3, 4, 5],
    // Exactly eleven stars listed in the transcribed MC 6.55; Ashvini
    // and Chitra from the former permissive list were NOT in this verse.
    allowedNakshatras: VIVAH_MC_6_55_NAKSHATRAS,
    preferredNakshatras: [3, 4, 11, 12, 14, 16, 20, 25, 26],
    prohibitedNakshatras: [1, 2, 5, 7, 8, 10, 15, 17, 19, 24], // Application veto; MC 6.55 simply does not list Pushya
    allowedLagnaSigns: [1, 2, 3, 5, 6, 8, 10, 11],
    preferredLagnaSigns: [1, 2, 5, 6, 8, 11],
    requiresGuruShukraUdaya: true,
    prohibitsKharmas: true,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: false
  },
  'Griha Pravesh': {
    category: 'Griha Pravesh',
    categoryHindi: 'गृह प्रवेश मुहूर्त',
    titleHindi: 'नूतन/सपूर्व गृह प्रवेश मुहूर्त',
    englishName: 'Auspicious Griha Pravesh Muhurat',
    allowedTithis: [2, 3, 5, 7, 10, 11, 12, 13, 17, 18, 20, 22, 25, 26, 27, 28],
    preferredTithis: [2, 3, 5, 7, 10, 11, 12, 13],
    allowedVaras: [1, 3, 4, 5, 6], // Sun (0) & Tue (2) prohibited due to Agni fear
    preferredVaras: [1, 3, 4, 5],
    // Dhruva (3,11,20,25), Mridu (4,13,16,26), Kshipra (12,7,6), Swati (14), Shravana (21), Dhanishtha (22), Shatabhisha (23)
    allowedNakshatras: [3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26],
    preferredNakshatras: [3, 4, 7, 11, 16, 20, 21, 25, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 9, 10, 15, 17, 18, 19, 24],
    // Sthira (1, 4, 7, 10) & Dwiswabhava (2, 5, 8, 11) Lagnas; Chara (0, 3, 6, 9) avoided
    allowedLagnaSigns: [1, 2, 4, 5, 7, 8, 10, 11],
    preferredLagnaSigns: [1, 4, 7, 10], // Sthira Lagna best for permanent residence
    requiresGuruShukraUdaya: true,
    prohibitsKharmas: true,
    requiresAgnivasaPrithvi: false, // Evaluated and scored strongly when Agnivasa is on Prithvi
    daytimeOnly: true
  },
  Vehicle: {
    category: 'Vehicle',
    categoryHindi: 'वाहन क्रय मुहूर्त',
    titleHindi: 'नूतन वाहन क्रय एवं पूजन मुहूर्त',
    englishName: 'Shubh Vahan Kray Muhurat',
    allowedTithis: [2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 17, 18, 20, 21, 22, 25, 26, 27, 28],
    preferredTithis: [2, 3, 5, 10, 11, 12, 13, 15],
    allowedVaras: [0, 1, 3, 4, 5], // Tue (2) & Sat (6) avoided for vehicles
    preferredVaras: [1, 3, 4, 5],
    // Chara (6, 14, 21, 22, 23), Kshipra (0, 7, 12), Mridu (3, 4, 13, 16, 26)
    allowedNakshatras: [0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26],
    preferredNakshatras: [0, 6, 7, 12, 13, 14, 21, 22, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 9, 10, 18, 19, 24],
    // Chara (0, 3, 6, 9), Dwiswabhava (2, 5, 8, 11), and Vrishabha (1)
    allowedLagnaSigns: [0, 1, 2, 3, 5, 6, 8, 9, 11],
    preferredLagnaSigns: [1, 2, 3, 5, 6, 8, 11],
    requiresGuruShukraUdaya: false,
    prohibitsKharmas: false,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: true
  },
  Business: {
    category: 'Business',
    categoryHindi: 'व्यापार व प्रतिष्ठान आरम्भ',
    titleHindi: 'नवीन व्यापार एवं कार्यालय उद्घाटन मुहूर्त',
    englishName: 'Vyapar Aarambh Muhurat',
    allowedTithis: [2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 17, 18, 20, 22, 25, 26, 27, 28],
    preferredTithis: [2, 3, 5, 7, 10, 11, 12, 13, 15],
    allowedVaras: [0, 1, 3, 4, 5, 6], // Tue (2) avoided
    preferredVaras: [1, 3, 4, 5],
    allowedNakshatras: [0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 18, 20, 21, 22, 23, 25, 26],
    preferredNakshatras: [0, 3, 7, 11, 12, 13, 16, 20, 21, 25, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 9, 10, 19, 24],
    allowedLagnaSigns: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11],
    preferredLagnaSigns: [1, 2, 4, 5, 6, 8, 10, 11],
    requiresGuruShukraUdaya: false,
    prohibitsKharmas: false,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: true
  },
  Namkaran: {
    category: 'Namkaran',
    categoryHindi: 'नामकरण संस्कार',
    titleHindi: 'शिशु नामकरण संस्कार मुहूर्त',
    englishName: 'Shubh Namkaran Muhurat',
    allowedTithis: [1, 2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 17, 18, 20, 22, 25, 26, 27, 28],
    preferredTithis: [2, 3, 5, 7, 10, 11, 12, 13],
    allowedVaras: [0, 1, 3, 4, 5],
    preferredVaras: [1, 3, 4, 5],
    allowedNakshatras: [0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26],
    preferredNakshatras: [0, 3, 4, 6, 7, 11, 12, 14, 16, 21, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 9, 10, 18, 19, 24],
    allowedLagnaSigns: [1, 2, 3, 4, 5, 6, 8, 11],
    preferredLagnaSigns: [1, 2, 3, 5, 6, 8, 11],
    requiresGuruShukraUdaya: false,
    prohibitsKharmas: false,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: true
  },
  Mundan: {
    category: 'Mundan',
    categoryHindi: 'मुण्डन (चूड़ाकर्म) संस्कार',
    titleHindi: 'शिशु चूड़ाकर्म (मुण्डन) संस्कार मुहूर्त',
    englishName: 'Chuda Karma (Mundan) Muhurat',
    allowedTithis: MUNDAN_MC_5_29_TITHIS,
    preferredTithis: [2, 3, 5, 7, 10, 11, 13],
    allowedVaras: [1, 3, 4, 5], // Mon, Wed, Thu, Fri
    preferredVaras: [1, 3, 4, 5],
    // MC 5.29's twelve stars, including Jyeshtha but excluding Anuradha;
    // former Rohini inclusion was not justified by this verse.
    allowedNakshatras: MUNDAN_MC_5_29_NAKSHATRAS,
    preferredNakshatras: [0, 4, 6, 7, 12, 13, 14, 21, 22, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 9, 10, 15, 18, 19, 24],
    allowedLagnaSigns: [1, 2, 3, 5, 6, 8, 11],
    preferredLagnaSigns: [1, 2, 3, 5, 6, 8, 11],
    requiresGuruShukraUdaya: true,
    prohibitsKharmas: true,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: true
  },
  Property: {
    category: 'Property',
    categoryHindi: 'सम्पत्ति / भूमि क्रय मुहूर्त',
    titleHindi: 'भूमि-भवन क्रय एवं पंजीयन मुहूर्त',
    englishName: 'Bhoomi & Property Muhurat',
    allowedTithis: [2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 17, 18, 20, 21, 22, 25, 26, 27, 28],
    preferredTithis: [2, 3, 5, 7, 10, 11, 12, 13, 15],
    allowedVaras: [1, 2, 3, 4, 5, 6], // Thu, Fri, Tue (Mars=Bhoomi Karaka), Mon, Wed, Sat
    preferredVaras: [2, 4, 5, 6],
    allowedNakshatras: [3, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26],
    preferredNakshatras: [3, 4, 7, 11, 14, 16, 18, 20, 21, 25, 26],
    prohibitedNakshatras: [1, 2, 5, 8, 17],
    allowedLagnaSigns: [1, 2, 4, 5, 7, 8, 10, 11],
    preferredLagnaSigns: [1, 4, 7, 10],
    requiresGuruShukraUdaya: false,
    prohibitsKharmas: false,
    requiresAgnivasaPrithvi: false,
    daytimeOnly: true
  }
};

/**
 * Re-evaluate transition-sensitive rules at an actual proposed ceremony time.
 * Sunrise Tithi/Nakshatra alone cannot certify a window after an anga changes.
 */
export function checkCeremonyMomentAngas(
  moment: Date,
  rule: CeremonyShastricRuleSpec
): {
  valid: boolean;
  tithiNumber: number;
  nakshatraIndex: number;
  yogaIndex: number;
  karanaIndex: number;
  rejected: string[];
} {
  if (!(moment instanceof Date) || !Number.isFinite(moment.getTime())) throw new Error('मुहूर्त का समय अमान्य है।');
  const elongation = getMoonSunDifference(moment);
  const tithiNumber = Math.floor(elongation / 12) + 1;
  const nakshatraIndex = Math.floor(getSiderealMoonLongitude(moment) / (360 / 27));
  const yogaIndex = Math.floor(getSiderealSunMoonSum(moment) / (360 / 27));
  const karanaIndex = Math.floor(elongation / 6);
  const rejected: string[] = [];
  if (!rule.allowedTithis.includes(tithiNumber) || [4, 9, 14, 19, 24, 29, 30].includes(tithiNumber)) rejected.push('तिथि');
  if (!rule.allowedNakshatras.includes(nakshatraIndex) || rule.prohibitedNakshatras.includes(nakshatraIndex)) rejected.push('नक्षत्र');
  if ([16, 26].includes(yogaIndex) || (['Vivah','Griha Pravesh','Mundan'].includes(rule.category) && [5,8,9,12,18].includes(yogaIndex))) rejected.push('योग');
  if (karanaIndex === 0 || karanaIndex >= 57) rejected.push('स्थिर करण');
  return { valid: rejected.length === 0, tithiNumber, nakshatraIndex, yogaIndex, karanaIndex, rejected };
}

/** Local clock interval → exact UTC, including historical IANA DST changes. */
function ceremonyDecimalHourUtc(dateIso: string, hoursDec: number, city: {timezone?:number;timezoneId?:string}): Date {
  if (!Number.isFinite(hoursDec)) throw new Error('मुहूर्त का स्थानीय समय अमान्य है।');
  const [year,month,day] = dateIso.split('-').map(Number);
  const seconds = Math.round(hoursDec * 3600);
  const dayIncrement = Math.floor(seconds / 86400);
  const secondsWithinDay = seconds - dayIncrement * 86400;
  const targetDay = new Date(Date.UTC(year, month - 1, day + dayIncrement));
  const targetIso = `${targetDay.getUTCFullYear()}-${String(targetDay.getUTCMonth()+1).padStart(2,'0')}-${String(targetDay.getUTCDate()).padStart(2,'0')}`;
  const hour = Math.floor(secondsWithinDay/3600);
  const minute = Math.floor((secondsWithinDay%3600)/60);
  const second = secondsWithinDay%60;
  return localTimeToUtc(targetIso, `${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}:${String(second).padStart(2,'0')}`, city);
}

/**
 * Subtracts a list of forbidden time intervals from an initial interval [startDec, endDec],
 * returning all remaining clean sub-intervals with duration >= minDurationHours.
 */
export function subtractForbiddenIntervals(
  baseStartDec: number,
  baseEndDec: number,
  forbiddenList: TimeIntervalDec[],
  minDurationHours: number = 0.65
): { startDec: number; endDec: number }[] {
  let segments: { startDec: number; endDec: number }[] = [
    { startDec: baseStartDec, endDec: baseEndDec }
  ];

  for (const forb of forbiddenList) {
    const fStart = forb.startDec;
    const fEnd = forb.endDec;
    if (fEnd <= fStart) continue;

    const nextSegments: { startDec: number; endDec: number }[] = [];
    for (const seg of segments) {
      // No overlap
      if (fEnd <= seg.startDec || fStart >= seg.endDec) {
        nextSegments.push(seg);
        continue;
      }
      // Left piece before forbidden interval
      if (fStart > seg.startDec) {
        nextSegments.push({ startDec: seg.startDec, endDec: fStart });
      }
      // Right piece after forbidden interval
      if (fEnd < seg.endDec) {
        nextSegments.push({ startDec: fEnd, endDec: seg.endDec });
      }
    }
    segments = nextSegments;
  }

  return segments.filter(s => s.endDec - s.startDec >= minDurationHours);
}

export interface CeremonyWindowCandidate {
  startDec: number;
  endDec: number;
  startTime: string;
  endTime: string;
  lagnaWindow: DailyLagnaWindow;
  overlapsAmritKaal: boolean;
  overlapsAbhijit: boolean;
  score: number;
}

export interface CeremonyDateEvaluation {
  dateIso: string;
  category: Exclude<CeremonyCategory, 'General'>;
  isEligible: boolean;
  rejectionReasons: string[];
  shastricChecks: {
    tithiValid: boolean;
    varaValid: boolean;
    nakshatraValid: boolean;
    yogaValid: boolean;
    karanaValid: boolean;
    bhadraClear: boolean;
    sankrantiClear: boolean;
    kharmasClear: boolean;
    guruShukraUdaya: boolean;
    lagnaWindowAvailable: boolean;
  };
  panchang: PanchangInfo;
  astaStatus: GuruShukraAstaStatus;
  candidateWindows: CeremonyWindowCandidate[];
  bestMuhurat: MuhuratItem | null;
}

const HINDI_MONTH_NAMES_CIVIL = [
  'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर'
];

function formatCivilDateHindi(dateIso: string, panchang: PanchangInfo): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const monthHindi = HINDI_MONTH_NAMES_CIVIL[(m - 1) % 12] || '';
  const masa = panchang.samvat?.masaPurnimanta || '';
  return `${d} ${monthHindi} ${y} (${masa} ${panchang.tithi.pakshaHindi})`;
}

/**
 * Evaluates a specific date and location for a ceremony category against all classical Shastric rules:
 * Tithi, Vara, Nakshatra, Yoga, Karana, Rahu Kaal, Bhadra, Sankranti, Kharmas, Guru/Shukra Asta,
 * Local Sunrise/Sunset, Dynamic Varjyam, Dynamic Amrit Kaal, and Lagna Suitability.
 */
export function evaluateDateForCeremony(
  dateInput: Date | string,
  category: Exclude<CeremonyCategory, 'General'>,
  location?: {
    latitude: number;
    longitude: number;
    timezone?: number;
    timezoneId?: string;
    name?: string;
    hindiName?: string;
  },
  precomputedDayData?: {
    panchang: PanchangInfo;
    planets: PlanetPosition[];
    astaStatus: GuruShukraAstaStatus;
    lagnaWindows: DailyLagnaWindow[];
    inauspicious: ReturnType<typeof calculateInauspiciousTimings>;
    auspicious: ReturnType<typeof calculateAuspiciousMuhurats>;
  }
): CeremonyDateEvaluation {
  const loc = location || getActiveAppLocation();
  const ctx = resolveLocalDayContext(
    dateInput,
    loc.latitude,
    loc.longitude,
    loc.timezone,
    loc.timezoneId
  );

  const panchang =
    precomputedDayData?.panchang ||
    calculateDailyPanchang(ctx.dateIso, loc.latitude, loc.longitude, ctx.effectiveTzOffset, loc.timezoneId);

  const sRiseDec = parsePanchangTimeDec(panchang.sunrise, 6.0);
  const sSetDec = parsePanchangTimeDec(panchang.sunset, 18.0);
  const sunriseUtcMs = ctx.localMidnightUtcMs + sRiseDec * 3600000;

  const planets =
    precomputedDayData?.planets ||
    calculateVedicPlanets(new Date(sunriseUtcMs), loc.latitude, loc.longitude).planets;

  const astaStatus =
    precomputedDayData?.astaStatus ||
    checkGuruShukraAsta(ctx.dateIso, loc.latitude, loc.longitude, ctx.effectiveTzOffset, loc.timezoneId, planets);

  const inauspicious = precomputedDayData?.inauspicious || calculateInauspiciousTimings(panchang);
  const auspicious = precomputedDayData?.auspicious || calculateAuspiciousMuhurats(panchang);

  const rule = CEREMONY_SHASTRIC_RULES[category];
  const rejectionReasons: string[] = [];
  const reliableSunriseSunset = !(panchang.isPolarDay || panchang.isPolarNight);
  if (!reliableSunriseSunset) {
    rejectionReasons.push('ध्रुवीय दिन/रात्रि में स्थानीय सूर्योदय-सूर्यास्त अनुपलब्ध; सामान्य दिन-आधारित मुहूर्त नहीं निकाला जा सकता');
  }

  // 1. Tithi check (Rikta Tithis 4, 9, 14, 19, 24, 29 and Amavasya 30 + Kshaya Tithi + Event allowed list)
  const tithiNum = panchang.tithi.number;
  const isRikta = [4, 9, 14, 19, 24, 29].includes(tithiNum);
  const isAmavasya = tithiNum === 30;
  const isKshayaTithi = Boolean(panchang.tithi.isKshaya) && ['Vivah', 'Griha Pravesh', 'Mundan'].includes(category);
  const tithiValid = !isRikta && !isAmavasya && !isKshayaTithi && rule.allowedTithis.includes(tithiNum);
  if (!tithiValid) {
    if (isRikta) rejectionReasons.push(`रिक्त तिथि दोष (${panchang.tithi.hindiName})`);
    else if (isAmavasya) rejectionReasons.push('अमावस्या तिथि वर्जित');
    else if (isKshayaTithi) rejectionReasons.push('क्षय तिथि दोष');
    else rejectionReasons.push(`${rule.categoryHindi} हेतु अनुपयुक्त तिथि (${panchang.tithi.hindiName})`);
  }

  // 2. Vara check
  const varaNum = panchang.vara.dayNumber;
  const varaValid = rule.allowedVaras.includes(varaNum);
  if (!varaValid) {
    rejectionReasons.push(`${rule.categoryHindi} हेतु वर्जित वार (${panchang.vara.hindiName})`);
  }

  // 3. Nakshatra check
  const nakIdx = panchang.nakshatra.index;
  const nakshatraValid =
    !rule.prohibitedNakshatras.includes(nakIdx) && rule.allowedNakshatras.includes(nakIdx);
  if (!nakshatraValid) {
    if (category === 'Vivah' && nakIdx === 7) {
      rejectionReasons.push('मुहूर्त चिन्तामणि 6.55 की विवाह नक्षत्र सूची में पुष्य नहीं है');
    } else {
      rejectionReasons.push(`${rule.categoryHindi} हेतु अनुपयुक्त नक्षत्र (${panchang.nakshatra.hindiName})`);
    }
  }

  // 4. Yoga check: Vyatipata (16) and Vaidhriti (26) are universally prohibited Mahadoshas;
  // for major Samskaras (Vivah, Griha Pravesh, Mundan), Parigha (18), Shula (8), Atiganda (5), Ganda (9), Vyaghata (12) are also avoided
  const yogaIdx = panchang.yoga.index;
  const isMahadoshaYoga = yogaIdx === 16 || yogaIdx === 26;
  const isSevereSamskaraYoga =
    ['Vivah', 'Griha Pravesh', 'Mundan'].includes(category) && [5, 8, 9, 12, 18].includes(yogaIdx);
  const yogaValid = !isMahadoshaYoga && !isSevereSamskaraYoga;
  if (!yogaValid) {
    rejectionReasons.push(`अशुभ योग दोष (${panchang.yoga.hindiName} योग)`);
  }

  // 5. Karana check: Sthira Karanas Shakuni (57), Chatushpada (58), Naga (59), Kimstughna (0) avoided
  const karanaIdx = panchang.karana.index;
  const isMaleficSthiraKarana = karanaIdx === 0 || karanaIdx >= 57;
  const karanaValid = !isMaleficSthiraKarana;
  if (!karanaValid) {
    rejectionReasons.push(`अशुभ स्थिर करण (${panchang.karana.hindiName})`);
  }

  // 6. Sankranti check
  const hasSankranti = Boolean(panchang.samvat?.sankranti?.hasSankranti);
  const sankrantiClear = !hasSankranti;
  if (!sankrantiClear) {
    rejectionReasons.push(
      `सूर्य संक्रान्ति दोष (${panchang.samvat.sankranti?.rashiNameHindi || 'संक्रान्ति दिन'})`
    );
  }

  // 7. Kharmas (Dhanu=8 / Meena=11 Sun) & Adhika/Kshaya Masa check
  const sunSignIdx = panchang.sunSign.index;
  const isKharmas = sunSignIdx === 8 || sunSignIdx === 11;
  const isAdhikaOrKshayaMasa = Boolean(panchang.samvat?.isAdhikaMasa || panchang.samvat?.isKshayaMasa);
  const kharmasClear = !rule.prohibitsKharmas || (!isKharmas && !isAdhikaOrKshayaMasa);
  if (!kharmasClear) {
    if (isAdhikaOrKshayaMasa) {
      rejectionReasons.push('अधिक/क्षय मास में संस्कार वर्जित');
    } else {
      rejectionReasons.push(
        `खरमास / मलमास दोष (${panchang.sunSign.hindiName} के सूर्य में ${rule.categoryHindi} वर्जित)`
      );
    }
  }

  // 8. Guru / Shukra Asta (Combustion) check
  const guruShukraUdaya = !rule.requiresGuruShukraUdaya || !astaStatus.isMaudhyaDosha;
  if (!guruShukraUdaya) {
    rejectionReasons.push(astaStatus.statusHindi);
  }

  // 9. Bhadra check: if Mrityuloka Bhadra covers the entire daytime, it blocks daytime ceremonies
  const bhadraClear = !(
    panchang.bhadra?.hasBhadra &&
    panchang.bhadra.isAvoidable &&
    inauspicious.bhadraWindows.some(bw => bw.startDec <= sRiseDec && bw.endDec >= sSetDec)
  );
  if (!bhadraClear) {
    rejectionReasons.push('संपूर्ण दिन मृत्युलोक भद्रा व्याप्त होने से त्याज्य');
  }

  // 10. Compute Lagna windows and subtract Rahu Kaal, Varjyam, and avoidable Bhadra
  const candidateWindows: CeremonyWindowCandidate[] = [];
  let rejectedChangedAngaWindows = 0;

  if (
    reliableSunriseSunset &&
    tithiValid &&
    varaValid &&
    nakshatraValid &&
    yogaValid &&
    karanaValid &&
    sankrantiClear &&
    kharmasClear &&
    guruShukraUdaya &&
    bhadraClear
  ) {
    const lagnaWindows =
      precomputedDayData?.lagnaWindows ||
      calculateDailyLagnaWindows(
        ctx.dateIso,
        loc.latitude,
        loc.longitude,
        ctx.effectiveTzOffset,
        loc.timezoneId,
        panchang,
        planets
      );

    const minAllowedDec = sRiseDec;
    const maxAllowedDec = rule.daytimeOnly ? sSetDec : sRiseDec + 18.5;

    const forbiddenIntervals: TimeIntervalDec[] = [
      inauspicious.rahuKaalWindow,
      ...inauspicious.varjyamWindows,
      ...inauspicious.bhadraWindows
    ];

    for (const lw of lagnaWindows) {
      if (!rule.allowedLagnaSigns.includes(lw.signIndex)) continue;
      // For Vivah, Griha Pravesh, and Mundan, require 8th house free of malefics (Ashtama Shuddhi)
      if (['Vivah', 'Griha Pravesh', 'Mundan'].includes(category) && !lw.eighthHouseMaleficsFree) {
        continue;
      }

      const clampedStart = Math.max(lw.startDec, minAllowedDec);
      const clampedEnd = Math.min(lw.endDec, maxAllowedDec);
      if (clampedEnd - clampedStart < 0.65) continue;

      const cleanSegments = subtractForbiddenIntervals(
        clampedStart,
        clampedEnd,
        forbiddenIntervals,
        0.65
      );

      for (const seg of cleanSegments) {
        // A sunrise-based day filter is only the first gate. Tithi, Nakshatra,
        // Yoga and Karana may change before the proposed interval. Check both
        // endpoints in true local IANA time (and reject DST ambiguous times).
        // Two-minute interior buffers avoid boundary rounding in the UI clock.
        try {
          const atStart = ceremonyDecimalHourUtc(ctx.dateIso, seg.startDec + 2 / 60, loc);
          const atMiddle = ceremonyDecimalHourUtc(ctx.dateIso, (seg.startDec + seg.endDec) / 2, loc);
          const atEnd = ceremonyDecimalHourUtc(ctx.dateIso, seg.endDec - 2 / 60, loc);
          if (!checkCeremonyMomentAngas(atStart, rule).valid ||
              !checkCeremonyMomentAngas(atMiddle, rule).valid ||
              !checkCeremonyMomentAngas(atEnd, rule).valid) {
            rejectedChangedAngaWindows++;
            continue;
          }
        } catch {
          // Invalid/nonexistent/ambiguous local time must never be labeled auspicious.
          rejectedChangedAngaWindows++;
          continue;
        }
        const amritW = auspicious.amritKaalWindow;
        const abhiW = auspicious.abhijitWindow;

        const overlapsAmritKaal =
          Math.min(seg.endDec, amritW.endDec) - Math.max(seg.startDec, amritW.startDec) >= 0.25;
        const overlapsAbhijit =
          varaNum !== 3 &&
          Math.min(seg.endDec, abhiW.endDec) - Math.max(seg.startDec, abhiW.startDec) >= 0.25;

        // Calculate transparent Shastric suitability score (out of 100)
        let score = 62;
        if (rule.preferredTithis.includes(tithiNum)) score += 6;
        if (panchang.tithi.paksha === 'Shukla') score += 4;
        if (rule.preferredVaras.includes(varaNum)) score += 5;
        if (rule.preferredNakshatras.includes(nakIdx)) score += 7;
        if (panchang.yoga.isAuspicious) score += 4;
        if (rule.preferredLagnaSigns.includes(lw.signIndex)) score += 6;
        if (lw.eighthHouseVacant) score += 4;
        else if (lw.eighthHouseMaleficsFree) score += 2;
        score += Math.min(6, lw.kendraBeneficCount * 2 + lw.trikonaBeneficCount);
        if (!astaStatus.isMaudhyaDosha) score += 3;
        if (overlapsAmritKaal) score += 4;
        if (overlapsAbhijit) score += 3;
        if (category === 'Griha Pravesh' && panchang.agnivasa?.isAuspicious) score += 5;
        if (category === 'Mundan' && panchang.samvat.ayana === 'Uttarayana') score += 4;

        score = Math.min(99, Math.max(55, score));

        candidateWindows.push({
          startDec: seg.startDec,
          endDec: seg.endDec,
          startTime: formatDecHours(seg.startDec, true),
          endTime: formatDecHours(seg.endDec, true),
          lagnaWindow: lw,
          overlapsAmritKaal,
          overlapsAbhijit,
          score
        });
      }
    }
  }

  candidateWindows.sort((a, b) => b.score - a.score || a.startDec - b.startDec);

  const lagnaWindowAvailable = candidateWindows.length > 0;
  if (rejectedChangedAngaWindows > 0 && !lagnaWindowAvailable) {
    rejectionReasons.push('प्रस्तावित लग्न के दौरान तिथि/नक्षत्र/योग/करण बदले या स्थानीय समय DST-संदिग्ध मिला');
  }
  if (!lagnaWindowAvailable && rejectionReasons.length === 0) {
    rejectionReasons.push('राहुकाल, वर्ज्यम् एवं अष्टम शुद्धि के पश्चात शुद्ध लग्न समयावधि अनुपलब्ध');
  }

  const isEligible = rejectionReasons.length === 0 && candidateWindows.length > 0;
  let bestMuhurat: MuhuratItem | null = null;

  if (isEligible) {
    const best = candidateWindows[0];
    const bestMoment = ceremonyDecimalHourUtc(ctx.dateIso, (best.startDec + best.endDec) / 2, loc);
    const selectedAngas = checkCeremonyMomentAngas(bestMoment, rule);
    const chosenNakshatra = NAKSHATRAS[selectedAngas.nakshatraIndex].hindiName;
    const chosenYoga = YOGA_NAMES[selectedAngas.yogaIndex].hindi;
    const karanaNameIndex = selectedAngas.karanaIndex === 0 ? 10
      : selectedAngas.karanaIndex >= 57 ? selectedAngas.karanaIndex - 50
      : (selectedAngas.karanaIndex - 1) % 7;
    const chosenKarana = KARANA_NAMES[karanaNameIndex].hindi;
    const chosenTithi = TITHI_HINDI_NAMES[selectedAngas.tithiNumber - 1];
    const suitability: MuhuratItem['suitability'] =
      best.score >= 82
        ? 'Most Auspicious (अति शुभ)'
        : best.score >= 70
          ? 'Auspicious (शुभ)'
          : 'Average (मध्यम)';

    const periodPrefix =
      best.startDec < 12
        ? 'प्रातः'
        : best.startDec < 16
          ? 'दोपहर'
          : best.startDec < 19.5
            ? 'सायं'
            : 'रात्रि';

    const timeRange = `${periodPrefix} ${best.startTime} से ${best.endTime}`;
    const ashtamaLabel = best.lagnaWindow.eighthHouseVacant
      ? 'अष्टम भाव पूर्ण शुद्ध'
      : 'अष्टम पापग्रह रहित';
    const lagnaDesc = `${best.lagnaWindow.signHindiName} (${best.lagnaWindow.rashiSwabhavaHindi} • ${ashtamaLabel})`;

    const extraNotes: string[] = [];
    extraNotes.push(astaStatus.statusHindi);
    if (category === 'Griha Pravesh' && panchang.agnivasa) {
      extraNotes.push(`अग्निवास: ${panchang.agnivasa.vasaHindi}`);
    }
    if (best.overlapsAmritKaal) {
      extraNotes.push('अमृत काल समन्वित');
    } else if (best.overlapsAbhijit) {
      extraNotes.push('अभिजित मुहूर्त समन्वित');
    }
    extraNotes.push(
      `राहुकाल (${inauspicious.rahuKaal}) एवं वर्ज्यम् (${inauspicious.varjyam}) पूर्णतः परिहृत`
    );

    bestMuhurat = {
      id: `${category.toLowerCase().replace(/\s+/g, '-')}-${ctx.dateIso}-${best.lagnaWindow.signIndex}`,
      category,
      categoryHindi: rule.categoryHindi,
      name: rule.englishName,
      hindiName: rule.titleHindi,
      dateStr: formatCivilDateHindi(ctx.dateIso, panchang),
      dateIso: ctx.dateIso,
      timeRange,
      startTime: best.startTime,
      endTime: best.endTime,
      sunrise: panchang.sunrise,
      sunset: panchang.sunset,
      tithi: `${chosenTithi}, ${panchang.vara.hindiName}`,
      tithiNumber: selectedAngas.tithiNumber,
      paksha: selectedAngas.tithiNumber <= 15 ? 'Shukla' : 'Krishna',
      vara: panchang.vara.hindiName,
      varaNumber: panchang.vara.dayNumber,
      nakshatra: chosenNakshatra,
      nakshatraIndex: selectedAngas.nakshatraIndex,
      yoga: chosenYoga,
      yogaIndex: selectedAngas.yogaIndex,
      karana: chosenKarana,
      lagna: lagnaDesc,
      lagnaSignIndex: best.lagnaWindow.signIndex,
      suitability,
      score: best.score,
      notesHindi: `${extraNotes.join(' • ')}। प्रस्तावित अंतराल के आरंभ, मध्य और अंत के खगोलीय अंगों की जाँच हुई (योग: ${chosenYoga}, करण: ${chosenKarana})। यह सामान्य पंचांग-सुझाव है; व्यक्तिगत संस्कार-शुद्धि और सभी ग्रंथ-पाठांतर सत्यापित नहीं।`,
      locationName: loc.hindiName || loc.name,
      timezoneId: loc.timezoneId,
      classicalSourceValidation:category==='Vivah'||category==='Mundan'?'PARTIAL':'UNVERIFIED',
      ruleSummary: {
        rahuKaalAvoided: true,
        varjyamAvoided: true,
        bhadraAvoided: true,
        sankrantiClear,
        guruShukraUdaya: !astaStatus.isMaudhyaDosha,
        eighthHouseLagnaShuddhi: best.lagnaWindow.eighthHouseMaleficsFree,
        agnivasaPrithvi: panchang.agnivasa?.isAuspicious
      }
    };
  }

  return {
    dateIso: ctx.dateIso,
    category,
    isEligible,
    rejectionReasons,
    shastricChecks: {
      tithiValid,
      varaValid,
      nakshatraValid,
      yogaValid,
      karanaValid,
      bhadraClear,
      sankrantiClear,
      kharmasClear,
      guruShukraUdaya,
      lagnaWindowAvailable
    },
    panchang,
    astaStatus,
    candidateWindows,
    bestMuhurat
  };
}

function addDaysToIsoDate(dateIso: string, daysToAdd: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + daysToAdd));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export interface FindCeremonyMuhuratsParams {
  startDate?: Date | string;
  endDate?: Date | string;
  days?: number;
  categories?: Exclude<CeremonyCategory, 'General'>[];
  location?: {
    latitude: number;
    longitude: number;
    timezone?: number;
    timezoneId?: string;
    name?: string;
    hindiName?: string;
  };
  maxPerCategory?: number;
}

/**
 * Searches a date range at the specified location using the authoritative Panchang and Planetary engines,
 * returning genuine calculated candidate Muhurats across requested ceremony categories.
 */
export function findCeremonyMuhurats(params: FindCeremonyMuhuratsParams = {}): MuhuratItem[] {
  const loc = params.location || getActiveAppLocation();
  const startCtx = resolveLocalDayContext(
    params.startDate || getTodayDateString(loc.timezoneId, loc.timezone),
    loc.latitude,
    loc.longitude,
    loc.timezone,
    loc.timezoneId
  );

  let totalDays = params.days ?? 30;
  if (params.endDate) {
    const endCtx = resolveLocalDayContext(
      params.endDate,
      loc.latitude,
      loc.longitude,
      loc.timezone,
      loc.timezoneId
    );
    const startMs = Date.UTC(startCtx.year, startCtx.month - 1, startCtx.day);
    const endMs = Date.UTC(endCtx.year, endCtx.month - 1, endCtx.day);
    totalDays = Math.max(1, Math.min(366, Math.floor((endMs - startMs) / 86400000) + 1));
  }

  const categories: Exclude<CeremonyCategory, 'General'>[] = params.categories || [
    'Vivah',
    'Griha Pravesh',
    'Vehicle',
    'Business',
    'Namkaran',
    'Mundan',
    'Property'
  ];

  const maxPerCategory = params.maxPerCategory ?? 10;
  const countsByCategory: Record<string, number> = {};
  for (const c of categories) countsByCategory[c] = 0;

  const results: MuhuratItem[] = [];

  for (let d = 0; d < totalDays; d++) {
    // Check if all categories reached maxPerCategory
    if (categories.every(c => countsByCategory[c] >= maxPerCategory)) break;

    const curDateIso = addDaysToIsoDate(startCtx.dateIso, d);
    const dayCtx = resolveLocalDayContext(
      curDateIso,
      loc.latitude,
      loc.longitude,
      loc.timezone,
      loc.timezoneId
    );

    // Compute daily Panchang once per date
    const panchang = calculateDailyPanchang(
      curDateIso,
      loc.latitude,
      loc.longitude,
      dayCtx.effectiveTzOffset,
      loc.timezoneId
    );

    // Quick pre-screen: if Rikta Tithi (4,9,14,19,24,29), Amavasya (30), Sankranti, Malefic Sthira Karana (0,57,58,59), or Mahadosha Yoga (16,26), skip day
    const tNum = panchang.tithi.number;
    if ([4, 9, 14, 19, 24, 29, 30].includes(tNum)) continue;
    if (panchang.samvat?.sankranti?.hasSankranti) continue;
    if (panchang.karana.index === 0 || panchang.karana.index >= 57) continue;
    if (panchang.yoga.index === 16 || panchang.yoga.index === 26) continue;

    const sRiseDec = parsePanchangTimeDec(panchang.sunrise, 6.0);
    const sunriseUtcMs = dayCtx.localMidnightUtcMs + sRiseDec * 3600000;
    const planets = calculateVedicPlanets(new Date(sunriseUtcMs), loc.latitude, loc.longitude).planets;
    const astaStatus = checkGuruShukraAsta(
      curDateIso,
      loc.latitude,
      loc.longitude,
      dayCtx.effectiveTzOffset,
      loc.timezoneId,
      planets
    );
    const inauspicious = calculateInauspiciousTimings(panchang);
    const auspicious = calculateAuspiciousMuhurats(panchang);
    const lagnaWindows = calculateDailyLagnaWindows(
      curDateIso,
      loc.latitude,
      loc.longitude,
      dayCtx.effectiveTzOffset,
      loc.timezoneId,
      panchang,
      planets
    );

    const precomputedDayData = {
      panchang,
      planets,
      astaStatus,
      lagnaWindows,
      inauspicious,
      auspicious
    };

    for (const cat of categories) {
      if (countsByCategory[cat] >= maxPerCategory) continue;
      const evalRes = evaluateDateForCeremony(curDateIso, cat, loc, precomputedDayData);
      if (evalRes.isEligible && evalRes.bestMuhurat) {
        results.push(evalRes.bestMuhurat);
        countsByCategory[cat]++;
      }
    }
  }

  return results;
}

/**
 * Generates real upcoming auspicious ceremony Muhurats from the actual Panchang and Planetary engines
 * for the selected location and date range.
 *
 * If a seasonal ceremony requiring Guru/Shukra Udaya and non-Kharmas (such as Vivah, Griha Pravesh, or Mundan)
 * is blocked throughout the initial window due to planetary combustion (Asta) or Kharmas,
 * automatically scans forward up to 120 days to find the next genuine astronomically valid Shuddha Muhurat.
 */
export function getUpcomingCeremonyMuhurats(
  startDate?: Date | string,
  locationOrLat?:
    | {
        latitude: number;
        longitude: number;
        timezone?: number;
        timezoneId?: string;
        name?: string;
        hindiName?: string;
      }
    | number,
  lon?: number,
  timezone?: number,
  timezoneId?: string,
  daysRange: number = 45
): MuhuratItem[] {
  let loc: {
    latitude: number;
    longitude: number;
    timezone?: number;
    timezoneId?: string;
    name?: string;
    hindiName?: string;
  };

  if (typeof locationOrLat === 'number') {
    loc = {
      latitude: locationOrLat,
      longitude: lon ?? 75.7885,
      timezone,
      timezoneId
    };
  } else if (locationOrLat && typeof locationOrLat === 'object') {
    loc = locationOrLat;
  } else {
    loc = getActiveAppLocation();
  }

  const effectiveStart = startDate || getTodayDateString(loc.timezoneId, loc.timezone);
  const categories: Exclude<CeremonyCategory, 'General'>[] = [
    'Vivah',
    'Griha Pravesh',
    'Vehicle',
    'Business',
    'Namkaran',
    'Mundan',
    'Property'
  ];

  // 1. Primary search within requested daysRange (up to 3 best candidates per ceremony)
  const initialResults = findCeremonyMuhurats({
    startDate: effectiveStart,
    days: daysRange,
    categories,
    location: loc,
    maxPerCategory: 3
  });

  // 2. If any seasonal Samskara (e.g. Vivah, Griha Pravesh, Mundan) had 0 valid dates in daysRange
  // due to active Guru/Shukra Asta or Kharmas, scan beyond daysRange up to 120 days so upcoming valid dates after Udaya/Sankranti are found
  const missingCategories = categories.filter(
    cat => !initialResults.some(item => item.category === cat)
  );

  if (missingCategories.length > 0 && daysRange < 120) {
    const startCtx = resolveLocalDayContext(
      effectiveStart,
      loc.latitude,
      loc.longitude,
      loc.timezone,
      loc.timezoneId
    );
    const extendedStartIso = addDaysToIsoDate(startCtx.dateIso, daysRange);
    const extendedResults = findCeremonyMuhurats({
      startDate: extendedStartIso,
      days: 120 - daysRange,
      categories: missingCategories,
      location: loc,
      maxPerCategory: 2
    });
    initialResults.push(...extendedResults);
  }

  return initialResults;
}
