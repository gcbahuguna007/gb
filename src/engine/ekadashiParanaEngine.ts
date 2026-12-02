/**
 * 100% Offline Ekadashi Parana Calculation Engine (एकादशी पारण शास्त्रीय निर्णय इंजन)
 *
 * Implements the complete Shastric & Astronomical specification for Ekadashi Vrat
 * and Dwadashi Parana from classical Dharma Shastras (निर्णय सिन्धु, धर्म सिन्धु,
 * हरिवंश, नारद पुराण, एवं कालमाधव):
 *
 * 1. स्थानीय अक्षांश, देशांतर और टाइमज़ोन से सूर्योदय-सूर्यास्त की सटीक गणना।
 * 2. सूर्य-चन्द्र देशांतर के 12° अंतर पर आधारित तिथि इंजन से द्वादशी प्रारम्भ और समाप्ति।
 * 3. हरिवासर समाप्ति = द्वादशी प्रारम्भ + (द्वादशी अवधि ÷ 4)।
 * 4. प्रातःकाल समाप्ति = सूर्योदय + (दिनमान ÷ 5)।
 * 5. सामान्य पारण प्रारम्भ = MAX(सूर्योदय, हरिवासर समाप्ति)।
 * 6. सामान्य पारण समाप्ति = MIN(प्रातःकाल समाप्ति, द्वादशी समाप्ति)।
 * 7. द्वादशी क्षय, वृद्धि, सूर्योदय से पूर्व समाप्ति, विलंबित हरिवासर, मध्याह्न निषेध
 *    और अपराह्न पारण के विशेष शास्त्रीय नियम।
 * 8. स्मार्त एवं वैष्णव एकादशी के व्रत-दिन और पारण की अलग गणना।
 * 9. परिणाम में एकादशी नाम, व्रत तिथि, पारण दिनांक, प्रारम्भ–समाप्ति समय,
 *    हरिवासर समाप्ति और द्वादशी समाप्ति।
 * 10. 100% Offline शुद्ध गणितीय खगोलीय गणना — शून्य क्लाउड निर्भरता।
 */

import {
  calculateDailyPanchang,
  findTithiCrossing,
  getMoonSunDifference,
  type PanchangInfo
} from './astronomy.ts';
import {
  HINDI_GREGORIAN_MONTHS,
  HINDI_WEEKDAYS_FULL,
  formatPanchangTimestamp,
  type PanchangTimeFormat
} from './hinduCalendarPanchangEngine.ts';
import type { CityLocation } from './citiesData.ts';

export type EkadashiParanaRule =
  | 'normal_pratahkaal'
  | 'dwadashi_ended_before_sunrise'
  | 'dwadashi_ends_during_pratahkaal'
  | 'delayed_harivasara_sangava'
  | 'madhyahna_forbidden_aparahna'
  | 'aparahna_harivasara'
  | 'dwadashi_vriddhi'
  | 'jal_tulsi_prayashchitta';

export interface EkadashiTraditionParana {
  tradition: 'Smartha' | 'Vaishnava';
  traditionHindi: 'स्मार्त' | 'वैष्णव';
  vratDateStr: string; // YYYY-MM-DD
  vratDateFormattedHindi: string; // e.g. "शुक्रवार, नवम्बर 20, 2026"
  isViddha: boolean; // whether Dashami touched Arunodaya
  paranaDateStr: string; // YYYY-MM-DD
  paranaDateFormattedHindi: string; // e.g. "शनिवार, नवम्बर 21, 2026"
  paranaStartTimeFormatted: string; // e.g. "01:18 पी.एम."
  paranaEndTimeFormatted: string; // e.g. "03:29 पी.एम."
  paranaTimeRangeFormatted: string; // e.g. "01:18 पी.एम. से 03:29 पी.एम. तक"
  paranaDurationFormatted: string; // e.g. "अवधि - 02 घण्टा 11 मिनट"
  paranaStartMs: number;
  paranaEndMs: number;

  sunriseTimeFormatted: string;
  pratahkaalEndTimeFormatted: string; // सूर्योदय + (दिनमान ÷ 5)
  sangavaEndTimeFormatted: string; // सूर्योदय + (2 × दिनमान ÷ 5)
  madhyahnaStartTimeFormatted: string;
  madhyahnaEndTimeFormatted: string; // सूर्योदय + (3 × दिनमान ÷ 5)
  aparahnaStartTimeFormatted: string;
  aparahnaEndTimeFormatted: string; // सूर्योदय + (4 × दिनमान ÷ 5)
  sunsetTimeFormatted: string;

