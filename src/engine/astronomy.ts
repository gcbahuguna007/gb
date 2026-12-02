/**
 * Professional Vedic Astronomy Calculation Engine
 * Ephemeris calculations using Astronomy Engine (upstream target: approximately ±1 arcminute).
 * Features:
 * - Dynamic geocentric apparent planetary longitudes, latitudes, and speeds
 * - Rigorous central-difference speed derivatives & accurate retrograde detection
 * - Selectable Mean Node and True Node models for Rahu and Ketu
 * - Continuous, date-dependent Ayanamsa models (Lahiri / Chitra Paksha, KP, Raman)
 * - Classical per-planet combustion rules with direct/retrograde thresholds
 * - Complete Parashari planetary dignities (Exalted, Debilitated, Moolatrikona, Own, Friend, Neutral, Enemy)
 * - Authentic house systems: Equal / Whole-Sign, Sripati, and Placidus (KP)
 * - Astronomical Sunrise and Sunset calculation with atmospheric refraction
 * - 100% offline, zero-network-dependency architecture for Android & Web
 */

import * as Astronomy from 'astronomy-engine';
import { calculateTropicalAscendantGeometry } from './btrAscendantGeometry.mjs';
import { isEventOnLocalCivilDate, adjacentCivilDate } from './phase375SunriseIshtakala.mjs';
import { resolveLocalCivilDayStartUtc, resolveObserverElevationMeters } from './phase376LocalDayAndElevation.mjs';
import { getExactLongitudeSector } from './matchmakingScoringAudit.mjs';
import { assessMoonNakshatraBoundary, assessMoonPadaBoundary, siderealMoonFromApparentTropical } from './moonNakshatraPrecision.mjs';
import { calculatePlacidus3DHousePosition } from './placidus3D.ts';
import {
  createVedicPlanetsCacheKey,
  createDailyPanchangCacheKey,
  getOrComputeVedicPlanets,
  getOrComputeDailyPanchang
} from './calculationCache.ts';

export interface PlanetPosition {
  id: string;
  name: string;
  hindiName: string;
  symbol: string;
  longitude: number; // 0 - 360 degrees (Sidereal)
  latitude?: number;  // Ecliptic latitude in degrees
  /** Optional independently computed *classical* mean longitude for BPHS 27 Cheshta. */
  meanLongitude?: number;
  /** Optional independently computed seeghrocha; never substitute geocentric Sun angle. */
  seeghrochaLongitude?: number;
  speed: number;     // degrees per day (negative = retrograde)
  speedKalaVikala?: string; // Daily speed formatted strictly in Parashari Kala/Vikala (कला/विकला), e.g. "876/00", "−3/11"
  isRetrograde: boolean;
  isCombust: boolean;
  combustionLimit?: number; // Threshold in degrees used
  angularDistanceToSun?: number; // Shortest distance to Sun in degrees
  signIndex: number; // 0 = Mesha (Aries), 11 = Meena (Pisces)
  signName: string;
  signHindiName: string;
  degreeInSign: number; // 0 - 30 degrees
  degFormatted: string; // e.g. 14° 23' 12"
  nakshatraIndex: number; // 0 - 26 (Ashwini to Revati)
  nakshatraName: string;
  nakshatraHindiName: string;
  nakshatraLord: string;
  pada: number; // 1 - 4
  house: number; // 1 - 12 (relative to Lagna / House system)
  /** Swiss-style 1–13 fractional Placidus house, including true ecliptic latitude. */
  house3DPosition?: number;
  /** Distinguishes verified 3-D assignment from legacy longitude-only fallback. */
  housePositionMethod?: 'Placidus3D' | 'Placidus3DPolar' | 'LongitudeCusps' | 'CircumpolarFallback';
  dignity: 'Exalted' | 'Moolatrikona' | 'Own' | 'Friend' | 'Neutral' | 'Enemy' | 'Debilitated';
  dignityHindi: string;
  /** Optional custom chart label (e.g., 'गुरु(गो)', 'शनि(गो)' for Nirayana Gochar overlays in Indu Lagna) */
  customChartLabel?: string;
  /** Optional custom hex color for chart & PDF rendering (e.g., '#1D4ED8' blue for Gochar Jupiter, '#7E22CE' purple for Gochar Saturn) */
  customColorHex?: string;
  /** Whether this entry represents a real-time Nirayana transit (Gochar) overlay inside a chart */
  isTransitOverlay?: boolean;
}

export interface HouseCusp {
  houseNumber: number;
  longitude: number;
  signIndex: number;
  signName: string;
  signHindiName: string;
  degreeInSign: number;
  degFormatted: string;
  nakshatraName: string;
  signLord: string;
  sandhiLongitude?: number; // Bhava Sandhi (Sripati)
  lagnaSignIndex?: number;
  lagnaDegreeInSign?: number;
}

export const PlanetPosition = {};
export const HouseCusp = {};

export interface CalculationOptions {
  nodeMode?: 'Mean' | 'True';           // Lunar node calculation: 'Mean' (default) or 'True'
  houseSystem?: 'Equal' | 'WholeSign' | 'Sripati' | 'Porphyry' | 'Placidus';
  highPrecision?: boolean;
}

export type CalculationPrecisionStatus =
  | 'VERIFIED'
  | 'CONVENTION-DEPENDENT'
  | 'APPROXIMATE'
  | 'INCOMPLETE';

export interface CalculationPrecisionEntry {
  key: string;
  labelHindi: string;
  status: CalculationPrecisionStatus;
  statusHindi: string;
  basisHindi: string;
}

export function getPrecisionStatusHindiLabel(status: CalculationPrecisionStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'सत्यापित खगोलीय गणना (VERIFIED)';
    case 'CONVENTION-DEPENDENT':
      return 'शास्त्रीय परम्परा-आधारित (CONVENTION-DEPENDENT)';
    case 'APPROXIMATE':
      return 'अनुमानित / सन्निकट मान (APPROXIMATE)';
    case 'INCOMPLETE':
      return 'अपूर्ण इनपुट / साक्ष्य (INCOMPLETE)';
  }
}

export interface GhatiPalaValue {
  ghati: number;
  pala: number;
  vipala: number;
  totalPalas: number;
  formattedHindi: string;     // e.g. "31 घटी 14 पल"
  formattedFullHindi: string; // e.g. "31 घटी 14 पल 20 विपल"
}

export type SauraDayConvention =
  | 'NorthIndiaPravishte'
  | 'OdiaSunrise'
  | 'TamilAparahna'
  | 'BengalMidnight';

export interface SauraConventionDayInfo {
  convention: SauraDayConvention;
  conventionHindi: string;
  ruleDescHindi: string;
  sauraMasaIndex: number;
  sauraMasaHindi: string;
  sauraRashiHindi: string;
  dayOfMonth: number;
  pravishtaFormatted: string;
  monthDayFormatted: string;
}

export function getSauraMonthDayForConvention(
  panchang: PanchangInfo,
  convention: SauraDayConvention = 'NorthIndiaPravishte'
): SauraConventionDayInfo {
  const convMap = panchang.sauraVivaran?.conventions;
  if (convMap && convMap[convention]) {
    return convMap[convention];
  }
  const dayNum = panchang.sauraVivaran?.sauraPravishta ?? 1;
  const masaHi = panchang.sauraVivaran?.sauraMasaHindi ?? panchang.sunSign.hindiName;
  return {
    convention,
    conventionHindi: 'उत्तर भारतीय प्रविष्टे / गते (सूर्यास्त नियम)',
    ruleDescHindi: 'संक्रान्ति वास्तविक सूर्यास्त से पूर्व होने पर उसी दिन 1 प्रविष्टे (गते), सूर्यास्त पश्चात् होने पर अगले दिन 1 प्रविष्टे।',
    sauraMasaIndex: panchang.sunSign.index,
    sauraMasaHindi: masaHi,
    sauraRashiHindi: panchang.sunSign.hindiName,
    dayOfMonth: dayNum,
    pravishtaFormatted: `${dayNum} प्रविष्टे (गते)`,
    monthDayFormatted: `${masaHi} का ${dayNum}वां दिन (${dayNum} प्रविष्टे / गते)`
  };
}

export interface PanchangInfo {
  tithi: {
    number: number; // 1 - 30 (1-15 Shukla, 16-30 Krishna)
    index: number;
    name: string;
    hindiName: string;
    paksha: 'Shukla' | 'Krishna';
    pakshaHindi: string;
    percentageLeft: number;
    endTime: string;
    startTime?: string;
    durationFormatted?: string;
    durationHours?: number;
    durationMinutes?: number;
    isKshaya?: boolean;
    isVriddhi?: boolean;
    isSecondDayOfVriddhi?: boolean;
    kshayaTithiNumber?: number;
    kshayaTithiName?: string;
    kshayaTithiHindi?: string;
    kshayaTithiStartTime?: string;
    kshayaTithiEndTime?: string;
    nextTithiName?: string;
    nextTithiHindi?: string;
    nextTithiEndTime?: string;
  };
  vara: {
    dayNumber: number; // 0 = Sunday, 6 = Saturday
    name: string;
    hindiName: string;
    ruler: string;
    panchangVaraHindi?: string;
    panchangDayBoundary?: string;
    isBeforeSunrise?: boolean;
  };
  nakshatra: {
    index: number;
    name: string;
    hindiName: string;
    lord: string;
    pada: number;
    percentageLeft: number;
    endTime: string;
    startTime?: string;
    durationFormatted?: string;
    durationHours?: number;
    isKshaya?: boolean;
    isVriddhi?: boolean;
    kshayaNakshatraHindi?: string;
    nextNakshatraName?: string;
    nextNakshatraHindi?: string;
    nextNakshatraEndTime?: string;
    nextNakshatraDurationHours?: number;
    bhoga?: {
      nakshatraName: string;
      nakshatraNameHindi: string;
      pada: number;
      startTime: string;
      endTime: string;
      startDateTimeFormatted: string;
      endDateTimeFormatted: string;
      startUtcMs: number;
      endUtcMs: number;
      sunriseReferenceUtcMs: number;
      sunriseReferenceFormatted: string;
      totalBhoga: string;        // XX घटी XX पल
      totalBhogaDisplay: string; // कुल भोग: XX घटी XX पल
      bhukta: string;            // XX घटी XX पल (सूर्योदय तक भुक्त)
      bhuktaDisplay: string;     // भुक्त: XX घटी XX पल
      bhogya: string;            // XX घटी XX पल (सूर्योदय से शेष भोग्य)
      bhogyaDisplay: string;     // भोग्य: XX घटी XX पल
      totalGhati: number;
      totalPala: number;
      totalPalas: number;
      bhuktaGhati: number;
      bhuktaPala: number;
      bhuktaPalas: number;
      bhogyaGhati: number;
      bhogyaPala: number;
      bhogyaPalas: number;
      astronomicalDurationHours: number;
      astronomicalElapsedAtSunriseHours: number;
      astronomicalRemainingAtSunriseHours: number;
      terminologyDistinctionHindi: string;
      boundaryPrecisionStatus: CalculationPrecisionStatus;
      bhuktaBhogyaConventionStatus: CalculationPrecisionStatus;
    };
  };
  yoga: {
    index: number;
    name: string;
    hindiName: string;
    isAuspicious: boolean;
    endTime?: string;
    startTime?: string;
    durationFormatted?: string;
    durationHours?: number;
    isKshaya?: boolean;
    isVriddhi?: boolean;
    nextYogaHindi?: string;
  };
  karana: {
    index: number;
    name: string;
    hindiName: string;
    category: 'Chara' | 'Sthira';
    categoryHindi?: string;
    endTime?: string;
    startTime?: string;
    durationFormatted?: string;
    secondKarana?: {
      index: number;
      name: string;
      hindiName: string;
      category: 'Chara' | 'Sthira';
      categoryHindi?: string;
      endTime: string;
    };
    thirdKarana?: {
      index: number;
      name: string;
      hindiName: string;
      category: 'Chara' | 'Sthira';
      categoryHindi?: string;
      endTime: string;
    };
  };
  sunrise: string;
  sunset: string;
  /** Next actual astronomical sunrise, local-clock formatted. Undefined when
   * there is no sunrise (polar conditions) or the calculation is unavailable. */
  nextSunrise?: string;
  moonrise: string;
  moonset: string;
  solarNoon?: string;
  dayDuration?: string;
  nightDuration?: string;
  dinamanaGhatiPala: string;   // दिनमान: XX घटी XX पल
  ratrimanaGhatiPala: string;  // रात्रिमान: XX घटी XX पल
  dinamanaDetails: GhatiPalaValue;
  ratrimanaDetails: GhatiPalaValue;
  isPolarDay?: boolean;
  isPolarNight?: boolean;
  sunSign: {
    index: number;
    name: string;
    hindiName: string;
    degree: number;
    degFormatted?: string;
    nakshatraHindiName?: string;
    pada?: number;
    ayana?: 'Uttarayana' | 'Dakshinayana';
    ayanaHindi?: string;
    sayanaAyanaHindi?: string;
    gola?: 'Uttara Gola' | 'Dakshina Gola';
    golaHindi?: string;
    tropicalLongitude?: number;
  };
  moonSign: {
    index: number;
    name: string;
    hindiName: string;
    degree: number;
    degFormatted?: string;
  };
  jupiterSign?: {
    index: number;
    name: string;
    hindiName: string;
    degree: number;
    degFormatted?: string;
  };
  sauraVivaran: {
    sauraMasaIndex: number;               // 0 = मेष .. 11 = मीन
    sauraMasaHindi: string;               // 1. सौर मास
    sunRashiHindi: string;                // 2. सूर्य की वर्तमान राशि
    sunLongitude: number;                 // सूर्य निरयण स्पष्ट भोगांश (0..360)
    sunDegFormatted: string;              // सूर्य स्पष्ट अंश (DMS)
    sunNakshatraHindi: string;            // सूर्य नक्षत्र एवं चरण
    activeSankrantiNameHindi: string;     // 3. सक्रिय संक्रान्ति नाम (e.g. मेष संक्रान्ति)
    activeSankrantiTimeFormatted: string; // 4. संक्रान्ति का वास्तविक local time (selected IANA timezone)
    activeSankrantiUtcMs: number;
    nextSankrantiNameHindi: string;       // आगामी संक्रान्ति नाम
    nextSankrantiTimeFormatted: string;   // आगामी संक्रान्ति का वास्तविक local time (selected IANA timezone)
    nextSankrantiUtcMs: number;
    hasSankrantiToday: boolean;
    todaySankrantiNameHindi?: string;
    todaySankrantiTimeFormatted?: string;
    sauraPravishta: number;               // 5. सौर प्रविष्टा / गते (1..32)
    sauraPravishtaFormatted: string;      // e.g. "7 प्रविष्टे (गते)"
    sauraMonthDay: number;                // 6. सौर मास का दिन (default convention)
    sauraMonthDayFormatted: string;       // e.g. "7वां दिन (7 प्रविष्टे / गते)"
    sauraDayConvention: SauraDayConvention;
    sauraDayConventionHindi: string;
    conventions: Record<SauraDayConvention, SauraConventionDayInfo>;
    ayana: 'Uttarayana' | 'Dakshinayana';
    ayanaHindi: string;                   // 7. सूर्य उत्तरायण / दक्षिणायन (निरयण संक्रान्ति परम्परा)
    sayanaAyanaHindi: string;             // उत्तरायण / दक्षिणायन (सायन)
    gola: 'Uttara Gola' | 'Dakshina Gola';
    golaHindi: string;                    // 8. सूर्य उत्तर गोल / दक्षिण गोल (विषुव/क्रान्ति आधारित)
    dinamanaGhatiPala: string;            // 9. दिनमान (XX घटी XX पल)
    ratrimanaGhatiPala: string;           // 10. रात्रिमान (XX घटी XX पल)
    dinamanaDisplay: string;              // "दिनमान: XX घटी XX पल"
    ratrimanaDisplay: string;             // "रात्रिमान: XX घटी XX पल"
    dinamanaHoursFormatted: string;       // घंटे-मिनट
    ratrimanaHoursFormatted: string;      // घंटे-मिनट
    ghatiPalaRuleHindi: string;           // प्रयुक्त घटी-पल रूपान्तरण सूत्र
  };
  ayanicValue: number; // Current Ayanamsha in degrees
  samvat: {
    vikramSamvat: number;
    shakaSamvat: number;
    gujaratiVikramSamvat?: number;
    samvatsaraName: string;
    samvatsaraHindiName: string;
    samvatsaraNumber?: number;
    brihaspatyaSamvatsara: {
      number: number; // 1..60
      name: string;
      hindiName: string;
      cycleSystemHindi: string;
    };
    shalivahanaSamvatsara: {
      number: number; // 1..60
      name: string;
      hindiName: string;
      cycleSystemHindi: string;
    };
    ritu: string;
    rituHindi: string;
    ayana: 'Uttarayana' | 'Dakshinayana';
    ayanaHindi: string;
    gola?: 'Uttara Gola' | 'Dakshina Gola';
    golaHindi?: string;
    lunarMonthSystem?: 'Purnimanta' | 'Amanta';
    lunarMonthSystemHindi?: string;
    masa?: string; // Primary lunar month (Purnimanta)
    masaPurnimanta: string;
    masaAmavasyanta: string;
    purnimantaMonthStartFormatted?: string;
    purnimantaMonthEndFormatted?: string;
    purnimaFormatted?: string;
    amavasyaFormatted?: string;
    amavasyaEndFormatted?: string;
    amantaMonthIndex?: number;
    purnimantaMonthIndex?: number;
    isAdhikaMasa?: boolean;
    isKshayaMasa?: boolean;
    adhikaMasaName?: string;
    kshayaMasaName?: string;
    regionalCalendarsHindi?: {
      northIndiaPurnimanta: string;
      westSouthIndiaAmanta: string;
      gujaratiSamvat: string;
      solarMonthSauramana: string;
    };
    sankranti?: {
      hasSankranti: boolean;
      enteredSignIndex?: number;
      rashiNameHindi?: string;
      timeFormatted?: string;
      punyaKalaFormatted?: string;
      isObservedNextMorning?: boolean;
    };
  };
  panchaka?: {
    isPanchaka: boolean;
    nameHindi: string;
    significanceHindi: string;
    remedyHindi?: string;
  };
  bhadra?: {
    hasBhadra: boolean;
    vasaHindi: string;
    timingHindi: string;
    isAvoidable: boolean;
    mukhaPuchhaTiming?: string;
  };
  agnivasa?: {
    vasaHindi: string;
    isAuspicious: boolean;
    formulaDescHindi: string;
    exceptionHindi: string;
  };
  shivavasa?: {
    vasaHindi: string;
    isAuspicious: boolean;
    formulaDescHindi: string;
  };
  calculationSettings?: {
    ayanamshaSystem: string;
    ephemeris: string;
    atmosphericRefraction: string;
    timezoneDisplay: string;
    observerElevationMeters?: number;
    observerElevationSource?: string;
  };
  astronomicalTimestamps?: {
    sunriseMs: number;
    sunsetMs: number;
    nextSunriseMs: number;
    prevSunriseMs: number;
    /** True only when an actual event was found on the required local civil date. */
    sunriseObserved?: boolean;
    previousSunriseObserved?: boolean;
    /** Classical Hindu sunrise: solar centre at geometric horizon, no refraction. */
    hinduSunriseMs?: number | null;
    previousHinduSunriseMs?: number | null;
    hinduSunriseObserved?: boolean;
    previousHinduSunriseObserved?: boolean;
    nextSunriseObserved?: boolean;
    sunsetObserved?: boolean;
    prevSunsetMs: number;
    moonriseMs: number | null;
    eveningMoonriseMs: number | null;
    moonsetMs: number | null;
    arunodayaMs: number;
    madhyahnaStartMs: number;
    madhyahnaMidMs: number;
    madhyahnaEndMs: number;
    aparahnaStartMs: number;
    aparahnaMidMs: number;
    aparahnaEndMs: number;
    pradoshaStartMs: number;
    pradoshaMidMs: number;
    pradoshaEndMs: number;
    nishitaStartMs: number;
    nishitaMidMs: number;
    nishitaEndMs: number;
    tithiStartMs: number;
    tithiEndMs: number;
    nextTithiEndMs: number;
    localMidnightUtcMs: number;
    effectiveTzOffset: number;
    timezoneId?: string;
    lat: number;
    lon: number;
  };
  civilDate?: string;
  civilWeekdayHindi?: string;
  calculationPrecision?: Record<string, CalculationPrecisionEntry>;
}

export const PanchangInfo = {};

// -------------------------------------------------------------
// ASTRONOMICAL CONSTANTS & NOMENCLATURE
// -------------------------------------------------------------

export const ZODIAC_SIGNS = [
  { index: 0, name: 'Aries', hindiName: 'मेष', lord: 'Mars', element: 'Fire' },
  { index: 1, name: 'Taurus', hindiName: 'वृषभ', lord: 'Venus', element: 'Earth' },
  { index: 2, name: 'Gemini', hindiName: 'मिथुन', lord: 'Mercury', element: 'Air' },
  { index: 3, name: 'Cancer', hindiName: 'कर्क', lord: 'Moon', element: 'Water' },
  { index: 4, name: 'Leo', hindiName: 'सिंह', lord: 'Sun', element: 'Fire' },
  { index: 5, name: 'Virgo', hindiName: 'कन्या', lord: 'Mercury', element: 'Earth' },
  { index: 6, name: 'Libra', hindiName: 'तुला', lord: 'Venus', element: 'Air' },
  { index: 7, name: 'Scorpio', hindiName: 'वृश्चिक', lord: 'Mars', element: 'Water' },
  { index: 8, name: 'Sagittarius', hindiName: 'धनु', lord: 'Jupiter', element: 'Fire' },
  { index: 9, name: 'Capricorn', hindiName: 'मकर', lord: 'Saturn', element: 'Earth' },
  { index: 10, name: 'Aquarius', hindiName: 'कुंभ', lord: 'Saturn', element: 'Air' },
  { index: 11, name: 'Pisces', hindiName: 'मीन', lord: 'Jupiter', element: 'Water' }
];

