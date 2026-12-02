/**
 * Authoritative Kundli "📜 पंचांग विवरण" (Panchang Vivaran, Avakahada, Ghatachakra,
 * Janmakalina Vimshottari Dasha & Astronomical Corrections) Engine.
 *
 * Reuses the application's core calculation engines:
 * - astronomy.ts (calculateVedicPlanets, calculateDailyPanchang, getSauraMonthDayForConvention, msToGhatiPala, formatDMS)
 * - matchmakingEngine.ts (SIGN_VARNA, VARNA_NAMES, getVashyaCategoryFromLongitude, NAKSHATRA_YONI, NAKSHATRA_GANA, GANA_HINDI, NAKSHATRA_NADI, NADI_HINDI)
 * - dashaEngine.ts (getVimshottariBalance, calculateVimshottariDasha)
 *
 * Enforces the strict Ghati : Pala (घटी : पल) display convention for all Panchang durations/timings
 * (Yoga, Karana, Vara, Janma Nakshatra, Sarvabhogya, Bhukta, Bhogya, Dinamana, Ratrimana, Ishtakala)
 * while keeping raw numerical values cleanly separated.
 */

import * as Astronomy from 'astronomy-engine';
import { resolveVerifiedIshtakala } from './phase375SunriseIshtakala.mjs';
import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  getSauraMonthDayForConvention,
  msToGhatiPala,
  formatDMS,
  normalizeDeg,
  ZODIAC_SIGNS,
  TITHI_HINDI_NAMES,
  YOGA_NAMES,
  KARANA_NAMES,
  PlanetPosition,
  HouseCusp,
  PanchangInfo,
  GhatiPalaValue
} from './astronomy.ts';
import {
  SIGN_VARNA,
  VARNA_NAMES,
  getVashyaCategoryFromLongitude,
  NAKSHATRA_YONI,
  NAKSHATRA_GANA,
  GANA_HINDI,
  NAKSHATRA_NADI,
  NADI_HINDI
} from './matchmakingEngine.ts';
import {
  getVimshottariBalance,
  calculateVimshottariDasha,
  DashaBirthBalance,
  DashaPeriod
} from './dashaEngine.ts';
import { CityLocation } from './citiesData.ts';
import { localTimeToUtc, utcToLocalDetails, formatTimezoneOffset } from './timezoneEngine.ts';

export interface FamilyLineageDetails {
  gotra?: string;
  grandfatherName?: string;
  fatherName?: string;
  motherName?: string;
}

export interface KeyValueField {
  key: string;
  labelHindi: string;
  displayValue: string;
  subValue?: string;
  rawValue?: number | string;
}

export interface GhatachakraRow {
  key: string;
  basisHindi: string;
  ghataValueHindi: string;
}

export interface JanmakalinaDashaRow {
  lord: string;
  hindiLord: string;
  totalYears: number;
  bhuktaYearsRaw: number;
  bhogyaYearsRaw: number;
  cumulativeAgeYearsRaw: number;
  bhuktaFormattedHindi: string;
  bhogyaFormattedHindi: string;
  ageAtEndFormattedHindi: string;
  startDateFormatted: string;
  endDateFormatted: string;
  isBirthMahadasha: boolean;
  isCurrentMahadasha: boolean;
}

export interface KundliPanchangVivaranInput {
  personName: string;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:MM or HH:MM:SS
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  familyDetails?: FamilyLineageDetails;
  parsedDate?: Date;
  chartData?: {
    planets: PlanetPosition[];
    ascendant: HouseCusp;
    ayanamsha: number;
    julianDay: number;
  };
}

export interface KundliPanchangVivaranReport {
  // Raw numerical values kept separate from formatted display values
  raw: {
    birthUtcMs: number;
    /** Visible upper-limb astronomical sunrise; not the Hindu Ishtakala origin. */
    sunriseUtcMs: number;
    /** Classical Hindu sunrise (solar centre, no refraction); null when missing. */
    hinduSunriseUtcMs: number | null;
    sunsetUtcMs: number;
    nextSunriseUtcMs: number;
    julianDay: number;
    ayanamshaDeg: number;
    obliquityDeg: number;
    localMeanTimeSeconds: number;
    standardBirthTimeSeconds: number;
    timezoneOffsetHours: number;
    localSiderealTimeHours: number;
    ishtakalaMs: number | null;
    /** False when actual local sunrise reference cannot be verified. */
    ishtakalaVerified: boolean;
    ishtakalaReferenceSunriseUtcMs: number | null;
    ishtakalaGhati: number | null;
    ishtakalaPala: number | null;
    ishtakalaVipala: number | null;
    dinamanaGhati: number;
    dinamanaPala: number;
    ratrimanaGhati: number;
    ratrimanaPala: number;
    nakshatraSarvabhogyaGhati: number;
    nakshatraSarvabhogyaPala: number;
    nakshatraBhuktaGhati: number;
    nakshatraBhuktaPala: number;
    nakshatraBhogyaGhati: number;
    nakshatraBhogyaPala: number;
    yogaGhati: number;
    yogaPala: number;
    karanaGhati: number;
    karanaPala: number;
    latitude: number;
    longitude: number;
    moonLongitude: number;
    sunLongitude: number;
    moonSignIndex: number;
    nakshatraIndex: number;
    nakshatraPada: number;
  };

  // Section 1: जन्म एवं पंचांग विवरण
  section1JanmaPanchang: {
    titleHindi: string;
    fields: KeyValueField[];
  };

  // Section 2: 📍 जन्म स्थान एवं पारिवारिक विवरण
  section2PlaceAndFamily: {
    titleHindi: string;
    fields: KeyValueField[];
  };

  // Section 3: ✨ जन्म नक्षत्र एवं ज्योतिषीय विवरण (Avakahada Chakra)
  section3NakshatraAstrology: {
    titleHindi: string;
    fields: KeyValueField[];
  };

  // Section 4: ⚠️ घातचक्र
  section4Ghatachakra: {
    titleHindi: string;
    rashiHindi: string;
    genderHindi: string;
    rows: GhatachakraRow[];
  };

  // Section 5: 🪐 विंशोत्तरी दशा — जन्मकालीन
  section5JanmakalinaDasha: {
    titleHindi: string;
    birthBalance: DashaBirthBalance;
    birthSummaryHindi: string;
    rows: JanmakalinaDashaRow[];
  };

  // Section 6: 🌌 खगोलीय गणना एवं समय सुधार
  section6AstronomicalCorrections: {
    titleHindi: string;
    fields: KeyValueField[];
  };
}

const PLANET_HINDI_MAP: Record<string, string> = {
  Sun: 'सूर्य',
  Moon: 'चन्द्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'बृहस्पति',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु'
};

const HINDU_WEEKDAYS = [
  'रविवार',
  'सोमवार',
  'मंगलवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार'
];

/**
 * Classical 27 Nakshatra × 4 Pada = 108 Nama Aksharas (Avakahada Chakra)
 */