  hariVasaraEndTimeFormatted: string;
  hariVasaraEndMs: number;
  isHariVasaraAfterSunrise: boolean;

  dwadashiStartTimeFormatted: string;
  dwadashiEndTimeFormatted: string;
  dwadashiStartMs: number;
  dwadashiEndMs: number;

  ruleApplied: EkadashiParanaRule;
  ruleExplanationHindi: string;
  shastricReferenceHindi: string;
}

export interface ComprehensiveEkadashiParanaResult {
  festivalId: string;
  festivalNameHindi: string; // e.g. "देवोत्थान एकादशी"
  paksha: 'Shukla' | 'Krishna';
  pakshaHindi: 'शुक्ल पक्ष' | 'कृष्ण पक्ष';
  ekadashiTithiNumber: 11 | 26;
  ekadashiStartTimeFormatted: string;
  ekadashiEndTimeFormatted: string;
  ekadashiStartMs: number;
  ekadashiEndMs: number;

  cityNameHindi: string;
  latitude: number;
  longitude: number;
  timezone: number;

  // Smartha and Vaishnava tradition specifics
  smartha: EkadashiTraditionParana;
  vaishnava: EkadashiTraditionParana;
  areDatesSame: boolean;

  // Primary active Parana window (Smartha on Day 1, Vaishnava/Gauna when Day 2 or Gauna/Vaishnava is selected)
  primaryParana: EkadashiTraditionParana;

  // Comprehensive classical guidelines
  summaryHindi: string;
  shastricNotesHindi: string[];
}

/** Formats duration in hours and minutes in Hindi */
function formatDurationHindi(ms: number): string {
  const totalMins = Math.max(1, Math.round(Math.max(0, ms) / 60000));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `अवधि - ${String(h).padStart(2, '0')} घण्टा ${String(m).padStart(2, '0')} मिनट`;
}

/** Helper to format wall clock time string in city timezone */
function fmtTime(
  ms: number,
  timeFormat: PanchangTimeFormat = '12h',
  baseDateStr: string = '2026-01-01',
  effectiveTzOffset: number = 5.5,
  timezoneId?: string
): string {
  return formatPanchangTimestamp(ms, baseDateStr, effectiveTzOffset, timezoneId, timeFormat, false);
}