export const NAKSHATRAS = [
  { index: 0, name: 'Ashwini', hindiName: 'अश्विनी', lord: 'Ketu', deity: 'Ashwini Kumaras' },
  { index: 1, name: 'Bharani', hindiName: 'भरणी', lord: 'Venus', deity: 'Yama' },
  { index: 2, name: 'Krittika', hindiName: 'कृत्तिका', lord: 'Sun', deity: 'Agni' },
  { index: 3, name: 'Rohini', hindiName: 'रोहिणी', lord: 'Moon', deity: 'Brahma' },
  { index: 4, name: 'Mrigashira', hindiName: 'मृगशिरा', lord: 'Mars', deity: 'Soma' },
  { index: 5, name: 'Ardra', hindiName: 'आर्द्रा', lord: 'Rahu', deity: 'Rudra' },
  { index: 6, name: 'Punarvasu', hindiName: 'पुनर्वसु', lord: 'Jupiter', deity: 'Aditi' },
  { index: 7, name: 'Pushya', hindiName: 'पुष्य', lord: 'Saturn', deity: 'Brihaspati' },
  { index: 8, name: 'Ashlesha', hindiName: 'आश्लेषा', lord: 'Mercury', deity: 'Nagas' },
  { index: 9, name: 'Magha', hindiName: 'मघा', lord: 'Ketu', deity: 'Pitris' },
  { index: 10, name: 'Purva Phalguni', hindiName: 'पूर्वाफाल्गुनी', lord: 'Venus', deity: 'Bhaga' },
  { index: 11, name: 'Uttara Phalguni', hindiName: 'उत्तराफाल्गुनी', lord: 'Sun', deity: 'Aryaman' },
  { index: 12, name: 'Hasta', hindiName: 'हस्त', lord: 'Moon', deity: 'Savitr' },
  { index: 13, name: 'Chitra', hindiName: 'चित्रा', lord: 'Mars', deity: 'Vishwakarma' },
  { index: 14, name: 'Swati', hindiName: 'स्वाति', lord: 'Rahu', deity: 'Vayu' },
  { index: 15, name: 'Vishakha', hindiName: 'विशाखा', lord: 'Jupiter', deity: 'Indragni' },
  { index: 16, name: 'Anuradha', hindiName: 'अनुराधा', lord: 'Saturn', deity: 'Mitra' },
  { index: 17, name: 'Jyeshtha', hindiName: 'ज्येष्ठा', lord: 'Mercury', deity: 'Indra' },
  { index: 18, name: 'Mula', hindiName: 'मूल', lord: 'Ketu', deity: 'Nirriti' },
  { index: 19, name: 'Purva Ashadha', hindiName: 'पूर्वाषाढ़ा', lord: 'Venus', deity: 'Apas' },
  { index: 20, name: 'Uttara Ashadha', hindiName: 'उत्तराषाढ़ा', lord: 'Sun', deity: 'Vishwadevas' },
  { index: 21, name: 'Shravana', hindiName: 'श्रवण', lord: 'Moon', deity: 'Vishnu' },
  { index: 22, name: 'Dhanishta', hindiName: 'धनिष्ठा', lord: 'Mars', deity: 'Ashta Vasus' },
  { index: 23, name: 'Shatabhisha', hindiName: 'शतभिषा', lord: 'Rahu', deity: 'Varuna' },
  { index: 24, name: 'Purva Bhadrapada', hindiName: 'पूर्वभाद्रपद', lord: 'Jupiter', deity: 'Aja Ekapada' },
  { index: 25, name: 'Uttara Bhadrapada', hindiName: 'उत्तरभाद्रपद', lord: 'Saturn', deity: 'Ahirbudhnya' },
  { index: 26, name: 'Revati', hindiName: 'रेवती', lord: 'Mercury', deity: 'Pushan' }
];

export const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
];

export const TITHI_HINDI_NAMES = [
  'प्रतिपदा (शुक्ल)', 'द्वितीया (शुक्ल)', 'तृतीया (शुक्ल)', 'चतुर्थी (शुक्ल)', 'पंचमी (शुक्ल)',
  'षष्ठी (शुक्ल)', 'सप्तमी (शुक्ल)', 'अष्टमी (शुक्ल)', 'नवमी (शुक्ल)', 'दशमी (शुक्ल)',
  'एकादशी (शुक्ल)', 'द्वादशी (शुक्ल)', 'त्रयोदशी (शुक्ल)', 'चतुर्दशी (शुक्ल)', 'पूर्णिमा',
  'प्रतिपदा (कृष्ण)', 'द्वितीया (कृष्ण)', 'तृतीया (कृष्ण)', 'चतुर्थी (कृष्ण)', 'पंचमी (कृष्ण)',
  'षष्ठी (कृष्ण)', 'सप्तमी (कृष्ण)', 'अष्टमी (कृष्ण)', 'नवमी (कृष्ण)', 'दशमी (कृष्ण)',
  'एकादशी (कृष्ण)', 'द्वादशी (कृष्ण)', 'त्रयोदशी (कृष्ण)', 'चतुर्दशी (कृष्ण)', 'अमावस्या'
];

export const YOGA_NAMES = [
  { name: 'Vishkumbha', hindi: 'विष्कम्भ', auspicious: false },
  { name: 'Priti', hindi: 'प्रीति', auspicious: true },
  { name: 'Ayushman', hindi: 'आयुष्मान', auspicious: true },
  { name: 'Saubhagya', hindi: 'सौभाग्य', auspicious: true },
  { name: 'Shobhana', hindi: 'शोभन', auspicious: true },
  { name: 'Atiganda', hindi: 'अतिगण्ड', auspicious: false },
  { name: 'Sukarma', hindi: 'सुकर्मा', auspicious: true },
  { name: 'Dhriti', hindi: 'धृति', auspicious: true },
  { name: 'Shula', hindi: 'शूल', auspicious: false },
  { name: 'Ganda', hindi: 'गण्ड', auspicious: false },
  { name: 'Vriddhi', hindi: 'वृद्धि', auspicious: true },
  { name: 'Dhruva', hindi: 'ध्रुव', auspicious: true },
  { name: 'Vyaghata', hindi: 'व्याघात', auspicious: false },
  { name: 'Harshana', hindi: 'हर्षण', auspicious: true },
  { name: 'Vajra', hindi: 'वज्र', auspicious: false },
  { name: 'Siddhi', hindi: 'सिद्धि', auspicious: true },
  { name: 'Vyatipata', hindi: 'व्यतीपात', auspicious: false },
  { name: 'Variyana', hindi: 'वरीयान', auspicious: true },
  { name: 'Parigha', hindi: 'परिघ', auspicious: false },
  { name: 'Shiva', hindi: 'शिव', auspicious: true },
  { name: 'Siddha', hindi: 'सिद्ध', auspicious: true },
  { name: 'Sadhya', hindi: 'साध्य', auspicious: true },
  { name: 'Shubha', hindi: 'शुभ', auspicious: true },
  { name: 'Shukla', hindi: 'शुक्ल', auspicious: true },
  { name: 'Brahma', hindi: 'ब्रह्म', auspicious: true },
  { name: 'Indra', hindi: 'इन्द्र', auspicious: true },
  { name: 'Vaidhriti', hindi: 'वैधृति', auspicious: false }
];

export const KARANA_NAMES: { name: string; hindi: string; type: 'Chara' | 'Sthira' }[] = [
  { name: 'Bava', hindi: 'बव', type: 'Chara' },
  { name: 'Balava', hindi: 'बालव', type: 'Chara' },
  { name: 'Kaulava', hindi: 'कौलव', type: 'Chara' },
  { name: 'Taitila', hindi: 'तैतिल', type: 'Chara' },
  { name: 'Garaja', hindi: 'गरज', type: 'Chara' },
  { name: 'Vanija', hindi: 'वणिज', type: 'Chara' },
  { name: 'Vishti (Bhadra)', hindi: 'विष्टि (भद्रा)', type: 'Chara' },
  { name: 'Shakuni', hindi: 'शकुनि', type: 'Sthira' },
  { name: 'Chatushpada', hindi: 'चतुष्पाद', type: 'Sthira' },
  { name: 'Naga', hindi: 'नाग', type: 'Sthira' },
  { name: 'Kimstughna', hindi: 'किंस्तुघ्न', type: 'Sthira' }
];

export const HINDU_MONTHS = [
  { name: 'Chaitra', hindi: 'चैत्र' },
  { name: 'Vaishakha', hindi: 'वैशाख' },
  { name: 'Jyeshtha', hindi: 'ज्येष्ठ' },
  { name: 'Ashadha', hindi: 'आषाढ़' },
  { name: 'Shravana', hindi: 'श्रावण' },
  { name: 'Bhadrapada', hindi: 'भाद्रपद' },
  { name: 'Ashvina', hindi: 'आश्विन' },
  { name: 'Kartika', hindi: 'कार्तिक' },
  { name: 'Margashirsha', hindi: 'मार्गशीर्ष' },
  { name: 'Pausha', hindi: 'पौष' },
  { name: 'Magha', hindi: 'माघ' },
  { name: 'Phalguna', hindi: 'फाल्गुन' }
];

export const JUPITER_SAMVATSARAS = [
  'Prabhava', 'Vibhava', 'Shukla', 'Pramodoota', 'Prajotpatti',
  'Angirasa', 'Shrimukha', 'Bhava', 'Yuva', 'Dhatri',
  'Eeshwara', 'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrishapraja',
  'Chitrabanu', 'Subhanu', 'Tarana', 'Parthiva', 'Vyaya',
  'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikruti', 'Khara',
  'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukha',
  'Hemalamba', 'Vilamba', 'Vikari', 'Sharvari', 'Plava',
  'Shubhakrit', 'Sobhakrit', 'Krodhi', 'Vishvavasu', 'Parabhava',
  'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhikrit',
  'Paridhavi', 'Pramadicha', 'Ananda', 'Rakshasa', 'Nala',
  'Pingala', 'Kalayukti', 'Siddharthi', 'Raudra', 'Durmati',
  'Dundubhi', 'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Kshaya'
];

export const JUPITER_SAMVATSARAS_HINDI = [
  'प्रभव', 'विभव', 'शुक्ल', 'प्रमोदूत', 'प्रजापति',
  'अंगिरा', 'श्रीमुख', 'भाव', 'युवा', 'धाता',
  'ईश्वर', 'बहुधान्य', 'प्रमाथी', 'विक्रम', 'वृषप्रजा',
  'चित्रभानु', 'सुभानु', 'तारण', 'पार्थिव', 'व्यय',
  'सर्वजित', 'सर्वधारी', 'विरोधी', 'विकृत', 'खर',
  'नन्दन', 'विजय', 'जय', 'मन्मथ', 'दुर्मुख',
  'हेमलम्ब', 'विलम्ब', 'विकारी', 'शार्वरी', 'प्लव',
  'शुभकृत', 'शोभन', 'क्रोधी', 'विश्वावसु', 'पराभव',
  'प्लवंग', 'कीलक', 'सौम्य', 'साधारण', 'विरोधकृत',
  'परिधावी', 'प्रमादी', 'आनन्द', 'राक्षस', 'नल',
  'पिंगल', 'कालयुक्त', 'सिद्धार्थी', 'रौद्र', 'दुर्मति',
  'दुन्दुभि', 'रुधिरोद्गारी', 'रक्ताक्ष', 'क्रोधन', 'क्षय'
];

// -------------------------------------------------------------
// MATHEMATICAL & ANGLE HELPER FUNCTIONS
// -------------------------------------------------------------

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeDeg(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  if (d >= 360 || Object.is(d, -0)) d = 0;
  return d;
}

export function normalizeSignedDeg(deg: number): number {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function getAngularDistance(deg1: number, deg2: number): number {
  const diff = Math.abs(normalizeDeg(deg1) - normalizeDeg(deg2));
  return diff > 180 ? 360 - diff : diff;
}

export function formatDMS(deg: number): string {
  const norm = normalizeDeg(deg);
  const d = Math.floor(norm + 1e-11);
  const mFloat = Math.max(0, (norm - d) * 60);
  const m = Math.min(59, Math.floor(mFloat + 1e-9));
  const sFloat = Math.max(0, (mFloat - m) * 60);
  const s = Math.min(59, Math.floor(sFloat + 1e-7));
  return `${d}° ${m < 10 ? '0' : ''}${m}' ${s < 10 ? '0' : ''}${s}"`;
}

/**
 * Formats daily planetary speed/motion (in degrees per day) into classical Parashari
 * Kala/Vikala (कला/विकला, arcminutes/arcseconds per day) format.
 * Examples: Moon 14.6°/day -> "876/00", Rahu -0.05295°/day -> "−3/11".
 * A leading minus sign '−' indicates retrograde motion.
 */
export function formatSpeedKalaVikala(speedInDeg: number | undefined | null): string {
  if (speedInDeg === undefined || speedInDeg === null || Number.isNaN(speedInDeg)) {
    return '0/00';
  }
  const isNegative = speedInDeg < 0;
  const absSpeed = Math.abs(speedInDeg);
  const totalArcminutes = absSpeed * 60;
  let kala = Math.floor(totalArcminutes + 1e-12);
  let vikala = Math.round((totalArcminutes - kala) * 60);

  if (vikala >= 60) {
    kala += 1;
    vikala = 0;
  }

  const sign = isNegative ? '−' : '';
  const vikalaStr = String(vikala).padStart(2, '0');
  return `${sign}${kala}/${vikalaStr}`;
}

/**
 * Standard classical Hindi names for all 9 Vedic grahas (सूर्य, चंद्र, मंगल, बुध, गुरु, शुक्र, शनि, राहु, केतु)
 */
export const VEDIC_GRAHA_HINDI_NAMES: Record<string, string> = {
  sun: 'सूर्य',
  moon: 'चंद्र',
  mars: 'मंगल',
  mercury: 'बुध',
  jupiter: 'गुरु',
  venus: 'शुक्र',
  saturn: 'शनि',
  rahu: 'राहु',
  ketu: 'केतु',
};

export function getVedicGrahaHindiName(idOrName?: string, fallbackHindi?: string): string {
  if (!idOrName) return fallbackHindi || '';
  const key = idOrName.toLowerCase().trim();
  if (VEDIC_GRAHA_HINDI_NAMES[key]) {
    return VEDIC_GRAHA_HINDI_NAMES[key];
  }
  if (fallbackHindi) {
    const fbKey = fallbackHindi.toLowerCase().trim();
    if (VEDIC_GRAHA_HINDI_NAMES[fbKey]) return VEDIC_GRAHA_HINDI_NAMES[fbKey];
    if (fallbackHindi === 'चन्द्र') return 'चंद्र';
    if (fallbackHindi === 'बृहस्पति') return 'गुरु';
    return fallbackHindi;
  }
  return idOrName;
}

/**
 * Converts a duration in milliseconds to classical Hindu Ghati-Pala-Vipala units.
 * 1 Ahoratra (24 hours) = 60 Ghati
 * 1 Ghati = 24 minutes = 1,440,000 ms = 60 Pala
 * 1 Pala (Vinadi) = 24 seconds = 24,000 ms = 60 Vipala
 */
export function msToGhatiPala(durationMs: number): GhatiPalaValue {
  const safeMs = Math.max(0, durationMs);
  const totalPalasFloat = safeMs / 24000;
  const totalPalas = Math.round(totalPalasFloat);
  const ghati = Math.floor(totalPalas / 60);
  const pala = totalPalas % 60;
  const vipala = Math.round(Math.max(0, (totalPalasFloat - Math.floor(totalPalasFloat)) * 60)) % 60;
  const gStr = String(ghati).padStart(2, '0');
  const pStr = String(pala).padStart(2, '0');
  const vStr = String(vipala).padStart(2, '0');
  return {
    ghati,
    pala,
    vipala,
    totalPalas,
    formattedHindi: `${gStr}: ${pStr}`,
    formattedFullHindi: `${gStr}: ${pStr}: ${vStr}`
  };
}

export function hoursToGhatiPala(hours: number): GhatiPalaValue {
  return msToGhatiPala(hours * 3600000);
}


/**
 * Calculates Julian Day Number for given Gregorian date and UTC decimal hour.
 */
export function getJulianDay(year: number, month: number, day: number, utcHour: number = 12): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5 + (utcHour / 24.0);
  return jd;
}

export function getJulianCenturies(jd: number): number {
  return (jd - 2451545.0) / 36525.0;
}

// -------------------------------------------------------------
// CONTINUOUS DATE-DEPENDENT AYANAMSA ENGINES
// -------------------------------------------------------------

/**
 * Smooth independent least-squares approximations of Swiss Ephemeris 2.10.03
 * mean (SEFLG_NONUT) sidereal modes. Coefficients were fitted to one 1 Jan
 * reference each 25 years from 1600–2100. The eight independently held-out
 * birth-date cases in validation/swiss3DAndHistoricalReference.json agree
 * within 0.00004". This does not embed or execute Swiss source code.
 *
 * Outside 1600–2100, these are extrapolations and must not be represented
 * as independently verified Swiss values.
 */
const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS = {
  Lahiri: [23.857092348572234, 1.3968879561148941, 0.00030710397761711956, 2.6992391304627694e-9, -6.336899741292287e-9],
  Raman: [22.410791035189934, 1.396888076221768, 0.0003070705316218116, 2.580671036806802e-9, -6.324829092594701e-9],
  KP_Old: [23.76024003518994, 1.3968880762217675, 0.0003070705316216462, 2.580671155748988e-9, -6.324829127180729e-9],
  KP_New: [23.78036497978085, 1.3968816133622357, 0.0003060841866576791, 4.764593519830814e-9, -5.9630860778703266e-9]
} as const;

function swissCompatibleMeanAyanamsha(jd: number, mode: keyof typeof SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS): number {
  const t = getJulianCenturies(jd);
  const [a,b,c,d,e] = SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS[mode];
  return a + t * (b + t * (c + t * (d + t * e)));
}

/** Lahiri (Chitra Paksha), Swiss-compatible mean ayanamsha over 1600–2100. */
export function getLahiriAyanamsha(jd: number): number {
  return swissCompatibleMeanAyanamsha(jd, 'Lahiri');
}

/**
 * Calculates Krishnamurti (KP) Ayanamsha for a given Julian Day.
 * Zero precession epoch: ~291 CE. Rate: 50.2388475" per year from 1900.0.
 * Differs from Lahiri by approx 0° 05' 52" (0.0978°).
 */
export function getKPAyanamsha(jd: number): number {
  const lahiri = getLahiriAyanamsha(jd);
  // Continuous KP offset definition based on K.S. Krishnamurti's zero year 291 CE
  return lahiri - 0.0978;
}

/**
 * KP Old: Swiss Ephemeris SIDM_KRISHNAMURTI (5), independently fitted mean
 * model. The legacy 1900 table's rounded 22.363889° is within 1".
 */
export function getKPOldAyanamsha(jd: number): number {
  return swissCompatibleMeanAyanamsha(jd, 'KP_Old');
}

/**
 * KP New: Swiss SIDM_KRISHNAMURTI_VP291 (45) convention, NOT an arbitrary
 * J2000 offset from the table-based KP Old system. Swiss 2.10.03 J2000
 * mean reference is 23.78036498°; legacy 23.76802222° was ~44.4" lower.
 */
export function getKPNewAyanamsha(jd: number): number {
  return swissCompatibleMeanAyanamsha(jd, 'KP_New');
}

/**
 * Raman as in Swiss Ephemeris SIDM_RAMAN (3), independently fitted mean
 * polynomial. The legacy J1900 21.01444° table is rounded to ~1".
 */
export function getRamanAyanamsha(jd: number): number {
  return swissCompatibleMeanAyanamsha(jd, 'Raman');
}

export type AyanamshaSystemChoice = 'Lahiri' | 'Raman' | 'KP' | 'KP_New' | 'KP_Old';

export function getAyanamsha(jd: number, choice: AyanamshaSystemChoice = 'Lahiri'): number {
  switch (choice) {
    case 'Raman':
      return getRamanAyanamsha(jd);
    case 'KP_New':
      return getKPNewAyanamsha(jd);
    case 'KP_Old':
      return getKPOldAyanamsha(jd);
    case 'KP':
      return getKPAyanamsha(jd);
    case 'Lahiri':
    default:
      return getLahiriAyanamsha(jd);
  }
}

// -------------------------------------------------------------
// LUNAR NODE (RAHU / KETU) ASTRONOMICAL ENGINES
// -------------------------------------------------------------

/**
 * Computes Tropical Longitudes for Rahu and Ketu in Mean or True Node modes.
 * True Node accounts for gravitational perturbation inequalities of the Moon's orbital plane.
 * Ketu is strictly and mathematically 180° opposite Rahu.
 */
