/**
 * Authentic Vedic Birth Time Rectification (BTR) Engine (जन्म समय शोधन इंजन)
 *
 * Classical & Multi-System Methodology:
 * 1. BPHS Ch. 4 (Pranapada Lagna):
 *    - Computed from exact local sunrise (via calculateSunriseSunset) and True Sidereal Sun longitude.
 *    - Vighatis (Palas) elapsed from sunrise = minutesFromSunrise * 2.5.
 *    - Base point from Sun's Rashi modality:
 *      Movable (Chara: 0,3,6,9) -> Same Rashi
 *      Fixed (Sthira: 1,4,7,10) -> 9th from Sun's Rashi (+240°)
 *      Dual (Dvisvabhava: 2,5,8,11) -> 5th from Sun's Rashi (+120°)
 *    - Pranapada = normalizeDeg(baseLongitude + vighatis * 2.0).
 *    - Nisheka / Birth purity rule: Pranapada Rashi in Trine (1, 5, 9) or 7th to Janma Lagna or Moon Rashi.
 * 2. Prasna Marga & Brihat Jataka (Kunda Method):
 *    - Exact Sidereal Ascendant (calculateVedicPlanets / calculateAscendant) * 81 mod 360.
 *    - Kunda Nakshatra in Trine (1, 10, 19 mod 9 === 0) or Samasaptama to Janma (Moon) Nakshatra.
 * 3. Divisional (Varga) Boundary & Karaka Alignment:
 *    - Evaluates D1 (Rashi), D3 (Drekkana), D4 (Chaturthamsha), D7 (Saptamsha),
 *      D9 (Navamsha), D10 (Dashamsha), D12 (Dwadashamsha), D24 (Chaturvimshamsha), D60 (Shashtiamsha).
 *    - Detects Sandhi (cusp boundary proximity) in D1, D9, D10, D60 and warns when small time shifts alter Varga Lagnas.
 * 4. Vimshottari Dasha & Major Life Event Verification:
 *    - Matches supplied life events (marriage, career, childbirth, education, property, health, relocation, etc.)
 *      against running Mahadasha, Antardasha, and Pratyantardasha lords at the event date.
 *    - Evaluates whether the active Dasha lords rule, occupy, or aspect the event-relevant Houses in D1 and corresponding Varga charts.
 * 5. Jaimini Chara Karaka & Arudha Pada Verification:
 *    - Uses actual Atmakaraka (AK), Amatyakaraka (AmK), Putrakaraka (PK), Gnatikaraka (GK), Darakaraka (DK),
 *      Karakamsha, Arudha Lagna (AL), and Upapada Lagna (UL) to verify life events and Lagna stability.
 * 6. KP (Krishnamurti Padhdhati) Cusp Sub-Lord & Significator Verification:
 *    - Evaluates KP Placidus Cusp Sub-Lords (1st, 7th, 10th, 5th, 4th, etc.) and 4-fold significators
 *      against running Dasha lords and Ruling Planets.
 * 7. Secondary Tattva / Vighatika Indicator:
 *    - Included ONLY as a low-weight secondary traditional indicator, never as the primary shortcut.
 * 8. Epistemic Honesty & Anti-False-Precision:
 *    - Never claims an exact rectified time from insufficient evidence (e.g., 0 or 1 life events, or wide uncertainty window).
 *    - Explicitly reports confidence ('high' | 'moderate' | 'low' | 'insufficient_evidence') and warnings.
 */

import {
  NAKSHATRAS,
  ZODIAC_SIGNS,
  normalizeDeg,
  getAyanamsha,
  calculateVedicPlanets,
  calculateDailyPanchang,
  ensureValidAstroDate,
  ensureValidCoordinates,
  PlanetPosition,
  HouseCusp
} from './astronomy.ts';
import { getVargaSignIndex } from './vargaEngine.ts';
import { calculateVimshottariDasha } from './dashaEngine.ts';
import { resolveStableBtrDashaAtEvent } from './btrEventDateEvidence.ts';
import { calculateJaimini } from './jaiminiEngine.ts';
import { calculateKPSystem, getKPSubLord } from './kpEngine.ts';
import { utcToLocalDetails } from './timezoneEngine.ts';
import { resolveBtrTimezoneEvidence } from './btrTimezoneEvidence.ts';
import { resolveBtrCandidateSunrise, generateBtrCandidateOffsets } from './btrSunriseEvidence.mjs';
import { planBtrAdaptiveRefinement, type BtrAdaptiveRefinementEvidence } from './btrAdaptiveRefinement.mjs';
import { bracketBtrVargaBoundaries, type BtrAstronomicalBoundaryEvidence, type BtrVerifiedCuspBracket } from './btrAstronomicalBoundary.mjs';
import { buildBtrAyanamshaSensitivity, type BtrAyanamshaSensitivityEvidence } from './btrAyanamshaSensitivity.mjs';

export type BTREventType =
  | 'marriage'
  | 'childbirth'
  | 'career'
  | 'education'
  | 'property'
  | 'health'
  | 'relocation'
  | 'loss'
  | 'other';

export interface BTREventInput {
  event: string;
  eventType?: BTREventType;
  approxYear: number;
  month?: number; // 1-12
  day?: number;   // 1-31
  notes?: string;
}

export interface BTRInput {
  date: Date;
  gender: 'Male' | 'Female';
  latitude: number;
  longitude: number;
  timezoneOffsetHours?: number;
  timezoneId?: string;
  localHour?: number;
  localMinute?: number;
  localSecond?: number;
  /** @deprecated Phase405: unverified clock-minute sunrise is ignored; only observed UTC event timestamps are authoritative. */
  sunriseMinutes?: number;
  uncertaintyMinutes?: number; // Default ±15 min search window
  stepSeconds?: number;        // Default adaptive step (60s or 120s)
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP'; // Default 'Lahiri'
  houseSystem?: 'Equal' | 'WholeSign' | 'Sripati' | 'Placidus';
  knownLifeEvents?: BTREventInput[];
}

export type BTRConfidenceLevel = 'high' | 'moderate' | 'low' | 'insufficient_evidence';

export interface BTRSupportingFactor {
  category: 'pranapada' | 'kunda' | 'varga' | 'dasha_event' | 'jaimini' | 'kp' | 'moon_lagna' | 'tattva';
  weight: number;
  score: number;
  passed: boolean;
  titleHindi: string;
  detailHindi: string;
}

export interface BTRCandidate {
  rank: number;
  candidateDateUtc: Date;
  timeFormatted: string;
  time24Formatted: string;
  offsetSeconds: number;
  offsetMinutes: number;
  sunriseReferenceUtcMs: number;
  elapsedSecondsFromSunrise: number;
  score: number; // 0 to 100
  confidence: BTRConfidenceLevel;
  lagnaSignIndex: number;
  lagnaLongitudeDegrees: number;
  lagnaSignHindi: string;
  lagnaDegreeFormatted: string;
  navamshaSignIndex: number;
  navamshaSignHindi: string;
  dashamshaSignIndex: number;
  dashamshaSignHindi: string;
  shashtiamshaSignIndex: number;
  shashtiamshaSignHindi: string;
  moonSignIndex: number;
  moonSignHindi: string;
  moonNakshatraHindi: string;
  pranapadaSignIndex: number;
  pranapadaSignHindi: string;
  pranapadaAligned: boolean;
  kundaNakshatraIndex: number;
  kundaNakshatraHindi: string;
  kundaAligned: boolean;
  kpLagnaStarLord: string;
  kpLagnaSubLord: string;
  jaiminiAtmakaraka: string;
  jaiminiArudhaLagnaHindi: string;
  jaiminiUpapadaLagnaHindi: string;
  eventAlignmentCount: number;
  totalEventsEvaluated: number;
  supportingFactors: BTRSupportingFactor[];
  warnings: string[];
}

export interface BTRResult {
  originalTimeFormatted: string;
  suggestedRectifiedTimeFormatted: string;
  rectifiedTimeFormatted: string;
  shiftSeconds: number;
  confidence: BTRConfidenceLevel;
  confidenceHindi: string;
  isExactClaimAllowed: boolean;
  uncertaintyWindowMinutes: number;
  candidates: BTRCandidate[];
  topCandidate: BTRCandidate;
  warnings: string[];
  refinementEvidence: BtrAdaptiveRefinementEvidence;
  astronomicalBoundaryEvidence: BtrAstronomicalBoundaryEvidence;
  ayanamshaSensitivity: { baseline: BtrAyanamshaSensitivityEvidence; top: BtrAyanamshaSensitivityEvidence; kpSublordMode: 'KP_New' };
  verifiedBoundaryBrackets: BtrVerifiedCuspBracket[];
  sunriseEvidence: {
    convention: 'geometric-solar-centre-no-refraction';
    baselineReferenceUtcMs: number;
    topReferenceUtcMs: number;
    baselineElapsedSeconds: number;
    topElapsedSeconds: number;
    crossedSunriseBoundary: boolean;
  };
  supportingFactorsSummary: BTRSupportingFactor[];
  tattvaResult: {
    currentTattva: string;
    currentTattvaHindi: string;
    isGenderMatched: boolean;
    genderMatchHindi: string;
    recommendedWindowStart: string;
    recommendedWindowEnd: string;
  };
  kundaResult: {
    kundaDegree: number;
    kundaNakshatra: string;
    kundaAligned: boolean;
    kundaStatusHindi: string;
  };
  pranapadaResult: {
    pranapadaDegree: number;
    pranapadaSignHindi: string;
    pranapadaAligned: boolean;
    harmonyStatusHindi: string;
  };
  verdictHindi: string;
}

const TATTVA_ORDER = [
  { name: 'Prithvi', hindi: 'पृथ्वी तत्त्व', maleAffinity: true, minutesDuration: 6 },
  { name: 'Jala', hindi: 'जल तत्त्व', maleAffinity: false, minutesDuration: 12 },
  { name: 'Agni', hindi: 'अग्नि तत्त्व', maleAffinity: true, minutesDuration: 18 },
  { name: 'Vayu', hindi: 'वायु तत्त्व', maleAffinity: false, minutesDuration: 24 },
  { name: 'Akasha', hindi: 'आकाश तत्त्व', maleAffinity: true, minutesDuration: 30 }
];

interface EventRuleSpec {
  type: BTREventType;
  labelHindi: string;
  d1Houses: number[];      // 1-indexed houses
  vargaDivision: number;   // Relevant Varga (e.g., D9=9, D10=10, D7=7, D4=4, D24=24, D6=6)
  vargaCode: string;
  vargaHouses: number[];
  naturalKarakas: string[];
  jaiminiKarakas: ('AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK')[];
  jaiminiArudhaHouses: number[]; // 1=AL, 12=UL, 10=A10, 5=A5, 4=A4, 6=A6
  kpCusps: number[];             // Relevant KP cusps (e.g., [2, 7, 11] for marriage)
}