/** Helper to format date with Hindi weekday and month */
function formatDateHindi(dStr: string): string {
  const [y, m, d] = dStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wk = HINDI_WEEKDAYS_FULL[dt.getUTCDay()];
  const mn = HINDI_GREGORIAN_MONTHS[dt.getUTCMonth()];
  return `${wk}, ${mn} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}

/** Helper to compute YYYY-MM-DD from Date in UTC */
function toDateStr(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Helper to add days to a YYYY-MM-DD string */
function addDays(dStr: string, count: number): string {
  const [y, m, d] = dStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + count));
  return toDateStr(dt);
}

/** Shortest angular distance between two angles in [0, 180] degrees */
function angularDistanceDeg(a: number, b: number): number {
  const diff = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  return diff;
}

/**
 * Locates the exact astronomical Ekadashi (11 or 26) and Dwadashi (12 or 27) cycle
 * nearest to the given `referenceSunriseMs` (scanning ±60 hours so it never jumps to
 * the previous or next lunar month even when called on Dwadashi/Gauna Ekadashi or Parana day).
 */
function findNearestEkadashiDwadashiCycle(referenceSunriseMs: number): {
  isShukla: boolean;
  ekadashiStartMs: number;
  ekadashiEndMs: number;
  dwadashiStartMs: number;
  dwadashiEndMs: number;
} {
  const scanStartMs = referenceSunriseMs - 60 * 3600000;
  const scanEndMs = referenceSunriseMs + 60 * 3600000;
  const stepMs = 3600000; // 1 hour

  let bestShuklaMs = referenceSunriseMs;
  let minShuklaDist = 999;
  let bestKrishnaMs = referenceSunriseMs;
  let minKrishnaDist = 999;

  for (let ms = scanStartMs; ms <= scanEndMs; ms += stepMs) {
    const diff = getMoonSunDifference(new Date(ms));
    const dShukla = angularDistanceDeg(diff, 126); // Midpoint of Shukla Ekadashi (120°..132°)
    if (dShukla < minShuklaDist) {
      minShuklaDist = dShukla;
      bestShuklaMs = ms;
    }
    const dKrishna = angularDistanceDeg(diff, 306); // Midpoint of Krishna Ekadashi (300°..312°)
    if (dKrishna < minKrishnaDist) {
      minKrishnaDist = dKrishna;
      bestKrishnaMs = ms;
    }
  }

  const isShukla = minShuklaDist <= minKrishnaDist;
  const ekaMidMs = isShukla ? bestShuklaMs : bestKrishnaMs;
  const ekaStartDeg = isShukla ? 120 : 300;
  const dwadashiStartDeg = isShukla ? 132 : 312;
  const dwadashiEndDeg = isShukla ? 144 : 324;

  // Since ekaMidMs is right near the midpoint (126° or 306°) of Ekadashi:
  // - Searching backward for ekaStartDeg (120° or 300°) finds the exact Ekadashi start (~11h earlier)
  // - Searching forward for dwadashiStartDeg (132° or 312°) finds the exact Ekadashi end / Dwadashi start (~11h later)
  const ekadashiStartDate = findTithiCrossing(new Date(ekaMidMs), ekaStartDeg, false);
  const dwadashiStartDate = findTithiCrossing(new Date(ekaMidMs), dwadashiStartDeg, true);

  const ekadashiStartMs = ekadashiStartDate.getTime();
  const dwadashiStartMs = dwadashiStartDate.getTime();
  const ekadashiEndMs = dwadashiStartMs;

  // Anchor 6 hours inside Dwadashi (~135° or ~315°) and search forward for dwadashiEndDeg (144° or 324°)
  const dwadashiInteriorDate = new Date(dwadashiStartMs + 6 * 3600000);
  const dwadashiEndDate = findTithiCrossing(dwadashiInteriorDate, dwadashiEndDeg, true);
  const dwadashiEndMs = dwadashiEndDate.getTime();

  return {
    isShukla,
    ekadashiStartMs,
    ekadashiEndMs,
    dwadashiStartMs,
    dwadashiEndMs
  };
}

/**
 * Computes exact astronomical Parana window for a single tradition (Smartha or Vaishnava)
 * on its respective Parana morning.
 */
function computeTraditionParana(
  tradition: 'Smartha' | 'Vaishnava',
  vratDateStr: string,
  isViddha: boolean,
  paranaDateStr: string,
  location: CityLocation,
  dwadashiStartMs: number,
  dwadashiEndMs: number,
  timeFormat: PanchangTimeFormat = '12h'
): EkadashiTraditionParana {
  // Calculate full astronomical panchang for the Parana morning
  const paranaPanchang = calculateDailyPanchang(
    paranaDateStr,
    location.latitude,
    location.longitude,
    location.timezone,
    location.timezoneId
  );
  const ts = paranaPanchang.astronomicalTimestamps;
  const effectiveTz = ts?.effectiveTzOffset ?? location.timezone;
  const effectiveTzId = ts?.timezoneId ?? location.timezoneId;

  // Fallbacks if timestamps missing
  const paranaSunriseMs = ts?.sunriseMs ?? new Date(`${paranaDateStr}T06:00:00Z`).getTime();
  const paranaSunsetMs = ts?.sunsetMs ?? new Date(`${paranaDateStr}T18:00:00Z`).getTime();

  // Rule 1: Dinamana (दिनमान) = Sunset - Sunrise
  const dinamanaMs = Math.max(3600000, paranaSunsetMs - paranaSunriseMs);

  // Rule 4: Daytime 5-part classical division (दिनमान ÷ 5)
  const partMs = Math.round(dinamanaMs / 5);
  const pratahkaalEndMs = paranaSunriseMs + partMs;
  const sangavaEndMs = paranaSunriseMs + 2 * partMs;
  const madhyahnaStartMs = sangavaEndMs;
  const madhyahnaEndMs = paranaSunriseMs + 3 * partMs;
  const aparahnaStartMs = madhyahnaEndMs;
  const aparahnaEndMs = paranaSunriseMs + 4 * partMs;

  // Rule 3: Hari Vasara End = Dwadashi Start + (Dwadashi Duration ÷ 4)
  const dwadashiDurationMs = Math.max(3600000, dwadashiEndMs - dwadashiStartMs);
  const hariVasaraEndMs = dwadashiStartMs + Math.round(dwadashiDurationMs / 4);
  const isHariVasaraAfterSunrise =
    hariVasaraEndMs > paranaSunriseMs && hariVasaraEndMs < paranaSunsetMs + 6 * 3600000;

  // Decision Tree: Rules 5, 6, 7
  let paranaStartMs: number;
  let paranaEndMs: number;
  let ruleApplied: EkadashiParanaRule;
  let ruleExplanationHindi: string;
  let shastricReferenceHindi: string;

  if (dwadashiEndMs <= paranaSunriseMs) {
    // Case 1: द्वादशी सूर्योदय से पूर्व समाप्त हो गई (या गौण/वैष्णव पारण में द्वादशी सूर्योदय पूर्व समाप्त)
    paranaStartMs = paranaSunriseMs;
    paranaEndMs = pratahkaalEndMs;
    ruleApplied = 'dwadashi_ended_before_sunrise';
    ruleExplanationHindi =
      'द्वादशी तिथि सूर्योदय से पूर्व ही समाप्त हो चुकी है। शास्त्रीय नियमानुसार सूर्योदय के तत्काल पश्चात् प्रातःकाल में पारण करें।';
    shastricReferenceHindi =
      'निर्णय सिन्धु: "सूर्योदयात् पूर्वं चेद् द्वादशी समाप्ता, तदा त्रयोदश्यां प्रातःकाले पारणं कार्यम्।"';
  } else if (dwadashiEndMs <= hariVasaraEndMs) {
    // Case 2: द्वादशी क्षय — द्वादशी हरिवासर के भीतर ही समाप्त हो रही है
    paranaStartMs = paranaSunriseMs;
    paranaEndMs = Math.max(paranaSunriseMs + 2 * 3600000, pratahkaalEndMs);
    ruleApplied = 'jal_tulsi_prayashchitta';
    ruleExplanationHindi =
      'द्वादशी तिथि हरिवासर के भीतर ही समाप्त हो रही है। शास्त्रीय संकट-नियम अनुसार द्वादशी में जल या तुलसी दल से पारण कर व्रत की रक्षा करें, तथा अन्न भोजन हरिवासर समाप्ति उपरान्त ग्रहण करें।';
    shastricReferenceHindi =
      'धर्म सिन्धु: "यदि द्वादशीमध्ये हरिवासरः समाप्यते, तदा द्वादश्यां तुलस्या जलेन वा पारयित्वा हरिवासरापगमे भुञ्जीत।"';
  } else if (hariVasaraEndMs <= pratahkaalEndMs && dwadashiEndMs >= pratahkaalEndMs) {
    // Case 3: सामान्य स्थिति — प्रातःकाल में पारण
    paranaStartMs = Math.max(paranaSunriseMs, hariVasaraEndMs);
    paranaEndMs = pratahkaalEndMs;
    ruleApplied = 'normal_pratahkaal';
    ruleExplanationHindi = isHariVasaraAfterSunrise
      ? `प्रातःकाल में हरिवासर समाप्ति (${fmtTime(hariVasaraEndMs, timeFormat, paranaDateStr, effectiveTz, effectiveTzId)}) के पश्चात् एवं प्रातःकाल समाप्त होने से पूर्व पारण करें।`
      : 'हरिवासर सूर्योदय पूर्व ही समाप्त हो चुका है। प्रातःकाल में शुद्ध सात्विक अन्न से पारण करें।';
    shastricReferenceHindi =
      'कालमाधव एवं निर्णय सिन्धु: "प्रातःकाले पारणं कुर्याद्द्वादश्यां हरिसंज्ञके व्यतीते।"';
  } else if (
    dwadashiEndMs < pratahkaalEndMs &&
    dwadashiEndMs > Math.max(paranaSunriseMs, hariVasaraEndMs)
  ) {
    // Case 4: द्वादशी प्रातःकाल में ही समाप्त हो रही है
    paranaStartMs = Math.max(paranaSunriseMs, hariVasaraEndMs);
    paranaEndMs = dwadashiEndMs;
    ruleApplied = 'dwadashi_ends_during_pratahkaal';
    ruleExplanationHindi =
      'द्वादशी तिथि प्रातःकाल में ही समाप्त हो रही है, अतः द्वादशी समाप्त होने से पूर्व पारण अनिवार्य है।';
    shastricReferenceHindi =
      'हरिवंश: "द्वादश्यामेव भोक्तव्यं पारणं च समाचरेत्। न द्वादशीमतिक्रामेत् पारणं द्वादशीव्रते॥"';
  } else if (hariVasaraEndMs > pratahkaalEndMs && hariVasaraEndMs < madhyahnaStartMs) {
    // Case 5: विलंबित हरिवासर — सङ्गव काल में समाप्ति
    paranaStartMs = hariVasaraEndMs;
    paranaEndMs = Math.min(madhyahnaStartMs, dwadashiEndMs);
    if (paranaEndMs <= paranaStartMs) {
      paranaEndMs = Math.min(paranaSunsetMs, paranaStartMs + partMs);
    }
    ruleApplied = 'delayed_harivasara_sangava';
    ruleExplanationHindi =
      'हरिवासर प्रातःकाल के पश्चात् समाप्त हो रहा है। हरिवासर समाप्त होने के उपरान्त मध्याह्न से पूर्व पारण करें।';
    shastricReferenceHindi =
      'धर्म सिन्धु: "हरिवासरमतिक्रम्य सङ्गवे पारणं कुर्यात्।"';
  } else if (hariVasaraEndMs >= madhyahnaStartMs && hariVasaraEndMs < madhyahnaEndMs) {
    // Case 6: मध्याह्न निषेध — हरिवासर मध्याह्न में समाप्त हो रहा है
    paranaStartMs = Math.max(hariVasaraEndMs, aparahnaStartMs);
    paranaEndMs = Math.min(aparahnaEndMs, dwadashiEndMs);
    if (paranaEndMs <= paranaStartMs) {
      paranaEndMs = Math.min(paranaSunsetMs, paranaStartMs + partMs);
    }
    ruleApplied = 'madhyahna_forbidden_aparahna';
    ruleExplanationHindi =
      'हरिवासर मध्याह्न में समाप्त हो रहा है एवं मध्याह्न काल में पारण सर्वथा निषिद्ध है। अतः मध्याह्न व्यतीत होने पर अपराह्न में पारण करें।';
    shastricReferenceHindi =
      'नारद पुराण एवं निर्णय सिन्धु: "मध्याह्ने नैव भोक्तव्यं पारणं तु कथञ्चन। अपराह्णे तु कर्तव्यं हरिवासरनिर्गमे॥"';
  } else if (hariVasaraEndMs >= madhyahnaEndMs && hariVasaraEndMs < paranaSunsetMs) {
    // Case 7: हरिवासर अपराह्न में समाप्त हो रहा है
    paranaStartMs = hariVasaraEndMs;
    paranaEndMs = Math.min(aparahnaEndMs, dwadashiEndMs);
    if (paranaEndMs <= paranaStartMs) {
      paranaEndMs = Math.min(paranaSunsetMs, paranaStartMs + partMs);
    }
    ruleApplied = 'aparahna_harivasara';
    ruleExplanationHindi =
      'विलंबित हरिवासर समाप्ति के पश्चात् अपराह्न काल में पारण करें।';
    shastricReferenceHindi =
      'धर्म सिन्धु: "विलम्बिते हरिवासरे अपराह्णे पारणं विहितम्।"';
  } else if (dwadashiEndMs > paranaSunriseMs + 24 * 3600000) {
    // Case 8: द्वादशी वृद्धि
    paranaStartMs = Math.max(paranaSunriseMs, Math.min(hariVasaraEndMs, pratahkaalEndMs));
    paranaEndMs = pratahkaalEndMs;
    ruleApplied = 'dwadashi_vriddhi';
    ruleExplanationHindi =
      'द्वादशी तिथि की वृद्धि होने के कारण प्रातःकाल में हरिवासर समाप्ति उपरान्त सुगमता से पारण करें।';
    shastricReferenceHindi =
      'निर्णय सिन्धु: "द्वादशीवृद्धौ प्रातःकाले हरिवासरापगमे पारणम्।"';
  } else {
    // Default safe fallback: Pratahkaal window on Parana morning
    paranaStartMs = paranaSunriseMs;
    paranaEndMs = Math.min(pratahkaalEndMs, Math.max(paranaSunriseMs + 3600000, dwadashiEndMs));
    ruleApplied = 'normal_pratahkaal';
    ruleExplanationHindi = 'प्रातःकाल में सूर्योदय उपरान्त शुभ मुहूर्त में पारण करें।';
    shastricReferenceHindi = 'निर्णय सिन्धु एवं धर्म सिन्धु प्रमाण।';
  }

  // Strict safety invariants: Parana is ALWAYS after paranaSunriseMs and paranaEndMs > paranaStartMs
  if (paranaStartMs < paranaSunriseMs || paranaStartMs >= paranaSunsetMs) {
    paranaStartMs = paranaSunriseMs;
    paranaEndMs = pratahkaalEndMs;
  }
  if (paranaEndMs <= paranaStartMs) {
    paranaEndMs = Math.min(paranaSunsetMs, paranaStartMs + partMs);
    if (paranaEndMs <= paranaStartMs) {
      paranaEndMs = paranaStartMs + 2 * 3600000;
    }
  }

  const formatLocal = (ms: number, includeDateIfDiff: boolean = false) =>
    formatPanchangTimestamp(
      ms,
      paranaDateStr,
      effectiveTz,
      effectiveTzId,
      timeFormat,
      includeDateIfDiff
    );

  const pStartFmt = formatLocal(paranaStartMs, false);
  const pEndFmt = formatLocal(paranaEndMs, false);
  const durationFmt = formatDurationHindi(paranaEndMs - paranaStartMs);

  return {
    tradition,
    traditionHindi: tradition === 'Smartha' ? 'स्मार्त' : 'वैष्णव',
    vratDateStr,
    vratDateFormattedHindi: formatDateHindi(vratDateStr),
    isViddha,
    paranaDateStr,
    paranaDateFormattedHindi: formatDateHindi(paranaDateStr),
    paranaStartTimeFormatted: pStartFmt,
    paranaEndTimeFormatted: pEndFmt,
    paranaTimeRangeFormatted: `${pStartFmt} से ${pEndFmt} तक`,
    paranaDurationFormatted: durationFmt,
    paranaStartMs,
    paranaEndMs,

    sunriseTimeFormatted: formatLocal(paranaSunriseMs, false),
    pratahkaalEndTimeFormatted: formatLocal(pratahkaalEndMs, false),
    sangavaEndTimeFormatted: formatLocal(sangavaEndMs, false),
    madhyahnaStartTimeFormatted: formatLocal(madhyahnaStartMs, false),
    madhyahnaEndTimeFormatted: formatLocal(madhyahnaEndMs, false),
    aparahnaStartTimeFormatted: formatLocal(aparahnaStartMs, false),
    aparahnaEndTimeFormatted: formatLocal(aparahnaEndMs, false),
    sunsetTimeFormatted: formatLocal(paranaSunsetMs, false),

    hariVasaraEndTimeFormatted: formatLocal(hariVasaraEndMs, true),
    hariVasaraEndMs,
    isHariVasaraAfterSunrise,

    dwadashiStartTimeFormatted: formatLocal(dwadashiStartMs, true),
    dwadashiEndTimeFormatted: formatLocal(dwadashiEndMs, true),
    dwadashiStartMs,
    dwadashiEndMs,

    ruleApplied,
    ruleExplanationHindi,
    shastricReferenceHindi
  };
}

/**
 * Main 100% Offline Ekadashi Parana Engine entry point.
 * Computes exact Dwadashi, Hari Vasara, Pratahkaal, and Smartha vs Vaishnava Parana
 * for any given date and city location.
 */
export function calculateAdvancedEkadashiParana(
  dateStr: string, // YYYY-MM-DD
  location: CityLocation,
  festivalNameHindi: string = 'एकादशी',
  timeFormat: PanchangTimeFormat = '12h'
): ComprehensiveEkadashiParanaResult {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    throw new Error(`अमान्य तिथि प्रारूप: "${String(dateStr)}" (YYYY-MM-DD आवश्यक है)`);
  }
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) {
    throw new Error('अमान्य स्थान निर्देशांक (Invalid location coordinates in calculateAdvancedEkadashiParana).');
  }
  const panchang = calculateDailyPanchang(
    dateStr,
    location.latitude,
    location.longitude,
    location.timezone,
    location.timezoneId
  );
  const ts = panchang.astronomicalTimestamps;
  const sunriseMs = ts?.sunriseMs ?? new Date(`${dateStr}T06:00:00Z`).getTime();

  // Rule 2: Locate the exact Ekadashi & Dwadashi astronomical cycle nearest to `dateStr`
  const {
    isShukla,
    ekadashiStartMs,
    ekadashiEndMs,
    dwadashiStartMs,
    dwadashiEndMs
  } = findNearestEkadashiDwadashiCycle(sunriseMs);

  // Rule 8: Determine Smartha Vrat date (Day 1) and Vaishnava/Gauna Vrat date (Day 1 or Day 2)
  // Evaluate candidate civil dates around [ekadashiStartMs, ekadashiEndMs]
  const candidateDates = [
    addDays(dateStr, -1),
    dateStr,
    addDays(dateStr, 1),
    addDays(dateStr, 2)
  ];
  const candidatePanchangs = candidateDates.map(d => ({
    dateStr: d,
    panchang: calculateDailyPanchang(
      d,
      location.latitude,
      location.longitude,
      location.timezone,
      location.timezoneId
    )
  }));

  // Find the primary civil day (Day 1) for this Ekadashi:
  // Either the first day where Ekadashi is active at Sunrise (`ekadashiStartMs <= sr < ekadashiEndMs`),
  // or if Ekadashi is Kshaya between two sunrises (`sr_i < ekadashiStartMs && ekadashiEndMs < sr_{i+1}`),
  // if Ekadashi starts in the early morning of `d_i` (within 3 hours after `sr_i`), `d_i` is Smartha Day 1 and `d_{i+1}` is Gauna/Vaishnava Day 2.
  let smarthaVratDateStr = dateStr;
  let vaishnavaVratDateStr = dateStr;
  let isViddhaAtArunodaya = false;

  for (let i = 0; i < candidatePanchangs.length - 1; i++) {
    const cur = candidatePanchangs[i];
    const nxt = candidatePanchangs[i + 1];
    const srCur = cur.panchang.astronomicalTimestamps?.sunriseMs ?? 0;
    const srNxt = nxt.panchang.astronomicalTimestamps?.sunriseMs ?? 0;
    const arCur = srCur - 96 * 60000;
    const arNxt = srNxt - 96 * 60000;

    if (ekadashiStartMs <= srCur && srCur < ekadashiEndMs) {
      // Ekadashi is present at Sunrise of `cur.dateStr`
      smarthaVratDateStr = cur.dateStr;
      isViddhaAtArunodaya = ekadashiStartMs > arCur;
      const isEkadashiAtNextSunrise = ekadashiEndMs > srNxt;
      // Check if Dwadashi extends past the sunrise after `nxt` (Dwadashi Vriddhi)
      const srAfterNxt =
        candidatePanchangs[i + 2]?.panchang.astronomicalTimestamps?.sunriseMs ??
        srNxt + 86400000;
      const isDwadashiVriddhi = dwadashiStartMs <= srNxt && dwadashiEndMs > srAfterNxt;

      vaishnavaVratDateStr =
        isViddhaAtArunodaya || isEkadashiAtNextSunrise || isDwadashiVriddhi
          ? nxt.dateStr
          : cur.dateStr;
      break;
    } else if (srCur < ekadashiStartMs && ekadashiEndMs <= srNxt) {
      // Ekadashi starts after Sunrise of `cur.dateStr` and ends before Sunrise of `nxt.dateStr`
      // Check if Ekadashi is present at Arunodaya of `nxt.dateStr` or started early on `cur.dateStr`
      if (ekadashiStartMs - srCur <= 4 * 3600000 && ekadashiEndMs > arNxt) {
        // Classic 2-day split (e.g. Nov 20-21, 2026 Devutthana Ekadashi & Gauna/Vaishnava Devutthana Ekadashi)
        smarthaVratDateStr = cur.dateStr;
        vaishnavaVratDateStr = nxt.dateStr;
        isViddhaAtArunodaya = true;
      } else {
        // Pure Dwadashi-yuta Kshaya Ekadashi observed on `nxt.dateStr`
        smarthaVratDateStr = nxt.dateStr;
        vaishnavaVratDateStr = nxt.dateStr;
        isViddhaAtArunodaya = false;
      }
      break;
    }
  }

  const smarthaParanaDateStr = addDays(smarthaVratDateStr, 1);
  const vaishnavaParanaDateStr = addDays(vaishnavaVratDateStr, 1);
  const areDatesSame = smarthaVratDateStr === vaishnavaVratDateStr;

  // Compute Smartha Parana using the true Dwadashi [dwadashiStartMs, dwadashiEndMs]
  const smartha = computeTraditionParana(
    'Smartha',
    smarthaVratDateStr,
    isViddhaAtArunodaya,
    smarthaParanaDateStr,
    location,
    dwadashiStartMs,
    dwadashiEndMs,
    timeFormat
  );

  // Compute Vaishnava Parana using the true Dwadashi [dwadashiStartMs, dwadashiEndMs]
  let vaishnava: EkadashiTraditionParana;
  if (areDatesSame) {
    vaishnava = {
      ...smartha,
      tradition: 'Vaishnava',
      traditionHindi: 'वैष्णव'
    };
  } else {
    vaishnava = computeTraditionParana(
      'Vaishnava',
      vaishnavaVratDateStr,
      false,
      vaishnavaParanaDateStr,
      location,
      dwadashiStartMs,
      dwadashiEndMs,
      timeFormat
    );
  }

  // Select primaryParana based on which day/festival the user clicked:
  // If Smartha & Vaishnava differ and the user clicked on Day 2 (vaishnavaVratDateStr) or "गौण" / "वैष्णव",
  // show Vaishnava/Gauna Parana as the primary Parana!
  const isGaunaOrVaishnavaSelected =
    !areDatesSame &&
    (dateStr === vaishnavaVratDateStr ||
      festivalNameHindi.includes('गौण') ||
      festivalNameHindi.includes('वैष्णव'));

  const primaryParana = isGaunaOrVaishnavaSelected ? vaishnava : smartha;

  const formatTithiTime = (ms: number) =>
    formatPanchangTimestamp(
      ms,
      smarthaVratDateStr,
      ts?.effectiveTzOffset ?? location.timezone,
      ts?.timezoneId ?? location.timezoneId,
      timeFormat,
      true
    );

  const ekaStartFmt = formatTithiTime(ekadashiStartMs);
  const ekaEndFmt = formatTithiTime(ekadashiEndMs);

  const shastricNotes: string[] = [
    'एकादशी व्रत का पारण अगले दिन द्वादशी तिथि में प्रातः सूर्योदय के उपरांत किया जाता है।',
    'हरिवासर (द्वादशी की प्रथम चौथाई = प्रथम 3 अंश) के दौरान पारण करना सर्वथा वर्जित है; पारण सदा हरिवासर समाप्ति के बाद ही करें।',
    'मध्याह्न काल में पारण निषेध है; यदि हरिवासर मध्याह्न तक चले तो मध्याह्न व्यतीत होने पर अपराह्न में पारण करें।',
    'द्वादशी तिथि समाप्त होने से पूर्व सात्विक अन्न, तुलसी दल व चरणामृत से पारण करने का विधान है।'
  ];

  if (!areDatesSame) {
    shastricNotes.unshift(
      `दशमी-वेध / तिथि-भेद के कारण प्रथम दिन (स्मार्त) एकादशी व्रत ${formatDateHindi(smarthaVratDateStr)} को है, जबकि द्वितीय दिन (गौण / वैष्णव) एकादशी व्रत ${formatDateHindi(vaishnavaVratDateStr)} को है।`
    );
  } else {
    shastricNotes.unshift(
      'स्मार्त एवं वैष्णव दोनों सम्प्रदायों का एकादशी व्रत एवं पारण एक ही दिन है।'
    );
  }

  const summaryHindi = areDatesSame
    ? `${festivalNameHindi} पारण: ${primaryParana.paranaDateFormattedHindi} को ${primaryParana.paranaTimeRangeFormatted}`
    : `स्मार्त पारण: ${smartha.paranaDateFormattedHindi} (${smartha.paranaTimeRangeFormatted}) | वैष्णव पारण: ${vaishnava.paranaDateFormattedHindi} (${vaishnava.paranaTimeRangeFormatted})`;

  return {
    festivalId: panchang.tithi.name.toLowerCase().replace(/\s+/g, '_'),
    festivalNameHindi,
    paksha: isShukla ? 'Shukla' : 'Krishna',
    pakshaHindi: isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
    ekadashiTithiNumber: isShukla ? 11 : 26,
    ekadashiStartTimeFormatted: ekaStartFmt,
    ekadashiEndTimeFormatted: ekaEndFmt,
    ekadashiStartMs,
    ekadashiEndMs,

    cityNameHindi: location.hindiName,
    latitude: location.latitude,
    longitude: location.longitude,
    timezone: location.timezone,

    smartha,
    vaishnava,
    areDatesSame,
    primaryParana,

    summaryHindi,
    shastricNotesHindi: shastricNotes
  };
}