export function getLunarNodes(
  astroTime: Astronomy.AstroTime,
  mode: 'Mean' | 'True' = 'Mean'
): { rahuTrop: number; ketuTrop: number; speed: number } {
  const jd = astroTime.ut + 2451545.0;
  const t = getJulianCenturies(jd);

  // Mean Ascending Node of Moon (IAU / Brown formula)
  const meanNode = normalizeDeg(
    125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + 0.000002139 * t * t * t
  );

  if (mode === 'Mean') {
    const speed = -0.05295; // Mean motion: retrograde ~-0.053 deg/day
    const rahuTrop = meanNode;
    const ketuTrop = normalizeDeg(rahuTrop + 180);
    return { rahuTrop, ketuTrop, speed };
  }

  // Osculating True Node: Earth-Moon geometric angular-momentum vector in
  // the ecliptic of date. The old five-term periodic approximation could be
  // more than 10 arcminutes away from the published Swiss True Node table.
  // No Swiss binary/ephemeris is bundled: this uses the existing offline
  // astronomy-engine lunar position vectors (its independently documented
  // VSOP/ELP-based accuracy is an upper bound, not a 0.001" certification).
  const calcTrue = (at: Astronomy.AstroTime): number => {
    const lunarState = (offsetDays: number) => {
      const time = at.AddDays(offsetDays);
      // Geometric, not light-time corrected: the node belongs to the Moon's
      // physical instantaneous orbital plane, not the observed direction.
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time, false)).vec;
    };
    const delta = 0.01; // days; symmetric lunar-velocity derivative
    const r = lunarState(0);
    const plus = lunarState(delta);
    const minus = lunarState(-delta);
    const vx = (plus.x - minus.x) / (2 * delta);
    const vy = (plus.y - minus.y) / (2 * delta);
    const vz = (plus.z - minus.z) / (2 * delta);
    const hx = r.y * vz - r.z * vy;
    const hy = r.z * vx - r.x * vz;
    // The ascending-node vector is ẑ × angular momentum = (-hy, hx, 0).
    if (!Number.isFinite(hx) || !Number.isFinite(hy) || Math.hypot(hx, hy) < 1e-18) {
      throw new Error('True Rahu: चन्द्र कक्षीय तल की गणना असफल (degenerate orbital node)।');
    }
    return normalizeDeg(toDeg(Math.atan2(hx, -hy)));
  };

  const trueRahu = calcTrue(astroTime);
  const dt = 0.01;
  const speed = normalizeSignedDeg(calcTrue(astroTime.AddDays(dt)) - calcTrue(astroTime.AddDays(-dt))) / (2 * dt);
  return { rahuTrop: trueRahu, ketuTrop: normalizeDeg(trueRahu + 180), speed };
}

// -------------------------------------------------------------
// CLASSICAL PARASHARI COMBUSTION RULES
// -------------------------------------------------------------

export const CLASSICAL_COMBUSTION_LIMITS = {
  moon: { direct: 12, retrograde: 12 },
  mars: { direct: 17, retrograde: 17 },
  mercury: { direct: 14, retrograde: 12 },
  jupiter: { direct: 11, retrograde: 11 },
  venus: { direct: 10, retrograde: 8 },
  saturn: { direct: 15, retrograde: 15 }
};

export function checkPlanetaryCombustion(
  planetId: string,
  planetLong: number,
  sunLong: number,
  isRetrograde: boolean
): { isCombust: boolean; limit: number; angularDist: number } {
  if (planetId === 'sun' || planetId === 'rahu' || planetId === 'ketu') {
    return { isCombust: false, limit: 0, angularDist: 0 };
  }

  const limits = CLASSICAL_COMBUSTION_LIMITS[planetId as keyof typeof CLASSICAL_COMBUSTION_LIMITS];
  if (!limits) {
    return { isCombust: false, limit: 0, angularDist: 0 };
  }

  const limit = isRetrograde ? limits.retrograde : limits.direct;
  const angularDist = getAngularDistance(planetLong, sunLong);
  const isCombust = angularDist <= limit;

  return { isCombust, limit, angularDist };
}

// -------------------------------------------------------------
// CLASSICAL PARASHARI DIGNITY EVALUATION
// -------------------------------------------------------------