export const NAKSHATRA_PADA_AKSHARAS: readonly [string, string, string, string][] = [
  ['चू', 'चे', 'चो', 'ला'],       // 0  Ashwini
  ['ली', 'लू', 'ले', 'लो'],       // 1  Bharani
  ['अ', 'ई', 'उ', 'ए'],          // 2  Krittika
  ['ओ', 'वा', 'वी', 'वू'],       // 3  Rohini
  ['वे', 'वो', 'का', 'की'],       // 4  Mrigashira
  ['कु', 'घ', 'ङ', 'छ'],         // 5  Ardra
  ['के', 'को', 'हा', 'ही'],       // 6  Punarvasu
  ['हु', 'हे', 'हो', 'डा'],       // 7  Pushya
  ['डी', 'डू', 'डे', 'डो'],       // 8  Ashlesha
  ['मा', 'मी', 'मू', 'मे'],       // 9  Magha
  ['मो', 'टा', 'टी', 'टू'],       // 10 Purva Phalguni
  ['टे', 'टो', 'पा', 'पी'],       // 11 Uttara Phalguni
  ['पू', 'ष', 'ण', 'ठ'],         // 12 Hasta
  ['पे', 'पो', 'रा', 'री'],       // 13 Chitra
  ['रू', 'रे', 'रो', 'ता'],       // 14 Swati
  ['ती', 'तू', 'ते', 'तो'],       // 15 Vishakha
  ['ना', 'नी', 'नू', 'ने'],       // 16 Anuradha
  ['नो', 'या', 'यी', 'यू'],       // 17 Jyeshtha
  ['ये', 'यो', 'भा', 'भी'],       // 18 Mula
  ['भू', 'धा', 'फा', 'ढा'],       // 19 Purva Ashadha
  ['भे', 'भो', 'जा', 'जी'],       // 20 Uttara Ashadha
  ['खी', 'खू', 'खे', 'खो'],       // 21 Shravana
  ['गा', 'गी', 'गू', 'गे'],       // 22 Dhanishta
  ['गो', 'सा', 'सी', 'सू'],       // 23 Shatabhisha
  ['से', 'सो', 'दा', 'दी'],       // 24 Purva Bhadrapada
  ['दू', 'थ', 'झ', 'ञ'],         // 25 Uttara Bhadrapada
  ['दे', 'दो', 'चा', 'ची']        // 26 Revati
] as const;

/**
 * Classical 8-fold Akshara Varga (अष्ट वर्ग: गरुड़, मार्जार, सिंह, श्वान, सर्प, मूषक, मृग, मेष)
 */
export function getAvakahadaVargaForAkshara(akshara: string): string {
  const ch = (akshara || '').trim();
  if (/^[अआइईउऊएऐओऔ]/.test(ch)) return 'गरुड़ वर्ग (अ-वर्ग)';
  if (/^[कखगघङ]/.test(ch)) return 'मार्जार वर्ग (क-वर्ग)';
  if (/^[चछजझञ]/.test(ch)) return 'सिंह वर्ग (च-वर्ग)';
  if (/^[टठडढण]/.test(ch)) return 'श्वान वर्ग (ट-वर्ग)';
  if (/^[तथदधन]/.test(ch)) return 'सर्प वर्ग (त-वर्ग)';
  if (/^[पफबभम]/.test(ch)) return 'मूषक वर्ग (प-वर्ग)';
  if (/^[यरलव]/.test(ch)) return 'मृग वर्ग (य-वर्ग)';
  if (/^[शषसह]/.test(ch)) return 'मेष / अजा वर्ग (श-वर्ग)';
  return 'मृग वर्ग';
}

/**
 * Classical 12-Rashi Ghatachakra Table (मुहूर्त चिंतामणि / मानसागरी मानक घातचक्र)
 * Indexed by Moon Rashi (0 = मेष .. 11 = मीन)
 */
export interface ClassicalGhataEntry {
  rashiHindi: string;
  masa: string;
  tithi: string;
  vara: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  prahara: string;
  chandraMale: string;
  chandraFemale: string;
}