const EVENT_RULES: Record<BTREventType, EventRuleSpec> = {
  marriage: {
    type: 'marriage',
    labelHindi: 'विवाह / दांपत्य',
    d1Houses: [7, 2, 11, 1],
    vargaDivision: 9,
    vargaCode: 'D9 (नवांश)',
    vargaHouses: [7, 1, 2, 11],
    naturalKarakas: ['Venus', 'Jupiter'],
    jaiminiKarakas: ['DK', 'AK'],
    jaiminiArudhaHouses: [12, 7], // UL (A12), Darapada (A7)
    kpCusps: [2, 7, 11]
  },
  childbirth: {
    type: 'childbirth',
    labelHindi: 'संतान प्राप्ति',
    d1Houses: [5, 2, 9, 11],
    vargaDivision: 7,
    vargaCode: 'D7 (सप्तांश)',
    vargaHouses: [5, 1, 9, 11],
    naturalKarakas: ['Jupiter'],
    jaiminiKarakas: ['PK'],
    jaiminiArudhaHouses: [5, 9], // Putrapada (A5), Bhagyapada (A9)
    kpCusps: [2, 5, 11]
  },
  career: {
    type: 'career',
    labelHindi: 'आजीविका / पदोन्नति',
    d1Houses: [10, 6, 11, 2, 1],
    vargaDivision: 10,
    vargaCode: 'D10 (दशांश)',
    vargaHouses: [10, 1, 6, 11, 2],
    naturalKarakas: ['Sun', 'Saturn', 'Mercury', 'Jupiter'],
    jaiminiKarakas: ['AmK', 'AK'],
    jaiminiArudhaHouses: [10, 1], // Rajyapada (A10), Arudha Lagna (AL)
    kpCusps: [2, 6, 10, 11]
  },
  education: {
    type: 'education',
    labelHindi: 'उच्च शिक्षा / परीक्षा सफलता',
    d1Houses: [4, 5, 9, 11, 2],
    vargaDivision: 24,
    vargaCode: 'D24 (चतुर्विंशांश)',
    vargaHouses: [4, 5, 9, 1, 11],
    naturalKarakas: ['Mercury', 'Jupiter'],
    jaiminiKarakas: ['PK', 'AmK'],
    jaiminiArudhaHouses: [4, 5, 9],
    kpCusps: [4, 9, 11]
  },
  property: {
    type: 'property',
    labelHindi: 'भूमि / भवन / वाहन प्राप्ति',
    d1Houses: [4, 11, 2, 12],
    vargaDivision: 4,
    vargaCode: 'D4 (चतुर्थांश)',
    vargaHouses: [4, 1, 11, 2],
    naturalKarakas: ['Mars', 'Venus'],
    jaiminiKarakas: ['MK'],
    jaiminiArudhaHouses: [4],
    kpCusps: [4, 11, 12]
  },
  health: {
    type: 'health',
    labelHindi: 'स्वास्थ्य संकट / शल्य चिकित्सा',
    d1Houses: [6, 8, 12, 1],
    vargaDivision: 6,
    vargaCode: 'D6 (षष्ठांश)',
    vargaHouses: [6, 8, 1, 12],
    naturalKarakas: ['Saturn', 'Mars', 'Rahu', 'Ketu'],
    jaiminiKarakas: ['GK', 'AK'],
    jaiminiArudhaHouses: [6, 8],
    kpCusps: [1, 6, 8, 12]
  },
  relocation: {
    type: 'relocation',
    labelHindi: 'विदेश यात्रा / स्थान परिवर्तन',
    d1Houses: [3, 9, 12, 4, 7],
    vargaDivision: 4,
    vargaCode: 'D4 (चतुर्थांश)',
    vargaHouses: [3, 9, 12, 4],
    naturalKarakas: ['Rahu', 'Moon', 'Venus'],
    jaiminiKarakas: ['BK', 'MK'],
    jaiminiArudhaHouses: [3, 9, 12],
    kpCusps: [3, 9, 12]
  },
  loss: {
    type: 'loss',
    labelHindi: 'वित्तीय हानि / संकट / वियोग',
    d1Houses: [8, 12, 6, 2],
    vargaDivision: 30,
    vargaCode: 'D30 (त्रिंशांश)',
    vargaHouses: [8, 12, 6, 1],
    naturalKarakas: ['Saturn', 'Rahu', 'Ketu', 'Mars'],
    jaiminiKarakas: ['GK'],
    jaiminiArudhaHouses: [8, 12, 6],
    kpCusps: [6, 8, 12]
  },
  other: {
    type: 'other',
    labelHindi: 'प्रमुख जीवन घटना',
    d1Houses: [1, 5, 9, 10, 11],
    vargaDivision: 9,
    vargaCode: 'D9 (नवांश)',
    vargaHouses: [1, 5, 9, 10],
    naturalKarakas: ['Jupiter', 'Sun', 'Moon'],
    jaiminiKarakas: ['AK', 'AmK'],
    jaiminiArudhaHouses: [1, 9, 10],
    kpCusps: [1, 9, 10, 11]
  }
};

/**
 * Classifies free-text or typed event description into a canonical BTREventType.
 */
export function classifyBTREventType(event: BTREventInput): BTREventType {
  if (event.eventType && EVENT_RULES[event.eventType]) {
    return event.eventType;
  }
  const raw = (event.event || '').toLowerCase().trim();
  if (/marriage|wedding|vivah|shaadi|विवाह|शादी|सगाई|दांपत्य|पत्नी|पति/.test(raw)) {
    return 'marriage';
  }
  if (/child|birth|son|daughter|baby|santan|putra|संतान|पुत्र|पुत्री|बच्चा/.test(raw)) {
    return 'childbirth';
  }
  if (/job|career|promotion|business|work|service|employment|नौकरी|व्यापार|पदोन्नति|कर्म|आजीविका|पद/.test(raw)) {
    return 'career';
  }
  if (/house|home|property|land|vehicle|car|flat|griha|मकान|भूमि|वाहन|घर|सम्पत्ति|गृह/.test(raw)) {
    return 'property';
  }
  if (/education|degree|college|exam|study|graduation|phd|शिक्षा|परीक्षा|डिग्री|विद्या|कॉलेज/.test(raw)) {
    return 'education';
  }
  if (/health|illness|surgery|accident|disease|hospital|injury|रोग|बीमारी|दुर्घटना|स्वास्थ्य|ऑपरेशन|चोट/.test(raw)) {
    return 'health';
  }
  if (/abroad|foreign|travel|relocation|move|transfer|migration|विदेश|यात्रा|स्थानांतरण|तबादला|प्रवास/.test(raw)) {
    return 'relocation';
  }
  if (/loss|bereavement|death|divorce|separation|debt|हानि|मृत्यु|वियोग|तलाक|संकट|ऋण/.test(raw)) {
    return 'loss';
  }
  return 'other';
}