export const NATURAL_FRIENDSHIPS: Record<string, { friends: string[]; neutrals: string[]; enemies: string[] }> = {
  Sun: { friends: ['Moon', 'Mars', 'Jupiter'], neutrals: ['Mercury'], enemies: ['Venus', 'Saturn'] },
  Moon: { friends: ['Sun', 'Mercury'], neutrals: ['Mars', 'Jupiter', 'Venus', 'Saturn'], enemies: [] },
  Mars: { friends: ['Sun', 'Moon', 'Jupiter'], neutrals: ['Venus', 'Saturn'], enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'], neutrals: ['Mars', 'Jupiter', 'Saturn'], enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], neutrals: ['Saturn'], enemies: ['Mercury', 'Venus'] },
  Venus: { friends: ['Mercury', 'Saturn'], neutrals: ['Mars', 'Jupiter'], enemies: ['Sun', 'Moon'] },
  Saturn: { friends: ['Mercury', 'Venus'], neutrals: ['Jupiter'], enemies: ['Sun', 'Moon', 'Mars'] }
};

export function evaluatePlanetaryDignity(
  planetId: string,
  signIdx: number,
  degInSign: number,
  signLord: string
): { dignity: PlanetPosition['dignity']; dignityHindi: string } {
  let dignity: PlanetPosition['dignity'] = 'Neutral';
  let dignityHindi = 'सम';

  if (planetId === 'sun') {
    if (signIdx === 0 && degInSign <= 10) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 6 && degInSign <= 10) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 4 && degInSign <= 20) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 4) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Moon', 'Mars', 'Jupiter'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Mercury'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Venus', 'Saturn'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'moon') {
    if (signIdx === 1 && degInSign <= 3) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 7 && degInSign <= 3) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 1) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 3) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Sun', 'Mercury'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else { dignity = 'Neutral'; dignityHindi = 'सम'; } // Moon has no enemies
  } else if (planetId === 'mars') {
    if (signIdx === 9 && degInSign <= 28) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 3 && degInSign <= 28) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 0 && degInSign <= 12) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 0 || signIdx === 7) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Sun', 'Moon', 'Jupiter'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Venus', 'Saturn'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Mercury'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'mercury') {
    if (signIdx === 5 && degInSign <= 15) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 11 && degInSign <= 15) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 5 && degInSign <= 20) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 2 || signIdx === 5) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Sun', 'Venus'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Mars', 'Jupiter', 'Saturn'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Moon'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'jupiter') {
    if (signIdx === 3 && degInSign <= 5) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 9 && degInSign <= 5) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 8 && degInSign <= 10) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 8 || signIdx === 11) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Sun', 'Moon', 'Mars'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Saturn'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Mercury', 'Venus'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'venus') {
    if (signIdx === 11 && degInSign <= 27) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 5 && degInSign <= 27) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 6 && degInSign <= 15) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 1 || signIdx === 6) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Mercury', 'Saturn'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Mars', 'Jupiter'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Sun', 'Moon'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'saturn') {
    if (signIdx === 6 && degInSign <= 20) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 0 && degInSign <= 20) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 10 && degInSign <= 20) { dignity = 'Moolatrikona'; dignityHindi = 'मूलत्रिकोण'; }
    else if (signIdx === 9 || signIdx === 10) { dignity = 'Own'; dignityHindi = 'स्वराशि'; }
    else if (['Mercury', 'Venus'].includes(signLord)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if (['Jupiter'].includes(signLord)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else if (['Sun', 'Moon', 'Mars'].includes(signLord)) { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'rahu') {
    if (signIdx === 1) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 7) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 2 || signIdx === 10) { dignity = 'Own'; dignityHindi = 'स्व/मूल'; }
    else if ([5, 6, 9].includes(signIdx)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if ([8].includes(signIdx)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  } else if (planetId === 'ketu') {
    if (signIdx === 7) { dignity = 'Exalted'; dignityHindi = 'उच्च'; }
    else if (signIdx === 1) { dignity = 'Debilitated'; dignityHindi = 'नीच'; }
    else if (signIdx === 8 || signIdx === 11) { dignity = 'Own'; dignityHindi = 'स्व/मूल'; }
    else if ([0, 3, 4].includes(signIdx)) { dignity = 'Friend'; dignityHindi = 'मित्र'; }
    else if ([2].includes(signIdx)) { dignity = 'Neutral'; dignityHindi = 'सम'; }
    else { dignity = 'Enemy'; dignityHindi = 'शत्रु'; }
  }

  return { dignity, dignityHindi };
}

// -------------------------------------------------------------
// ASTRONOMICAL ASCENDANT & HOUSE CUSPS CALCULATION
// -------------------------------------------------------------

/**
 * Calculates True Midheaven (MC) in tropical degrees
 */
export function calculateMidheaven(ramc: number, eps: number): number {
  const y = Math.sin(toRad(ramc));
  const x = Math.cos(toRad(ramc)) * Math.cos(toRad(eps));
  return normalizeDeg(toDeg(Math.atan2(y, x)));
}

/**
 * Calculates True Ascendant (Lagna) in tropical degrees
 */
export function calculateAscendant(ramc: number, lat: number, eps: number): number {
  // Phase408: shared and independently Swiss-benchmarked geometry, with no
  // silently fabricated latitude if this API is called directly.
  return calculateTropicalAscendantGeometry(ramc, lat, eps);
}

/**
 * Calculates Placidus house cusp using polar semi-arc iteration
 */
function calculatePlacidusCusp(
  ramc: number,
  degOffset: number,
  poleFraction: number,
  lat: number,
  eps: number
): number {
  // Placidus divides the *hour angle* of the diurnal/nocturnal semi-arc.
  // The ascensional difference is f * asin(tan(latitude) * tan(declination));
  // taking asin(f * tan(latitude) * tan(declination)) is not equivalent.
  const targetRA = normalizeDeg(ramc + degOffset);
  let lambda = targetRA; // initial guess
  const epsRad = toRad(eps);
  const tanPhi = Math.tan(toRad(lat));

  // Very close to the polar circle the fixed-point contraction is slow.
  // Unlike a fixed two-iteration estimate, iterate until convergence.
  for (let i = 0; i < 5000; i++) {
    const lamRad = toRad(lambda);
    const sinDelta = Math.sin(epsRad) * Math.sin(lamRad);
    const delta = Math.asin(sinDelta);
    const ra = normalizeDeg(toDeg(Math.atan2(Math.sin(lamRad) * Math.cos(epsRad), Math.cos(lamRad))));
    const ascensionalDifference = toDeg(Math.asin(Math.max(-1, Math.min(1, Math.tan(delta) * tanPhi))));
    // Oblique ascension = right ascension - ascensional difference.
    // The earlier minus sign here reversed the Placidus semi-arc correction.
    const correction = normalizeSignedDeg(targetRA - ra + poleFraction * ascensionalDifference);
    lambda = normalizeDeg(lambda + correction);
    if (Math.abs(correction) < 1e-9) break;
  }
  return lambda;
}

/**
 * Computes all 12 house cusps in Sidereal reference frame according to chosen system
 */
export function calculateHouseCusps(
  siderealAsc: number,
  siderealMC: number,
  ramc: number,
  lat: number,
  eps: number,
  ayanamsha: number,
  system: 'Equal' | 'WholeSign' | 'Sripati' | 'Porphyry' | 'Placidus' = 'Equal'
): HouseCusp[] {
  // Keep the low-level API consistent with the higher-level chart fallback.
  // Placidus semi-arcs cease to be defined at the geographic polar circle.
  if (system === 'Placidus' && Math.abs(lat) >= 90 - Math.abs(eps)) {
    return calculateHouseCusps(siderealAsc, siderealMC, ramc, lat, eps, ayanamsha, 'Porphyry');
  }
  const cusps: HouseCusp[] = [];
  const cuspLongitudes: number[] = new Array(12);

  if (system === 'Sripati' || system === 'Porphyry') {
    // Porphyry: divide the two ecliptic quadrants into three equal arcs.
    // Sripati is a distinct system: its 12 house boundaries lie halfway
    // between consecutive Porphyry cusps (Swiss Ephemeris, chapter 6.2.6).
    const mc = siderealMC;
    const asc = siderealAsc;
    const ic = normalizeDeg(mc + 180);

    const arc1 = normalizeDeg(asc - mc); // Quadrant 10 to 1
    const arc2 = normalizeDeg(ic - asc); // Quadrant 1 to 4

    cuspLongitudes[0] = asc;                              // 1st
    cuspLongitudes[1] = normalizeDeg(asc + arc2 / 3);     // 2nd
    cuspLongitudes[2] = normalizeDeg(asc + (2 * arc2) / 3); // 3rd
    cuspLongitudes[9] = mc;                               // 10th
    cuspLongitudes[10] = normalizeDeg(mc + arc1 / 3);     // 11th
    cuspLongitudes[11] = normalizeDeg(mc + (2 * arc1) / 3); // 12th

    // Opposite houses
    cuspLongitudes[3] = normalizeDeg(cuspLongitudes[9] + 180);  // 4th
    cuspLongitudes[4] = normalizeDeg(cuspLongitudes[10] + 180); // 5th
    cuspLongitudes[5] = normalizeDeg(cuspLongitudes[11] + 180); // 6th
    cuspLongitudes[6] = normalizeDeg(cuspLongitudes[0] + 180);  // 7th
    cuspLongitudes[7] = normalizeDeg(cuspLongitudes[1] + 180);  // 8th
    cuspLongitudes[8] = normalizeDeg(cuspLongitudes[2] + 180);  // 9th
    if (system === 'Sripati') {
      const porphyry = cuspLongitudes.slice();
      for (let h = 0; h < 12; h++) {
        const before = porphyry[(h + 11) % 12];
        cuspLongitudes[h] = normalizeDeg(before + normalizeDeg(porphyry[h] - before) / 2);
      }
    }
  } else if (system === 'Placidus' && Math.abs(lat) < 90 - Math.abs(eps)) {
    // KP / Placidus House System
    const c10Trop = calculateMidheaven(ramc, eps);
    const c11Trop = calculatePlacidusCusp(ramc, 30, 1 / 3, lat, eps);
    const c12Trop = calculatePlacidusCusp(ramc, 60, 2 / 3, lat, eps);
    const c2Trop = calculatePlacidusCusp(ramc, 120, 2 / 3, lat, eps);
    const c3Trop = calculatePlacidusCusp(ramc, 150, 1 / 3, lat, eps);

    cuspLongitudes[0] = siderealAsc;
    cuspLongitudes[1] = normalizeDeg(c2Trop - ayanamsha);
    cuspLongitudes[2] = normalizeDeg(c3Trop - ayanamsha);
    cuspLongitudes[9] = normalizeDeg(c10Trop - ayanamsha);
    cuspLongitudes[10] = normalizeDeg(c11Trop - ayanamsha);
    cuspLongitudes[11] = normalizeDeg(c12Trop - ayanamsha);

    // Opposite houses
    cuspLongitudes[3] = normalizeDeg(cuspLongitudes[9] + 180);
    cuspLongitudes[4] = normalizeDeg(cuspLongitudes[10] + 180);
    cuspLongitudes[5] = normalizeDeg(cuspLongitudes[11] + 180);
    cuspLongitudes[6] = normalizeDeg(cuspLongitudes[0] + 180);
    cuspLongitudes[7] = normalizeDeg(cuspLongitudes[1] + 180);
    cuspLongitudes[8] = normalizeDeg(cuspLongitudes[2] + 180);
  } else {
    // Equal / Whole-Sign default
    for (let h = 0; h < 12; h++) {
      const start = system === 'WholeSign' ? Math.floor(normalizeDeg(siderealAsc) / 30) * 30 : siderealAsc;
      cuspLongitudes[h] = normalizeDeg(start + h * 30);
    }
  }

  for (let h = 1; h <= 12; h++) {
    const lon = cuspLongitudes[h - 1];
    const sIdx = Math.floor(lon / 30);
    const s = ZODIAC_SIGNS[sIdx];
    const nIdx = getExactLongitudeSector(lon, 27);

    cusps.push({
      houseNumber: h,
      longitude: lon,
      signIndex: sIdx,
      signName: s.name,
      signHindiName: s.hindiName,
      degreeInSign: lon % 30,
      degFormatted: formatDMS(lon % 30),
      nakshatraName: NAKSHATRAS[nIdx].hindiName,
      signLord: s.lord
    });
  }

  return cusps;
}

/**
 * Assign a planet to the interval between the *selected system's* house cusps.
 * The longitude-only convention is used here; true 3-D Placidus planet-house
 * positions would also account for ecliptic latitude and are not claimed.
 */
export function getPlanetHouseFromCusps(longitude: number, cusps: readonly HouseCusp[]): number {
  if (!Number.isFinite(longitude) || cusps.length !== 12 || cusps.some(c => !Number.isFinite(c.longitude))) {
    throw new Error('Planet-house calculation requires a finite longitude and 12 valid house cusps.');
  }
  const planetLong = normalizeDeg(longitude);
  for (let i = 0; i < 12; i++) {
    const start = normalizeDeg(cusps[i].longitude);
    const end = normalizeDeg(cusps[(i + 1) % 12].longitude);
    const span = normalizeDeg(end - start);
    if (span > 0 && normalizeDeg(planetLong - start) < span) return i + 1;
  }
  throw new Error('Invalid house cusp order: cannot determine the planet house.');
}

// -------------------------------------------------------------
// MASTER CALCULATION FUNCTIONS & INPUT VALIDATION GUARDS
// -------------------------------------------------------------

/**
 * Validates and normalizes an astronomical Date input (Date, ISO string, or timestamp).
 * Throws a clear Hindi + English error message if null, undefined, NaN, or Invalid Date.
 */
export function ensureValidAstroDate(dateInput: unknown, fnName: string = 'calculateVedicPlanets'): Date {
  if (dateInput instanceof Date) {
    if (Number.isNaN(dateInput.getTime())) {
      throw new Error(`${fnName}: अमान्य दिनांक / समय (Invalid Date object: NaN timestamp)।`);
    }
    return dateInput;
  }
  if (typeof dateInput === 'number' && Number.isFinite(dateInput)) {
    const d = new Date(dateInput);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (typeof dateInput === 'string' && dateInput.trim().length > 0) {
    const d = new Date(dateInput.trim());
    if (!Number.isNaN(d.getTime())) return d;
  }
  throw new Error(`${fnName}: कृपया मान्य दिनांक एवं समय प्रदान करें (Invalid Date/Time input)।`);
}

/**
 * Validates geographic latitude [-90, 90] and longitude [-180, 180].
 * Also provides a safe observer latitude clamped to [-89.89, 89.89] so polar rise/set searches never fail.
 */
export function ensureValidCoordinates(
  lat: unknown,
  lon: unknown,
  fnName: string = 'calculateVedicPlanets'
): { lat: number; lon: number; safeObserverLat: number } {
  const numLat = typeof lat === 'number' ? lat : Number(lat);
  const numLon = typeof lon === 'number' ? lon : Number(lon);
  if (lat === null || lat === undefined || lon === null || lon === undefined || typeof lat === 'boolean' || typeof lon === 'boolean' || (typeof lat === 'string' && !lat.trim()) || (typeof lon === 'string' && !lon.trim())) {
    throw new Error(`${fnName}: अक्षांश एवं देशांतर रिक्त या अमान्य हैं (Latitude and Longitude are required)।`);
  }
  if (!Number.isFinite(numLat) || numLat < -90 || numLat > 90) {
    throw new Error(`${fnName}: अमान्य अक्षांश (${String(lat)}) — अक्षांश -90° से +90° के मध्य परिमित संख्या होना चाहिए।`);
  }
  if (!Number.isFinite(numLon) || numLon < -180 || numLon > 180) {
    throw new Error(`${fnName}: अमान्य देशांतर (${String(lon)}) — देशांतर -180° से +180° के मध्य परिमित संख्या होना चाहिए।`);
  }
  const safeObserverLat = Math.max(-89.89, Math.min(89.89, numLat));
  return { lat: numLat, lon: numLon, safeObserverLat };
}

/**
 * Calculates high-accuracy Sidereal Planetary Positions, Dignities, Nakshatras & Houses
 * Uses Astronomy Engine geocentric positions. This is not a bundled JPL DE405 ephemeris; ayanamsha and node approximations require separate validation.
 */
export function calculateVedicPlanets(
  date: Date,
  lat: number,
  lon: number,
  ayanamshaChoice: AyanamshaSystemChoice = 'Lahiri',
  options?: CalculationOptions
): {
  planets: PlanetPosition[];
  ascendant: HouseCusp;
  midheaven: HouseCusp;
  houses: HouseCusp[];
  ayanamsha: number;
  ayanamshaValue: number;
  ayanamshaName: string;
  julianDay: number;
  calculationDate: Date;
  coordinateSystem: string;
  ephemerisEngine: string;
  houseSystem: string;
  requestedHouseSystem: string;
  calculationWarnings: string[];
  nodeMode: string;
} {
  const validDate = ensureValidAstroDate(date, 'calculateVedicPlanets');
  const { lat: validLat, lon: validLon } = ensureValidCoordinates(lat, lon, 'calculateVedicPlanets');

  const nodeMode = options?.nodeMode === 'True' ? 'True' : 'Mean';
  const houseSystemChoice =
    options?.houseSystem === 'WholeSign' ||
    options?.houseSystem === 'Sripati' ||
    options?.houseSystem === 'Porphyry' ||
    options?.houseSystem === 'Placidus'
      ? options.houseSystem
      : 'Equal';
  // The Placidus semi-arc is undefined at/beyond the geographic polar circle.
  // Swiss Ephemeris uses Porphyry (quadrant trisection) as the fallback.
  const polarCircle = 90 - Math.abs(Astronomy.e_tilt(new Astronomy.AstroTime(validDate)).tobl);
  const effectiveHouseSystem = houseSystemChoice === 'Placidus' && Math.abs(validLat) >= polarCircle ? 'Porphyry' : houseSystemChoice;
  const cacheKey = createVedicPlanetsCacheKey(
    validDate,
    validLat,
    validLon,
    ayanamshaChoice,
    nodeMode,
    houseSystemChoice
  );

  return getOrComputeVedicPlanets(cacheKey, () => {
    // Create high-precision AstroTime
    const astroTime = new Astronomy.AstroTime(validDate);
    const jd = astroTime.ut + 2451545.0;

  // Compute selected Ayanamsha (Mean Chitra Paksha / Raman / KP)
  const ayanamsha = getAyanamsha(jd, ayanamshaChoice);

  // Compute Earth nutation in longitude (dpsi, arcseconds) and true obliquity of date (tobl, degrees).
  // Astronomy.Ecliptic(vec) and Astronomy.SiderealTime(astroTime) are measured from the True Equinox of Date
  // (which includes nutation in longitude +dpsi). Subtracting apparentAyanamsha = ayanamsha + dpsi/3600
  // cancels Earth's short-period nutation wobble so sidereal longitudes and Ascendant are strictly anchored
  // to the fixed stars (matching Swiss Ephemeris SEFLG_SIDEREAL / AstroSage standard).
  const earthTilt = Astronomy.e_tilt(astroTime);
  const nutationLonDeg = earthTilt.dpsi / 3600.0;
  const apparentAyanamsha = ayanamsha + nutationLonDeg;
  const eps = earthTilt.tobl;

  // Helper for computing geocentric apparent ecliptic longitude & latitude of date
  const getGeoEcliptic = (body: Astronomy.Body, time: Astronomy.AstroTime) => {
    const vec = Astronomy.GeoVector(body, time, true);
    const ecl = Astronomy.Ecliptic(vec);
    return { elon: ecl.elon, elat: ecl.elat };
  };

  // Helper for numerical speed derivative in deg/day using central difference
  const dt = 0.005; // ~7.2 minutes
  const tPlus = astroTime.AddDays(dt);
  const tMinus = astroTime.AddDays(-dt);
  const meanAyaPlus = getAyanamsha(tPlus.ut + 2451545.0, ayanamshaChoice);
  const meanAyaMinus = getAyanamsha(tMinus.ut + 2451545.0, ayanamshaChoice);
  const appAyaPlus = meanAyaPlus + Astronomy.e_tilt(tPlus).dpsi / 3600.0;
  const appAyaMinus = meanAyaMinus + Astronomy.e_tilt(tMinus).dpsi / 3600.0;
  const meanAyanamshaSpeed = (meanAyaPlus - meanAyaMinus) / (2 * dt);
  const apparentAyanamshaSpeed = (appAyaPlus - appAyaMinus) / (2 * dt);

  const computeSpeedAndRetro = (body: Astronomy.Body) => {
    // The chart reports *sidereal* positions, so the daily speed must be
    // differentiated in that same frame. Tropical-only derivatives are
    // slightly incorrect, especially when a planet is at a station.
    const lPlus = normalizeDeg(getGeoEcliptic(body, tPlus).elon - appAyaPlus);
    const lMinus = normalizeDeg(getGeoEcliptic(body, tMinus).elon - appAyaMinus);
    const speed = normalizeSignedDeg(lPlus - lMinus) / (2 * dt);
    const isRetrograde = speed < 0;
    return { speed, isRetrograde };
  };

  // 1. Compute 7 Physical Grahas
  const bodies = [
    { id: 'sun', name: 'Sun', hindiName: 'सूर्य', symbol: '☉', body: Astronomy.Body.Sun },
    { id: 'moon', name: 'Moon', hindiName: 'चंद्र', symbol: '☽', body: Astronomy.Body.Moon },
    { id: 'mars', name: 'Mars', hindiName: 'मंगल', symbol: '♂', body: Astronomy.Body.Mars },
    { id: 'mercury', name: 'Mercury', hindiName: 'बुध', symbol: '☿', body: Astronomy.Body.Mercury },
    { id: 'jupiter', name: 'Jupiter', hindiName: 'गुरु', symbol: '♃', body: Astronomy.Body.Jupiter },
    { id: 'venus', name: 'Venus', hindiName: 'शुक्र', symbol: '♀', body: Astronomy.Body.Venus },
    { id: 'saturn', name: 'Saturn', hindiName: 'शनि', symbol: '♄', body: Astronomy.Body.Saturn }
  ];

  const physicalPositions = bodies.map(b => {
    const geo = getGeoEcliptic(b.body, astroTime);
    // Keep natal Moon and the standalone panchang accessor in the same
    // apparent-tropical -> selected-mean-ayanamsha + nutation frame.
    const siderealLong = b.id === 'moon'
      ? siderealMoonFromApparentTropical(geo.elon, ayanamsha, nutationLonDeg)
      : normalizeDeg(geo.elon - apparentAyanamsha);
    const { speed, isRetrograde } = computeSpeedAndRetro(b.body);
    return {
      id: b.id,
      name: b.name,
      hindiName: b.hindiName,
      symbol: b.symbol,
      long: siderealLong,
      tropicalLong: geo.elon,
      lat: geo.elat,
      speed,
      isRetrograde
    };
  });

  // 2. Mean Node is in the mean equinox-of-date frame, while the osculating
  // True Node above is in the true ecliptic/equinox-of-date frame.
  const nodes = getLunarNodes(astroTime, nodeMode);
  const nodeAyanamsha = nodeMode === 'True' ? apparentAyanamsha : ayanamsha;
  const nodeAyanamshaSpeed = nodeMode === 'True' ? apparentAyanamshaSpeed : meanAyanamshaSpeed;
  const siderealRahu = normalizeDeg(nodes.rahuTrop - nodeAyanamsha);
  const siderealKetu = normalizeDeg(nodes.ketuTrop - nodeAyanamsha);

  const allRawPlanets = [
    ...physicalPositions,
    {
      id: 'rahu',
      name: 'Rahu',
      hindiName: 'राहु',
      symbol: '☊',
      long: siderealRahu,
      tropicalLong: nodes.rahuTrop,
      lat: 0,
      speed: nodes.speed - nodeAyanamshaSpeed,
      isRetrograde: nodes.speed - nodeAyanamshaSpeed < 0
    },
    {
      id: 'ketu',
      name: 'Ketu',
      hindiName: 'केतु',
      symbol: '☋',
      long: siderealKetu,
      tropicalLong: nodes.ketuTrop,
      lat: 0,
      speed: nodes.speed - nodeAyanamshaSpeed,
      isRetrograde: nodes.speed - nodeAyanamshaSpeed < 0
    }
  ];

  // 3. Compute Sidereal Ascendant (Lagna) and Midheaven (MC) using GAST and True Obliquity of Date
  const gastHours = Astronomy.SiderealTime(astroTime);
  const gastDeg = (gastHours * 15) % 360;
  const ramc = normalizeDeg(gastDeg + lon);

  const tropAsc = calculateAscendant(ramc, lat, eps);
  const siderealAsc = normalizeDeg(tropAsc - apparentAyanamsha);
  const ascSignIdx = Math.floor(siderealAsc / 30);
  const ascSign = ZODIAC_SIGNS[ascSignIdx];
  const ascNakIdx = getExactLongitudeSector(siderealAsc, 27);

  const ascendant: HouseCusp = {
    houseNumber: 1,
    longitude: siderealAsc,
    signIndex: ascSignIdx,
    signName: ascSign.name,
    signHindiName: ascSign.hindiName,
    degreeInSign: siderealAsc % 30,
    degFormatted: formatDMS(siderealAsc % 30),
    nakshatraName: NAKSHATRAS[ascNakIdx].hindiName,
    signLord: ascSign.lord
  };

  const tropMC = calculateMidheaven(ramc, eps);
  const siderealMC = normalizeDeg(tropMC - apparentAyanamsha);
  const mcSignIdx = Math.floor(siderealMC / 30);
  const mcSign = ZODIAC_SIGNS[mcSignIdx];
  const mcNakIdx = getExactLongitudeSector(siderealMC, 27);

  const midheaven: HouseCusp = {
    houseNumber: 10,
    longitude: siderealMC,
    signIndex: mcSignIdx,
    signName: mcSign.name,
    signHindiName: mcSign.hindiName,
    degreeInSign: siderealMC % 30,
    degFormatted: formatDMS(siderealMC % 30),
    nakshatraName: NAKSHATRAS[mcNakIdx].hindiName,
    signLord: mcSign.lord
  };

  // 4. Calculate 12 Houses based on selected House System
  const houses = calculateHouseCusps(
    siderealAsc,
    siderealMC,
    ramc,
    lat,
    eps,
    apparentAyanamsha,
    effectiveHouseSystem
  );

  // 5. Evaluate Combustion and Dignity for each planet
  const sunLong = allRawPlanets.find(p => p.id === 'sun')!.long;
  const circumpolarHouseFallbacks:string[]=[];

  const planets: PlanetPosition[] = allRawPlanets.map(p => {
    const signIdx = Math.floor(p.long / 30);
    const degInSign = p.long % 30;
    const nakPadaSector = getExactLongitudeSector(p.long, 108);
    const nakIdx = Math.floor(nakPadaSector / 4);
    const nakPada = nakPadaSector % 4 + 1;
    const nak = NAKSHATRAS[nakIdx];
    const sign = ZODIAC_SIGNS[signIdx];

    // Placidus is a 3-D semi-arc partition: planetary ecliptic LATITUDE
    // changes the house, even when longitude lies between the same two
    // ecliptic house cusps. The pure spherical calculation is independently
    // checked against Swiss swe_house_pos in a separate development fixture.
    const true3D = effectiveHouseSystem === 'Placidus'
      ? calculatePlacidus3DHousePosition(ramc,validLat,eps,p.tropicalLong,p.lat)
      : null;
    const houseNum = true3D?.house ?? getPlanetHouseFromCusps(p.long,houses);
    if(effectiveHouseSystem==='Placidus' && (true3D?.polarExtension || !true3D))
      circumpolarHouseFallbacks.push(p.id);

    // Combustion check
    const { isCombust, limit, angularDist } = checkPlanetaryCombustion(
      p.id,
      p.long,
      sunLong,
      p.isRetrograde
    );

    // Dignity evaluation according to Parashari principles
    const { dignity, dignityHindi } = evaluatePlanetaryDignity(
      p.id,
      signIdx,
      degInSign,
      sign.lord
    );

    return {
      id: p.id,
      name: p.name,
      hindiName: p.hindiName,
      symbol: p.symbol,
      longitude: p.long,
      latitude: p.lat,
      speed: Number(p.speed.toFixed(5)),
      speedKalaVikala: formatSpeedKalaVikala(p.speed),
      isRetrograde: p.isRetrograde,
      isCombust,
      combustionLimit: limit,
      angularDistanceToSun: Number(angularDist.toFixed(2)),
      signIndex: signIdx,
      signName: sign.name,
      signHindiName: sign.hindiName,
      degreeInSign: degInSign,
      degFormatted: formatDMS(degInSign),
      nakshatraIndex: nakIdx,
      nakshatraName: nak.name,
      nakshatraHindiName: nak.hindiName,
      nakshatraLord: nak.lord,
      pada: nakPada,
      house: houseNum,
      ...(true3D ? {house3DPosition: true3D.fractionalHouse} : {}),
      housePositionMethod: true3D ? (true3D.polarExtension ? 'Placidus3DPolar' : 'Placidus3D')
        : effectiveHouseSystem === 'Placidus' ? 'CircumpolarFallback' : 'LongitudeCusps',
      dignity,
      dignityHindi
    };
  });

  // At a nakshatra cusp even a small position/time difference can change the
  // birth-lord for BOTH Vimshottari and Yogini. This is a review warning,
  // not a claim of Swiss parity or an ephemeris error bound.
  const natalMoonForBoundaryAudit = planets.find(p => p.id === 'moon');
  const moonNakshatraBoundaryAudit = natalMoonForBoundaryAudit
    ? assessMoonNakshatraBoundary(natalMoonForBoundaryAudit.longitude, natalMoonForBoundaryAudit.speed)
    : null;
  const moonPadaBoundaryAudit = natalMoonForBoundaryAudit
    ? assessMoonPadaBoundary(natalMoonForBoundaryAudit.longitude, natalMoonForBoundaryAudit.speed)
    : null;

    return {
      planets,
      ascendant,
      midheaven,
      houses,
      ayanamsha,
      ayanamshaValue: ayanamsha,
      ayanamshaName: ({
        Lahiri: 'Lahiri (Chitra Paksha)',
        Raman: 'Raman (B. V. Raman)',
        KP: 'KP (Krishnamurti — compatibility)',
        KP_New: 'KP New (VP291)',
        KP_Old: 'KP Old (1900 table)'
      } as Record<AyanamshaSystemChoice,string>)[ayanamshaChoice],
      julianDay: Number(jd.toFixed(5)),
      calculationDate: date,
      coordinateSystem: 'Geocentric Apparent Sidereal',
      ephemerisEngine: 'Astronomy Engine (approx. 1 arcminute upstream target; ayanamsha/node models separate)',
      houseSystem: effectiveHouseSystem,
      requestedHouseSystem: houseSystemChoice,
      calculationWarnings: [
        ...(moonNakshatraBoundaryAudit?.withinThreshold
          ? [`जन्म के चंद्रमा की स्थिति नक्षत्र-संधि से केवल ${moonNakshatraBoundaryAudit.distanceArcSeconds.toFixed(2)} विकला (आर्क-सेकंड) दूर है। जन्म-समय, समय-क्षेत्र, चयनित अयनांश और स्वतंत्र ग्रहगणना की पुष्टि करें; छोटे अंतर से विंशोत्तरी/योगिनी की प्रारंभिक दशा बदल सकती है।`]
          : []),
        ...(moonPadaBoundaryAudit?.withinThreshold && !moonNakshatraBoundaryAudit?.withinThreshold
          ? [`जन्म-चंद्रमा का चरण (पाद) बदलने की सीमा केवल ${moonPadaBoundaryAudit.distanceArcSeconds.toFixed(2)} विकला (आर्क-सेकंड) दूर है। जन्म-समय तथा चुने हुए अयनांश की पुष्टि करें; नक्षत्र बदले बिना भी चरण बदल सकता है।`]
          : []),
        ...(validDate.getUTCFullYear() < 1600 || validDate.getUTCFullYear() > 2100
          ? ['इस जन्म-वर्ष के लिए अयनांश का Swiss-संगत बहुपद 1600–2100 की सत्यापित सीमा से बाहर है; प्रदर्शित अयनांश अनुमानित विस्तार है।'] : []),
        ...(effectiveHouseSystem === 'Placidus' && Math.abs(validLat) >= 65
          ? ['ध्रुववृत्त के निकट Placidus भाव-संधियों में स्वतंत्र Swiss Ephemeris तुलना का अंतर शेष है; इन भाव-संधियों को पूर्णतः सत्यापित न मानें।'] : []),
        ...(effectiveHouseSystem !== houseSystemChoice
          ? ['ध्रुवीय अक्षांश पर Placidus गणना उपलब्ध नहीं है; Swiss Ephemeris की भाँति Porphyry भाव दिखाए गए हैं।'] : []),
        ...(circumpolarHouseFallbacks.length
          ? [`परिध्रुवीय ग्रह (${circumpolarHouseFallbacks.join(', ')}) का नियमित उदय-अस्त चाप अपरिभाषित है; इनका 3-D Placidus भाव Swiss-संगत Otto Ludwig ध्रुवीय परंपरा से निकाला गया है।`] : [])
      ],
      nodeMode
    };
  });
}

/**
 * Calculates complete authentic Daily Panchang details for given date & coordinates
 * Computes exact Sunrise & Sunset with atmospheric refraction and True Tithi/Nakshatra/Yoga/Karana at local sunrise.
 * Fully eliminates hardcoded IST assumptions and device-timezone conversion bugs.
 */
export function calculateDailyPanchang(
  dateInput: Date | string,
  lat: number,
  lon: number,
  timezoneOffset?: number | string,
  timezoneId?: string,
  observerElevationMeters?: number
): PanchangInfo {
  const { lat: validLat, lon: validLon, safeObserverLat } = ensureValidCoordinates(
    lat,
    lon,
    'calculateDailyPanchang'
  );

  // If timezoneOffset is passed as string, treat it as timezoneId
  if (typeof timezoneOffset === 'string') {
    timezoneId = timezoneOffset.trim() || undefined;
    timezoneOffset = undefined;
  } else if (typeof timezoneOffset === 'number') {
    if (!Number.isFinite(timezoneOffset) || timezoneOffset < -14 || timezoneOffset > 14) {
      throw new Error(`calculateDailyPanchang: अमान्य समय-क्षेत्र ऑफसेट (${String(timezoneOffset)}) — यह -14 से +14 घंटे के मध्य होना चाहिए।`);
    }
  }
  if (typeof timezoneId === 'string') {
    timezoneId = timezoneId.trim() || undefined;
  }

  // Validate dateInput before creating cache key
  let normalizedDateInput: Date | string;
  if (typeof dateInput === 'string') {
    const clean = dateInput.trim().split('T')[0].trim();
    if (!clean) {
      throw new Error('calculateDailyPanchang: कृपया मान्य दिनांक प्रदान करें (Empty date string)।');
    }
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
      throw new Error(`calculateDailyPanchang: अमान्य दिनांक प्रारूप "${dateInput}" — कृपया YYYY-MM-DD प्रारूप का उपयोग करें।`);
    }
    const checkD = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    if (y >= 0 && y < 100) checkD.setUTCFullYear(y);
    if (
      !Number.isInteger(y) ||
      y < 1 ||
      y > 9999 ||
      !Number.isInteger(m) ||
      m < 1 ||
      m > 12 ||
      !Number.isInteger(d) ||
      d < 1 ||
      d > 31 ||
      Number.isNaN(checkD.getTime()) ||
      checkD.getUTCFullYear() !== y ||
      checkD.getUTCMonth() + 1 !== m ||
      checkD.getUTCDate() !== d
    ) {
      throw new Error(`calculateDailyPanchang: अमान्य कैलेंडर दिनांक "${dateInput}"।`);
    }
    normalizedDateInput = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  } else if (dateInput instanceof Date) {
    if (Number.isNaN(dateInput.getTime())) {
      throw new Error('calculateDailyPanchang: अमान्य दिनांक ऑब्जेक्ट (Invalid Date: NaN)।');
    }
    normalizedDateInput = dateInput;
  } else {
    throw new Error('calculateDailyPanchang: दिनांक इनपुट आवश्यक है (Date or YYYY-MM-DD string required)।');
  }

  const observerElevation = resolveObserverElevationMeters(observerElevationMeters);
  const panchangCacheKey = createDailyPanchangCacheKey(
    normalizedDateInput,
    validLat,
    validLon,
    timezoneOffset,
    timezoneId,
    observerElevationMeters
  );

  return getOrComputeDailyPanchang(panchangCacheKey, () => {
  // 1. Determine local calendar year, month, day safely without browser timezone shifts
  let targetYear: number;
  let targetMonth: number;
  let targetDay: number;

  if (typeof normalizedDateInput === 'string') {
    const parts = normalizedDateInput.split('-').map(Number);
    targetYear = parts[0];
    targetMonth = parts[1] || 1;
    targetDay = parts[2] || 1;
  } else {
    // If Date object passed, extract target date in the specified timezone
    if (timezoneId) {
      try {
        const dtf = new Intl.DateTimeFormat('en-US', {
          timeZone: timezoneId,
          year: 'numeric',
          month: 'numeric',
          day: 'numeric'
        });
        const parts = dtf.formatToParts(normalizedDateInput);
        targetYear = parseInt(parts.find(p => p.type === 'year')!.value, 10);
        targetMonth = parseInt(parts.find(p => p.type === 'month')!.value, 10);
        targetDay = parseInt(parts.find(p => p.type === 'day')!.value, 10);
      } catch {
        targetYear = normalizedDateInput.getUTCFullYear();
        targetMonth = normalizedDateInput.getUTCMonth() + 1;
        targetDay = normalizedDateInput.getUTCDate();
      }
    } else {
      const offsetHours = timezoneOffset ?? (validLon / 15);
      const localD = new Date(normalizedDateInput.getTime() + offsetHours * 3600000);
      targetYear = localD.getUTCFullYear();
      targetMonth = localD.getUTCMonth() + 1;
      targetDay = localD.getUTCDate();
    }
  }

  // 2. Resolve effective timezone offset
  let effectiveTzOffset = timezoneOffset;
  const refDateForTz = typeof normalizedDateInput === 'string'
    ? new Date(Date.UTC(targetYear, targetMonth - 1, targetDay, 12, 0, 0))
    : normalizedDateInput;

  if (effectiveTzOffset === undefined && timezoneId) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId,
        timeZoneName: 'longOffset',
        year: 'numeric'
      });
      const parts = dtf.formatToParts(refDateForTz);
      const tzPart = parts.find(p => p.type === 'timeZoneName')?.value;
      if (tzPart) {
        if (tzPart === 'GMT' || tzPart === 'UTC') {
          effectiveTzOffset = 0;
        } else {
          const match = tzPart.match(/(?:GMT|UTC)?([+-])(\d{1,2}):?(\d{2})?/i);
          if (match) {
            const sign = match[1] === '-' ? -1 : 1;
            const hours = parseInt(match[2], 10);
            const minutes = match[3] ? parseInt(match[3], 10) : 0;
            effectiveTzOffset = sign * (hours + minutes / 60);
          }
        }
      }
    } catch {
      // Fall through
    }
  }
  if (effectiveTzOffset === undefined || !Number.isFinite(effectiveTzOffset)) {
    effectiveTzOffset = Math.round((validLon / 15) * 2) / 2;
  }

  // 3. True IANA local-day boundaries. On DST dates a civil day may be
  // 23/25 hours; a fixed 24h addition or UTC-noon offset guess is incorrect.
  const localCivilDayStartUtc = (year: number, month: number, day: number): number => {
    if (timezoneId) return resolveLocalCivilDayStartUtc(year, month, day, timezoneId);
    const utcMidnight = new Date(0); // Date.UTC(0..99) would interpret years as 1900..1999.
    utcMidnight.setUTCFullYear(year, month - 1, day);
    utcMidnight.setUTCHours(0, 0, 0, 0);
    return utcMidnight.getTime() - effectiveTzOffset * 3600000;
  };
  const localMidnightUtcMs = localCivilDayStartUtc(targetYear, targetMonth, targetDay);
  const tomorrowCivilDate = adjacentCivilDate(targetYear, targetMonth, targetDay, 1);
  const nextDayMidnightMs = localCivilDayStartUtc(
    tomorrowCivilDate.year, tomorrowCivilDate.month, tomorrowCivilDate.day
  );

  const startOfDay = new Date(localMidnightUtcMs);
  const t0 = new Astronomy.AstroTime(startOfDay);
  // Keep the sea-level baseline unless the caller explicitly supplies height.
  // Height is elevation above sea level, not horizon dip/terrain obstruction.
  const observer = new Astronomy.Observer(safeObserverLat, validLon, observerElevation.meters);

  // 4. Astronomical Sunrise, Sunset, Solar Noon using atmospheric refraction
  const sunriseCandidate = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, t0, 1.2);
  const sunsetCandidate = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, t0, 1.2);
  // A search extending beyond midnight can find tomorrow's solar event. Such
  // a result must not be silently treated as today's local sunrise/sunset.
  const onRequestedDay = (momentMs: number) => isEventOnLocalCivilDate(
    momentMs, targetYear, targetMonth, targetDay, timezoneId, effectiveTzOffset
  );
  const sunriseEvent = sunriseCandidate && onRequestedDay(sunriseCandidate.date.getTime()) ? sunriseCandidate : null;
  // Phase377: keep visible upper-limb sunrise for existing daily panchang,
  // but compute a separate Hindu sunrise for JANMA VĀRA/ISHTAKĀLA.
  // Swiss SE_BIT_HINDU_RISING uses geocentric solar centre, no refraction.
  // Astronomy.SearchAltitude uses the true topocentric centre at 0° (no
  // refraction): solar parallax gives a sub-second-level definitional gap.
  // This is deliberately not an alias for SearchRiseSet's upper-limb event.
  const hinduSunriseCandidate = Astronomy.SearchAltitude(
    Astronomy.Body.Sun, observer, 1, t0, 1.2, 0
  );
  const hinduSunriseEvent = hinduSunriseCandidate && onRequestedDay(hinduSunriseCandidate.date.getTime())
    ? hinduSunriseCandidate : null;
  const hinduPreviousDate = adjacentCivilDate(targetYear, targetMonth, targetDay, -1);
  const hinduPrevSearchStart = hinduSunriseEvent
    ? hinduSunriseEvent.date.getTime() - 12 * 3600000
    : localMidnightUtcMs - 12 * 3600000;
  const hinduPreviousCandidate = Astronomy.SearchAltitude(
    Astronomy.Body.Sun, observer, 1,
    new Astronomy.AstroTime(new Date(hinduPrevSearchStart)), -1.2, 0
  );
  const hinduPrevSunriseEvent = hinduPreviousCandidate && isEventOnLocalCivilDate(
    hinduPreviousCandidate.date.getTime(),
    hinduPreviousDate.year, hinduPreviousDate.month, hinduPreviousDate.day,
    timezoneId, effectiveTzOffset
  ) ? hinduPreviousCandidate : null;
  const sunsetEvent = sunsetCandidate && onRequestedDay(sunsetCandidate.date.getTime()) ? sunsetCandidate : null;
  const solarNoonEvent = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, t0);

  // Check polar condition if sunrise is null
  let isPolarDay = false;
  let isPolarNight = false;
  if (!sunriseEvent) {
    const noonAlt = solarNoonEvent ? solarNoonEvent.hor.altitude : 0;
    if (noonAlt > 0) isPolarDay = true;
    else isPolarNight = true;
  }

  // Vedic Standard: Calculate day's planetary positions and Udaya Tithi at Sunrise (or solar noon if polar)
  const calcMoment = sunriseEvent
    ? sunriseEvent.date
    : (solarNoonEvent ? solarNoonEvent.time.date : new Date(localMidnightUtcMs + 6 * 3600000));

  // Next Sunrise for Hindu day boundary and Kshaya/Vriddhi determination
  const nextSearchT = sunriseEvent
    ? new Astronomy.AstroTime(new Date(sunriseEvent.date.getTime() + 14 * 3600000))
    : new Astronomy.AstroTime(new Date(nextDayMidnightMs));
  const nextSunriseCandidate = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, nextSearchT, 1.2);
  const nextLocalDate = adjacentCivilDate(targetYear, targetMonth, targetDay, 1);
  const nextSunriseEvent = nextSunriseCandidate && isEventOnLocalCivilDate(
    nextSunriseCandidate.date.getTime(), nextLocalDate.year, nextLocalDate.month, nextLocalDate.day,
    timezoneId, effectiveTzOffset
  ) ? nextSunriseCandidate : null;
  // This is only a computational placeholder for legacy lunar-day loops.
  // Phase375 flags below prevent it being used as verified Ishtakala.
  const nextSunriseDate = nextSunriseEvent ? nextSunriseEvent.date : new Date(localMidnightUtcMs + 30 * 3600000);

  // Previous Sunrise and Previous Sunset for Start Time bracketing and Hindu day boundary
  const prevSearchT = sunriseEvent
    ? new Astronomy.AstroTime(new Date(sunriseEvent.date.getTime() - 12 * 3600000))
    : new Astronomy.AstroTime(new Date(localMidnightUtcMs - 12 * 3600000));
  const previousSunriseCandidate = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, prevSearchT, -1.2);
  const previousLocalDate = adjacentCivilDate(targetYear, targetMonth, targetDay, -1);
  const prevSunriseEvent = previousSunriseCandidate && isEventOnLocalCivilDate(
    previousSunriseCandidate.date.getTime(), previousLocalDate.year, previousLocalDate.month, previousLocalDate.day,
    timezoneId, effectiveTzOffset
  ) ? previousSunriseCandidate : null;
  const prevSunriseDate = prevSunriseEvent ? prevSunriseEvent.date : new Date(localMidnightUtcMs - 18 * 3600000);
  const prevSunsetEvent = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, t0, -1.2);
  const prevSunsetDate = prevSunsetEvent ? prevSunsetEvent.date : new Date(localMidnightUtcMs - 6 * 3600000);

  // Planetary positions at local Sunrise
  const { planets, ayanamsha } = calculateVedicPlanets(calcMoment, lat, lon);
  const sun = planets.find(p => p.id === 'sun')!;
  const moon = planets.find(p => p.id === 'moon')!;
  const jupiter = planets.find(p => p.id === 'jupiter');

  // 1. Tithi = (Moon - Sun) / 12 deg
  const diffLong = normalizeDeg(moon.longitude - sun.longitude);
  const tithiIndex = Math.floor(diffLong / 12); // 0 to 29
  const tithiNumber = tithiIndex + 1;
  const tithiFraction = (diffLong % 12) / 12;
  const isShukla = tithiNumber <= 15;

  // Exact Root-finding for Tithi boundary crossing
  const nextTithiBoundaryDeg = ((tithiIndex + 1) * 12) % 360;
  const prevTithiBoundaryDeg = (tithiIndex * 12) % 360;
  const tithiEndDate = findTithiCrossing(calcMoment, nextTithiBoundaryDeg, true);
  const tithiStartDate = findTithiCrossing(calcMoment, prevTithiBoundaryDeg, false);
  const tithiDurationMs = tithiEndDate.getTime() - tithiStartDate.getTime();
  const tithiDurationHrs = tithiDurationMs / 3600000;

  // Next Tithi & its end time
  const nextTithiIdx = (tithiIndex + 1) % 30;
  const nextTithiEndDate = findTithiCrossing(tithiEndDate, ((nextTithiIdx + 1) * 12) % 360, true);

  // Kshaya and Vriddhi Tithi detection using previous and next sunrise
  const tithiAtNextSunrise = Math.floor(getMoonSunDifference(nextSunriseDate) / 12);
  const tithiAtPrevSunrise = Math.floor(getMoonSunDifference(prevSunriseDate) / 12);
  const isSecondDayOfVriddhi = tithiAtPrevSunrise === tithiIndex;
  const isVriddhiTithi = (tithiAtNextSunrise === tithiIndex) || isSecondDayOfVriddhi;
  const isKshayaTithi = tithiAtNextSunrise === ((tithiIndex + 2) % 30);

  // 2. Vara (Hindu Weekday based on local Sunrise to next local Sunrise)
  const civilDayOfWeek = new Date(Date.UTC(targetYear, targetMonth - 1, targetDay)).getUTCDay();
  const isBeforeSunrise = (dateInput instanceof Date) && Boolean(
    hinduSunriseEvent && dateInput.getTime() < hinduSunriseEvent.date.getTime()
  );
  const hinduDayOfWeek = isBeforeSunrise ? (civilDayOfWeek + 6) % 7 : civilDayOfWeek;
  const VARA_NAMES = [
    { name: 'Ravivara', hindiName: 'रविवार', ruler: 'Sun' },
    { name: 'Somavara', hindiName: 'सोमवार', ruler: 'Moon' },
    { name: 'Mangalavara', hindiName: 'मंगलवार', ruler: 'Mars' },
    { name: 'Budhavara', hindiName: 'बुधवार', ruler: 'Mercury' },
    { name: 'Guruvara', hindiName: 'गुरुवार', ruler: 'Jupiter' },
    { name: 'Shukravara', hindiName: 'शुक्रवार', ruler: 'Venus' },
    { name: 'Shanivara', hindiName: 'शनिवार', ruler: 'Saturn' }
  ];

  // 3. Nakshatra = Moon sidereal longitude / 13° 20'
  const nakSpan = 360 / 27;
  const nakIndex = getExactLongitudeSector(moon.longitude, 27);
  const nakFraction = Math.max(0, Math.min(1, (moon.longitude - nakIndex * nakSpan) / nakSpan));
  const nakPada = getExactLongitudeSector(moon.longitude, 108) % 4 + 1;
  const nakshatra = NAKSHATRAS[nakIndex];

  // Exact Root-finding for Nakshatra boundary crossing
  const nextNakBoundaryDeg = ((nakIndex + 1) * nakSpan) % 360;
  const prevNakBoundaryDeg = (nakIndex * nakSpan) % 360;
  const nakEndDate = findNakshatraCrossing(calcMoment, nextNakBoundaryDeg, true, 'Lahiri');
  const nakStartDate = findNakshatraCrossing(calcMoment, prevNakBoundaryDeg, false, 'Lahiri');
  const nakDurationMs = nakEndDate.getTime() - nakStartDate.getTime();
  const nakDurationHrs = nakDurationMs / 3600000;

  // Kshaya & Vriddhi Nakshatra
  const nakAtNextSunrise = getExactLongitudeSector(getSiderealMoonLongitude(nextSunriseDate, 'Lahiri'), 27);
  const nakAtPrevSunrise = getExactLongitudeSector(getSiderealMoonLongitude(prevSunriseDate, 'Lahiri'), 27);
  const isVriddhiNak = (nakAtNextSunrise === nakIndex) || (nakAtPrevSunrise === nakIndex);
  const isKshayaNak = nakAtNextSunrise === ((nakIndex + 2) % 27);
  const nextNakIdx = (nakIndex + 1) % 27;
  const nextNakEndDate = findNakshatraCrossing(nakEndDate,
    ((nextNakIdx + 1) * nakSpan) % 360, true, 'Lahiri');
  const nextNakDurationHrs = (nextNakEndDate.getTime() - nakEndDate.getTime()) / 3600000;

  // 4. Yoga = (Sun + Moon) / 13° 20'
  const yogaLong = normalizeDeg(sun.longitude + moon.longitude);
  const yogaIndex = Math.floor(yogaLong / nakSpan);
  const yogaInfo = YOGA_NAMES[yogaIndex % 27];

  // Exact Root-finding for Yoga boundary crossing
  const nextYogaBoundaryDeg = ((yogaIndex + 1) * nakSpan) % 360;
  const prevYogaBoundaryDeg = (yogaIndex * nakSpan) % 360;
  const yogaEndDate = findYogaCrossing(calcMoment, nextYogaBoundaryDeg, true, 'Lahiri');
  const yogaStartDate = findYogaCrossing(calcMoment, prevYogaBoundaryDeg, false, 'Lahiri');
  const yogaDurationMs = yogaEndDate.getTime() - yogaStartDate.getTime();
  const yogaDurationHrs = yogaDurationMs / 3600000;
  const yogaAtNextSunrise = Math.floor(getSiderealSunMoonSum(nextSunriseDate, 'Lahiri') / nakSpan);
  const isVriddhiYoga = yogaAtNextSunrise === yogaIndex;
  const isKshayaYoga = yogaAtNextSunrise === ((yogaIndex + 2) % 27);
  const nextYogaIdx = (yogaIndex + 1) % 27;

  // 5. Karana = Tithi / 2 (6 deg each)
  const karanaIndex = Math.floor(diffLong / 6);
  let karanaInfo = KARANA_NAMES[0];
  if (karanaIndex === 0) {
    karanaInfo = KARANA_NAMES[10]; // Kimstughna
  } else if (karanaIndex >= 57) {
    if (karanaIndex === 57) karanaInfo = KARANA_NAMES[7]; // Shakuni
    else if (karanaIndex === 58) karanaInfo = KARANA_NAMES[8]; // Chatushpada
    else karanaInfo = KARANA_NAMES[9]; // Naga
  } else {
    karanaInfo = KARANA_NAMES[(karanaIndex - 1) % 7];
  }

  // Exact Root-finding for 1st Karana boundary crossing
  const nextKaranaBoundaryDeg = ((karanaIndex + 1) * 6) % 360;
  const prevKaranaBoundaryDeg = (karanaIndex * 6) % 360;
  const karanaEndDate = findKaranaCrossing(calcMoment, nextKaranaBoundaryDeg, true);
  const karanaStartDate = findKaranaCrossing(calcMoment, prevKaranaBoundaryDeg, false);
  const karanaDurationMs = karanaEndDate.getTime() - karanaStartDate.getTime();

  // Second Karana of the day
  const secondKaranaIdx = (karanaIndex + 1) % 60;
  let secondKaranaInfo = KARANA_NAMES[0];
  if (secondKaranaIdx === 0) secondKaranaInfo = KARANA_NAMES[10];
  else if (secondKaranaIdx >= 57) {
    if (secondKaranaIdx === 57) secondKaranaInfo = KARANA_NAMES[7];
    else if (secondKaranaIdx === 58) secondKaranaInfo = KARANA_NAMES[8];
    else secondKaranaInfo = KARANA_NAMES[9];
  } else {
    secondKaranaInfo = KARANA_NAMES[(secondKaranaIdx - 1) % 7];
  }
  const nextSecondKaranaBoundaryDeg = ((secondKaranaIdx + 1) * 6) % 360;
  const secondKaranaEndDate = findKaranaCrossing(karanaEndDate, nextSecondKaranaBoundaryDeg, true);
  // A Karana can end minutes after sunrise. Then the second ends before
  // sunset, and a third Karana (possibly Vishti) begins on the same date.
  const thirdKaranaIdx = (karanaIndex + 2) % 60;
  let thirdKaranaInfo = KARANA_NAMES[0];
  if (thirdKaranaIdx === 0) thirdKaranaInfo = KARANA_NAMES[10];
  else if (thirdKaranaIdx >= 57) {
    if (thirdKaranaIdx === 57) thirdKaranaInfo = KARANA_NAMES[7];
    else if (thirdKaranaIdx === 58) thirdKaranaInfo = KARANA_NAMES[8];
    else thirdKaranaInfo = KARANA_NAMES[9];
  } else {
    thirdKaranaInfo = KARANA_NAMES[(thirdKaranaIdx - 1) % 7];
  }
  const thirdKaranaEndDate = findKaranaCrossing(secondKaranaEndDate,
    ((thirdKaranaIdx + 1) * 6) % 360, true);

  // Time formatting helper with local timezone & +1 दिन indicator
  const fmtTime = (utcDate: Date | null, fallbackDecHours: number = 12) => {
    return formatLocalTimeWithDayOffset(utcDate, localMidnightUtcMs, effectiveTzOffset, timezoneId, `${fallbackDecHours}:00`);
  };

  const fmtDuration = (hrs: number) => {
    const h = Math.floor(hrs);
    const m = Math.round((hrs - h) * 60);
    return `${h} घंटे ${m} मिनट`;
  };

  const sunriseStr = sunriseEvent ? fmtTime(sunriseEvent.date) : (isPolarDay ? 'ध्रुवीय दिन (सूर्यास्त रहित)' : 'ध्रुवीय रात्रि');
  const sunsetStr = sunsetEvent ? fmtTime(sunsetEvent.date) : (isPolarDay ? 'ध्रुवीय दिन' : 'ध्रुवीय रात्रि');
  const solarNoonStr = solarNoonEvent ? fmtTime(solarNoonEvent.time.date) : 'मध्याह्न 12:00 PM';

  // Panchang lunar events use the *topocentric geometric lunar centre at altitude 0°*.
  // This is distinct from physical first/last visibility of the upper limb with
  // atmospheric refraction (Astronomy.SearchRiseSet). Swiss Ephemeris with
  // SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION independently reproduces these
  // events. Drik's Delhi 6–9 Nov 2026 published lunar timings agree with this
  // convention within minute rounding. Never substitute an event outside the
  // Hindu savana day [sunrise, next sunrise): some days have NO moonrise.
  // https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md#searchaltitude
  const savanaStartAstro = new Astronomy.AstroTime(calcMoment);
  const lunarEvent = (direction: 1 | -1) => {
    const event = Astronomy.SearchAltitude(Astronomy.Body.Moon, observer, direction, savanaStartAstro, 1.1, 0);
    return event && event.date.getTime() < nextSunriseDate.getTime() ? event : null;
  };
  const moonriseEvent = lunarEvent(1);
  const moonsetEvent = lunarEvent(-1);

  // Evening/Night Moonrise specifically between 2 hours before Sunset and Next Sunrise (for Chandrodaya Vrats)
  const sunsetMs = sunsetEvent ? sunsetEvent.date.getTime() : (localMidnightUtcMs + 18 * 3600000);
  const sunriseMs = sunriseEvent ? sunriseEvent.date.getTime() : (localMidnightUtcMs + 6 * 3600000);
  const nextSunriseMs = nextSunriseDate.getTime();
  const eveningSearchAstro = new Astronomy.AstroTime(new Date(sunsetMs - 2 * 3600000));
  const eveningMoonriseEvent = Astronomy.SearchAltitude(Astronomy.Body.Moon, observer, 1, eveningSearchAstro, 0.75, 0);
  const eveningMoonriseMs = (eveningMoonriseEvent && eveningMoonriseEvent.date.getTime() <= nextSunriseMs)
    ? eveningMoonriseEvent.date.getTime()
    : null;

  // Display to nearest minute; keep exact event milliseconds separately.
  const fmtLunarEvent = (event: Astronomy.AstroTime | null) =>
    event ? fmtTime(new Date(Math.round(event.date.getTime() / 60000) * 60000)) : null;
  const moonriseStr = fmtLunarEvent(moonriseEvent) ?? 'चन्द्रोदय नहीं';
  const moonsetStr = fmtLunarEvent(moonsetEvent) ?? 'चन्द्रास्त नहीं';

  // Day & Night Durations (दिनमान व रात्रिमान) & Dharmashastra Kala-Vibhaga
  let dayDurationStr = '--';
  let nightDurationStr = '--';
  const dayMs = Math.max(3600000, sunsetMs - sunriseMs);
  const nightMs = Math.max(3600000, nextSunriseMs - sunsetMs);
  if (sunriseEvent && sunsetEvent) {
    if (sunsetMs > sunriseMs) dayDurationStr = fmtDuration(dayMs / 3600000);
    if (nextSunriseEvent && nextSunriseMs > sunsetMs) {
      nightDurationStr = fmtDuration(nightMs / 3600000);
    }
  }
  const dinamanaGp = msToGhatiPala(dayMs);
  const ratrimanaGp = msToGhatiPala(nightMs);

  // Nakshatra Bhoga (कुल भोग, भुक्त एवं भोग्य in घटी-पल at local sunrise)
  const nakTotalBhogaGp = msToGhatiPala(nakDurationMs);
  const nakElapsedAtSunriseMs = Math.max(0, Math.min(nakDurationMs, calcMoment.getTime() - nakStartDate.getTime()));
  const nakBhuktaGp = msToGhatiPala(nakElapsedAtSunriseMs);
  const nakBhogyaPalas = Math.max(0, nakTotalBhogaGp.totalPalas - nakBhuktaGp.totalPalas);
  const nakBhogyaGhati = Math.floor(nakBhogyaPalas / 60);
  const nakBhogyaPala = nakBhogyaPalas % 60;

  // 7. Amanta & Purnimanta Month Calculation with Adhika & Kshaya Masa
  const lunarMonthData = calculateLunarMonthDetails(calcMoment);

  // 8. Pure Astronomical Vikram Samvat, Shaka Samvat & Gujarati Kartikadi Samvat (No Gregorian heuristics)
  // Every Chaitradi Hindu Luni-Solar year is anchored to the solar cycle of Mesha Sankranti (0 deg Aries):
  // - In the pre-Mesha portion of Chaitra (amantaIdx === 0 && sun.longitude > 180), Mesha Sankranti is ahead.
  // - In all other cases (including post-Mesha Chaitra where sun.longitude < 30, and Vaishakha..Phalguna), Mesha Sankranti
  //   occurred `sun.longitude` degrees ago.
  const meshaSankrantiRefMs = (lunarMonthData.amantaIdx === 0 && sun.longitude > 180)
    ? (calcMoment.getTime() + ((360 - sun.longitude) / 0.9856) * 86400000)
    : (calcMoment.getTime() - (sun.longitude / 0.9856) * 86400000);
  const chaitradiStartYear = new Date(meshaSankrantiRefMs).getUTCFullYear();

  const vikramSamvat = chaitradiStartYear + 57;
  const shakaSamvat = chaitradiStartYear - 78;
  // Kartikadi (Gujarati) Vikram Samvat begins on Kartika Shukla Pratipada (amantaIdx >= 7, excluding Adhika Kartika)
  const isBeforeKartikaShukla = (lunarMonthData.amantaIdx >= 0 && lunarMonthData.amantaIdx < 7) ||
    (lunarMonthData.amantaIdx === 7 && lunarMonthData.isAdhika);
  const gujaratiVikramSamvat = vikramSamvat - (isBeforeKartikaShukla ? 1 : 0);

  // Separate Brihaspatya (North Indian 60-year Jovian cycle with Surya Siddhanta Lupta adjustment)
  // vs Shalivahana (Southern 60-year cycle), computed dynamically via calculateTraditionalSamvatsara:
  const northBrihaspatya = calculateTraditionalSamvatsara(shakaSamvat, vikramSamvat, 'NorthIndianBrihaspatya');
  const southShalivahana = calculateTraditionalSamvatsara(shakaSamvat, vikramSamvat, 'SouthIndianShalivahana');
  const brihaspatyaSamvatIndex = northBrihaspatya.index;
  const southernSamvatIndex = southShalivahana.index;

  // Ayana & Gola (Solar Hemisphere / Declination)
  const ayana = (sun.longitude >= 270 || sun.longitude < 90) ? 'Uttarayana' : 'Dakshinayana';
  const ayanaHindi = ayana === 'Uttarayana' ? 'उत्तरायण' : 'दक्षिणायन';
  const tropicalSunLongitude = normalizeDeg(sun.longitude + ayanamsha);
  const sayanaAyana = (tropicalSunLongitude >= 270 || tropicalSunLongitude < 90) ? 'Uttarayana' : 'Dakshinayana';
  const sayanaAyanaHindi = sayanaAyana === 'Uttarayana' ? 'उत्तरायण (सायन)' : 'दक्षिणायन (सायन)';
  const sunGola: 'Uttara Gola' | 'Dakshina Gola' = (tropicalSunLongitude >= 0 && tropicalSunLongitude < 180)
    ? 'Uttara Gola'
    : 'Dakshina Gola';
  const sunGolaHindi = sunGola === 'Uttara Gola' ? 'उत्तर गोल' : 'दक्षिण गोल';

  // Ritu (Season)
  const sunSignIdx = sun.signIndex;
  const rituList = [
    { name: 'Shishir', hindi: 'शिशिर' },
    { name: 'Vasanta', hindi: 'वसन्त' },
    { name: 'Grishma', hindi: 'ग्रीष्म' },
    { name: 'Varsha', hindi: 'वर्षा' },
    { name: 'Sharad', hindi: 'शरद' },
    { name: 'Hemanta', hindi: 'हेमन्त' }
  ];
  const ritu = rituList[Math.floor(sunSignIdx / 2)];

  // Active Solar Month Sankranti, Next Sankranti, and Authoritative Local Date/Time in Selected IANA Timezone
  const resolveLocalDatePartsAndMidnight = (d: Date) => {
    const fallbackMs = d.getTime() + effectiveTzOffset * 3600000;
    const fb = new Date(fallbackMs);
    let yr = fb.getUTCFullYear();
    let mo = fb.getUTCMonth() + 1; // 1..12
    let dy = fb.getUTCDate();
    let hr = fb.getUTCHours();
    let mn = fb.getUTCMinutes();
    let sc = fb.getUTCSeconds();

    if (timezoneId) {
      try {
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
        const parts = dtf.formatToParts(d);
        const map: Record<string, number> = {};
        for (const p of parts) if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
        if (map.year && map.month && map.day) {
          yr = map.year;
          mo = map.month;
          dy = map.day;
          hr = map.hour ?? 0;
          mn = map.minute ?? 0;
          sc = map.second ?? 0;
        }
      } catch {
        // Fallback to manual offset
      }
    }

    // Reuse the same IANA day resolver as the birth sunrise search.
    const dayStartUtcMs = localCivilDayStartUtc(yr, mo, dy);

    return { yr, mo, dy, hr, mn, sc, dayStartUtcMs };
  };

  const formatLocalDateTime = (d: Date) => {
    const monthsHi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर'];
    const parts = resolveLocalDatePartsAndMidnight(d);
    const monName = monthsHi[(parts.mo - 1 + 12) % 12];
    let hr = parts.hr;
    const mn = parts.mn;
    const ampm = hr >= 12 ? 'PM' : 'AM';
    if (hr > 12) hr -= 12;
    if (hr === 0) hr = 12;
    const timePart = `${hr < 10 ? '0' : ''}${hr}:${mn < 10 ? '0' : ''}${mn} ${ampm}`;
    return `${parts.dy} ${monName} ${parts.yr}, ${timePart}`;
  };

  // Solar Sankranti check (civil day [00:00, 24:00] AND post-sunset night [prevSunset, sunrise] for next-morning Punya Kaal)
  const sunLonAtStart = getSiderealSunLongitude(new Date(localMidnightUtcMs));
  const sunLonAtEnd = getSiderealSunLongitude(new Date(nextDayMidnightMs));
  const signAtStart = Math.floor(sunLonAtStart / 30);
  const signAtEnd = Math.floor(sunLonAtEnd / 30);

  const sunLonAtPrevSunset = getSiderealSunLongitude(prevSunsetDate);
  const sunLonAtSunrise = getSiderealSunLongitude(calcMoment);
  const signAtPrevSunset = Math.floor(sunLonAtPrevSunset / 30);
  const signAtSunrise = Math.floor(sunLonAtSunrise / 30);

  let sankrantiInfo: PanchangInfo['samvat']['sankranti'] = { hasSankranti: false };
  let todayCivilSankrantiDate: Date | null = null;

  if (signAtStart !== signAtEnd) {
    const targetIngressDeg = (signAtEnd * 30) % 360;
    const transitTime = findSolarIngress(new Date(localMidnightUtcMs - 3600000), targetIngressDeg);
    todayCivilSankrantiDate = transitTime;
    const transitTimeStr = fmtTime(transitTime);
    const enteredSign = ZODIAC_SIGNS[signAtEnd];
    const isAfterSunset = transitTime.getTime() > sunsetMs;
    const punyaKalaStartStr = isAfterSunset
      ? `अगले दिन प्रातः सूर्योदय से`
      : (transitTime.getTime() < sunriseMs ? sunriseStr : transitTimeStr);
    sankrantiInfo = {
      hasSankranti: true,
      enteredSignIndex: signAtEnd,
      rashiNameHindi: `${enteredSign.hindiName} संक्रान्ति`,
      timeFormatted: transitTimeStr,
      punyaKalaFormatted: isAfterSunset
        ? `संक्रान्ति प्रवेश ${transitTimeStr} (सूर्यास्त पश्चात्); महापुण्यकाल ${punyaKalaStartStr} 16 घटी तक`
        : `${punyaKalaStartStr} से 16 घटी (लगभग 6 घंटे 24 मिनट) तक महापुण्यकाल`,
      isObservedNextMorning: isAfterSunset
    };
  } else if (signAtPrevSunset !== signAtSunrise) {
    // Sankranti occurred between yesterday's sunset and midnight; Punya Kaal is observed at today's sunrise!
    const targetIngressDeg = (signAtSunrise * 30) % 360;
    const transitTime = findSolarIngress(new Date(prevSunsetDate.getTime() - 3600000), targetIngressDeg);
    const transitTimeStr = fmtTime(transitTime);
    const enteredSign = ZODIAC_SIGNS[signAtSunrise];
    sankrantiInfo = {
      hasSankranti: true,
      enteredSignIndex: signAtSunrise,
      rashiNameHindi: `${enteredSign.hindiName} संक्रान्ति (पुण्यकाल)`,
      timeFormatted: transitTimeStr,
      punyaKalaFormatted: `प्रातः सूर्योदय (${sunriseStr}) से 16 घटी (लगभग 6 घंटे 24 मिनट) तक महापुण्यकाल`,
      isObservedNextMorning: false
    };
  }

  // Active Solar Month Sankranti & Next Sankranti from authoritative sidereal solar longitude
  const activeIngressApproxStart = new Date(calcMoment.getTime() - ((sun.degreeInSign + 1.5) / 0.9856) * 86400000);
  const activeSankrantiDate = findSolarIngress(activeIngressApproxStart, (sunSignIdx * 30) % 360);
  const nextSignIdx = (sunSignIdx + 1) % 12;
  const nextSankrantiDate = findSolarIngress(calcMoment, (nextSignIdx * 30) % 360);

  // Actual local Sunrise, Aparahna, Sunset & Midnight on the Active Sankranti Day (never fixed 18:00 or Gregorian heuristics)
  const sankrantiLocalParts = resolveLocalDatePartsAndMidnight(activeSankrantiDate);
  const sankrantiLocalDayStartUtcMs = sankrantiLocalParts.dayStartUtcMs;
  const sankrantiDayT0 = new Astronomy.AstroTime(new Date(sankrantiLocalDayStartUtcMs));
  const sankrantiSunriseEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, sankrantiDayT0, 1.2);
  const sankrantiSunsetEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, sankrantiDayT0, 1.2);
  const sankrantiSunriseMs = sankrantiSunriseEv
    ? sankrantiSunriseEv.date.getTime()
    : (sankrantiLocalDayStartUtcMs + 6 * 3600000);
  const sankrantiSunsetMs = sankrantiSunsetEv
    ? sankrantiSunsetEv.date.getTime()
    : (sankrantiLocalDayStartUtcMs + 18 * 3600000);
  const sankrantiAparahnaMs = sankrantiSunriseMs + 0.6 * Math.max(3600000, sankrantiSunsetMs - sankrantiSunriseMs);
  const sankrantiTomorrow = adjacentCivilDate(
    sankrantiLocalParts.yr, sankrantiLocalParts.mo, sankrantiLocalParts.dy, 1
  );
  const sankrantiMidnightEndMs = localCivilDayStartUtc(
    sankrantiTomorrow.year, sankrantiTomorrow.month, sankrantiTomorrow.day
  );
  const todayAparahnaMs = sunriseMs + 0.6 * dayMs;

  const SOLAR_MONTH_HINDI = [
    'मेष (वैशाख सौर)', 'वृषभ (ज्येष्ठ सौर)', 'मिथुन (आषाढ़ सौर)', 'कर्क (श्रावण सौर)',
    'सिंह (भाद्रपद सौर)', 'कन्या (आश्विन सौर)', 'तुला (कार्तिक सौर)', 'वृश्चिक (मार्गशीर्ष सौर)',
    'धनु (पौष/खरमास सौर)', 'मकर (माघ/उत्तरायण सौर)', 'कुंभ (फाल्गुन सौर)', 'मीन (चैत्र/खरमास सौर)'
  ];

  const computeConventionSauraDay = (
    convention: SauraDayConvention,
    conventionHindi: string,
    ruleDescHindi: string,
    sankrantiBoundaryMs: number,
    todayBoundaryMs: number
  ): SauraConventionDayInfo => {
    // If a Sankranti occurs today and happens on or before today's convention boundary,
    // today is already Day 1 (1 प्रविष्टे / गते) of the newly entered solar sign (signAtEnd).
    if (todayCivilSankrantiDate && todayCivilSankrantiDate.getTime() <= todayBoundaryMs) {
      const mIdx = signAtEnd;
      const mHindi = SOLAR_MONTH_HINDI[mIdx];
      const rHindi = ZODIAC_SIGNS[mIdx].hindiName;
      return {
        convention,
        conventionHindi,
        ruleDescHindi,
        sauraMasaIndex: mIdx,
        sauraMasaHindi: mHindi,
        sauraRashiHindi: rHindi,
        dayOfMonth: 1,
        pravishtaFormatted: `1 प्रविष्टे (गते)`,
        monthDayFormatted: `${mHindi} का 1वां दिन (1 प्रविष्टे / गते)`
      };
    }

    // Otherwise, compute elapsed days from Day 1 of the active solar sign (sunSignIdx).
    // If activeSankrantiDate occurred after the Sankranti day's convention boundary, Day 1 began on the next civil day.
    const dayOneMidnightUtcMs = activeSankrantiDate.getTime() <= sankrantiBoundaryMs
      ? sankrantiLocalDayStartUtcMs
      : sankrantiMidnightEndMs;
    const rawDay = Math.round((localMidnightUtcMs - dayOneMidnightUtcMs) / 86400000) + 1;
    if (rawDay >= 1) {
      const dayOfMonth = Math.min(32, rawDay);
      const mIdx = sunSignIdx;
      const mHindi = SOLAR_MONTH_HINDI[mIdx];
      const rHindi = ZODIAC_SIGNS[mIdx].hindiName;
      return {
        convention,
        conventionHindi,
        ruleDescHindi,
        sauraMasaIndex: mIdx,
        sauraMasaHindi: mHindi,
        sauraRashiHindi: rHindi,
        dayOfMonth,
        pravishtaFormatted: `${dayOfMonth} प्रविष्टे (गते)`,
        monthDayFormatted: `${mHindi} का ${dayOfMonth}वां दिन (${dayOfMonth} प्रविष्टे / गते)`
      };
    }

    // Edge case: activeSankrantiDate occurred earlier today (between 00:00 and sunrise) AFTER the convention boundary
    // (only possible if convention boundary < activeSankrantiDate <= sunrise, which doesn't happen for sunrise/sunset/midnight,
    // or if calcMoment is after Sankranti on the Sankranti day itself when Sankranti > boundary).
    const prevSignIdx = (sunSignIdx + 11) % 12;
    const prevIngressApprox = new Date(activeSankrantiDate.getTime() - 32 * 86400000);
    const prevSankrantiDate = findSolarIngress(prevIngressApprox, (prevSignIdx * 30) % 360);
    const prevParts = resolveLocalDatePartsAndMidnight(prevSankrantiDate);
    const prevDayT0 = new Astronomy.AstroTime(new Date(prevParts.dayStartUtcMs));
    const prevRiseEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, prevDayT0, 1.2);
    const prevSetEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, prevDayT0, 1.2);
    const prevRiseMs = prevRiseEv ? prevRiseEv.date.getTime() : (prevParts.dayStartUtcMs + 6 * 3600000);
    const prevSetMs = prevSetEv ? prevSetEv.date.getTime() : (prevParts.dayStartUtcMs + 18 * 3600000);
    const prevAparahnaMs = prevRiseMs + 0.6 * Math.max(3600000, prevSetMs - prevRiseMs);
    const prevTomorrow = adjacentCivilDate(prevParts.yr, prevParts.mo, prevParts.dy, 1);
    const prevMidEndMs = localCivilDayStartUtc(
      prevTomorrow.year, prevTomorrow.month, prevTomorrow.day
    );
    const prevBoundaryMs =
      convention === 'OdiaSunrise'
        ? prevRiseMs
        : convention === 'TamilAparahna'
        ? prevAparahnaMs
        : convention === 'BengalMidnight'
        ? prevMidEndMs
        : prevSetMs;
    const prevDayOneMidnightUtcMs = prevSankrantiDate.getTime() <= prevBoundaryMs
      ? prevParts.dayStartUtcMs
      : prevMidEndMs;
    const prevDayNum = Math.max(28, Math.min(32, Math.round((localMidnightUtcMs - prevDayOneMidnightUtcMs) / 86400000) + 1));
    const mHindi = SOLAR_MONTH_HINDI[prevSignIdx];
    const rHindi = ZODIAC_SIGNS[prevSignIdx].hindiName;
    return {
      convention,
      conventionHindi,
      ruleDescHindi,
      sauraMasaIndex: prevSignIdx,
      sauraMasaHindi: mHindi,
      sauraRashiHindi: rHindi,
      dayOfMonth: prevDayNum,
      pravishtaFormatted: `${prevDayNum} प्रविष्टे (गते)`,
      monthDayFormatted: `${mHindi} का ${prevDayNum}वां दिन (${prevDayNum} प्रविष्टे / गते)`
    };
  };

  const sauraConventions: Record<SauraDayConvention, SauraConventionDayInfo> = {
    NorthIndiaPravishte: computeConventionSauraDay(
      'NorthIndiaPravishte',
      'उत्तर भारतीय प्रविष्टे / गते (सूर्यास्त नियम)',
      'संक्रान्ति वास्तविक सूर्यास्त से पूर्व होने पर उसी दिन 1 प्रविष्टे (गते), सूर्यास्त पश्चात् होने पर अगले दिन 1 प्रविष्टे।',
      sankrantiSunsetMs,
      sunsetMs
    ),
    OdiaSunrise: computeConventionSauraDay(
      'OdiaSunrise',
      'उत्कल / ओड़िया सौर नियम (सूर्योदय नियम)',
      'संक्रान्ति वास्तविक सूर्योदय से पूर्व होने पर उसी दिन सौर मास का 1ला दिन, सूर्योदय पश्चात् होने पर अगले सूर्योदय से 1ला दिन।',
      sankrantiSunriseMs,
      sunriseMs
    ),
    TamilAparahna: computeConventionSauraDay(
      'TamilAparahna',
      'तमिल / मलयालम सौर नियम (अपराह्ण नियम)',
      'संक्रान्ति वास्तविक अपराह्ण काल (दिनमान के 3/5 भाग) से पूर्व होने पर उसी दिन 1ला दिन, पश्चात् होने पर अगले दिन।',
      sankrantiAparahnaMs,
      todayAparahnaMs
    ),
    BengalMidnight: computeConventionSauraDay(
      'BengalMidnight',
      'बंगाल / असम सौर नियम (अर्धरात्रि नियम)',
      'संक्रान्ति स्थानीय अर्धरात्रि (24:00) से पूर्व होने पर उसी सिविल दिवस से सौर गणना।',
      sankrantiMidnightEndMs,
      nextDayMidnightMs
    )
  };

  const defaultSauraConvention = sauraConventions.NorthIndiaPravishte;
  const sauraPravishta = defaultSauraConvention.dayOfMonth;

  // Traditional Panchang Classifications: Agnivasa, Shivavasa, Panchaka, Bhadra
  const agnivasa = calculateAgnivasa(tithiNumber, hinduDayOfWeek);
  const shivavasa = calculateShivavasa(tithiNumber);
  const panchaka = calculatePanchaka(moon.longitude, hinduDayOfWeek);
  // A Karana can end just after sunrise, giving THREE Karana intervals
  // before the following sunrise. Vishti indices are 7,14,...,56 (not Vanija).
  const vishtiIsFirst = karanaInfo.name.startsWith('Vishti');
  const vishtiIsSecond = secondKaranaInfo.name.startsWith('Vishti');
  const vishtiIsThird = thirdKaranaInfo.name.startsWith('Vishti') &&
    secondKaranaEndDate.getTime() < nextSunriseDate.getTime();
  const bhadraKaranaIndex = vishtiIsFirst ? karanaIndex
    : vishtiIsSecond ? secondKaranaIdx : vishtiIsThird ? thirdKaranaIdx : -1;
  const bhadraStartDate = vishtiIsFirst ? karanaStartDate
    : vishtiIsSecond ? karanaEndDate : secondKaranaEndDate;
  const bhadraEndDate = vishtiIsFirst ? karanaEndDate
    : vishtiIsSecond ? secondKaranaEndDate : thirdKaranaEndDate;
  const bhadraMiddle = new Date((bhadraStartDate.getTime() + bhadraEndDate.getTime()) / 2);
  const bhadraMoonLongitude = bhadraKaranaIndex >= 0
    ? getSiderealMoonLongitude(bhadraMiddle, 'Lahiri') : moon.longitude;
  const bhadra = calculateBhadra(tithiNumber, bhadraKaranaIndex, bhadraMoonLongitude,
    bhadraStartDate, bhadraEndDate, fmtTime);

  return {
    tithi: {
      number: tithiNumber,
      index: tithiNumber,
      name: TITHI_NAMES[tithiIndex],
      hindiName: TITHI_HINDI_NAMES[tithiIndex],
      paksha: isShukla ? 'Shukla' : 'Krishna',
      pakshaHindi: isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      percentageLeft: Math.round((1 - tithiFraction) * 100),
      endTime: fmtTime(tithiEndDate),
      startTime: fmtTime(tithiStartDate),
      durationFormatted: fmtDuration(tithiDurationHrs),
      durationHours: Number(tithiDurationHrs.toFixed(2)),
      durationMinutes: Math.round(tithiDurationMs / 60000),
      isKshaya: isKshayaTithi,
      isVriddhi: isVriddhiTithi,
      isSecondDayOfVriddhi,
      kshayaTithiNumber: isKshayaTithi ? (nextTithiIdx + 1) : undefined,
      kshayaTithiName: isKshayaTithi ? TITHI_NAMES[nextTithiIdx] : undefined,
      kshayaTithiHindi: isKshayaTithi ? TITHI_HINDI_NAMES[nextTithiIdx] : undefined,
      kshayaTithiStartTime: isKshayaTithi ? fmtTime(tithiEndDate) : undefined,
      kshayaTithiEndTime: isKshayaTithi ? fmtTime(nextTithiEndDate) : undefined,
      nextTithiName: TITHI_NAMES[nextTithiIdx],
      nextTithiHindi: TITHI_HINDI_NAMES[nextTithiIdx],
      nextTithiEndTime: fmtTime(nextTithiEndDate)
    },
    vara: {
      dayNumber: hinduDayOfWeek,
      name: VARA_NAMES[hinduDayOfWeek].name,
      hindiName: VARA_NAMES[hinduDayOfWeek].hindiName,
      ruler: VARA_NAMES[hinduDayOfWeek].ruler,
      panchangVaraHindi: VARA_NAMES[hinduDayOfWeek].hindiName,
      panchangDayBoundary: isBeforeSunrise
        ? `सूर्योदय (${sunriseStr}) से पूर्व प्रचलित सावन वार: ${VARA_NAMES[hinduDayOfWeek].hindiName}`
        : `सूर्योदय (${sunriseStr}) से अगले सूर्योदय (${fmtTime(nextSunriseDate)}) तक`,
      isBeforeSunrise
    },
    nakshatra: {
      index: nakIndex,
      name: nakshatra.name,
      hindiName: nakshatra.hindiName,
      lord: nakshatra.lord,
      pada: nakPada,
      percentageLeft: Math.round((1 - nakFraction) * 100),
      endTime: fmtTime(nakEndDate),
      startTime: fmtTime(nakStartDate),
      durationFormatted: fmtDuration(nakDurationHrs),
      durationHours: Number(nakDurationHrs.toFixed(2)),
      isKshaya: isKshayaNak,
      isVriddhi: isVriddhiNak,
      kshayaNakshatraHindi: isKshayaNak ? NAKSHATRAS[nextNakIdx].hindiName : undefined,
      nextNakshatraName: NAKSHATRAS[nextNakIdx].name,
      nextNakshatraHindi: NAKSHATRAS[nextNakIdx].hindiName,
      nextNakshatraEndTime: fmtTime(nextNakEndDate),
      nextNakshatraDurationHours: Number(nextNakDurationHrs.toFixed(4)),
      bhoga: {
        nakshatraName: nakshatra.name,
        nakshatraNameHindi: nakshatra.hindiName,
        pada: nakPada,
        startTime: fmtTime(nakStartDate),
        endTime: fmtTime(nakEndDate),
        startDateTimeFormatted: formatLocalDateTime(nakStartDate),
        endDateTimeFormatted: formatLocalDateTime(nakEndDate),
        startUtcMs: nakStartDate.getTime(),
        endUtcMs: nakEndDate.getTime(),
        sunriseReferenceUtcMs: calcMoment.getTime(),
        sunriseReferenceFormatted: sunriseStr,
        totalBhoga: nakTotalBhogaGp.formattedHindi,
        totalBhogaDisplay: `कुल भोग: ${nakTotalBhogaGp.formattedHindi}`,
        bhukta: nakBhuktaGp.formattedHindi,
        bhuktaDisplay: `भुक्त: ${nakBhuktaGp.formattedHindi}`,
        bhogya: `${String(nakBhogyaGhati).padStart(2, '0')}: ${String(nakBhogyaPala).padStart(2, '0')}`,
        bhogyaDisplay: `भोग्य: ${String(nakBhogyaGhati).padStart(2, '0')}: ${String(nakBhogyaPala).padStart(2, '0')}`,
        totalGhati: nakTotalBhogaGp.ghati,
        totalPala: nakTotalBhogaGp.pala,
        totalPalas: nakTotalBhogaGp.totalPalas,
        bhuktaGhati: nakBhuktaGp.ghati,
        bhuktaPala: nakBhuktaGp.pala,
        bhuktaPalas: nakBhuktaGp.totalPalas,
        bhogyaGhati: nakBhogyaGhati,
        bhogyaPala: nakBhogyaPala,
        bhogyaPalas: nakBhogyaPalas,
        astronomicalDurationHours: Number(nakDurationHrs.toFixed(4)),
        astronomicalElapsedAtSunriseHours: Number((nakElapsedAtSunriseMs / 3600000).toFixed(4)),
        astronomicalRemainingAtSunriseHours: Number(((nakDurationMs - nakElapsedAtSunriseMs) / 3600000).toFixed(4)),
        terminologyDistinctionHindi:
          'पंचांग में भुक्त (नक्षत्र आरम्भ से स्थानीय सूर्योदय तक गत घटी-पल) एवं भोग्य (सूर्योदय से नक्षत्र समाप्ति तक शेष घटी-पल) सूर्योदय-सापेक्ष पारम्परिक मान हैं; यह किसी यादृच्छिक घड़ी-समय (इष्टकाल) के तात्कालिक खगोलीय गत समय से भिन्न शास्त्रीय मानक है।',
        boundaryPrecisionStatus: 'VERIFIED',
        bhuktaBhogyaConventionStatus: 'CONVENTION-DEPENDENT'
      }
    },
    yoga: {
      index: yogaIndex,
      name: yogaInfo.name,
      hindiName: yogaInfo.hindi,
      isAuspicious: yogaInfo.auspicious,
      endTime: fmtTime(yogaEndDate),
      startTime: fmtTime(yogaStartDate),
      durationFormatted: fmtDuration(yogaDurationHrs),
      durationHours: Number(yogaDurationHrs.toFixed(2)),
      isKshaya: isKshayaYoga,
      isVriddhi: isVriddhiYoga,
      nextYogaHindi: YOGA_NAMES[nextYogaIdx].hindi
    },
    karana: {
      index: karanaIndex,
      name: karanaInfo.name,
      hindiName: karanaInfo.hindi,
      category: karanaInfo.type,
      categoryHindi: karanaInfo.type === 'Chara' ? 'चर करण' : 'स्थिर करण',
      endTime: fmtTime(karanaEndDate),
      startTime: fmtTime(karanaStartDate),
      durationFormatted: fmtDuration(karanaDurationMs / 3600000),
      secondKarana: {
        index: secondKaranaIdx,
        name: secondKaranaInfo.name,
        hindiName: secondKaranaInfo.hindi,
        category: secondKaranaInfo.type,
        categoryHindi: secondKaranaInfo.type === 'Chara' ? 'चर करण' : 'स्थिर करण',
        endTime: fmtTime(secondKaranaEndDate)
      },
      thirdKarana: {
        index: thirdKaranaIdx,
        name: thirdKaranaInfo.name,
        hindiName: thirdKaranaInfo.hindi,
        category: thirdKaranaInfo.type,
        categoryHindi: thirdKaranaInfo.type === 'Chara' ? 'चर करण' : 'स्थिर करण',
        endTime: fmtTime(thirdKaranaEndDate)
      }
    },
    sunrise: sunriseStr,
    sunset: sunsetStr,
    nextSunrise: nextSunriseEvent ? fmtTime(nextSunriseDate) : undefined,
    moonrise: moonriseStr,
    moonset: moonsetStr,
    solarNoon: solarNoonStr,
    dayDuration: dayDurationStr,
    nightDuration: nightDurationStr,
    dinamanaGhatiPala: dinamanaGp.formattedHindi,
    ratrimanaGhatiPala: ratrimanaGp.formattedHindi,
    dinamanaDetails: dinamanaGp,
    ratrimanaDetails: ratrimanaGp,
    isPolarDay,
    isPolarNight,
    sunSign: {
      index: sun.signIndex,
      name: sun.signName,
      hindiName: sun.signHindiName,
      degree: sun.degreeInSign,
      degFormatted: sun.degFormatted,
      nakshatraHindiName: sun.nakshatraHindiName,
      pada: sun.pada,
      ayana,
      ayanaHindi,
      sayanaAyanaHindi,
      gola: sunGola,
      golaHindi: sunGolaHindi,
      tropicalLongitude: Number(tropicalSunLongitude.toFixed(4))
    },
    moonSign: {
      index: moon.signIndex,
      name: moon.signName,
      hindiName: moon.signHindiName,
      degree: moon.degreeInSign,
      degFormatted: moon.degFormatted
    },
    jupiterSign: jupiter ? {
      index: jupiter.signIndex,
      name: jupiter.signName,
      hindiName: jupiter.signHindiName,
      degree: jupiter.degreeInSign,
      degFormatted: jupiter.degFormatted
    } : undefined,
    sauraVivaran: {
      sauraMasaIndex: defaultSauraConvention.sauraMasaIndex,
      sauraMasaHindi: defaultSauraConvention.sauraMasaHindi,
      sunRashiHindi: sun.signHindiName,
      sunLongitude: Number(sun.longitude.toFixed(4)),
      sunDegFormatted: sun.degFormatted,
      sunNakshatraHindi: `${sun.nakshatraHindiName} (चरण ${sun.pada})`,
      activeSankrantiNameHindi: `${ZODIAC_SIGNS[sun.signIndex].hindiName} संक्रान्ति`,
      activeSankrantiTimeFormatted: formatLocalDateTime(activeSankrantiDate),
      activeSankrantiUtcMs: activeSankrantiDate.getTime(),
      nextSankrantiNameHindi: `${ZODIAC_SIGNS[nextSignIdx].hindiName} संक्रान्ति`,
      nextSankrantiTimeFormatted: formatLocalDateTime(nextSankrantiDate),
      nextSankrantiUtcMs: nextSankrantiDate.getTime(),
      hasSankrantiToday: Boolean(sankrantiInfo.hasSankranti),
      todaySankrantiNameHindi: sankrantiInfo.rashiNameHindi,
      todaySankrantiTimeFormatted: todayCivilSankrantiDate
        ? formatLocalDateTime(todayCivilSankrantiDate)
        : sankrantiInfo.timeFormatted,
      sauraPravishta,
      sauraPravishtaFormatted: `${sauraPravishta} प्रविष्टे (गते)`,
      sauraMonthDay: defaultSauraConvention.dayOfMonth,
      sauraMonthDayFormatted: defaultSauraConvention.monthDayFormatted,
      sauraDayConvention: 'NorthIndiaPravishte',
      sauraDayConventionHindi: defaultSauraConvention.conventionHindi,
      conventions: sauraConventions,
      ayana,
      ayanaHindi,
      sayanaAyanaHindi,
      gola: sunGola,
      golaHindi: sunGolaHindi,
      dinamanaGhatiPala: dinamanaGp.formattedHindi,
      ratrimanaGhatiPala: ratrimanaGp.formattedHindi,
      dinamanaDisplay: `दिनमान: ${dinamanaGp.formattedHindi}`,
      ratrimanaDisplay: `रात्रिमान: ${ratrimanaGp.formattedHindi}`,
      dinamanaHoursFormatted: dayDurationStr,
      ratrimanaHoursFormatted: nightDurationStr,
      ghatiPalaRuleHindi: '1 अहोरात्र (24 घंटे) = 60 घटी | 1 घटी = 24 मिनट = 60 पल | 1 पल = 24 सेकंड'
    },
    ayanicValue: Number(ayanamsha.toFixed(4)),
    samvat: {
      vikramSamvat,
      shakaSamvat,
      gujaratiVikramSamvat,
      samvatsaraName: northBrihaspatya.name,
      samvatsaraHindiName: northBrihaspatya.hindiName,
      samvatsaraNumber: northBrihaspatya.number,
      brihaspatyaSamvatsara: {
        number: northBrihaspatya.number,
        name: northBrihaspatya.name,
        hindiName: northBrihaspatya.hindiName,
        cycleSystemHindi: northBrihaspatya.cycleSystemHindi
      },
      shalivahanaSamvatsara: {
        number: southShalivahana.number,
        name: southShalivahana.name,
        hindiName: southShalivahana.hindiName,
        cycleSystemHindi: southShalivahana.cycleSystemHindi
      },
      ritu: ritu.name,
      rituHindi: ritu.hindi,
      ayana,
      ayanaHindi,
      gola: sunGola,
      golaHindi: sunGolaHindi,
      lunarMonthSystem: 'Purnimanta',
      lunarMonthSystemHindi: 'पूर्णिमांत मास पद्धति',
      masa: lunarMonthData.purnimantaName,
      masaPurnimanta: lunarMonthData.purnimantaName,
      masaAmavasyanta: lunarMonthData.amantaName,
      purnimantaMonthStartFormatted: formatLocalDateTime(lunarMonthData.prevPurnima),
      purnimantaMonthEndFormatted: formatLocalDateTime(lunarMonthData.nextPurnima),
      purnimaFormatted: formatLocalDateTime(lunarMonthData.nextPurnima),
      amavasyaFormatted: formatLocalDateTime(lunarMonthData.currentMonthAmavasya),
      amavasyaEndFormatted: formatLocalDateTime(lunarMonthData.nextNM),
      amantaMonthIndex: lunarMonthData.amantaIdx,
      purnimantaMonthIndex: lunarMonthData.purnimantaIdx,
      isAdhikaMasa: lunarMonthData.isAdhika,
      isKshayaMasa: lunarMonthData.isKshaya,
      adhikaMasaName: lunarMonthData.isAdhika ? lunarMonthData.purnimantaName : undefined,
      kshayaMasaName: lunarMonthData.isKshaya ? lunarMonthData.purnimantaName : undefined,
      regionalCalendarsHindi: {
        northIndiaPurnimanta: `${lunarMonthData.purnimantaName} मास (पूर्णिमांत, ${isShukla ? 'शुक्ल' : 'कृष्ण'} पक्ष, विक्रम संवत् ${vikramSamvat}, ${northBrihaspatya.hindiName} संवत्सर)`,
        westSouthIndiaAmanta: `${lunarMonthData.amantaName} मास (अमावस्यान्त, ${isShukla ? 'शुक्ल' : 'कृष्ण'} पक्ष, शालिवाहन शक ${shakaSamvat}, ${southShalivahana.hindiName} संवत्सर)`,
        gujaratiSamvat: `गुजराती (कार्तिकादि) विक्रम संवत् ${gujaratiVikramSamvat}, ${lunarMonthData.amantaName} मास`,
        solarMonthSauramana: `${SOLAR_MONTH_HINDI[sun.signIndex]} — ${sauraPravishta} प्रविष्टे`
      },
      sankranti: sankrantiInfo
    },
    panchaka,
    bhadra,
    agnivasa,
    shivavasa,
    calculationSettings: {
      ayanamshaSystem: 'Lahiri (Chitra Paksha) Continuous Standard',
      ephemeris: 'Astronomy Engine; upstream target approximately 1 arcminute',
      atmosphericRefraction: 'Visible sunrise: apparent upper limb with refraction; birth Hindu Vara/Ishtakala: solar centre at geometric 0° without refraction; Moonrise/set: topocentric geometric centre at 0°',
      timezoneDisplay: timezoneId || `UTC${effectiveTzOffset >= 0 ? '+' : ''}${effectiveTzOffset}`,
      observerElevationMeters: observerElevation.meters,
      observerElevationSource: observerElevation.source
    },
    astronomicalTimestamps: {
      sunriseMs,
      sunsetMs,
      nextSunriseMs,
      prevSunriseMs: prevSunriseDate.getTime(),
      sunriseObserved: Boolean(sunriseEvent),
      previousSunriseObserved: Boolean(prevSunriseEvent),
      hinduSunriseMs: hinduSunriseEvent ? hinduSunriseEvent.date.getTime() : null,
      previousHinduSunriseMs: hinduPrevSunriseEvent ? hinduPrevSunriseEvent.date.getTime() : null,
      hinduSunriseObserved: Boolean(hinduSunriseEvent),
      previousHinduSunriseObserved: Boolean(hinduPrevSunriseEvent),
      nextSunriseObserved: Boolean(nextSunriseEvent),
      sunsetObserved: Boolean(sunsetEvent),
      prevSunsetMs: prevSunsetDate.getTime(),
      moonriseMs: moonriseEvent ? moonriseEvent.date.getTime() : null,
      eveningMoonriseMs,
      moonsetMs: moonsetEvent ? moonsetEvent.date.getTime() : null,
      arunodayaMs: sunriseMs - 96 * 60000,
      madhyahnaStartMs: sunriseMs + 0.4 * dayMs,
      madhyahnaMidMs: sunriseMs + 0.5 * dayMs,
      madhyahnaEndMs: sunriseMs + 0.6 * dayMs,
      aparahnaStartMs: sunriseMs + 0.6 * dayMs,
      aparahnaMidMs: sunriseMs + 0.7 * dayMs,
      aparahnaEndMs: sunriseMs + 0.8 * dayMs,
      pradoshaStartMs: sunsetMs,
      pradoshaMidMs: sunsetMs + 0.08 * nightMs,
      pradoshaEndMs: sunsetMs + 0.2 * nightMs,
      nishitaStartMs: sunsetMs + (7 / 15) * nightMs,
      nishitaMidMs: sunsetMs + 0.5 * nightMs,
      nishitaEndMs: sunsetMs + (8 / 15) * nightMs,
      tithiStartMs: tithiStartDate.getTime(),
      tithiEndMs: tithiEndDate.getTime(),
      nextTithiEndMs: nextTithiEndDate.getTime(),
      localMidnightUtcMs,
      effectiveTzOffset,
      timezoneId,
      lat,
      lon
    },
    civilDate: `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`,
    civilWeekdayHindi: VARA_NAMES[civilDayOfWeek].hindiName,
    calculationPrecision: {
      tithiBoundary: {
        key: 'tithiBoundary',
        labelHindi: 'तिथि आरम्भ एवं समाप्ति सीमांत',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'स्फुट चन्द्र-सूर्य देशान्तर अन्तर (12° प्रति तिथि) एवं संख्यात्मक मूल-खोज (Root-Finding)'
      },
      nakshatraBoundary: {
        key: 'nakshatraBoundary',
        labelHindi: 'नक्षत्र आरम्भ एवं समाप्ति सीमांत',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'निरयण चन्द्र देशान्तर (13°20\' प्रति नक्षत्र, लाहिड़ी चित्रापक्ष अयनांश) एवं सीमांत संक्रमण काल'
      },
      nakshatraBhoga: {
        key: 'nakshatraBhoga',
        labelHindi: 'नक्षत्र कुल भोग, भुक्त एवं भोग्य (घटी-पल)',
        status: 'CONVENTION-DEPENDENT',
        statusHindi: getPrecisionStatusHindiLabel('CONVENTION-DEPENDENT'),
        basisHindi: 'सूर्योदय-सापेक्ष पंचांग भुक्त एवं भोग्य घटी-पल (1 घटी = 24 मिनट, 1 पल = 24 सेकंड; इष्टकालिक गत-शेष समय से पृथक् परम्परा)'
      },
      yogaKaranaBoundary: {
        key: 'yogaKaranaBoundary',
        labelHindi: 'योग एवं करण सीमांत',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'निरयण सूर्य-चन्द्र योग (13°20\') एवं अर्ध-तिथि करण (6°) संक्रमण काल'
      },
      sunriseSunsetDinamana: {
        key: 'sunriseSunsetDinamana',
        labelHindi: 'सूर्योदय, सूर्यास्त, दिनमान एवं रात्रिमान',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'वास्तविक स्थानीय क्षितिज सूर्योदय/सूर्यास्त (IANA समय-क्षेत्र) एवं 1 अहोरात्र = 60 घटी रूपान्तरण'
      },
      lunarMonthPurnimanta: {
        key: 'lunarMonthPurnimanta',
        labelHindi: 'पूर्णिमांत चान्द्र मास निर्धारण',
        status: 'CONVENTION-DEPENDENT',
        statusHindi: getPrecisionStatusHindiLabel('CONVENTION-DEPENDENT'),
        basisHindi: 'उत्तर भारतीय पूर्णिमांत परम्परा (पूर्णिमा समाप्ति 180° के पश्चात् कृष्ण प्रतिपदा से मास परिवर्तन; अमान्त से पृथक्)'
      },
      adhikaKshayaMasa: {
        key: 'adhikaKshayaMasa',
        labelHindi: 'अधिक मास एवं क्षय मास परीक्षण',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'अमावस्या से अमावस्या चान्द्र मास के मध्य निरयण सौर संक्रान्ति की अनुपस्थिति (अधिक) अथवा द्विसंक्रान्ति (क्षय)'
      },
      vikramSamvat: {
        key: 'vikramSamvat',
        labelHindi: 'विक्रम संवत् एवं शक संवत्',
        status: 'CONVENTION-DEPENDENT',
        statusHindi: getPrecisionStatusHindiLabel('CONVENTION-DEPENDENT'),
        basisHindi: 'चैत्रादि विक्रम संवत् परम्परा (चैत्र शुक्ल प्रतिपदा पर संवत् परिवर्तन; गुजराती कार्तिकादि से पृथक्)'
      },
      samvatsara60Year: {
        key: 'samvatsara60Year',
        labelHindi: '60-वर्षीय बृहस्पत्य / शालिवाहन संवत्सर',
        status: 'CONVENTION-DEPENDENT',
        statusHindi: getPrecisionStatusHindiLabel('CONVENTION-DEPENDENT'),
        basisHindi: 'उत्तर भारतीय बृहस्पत्य (सूर्यसिद्धान्तीय लुप्त संवत्सर गणना: वि.सं. 2083 = रौद्र) बनाम दक्षिण भारतीय शालिवाहन चक्र'
      },
      sauraSankranti: {
        key: 'sauraSankranti',
        labelHindi: 'सूर्य संक्रान्ति, अयन एवं गोल',
        status: 'VERIFIED',
        statusHindi: getPrecisionStatusHindiLabel('VERIFIED'),
        basisHindi: 'निरयण सूर्य राशि प्रवेश का वास्तविक स्थानीय समय एवं सायन सूर्य क्रान्ति (उत्तर/दक्षिण गोल)'
      },
      sauraPravishte: {
        key: 'sauraPravishte',
        labelHindi: 'सौर प्रविष्टा (गते) एवं सौर मास दिन',
        status: 'CONVENTION-DEPENDENT',
        statusHindi: getPrecisionStatusHindiLabel('CONVENTION-DEPENDENT'),
        basisHindi: 'क्षेत्रीय संक्रान्ति दिन-गणना नियम (उत्तर भारतीय सूर्यास्त नियम, ओड़िया सूर्योदय नियम, तमिल अपराह्ण नियम, बंगाल अर्धरात्रि नियम)'
      }
    }
  };
  });
}