export const CLASSICAL_GHATACHAKRA_BY_SIGN: readonly ClassicalGhataEntry[] = [
  // 0: मेष (Aries)
  {
    rashiHindi: 'मेष',
    masa: 'कार्तिक',
    tithi: '1, 6, 11 (नन्दा तिथि — प्रतिपदा, षष्ठी, एकादशी)',
    vara: 'रविवार',
    nakshatra: 'मघा',
    yoga: 'विष्कम्भ',
    karana: 'बव',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'मेष राशि का चन्द्र (प्रथम)',
    chandraFemale: 'वृश्चिक राशि का चन्द्र (अष्टम)'
  },
  // 1: वृषभ (Taurus)
  {
    rashiHindi: 'वृषभ',
    masa: 'मार्गशीर्ष (अगहन)',
    tithi: '5, 10, 15 (पूर्णा तिथि — पंचमी, दशमी, पूर्णिमा/अमावस्या)',
    vara: 'शनिवार',
    nakshatra: 'हस्त',
    yoga: 'धृति',
    karana: 'शकुनि',
    prahara: 'चतुर्थ प्रहर (30: 00)',
    chandraMale: 'कन्या राशि का चन्द्र (पंचम)',
    chandraFemale: 'धनु राशि का चन्द्र (अष्टम)'
  },
  // 2: मिथुन (Gemini)
  {
    rashiHindi: 'मिथुन',
    masa: 'आषाढ़',
    tithi: '2, 7, 12 (भद्रा तिथि — द्वितीया, सप्तमी, द्वादशी)',
    vara: 'सोमवार',
    nakshatra: 'स्वाति',
    yoga: 'वैधृति',
    karana: 'कौलव',
    prahara: 'तृतीय प्रहर (22: 30)',
    chandraMale: 'कुंभ राशि का चन्द्र (नवम)',
    chandraFemale: 'मकर राशि का चन्द्र (अष्टम)'
  },
  // 3: कर्क (Cancer)
  {
    rashiHindi: 'कर्क',
    masa: 'पौष',
    tithi: '2, 7, 12 (भद्रा तिथि — द्वितीया, सप्तमी, द्वादशी)',
    vara: 'बुधवार',
    nakshatra: 'अनुराधा',
    yoga: 'शूल',
    karana: 'नाग',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'सिंह राशि का चन्द्र (द्वितीय)',
    chandraFemale: 'कुंभ राशि का चन्द्र (अष्टम)'
  },
  // 4: सिंह (Leo)
  {
    rashiHindi: 'सिंह',
    masa: 'ज्येष्ठ',
    tithi: '3, 8, 13 (जया तिथि — तृतीया, अष्टमी, त्रयोदशी)',
    vara: 'शनिवार',
    nakshatra: 'मूल',
    yoga: 'गण्ड',
    karana: 'चतुष्पाद',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'मकर राशि का चन्द्र (षष्ठ)',
    chandraFemale: 'मीन राशि का चन्द्र (अष्टम)'
  },
  // 5: कन्या (Virgo)
  {
    rashiHindi: 'कन्या',
    masa: 'भाद्रपद',
    tithi: '5, 10, 15 (पूर्णा तिथि — पंचमी, दशमी, पूर्णिमा/अमावस्या)',
    vara: 'शनिवार',
    nakshatra: 'श्रवण',
    yoga: 'व्यतीपात',
    karana: 'किंस्तुघ्न',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'वृषभ राशि का चन्द्र (नवम)',
    chandraFemale: 'मेष राशि का चन्द्र (अष्टम)'
  },
  // 6: तुला (Libra)
  {
    rashiHindi: 'तुला',
    masa: 'माघ',
    tithi: '4, 9, 14 (रिक्ता तिथि — चतुर्थी, नवमी, चतुर्दशी)',
    vara: 'गुरुवार',
    nakshatra: 'शतभिषा',
    yoga: 'वज्र',
    karana: 'तैतिल',
    prahara: 'चतुर्थ प्रहर (30: 00)',
    chandraMale: 'मिथुन राशि का चन्द्र (नवम)',
    chandraFemale: 'वृषभ राशि का चन्द्र (अष्टम)'
  },
  // 7: वृश्चिक (Scorpio)
  {
    rashiHindi: 'वृश्चिक',
    masa: 'आश्विन',
    tithi: '1, 6, 11 (नन्दा तिथि — प्रतिपदा, षष्ठी, एकादशी)',
    vara: 'शुक्रवार',
    nakshatra: 'रेवती',
    yoga: 'व्याघात',
    karana: 'गरज',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'वृषभ राशि का चन्द्र (सप्तम)',
    chandraFemale: 'मिथुन राशि का चन्द्र (अष्टम)'
  },
  // 8: धनु (Sagittarius)
  {
    rashiHindi: 'धनु',
    masa: 'श्रावण',
    tithi: '3, 8, 13 (जया तिथि — तृतीया, अष्टमी, त्रयोदशी)',
    vara: 'शुक्रवार',
    nakshatra: 'भरणी',
    yoga: 'अतिगण्ड',
    karana: 'वणिज',
    prahara: 'प्रथम प्रहर (07: 30)',
    chandraMale: 'मीन राशि का चन्द्र (चतुर्थ)',
    chandraFemale: 'कर्क राशि का चन्द्र (अष्टम)'
  },
  // 9: मकर (Capricorn)
  {
    rashiHindi: 'मकर',
    masa: 'वैशाख',
    tithi: '4, 9, 14 (रिक्ता तिथि — चतुर्थी, नवमी, चतुर्दशी)',
    vara: 'मंगलवार',
    nakshatra: 'रोहिणी',
    yoga: 'हर्षण',
    karana: 'विष्टि (भद्रा)',
    prahara: 'चतुर्थ प्रहर (30: 00)',
    chandraMale: 'सिंह राशि का चन्द्र (अष्टम)',
    chandraFemale: 'सिंह राशि का चन्द्र (अष्टम)'
  },
  // 10: कुंभ (Aquarius)
  {
    rashiHindi: 'कुंभ',
    masa: 'चैत्र',
    tithi: '3, 8, 13 (जया तिथि — तृतीया, अष्टमी, त्रयोदशी)',
    vara: 'गुरुवार',
    nakshatra: 'आर्द्रा',
    yoga: 'परिघ',
    karana: 'बालव',
    prahara: 'तृतीय प्रहर (22: 30)',
    chandraMale: 'धनु राशि का चन्द्र (एकादश)',
    chandraFemale: 'कन्या राशि का चन्द्र (अष्टम)'
  },
  // 11: मीन (Pisces)
  {
    rashiHindi: 'मीन',
    masa: 'फाल्गुन',
    tithi: '5, 10, 15 (पूर्णा तिथि — पंचमी, दशमी, पूर्णिमा/अमावस्या)',
    vara: 'शुक्रवार',
    nakshatra: 'अश्लेषा',
    yoga: 'गण्ड',
    karana: 'कौलव',
    prahara: 'चतुर्थ प्रहर (30: 00)',
    chandraMale: 'कुंभ राशि का चन्द्र (द्वादश)',
    chandraFemale: 'तुला राशि का चन्द्र (अष्टम)'
  }
] as const;

/**
 * Formats Ghati and Pala strictly as "GG: PP" (e.g., "25: 37") without duplicate word suffixes
 */
export function formatGhatiPalaColon(ghati: number, pala: number, vipala?: number): string {
  const gStr = String(Math.max(0, Math.floor(ghati))).padStart(2, '0');
  const pStr = String(Math.max(0, Math.floor(pala))).padStart(2, '0');
  if (vipala !== undefined) {
    const vStr = String(Math.max(0, Math.floor(vipala))).padStart(2, '0');
    return `${gStr}: ${pStr}: ${vStr}`;
  }
  return `${gStr}: ${pStr}`;
}

export function formatYearsToYMDHindi(yearsFloat: number): string {
  const safe = Math.max(0, yearsFloat);
  const roundedY = Math.round(safe * 1e8) / 1e8;
  const y = Math.floor(roundedY + 1e-9);
  const remM = (safe - y) * 12;
  const roundedM = Math.round(remM * 1e8) / 1e8;
  const m = Math.floor(roundedM + 1e-9);
  const d = Math.round(Math.max(0, (remM - m) * 30.4375));
  return `${y} वर्ष ${m} माह ${d} दिन`;
}