function format12HourTime(totalSecondsOfDay: number): string {
  const norm = ((Math.round(totalSecondsOfDay) % 86400) + 86400) % 86400;
  let h = Math.floor(norm / 3600);
  const rem = norm % 3600;
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s} ${ampm}`;
}

function format24HourTime(totalSecondsOfDay: number): string {
  const norm = ((Math.round(totalSecondsOfDay) % 86400) + 86400) % 86400;
  const h = Math.floor(norm / 3600);
  const rem = norm % 3600;
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Computes exact BPHS Pranapada Lagna longitude (0-360° sidereal).
 * BPHS Ch. 4:
 * - Convert elapsed time from local sunrise into Vighatis (Palas): 1 minute = 2.5 Vighatis.
 * - Divide Vighatis by 15 -> Rashi elapsed = Vighatis / 15 = Vighatis * 2 degrees.
 * - Base sign depends on Sun's sidereal Rashi modality:
 *   Movable (0, 3, 6, 9): Sun's exact longitude
 *   Fixed (1, 4, 7, 10): Sun's exact longitude + 240° (9th sign)
 *   Dual (2, 5, 8, 11): Sun's exact longitude + 120° (5th sign)
 */
export function calculateAuthenticPranapada(
  minutesFromSunrise: number,
  sunSiderealLongitude: number
): {
  pranapadaLongitude: number;
  pranapadaSignIndex: number;
  pranapadaSignHindi: string;
  vighatisFromSunrise: number;
} {
  const normMinutes = ((minutesFromSunrise % 1440) + 1440) % 1440;
  const vighatis = normMinutes * 2.5;
  const sunNorm = normalizeDeg(sunSiderealLongitude);
  const sunSignIdx = Math.floor(sunNorm / 30);
  const modality = sunSignIdx % 3; // 0 = Movable (Chara), 1 = Fixed (Sthira), 2 = Dual (Dvisvabhava)
  const modalityOffsetDeg = modality === 0 ? 0 : modality === 1 ? 240 : 120;

  // 15 Vighatis = 1 Rashi (30°), so 1 Vighati = 2°
  const pranapadaLongitude = normalizeDeg(sunNorm + modalityOffsetDeg + vighatis * 2.0);
  const pranapadaSignIndex = Math.floor(pranapadaLongitude / 30);

  return {
    pranapadaLongitude,
    pranapadaSignIndex,
    pranapadaSignHindi: ZODIAC_SIGNS[pranapadaSignIndex].hindiName,
    vighatisFromSunrise: vighatis
  };
}

/**
 * Computes classical Kunda longitude (Lagna * 81 mod 360) and checks Nakshatra alignment
 * with Janma (Moon) Nakshatra.
 * Classical rule (Prasna Marga / Brihat Jataka):
 * Kunda Nakshatra should fall in Janma, Anujanma (10th), or Trijanma (19th) Nakshatra
 * (i.e. same star-lord trine: (kundaNakIdx - moonNakIdx) % 9 === 0) or Samasaptama (14th).
 */
export function calculateAuthenticKunda(
  ascendantSiderealLongitude: number,
  moonSiderealLongitude: number
): {
  kundaLongitude: number;
  kundaNakshatraIndex: number;
  kundaNakshatraHindi: string;
  moonNakshatraIndex: number;
  moonNakshatraHindi: string;
  isTrineToMoonNak: boolean;
  isAdjacentOrHarmonious: boolean;
} {
  const kundaLongitude = normalizeDeg(ascendantSiderealLongitude * 81);
  const nakSpan = 360 / 27;
  const kundaNakshatraIndex = Math.min(26, Math.floor(kundaLongitude / nakSpan));
  const moonNakshatraIndex = Math.min(26, Math.floor(normalizeDeg(moonSiderealLongitude) / nakSpan));

  const diff = (kundaNakshatraIndex - moonNakshatraIndex + 27) % 27;
  const isTrineToMoonNak = diff % 9 === 0; // 1st (0), 10th (9), 19th (18)
  const isSamasaptama = diff === 13 || diff === 14;
  // Also check if within ±1 nakshatra of trine (fine proximity)
  const isNearTrine = [1, 8, 10, 17, 19, 26].includes(diff);

  return {
    kundaLongitude,
    kundaNakshatraIndex,
    kundaNakshatraHindi: NAKSHATRAS[kundaNakshatraIndex].hindiName,
    moonNakshatraIndex,
    moonNakshatraHindi: NAKSHATRAS[moonNakshatraIndex].hindiName,
    isTrineToMoonNak,
    isAdjacentOrHarmonious: isTrineToMoonNak || isSamasaptama || isNearTrine
  };
}

/**
 * Checks whether planet `planetName` rules, occupies, or aspects any of `targetHouses`
 * relative to `referenceLagnaSignIdx` in a given divisional chart.
 */
function checkPlanetHouseConnection(
  planetName: string,
  targetHouses: number[],
  referenceLagnaSignIdx: number,
  planetSignIndices: Record<string, number>
): {
  connected: boolean;
  reasonsHindi: string[];
} {
  const reasonsHindi: string[] = [];
  const pSignIdx = planetSignIndices[planetName];
  if (pSignIdx === undefined) {
    return { connected: false, reasonsHindi };
  }

  const pHouse = ((pSignIdx - referenceLagnaSignIdx + 12) % 12) + 1;

  // 1. Occupancy
  if (targetHouses.includes(pHouse)) {
    reasonsHindi.push(`${pHouse}वें भाव में स्थित`);
  }

  // 2. Lordship
  for (const h of targetHouses) {
    const signOfHouse = (referenceLagnaSignIdx + h - 1) % 12;
    const lordOfHouse = ZODIAC_SIGNS[signOfHouse].lord;
    if (lordOfHouse === planetName) {
      reasonsHindi.push(`${h}वें भाव का स्वामी`);
    }
  }

  // 3. Parashari Graha Drishti (7th for all; Mars 4,8; Jupiter 5,9; Saturn 3,10; Rahu/Ketu 5,9)
  const aspectOffsets = [6]; // 7th house from planet = +6 signs
  if (planetName === 'Mars') aspectOffsets.push(3, 7);
  if (planetName === 'Jupiter' || planetName === 'Rahu' || planetName === 'Ketu') aspectOffsets.push(4, 8);
  if (planetName === 'Saturn') aspectOffsets.push(2, 9);

  for (const offset of aspectOffsets) {
    const aspectedSign = (pSignIdx + offset) % 12;
    const aspectedHouse = ((aspectedSign - referenceLagnaSignIdx + 12) % 12) + 1;
    if (targetHouses.includes(aspectedHouse)) {
      reasonsHindi.push(`${aspectedHouse}वें भाव पर दृष्टि`);
      break;
    }
  }

  return {
    connected: reasonsHindi.length > 0,
    reasonsHindi
  };
}

/**
 * Evaluates a single candidate timestamp across all 7 Vedic astrological systems:
 * 1. Pranapada Lagna (BPHS Ch. 4)
 * 2. Kunda Nakshatra (Prasna Marga)
 * 3. Moon-Lagna & Varga Dignity / Sandhi Stability (D1, D9, D10, D60)
 * 4. Vimshottari Dasha & Life Events Alignment (D1 + Event-Specific Varga)
 * 5. Jaimini Chara Karakas, Karakamsha & Arudha Padas (AL, UL, A10, A5)
 * 6. KP Cusp Sub-Lords & 4-Fold Significators
 * 7. Secondary Tattva Indicator (low weight)
 */
function evaluateCandidateTime(params: {
  candidateDateUtc: Date;
  offsetSeconds: number;
  minutesFromSunrise: number;
  sunriseReferenceUtcMs: number;
  gender: 'Male' | 'Female';
  latitude: number;
  longitude: number;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  houseSystem: 'Equal' | 'WholeSign' | 'Sripati' | 'Placidus';
  timezoneId?: string;
  timezoneOffsetHours: number;
  events: BTREventInput[];
}): Omit<BTRCandidate, 'rank' | 'confidence'> {
  const {
    candidateDateUtc,
    offsetSeconds,
    minutesFromSunrise, sunriseReferenceUtcMs,
    gender,
    latitude,
    longitude,
    ayanamsha, houseSystem, timezoneId, timezoneOffsetHours,
    events
  } = params;

  // Convert each candidate UTC instant back through its own historical zone
  // offset. Adding a fixed number of seconds loses DST transition accuracy.
  const candidateLocal = utcToLocalDetails(candidateDateUtc, timezoneId, timezoneOffsetHours);
  const candidateLocalSeconds = candidateLocal.hour * 3600 + candidateLocal.minute * 60 + candidateLocal.second;

  // 1. Authoritative Planetary & House Calculation
  const chart = calculateVedicPlanets(candidateDateUtc, latitude, longitude, ayanamsha, { houseSystem });
  const { planets, ascendant, houses } = chart;

  const sun = planets.find(p => p.id === 'sun')!;
  const moon = planets.find(p => p.id === 'moon')!;
  const lagnaSignIdx = ascendant.signIndex;
  const moonSignIdx = moon.signIndex;

  // Map D1 planet signs
  const d1PlanetSigns: Record<string, number> = {};
  for (const p of planets) {
    d1PlanetSigns[p.name] = p.signIndex;
  }

  // Divisional Lagnas
  const d9LagnaSignIdx = getVargaSignIndex(ascendant.longitude, 9);
  const d10LagnaSignIdx = getVargaSignIndex(ascendant.longitude, 10);
  const d60LagnaSignIdx = getVargaSignIndex(ascendant.longitude, 60);

  const supportingFactors: BTRSupportingFactor[] = [];
  const candidateWarnings: string[] = [];

  // -------------------------------------------------------------------------
  // FACTOR A: Authentic BPHS Pranapada Lagna Alignment (Weight: 18)
  // -------------------------------------------------------------------------
  const pranapada = calculateAuthenticPranapada(minutesFromSunrise, sun.longitude);
  const distPranaFromLagna = (pranapada.pranapadaSignIndex - lagnaSignIdx + 12) % 12;
  const distPranaFromMoon = (pranapada.pranapadaSignIndex - moonSignIdx + 12) % 12;
  const distPranaFromD9Lagna = (pranapada.pranapadaSignIndex - d9LagnaSignIdx + 12) % 12;

  // BPHS Ch. 4: Human birth verified when Pranapada is in 1st, 5th, 9th (trines) or 7th/11th to Lagna or Moon, or matches D9 Lagna
  const isPranaTrineLagna = [0, 4, 8].includes(distPranaFromLagna);
  const isPranaKendraLagna = [0, 3, 6, 9].includes(distPranaFromLagna);
  const isPranaTrineMoon = [0, 4, 8, 6].includes(distPranaFromMoon);
  const isPranaD9Aligned = [0, 4, 8].includes(distPranaFromD9Lagna);

  let pranapadaScore = 4;
  let pranapadaAligned = false;
  let pranapadaDetail = `प्राणपद लग्न ${pranapada.pranapadaSignHindi} राशि में है।`;

  if (isPranaTrineLagna) {
    pranapadaScore = 18;
    pranapadaAligned = true;
    pranapadaDetail = `प्राणपद लग्न (${pranapada.pranapadaSignHindi}) जन्म लग्न (${ZODIAC_SIGNS[lagnaSignIdx].hindiName}) से त्रिकोण (${distPranaFromLagna + 1}वें भाव) में स्थित होकर बृहत् पराशर होरा शास्त्र के नियम की पूर्ण पुष्टि करता है।`;
  } else if (isPranaTrineMoon || isPranaD9Aligned) {
    pranapadaScore = 14;
    pranapadaAligned = true;
    pranapadaDetail = `प्राणपद लग्न (${pranapada.pranapadaSignHindi}) चन्द्र राशि अथवा नवांश लग्न के साथ शुभ त्रिकोण/समसप्तक सम्बन्ध बनाता है।`;
  } else if (isPranaKendraLagna) {
    pranapadaScore = 11;
    pranapadaAligned = true;
    pranapadaDetail = `प्राणपद लग्न (${pranapada.pranapadaSignHindi}) जन्म लग्न से केन्द्र (${distPranaFromLagna + 1}वें भाव) में स्थित है।`;
  } else {
    pranapadaDetail = `प्राणपद लग्न (${pranapada.pranapadaSignHindi}) जन्म लग्न (${ZODIAC_SIGNS[lagnaSignIdx].hindiName}) से ${distPranaFromLagna + 1}वें भाव में है (त्रिकोण से भिन्न)।`;
  }

  supportingFactors.push({
    category: 'pranapada',
    weight: 18,
    score: pranapadaScore,
    passed: pranapadaAligned,
    titleHindi: 'बृहत् पराशर प्राणपद लग्न परीक्षण',
    detailHindi: pranapadaDetail
  });

  // -------------------------------------------------------------------------
  // FACTOR B: Classical Kunda Nakshatra Method (Weight: 16)
  // -------------------------------------------------------------------------
  const kunda = calculateAuthenticKunda(ascendant.longitude, moon.longitude);
  let kundaScore = 3;
  let kundaDetail = `कुण्ड नक्षत्र ${kunda.kundaNakshatraHindi} है (चन्द्र नक्षत्र: ${kunda.moonNakshatraHindi})।`;

  if (kunda.isTrineToMoonNak) {
    kundaScore = 16;
    kundaDetail = `कुण्ड नक्षत्र (${kunda.kundaNakshatraHindi}) जन्म नक्षत्र (${kunda.moonNakshatraHindi}) से स्पष्ट त्रिकोण (जन्म/अनुजन्म/त्रिजन्म) में है — प्रश्न मार्ग के अनुसार यह शुद्ध लग्न का प्रबल प्रमाण है।`;
  } else if (kunda.isAdjacentOrHarmonious) {
    kundaScore = 11;
    kundaDetail = `कुण्ड नक्षत्र (${kunda.kundaNakshatraHindi}) जन्म नक्षत्र (${kunda.moonNakshatraHindi}) से समसप्तम अथवा निकटस्थ त्रिकोण सीमा में स्थित है।`;
  } else {
    kundaDetail = `कुण्ड नक्षत्र (${kunda.kundaNakshatraHindi}) जन्म नक्षत्र (${kunda.moonNakshatraHindi}) के त्रिकोण से बाहर है।`;
  }

  supportingFactors.push({
    category: 'kunda',
    weight: 16,
    score: kundaScore,
    passed: kunda.isAdjacentOrHarmonious,
    titleHindi: 'कुण्ड (लग्न × 81) नक्षत्र त्रिकोण परीक्षण',
    detailHindi: kundaDetail
  });

  // -------------------------------------------------------------------------
  // FACTOR C: Varga Lagna Stability & Moon-Lagna Relationship (Weight: 14)
  // -------------------------------------------------------------------------
  const degInSign = ascendant.degreeInSign;
  const isRashiSandhi = degInSign < 1.0 || degInSign > 29.0;
  const navamshaSpan = 30 / 9; // 3.3333°
  const degInNavamsha = degInSign % navamshaSpan;
  const isNavamshaSandhi = degInNavamsha < 0.25 || degInNavamsha > (navamshaSpan - 0.25);

  if (isRashiSandhi) {
    candidateWarnings.push(
      `लग्न राशि-संधि (${ascendant.degFormatted}) के अत्यंत निकट है; मात्र कुछ मिनट के अंतर से जन्म लग्न बदल सकता है।`
    );
  }
  if (isNavamshaSandhi) {
    candidateWarnings.push(
      `नवांश लग्न (D9) संधि सीमा पर है; सूक्ष्म घटनाओं (विवाह/जीवनसाथी) से नवांश की पुष्टि आवश्यक है।`
    );
  }

  // Check relationship between D1 Lagna Lord, Moon Sign Lord, and D9 Lagna Lord
  const d1LagnaLord = ZODIAC_SIGNS[lagnaSignIdx].lord;
  const d9LagnaLord = ZODIAC_SIGNS[d9LagnaSignIdx].lord;
  const d10LagnaLord = ZODIAC_SIGNS[d10LagnaSignIdx].lord;
  const moonLord = ZODIAC_SIGNS[moonSignIdx].lord;

  const d1LagnaLordPlanet = planets.find(p => p.name === d1LagnaLord);
  const isLagnaLordStrong =
    d1LagnaLordPlanet &&
    ([1, 4, 5, 7, 9, 10, 11].includes(d1LagnaLordPlanet.house) ||
      d1LagnaLordPlanet.dignity === 'Exalted' ||
      d1LagnaLordPlanet.dignity === 'Moolatrikona' ||
      d1LagnaLordPlanet.dignity === 'Own');

  // Check if Moon or Lagna Lord connects to D9 Lagna
  const d9PlanetSigns: Record<string, number> = {};
  for (const p of planets) {
    d9PlanetSigns[p.name] = getVargaSignIndex(p.longitude, 9);
  }
  const moonInD9TrineOrKendra = [0, 3, 4, 6, 8, 9].includes((d9PlanetSigns['Moon'] - d9LagnaSignIdx + 12) % 12);
  const lagnaLordInD9TrineOrKendra = [0, 3, 4, 6, 8, 9].includes((d9PlanetSigns[d1LagnaLord] - d9LagnaSignIdx + 12) % 12);

  let vargaScore = 6;
  if (isLagnaLordStrong) vargaScore += 3;
  if (moonInD9TrineOrKendra) vargaScore += 3;
  if (lagnaLordInD9TrineOrKendra) vargaScore += 2;
  if (isRashiSandhi) vargaScore = Math.max(3, vargaScore - 2);

  supportingFactors.push({
    category: 'varga',
    weight: 14,
    score: Math.min(14, vargaScore),
    passed: vargaScore >= 9,
    titleHindi: 'वर्ग कुंडली (D1, D9, D10, D60) एवं चन्द्र-लग्न समन्वय',
    detailHindi: `लग्न: ${ZODIAC_SIGNS[lagnaSignIdx].hindiName} (स्वामी ${d1LagnaLord}), नवांश (D9): ${ZODIAC_SIGNS[d9LagnaSignIdx].hindiName} (स्वामी ${d9LagnaLord}), दशांश (D10): ${ZODIAC_SIGNS[d10LagnaSignIdx].hindiName} (स्वामी ${d10LagnaLord}), षष्ट्यंश (D60): ${ZODIAC_SIGNS[d60LagnaSignIdx].hindiName}, चन्द्र: ${ZODIAC_SIGNS[moonSignIdx].hindiName} (स्वामी ${moonLord})।`
  });

  // -------------------------------------------------------------------------
  // FACTOR D: Jaimini Chara Karakas, Karakamsha, AL & UL (Weight: 12)
  // -------------------------------------------------------------------------
  const jaimini = calculateJaimini(planets, ascendant, candidateDateUtc);
  const ak = jaimini.karakas.find(k => k.code === 'AK')!;
  const amk = jaimini.karakas.find(k => k.code === 'AmK')!;
  const dk = jaimini.karakas.find(k => k.code === 'DK')!;

  // Check relationship of Karakamsha and Arudha Lagna (AL) with D1/D9 Lagna
  const distKarakamshaToD9Lagna = (d9LagnaSignIdx - jaimini.karakamsha.signIndex + 12) % 12;
  const distALToLagna = (jaimini.arudhaLagna.signIndex - lagnaSignIdx + 12) % 12;

  const isKarakamshaHarmonious = [0, 3, 4, 6, 8, 9, 10].includes(distKarakamshaToD9Lagna);
  const isALHarmonious = ![5, 7, 11].includes(distALToLagna); // AL not in Dusthana (6, 8, 12) from Lagna

  let jaiminiBaseScore = 5;
  if (isKarakamshaHarmonious) jaiminiBaseScore += 4;
  if (isALHarmonious) jaiminiBaseScore += 3;

  supportingFactors.push({
    category: 'jaimini',
    weight: 12,
    score: Math.min(12, jaiminiBaseScore),
    passed: jaiminiBaseScore >= 8,
    titleHindi: 'जैमिनी आत्मकारक, कारकांश एवं आरूढ़ पद (AL/UL) परीक्षण',
    detailHindi: `आत्मकारक (AK): ${ak.planetHindi}, अमात्यकारक (AmK): ${amk.planetHindi}, दाराकारक (DK): ${dk.planetHindi}। कारकांश लग्न: ${jaimini.karakamsha.signHindiName}, आरूढ़ लग्न (AL): ${jaimini.arudhaLagna.signHindiName}, उपपद लग्न (UL): ${jaimini.upapadaLagna.signHindiName}।`
  });

  // -------------------------------------------------------------------------
  // FACTOR E: KP Placidus Cusp Sub-Lords & Significators (Weight: 12)
  // -------------------------------------------------------------------------
  // Phase409: KP sub-lord evidence must match the app's dedicated KP Tab,
  // fixed at KP_New + Placidus. The separately user-selected generic 'KP'
  // is an explicitly different legacy compatibility ayanamsha.
  const kpChart = calculateVedicPlanets(candidateDateUtc, latitude, longitude, 'KP_New', { houseSystem: 'Placidus' });
  const kpMoon = kpChart.planets.find(p => p.id === 'moon')!;
  const kp = calculateKPSystem(kpChart.planets, kpChart.houses, 'KP_New', kpChart.ayanamsha);
  const lagnaSub = getKPSubLord(kpChart.ascendant.longitude);
  const moonSub = getKPSubLord(kpMoon.longitude);

  // In KP BTR, Ascendant Sub-Lord or Star-Lord should connect with Moon's Star-Lord, Sign-Lord, or Sub-Lord
  // (Ruling Planet / Natal Genetic Connection between Moon and Ascendant)
  const moonLords = [ZODIAC_SIGNS[kpMoon.signIndex].lord, moonSub.starLord, moonSub.subLord];
  const ascLords = [ZODIAC_SIGNS[kpChart.ascendant.signIndex].lord, lagnaSub.starLord, lagnaSub.subLord, lagnaSub.subSubLord];

  const hasDirectKPMoonAscLink =
    moonLords.includes(lagnaSub.subLord) ||
    moonLords.includes(lagnaSub.starLord) ||
    ascLords.includes(moonSub.subLord);

  // Also check if Ascendant Sub-Lord signifies 1st, 5th, 9th, or 10th house in KP 4-fold significators
  const ascSubSigEntry = kp.significators?.find(s => s.planetName === lagnaSub.subLord);
  const ascSubSignifiesCoreHouse = Boolean(
    ascSubSigEntry && ascSubSigEntry.allHouses.some(h => [1, 2, 5, 9, 10, 11].includes(h))
  );

  let kpScore = 4;
  if (hasDirectKPMoonAscLink) kpScore += 5;
  if (ascSubSignifiesCoreHouse) kpScore += 3;

  supportingFactors.push({
    category: 'kp',
    weight: 12,
    score: Math.min(12, kpScore),
    passed: kpScore >= 8,
    titleHindi: 'कृष्णमूर्ति पद्धति (KP New) लग्न उपनक्षत्र स्वामी एवं कार्येश समन्वय',
    detailHindi: `KP New अयनांश और Placidus भाव पर अलग गणना। लग्न नक्षत्र स्वामी: ${lagnaSub.starLord}, उपनक्षत्र (Sub-Lord): ${lagnaSub.subLord}, उप-उपनक्षत्र: ${lagnaSub.subSubLord}। चन्द्र नक्षत्र स्वामी: ${moonSub.starLord}, उपनक्षत्र: ${moonSub.subLord}। ${hasDirectKPMoonAscLink ? 'चन्द्र व लग्न उपनक्षत्र स्वामियों में प्रत्यक्ष सूत्र स्थापित है।' : 'चन्द्र व लग्न उपनक्षत्र स्वामियों में सामान्य सम्बन्ध है।'}`
  });

  // -------------------------------------------------------------------------
  // FACTOR F: Vimshottari Dasha & Supplied Life Events (Weight: 24)
  // -------------------------------------------------------------------------
  const validEvents = (events || []).filter(e => e && Number.isInteger(e.approxYear) && e.approxYear > 1850);
  let eventAlignmentCount = 0;
  let totalEventScore = 0;
  let eligibleEventsCount = 0;

  // A year alone is not a Dasha date. A year+month is not the 15th. Even an
  // exact civil day lacks an event time and timezone: award points only when
  // Maha/Antar/Pratyantar are stable throughout the worldwide UTC envelope.
  if (validEvents.length > 0) {
    const dashas = calculateVimshottariDasha(moon.longitude, candidateDateUtc, 3);
    const eventChecks = validEvents.map(ev => ({
      ev,
      dasha: resolveStableBtrDashaAtEvent(dashas, ev)
    }));
    eligibleEventsCount = eventChecks.filter(item => item.dasha.status === 'stable').length;
    const maxPerEvent = eligibleEventsCount > 0 ? 24 / eligibleEventsCount : 0;
    const skippedCount = eventChecks.length - eligibleEventsCount;
    if (skippedCount > 0) {
      candidateWarnings.push(
        `${skippedCount} जीवन-घटना की सटीक तिथि/स्थिर दशा प्रमाणित नहीं है; उन्हें दशा-अंक और उच्च प्रामाणिकता की गिनती में शामिल नहीं किया गया है।`
      );
    }

    for (const { ev, dasha: running } of eventChecks) {
      const evType = classifyBTREventType(ev);
      const spec = EVENT_RULES[evType];
      if (running.status !== 'stable') {
        supportingFactors.push({
          category: 'dasha_event',
          weight: 0,
          score: 0,
          passed: false,
          titleHindi: `जीवन घटना (दशा सत्यापन लंबित): ${spec.labelHindi} (${ev.approxYear})`,
          detailHindi: `${running.reasonHindi} इस घटना पर मनमानी तिथि या समय मानकर दशा-मिलान नहीं किया गया।`
        });
        continue;
      }
      const activeLords = [
        running.maha.lord,
        running.antar?.lord,
        running.pratyantar?.lord
      ].filter((l): l is string => Boolean(l));

      // Compute Varga planet signs for the event's specific Varga (e.g., D9 for marriage, D10 for career, D7 for child)
      const vargaLagnaIdx = getVargaSignIndex(ascendant.longitude, spec.vargaDivision);
      const vargaPlanetSigns: Record<string, number> = {};
      for (const p of planets) {
        vargaPlanetSigns[p.name] = getVargaSignIndex(p.longitude, spec.vargaDivision);
      }

      const matchReasons: string[] = [];
      let evPoints = 0;

      for (const lordName of activeLords) {
        const isMahaOrAntar = lordName === running.maha?.lord || lordName === running.antar?.lord;
        const roleWeight = isMahaOrAntar ? 1.0 : 0.6;

        // 1. D1 house connection (sensitive to Lagna sign)
        const d1Conn = checkPlanetHouseConnection(lordName, spec.d1Houses, lagnaSignIdx, d1PlanetSigns);
        if (d1Conn.connected) {
          evPoints += 0.35 * roleWeight;
          matchReasons.push(`D1 में ${lordName} (${d1Conn.reasonsHindi[0]})`);
        }

        // 2. Varga chart house connection (highly sensitive to exact birth minute!)
        const vargaConn = checkPlanetHouseConnection(lordName, spec.vargaHouses, vargaLagnaIdx, vargaPlanetSigns);
        if (vargaConn.connected) {
          evPoints += 0.40 * roleWeight;
          matchReasons.push(`${spec.vargaCode} में ${lordName} (${vargaConn.reasonsHindi[0]})`);
        }

        // 3. Jaimini Chara Karaka or Arudha Pada connection
        const matchesJaiminiKaraka = jaimini.karakas.some(
          k => spec.jaiminiKarakas.includes(k.code as any) && k.planetName === lordName
        );
        if (matchesJaiminiKaraka) {
          evPoints += 0.15 * roleWeight;
          matchReasons.push(`जैमिनी कारक (${lordName})`);
        }

        for (const arudhaH of spec.jaiminiArudhaHouses) {
          const arudhaInfo = jaimini.allArudhas[arudhaH - 1];
          if (arudhaInfo) {
            const arudhaLord = ZODIAC_SIGNS[arudhaInfo.signIndex].lord;
            if (arudhaLord === lordName || d1PlanetSigns[lordName] === arudhaInfo.signIndex) {
              evPoints += 0.15 * roleWeight;
              matchReasons.push(`${arudhaInfo.code} से सम्बन्ध`);
              break;
            }
          }
        }

        // 4. KP Significator connection for event cusps
        const kpSig = kp.significators?.find(s => s.planetName === lordName);
        if (kpSig && kpSig.allHouses.some(h => spec.kpCusps.includes(h))) {
          evPoints += 0.20 * roleWeight;
          matchReasons.push(`KP कार्येश (भाव ${kpSig.allHouses.filter(h => spec.kpCusps.includes(h)).join(',')})`);
        }
      }

      const normalizedEvScore = Math.min(maxPerEvent, evPoints * maxPerEvent);
      totalEventScore += normalizedEvScore;
      const isEventAligned = evPoints >= 0.55;
      if (isEventAligned) {
        eventAlignmentCount++;
      }

      const dashaLabel = `${running.maha.hindiLord}${running.antar ? ' / ' + running.antar.hindiLord : ''}${running.pratyantar ? ' / ' + running.pratyantar.hindiLord : ''}`;

      supportingFactors.push({
        category: 'dasha_event',
        weight: Math.round(maxPerEvent * 10) / 10,
        score: Math.round(normalizedEvScore * 10) / 10,
        passed: isEventAligned,
        titleHindi: `जीवन घटना सत्यापन: ${spec.labelHindi} (${ev.approxYear}-${String(ev.month).padStart(2, '0')}-${String(ev.day).padStart(2, '0')})`,
        detailHindi: isEventAligned
          ? `पूरी घटना-तिथि में स्थिर विंशोत्तरी दशा (${dashaLabel}) घटना के भावों व ${spec.vargaCode} से मेल खाती है: ${Array.from(new Set(matchReasons)).slice(0, 3).join('; ')}।`
          : `पूरी घटना-तिथि में स्थिर दशा (${dashaLabel}) का ${spec.labelHindi} के मुख्य भावों या ${spec.vargaCode} लग्न से दुर्बल सम्बन्ध है।`
      });
    }
  } else {
    // No life-event evidence: never award a fictional baseline score.
    supportingFactors.push({
      category: 'dasha_event',
      weight: 24,
      score: 0,
      passed: false,
      titleHindi: 'जीवन घटना एवं विंशोत्तरी दशा सत्यापन (अनुपलब्ध)',
      detailHindi: 'प्रमुख जीवन-घटनाएँ उपलब्ध नहीं हैं; कोई दशा-घटना अंक नहीं दिए गए।'
    });
  }
  if (validEvents.length > 0 && eligibleEventsCount === 0) {
    supportingFactors.push({
      category: 'dasha_event', weight: 24, score: 0, passed: false,
      titleHindi: 'दशा-घटना प्रमाणित अंक: 0/24',
      detailHindi: 'कोई भी घटना पूर्ण तिथि और पूरे संभावित कालखंड में स्थिर दशा के साथ सत्यापित नहीं हुई।'
    });
  }

  // -------------------------------------------------------------------------
  // FACTOR G: Secondary Tattva Indicator (Weight: 4 — strictly secondary!)
  // -------------------------------------------------------------------------
  const minuteInCycle = ((minutesFromSunrise % 90) + 90) % 90;
  let currentTattva = TATTVA_ORDER[0];
  let accumulated = 0;
  for (const t of TATTVA_ORDER) {
    if (minuteInCycle >= accumulated && minuteInCycle < accumulated + t.minutesDuration) {
      currentTattva = t;
      break;
    }
    accumulated += t.minutesDuration;
  }
  const isMale = gender === 'Male';
  const isTattvaMatched = isMale ? currentTattva.maleAffinity : !currentTattva.maleAffinity;
  const tattvaScore = isTattvaMatched ? 4 : 1;

  supportingFactors.push({
    category: 'tattva',
    weight: 4,
    score: tattvaScore,
    passed: isTattvaMatched,
    titleHindi: 'गौण तत्त्व चक्र संकेतक (सहायक घटक)',
    detailHindi: `सूर्योदय से ${Math.round(minutesFromSunrise)} मिनट पर ${currentTattva.hindi} सक्रिय है (${isTattvaMatched ? 'लिंग के अनुकूल' : 'गौण भिन्नता'})।`
  });

  // Total Raw Score out of 100
  const rawTotal =
    pranapadaScore +
    kundaScore +
    Math.min(14, vargaScore) +
    Math.min(12, jaiminiBaseScore) +
    Math.min(12, kpScore) +
    totalEventScore +
    tattvaScore;

  // Slight proximity preference to recorded birth time when astrological scores are tied (max 1.5 pt)
  const proximityBonus = Math.max(0, 1.5 * (1 - Math.abs(offsetSeconds) / 1800));
  const finalScore = Math.min(99, Math.max(1, Math.round((rawTotal + proximityBonus) * 10) / 10));

  return {
    candidateDateUtc,
    timeFormatted: format12HourTime(candidateLocalSeconds),
    time24Formatted: format24HourTime(candidateLocalSeconds),
    offsetSeconds,
    offsetMinutes: Math.round((offsetSeconds / 60) * 10) / 10,
    sunriseReferenceUtcMs,
    elapsedSecondsFromSunrise: minutesFromSunrise * 60,
    score: finalScore,
    lagnaSignIndex: lagnaSignIdx,
    lagnaLongitudeDegrees: ascendant.longitude,
    lagnaSignHindi: ZODIAC_SIGNS[lagnaSignIdx].hindiName,
    lagnaDegreeFormatted: ascendant.degFormatted,
    navamshaSignIndex: d9LagnaSignIdx,
    navamshaSignHindi: ZODIAC_SIGNS[d9LagnaSignIdx].hindiName,
    dashamshaSignIndex: d10LagnaSignIdx,
    dashamshaSignHindi: ZODIAC_SIGNS[d10LagnaSignIdx].hindiName,
    shashtiamshaSignIndex: d60LagnaSignIdx,
    shashtiamshaSignHindi: ZODIAC_SIGNS[d60LagnaSignIdx].hindiName,
    moonSignIndex: moonSignIdx,
    moonSignHindi: ZODIAC_SIGNS[moonSignIdx].hindiName,
    moonNakshatraHindi: kunda.moonNakshatraHindi,
    pranapadaSignIndex: pranapada.pranapadaSignIndex,
    pranapadaSignHindi: pranapada.pranapadaSignHindi,
    pranapadaAligned,
    kundaNakshatraIndex: kunda.kundaNakshatraIndex,
    kundaNakshatraHindi: kunda.kundaNakshatraHindi,
    kundaAligned: kunda.isAdjacentOrHarmonious,
    kpLagnaStarLord: lagnaSub.starLord,
    kpLagnaSubLord: lagnaSub.subLord,
    jaiminiAtmakaraka: ak.planetHindi,
    jaiminiArudhaLagnaHindi: jaimini.arudhaLagna.signHindiName,
    jaiminiUpapadaLagnaHindi: jaimini.upapadaLagna.signHindiName,
    eventAlignmentCount,
    totalEventsEvaluated: eligibleEventsCount,
    supportingFactors,
    warnings: candidateWarnings
  };
}

/**
 * Determines realistic epistemic confidence level and warnings based on:
 * - Number of supplied life events and how many aligned
 * - Score separation between top candidates
 * - Uncertainty window width
 * - Lagna / Navamsha Sandhi proximity
 */
function assessConfidenceAndWarnings(params: {
  rankedCandidates: Omit<BTRCandidate, 'rank' | 'confidence'>[];
  validEventsCount: number;
  uncertaintyMinutes: number;
}): {
  overallConfidence: BTRConfidenceLevel;
  confidenceHindi: string;
  isExactClaimAllowed: boolean;
  globalWarnings: string[];
} {
  const { rankedCandidates, validEventsCount, uncertaintyMinutes } = params;
  const top = rankedCandidates[0];
  const second = rankedCandidates[1];
  const globalWarnings: string[] = [];

  if (validEventsCount === 0) {
    globalWarnings.push(
      'दशा-मिलान के लिए पूर्ण घटना-तिथि और स्थिर दशा-साक्ष्य उपलब्ध नहीं हैं। केवल प्राणपद, कुण्ड व वर्ग समन्वय से एकल जन्म समय का दावा नहीं किया जा सकता; नीचे संभावित विकल्प दिए गए हैं।'
    );
  } else if (validEventsCount === 1) {
    globalWarnings.push(
      'केवल एक घटना की पूरी तिथि एवं स्थिर दशा प्रमाणित है। उच्च प्रामाणिकता और सूक्ष्म वर्ग (D9/D10/D60) सत्यापन के लिए कम से कम 2–3 प्रमुख जीवन घटनाओं का मिलान अनुशंसित है।'
    );
  }

  if (uncertaintyMinutes > 30) {
    globalWarnings.push(
      `जन्म समय की अनिश्चितता सीमा (±${uncertaintyMinutes} मिनट) विस्तृत है; इस अवधि में नवांश (D9) और कभी-कभी जन्म लग्न (D1) भी परिवर्तित हो जाते हैं।`
    );
  }

  // Check if multiple candidates have very close scores
  const scoreGap = second ? top.score - second.score : 10;
  if (second && scoreGap < 3.0) {
    globalWarnings.push(
      `शीर्ष दो संभावित समय विकल्पों (${top.timeFormatted} तथा ${second.timeFormatted}) के प्राप्तांक अत्यंत निकट हैं (${top.score} बनाम ${second.score})। दोनों विकल्पों का सूक्ष्म परीक्षण आवश्यक है।`
    );
  }

  // Propagate any Sandhi warnings from the top candidate
  for (const w of top.warnings) {
    if (!globalWarnings.includes(w)) {
      globalWarnings.push(w);
    }
  }

  let overallConfidence: BTRConfidenceLevel = 'insufficient_evidence';
  let confidenceHindi = 'अपर्याप्त साक्ष्य (सटीक घटना-दशा सत्यापन शेष)';
  let isExactClaimAllowed = false;

  if (validEventsCount === 0) {
    overallConfidence = 'insufficient_evidence';
    confidenceHindi = 'अपर्याप्त साक्ष्य (स्थिर दशा वाली वास्तविक घटना-तिथियों के बिना सटीक समय निर्धारित नहीं किया जा सकता)';
    isExactClaimAllowed = false;
  } else if (
    validEventsCount >= 2 &&
    top.eventAlignmentCount >= 2 &&
    top.score >= 76 &&
    scoreGap >= 2.5 &&
    uncertaintyMinutes <= 30
  ) {
    overallConfidence = 'high';
    confidenceHindi = 'उच्च प्रामाणिकता (दशा, वर्ग, प्राणपद, कुण्ड एवं KP द्वारा बहु-स्तरीय पुष्टि)';
    isExactClaimAllowed = true;
  } else if (
    validEventsCount >= 1 &&
    top.eventAlignmentCount >= 1 &&
    top.score >= 62
  ) {
    overallConfidence = 'moderate';
    confidenceHindi = 'मध्यम प्रामाणिकता (आंशिक घटना एवं शास्त्रीय घटकों का समर्थन)';
    isExactClaimAllowed = false;
  } else {
    overallConfidence = 'low';
    confidenceHindi = 'निम्न प्रामाणिकता (दशा/घटना मिलान में विरोधाभास या विस्तृत अनिश्चितता)';
    isExactClaimAllowed = false;
    if (validEventsCount > 0 && top.eventAlignmentCount === 0) {
      globalWarnings.push(
        'दी गई पूर्ण तिथि वाली जीवन घटनाओं का वर्तमान समय-सीमा की विंशोत्तरी दशा और संबंधित वर्ग भावों से पूर्णतः मेल नहीं खा रहे हैं; कृपया घटनाओं की वास्तविक तिथियों या जन्म समय की अनिश्चितता सीमा की पुनः जाँच करें।'
      );
    }
  }

  return {
    overallConfidence,
    confidenceHindi,
    isExactClaimAllowed,
    globalWarnings
  };
}

/**
 * Primary Birth Time Rectification Function.
 * Performs candidate-time search and multi-system Vedic astrological scoring across:
 * - Authentic Sidereal Lagna & Moon (calculateVedicPlanets)
 * - Authentic Local Sunrise (calculateSunriseSunset)
 * - BPHS Pranapada Lagna
 * - Prasna Marga Kunda Nakshatra
 * - Divisional Charts (D1, D4, D6, D7, D9, D10, D24, D60)
 * - Vimshottari Dasha & Supplied Life Events
 * - Jaimini Chara Karakas, Karakamsha & Arudha Padas
 * - KP Cusp Sub-Lords & 4-Fold Significators
 */
export function calculateBirthTimeRectification(input: BTRInput): BTRResult {
  // A silently substituted birth date or birthplace invalidates the whole BTR.
  const validDate = ensureValidAstroDate(input.date, 'calculateBirthTimeRectification');
  const { lat, lon } = ensureValidCoordinates(input.latitude, input.longitude, 'calculateBirthTimeRectification');
  if (Math.abs(lat) >= 89.89) {
    throw new Error('BTR: ध्रुवीय अक्षांश पर गणना-इंजन लग्न को सीमित करता है; सटीक जन्मसमय संशोधन का दावा संभव नहीं है।');
  }
  if (input.timezoneOffsetHours !== undefined &&
    (!Number.isFinite(input.timezoneOffsetHours) || Math.abs(input.timezoneOffsetHours) > 14)) {
    throw new Error('calculateBirthTimeRectification: अमान्य समय क्षेत्र (UTC offset)।');
  }
  if (input.localHour !== undefined && (!Number.isInteger(input.localHour) || input.localHour < 0 || input.localHour > 23)) {
    throw new Error('calculateBirthTimeRectification: जन्म का घंटा 0–23 के बीच होना चाहिए।');
  }
  if (input.localMinute !== undefined && (!Number.isInteger(input.localMinute) || input.localMinute < 0 || input.localMinute > 59)) {
    throw new Error('calculateBirthTimeRectification: जन्म का मिनट 0–59 के बीच होना चाहिए।');
  }
  if (input.localSecond !== undefined && (!Number.isInteger(input.localSecond) || input.localSecond < 0 || input.localSecond > 59)) {
    throw new Error('calculateBirthTimeRectification: जन्म का सेकंड 0–59 के बीच होना चाहिए।');
  }
  const ayanamsha = input.ayanamsha || 'Lahiri';
  const houseSystem = input.houseSystem || 'Placidus';
  if (!['Lahiri', 'Raman', 'KP'].includes(ayanamsha) ||
      !['Placidus', 'Equal', 'WholeSign', 'Sripati'].includes(houseSystem)) {
    throw new Error('BTR: अयनांश या भाव गणना पद्धति अमान्य है।');
  }
  if (input.stepSeconds !== undefined && (!Number.isInteger(input.stepSeconds) || input.stepSeconds < 15 || input.stepSeconds > 600)) {
    throw new Error('BTR: जाँच-अंतराल 15–600 सेकंड का पूर्णांक होना चाहिए।');
  }

  // Phase404: no longitude/15 guess. Prefer historical IANA date-specific rules;
  // explicitly supplied fixed offsets remain possible but cannot certify DST.
  const timezoneEvidence = resolveBtrTimezoneEvidence({
    date: validDate, timezoneId: input.timezoneId, timezoneOffsetHours: input.timezoneOffsetHours
  });
  const tzOffsetHours = timezoneEvidence.offsetHours;
  const resolvedTimezoneId = timezoneEvidence.timezoneId;

  // Determine local hour, minute, second
  let localH: number;
  let localM: number;
  let localS = input.localSecond ?? 0;

  if (input.localHour !== undefined && input.localMinute !== undefined) {
    localH = input.localHour;
    localM = input.localMinute;
  } else {
    // Derive local clock time from UTC date + timezoneOffsetHours
    const localDate = utcToLocalDetails(validDate, resolvedTimezoneId, tzOffsetHours);
    localH = localDate.hour;
    localM = localDate.minute;
    localS = input.localSecond ?? localDate.second;
  }

  const baseLocalSeconds = ((localH * 3600 + localM * 60 + localS) % 86400 + 86400) % 86400;

  // Phase405: use only observed, millisecond-precision Hindu solar-centre
  // sunrise from the shared astronomy engine. NEVER parse a rounded 12-hour
  // display string, accept an unverified caller minute, or fabricate 06:00.
  // Candidates may lie on different civil dates or cross the actual sunrise.
  // Cache astronomical events per local civil date, not a single birth-date clock.
  const sunriseByLocalDay = new Map<string, NonNullable<ReturnType<typeof calculateDailyPanchang>['astronomicalTimestamps']>>();
  const getSunriseForCandidate = (candidateDateUtc: Date) => {
    const local = utcToLocalDetails(candidateDateUtc, resolvedTimezoneId, tzOffsetHours);
    const dateKey = `${String(local.year).padStart(4, '0')}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`;
    let timestamps = sunriseByLocalDay.get(dateKey);
    if (!timestamps) {
      const panchang = calculateDailyPanchang(dateKey, lat, lon, tzOffsetHours, resolvedTimezoneId);
      timestamps = panchang.astronomicalTimestamps;
      if (!timestamps) throw new Error('BTR: वास्तविक सूर्योदय के खगोलीय UTC प्रमाण अनुपलब्ध हैं।');
      sunriseByLocalDay.set(dateKey, timestamps);
    }
    return resolveBtrCandidateSunrise({ candidateUtcMs: candidateDateUtc.getTime(), astronomicalTimestamps: timestamps });
  };
  const baselineSunrise = getSunriseForCandidate(validDate);

  if (input.uncertaintyMinutes !== undefined &&
      (!Number.isFinite(input.uncertaintyMinutes) || input.uncertaintyMinutes <= 0)) {
    throw new Error('BTR: जन्म समय की अनिश्चितता सकारात्मक और परिमित होनी चाहिए।');
  }
  const uncertaintyMinutes = Math.max(2, Math.min(120, input.uncertaintyMinutes ?? 15));
  const uncertaintySeconds = Math.round(uncertaintyMinutes * 60);

  // Adaptive step size so candidate sweep stays fast and deterministic (around 21-31 candidates)
  const stepSeconds =
    input.stepSeconds && input.stepSeconds >= 15
      ? Math.round(input.stepSeconds)
      : uncertaintyMinutes <= 15
        ? 60
        : uncertaintyMinutes <= 30
          ? 120
          : 180;

  const events = input.knownLifeEvents ?? [];
  const validEvents = events.filter(e => e && Number.isFinite(e.approxYear) && e.approxYear > 1850);

  // Include both end points, even when the requested step does not divide
  // the uncertainty range. Zero is always present for honest comparison.
  const offsets = generateBtrCandidateOffsets(uncertaintySeconds, stepSeconds);
  if (offsets.length > 240) {
    throw new Error('BTR: चयनित समय जाँच अंतराल के लिए 240 से अधिक गणनाएँ आवश्यक हैं। छोटा खोज-दायरा या बड़ा अंतराल चुनें।');
  }
  const evaluateOffset = (offsetSec: number) => {
    const candidateDateUtc = new Date(validDate.getTime() + offsetSec * 1000);
    const sunriseEvidence = getSunriseForCandidate(candidateDateUtc);
    return evaluateCandidateTime({
      candidateDateUtc,
      offsetSeconds: offsetSec,
      minutesFromSunrise: sunriseEvidence.minutesFromSunrise,
      sunriseReferenceUtcMs: sunriseEvidence.sunriseReferenceUtcMs,
      gender: input.gender,
      latitude: lat,
      longitude: lon,
      ayanamsha, houseSystem, timezoneId: resolvedTimezoneId, timezoneOffsetHours: tzOffsetHours,
      events: validEvents
    });
  };
  const coarseCandidates = offsets.map(evaluateOffset);
  // Phase407: unlike the Phase406 interpolated *estimate*, these brackets
  // actually sample the astronomical engine's sidereal Ascendant at integer
  // UTC-second offsets on BOTH sides of each identified varga cusp. The
  // separate astronomical probe budget is bounded; it is not a continuous
  // or external-Swiss-verified root-solve.
  const bracketed = bracketBtrVargaBoundaries({
    coarseCandidates,
    uncertaintySeconds,
    getLongitudeAtOffset: (offsetSec: number) => calculateVedicPlanets(
      new Date(validDate.getTime() + offsetSec * 1000), lat, lon, ayanamsha, { houseSystem }
    ).ascendant.longitude,
    maxAstronomyProbes: 64,
    maxBoundaryCandidates: 24
  });
  const boundaryCandidates = bracketed.candidateOffsets.map(evaluateOffset);
  const boundaryOffsets = new Set(bracketed.candidateOffsets);
  // Retain the previous bounded score-led exploration without exceeding the
  // shared maximum of 48 scored post-grid candidate timestamps.
  const { offsets: estimatedOffsets, evidence: originalRefinement } = planBtrAdaptiveRefinement({
    coarseCandidates,
    uncertaintySeconds,
    maxAdditional: 48 - boundaryCandidates.length
  });
  const refinedOffsets = estimatedOffsets.filter(offset => !boundaryOffsets.has(offset));
  const evaluatedCandidates = [
    ...coarseCandidates, ...boundaryCandidates, ...refinedOffsets.map(evaluateOffset)
  ];
  const allOffsets = [...new Set(evaluatedCandidates.map(candidate => candidate.offsetSeconds))].sort((a,b) => a-b);
  let maxUncheckedSpanSeconds = 0;
  for (let i=1; i<allOffsets.length; i++) {
    maxUncheckedSpanSeconds = Math.max(maxUncheckedSpanSeconds, allOffsets[i] - allOffsets[i-1]);
  }
  const refinementEvidence: BtrAdaptiveRefinementEvidence = {
    ...originalRefinement,
    refinedSampleCount: boundaryCandidates.length + refinedOffsets.length,
    budgetTruncated: originalRefinement.budgetTruncated || bracketed.evidence.budgetTruncated,
    maxUncheckedSpanSeconds,
    oneSecondExhaustive: maxUncheckedSpanSeconds <= 1
  };

  const baselineCandidate = coarseCandidates.find(c => c.offsetSeconds === 0) || coarseCandidates[0];

  // Rank candidates by score descending, breaking ties by smaller absolute offset
  const sortedCandidates = [...evaluatedCandidates].sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.05) {
      return b.score - a.score;
    }
    return Math.abs(a.offsetSeconds) - Math.abs(b.offsetSeconds);
  });

  // Select diverse top candidates (ensure distinct minute/Navamsha/Kunda windows are represented)
  const selectedTop: Omit<BTRCandidate, 'rank' | 'confidence'>[] = [];
  for (const cand of sortedCandidates) {
    if (selectedTop.length === 0) {
      selectedTop.push(cand);
      continue;
    }
    // Avoid packing 5 candidates within the exact same 60-second cluster unless total candidates are few
    const tooClose = selectedTop.some(
      existing =>
        Math.abs(existing.offsetSeconds - cand.offsetSeconds) < Math.max(60, stepSeconds) &&
        existing.navamshaSignIndex === cand.navamshaSignIndex &&
        existing.pranapadaSignIndex === cand.pranapadaSignIndex &&
        existing.kundaNakshatraIndex === cand.kundaNakshatraIndex
    );
    if (!tooClose || selectedTop.length < 3) {
      selectedTop.push(cand);
    }
    if (selectedTop.length >= 6) break;
  }

  // Always ensure baseline (offset 0) is visible in candidates list for comparison
  if (!selectedTop.some(c => c.offsetSeconds === 0)) {
    selectedTop.push(baselineCandidate);
  }

  const {
    overallConfidence,
    confidenceHindi,
    isExactClaimAllowed,
    globalWarnings
  } = assessConfidenceAndWarnings({
    rankedCandidates: selectedTop,
    validEventsCount: selectedTop[0].totalEventsEvaluated,
    uncertaintyMinutes
  });

  // Fixed offsets cannot establish historical local clock transitions.
  // Do not allow a high-certainty claim based on unverified zone rules.
  globalWarnings.push(...timezoneEvidence.warningsHindi);
  if (input.sunriseMinutes !== undefined) {
    globalWarnings.push('दिए गए अनुमानित सूर्योदय-मिनट उपयोग नहीं किए गए; वास्तविक खगोलीय UTC सूर्योदय ही लिया गया है।');
  }
  const distinctSunriseReferences = new Set(evaluatedCandidates.map(candidate => candidate.sunriseReferenceUtcMs));
  if (distinctSunriseReferences.size > 1) {
    globalWarnings.push('जाँच-समय सीमा में सूर्योदय की वास्तविक सीमा पार होती है; प्रत्येक समय के लिए स्वतंत्र सूर्योदय संदर्भ लिया गया है।');
  }
  // The sunrise reference can jump at this search boundary. Refrain from
  // certifying a single exact birth time until that boundary is reviewed.
  const sunriseBoundaryReview = distinctSunriseReferences.size > 1;
  const microResolutionReview = !refinementEvidence.oneSecondExhaustive || !bracketed.evidence.allProposedBoundariesBracketed;
  if (microResolutionReview) {
    globalWarnings.push(`समय-खोज में अधिकतम ${refinementEvidence.maxUncheckedSpanSeconds} सेकंड का अंतराल अब भी बिना जाँच है; D9/D10/D60 या कुण्ड की सूक्ष्म संधि छूट सकती है। परिणाम सेकंड-सटीक प्रमाण नहीं है।`);
  }
  if (bracketed.evidence.proposedBoundaryCount === 0) {
    globalWarnings.push('वास्तविक लग्न-जाँच में D1/D9/D10/D60 की कोई संधि-सीमा नहीं मिली; इससे बिना जाँचे अंतराल संधि-मुक्त सिद्ध नहीं होते।');
  }
  if (!bracketed.evidence.allProposedBoundariesBracketed) {
    globalWarnings.push('खगोलीय D1/D9/D10/D60 संधियों की एक-सेकंड द्विपक्षीय पुष्टि पूरी नहीं है; असामान्य गति, बजट या नमूनों की सीमा की समीक्षा शेष है।');
  }
  if (refinementEvidence.budgetTruncated || refinementEvidence.suspiciousCoarseIntervals > 0) {
    globalWarnings.push('सीमित सूक्ष्म-जाँच बजट या असामान्य लग्न-गति के कारण सभी संभावित वर्ग-संधियाँ पूर्णतः सत्यापित नहीं हैं।');
  }
  // Phase409: independently expose the choice-of-ayanamsha effect at BOTH
  // the original time and the selected top candidate, without confusing a
  // projection of different frames with independently observed Swiss runtime.
  const buildAyanamshaForCandidate = (date: Date, observedAsc: number): BtrAyanamshaSensitivityEvidence => {
    const julianDayUt = 2440587.5 + date.getTime() / 86400000;
    return buildBtrAyanamshaSensitivity({
      selectedMode: ayanamsha,
      selectedSiderealAscendantDegrees: observedAsc,
      birthYearUtc: date.getUTCFullYear(),
      instantUtc: date.toISOString(),
      meanAyanamshaByMode: {
        Lahiri: getAyanamsha(julianDayUt, 'Lahiri'),
        Raman: getAyanamsha(julianDayUt, 'Raman'),
        KP: getAyanamsha(julianDayUt, 'KP'),
        KP_Old: getAyanamsha(julianDayUt, 'KP_Old'),
        KP_New: getAyanamsha(julianDayUt, 'KP_New'),
      },
    });
  };
  const sensitivityBaselineChart = calculateVedicPlanets(validDate, lat, lon, ayanamsha, { houseSystem });
  const sensitivityTopDate = selectedTop[0].candidateDateUtc;
  const sensitivityTopChart = sensitivityTopDate.getTime() === validDate.getTime()
    ? sensitivityBaselineChart
    : calculateVedicPlanets(sensitivityTopDate, lat, lon, ayanamsha, { houseSystem });
  const ayanamshaSensitivity = {
    baseline: buildAyanamshaForCandidate(validDate, sensitivityBaselineChart.ascendant.longitude),
    top: buildAyanamshaForCandidate(sensitivityTopDate, sensitivityTopChart.ascendant.longitude),
    kpSublordMode: 'KP_New' as const,
  };
  const historicalAyanamshaModelUnverified = !ayanamshaSensitivity.baseline.withinSwissFitRange1600To2100 ||
    !ayanamshaSensitivity.top.withinSwissFitRange1600To2100;
  if (historicalAyanamshaModelUnverified) {
    globalWarnings.push('अयनांश का स्वतंत्र Swiss मॉडल केवल 1600–2100 के लिए परीक्षणित है; इस जन्मवर्ष में बहिर्वेशन को सटीक प्रमाण नहीं माना जाएगा।');
  }
  if (ayanamsha === 'KP') {
    globalWarnings.push('चयनित सामान्य KP अयनांश संगतता-मॉडल है, Swiss KP Old अथवा KP New नहीं; KP उपनक्षत्र-जाँच अलग KP New पर की गई है।');
  }
  const changedD60 = ayanamshaSensitivity.top.readings.filter(entry => entry.mode !== ayanamsha && entry.differsD60).map(entry => entry.mode);
  if (changedD60.length) {
    globalWarnings.push(`अयनांश बदलने से शीर्ष जन्मक्षण का D60 गणितीय खंड बदलता है (${changedD60.join(', ')}); यह अलग पद्धति का अंतर है, चुनी पद्धति की त्रुटि नहीं।`);
  }
  const timezoneLimitedConfidence = (!timezoneEvidence.historicalRulesVerified || sunriseBoundaryReview || microResolutionReview || historicalAyanamshaModelUnverified) && overallConfidence === 'high'
    ? 'moderate' as const : overallConfidence;
  const timezoneLimitedConfidenceHindi = sunriseBoundaryReview && overallConfidence === 'high'
    ? 'मध्यम प्रामाणिकता (सूर्योदय सीमा की समीक्षा शेष)'
    : historicalAyanamshaModelUnverified && overallConfidence === 'high'
      ? 'मध्यम प्रामाणिकता (जन्मवर्ष का अयनांश मॉडल स्वतंत्र सत्यापन से बाहर)'
    : !timezoneEvidence.historicalRulesVerified && overallConfidence === 'high'
      ? 'मध्यम प्रामाणिकता (ऐतिहासिक समय-क्षेत्र नियम सत्यापन शेष)'
      : microResolutionReview && overallConfidence === 'high'
        ? 'मध्यम प्रामाणिकता (सेकंड-स्तर की पूर्ण जाँच शेष)' : confidenceHindi;
  const timezoneAllowsExactClaim = isExactClaimAllowed && timezoneEvidence.historicalRulesVerified && !sunriseBoundaryReview && !microResolutionReview && !historicalAyanamshaModelUnverified;

  const rankedCandidates: BTRCandidate[] = selectedTop.map((cand, idx) => {
    let candConfidence: BTRConfidenceLevel = timezoneLimitedConfidence;
    if (idx > 0 && cand.score < selectedTop[0].score - 8) {
      candConfidence = timezoneLimitedConfidence === 'high' ? 'moderate' : 'low';
    }
    return {
      ...cand,
      rank: idx + 1,
      confidence: candConfidence
    };
  });

  const topCandidate = rankedCandidates[0];

  // Compute baseline Tattva info for backward compatibility with existing UI fields
  const baseMinutesFromSunrise = baselineSunrise.minutesFromSunrise;
  const minuteInCycle = ((baseMinutesFromSunrise % 90) + 90) % 90;
  let currentTattva = TATTVA_ORDER[0];
  let accumulated = 0;
  let tStart = 0;
  let tEnd = 6;
  for (const t of TATTVA_ORDER) {
    if (minuteInCycle >= accumulated && minuteInCycle < accumulated + t.minutesDuration) {
      currentTattva = t;
      tStart = accumulated;
      tEnd = accumulated + t.minutesDuration;
      break;
    }
    accumulated += t.minutesDuration;
  }
  const isMale = input.gender === 'Male';
  const isTattvaGenderMatched = isMale ? currentTattva.maleAffinity : !currentTattva.maleAffinity;

  // Determine recommended shift & display string WITHOUT false precision
  const shiftSeconds = topCandidate.offsetSeconds;
  const originalTimeFormatted = format12HourTime(baseLocalSeconds);

  // If evidence is insufficient, do NOT claim a false-precision single second; show top candidate window/time with explicit status
  const suggestedRectifiedTimeFormatted = topCandidate.timeFormatted;

  // Build authentic Kunda & Pranapada results for the evaluated chart
  const baseChart = sensitivityBaselineChart;
  const baseSun = baseChart.planets.find(p => p.id === 'sun')!;
  const baseMoon = baseChart.planets.find(p => p.id === 'moon')!;
  const baseKunda = calculateAuthenticKunda(
    topCandidate.offsetSeconds === 0
      ? baseChart.ascendant.longitude
      : sensitivityTopChart.ascendant.longitude,
    baseMoon.longitude
  );
  const topMinutesFromSunrise = topCandidate.elapsedSecondsFromSunrise / 60;
  const topSun = topCandidate.offsetSeconds === 0
    ? baseSun : sensitivityTopChart.planets.find(p => p.id === 'sun')!;
  const topPranapada = calculateAuthenticPranapada(topMinutesFromSunrise, topSun.longitude);

  // Construct honest, comprehensive Hindi verdict
  let verdictHindi: string;
  if (timezoneLimitedConfidence === 'insufficient_evidence') {
    verdictHindi =
      `पर्याप्त पूर्ण-तिथि वाली सत्यापित जीवन घटनाओं के अभाव में किसी एक निश्चित संशोधित जन्म समय का दावा नहीं किया जा सकता (मिथ्या निश्चितता से बचाव — अनुमानित विश्लेषण)। ` +
      `उपलब्ध खगोलीय लग्न (${topCandidate.lagnaSignHindi}), नवांश (${topCandidate.navamshaSignHindi}), प्राणपद (${topPranapada.pranapadaSignHindi}) एवं कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}) के बहु-घटकीय मूल्यांकन में ` +
      `शीर्ष संभावित समय ${topCandidate.timeFormatted} (स्कोर: ${topCandidate.score}/100) है। उच्च प्रामाणिकता हेतु 2–3 प्रमुख जीवन घटनाओं की पूरी वास्तविक तिथियाँ जोड़ें।`;
  } else if (timezoneLimitedConfidence === 'high') {
    verdictHindi =
      `उच्च प्रामाणिकता (${topCandidate.score}/100): विंशोत्तरी दशा एवं ${topCandidate.eventAlignmentCount}/${topCandidate.totalEventsEvaluated} प्रमुख जीवन घटनाओं, ` +
      `प्राणपद लग्न (${topPranapada.pranapadaSignHindi}), कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}), जैमिनी कारकांश एवं KP उपनक्षत्र (${topCandidate.kpLagnaSubLord}) के समन्वित परीक्षण अनुसार ` +
      `${shiftSeconds === 0 ? 'मूल दर्ज जन्म समय शुद्ध है' : `संशोधित समय ${topCandidate.timeFormatted} (${shiftSeconds > 0 ? '+' : ''}${Math.round(shiftSeconds / 60)} मिनट) सर्वाधिक प्रामाणिक है`}।`;
  } else if (timezoneLimitedConfidence === 'moderate') {
    verdictHindi =
      `मध्यम प्रामाणिकता (${topCandidate.score}/100): उपलब्ध जीवन घटनाओं (${topCandidate.eventAlignmentCount}/${topCandidate.totalEventsEvaluated} सुमेलित), ` +
      `नवांश लग्न (${topCandidate.navamshaSignHindi}), प्राणपद (${topPranapada.pranapadaSignHindi}) एवं कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}) के आधार पर ` +
      `शीर्ष संभावित समय ${topCandidate.timeFormatted} है। ${globalWarnings[0] || ''}`;
  } else {
    verdictHindi =
      `निम्न प्रामाणिकता / अनिश्चितता (${topCandidate.score}/100): वर्तमान समय-सीमा (±${uncertaintyMinutes} मिनट) में दी गई जीवन घटनाओं और शास्त्रीय घटकों में आंशिक भिन्नता है। ` +
      `शीर्ष संभावित विकल्प ${topCandidate.timeFormatted} है, किंतु अतिरिक्त जीवन घटनाओं द्वारा सत्यापन आवश्यक है।`;
  }

  const isOverallHarmonious =
    timezoneLimitedConfidence === 'high' ||
    (timezoneLimitedConfidence === 'moderate' && Math.abs(shiftSeconds) <= 120);

  return {
    originalTimeFormatted,
    suggestedRectifiedTimeFormatted,
    rectifiedTimeFormatted: suggestedRectifiedTimeFormatted,
    shiftSeconds,
    confidence: timezoneLimitedConfidence,
    confidenceHindi: timezoneLimitedConfidenceHindi,
    isExactClaimAllowed: timezoneAllowsExactClaim,
    uncertaintyWindowMinutes: uncertaintyMinutes,
    candidates: rankedCandidates,
    topCandidate,
    refinementEvidence,
    astronomicalBoundaryEvidence: bracketed.evidence,
    ayanamshaSensitivity,
    verifiedBoundaryBrackets: bracketed.roots,
    warnings: globalWarnings,
    sunriseEvidence: {
      convention: 'geometric-solar-centre-no-refraction',
      baselineReferenceUtcMs: baselineSunrise.sunriseReferenceUtcMs,
      topReferenceUtcMs: topCandidate.sunriseReferenceUtcMs,
      baselineElapsedSeconds: baselineSunrise.elapsedSeconds,
      topElapsedSeconds: topCandidate.elapsedSecondsFromSunrise,
      crossedSunriseBoundary: distinctSunriseReferences.size > 1
    },
    supportingFactorsSummary: topCandidate.supportingFactors,
    tattvaResult: {
      currentTattva: currentTattva.name,
      currentTattvaHindi: currentTattva.hindi,
      isGenderMatched: isOverallHarmonious,
      genderMatchHindi:
        `गौण तत्त्व संकेतक: ${currentTattva.hindi} (${isTattvaGenderMatched ? 'अनुकूल' : 'गौण भिन्नता'})। ` +
        `मुख्य निर्णय लग्न (${topCandidate.lagnaSignHindi}), नवांश (${topCandidate.navamshaSignHindi}), दशा-घटना मिलान एवं KP उपनक्षत्र (${topCandidate.kpLagnaSubLord}) पर आधारित है (स्कोर: ${topCandidate.score}/100)।`,
      recommendedWindowStart: `${Math.round(tStart)} मिनट`,
      recommendedWindowEnd: `${Math.round(tEnd)} मिनट`
    },
    kundaResult: {
      kundaDegree: Math.round(baseKunda.kundaLongitude * 100) / 100,
      kundaNakshatra: baseKunda.kundaNakshatraHindi,
      kundaAligned: baseKunda.isAdjacentOrHarmonious,
      kundaStatusHindi: baseKunda.isTrineToMoonNak
        ? `कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}) चन्द्र नक्षत्र (${baseKunda.moonNakshatraHindi}) से स्पष्ट त्रिकोण में है — वास्तविक स्पष्ट लग्न (×81) द्वारा प्रमाणित।`
        : baseKunda.isAdjacentOrHarmonious
          ? `कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}) चन्द्र नक्षत्र (${baseKunda.moonNakshatraHindi}) से समसप्तक/निकटस्थ त्रिकोण में स्थित है।`
          : `कुण्ड नक्षत्र (${baseKunda.kundaNakshatraHindi}) चन्द्र नक्षत्र (${baseKunda.moonNakshatraHindi}) के त्रिकोण से भिन्न है; सूक्ष्म समय समायोजन से कुण्ड शुद्धि संभव है।`
    },
    pranapadaResult: {
      pranapadaDegree: Math.round(topPranapada.pranapadaLongitude * 100) / 100,
      pranapadaSignHindi: topPranapada.pranapadaSignHindi,
      pranapadaAligned: topCandidate.pranapadaAligned,
      harmonyStatusHindi: topCandidate.pranapadaAligned
        ? `सूर्योदय से वास्तविक विघटी एवं स्पष्ट सूर्य राशि के आधार पर प्राणपद लग्न (${topPranapada.pranapadaSignHindi}) जन्म लग्न/चन्द्र/नवांश से शुभ त्रिकोण या केन्द्र में सुमेलित है।`
        : `प्राणपद लग्न (${topPranapada.pranapadaSignHindi}) वर्तमान लग्न (${topCandidate.lagnaSignHindi}) से त्रिकोण में नहीं है।`
    },
    verdictHindi
  };
}