// -------------------------------------------------------------
// STANDALONE PANCHANG & BOUNDARY ROOT-FINDING FUNCTIONS
// -------------------------------------------------------------

function getEclipticLongitude(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  const vec = Astronomy.GeoVector(body, time, true);
  return Astronomy.Ecliptic(vec).elon;
}

export function getMoonSunDifference(date: Date): number {
  const validDate = ensureValidAstroDate(date, 'getMoonSunDifference');
  const at = new Astronomy.AstroTime(validDate);
  const s = getEclipticLongitude(Astronomy.Body.Sun, at);
  const m = getEclipticLongitude(Astronomy.Body.Moon, at);
  return normalizeDeg(m - s);
}

export function getSiderealMoonLongitude(date: Date, ayanamshaChoice: AyanamshaSystemChoice = 'Lahiri'): number {
  const validDate = ensureValidAstroDate(date, 'getSiderealMoonLongitude');
  const at = new Astronomy.AstroTime(validDate);
  const m = getEclipticLongitude(Astronomy.Body.Moon, at);
  const jd = at.ut + 2451545.0;
  const nutationLonDeg = Astronomy.e_tilt(at).dpsi / 3600.0;
  return siderealMoonFromApparentTropical(m, getAyanamsha(jd, ayanamshaChoice), nutationLonDeg);
}