export function formatSecondsToHms(totalSecondsInput: number): string {
  const wrapped = ((Math.round(totalSecondsInput) % 86400) + 86400) % 86400;
  const hh = Math.floor(wrapped / 3600);
  const mm = Math.floor((wrapped % 3600) / 60);
  const ss = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatTimezoneOffsetHms(offsetHours: number): string {
  const sign = offsetHours >= 0 ? '+' : '-';
  const absSeconds = Math.round(Math.abs(offsetHours) * 3600);
  const hh = Math.floor(absSeconds / 3600);
  const mm = Math.floor((absSeconds % 3600) / 60);
  const ss = absSeconds % 60;
  return `${sign}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatCoordinateDMS(coord: number, isLatitude: boolean): string {
  const dirHindi = isLatitude
    ? coord >= 0 ? 'उत्तर (N)' : 'दक्षिण (S)'
    : coord >= 0 ? 'पूर्व (E)' : 'पश्चिम (W)';
  const abs = Math.abs(coord);
  const deg = Math.floor(abs + 1e-9);
  const minFloat = Math.max(0, (abs - deg) * 60);
  const min = Math.floor(minFloat + 1e-9);
  const sec = Math.round(Math.max(0, (minFloat - min) * 60));
  return `${deg}° ${String(min).padStart(2, '0')}' ${String(sec).padStart(2, '0')}" ${dirHindi} (${coord.toFixed(4)}°)`;
}

/**
 * Computes the complete 6-section Kundli Panchang Vivaran Report for the active birth profile.
 * (Section 7 "पुनः पंचांग गणना" has been completely removed per revised specification.)
 */
export function calculateKundliPanchangVivaran(
  input: KundliPanchangVivaranInput
): KundliPanchangVivaranReport {
  const { personName, gender, birthDate, birthTime, city, ayanamsha, familyDetails } = input;

  // 1. Parse exact birth UTC Date & local time details
  const parsedDate = input.parsedDate || localTimeToUtc(birthDate, birthTime, city);
  const localDetails = utcToLocalDetails(parsedDate, city.timezoneId, city.timezone);

  // Format DD-MM-YYYY and HH:MM:SS
  const dateParts = birthDate.split('-');
  const birthDateDdMmYyyy =
    dateParts.length === 3
      ? `${dateParts[2].padStart(2, '0')}-${dateParts[1].padStart(2, '0')}-${dateParts[0]}`
      : birthDate;

  const timeSegments = birthTime.trim().split(':');
  const hhNum = Number(timeSegments[0] || localDetails.hour || 0);
  const mmNum = Number(timeSegments[1] || localDetails.minute || 0);
  const ssNum = Number(timeSegments[2] || localDetails.second || 0);
  const birthTimeHhMmSs = `${String(hhNum).padStart(2, '0')}:${String(mmNum).padStart(2, '0')}:${String(ssNum).padStart(2, '0')}`;
  const standardBirthTimeSeconds = hhNum * 3600 + mmNum * 60 + ssNum;

  // 2. Core Natal Planetary Positions at exact birth time (parsedDate)
  const natalChart =
    input.chartData ||
    calculateVedicPlanets(parsedDate, city.latitude, city.longitude, ayanamsha);
  const sun = natalChart.planets.find(p => p.id === 'sun') || natalChart.planets[0];
  const moon = natalChart.planets.find(p => p.id === 'moon') || natalChart.planets[1];

  // 3. Daily Panchang for the birth date & location
  const panchang: PanchangInfo = calculateDailyPanchang(
    parsedDate,
    city.latitude,
    city.longitude,
    localDetails.offsetHours,
    city.timezoneId
  );

  // 4. Sunrise / Sunset timestamps and Ishtakala (सूर्योदय से जन्म समय तक घटी-पल)
  const ts = panchang.astronomicalTimestamps;
  const birthUtcMs = parsedDate.getTime();
  const sunriseUtcMs = ts?.sunriseMs ?? birthUtcMs - 6 * 3600000;
  const sunsetUtcMs = ts?.sunsetMs ?? sunriseUtcMs + 12 * 3600000;
  const nextSunriseUtcMs = ts?.nextSunriseMs ?? sunriseUtcMs + 24 * 3600000;
  const prevSunriseUtcMs = ts?.prevSunriseMs ?? sunriseUtcMs - 24 * 3600000;

  // Hindu Savana day starts at Sunrise: if birth is before today's sunrise, measure Ishtakala from previous sunrise
  // Phase377: civil/visible sunrise stays available for OTHER panchang fields.
  // Hindu Vara and JANMA Ishtakala instead use the classical centre/no-refraction
  // sunrise; never silently fall back to the visible upper-limb sunrise.
  const verifiedIshta = resolveVerifiedIshtakala({
    birthUtcMs,
    sunriseUtcMs: ts?.hinduSunriseMs,
    previousSunriseUtcMs: ts?.previousHinduSunriseMs,
    sunriseObserved: ts?.hinduSunriseObserved,
    previousSunriseObserved: ts?.previousHinduSunriseObserved
  });
  const referenceSunriseUtcMs = verifiedIshta.verified
    ? verifiedIshta.referenceSunriseUtcMs
    : (birthUtcMs >= sunriseUtcMs ? sunriseUtcMs : prevSunriseUtcMs);
  const ishtakalaMs = Math.max(0, birthUtcMs - referenceSunriseUtcMs);
  const ishtakalaGp: GhatiPalaValue = msToGhatiPala(ishtakalaMs);
  // Null-safe display/score inputs. Values are used only when sunrise is verified.
  const safeIshtaGhati = verifiedIshta.ghati ?? 0;
  const safeIshtaPala = verifiedIshta.pala ?? 0;
  const hasVerifiedIshtaNumbers = verifiedIshta.verified &&
    verifiedIshta.ghati !== null && verifiedIshta.pala !== null;
  const ishtakalaDisplay = hasVerifiedIshtaNumbers
    ? formatGhatiPalaColon(safeIshtaGhati, safeIshtaPala)
    : 'वास्तविक सूर्योदय अनुपलब्ध — इष्टकाल अनिर्णीत';

  // Dinamana & Ratrimana strictly in घटी : पल
  const dinamanaGp = panchang.dinamanaDetails || msToGhatiPala(Math.max(3600000, sunsetUtcMs - sunriseUtcMs));
  const ratrimanaGp = panchang.ratrimanaDetails || msToGhatiPala(Math.max(3600000, nextSunriseUtcMs - sunsetUtcMs));

  // 5. Nakshatra Bhoga (सर्वभोग्य, भुक्त, भोग्य) strictly in Ghati : Pala
  const bhoga = panchang.nakshatra.bhoga;
  const totalGhati = bhoga?.totalGhati ?? 60;
  const totalPala = bhoga?.totalPala ?? 0;

  let bhuktaGhati = bhoga?.bhuktaGhati ?? Math.floor((100 - panchang.nakshatra.percentageLeft) * 0.6);
  let bhuktaPala = bhoga?.bhuktaPala ?? 0;
  let bhogyaGhati = bhoga?.bhogyaGhati ?? Math.floor(panchang.nakshatra.percentageLeft * 0.6);
  let bhogyaPala = bhoga?.bhogyaPala ?? 0;

  if (bhoga && bhoga.endUtcMs > bhoga.startUtcMs) {
    const nakTotalDurationMs = bhoga.endUtcMs - bhoga.startUtcMs;
    const totalGp = msToGhatiPala(nakTotalDurationMs);
    const elapsedAtBirthMs = Math.max(0, Math.min(nakTotalDurationMs, birthUtcMs - bhoga.startUtcMs));
    const bhuktaAtBirthGp = msToGhatiPala(elapsedAtBirthMs);
    const remPalas = Math.max(0, totalGp.totalPalas - bhuktaAtBirthGp.totalPalas);
    bhuktaGhati = bhuktaAtBirthGp.ghati;
    bhuktaPala = bhuktaAtBirthGp.pala;
    bhogyaGhati = Math.floor(remPalas / 60);
    bhogyaPala = remPalas % 60;
  }

  // 6. Tatkalika (Exact Birth Moment) Tithi, Yoga & Karana with Ghati : Pala conversion
  const diffLongAtBirth = normalizeDeg(moon.longitude - sun.longitude);
  const birthTithiIdx = Math.floor(diffLongAtBirth / 12); // 0..29
  const birthTithiNumber = birthTithiIdx + 1;
  const birthPakshaHindi = birthTithiNumber <= 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
  const birthTithiHindi = TITHI_HINDI_NAMES[birthTithiIdx] || panchang.tithi.hindiName;

  // Daily relative angular motions (degrees per day)
  const sunSpeedDegPerDay = Math.max(0.9, Math.abs(sun.speed || 0.9856));
  const moonSpeedDegPerDay = Math.max(11.5, Math.abs(moon.speed || 13.1764));
  const yogaSpeedDegPerDay = sunSpeedDegPerDay + moonSpeedDegPerDay; // ~14.16 deg/day
  const tithiKaranaSpeedDegPerDay = Math.max(10.0, moonSpeedDegPerDay - sunSpeedDegPerDay); // ~12.19 deg/day

  // Yoga at birth & remaining Ghati : Pala (NEVER HH:MM)
  const nakSpan = 360 / 27; // 13.333333333333334 deg
  const birthYogaLong = normalizeDeg(sun.longitude + moon.longitude);
  const birthYogaIdx = Math.floor(birthYogaLong / nakSpan) % 27;
  const birthYogaInfo = YOGA_NAMES[birthYogaIdx] || YOGA_NAMES[0];
  const degRemainingInYoga = Math.max(0, nakSpan - (birthYogaLong % nakSpan));
  const yogaRemainingMs = (degRemainingInYoga / yogaSpeedDegPerDay) * 86400000;
  const yogaGp = msToGhatiPala(yogaRemainingMs);

  // Karana at birth & remaining Ghati : Pala (NEVER HH:MM)
  const karanaSpan = 6; // 6 degrees per Karana
  const birthKaranaIdx = Math.floor(diffLongAtBirth / karanaSpan);
  let birthKaranaInfo = KARANA_NAMES[0];
  if (birthKaranaIdx === 0) birthKaranaInfo = KARANA_NAMES[10];
  else if (birthKaranaIdx === 57) birthKaranaInfo = KARANA_NAMES[7];
  else if (birthKaranaIdx === 58) birthKaranaInfo = KARANA_NAMES[8];
  else if (birthKaranaIdx >= 59) birthKaranaInfo = KARANA_NAMES[9];
  else birthKaranaInfo = KARANA_NAMES[(birthKaranaIdx - 1) % 7];
  const degRemainingInKarana = Math.max(0, karanaSpan - (diffLongAtBirth % karanaSpan));
  const karanaRemainingMs = (degRemainingInKarana / tithiKaranaSpeedDegPerDay) * 86400000;
  const karanaGp = msToGhatiPala(karanaRemainingMs);

  // Tithi Ghati : Pala & end time
  const tithiEndMs = ts?.tithiEndMs ?? (birthUtcMs + ((12 - (diffLongAtBirth % 12)) / tithiKaranaSpeedDegPerDay) * 86400000);
  const tithiFromSunriseGp = msToGhatiPala(Math.max(0, tithiEndMs - referenceSunriseUtcMs));

  // Civil weekday changes at local midnight; Hindu Vara changes at local sunrise.
  // Both names are shown in Hindi, and Hindu Vara retains the elapsed sunrise Ghati-Pala.
  const civilWeekdayIdx = new Date(
    Date.UTC(localDetails.year, localDetails.month - 1, localDetails.day)
  ).getUTCDay();
  const civilWeekdayHindi = HINDU_WEEKDAYS[civilWeekdayIdx] || panchang.vara.hindiName;
  const hinduVaraHindi = verifiedIshta.verified ? panchang.vara.hindiName : 'अनिर्णीत';

  // Place clean display
  const cleanPlaceName = city.stateHindi
    ? `${city.hindiName || city.name}, ${city.stateHindi}`
    : (city.hindiName && city.hindiName !== city.name ? `${city.hindiName} (${city.name})` : (city.name || city.hindiName || 'स्थानीय'));

  // Samvat, Ayana, Surya Gola, Masa
  const vikramSamvatDisplay = `${panchang.samvat.vikramSamvat} (${panchang.samvat.samvatsaraHindiName} संवत्सर)`;
  const shakaSamvatDisplay = `${panchang.samvat.shakaSamvat} (${panchang.samvat.shalivahanaSamvatsara?.hindiName || panchang.samvat.samvatsaraHindiName})`;
  const ayanaDisplay = `${panchang.sunSign.ayanaHindi || panchang.samvat.ayanaHindi} (${panchang.sunSign.sayanaAyanaHindi || 'निरयण'})`;
  const suryaGolaDisplay = panchang.sunSign.golaHindi || panchang.samvat.golaHindi || 'उत्तर गोल';
  const masaDisplay =
    panchang.samvat.masaPurnimanta === panchang.samvat.masaAmavasyanta
      ? panchang.samvat.masaPurnimanta
      : `${panchang.samvat.masaPurnimanta} (पूर्णिमान्त) / ${panchang.samvat.masaAmavasyanta} (अमान्त)`;

  // Section 1 Fields: जन्म एवं पंचांग विवरण (All 23 required fields, strict Ghati : Pala rules)
  const section1Fields: KeyValueField[] = [
    {
      key: 'name',
      labelHindi: 'नाम',
      displayValue: personName.trim() || 'अनाम जातक'
    },
    {
      key: 'gender',
      labelHindi: 'लिंग',
      displayValue: gender
    },
    {
      key: 'birthDate',
      labelHindi: 'जन्म दिनांक',
      displayValue: birthDateDdMmYyyy,
      rawValue: birthDate
    },
    {
      key: 'birthTime',
      labelHindi: 'जन्म समय',
      displayValue: birthTimeHhMmSs,
      rawValue: standardBirthTimeSeconds
    },
    {
      key: 'birthDay',
      labelHindi: 'वार (अंग्रेजी)',
      displayValue: civilWeekdayHindi,
      subValue: 'रात 12 बजे बदलता है'
    },
    {
      key: 'birthPlace',
      labelHindi: 'जन्म स्थान',
      displayValue: cleanPlaceName
    },
    {
      key: 'vikramSamvat',
      labelHindi: 'विक्रम संवत',
      displayValue: vikramSamvatDisplay,
      rawValue: panchang.samvat.vikramSamvat
    },
    {
      key: 'shakaSamvat',
      labelHindi: 'शक संवत',
      displayValue: shakaSamvatDisplay,
      rawValue: panchang.samvat.shakaSamvat
    },
    {
      key: 'ayana',
      labelHindi: 'अयन',
      displayValue: ayanaDisplay
    },
    {
      key: 'suryaGola',
      labelHindi: 'सूर्य गोला',
      displayValue: suryaGolaDisplay
    },
    {
      key: 'masaHindi',
      labelHindi: 'मास (हिंदी)',
      displayValue: masaDisplay
    },
    {
      key: 'paksha',
      labelHindi: 'पक्ष',
      displayValue: birthPakshaHindi
    },
    {
      key: 'tithi',
      labelHindi: 'तिथि',
      displayValue: `${birthTithiHindi} — समाप्ति: ${panchang.tithi.endTime} (${verifiedIshta.verified ? formatGhatiPalaColon(tithiFromSunriseGp.ghati, tithiFromSunriseGp.pala) : 'सूर्योदय-सापेक्ष समय अनुपलब्ध'})`
    },
    {
      key: 'vara',
      labelHindi: 'वार (हिंदू)',
      displayValue: verifiedIshta.verified
        ? `${hinduVaraHindi} — ${ishtakalaDisplay} घटी-पल`
        : 'अनिर्णीत — स्थानीय सूर्योदय उपलब्ध नहीं',
      subValue: 'सूर्योदय पर बदलता है; घटी-पल सूर्योदय से जन्म तक का समय है'
    },
    {
      key: 'janmaNakshatra',
      labelHindi: 'जन्म नक्षत्र',
      displayValue: `${moon.nakshatraHindiName} (चरण ${moon.pada}) — ${formatGhatiPalaColon(bhogyaGhati, bhogyaPala)}`
    },
    {
      key: 'sarvabhogya',
      labelHindi: 'सर्वभोग्य',
      displayValue: formatGhatiPalaColon(totalGhati, totalPala),
      rawValue: totalGhati * 60 + totalPala
    },
    {
      key: 'bhukta',
      labelHindi: 'भुक्त',
      displayValue: formatGhatiPalaColon(bhuktaGhati, bhuktaPala),
      rawValue: bhuktaGhati * 60 + bhuktaPala
    },
    {
      key: 'bhogya',
      labelHindi: 'भोग्य',
      displayValue: formatGhatiPalaColon(bhogyaGhati, bhogyaPala),
      rawValue: bhogyaGhati * 60 + bhogyaPala
    },
    {
      key: 'yoga',
      labelHindi: 'योग',
      displayValue: `${birthYogaInfo.hindi} — ${formatGhatiPalaColon(yogaGp.ghati, yogaGp.pala)}`,
      rawValue: yogaGp.totalPalas
    },
    {
      key: 'karana',
      labelHindi: 'करण',
      displayValue: `${birthKaranaInfo.hindi} — ${formatGhatiPalaColon(karanaGp.ghati, karanaGp.pala)}`,
      rawValue: karanaGp.totalPalas
    },
    {
      key: 'dinamana',
      labelHindi: 'दिनमान',
      displayValue: ts?.sunriseObserved && ts?.sunsetObserved ? formatGhatiPalaColon(dinamanaGp.ghati, dinamanaGp.pala) : 'वास्तविक सूर्योदय/सूर्यास्त अनुपलब्ध',
      rawValue: dinamanaGp.totalPalas
    },
    {
      key: 'ratrimana',
      labelHindi: 'रात्रिमान',
      displayValue: ts?.sunsetObserved && ts?.nextSunriseObserved ? formatGhatiPalaColon(ratrimanaGp.ghati, ratrimanaGp.pala) : 'वास्तविक सूर्यास्त/अगला सूर्योदय अनुपलब्ध',
      rawValue: ratrimanaGp.totalPalas
    },
    {
      key: 'ishtakala',
      labelHindi: 'इष्टकाल',
      displayValue: ishtakalaDisplay,
      rawValue: hasVerifiedIshtaNumbers ? safeIshtaGhati * 60 + safeIshtaPala : undefined
    }
  ];

  // Section 2: 📍 जन्म स्थान एवं पारिवारिक विवरण
  const NOT_PROVIDED_LABEL = 'अंकित नहीं (ऐच्छिक)';
  const section2Fields: KeyValueField[] = [
    {
      key: 'place',
      labelHindi: 'जन्म स्थान',
      displayValue: cleanPlaceName
    },
    {
      key: 'latitude',
      labelHindi: 'अक्षांश',
      displayValue: formatCoordinateDMS(city.latitude, true),
      rawValue: city.latitude
    },
    {
      key: 'longitude',
      labelHindi: 'देशान्तर',
      displayValue: formatCoordinateDMS(city.longitude, false),
      rawValue: city.longitude
    },
    {
      key: 'gotra',
      labelHindi: 'गोत्र',
      displayValue: familyDetails?.gotra?.trim() || NOT_PROVIDED_LABEL
    },
    {
      key: 'grandfather',
      labelHindi: 'दादा जी',
      displayValue: familyDetails?.grandfatherName?.trim() || NOT_PROVIDED_LABEL
    },
    {
      key: 'father',
      labelHindi: 'पिता जी',
      displayValue: familyDetails?.fatherName?.trim() || NOT_PROVIDED_LABEL
    },
    {
      key: 'mother',
      labelHindi: 'माता जी',
      displayValue: familyDetails?.motherName?.trim() || NOT_PROVIDED_LABEL
    }
  ];

  // Section 3: ✨ जन्म नक्षत्र एवं ज्योतिषीय विवरण (Avakahada Chakra)
  const nakIdx = Math.max(0, Math.min(26, moon.nakshatraIndex));
  const padaIdx = Math.max(1, Math.min(4, moon.pada)) - 1;
  const nakAksharaTuple = NAKSHATRA_PADA_AKSHARAS[nakIdx] || NAKSHATRA_PADA_AKSHARAS[0];
  const birthPadaAkshara = nakAksharaTuple[padaIdx] || nakAksharaTuple[0];
  const allPadaAksharas = nakAksharaTuple.map((s, idx) => `चरण ${idx + 1}: ${s}`).join(' | ');

  const moonSignMeta = ZODIAC_SIGNS[moon.signIndex] || ZODIAC_SIGNS[0];
  const rashiSwamiHindi = PLANET_HINDI_MAP[moonSignMeta.lord] || moonSignMeta.lord;
  const varnaNum = SIGN_VARNA[moon.signIndex] || 3;
  const varnaHindi = VARNA_NAMES[varnaNum] || 'क्षत्रिय';
  const vashyaInfo = getVashyaCategoryFromLongitude(moon.longitude);
  const vargaHindi = getAvakahadaVargaForAkshara(birthPadaAkshara);
  const yoniInfo = NAKSHATRA_YONI[nakIdx] || NAKSHATRA_YONI[0];
  const ganaCode = NAKSHATRA_GANA[nakIdx] || 'Deva';
  const ganaHindi = GANA_HINDI[ganaCode];
  const nadiCode = NAKSHATRA_NADI[nakIdx] || 'Adi';
  const nadiHindi = NADI_HINDI[nadiCode];

  const section3Fields: KeyValueField[] = [
    {
      key: 'nakshatra',
      labelHindi: 'नक्षत्र',
      displayValue: `${moon.nakshatraHindiName} (${moon.nakshatraName}) — स्वामी: ${PLANET_HINDI_MAP[moon.nakshatraLord] || moon.nakshatraLord}`
    },
    {
      key: 'charana',
      labelHindi: 'चरण',
      displayValue: `${moon.pada} (चतुर्थांश ${moon.pada})`
    },
    {
      key: 'namaAkshara',
      labelHindi: 'नक्षत्रानुसार नाम अक्षर',
      displayValue: `“${birthPadaAkshara}” (${allPadaAksharas})`
    },
    {
      key: 'janmaRashi',
      labelHindi: 'जन्म राशि',
      displayValue: `${moon.signHindiName} (${moon.signName}) — ${moon.degFormatted}`
    },
    {
      key: 'rashiSwami',
      labelHindi: 'राशि स्वामी',
      displayValue: `${rashiSwamiHindi} (${moonSignMeta.lord})`
    },
    {
      key: 'varna',
      labelHindi: 'वर्ण',
      displayValue: varnaHindi
    },
    {
      key: 'vashya',
      labelHindi: 'वश्य',
      displayValue: vashyaInfo.hindi
    },
    {
      key: 'varga',
      labelHindi: 'वर्ग',
      displayValue: vargaHindi
    },
    {
      key: 'yoni',
      labelHindi: 'योनि',
      displayValue: `${yoniInfo.hindi} (${yoniInfo.animal})`
    },
    {
      key: 'gana',
      labelHindi: 'गण',
      displayValue: `${ganaHindi} (${ganaCode})`
    },
    {
      key: 'nadi',
      labelHindi: 'नाड़ी',
      displayValue: `${nadiHindi} (${nadiCode})`
    }
  ];

  // Section 4: ⚠️ घातचक्र (Ghatachakra based on Janma Rashi, Gender & Surya Pravishta)
  const ghataEntry = CLASSICAL_GHATACHAKRA_BY_SIGN[moon.signIndex] || CLASSICAL_GHATACHAKRA_BY_SIGN[0];
  const ghataChandraByGender =
    gender === 'स्त्री'
      ? `${ghataEntry.chandraFemale} (स्त्री जातक हेतु) | पुरुष जातक हेतु: ${ghataEntry.chandraMale}`
      : `${ghataEntry.chandraMale} (पुरुष जातक हेतु) | स्त्री जातक हेतु: ${ghataEntry.chandraFemale}`;

  const northIndiaSaura = getSauraMonthDayForConvention(panchang, 'NorthIndiaPravishte');
  const suryaPravishtaGhataDisplay = `${northIndiaSaura.sauraMasaHindi} मास — ${northIndiaSaura.pravishtaFormatted} (इष्टकाल: ${ishtakalaDisplay})`;

  const section4Rows: GhatachakraRow[] = [
    {
      key: 'rashiGender',
      basisHindi: 'जन्म राशि एवं लिंग',
      ghataValueHindi: `${moon.signHindiName} राशि (${gender})`
    },
    {
      key: 'masa',
      basisHindi: 'मास',
      ghataValueHindi: ghataEntry.masa
    },
    {
      key: 'tithi',
      basisHindi: 'तिथि',
      ghataValueHindi: ghataEntry.tithi
    },
    {
      key: 'vara',
      basisHindi: 'वार',
      ghataValueHindi: ghataEntry.vara
    },
    {
      key: 'nakshatra',
      basisHindi: 'नक्षत्र',
      ghataValueHindi: ghataEntry.nakshatra
    },
    {
      key: 'yoga',
      basisHindi: 'योग',
      ghataValueHindi: ghataEntry.yoga
    },
    {
      key: 'karana',
      basisHindi: 'करण',
      ghataValueHindi: ghataEntry.karana
    },
    {
      key: 'prahara',
      basisHindi: 'प्रहर',
      ghataValueHindi: ghataEntry.prahara
    },
    {
      key: 'chandra',
      basisHindi: 'चंद्रमा',
      ghataValueHindi: ghataChandraByGender
    },
    {
      key: 'suryaPravishta',
      basisHindi: 'सूर्य प्रविष्टा',
      ghataValueHindi: suryaPravishtaGhataDisplay
    }
  ];

  // Section 5: 🪐 विंशोत्तरी दशा — जन्मकालीन
  const birthBalance = getVimshottariBalance(moon.longitude);
  const dashaSequence: DashaPeriod[] = calculateVimshottariDasha(moon.longitude, parsedDate, 1, {
    timezoneId: city.timezoneId, utcOffset: city.timezone
  });
  let cumulativeAge = 0;

  const section5Rows: JanmakalinaDashaRow[] = dashaSequence.map((period, idx) => {
    const isFirst = idx === 0;
    const totalYears = isFirst ? birthBalance.totalYears : period.years;
    const bhuktaYearsRaw = isFirst ? birthBalance.elapsedYears : 0;
    const bhogyaYearsRaw = isFirst ? birthBalance.remainingYears : period.years;
    cumulativeAge += bhogyaYearsRaw;

    return {
      lord: period.lord,
      hindiLord: period.hindiLord,
      totalYears,
      bhuktaYearsRaw: Number(bhuktaYearsRaw.toFixed(4)),
      bhogyaYearsRaw: Number(bhogyaYearsRaw.toFixed(4)),
      cumulativeAgeYearsRaw: Number(cumulativeAge.toFixed(4)),
      bhuktaFormattedHindi: isFirst
        ? `${formatYearsToYMDHindi(bhuktaYearsRaw)} (${bhuktaYearsRaw.toFixed(2)} वर्ष)`
        : '0 वर्ष 0 माह 0 दिन (पूर्ण महादशा)',
      bhogyaFormattedHindi: isFirst
        ? `लगभग ${birthBalance.yearsPart} वर्ष ${birthBalance.monthsPart} माह ${birthBalance.daysPart} दिन (गणितीय शेष ${birthBalance.remainingDaysExact.toFixed(6)} दिन; 365.2425 दिन/वर्ष)`
        : `${period.years} वर्ष 0 माह 0 दिन`,
      ageAtEndFormattedHindi: `${formatYearsToYMDHindi(cumulativeAge)} (समाप्ति: ${period.endFormatted})`,
      startDateFormatted: period.startFormatted,
      endDateFormatted: period.endFormatted,
      isBirthMahadasha: isFirst,
      isCurrentMahadasha: period.isCurrent
    };
  });

  // Section 6: 🌌 खगोलीय गणना एवं समय सुधार
  const astroTime = new Astronomy.AstroTime(parsedDate);
  const julianDay = Number((astroTime.ut + 2451545.0).toFixed(6));
  const tCenturies = (julianDay - 2451545.0) / 36525.0;

  // Mean Obliquity of the Ecliptic (IAU Laskar / Meeus formula)
  const obliquityArcSec =
    23 * 3600 +
    26 * 60 +
    21.448 -
    46.8150 * tCenturies -
    0.00059 * tCenturies * tCenturies +
    0.001813 * tCenturies * tCenturies * tCenturies;
  const obliquityDeg = obliquityArcSec / 3600;

  // Local Sidereal Time (साम्पातिक काल)
  const gmstHours = Astronomy.SiderealTime(astroTime);
  const lstHours = (((gmstHours + city.longitude / 15) % 24) + 24) % 24;
  const lstSeconds = Math.round(lstHours * 3600);
  const lstFormatted = formatSecondsToHms(lstSeconds);

  // Local Mean Time (स्थानीय औसत समय — LMT)
  const tzOffsetHours = localDetails.offsetHours;
  const standardMeridianLon = tzOffsetHours * 15;
  const lmtCorrectionSeconds = Math.round((city.longitude - standardMeridianLon) * 240);
  const localMeanTimeSeconds = standardBirthTimeSeconds + lmtCorrectionSeconds;
  const lmtFormatted = formatSecondsToHms(localMeanTimeSeconds);
  const lmtDiffMinutes = (lmtCorrectionSeconds / 60).toFixed(2);

  const ayanamshaNameMap: Record<'Lahiri' | 'Raman' | 'KP', string> = {
    Lahiri: 'लहिरी (चित्रापक्ष / Chitra Paksha Lahiri)',
    Raman: 'बी. वी. रमन (B.V. Raman)',
    KP: 'कृष्णमूर्ति (KP compatibility; KP New से अलग)'
  };

  const section6Fields: KeyValueField[] = [
    {
      key: 'lmt',
      labelHindi: 'स्थानीय औसत समय',
      displayValue: `${lmtFormatted} (देशान्तर अन्तर: ${lmtCorrectionSeconds >= 0 ? '+' : ''}${lmtDiffMinutes} मिनट)`,
      rawValue: localMeanTimeSeconds
    },
    {
      key: 'standardBirthTime',
      labelHindi: 'जन्म समय',
      displayValue: birthTimeHhMmSs,
      rawValue: standardBirthTimeSeconds
    },
    {
      key: 'birthTimeMinusGmt',
      labelHindi: 'जन्म समय − GMT',
      displayValue: `${formatTimezoneOffsetHms(tzOffsetHours)} (${formatTimezoneOffset(tzOffsetHours)} • ${city.timezoneId})`,
      rawValue: tzOffsetHours
    },
    {
      key: 'ishtakala',
      labelHindi: 'इष्टकाल',
      displayValue: ishtakalaDisplay,
      rawValue: hasVerifiedIshtaNumbers ? safeIshtaGhati * 60 + safeIshtaPala : undefined
    },
    {
      key: 'julianDay',
      labelHindi: 'जूलियन दिवस',
      displayValue: `${julianDay.toFixed(5)} JD`,
      rawValue: julianDay
    },
    {
      key: 'localSiderealTime',
      labelHindi: 'साम्पातिक काल',
      displayValue: `${lstFormatted} (${(lstHours * 15).toFixed(4)}° RAMC)`,
      rawValue: lstHours
    },
    {
      key: 'obliquity',
      labelHindi: 'अक्ष से झुकाव',
      displayValue: `${formatDMS(obliquityDeg)} (${obliquityDeg.toFixed(5)}°)`,
      rawValue: obliquityDeg
    },
    {
      key: 'ayanamshaName',
      labelHindi: 'अयनांश नाम',
      displayValue: ayanamshaNameMap[ayanamsha] || ayanamsha
    },
    {
      key: 'ayanamshaValue',
      labelHindi: 'अयनांश',
      displayValue: `${formatDMS(natalChart.ayanamsha)} (${natalChart.ayanamsha.toFixed(5)}°)`,
      rawValue: natalChart.ayanamsha
    }
  ];

  return {
    raw: {
      birthUtcMs,
      sunriseUtcMs,
      hinduSunriseUtcMs: ts?.hinduSunriseMs ?? null,
      sunsetUtcMs,
      nextSunriseUtcMs,
      julianDay,
      ayanamshaDeg: natalChart.ayanamsha,
      obliquityDeg,
      localMeanTimeSeconds,
      standardBirthTimeSeconds,
      timezoneOffsetHours: tzOffsetHours,
      localSiderealTimeHours: lstHours,
      ishtakalaMs: verifiedIshta.elapsedMs,
      ishtakalaVerified: verifiedIshta.verified,
      ishtakalaReferenceSunriseUtcMs: verifiedIshta.referenceSunriseUtcMs,
      ishtakalaGhati: verifiedIshta.ghati,
      ishtakalaPala: verifiedIshta.pala,
      ishtakalaVipala: verifiedIshta.vipala,
      dinamanaGhati: dinamanaGp.ghati,
      dinamanaPala: dinamanaGp.pala,
      ratrimanaGhati: ratrimanaGp.ghati,
      ratrimanaPala: ratrimanaGp.pala,
      nakshatraSarvabhogyaGhati: totalGhati,
      nakshatraSarvabhogyaPala: totalPala,
      nakshatraBhuktaGhati: bhuktaGhati,
      nakshatraBhuktaPala: bhuktaPala,
      nakshatraBhogyaGhati: bhogyaGhati,
      nakshatraBhogyaPala: bhogyaPala,
      yogaGhati: yogaGp.ghati,
      yogaPala: yogaGp.pala,
      karanaGhati: karanaGp.ghati,
      karanaPala: karanaGp.pala,
      latitude: city.latitude,
      longitude: city.longitude,
      moonLongitude: moon.longitude,
      sunLongitude: sun.longitude,
      moonSignIndex: moon.signIndex,
      nakshatraIndex: nakIdx,
      nakshatraPada: moon.pada
    },
    section1JanmaPanchang: {
      titleHindi: '1. जन्म एवं पंचांग विवरण',
      fields: section1Fields
    },
    section2PlaceAndFamily: {
      titleHindi: '2. 📍 जन्म स्थान एवं पारिवारिक विवरण',
      fields: section2Fields
    },
    section3NakshatraAstrology: {
      titleHindi: '3. ✨ जन्म नक्षत्र एवं ज्योतिषीय विवरण',
      fields: section3Fields
    },
    section4Ghatachakra: {
      titleHindi: '4. ⚠️ घातचक्र',
      rashiHindi: moon.signHindiName,
      genderHindi: gender,
      rows: section4Rows
    },
    section5JanmakalinaDasha: {
      titleHindi: '5. 🪐 विंशोत्तरी दशा — जन्मकालीन',
      birthBalance,
      birthSummaryHindi: `${birthBalance.hindiLord} महादशा (कुल ${birthBalance.totalYears} वर्ष) — जन्म तक भुक्त: ${formatYearsToYMDHindi(birthBalance.elapsedYears)} | जन्म के बाद शेष भोग्य (लगभग): ${birthBalance.yearsPart} वर्ष ${birthBalance.monthsPart} माह ${birthBalance.daysPart} दिन`,
      rows: section5Rows
    },
    section6AstronomicalCorrections: {
      titleHindi: '6. 🌌 खगोलीय गणना एवं समय सुधार',
      fields: section6Fields
    }
  };
}