export function getSiderealSunMoonSum(date: Date, ayanamshaChoice: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'): number {
  const validDate = ensureValidAstroDate(date, 'getSiderealSunMoonSum');
  const at = new Astronomy.AstroTime(validDate);
  const s = getEclipticLongitude(Astronomy.Body.Sun, at);
  const m = getEclipticLongitude(Astronomy.Body.Moon, at);
  const jd = at.ut + 2451545.0;
  const nutationLonDeg = Astronomy.e_tilt(at).dpsi / 3600.0;
  const ayan = getAyanamsha(jd, ayanamshaChoice) + nutationLonDeg;
  return normalizeDeg((s - ayan) + (m - ayan));
}

export function getSiderealSunLongitude(date: Date, ayanamshaChoice: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'): number {
  const validDate = ensureValidAstroDate(date, 'getSiderealSunLongitude');
  const at = new Astronomy.AstroTime(validDate);
  const s = getEclipticLongitude(Astronomy.Body.Sun, at);
  const jd = at.ut + 2451545.0;
  const nutationLonDeg = Astronomy.e_tilt(at).dpsi / 3600.0;
  const ayan = getAyanamsha(jd, ayanamshaChoice) + nutationLonDeg;
  return normalizeDeg(s - ayan);
}

export function findTithiCrossing(refDate: Date, targetDeg: number, searchForward: boolean = true): Date {
  const validRef = ensureValidAstroDate(refDate, 'findTithiCrossing');
  const safeTarget = Number.isFinite(targetDeg) ? normalizeDeg(targetDeg) : 0;
  const curDiff = getMoonSunDifference(validRef);
  let angleDelta: number;
  if (searchForward) {
    angleDelta = (safeTarget - curDiff + 360) % 360;
    if (angleDelta < 0.0001) angleDelta += 360;
  } else {
    angleDelta = -((curDiff - safeTarget + 360) % 360);
    if (angleDelta > -0.0001) angleDelta -= 360;
  }
  let t = validRef.getTime() + (angleDelta / 12.2) * 86400000;
  for (let iter = 0; iter < 8; iter++) {
    const diff = getMoonSunDifference(new Date(t));
    const err = normalizeSignedDeg(safeTarget - diff);
    if (Math.abs(err) < 0.00001) break;
    const diffPlus = getMoonSunDifference(new Date(t + 30000));
    let speed = normalizeSignedDeg(diffPlus - diff) / 30000;
    if (speed <= 0) speed = 12.2 / 86400000;
    t += err / speed;
  }
  return new Date(t);
}

export function findNakshatraCrossing(
  refDate: Date,
  targetDeg: number,
  searchForward: boolean = true,
  ayanamshaChoice: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'
): Date {
  const validRef = ensureValidAstroDate(refDate, 'findNakshatraCrossing');
  const safeTarget = Number.isFinite(targetDeg) ? normalizeDeg(targetDeg) : 0;
  const curLon = getSiderealMoonLongitude(validRef, ayanamshaChoice);
  let angleDelta: number;
  if (searchForward) {
    angleDelta = (safeTarget - curLon + 360) % 360;
    if (angleDelta < 0.0001) angleDelta += 360;
  } else {
    angleDelta = -((curLon - safeTarget + 360) % 360);
    if (angleDelta > -0.0001) angleDelta -= 360;
  }
  let t = validRef.getTime() + (angleDelta / 13.2) * 86400000;
  for (let iter = 0; iter < 8; iter++) {
    const lon = getSiderealMoonLongitude(new Date(t), ayanamshaChoice);
    const err = normalizeSignedDeg(safeTarget - lon);
    if (Math.abs(err) < 0.00001) break;
    const lonPlus = getSiderealMoonLongitude(new Date(t + 30000), ayanamshaChoice);
    let speed = normalizeSignedDeg(lonPlus - lon) / 30000;
    if (speed <= 0) speed = 13.2 / 86400000;
    t += err / speed;
  }
  return new Date(t);
}

export function findYogaCrossing(
  refDate: Date,
  targetDeg: number,
  searchForward: boolean = true,
  ayanamshaChoice: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'
): Date {
  const validRef = ensureValidAstroDate(refDate, 'findYogaCrossing');
  const safeTarget = Number.isFinite(targetDeg) ? normalizeDeg(targetDeg) : 0;
  const curSum = getSiderealSunMoonSum(validRef, ayanamshaChoice);
  let angleDelta: number;
  if (searchForward) {
    angleDelta = (safeTarget - curSum + 360) % 360;
    if (angleDelta < 0.0001) angleDelta += 360;
  } else {
    angleDelta = -((curSum - safeTarget + 360) % 360);
    if (angleDelta > -0.0001) angleDelta -= 360;
  }
  let t = validRef.getTime() + (angleDelta / 14.2) * 86400000;
  for (let iter = 0; iter < 8; iter++) {
    const sum = getSiderealSunMoonSum(new Date(t), ayanamshaChoice);
    const err = normalizeSignedDeg(safeTarget - sum);
    if (Math.abs(err) < 0.00001) break;
    const sumPlus = getSiderealSunMoonSum(new Date(t + 30000), ayanamshaChoice);
    let speed = normalizeSignedDeg(sumPlus - sum) / 30000;
    if (speed <= 0) speed = 14.2 / 86400000;
    t += err / speed;
  }
  return new Date(t);
}

export function findKaranaCrossing(refDate: Date, targetDeg: number, searchForward: boolean = true): Date {
  return findTithiCrossing(refDate, targetDeg, searchForward);
}

export function findSolarIngress(refDate: Date, targetDeg: number): Date {
  const validRef = ensureValidAstroDate(refDate, 'findSolarIngress');
  const safeTarget = Number.isFinite(targetDeg) ? normalizeDeg(targetDeg) : 0;
  const curSun = getSiderealSunLongitude(validRef);
  const angleDelta = (safeTarget - curSun + 360) % 360;
  let t = validRef.getTime() + (angleDelta / 0.985) * 86400000;
  for (let iter = 0; iter < 8; iter++) {
    const sunLon = getSiderealSunLongitude(new Date(t));
    const err = normalizeSignedDeg(safeTarget - sunLon);
    if (Math.abs(err) < 0.00001) break;
    const sunPlus = getSiderealSunLongitude(new Date(t + 300000));
    let speed = normalizeSignedDeg(sunPlus - sunLon) / 300000;
    if (speed <= 0) speed = 0.985 / 86400000;
    t += err / speed;
  }
  return new Date(t);
}

export type SamvatsaraConvention = 'NorthIndianBrihaspatya' | 'SouthIndianShalivahana';

/**
 * Era-year labels are NOT the same as the expunged North-Indian Jovian year.
 * The separate sequences below reproduce published era labels in Drik
 * Panchang for 2025–2027 (Vikrama 2082–2084, Shaka 1947–1949). Gujarati
 * Kartikadi labels have a distinct year commencement and index offset.
 * Sources: https://www.drikpanchang.com/panchang/day-panchang.html?date=07/11/2026
 *          https://www.drikpanchang.com/panchang/day-panchang.html?date=07/11/2025
 *          https://www.drikpanchang.com/panchang/month-panchang.html?date=14/11/2027
 * This is an explicitly labelled modern calendar-era convention, NOT a claim
 * that all original classical editions prescribe these three offsets.
 */
export function calculateEraSamvatsara(
  era: 'Vikram' | 'Shaka' | 'Gujarati', year: number
): { index: number; name: string; hindiName: string } {
  const shift = era === 'Vikram' ? 9 : era === 'Shaka' ? 11 : 8;
  const index = ((year + shift) % 60 + 60) % 60;
  return { index, name: JUPITER_SAMVATSARAS[index], hindiName: JUPITER_SAMVATSARAS_HINDI[index] };
}

/**
 * Calculates the 60-year Samvatsara dynamically according to the selected documented traditional convention:
 * - NorthIndianBrihaspatya: Surya Siddhanta / Brihat Samhita (8.20-21) Brihaspatya (Jovian) cycle with Lupta
 *   (expunged) Samvatsara adjustment (22 Lupta Samvatsaras per 1875 solar years).
 * - SouthIndianShalivahana: Shaka-era 60-year name sequence ((shakaSamvat + 11) % 60).
 */
export function calculateTraditionalSamvatsara(
  shakaSamvat: number,
  vikramSamvat: number,
  convention: SamvatsaraConvention = 'NorthIndianBrihaspatya'
): {
  index: number;
  number: number; // 1..60
  name: string;
  hindiName: string;
  cycleSystemHindi: string;
} {
  if (convention === 'SouthIndianShalivahana') {
    const idx = calculateEraSamvatsara('Shaka', shakaSamvat).index;
    return {
      index: idx,
      number: idx + 1,
      name: JUPITER_SAMVATSARAS[idx],
      hindiName: JUPITER_SAMVATSARAS_HINDI[idx],
      cycleSystemHindi: 'दक्षिण भारतीय / शालिवाहन ६०-वर्षीय संवत्सर'
    };
  }

  // North Indian Brihaspatya (Surya Siddhanta / Brihat Samhita 8.20-21)
  const siddhantaLuptaCount = Math.floor((22 * shakaSamvat + 4291) / 1875);
  const idx = ((shakaSamvat + siddhantaLuptaCount) % 60 + 60) % 60;
  return {
    index: idx,
    number: idx + 1,
    name: JUPITER_SAMVATSARAS[idx],
    hindiName: JUPITER_SAMVATSARAS_HINDI[idx],
    cycleSystemHindi: 'उत्तर भारतीय बृहस्पत्य (सूर्यसिद्धान्तीय ६०-वर्षीय संवत्सर)'
  };
}

export function calculateLunarMonthDetails(refDate: Date): {
  isAdhika: boolean;
  isKshaya: boolean;
  amantaName: string;
  purnimantaName: string;
  amantaIdx: number;
  purnimantaIdx: number;
  prevNM: Date;
  nextNM: Date;
  prevPurnima: Date;
  nextPurnima: Date;
  currentMonthAmavasya: Date;
  currentMonthPurnima: Date;
} {
  const HINDU_MONTHS_NAMES = [
    'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़',
    'श्रावण', 'भाद्रपद', 'आश्विन', 'कार्तिक',
    'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'
  ];

  // Preceding New Moon (Amavasya end, diff = 0)
  const prevNM = findTithiCrossing(refDate, 0, false);
  // Next New Moon (Amavasya end, diff = 0)
  const nextNM = findTithiCrossing(refDate, 0, true);
  // Preceding & Next Full Moon (Purnima end, diff = 180) — Purnimanta month boundaries
  const prevPurnima = findTithiCrossing(refDate, 180, false);
  const nextPurnima = findTithiCrossing(refDate, 180, true);

  const sunSign1 = Math.floor(getSiderealSunLongitude(prevNM) / 30);
  const sunSign2 = Math.floor(getSiderealSunLongitude(nextNM) / 30);

  const isAdhika = (sunSign1 === sunSign2);
  const isKshaya = ((sunSign2 - sunSign1 + 12) % 12 === 2);

  // Month index corresponds to the sign Sun enters (e.g. Sun in Cancer/sign 3 is Shravana/idx 4)
  const amantaIdx = (sunSign1 + 1) % 12;
  const secondKshayaIdx = (sunSign1 + 2) % 12;
  const amantaName = isAdhika
    ? `अधिक ${HINDU_MONTHS_NAMES[amantaIdx]}`
    : isKshaya
    ? `क्षय ${HINDU_MONTHS_NAMES[amantaIdx]}-${HINDU_MONTHS_NAMES[secondKshayaIdx]}`
    : HINDU_MONTHS_NAMES[amantaIdx];

  // Current Tithi for Purnimanta distinction:
  // In Purnimanta tradition, a month begins on Krishna Pratipada (just after prevPurnima) and ends on Purnima (nextPurnima).
  // An Adhika Masa is intercalated between Nija Krishna Paksha and Nija Shukla Paksha,
  // so both the Shukla and Krishna Paksha of the Adhika lunation carry the same month index (`amantaIdx`).
  const curDiff = getMoonSunDifference(refDate);
  const isShukla = curDiff < 180;
  const purnimantaIdx = (isShukla || isAdhika) ? amantaIdx : (amantaIdx + 1) % 12;
  const purnimantaName = isAdhika
    ? `अधिक ${HINDU_MONTHS_NAMES[purnimantaIdx]}`
    : isKshaya
    ? `क्षय ${HINDU_MONTHS_NAMES[amantaIdx]}-${HINDU_MONTHS_NAMES[secondKshayaIdx]}`
    : HINDU_MONTHS_NAMES[purnimantaIdx];

  return {
    isAdhika,
    isKshaya,
    amantaName,
    purnimantaName,
    amantaIdx,
    purnimantaIdx,
    prevNM,
    nextNM,
    prevPurnima,
    nextPurnima,
    currentMonthAmavasya: isShukla ? prevNM : nextNM,
    currentMonthPurnima: nextPurnima
  };
}

export function calculateAgnivasa(tithiNumber: number, varaNumber: number): {
  vasaHindi: string;
  isAuspicious: boolean;
  formulaDescHindi: string;
  exceptionHindi: string;
} {
  // Muhurta Chintamani: (Tithi + Vara + 1) % 4
  // Vara: Sunday=1 to Saturday=7
  const v = varaNumber + 1;
  const val = (tithiNumber + v + 1) % 4;

  let vasaHindi = 'पृथ्वी पर (अति शुभ)';
  let isAuspicious = true;
  if (val === 2) {
    vasaHindi = 'पाताल में (धननाशक / मध्यम)';
    isAuspicious = false;
  } else if (val === 0) {
    vasaHindi = 'आकाश / स्वर्ग में (कष्टप्रद / त्याज्य)';
    isAuspicious = false;
  }

  return {
    vasaHindi,
    isAuspicious,
    formulaDescHindi: `(तिथि ${tithiNumber} + वार ${v} + 1) % 4 = शेष ${val}`,
    exceptionHindi: 'नित्य कर्म, नवरात्र, दुर्गा पूजा, शिव विवाह, तीर्थ स्नान या ग्रहण काल में अग्निवास विचार की आवश्यकता नहीं होती।'
  };
}

export function calculateShivavasa(tithiNumber: number): {
  vasaHindi: string;
  isAuspicious: boolean;
  formulaDescHindi: string;
} {
  // Rudrayamala / Muhurta Chintamani: (Tithi * 2 + 5) % 7
  const val = (tithiNumber * 2 + 5) % 7;
  const SHIVAVASA_TABLE: Record<number, { vasa: string; isAuspicious: boolean }> = {
    1: { vasa: 'कैलाश पर (शुभ / सुख-शान्ति)', isAuspicious: true },
    2: { vasa: 'माँ गौरी के सान्निध्य में (शुभ / सर्वसुख)', isAuspicious: true },
    3: { vasa: 'वृषभारूढ़ / नन्दी पर (शुभ / अभीष्ट सिद्धि)', isAuspicious: true },
    4: { vasa: 'सभा में (मध्यम / संताप)', isAuspicious: false },
    5: { vasa: 'भोजन में (कष्ट / पीड़ा)', isAuspicious: false },
    6: { vasa: 'क्रीड़ा में (कष्ट)', isAuspicious: false },
    0: { vasa: 'श्मशान में (अशुभ / अनिष्ट)', isAuspicious: false }
  };
  const res = SHIVAVASA_TABLE[val] || SHIVAVASA_TABLE[1];

  return {
    vasaHindi: res.vasa,
    isAuspicious: res.isAuspicious,
    formulaDescHindi: `(तिथि ${tithiNumber} × 2 + 5) % 7 = शेष ${val}`
  };
}

export function calculatePanchaka(moonLongitude: number, varaNumber: number): {
  isPanchaka: boolean;
  nameHindi: string;
  significanceHindi: string;
  remedyHindi?: string;
} {
  // Panchaka nakshatras: Dhanishtha (from 293°20'), Shatabhisha, Purva Bhadrapada, Uttara Bhadrapada, Revati (up to 360°)
  if (moonLongitude < 293.3333333333333) {
    return {
      isPanchaka: false,
      nameHindi: 'पंचक रहित (शुभ)',
      significanceHindi: 'चन्द्रमा पंचक नक्षत्रों में नहीं है, समस्त कार्य शुभ हैं।'
    };
  }

  const PANCHAKA_BY_DAY: Record<number, { name: string; sig: string; rem: string }> = {
    0: { name: 'रोग पंचक', sig: 'शारीरिक कष्ट व अस्वस्थता कारक।', rem: 'रुद्राभिषेक अथवा महामृत्युंजय जप करें।' },
    1: { name: 'राज पंचक', sig: 'सरकारी कार्य, संपत्ति क्रय व पद-प्रतिष्ठा हेतु शुभ।', rem: 'शुभ कार्यों में कोई दोष नहीं।' },
    2: { name: 'अग्नि पंचक', sig: 'अग्नि भय, गृह निर्माण व छत डालना वर्जित।', rem: 'अग्नि कार्य व दक्षिण दिशा यात्रा त्यागें।' },
    3: { name: 'दोष रहित पंचक', sig: 'सामान्य कार्य हेतु शुभ।', rem: 'विशिष्ट वर्जित कर्म न करें।' },
    4: { name: 'दोष रहित पंचक', sig: 'सामान्य कार्य हेतु शुभ।', rem: 'विशिष्ट वर्जित कर्म न करें।' },
    5: { name: 'चोर पंचक', sig: 'यात्रा, आर्थिक लेन-देन व व्यापार आरम्भ त्याज्य।', rem: 'धन का निवेश सावधानी से करें।' },
    6: { name: 'मृत्यु पंचक', sig: 'दुर्घटना भय व अत्यधिक कष्ट कारक।', rem: 'जोखिम भरे कार्य व यात्राएं पूर्णतः टालें।' }
  };

  const p = PANCHAKA_BY_DAY[varaNumber] || PANCHAKA_BY_DAY[1];
  return {
    isPanchaka: true,
    nameHindi: p.name,
    significanceHindi: p.sig,
    remedyHindi: p.rem
  };
}

export function calculateBhadra(
  tithiNumber: number,
  karanaIndex: number,
  moonLongitude: number,
  karanaStart: Date,
  karanaEnd: Date,
  fmtTimeFn: (d: Date) => string
): {
  hasBhadra: boolean;
  vasaHindi: string;
  timingHindi: string;
  isAvoidable: boolean;
  mukhaPuchhaTiming?: string;
} {
  // Vishti Karana check
  // Chara Karana sequence: 1=Bava, 2=Balava, ..., 6=Vanija, 7=Vishti;
  // repeat through index 56.  Fixed indices 0 and 57–59 are never Vishti.
  const isVishti = karanaIndex >= 7 && karanaIndex <= 56 && karanaIndex % 7 === 0;
  if (!isVishti) {
    return {
      hasBhadra: false,
      vasaHindi: 'भद्रा वास नहीं है',
      timingHindi: 'आज भद्रा का प्रभाव नहीं है (शुभ दिन)',
      isAvoidable: false
    };
  }

  // Bhadra Vasa based on Moon Sign
  const moonSignIdx = Math.floor(moonLongitude / 30);
  let vasaHindi = 'मृत्युलोक (पृथ्वी) में वास';
  let isAvoidable = true;

  // Muhurta Chintamani Bhadra-vasa as summarized in IGNOU's Karana Sadhana:
  // Mesha/Vrishabha/Mithuna/Vrishchika -> Svarga;
  // Kanya/Tula/Dhanu/Makara -> Patala;
  // Karka/Simha/Kumbha/Meena -> Mrityuloka.
  if ([0, 1, 2, 7].includes(moonSignIdx)) {
    vasaHindi = 'स्वर्गलोक में वास (कल्याणकारी / पृथ्वी पर कोई अनिष्ट नहीं)';
    isAvoidable = false;
  } else if ([5, 6, 8, 9].includes(moonSignIdx)) {
    vasaHindi = 'पाताललोक में वास (धन प्रदायिनी / पृथ्वी पर कोई अनिष्ट नहीं)';
    isAvoidable = false;
  } else {
    vasaHindi = 'मृत्युलोक (पृथ्वी) में वास (सर्वथा त्याज्य - समस्त शुभ कार्य वर्जित)';
    isAvoidable = true;
  }

  const timingHindi = `${fmtTimeFn(karanaStart)} से ${fmtTimeFn(karanaEnd)} तक`;

  return {
    hasBhadra: true,
    vasaHindi,
    timingHindi,
    isAvoidable,
    mukhaPuchhaTiming: 'भद्रा मुख काल प्रथम 5 घटी (अति त्याज्य) एवं भद्रा पुच्छ काल अन्तिम 3 घटी'
  };
}

export function formatLocalTimeWithDayOffset(
  eventDate: Date | null,
  localMidnightUtcMs: number,
  effectiveTzOffset: number,
  timezoneId?: string,
  fallbackStr: string = '--:--'
): string {
  if (!eventDate) return fallbackStr;

  let timeStr = '';
  if (timezoneId) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      timeStr = dtf.format(eventDate);
    } catch {
      // Fall through
    }
  }
  if (!timeStr) {
    const localMs = eventDate.getTime() + effectiveTzOffset * 3600000;
    const localD = new Date(localMs);
    let h = localD.getUTCHours();
    const m = localD.getUTCMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    if (h > 12) h -= 12;
    if (h === 0) h = 12;
    timeStr = `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m} ${ampm}`;
  }

  const eventMs = eventDate.getTime();
  let dayDiff = Math.floor((eventMs - localMidnightUtcMs) / 86400000);
  // The local civil day is not always 24 elapsed hours: DST fall-back produces
  // a 25-hour day, and spring-forward a 23-hour day. Compare IANA calendar
  // dates instead of elapsed milliseconds to avoid false (+1 दिन) labels.
  if (timezoneId) {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId, year: 'numeric', month: 'numeric', day: 'numeric'
      });
      const localDateIndex = (date: Date): number => {
        const map: Record<string, number> = {};
        formatter.formatToParts(date).forEach(part => {
          if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
            map[part.type] = Number(part.value);
          }
        });
        if (![map.year, map.month, map.day].every(Number.isInteger)) throw new Error('Invalid local calendar date');
        const civilDate = new Date(0);
        civilDate.setUTCFullYear(map.year, map.month - 1, map.day);
        civilDate.setUTCHours(0, 0, 0, 0);
        return civilDate.getTime() / 86400000;
      };
      dayDiff = localDateIndex(eventDate) - localDateIndex(new Date(localMidnightUtcMs));
    } catch {
      // Fixed-offset calculation remains the only available fallback.
    }
  }

  if (dayDiff > 0) {
    return `${timeStr} (+${dayDiff} दिन)`;
  } else if (dayDiff < 0) {
    return `${timeStr} (${dayDiff} दिन)`;
  }
  return timeStr;
}

