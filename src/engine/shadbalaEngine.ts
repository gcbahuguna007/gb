/**
 * Shadbala (6-fold Strength) & Bhava Bala Calculation Engine
 * Implements classical Parashari Brihat Parashara Hora Shastra (BPHS Ch. 26, 27 & 28):
 * 1. Sthana Bala (5 components: Uchcha, Saptavargaja, Ojha-Yugma, Kendradi, Drekkana)
 * 2. Dig Bala (Continuous directional angular strength from cardinal cusps)
 * 3. Kala Bala (5 components: Nathonnatha, Paksha, Tribhaga, Varsha/Masa/Dina/Hora, Ayana)
 * 4. Cheshta Bala (Astronomical motional strength & retrograde Vakra full strength)
 * 5. Naisargika Bala (Immutable classical natural luminosity strength table)
 * 6. Drik Bala (Continuous Parashari angular Drishti aspectual strength)
 * Plus 12-house Bhava Bala (Bhava Adhipati Bala, Bhava Dig Bala, Bhava Drishti Bala).
 *
 * Uses actual planetary positions, astronomical sunrise/sunset, timezone and Varga data.
 * Tara-graha Cheshta remains an explicitly marked study estimate unless separately
 * sourced mean longitude and seeghrocha are supplied; numeric totals are NOT certified.
 */

import * as Astronomy from 'astronomy-engine';
import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import {
  normalizeDeg,
  ZODIAC_SIGNS,
  NATURAL_FRIENDSHIPS,
  evaluatePlanetaryDignity,
  getLahiriAyanamsha
} from './astronomy.ts';
import { getVargaSignIndex } from './vargaEngine.ts';
import { calculateClassicalSphutaDrishti } from './shadbalaDrishtiAudit.mjs';
import { calculateAharganaAbdaMasaLords, calculateSunriseAnchoredAharganaPhase400 } from './shadbalaAharganaAudit.mjs';
import { calculateClassicalBhavaDigBala, BHAVA_DIG_METHOD } from './shadbalaBhavaDigAudit.mjs';
import { evaluateCheshtaKendraFromText, evaluateLuminaryCheshtaFromText } from './shadbalaTextualAuditPhase301.mjs';
import { evaluateCheshtaMotionEvidence } from './shadbalaCheshtaPhase398.mjs';
import { evaluateSourceBoundAyanaPhase399 } from './shadbalaAyanaPhase399.mjs';
import { inspectGrahaYuddhaCandidatesPhase401 } from './shadbalaGrahaYuddhaPhase401.mjs';
import { resolveShadbalaGrahaNaturePhase402, evaluateSignedAspectPhase402, inspectSphutaBoundaryPhase402 } from './shadbalaDrishtiNaturePhase402.mjs';

export const REQUIRED_RUPAS: Record<string, number> = {
  sun: 6.5,
  moon: 6.0,
  mars: 5.0,
  mercury: 7.0,
  jupiter: 6.5,
  venus: 5.5,
  saturn: 5.0
};

export const REQUIRED_VIRUPAS: Record<string, number> = {
  sun: 390,
  moon: 360,
  mars: 300,
  mercury: 420,
  jupiter: 390,
  venus: 330,
  saturn: 300
};

export const NAISARGIKA_VIRUPAS: Record<string, number> = {
  sun: 60.0,
  moon: 51.43,
  venus: 42.86,
  jupiter: 34.29,
  mercury: 25.71,
  mars: 17.14,
  saturn: 8.57
};

// Deep exaltation points in sidereal degrees (BPHS Ch. 3: Paramochcha)
export const DEEP_EXALTATION_DEG: Record<string, number> = {
  sun: 10,       // Aries 10° (Debilitation: Libra 10° = 190°)
  moon: 33,      // Taurus 3° (Debilitation: Scorpio 3° = 213°)
  mars: 298,     // Capricorn 28° (Debilitation: Cancer 28° = 118°)
  mercury: 165,  // Virgo 15° (Debilitation: Pisces 15° = 345°)
  jupiter: 95,   // Cancer 5° (Debilitation: Capricorn 5° = 275°)
  venus: 357,    // Pisces 27° (Debilitation: Virgo 27° = 177°)
  saturn: 200    // Libra 20° (Debilitation: Aries 20° = 20°)
};

// Approximate mean daily motions used only in explicitly UNVERIFIED study-mode Cheshta
export const MEAN_DAILY_MOTION_DEG: Record<string, number> = {
  sun: 0.9856,
  moon: 13.1764,
  mars: 0.5240,
  mercury: 1.3833,
  jupiter: 0.0831,
  venus: 1.2000,
  saturn: 0.0335
};

const SIGN_LORD_ID: string[] = [
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'
];

const ID_TO_CAPITAL_NAME: Record<string, string> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn'
};

const WEEKDAY_GRAHA_IDS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

export interface SthanaBalaBreakdown {
  uchchaBala: number;
  saptaVargajaBala: number;
  ojhaYugmaBala: number;
  kendradiBala: number;
  drekkanaBala: number;
}

export interface KalaBalaBreakdown {
  nathonnathaBala: number;
  pakshaBala: number;
  tribhagaBala: number;
  varshaMasaDinaHora: number;
  ayanaBala: number;
  /** Astronomy-frame-consistent declination and a review-only Ayana number. */
  ayanaDeclinationDegrees?: number;
  ayanaEclipticLatitudeDegrees?: number;
  ayanaTropicalLongitudeDegrees?: number;
  ayanaTrueObliquityDegrees?: number;
  ayanaUnboundedVirupas?: number;
  ayanaWasBounded?: boolean;
  ayanaAyanamshaSource?: 'CHART_SELECTED' | 'LAHIRI_DEFAULT_UNVERIFIED';
  ayanaSourceStatus?: 'COMMENTARIAL_NUMERIC_REVIEW' | 'OUTSIDE_EXPECTED_RANGE_REVIEW';
  varshaLordId?: string;
  masaLordId?: string;
  /** Kali-epoch Ahargana based on the local civil date of *preceding sunrise*. */
  aharganaDays?: number;
  aharganaSunriseCivilDate?: string;
  aharganaSourceStatus?: 'EPOCH_HISTORICAL_REVIEW_REQUIRED';
  aharganaTimezoneEvidence?: 'VERIFIED_FOR_SUNRISE' | 'BIRTH_OFFSET_ASSUMED_AT_SUNRISE' | 'LONGITUDE_ESTIMATE_UNVERIFIED';
  aharganaTimezoneOffsetHours?: number;
  /** Abda=360 and Masa=30 Savana days; not the 60-year Samvatsara cycle. */
  aharganaPeriodKind?: 'ABDA_360_MASA_30_SAVANA_DAYS';
  dinaLordId?: string;
  horaLordId?: string;
}

export interface ShadbalaLocationOptions {
  latitude?: number;
  longitude?: number;
  timezoneOffsetHours?: number;
}

export interface PlanetShadbala {
  /** Full-source certification is withheld until Cheshta, Ayana, Ahargana and war bala are verified. */
  calculationStatus?: 'SOURCE_VERIFIED' | 'REVIEW_REQUIRED';
  /** Explicit unverified sub-calculations must not be silently used as sutra proof. */
  pendingSourceChecks?: readonly string[];
  planetId: string;
  name: string;
  hindiName: string;
  /** Phase401: within-1° review screen; NOT a verified war or victor. */
  grahaYuddhaStatus?: 'NO_CLOSE_PAIR' | 'CANDIDATES_REVIEW_REQUIRED' | 'OVERLAPPING_CANDIDATES_REVIEW_REQUIRED';
  grahaYuddhaOpponentIds?: readonly string[];
  grahaYuddhaNearestGapDegrees?: number;
  /** Null if a possible war remains unresolved; 0 only when no candidate. */
  grahaYuddhaAdjustmentVirupas?: number | null;
  grahaYuddhaAppliedToTotal?: boolean;
  sthanaBala: number;       // Positional strength (Virupas)
  sthanaBreakdown: SthanaBalaBreakdown;
  digBala: number;          // Directional strength
  kalaBala: number;         // Temporal strength
  kalaBreakdown: KalaBalaBreakdown;
  chestaBala: number;       // Motional strength
  chestaMethod?: 'BPHS_27_18_LUMINARY' | 'BPHS_27_24_25_INPUTS' | 'UNVERIFIED_SPEED_ELONGATION_PROXY' | 'UNVERIFIED_GATI_VIKALA' | 'UNVERIFIED_GATI_VAKRA';
  /** Never present a gati/proxy study value as a certified motional strength. */
  chestaIsStudyEstimate?: boolean;
  chestaMethodSourceStatus?: 'NUMERICALLY_EVALUATED_SOURCE_REVIEW' | 'INSUFFICIENT_SOURCE_INPUT';
  naisargikaBala: number;   // Natural strength
  drikBala: number;         // Aspectual strength
  /** Conditional lunar paksha / Mercury association: study total if unresolved. */
  drikNatureUncertainIds?: readonly string[];
  drikMinVirupas?: number;
  drikMaxVirupas?: number;
  drikEditionBoundaryReview?: readonly string[];
  totalVirupas: number;     // Sum in Virupas
  totalRupas: number;       // totalVirupas / 60
  requiredVirupas: number;  // Standard minimum threshold in Virupas
  requiredRupas: number;    // Standard minimum threshold in Rupas
  strengthRatio: number;    // obtained / required (>= 1.0 is strong)
  exactStrengthRatio?: number; // 4-decimal ratio (totalVirupas / requiredVirupas)
  strengthPercentage?: number; // Percentage of required minimum Shadbala
  isStrong: boolean;
  strengthRank: number;     // 1 to 7 (1 = strongest planet)
  rankLabelHindi?: string;  // e.g. "1 नंबर (सर्वाधिक बलवान)" .. "7 नंबर"
}

export interface HouseBhavaBala {
  /** Inherits the house-lord's unresolved Shadbala checks; house Drishti audit is also pending. */
  calculationStatus?: 'SOURCE_VERIFIED' | 'REVIEW_REQUIRED';
  pendingSourceChecks?: readonly string[];
  bhavaAdhipatiPlanetId?: string;
  houseNumber: number;
  signIndex: number;
  signName: string;
  signHindiName: string;
  signLord: string;
  bhavaAdhipatiBala: number;
  bhavaDigBala: number;
  /** Cardinal cusp specified by BPHS 27.26–28 for the house's sign category. */
  bhavaDigReference?: 'lagna' | 'fourth' | 'seventh' | 'tenth';
  bhavaDigReferenceLongitude?: number;
  bhavaDigMethod?: string;
  bhavaDrishtiBala: number;
  bhavaDrishtiUncertainIds?: readonly string[];
  bhavaDrishtiMinVirupas?: number;
  bhavaDrishtiMaxVirupas?: number;
  bhavaDrishtiEditionBoundaryReview?: readonly string[];
  totalVirupas: number;
  totalRupas: number;
  rank: number;
}

export interface BhavaBalaAnalysis {
  /** A numeric bhava total is not certified merely because its components add up. */
  calculationStatus?: 'SOURCE_VERIFIED' | 'REVIEW_REQUIRED';
  pendingSourceChecks?: readonly string[];
  houses: HouseBhavaBala[];
  strongestHouses: HouseBhavaBala[];
  weakestHouses: HouseBhavaBala[];
}

/**
 * Computes shortest angular distance on the ecliptic circle in [0, 180] degrees
 */
export function shortestArc(deg1: number, deg2: number): number {
  const diff = Math.abs(normalizeDeg(deg1) - normalizeDeg(deg2));
  return diff > 180 ? 360 - diff : diff;
}

/**
 * 1a. Uchcha Bala (Exaltation Strength): [0, 60] Virupas
 * Formula: shortestArc(planetLongitude, deepDebilitationPoint) / 3
 */
export function calculateUchchaBala(planetId: string, longitude: number): number {
  const id = String(planetId ?? '').toLowerCase();
  const deepExalt = DEEP_EXALTATION_DEG[id];
  if (deepExalt === undefined || !Number.isFinite(longitude)) {
    throw new RangeError('Uchcha Bala requires a classical physical graha and finite sidereal longitude.');
  }
  const deepDebil = normalizeDeg(deepExalt + 180);
  const distFromDebil = shortestArc(longitude, deepDebil);
  return Number((distFromDebil / 3).toFixed(2));
}

/**
 * Evaluates 5-fold compound relationship (Panchadha Maitri) between a planet and a sign lord
 * using Naisargika Maitri from astronomy.ts and Tatkalika Maitri from D1 sign placements.
 */
export function evaluatePanchadhaMaitri(
  planetId: string,
  signLordId: string,
  d1Planets: PlanetPosition[]
): {
  relation: 'Swakshetra' | 'Adhimitra' | 'Mitra' | 'Sama' | 'Shatru' | 'Adhishatru';
  virupas: number;
} {
  const pId = String(planetId ?? '').toLowerCase();
  const lId = String(signLordId ?? '').toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(ID_TO_CAPITAL_NAME, pId) ||
      !Object.prototype.hasOwnProperty.call(ID_TO_CAPITAL_NAME, lId)) {
    throw new RangeError('Panchadha Maitri requires two classical physical grahas.');
  }

  if (pId === lId) {
    return { relation: 'Swakshetra', virupas: 30 };
  }

  const capPlanet = ID_TO_CAPITAL_NAME[pId];
  const capLord = ID_TO_CAPITAL_NAME[lId];
  const natTable = NATURAL_FRIENDSHIPS[capPlanet];

  let naturalScore = 0; // +1 Friend, 0 Neutral, -1 Enemy
  if (natTable) {
    if (natTable.friends.includes(capLord)) naturalScore = 1;
    else if (natTable.enemies.includes(capLord)) naturalScore = -1;
  }

  // Tatkalika Maitri (Temporary friendship in D1):
  // Planets in 2nd, 3rd, 4th, 10th, 11th, or 12th sign from the planet are Tatkalika Mitra (+1), else Shatru (-1)
  if (!Array.isArray(d1Planets)) {
    throw new RangeError('Panchadha Maitri requires verified natal D1 planets.');
  }
  const natalMatches = (id: string): PlanetPosition => {
    const matches = d1Planets.filter(x => x?.id?.toLowerCase() === id && !x.isTransitOverlay);
    if (matches.length !== 1 || !Number.isInteger(matches[0].signIndex) ||
        matches[0].signIndex < 0 || matches[0].signIndex > 11 ||
        !Number.isFinite(matches[0].longitude) ||
        Math.floor(normalizeDeg(matches[0].longitude) / 30) !== matches[0].signIndex) {
      throw new RangeError(`Panchadha Maitri requires one consistent natal ${id} D1 position.`);
    }
    return matches[0];
  };
  const pD1 = natalMatches(pId);
  const lordD1 = natalMatches(lId);
  const houseDist = ((lordD1.signIndex - pD1.signIndex + 12) % 12) + 1;
  const tempScore = [2, 3, 4, 10, 11, 12].includes(houseDist) ? 1 : -1;

  const combined = naturalScore + tempScore;
  if (combined >= 2) return { relation: 'Adhimitra', virupas: 22.5 };
  if (combined === 1) return { relation: 'Mitra', virupas: 15.0 };
  if (combined === 0) return { relation: 'Sama', virupas: 7.5 };
  if (combined === -1) return { relation: 'Shatru', virupas: 3.75 };
  return { relation: 'Adhishatru', virupas: 1.875 };
}

/**
 * 1b. Sapta-Vargaja Bala: Sum of positional dignities across the 7 Saptavargas
 * (D1 Rashi, D2 Hora, D3 Drekkana, D7 Saptamsha, D9 Navamsha, D12 Dwadashamsha, D30 Trimshamsha)
 */
export function calculateSaptaVargajaBala(
  planetId: string,
  longitude: number,
  d1Planets: PlanetPosition[],
  d1Dignity?: string
): number {
  const pId = planetId.toLowerCase();
  const normLon = normalizeDeg(longitude);
  const d1SignIdx = Math.floor(normLon / 30);
  const degInSign = normLon % 30;
  const saptavargaDivs = [1, 2, 3, 7, 9, 12, 30];

  // Check authoritative D1 Moolatrikona status via astronomy.ts evaluatePlanetaryDignity
  const d1SignLordName = ZODIAC_SIGNS[d1SignIdx]?.lord || 'Mars';
  const resolvedD1Dignity =
    d1Dignity || evaluatePlanetaryDignity(pId, d1SignIdx, degInSign, d1SignLordName).dignity;

  let saptaSum = 0;
  for (const div of saptavargaDivs) {
    const vSignIdx = getVargaSignIndex(normLon, div);
    if (div === 1 && resolvedD1Dignity === 'Moolatrikona') {
      saptaSum += 45; // Classical 45 Virupas for Moolatrikona in D1 Rashi
    } else {
      const signLordId = SIGN_LORD_ID[vSignIdx];
      saptaSum += evaluatePanchadhaMaitri(pId, signLordId, d1Planets).virupas;
    }
  }

  return Number(saptaSum.toFixed(2));
}

/**
 * 1c. Ojha-Yugma Rashi-Amsha Bala: (0, 15, or 30 Virupas)
 * Moon and Venus gain 15 Virupas in Even signs in D1 and 15 in D9;
 * Sun, Mars, Mercury, Jupiter, Saturn gain 15 Virupas in Odd signs in D1 and 15 in D9.
 */
export function calculateOjhaYugmaBala(planetId: string, longitude: number): number {
  const pId = planetId.toLowerCase();
  const normLon = normalizeDeg(longitude);
  const d1SignIdx = Math.floor(normLon / 30);
  const d9SignIdx = getVargaSignIndex(normLon, 9);

  // Aries (signIndex 0) is the 1st sign (Odd / Ojha)
  const d1IsOdd = d1SignIdx % 2 === 0;
  const d9IsOdd = d9SignIdx % 2 === 0;
  const prefersEven = pId === 'moon' || pId === 'venus';

  let bala = 0;
  if (prefersEven) {
    if (!d1IsOdd) bala += 15;
    if (!d9IsOdd) bala += 15;
  } else {
    if (d1IsOdd) bala += 15;
    if (d9IsOdd) bala += 15;
  }
  return bala;
}

/**
 * 1d. Kendradi Bala: Kendra (1,4,7,10) = 60, Panapara (2,5,8,11) = 30, Apoklima (3,6,9,12) = 15 Virupas
 */
export function calculateKendradiBala(houseNumber: number): number {
  const h = (((houseNumber - 1) % 12) + 12) % 12 + 1;
  if ([1, 4, 7, 10].includes(h)) return 60;
  if ([2, 5, 8, 11].includes(h)) return 30;
  return 15;
}

/**
 * 1e. Drekkana Bala:
 * Male planets (Sun, Mars, Jupiter) in 1st Drekkana (0°-10°) = 15 Virupas
 * Neutral planets (Mercury, Saturn) in 2nd Drekkana (10°-20°) = 15 Virupas
 * Female planets (Moon, Venus) in 3rd Drekkana (20°-30°) = 15 Virupas
 */
export function calculateDrekkanaBala(planetId: string, degreeInSign: number): number {
  const pId = planetId.toLowerCase();
  const deg = ((degreeInSign % 30) + 30) % 30;
  const drekkanaPart = Math.min(2, Math.floor(deg / 10)); // 0, 1, 2
  if (['sun', 'mars', 'jupiter'].includes(pId) && drekkanaPart === 0) return 15;
  if (['mercury', 'saturn'].includes(pId) && drekkanaPart === 1) return 15;
  if (['moon', 'venus'].includes(pId) && drekkanaPart === 2) return 15;
  return 0;
}

/**
 * 1. Complete Sthana Bala (Positional Strength) & 5-component breakdown
 */
export function calculateSthanaBala(
  planet: PlanetPosition,
  d1Planets: PlanetPosition[],
  ascendantSignIndex: number = 0
): { total: number; breakdown: SthanaBalaBreakdown } {
  const lon = normalizeDeg(planet.longitude);
  const signIdx = Math.floor(lon / 30);
  const degInSign = lon % 30;
  const houseNum = planet.house || (((signIdx - ascendantSignIndex + 12) % 12) + 1);

  const uchchaBala = calculateUchchaBala(planet.id, lon);
  const saptaVargajaBala = calculateSaptaVargajaBala(planet.id, lon, d1Planets, planet.dignity);
  const ojhaYugmaBala = calculateOjhaYugmaBala(planet.id, lon);
  const kendradiBala = calculateKendradiBala(houseNum);
  const drekkanaBala = calculateDrekkanaBala(planet.id, degInSign);

  const total = Number(
    (uchchaBala + saptaVargajaBala + ojhaYugmaBala + kendradiBala + drekkanaBala).toFixed(2)
  );

  return {
    total,
    breakdown: {
      uchchaBala,
      saptaVargajaBala,
      ojhaYugmaBala,
      kendradiBala,
      drekkanaBala
    }
  };
}

/**
 * 2. Dig Bala (Directional Strength): [0, 60] Virupas
 * Power points: Jupiter & Mercury = 1st cusp (East), Moon & Venus = 4th cusp (North),
 * Saturn = 7th cusp (West), Sun & Mars = 10th cusp (South).
 * Formula: shortestArc(planetLongitude, powerlessCuspLongitude) / 3
 */
export function calculateDigBala(
  planetId: string,
  planetLongitude: number,
  houses?: HouseCusp[],
  ascendantLongitude: number = 0
): number {
  const pId = planetId.toLowerCase();
  const ascLon = houses && houses.length > 0 ? houses[0].longitude : ascendantLongitude;
  const cusp4Lon = houses && houses.length >= 4 ? houses[3].longitude : normalizeDeg(ascLon + 90);
  const cusp7Lon = houses && houses.length >= 7 ? houses[6].longitude : normalizeDeg(ascLon + 180);
  const cusp10Lon = houses && houses.length >= 10 ? houses[9].longitude : normalizeDeg(ascLon + 270);

  let powerlessPoint = cusp7Lon;
  if (pId === 'jupiter' || pId === 'mercury') powerlessPoint = cusp7Lon;
  else if (pId === 'moon' || pId === 'venus') powerlessPoint = cusp10Lon;
  else if (pId === 'saturn') powerlessPoint = ascLon;
  else if (pId === 'sun' || pId === 'mars') powerlessPoint = cusp4Lon;

  return Number((shortestArc(planetLongitude, powerlessPoint) / 3).toFixed(2));
}

/**
 * Resolves astronomical sunrise, sunset, and next sunrise for the Vedic Savana day (Ahoratra)
 * containing `birthDate`.
 */
export function resolveSavanaAhoratra(
  birthDate: Date,
  sunriseDate?: Date,
  sunsetDate?: Date,
  latitude: number = 28.6139,
  longitude: number = 77.2090
): {
  sunriseUtc: Date;
  sunsetUtc: Date;
  nextSunriseUtc: Date;
  isDayBirth: boolean;
  dinamanaMs: number;
  ratrimanaMs: number;
} {
  if (!(birthDate instanceof Date) || !Number.isFinite(birthDate.getTime()) ||
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Savana Ahoratra needs a verified date and geographic coordinates.');
  }
  if ((sunriseDate && !sunsetDate) || (!sunriseDate && sunsetDate) ||
      (sunriseDate && !Number.isFinite(sunriseDate.getTime())) ||
      (sunsetDate && !Number.isFinite(sunsetDate.getTime()))) {
    throw new RangeError('Savana Ahoratra needs both valid sunrise and sunset events.');
  }
  // Supplied events are usable only for the Savana day containing the birth.
  // A same-civil-day sunrise AFTER a pre-sunrise birth belongs to the next day.
  if (sunriseDate && sunsetDate && sunsetDate.getTime() > sunriseDate.getTime() &&
      birthDate.getTime() >= sunriseDate.getTime() &&
      birthDate.getTime() < sunriseDate.getTime() + 24 * 3600000) {
    const dinamanaMs = sunsetDate.getTime() - sunriseDate.getTime();
    const nextSunriseUtc = new Date(sunriseDate.getTime() + 24 * 3600000);
    const ratrimanaMs = Math.max(1, nextSunriseUtc.getTime() - sunsetDate.getTime());
    const isDayBirth =
      birthDate.getTime() >= sunriseDate.getTime() && birthDate.getTime() < sunsetDate.getTime();
    return {
      sunriseUtc: sunriseDate,
      sunsetUtc: sunsetDate,
      nextSunriseUtc,
      isDayBirth,
      dinamanaMs,
      ratrimanaMs
    };
  }

  try {
    const obs = new Astronomy.Observer(latitude, longitude, 0);
    const searchStart = new Astronomy.AstroTime(new Date(birthDate.getTime() - 30 * 3600000));
    const rises: Date[] = [];
    let cursor = searchStart;
    for (let i = 0; i < 4; i++) {
      const r = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, 1, cursor, 1.2);
      if (!r) break;
      rises.push(r.date);
      cursor = new Astronomy.AstroTime(new Date(r.date.getTime() + 60000));
    }

    const preceding = rises.filter(r => r.getTime() <= birthDate.getTime());
    if (preceding.length === 0) throw new RangeError('No real preceding sunrise found.');
    const sunriseUtc = preceding[preceding.length - 1];

    const following = rises.filter(r => r.getTime() > sunriseUtc.getTime());
    if (following.length === 0) throw new RangeError('No real subsequent sunrise found.');
    const nextSunriseUtc = following[0];

    const setEvt = Astronomy.SearchRiseSet(
      Astronomy.Body.Sun,
      obs,
      -1,
      new Astronomy.AstroTime(sunriseUtc),
      1.2
    );
    if (!setEvt || !(setEvt.date.getTime() > sunriseUtc.getTime()) ||
        !(setEvt.date.getTime() < nextSunriseUtc.getTime())) {
      throw new RangeError('No valid sunrise–sunset–next sunrise sequence at birth place.');
    }
    const sunsetUtc = setEvt.date;
    const dinamanaMs = sunsetUtc.getTime() - sunriseUtc.getTime();
    const ratrimanaMs = nextSunriseUtc.getTime() - sunsetUtc.getTime();
    const isDayBirth =
      birthDate.getTime() >= sunriseUtc.getTime() && birthDate.getTime() < sunsetUtc.getTime();

    return {
      sunriseUtc,
      sunsetUtc,
      nextSunriseUtc,
      isDayBirth,
      dinamanaMs,
      ratrimanaMs
    };
  } catch (error) {
    // High-latitude polar day/night and missing rise/set data must not result in
    // fabricated 06:00/18:00 events that appear to be calculated Kala Bala.
    throw new RangeError('Savana Ahoratra: observed sunrise/sunset unavailable; Kala Bala cannot be certified.',
      {cause: error});
  }
}

/**
 * Continuous Nathonnatha (day/night) strength. At sunrise and sunset, both
 * diurnal and nocturnal grahas receive 30; at solar noon day grahas get 60,
 * at solar midnight night grahas get 60. Mercury receives 60 throughout.
 * Day/night fractions come from the local Savana day, not fixed clock hours.
 */
export function calculateNathonnathaBala(planetId:string,birthDate:Date,
  ahoratra:ReturnType<typeof resolveSavanaAhoratra>):number{
  const id=planetId.toLowerCase();
  if(id==='mercury')return 60;
  const birthMs=birthDate.getTime();
  const dayFraction=Math.max(0,Math.min(1,
    (birthMs-ahoratra.sunriseUtc.getTime())/ahoratra.dinamanaMs));
  const nightFraction=Math.max(0,Math.min(1,
    (birthMs-ahoratra.sunsetUtc.getTime())/ahoratra.ratrimanaMs));
  const dayBala=ahoratra.isDayBirth?
    30+30*(1-Math.abs(2*dayFraction-1)):
    30*Math.abs(2*nightFraction-1);
  const result=['sun','jupiter','venus'].includes(id)?dayBala:60-dayBala;
  return Number(Math.max(0,Math.min(60,result)).toFixed(2));
}

/**
 * 3. Kala Bala (Temporal Strength — 5 Sub-Components):
 * - Nathonnatha Bala
 * - Paksha Bala
 * - Tribhaga Bala
 * - Varsha-Masa-Dina-Hora Bala (Abda=15, Masa=30, Dina=45, Hora=60)
 * - Ayana Bala
 */
export function calculateKalaBala(
  planet: PlanetPosition,
  planets: PlanetPosition[],
  birthDate: Date,
  options: {
    sunriseDate?: Date;
    sunsetDate?: Date;
    latitude?: number;
    longitude?: number;
    timezoneOffsetHours?: number;
    ayanamsha?: number;
  }
): { total: number; breakdown: KalaBalaBreakdown } {
  if (!(birthDate instanceof Date) || !Number.isFinite(birthDate.getTime()) ||
      !Number.isFinite(options?.latitude) || options.latitude! < -90 || options.latitude! > 90 ||
      !Number.isFinite(options?.longitude) || options.longitude! < -180 || options.longitude! > 180 ||
      !Number.isFinite(planet?.longitude)) {
    throw new Error('Kala Bala requires a real birth date, longitude, and latitude/longitude of the birth place.');
  }
  const pId = planet.id.toLowerCase();
  const lon = normalizeDeg(planet.longitude);

  const natal = planets.filter(p => !p.isTransitOverlay);
  const sunMatches = natal.filter(p => p.id.toLowerCase() === 'sun');
  const moonMatches = natal.filter(p => p.id.toLowerCase() === 'moon');
  if (sunMatches.length !== 1 || moonMatches.length !== 1 ||
      !Number.isFinite(sunMatches[0].longitude) || !Number.isFinite(moonMatches[0].longitude)) {
    throw new Error('Kala Bala requires exactly one natal Sun and one natal Moon with valid longitude.');
  }
  const sunLon = normalizeDeg(sunMatches[0].longitude);
  const moonLon = normalizeDeg(moonMatches[0].longitude);

  const lat = options.latitude!;
  const lng = options.longitude!;
  // The supplied city offset is assumed to hold at the *preceding sunrise*;
  // a real historical timezone lookup is still required to certify it.
  // Longitude-derived offsets are explicitly marked as unverified.
  const hasSuppliedOffset = options?.timezoneOffsetHours !== undefined;
  const tzOffsetHours = hasSuppliedOffset
    ? options.timezoneOffsetHours! : Math.round((lng / 15) * 2) / 2;
  if (!Number.isFinite(tzOffsetHours) || tzOffsetHours < -12 || tzOffsetHours > 14) {
    throw new RangeError('Kala Bala needs a plausible UTC offset for its sunrise civil date.');
  }

  const ahoratra = resolveSavanaAhoratra(
    birthDate,
    options?.sunriseDate,
    options?.sunsetDate,
    lat,
    lng
  );
  const isDayBirth = ahoratra.isDayBirth;

  // 3a. Continuous Nathonnatha Bala, not a day/night binary 0/60 switch.
  const nathonnathaBala=calculateNathonnathaBala(pId,birthDate,ahoratra);

  // 3b. Paksha Bala:
  // Benefics gain in Shukla Paksha (Moon-Sun elongation / 3); Malefics gain in Krishna Paksha ((180 - elongation) / 3).
  // Moon's Paksha Bala is doubled per BPHS Ch. 27.
  const moonSunElong = shortestArc(moonLon, sunLon); // [0, 180]
  const isBenefic = ['jupiter', 'venus', 'mercury', 'moon'].includes(pId);
  const pakshaBase = isBenefic ? moonSunElong / 3 : (180 - moonSunElong) / 3;
  const pakshaBala = Number((pId === 'moon' ? pakshaBase * 2 : pakshaBase).toFixed(2));

  // 3c. Tribhaga Bala:
  // Day 3rds: 1st=Mercury, 2nd=Sun, 3rd=Saturn; Night 3rds: 1st=Moon, 2nd=Venus, 3rd=Mars; Jupiter always gets 60.
  let tribhagaRuler = 'sun';
  if (isDayBirth) {
    const dayElapsed = Math.max(0, birthDate.getTime() - ahoratra.sunriseUtc.getTime());
    const dayThird = Math.min(2, Math.floor((dayElapsed / ahoratra.dinamanaMs) * 3));
    tribhagaRuler = ['mercury', 'sun', 'saturn'][dayThird];
  } else {
    const nightElapsed = Math.max(0, birthDate.getTime() - ahoratra.sunsetUtc.getTime());
    const nightThird = Math.min(2, Math.floor((nightElapsed / ahoratra.ratrimanaMs) * 3));
    tribhagaRuler = ['moon', 'venus', 'mars'][nightThird];
  }
  const tribhagaBala = pId === 'jupiter' || pId === tribhagaRuler ? 60 : 0;

  // 3d. Varsha-Masa-Dina-Hora Bala (Abda=15, Masa=30, Dina=45, Hora=60 Virupas):
  // Savana weekday is anchored at the local sunrise of the Ahoratra
  const localSunriseWall = new Date(ahoratra.sunriseUtc.getTime() + tzOffsetHours * 3600000);
  const dinaWeekdayIdx = localSunriseWall.getUTCDay(); // 0=Sun .. 6=Sat
  const dinaLordId = WEEKDAY_GRAHA_IDS[dinaWeekdayIdx];

  // Abda/Masa use 360/30 Savana-day periods.  Counting from the BIRTH
  // instant's UTC calendar day (the previous code) could change Abda/Masa
  // lords at 00:00 UTC even while the same local sunrise-day was in force.
  // The sunrise civil date must agree with the Dina lord's local weekday.
  const aharganaEvidence = calculateSunriseAnchoredAharganaPhase400({
    birthUtc: birthDate,
    sunriseUtc: ahoratra.sunriseUtc,
    nextSunriseUtc: ahoratra.nextSunriseUtc,
    sunriseUtcOffsetHours: tzOffsetHours,
    offsetSource: hasSuppliedOffset
      ? 'BIRTH_OFFSET_ASSUMED_AT_SUNRISE'
      : 'LONGITUDE_ESTIMATE_UNVERIFIED'
  });
  const ahargana = aharganaEvidence.ahargana;
  const {varshaLordId, masaLordId} = calculateAharganaAbdaMasaLords(ahargana);

  // Hora Lord: 24 planetary hours from sunrise (12 day Horas of Dinamana/12, 12 night Horas of Ratrimana/12)
  let horaIndex = 0; // 0..23
  if (isDayBirth) {
    const dayElapsed = Math.max(0, birthDate.getTime() - ahoratra.sunriseUtc.getTime());
    horaIndex = Math.min(11, Math.floor((dayElapsed / ahoratra.dinamanaMs) * 12));
  } else {
    const nightElapsed = Math.max(0, birthDate.getTime() - ahoratra.sunsetUtc.getTime());
    horaIndex = 12 + Math.min(11, Math.floor((nightElapsed / ahoratra.ratrimanaMs) * 12));
  }
  // Each Hora advances by 5 weekdays (Sun -> Ven -> Merc -> Moon -> Sat -> Jup -> Mars)
  const horaLordIdx = (dinaWeekdayIdx + horaIndex * 5) % 7;
  const horaLordId = WEEKDAY_GRAHA_IDS[horaLordIdx];

  let varshaMasaDinaHora = 0;
  if (pId === varshaLordId) varshaMasaDinaHora += 15;
  if (pId === masaLordId) varshaMasaDinaHora += 30;
  if (pId === dinaLordId) varshaMasaDinaHora += 45;
  if (pId === horaLordId) varshaMasaDinaHora += 60;

  // 3e. Source-review commentary Ayana with true APPARENT ecliptic latitude,
  // true obliquity and nutation at the exact natal UTC instant.
  // calculateVedicPlanets() stores apparent tropical longitude MINUS
  // (chosen mean ayanamsha + dpsi); reconstruct precisely that same frame.
  // Missing latitude must NEVER silently become 0° (Phase399).
  const ayanaJulianDay = birthDate.getTime() / 86400000 + 2440587.5;
  const ayanaAyanamshaSource = options?.ayanamsha !== undefined
    ? 'CHART_SELECTED' as const : 'LAHIRI_DEFAULT_UNVERIFIED' as const;
  const selectedMeanAyanamsha = options?.ayanamsha ?? getLahiriAyanamsha(ayanaJulianDay);
  const earthTilt = Astronomy.e_tilt(new Astronomy.AstroTime(birthDate));
  const ayanaEvaluation = evaluateSourceBoundAyanaPhase399({
    planetId: pId,
    siderealLongitude: lon,
    eclipticLatitude: planet.latitude,
    meanAyanamsha: selectedMeanAyanamsha,
    nutationLongitudeDegrees: earthTilt.dpsi / 3600,
    trueObliquityDegrees: earthTilt.tobl
  });
  const ayanaBala = ayanaEvaluation.virupas;

  const breakdown: KalaBalaBreakdown = {
    nathonnathaBala,
    pakshaBala,
    tribhagaBala,
    varshaMasaDinaHora,
    ayanaBala,
    ayanaDeclinationDegrees: ayanaEvaluation.declinationDegrees,
    ayanaEclipticLatitudeDegrees: ayanaEvaluation.eclipticLatitude,
    ayanaTropicalLongitudeDegrees: ayanaEvaluation.apparentTropicalLongitude,
    ayanaTrueObliquityDegrees: ayanaEvaluation.trueObliquityDegrees,
    ayanaUnboundedVirupas: ayanaEvaluation.unboundedVirupas ?? undefined,
    ayanaWasBounded: ayanaEvaluation.wasBounded,
    ayanaAyanamshaSource,
    ayanaSourceStatus: ayanaEvaluation.wasBounded
      ? 'OUTSIDE_EXPECTED_RANGE_REVIEW' : 'COMMENTARIAL_NUMERIC_REVIEW',
    varshaLordId,
    masaLordId,
    aharganaDays: ahargana,
    aharganaSunriseCivilDate: aharganaEvidence.sunriseCivilDate,
    aharganaSourceStatus: aharganaEvidence.sourceStatus as KalaBalaBreakdown['aharganaSourceStatus'],
    aharganaTimezoneEvidence: aharganaEvidence.offsetSource as KalaBalaBreakdown['aharganaTimezoneEvidence'],
    aharganaTimezoneOffsetHours: tzOffsetHours,
    aharganaPeriodKind: 'ABDA_360_MASA_30_SAVANA_DAYS',
    dinaLordId,
    horaLordId
  };

  const total = Number(
    (nathonnathaBala + pakshaBala + tribhagaBala + varshaMasaDinaHora + ayanaBala).toFixed(2)
  );

  return { total, breakdown };
}

/**
 * 4. Cheshta Bala (Motional / Retrogression Strength): [0, 60] Virupas
 * - Sun: equals its Ayana Bala
 * - Moon: equals its already computed Paksha Bala (BPHS 27.18)
 * - Mars, Mercury, Jupiter, Venus, Saturn (five Tara Grahas):
 *   BPHS 27.24-25 calls for true/mean/seeghrocha inputs. Without the
 *   complete pair, an explicitly labelled study estimate is retained for
 *   legacy reports. It MUST NOT certify a graha's Shadbala or phalit.
 */
export function calculateCheshtaBala(
  planet: PlanetPosition,
  sunLongitude: number,
  moonLongitude: number,
  ayanaBala?: number,
  pakshaBala?: number
): number {
  const pId = planet.id.toLowerCase();
  if (pId === 'sun' || pId === 'moon') {
    const evidence = evaluateLuminaryCheshtaFromText(pId, { ayanaBala, pakshaBala });
    if (evidence.virupas === null) {
      throw new RangeError(`BPHS 27.18 Cheshta needs computed ${pId === 'sun' ? 'Ayana' : 'Paksha'} Bala.`);
    }
    return evidence.virupas;
  }
  // Invalid speed must not be masked by a stale isRetrograde=true flag.
  // The actual mean/seeghrocha pair is *not* reconstructed from the Sun's angle.
  if (!Number.isFinite(planet.speed)) {
    throw new RangeError(`Cheshta Bala requires measured natal motion for ${pId}.`);
  }
  const supplied = planet as PlanetPosition & {meanLongitude?:number; seeghrochaLongitude?:number};
  const evidence = evaluateCheshtaMotionEvidence({
    planetId: pId,
    trueLongitude: planet.longitude,
    sunLongitude,
    measuredSpeed: planet.speed,
    isRetrograde: planet.isRetrograde,
    meanDailyMotion: MEAN_DAILY_MOTION_DEG[pId],
    meanLongitude: supplied.meanLongitude,
    seeghrochaLongitude: supplied.seeghrochaLongitude
  });
  return evidence.virupas;
}

/**
 * 5. Naisargika Bala (Natural Luminosity Strength): Immutable BPHS Ch. 27 values
 */
export function calculateNaisargikaBala(planetId: string): number {
  const id = String(planetId ?? '').toLowerCase();
  const result = NAISARGIKA_VIRUPAS[id];
  if (result === undefined) {
    throw new RangeError('Naisargika Bala requires a classical physical graha.');
  }
  return result;
}

/**
 * Classical Parashari Drishti value (0 to 60 Virupas) from aspecting planet to target longitude
 * BPHS Ch. 26 & 27 continuous piecewise linear aspect formula with Vishesha Drishti
 */
export function calculateParashariDrishti(
  aspectingPlanetId: string,
  aspectingLon: number,
  targetLon: number
): number {
  if (!Number.isFinite(aspectingLon) || !Number.isFinite(targetLon)) {
    throw new RangeError('Sphuta Drishti requires actual finite graha and target longitude.');
  }
  return calculateClassicalSphutaDrishti(
    aspectingPlanetId,
    normalizeDeg(targetLon - aspectingLon)
  );
}

/**
 * 6. Drik Bala (Aspectual Strength):
 * +1/4 of benefic Parashari Drishti minus 1/4 of malefic Parashari Drishti
 */
export function evaluateDrikBalaPhase402(
  targetPlanet: PlanetPosition,
  allPlanets: PlanetPosition[]
): {virupas:number; minimumVirupas:number; maximumVirupas:number;
    uncertainNatureIds:string[]; editionBoundaryReview:string[]} {
  const targetId = targetPlanet.id.toLowerCase();
  const targetLon = normalizeDeg(targetPlanet.longitude);
  const grahas = allPlanets.filter(p =>
    !p.isTransitOverlay &&
    ['sun','moon','mars','mercury','jupiter','venus','saturn'].includes(p.id.toLowerCase())
  );
  const natureLedger = resolveShadbalaGrahaNaturePhase402(grahas) as {
    values: Record<string, { nature: string }>
  };
  let drikSum = 0, minimum = 0, maximum = 0;
  const uncertainNatureIds: string[] = [];
  const editionBoundaryReview: string[] = [];
  for (const other of grahas) {
    const otherId = other.id.toLowerCase();
    if (otherId === targetId) continue;
    const drishti = calculateParashariDrishti(otherId, other.longitude, targetLon);
    const nature = natureLedger.values[otherId]?.nature;
    if (!nature) throw new RangeError(`Missing verified graha nature for ${otherId}`);
    const signed = evaluateSignedAspectPhase402(nature,drishti);
    drikSum += signed.estimate;
    minimum += signed.minimum;
    maximum += signed.maximum;
    if (signed.uncertain) uncertainNatureIds.push(otherId);
    if (inspectSphutaBoundaryPhase402(otherId,targetLon-other.longitude).reviewRequired) {
      editionBoundaryReview.push(otherId);
    }
  }
  return {
    virupas:Number(drikSum.toFixed(2)),
    minimumVirupas:Number(minimum.toFixed(2)), maximumVirupas:Number(maximum.toFixed(2)),
    uncertainNatureIds, editionBoundaryReview
  };
}

/** Backward-compatible numeric API; call evidence helper to see study range. */
export function calculateDrikBala(
  targetPlanet: PlanetPosition,
  allPlanets: PlanetPosition[]
): number {
  return evaluateDrikBalaPhase402(targetPlanet,allPlanets).virupas;
}

/**
 * Complete Shadbala Calculation for the 7 physical Grahas
 */
export function calculateShadbala(
  planets: PlanetPosition[],
  houses: HouseCusp[],
  birthDate: Date,
  sunriseDate?: Date,
  sunsetDate?: Date,
  ayanamsha?: number,
  locationOptions?: ShadbalaLocationOptions
): PlanetShadbala[] {
  if (!(birthDate instanceof Date) || !Number.isFinite(birthDate.getTime()))
    throw new RangeError('Shadbala needs a valid natal UTC date.');
  if (!Number.isFinite(locationOptions?.latitude) ||
      !Number.isFinite(locationOptions?.longitude) ||
      Math.abs(locationOptions!.latitude!)>90 || Math.abs(locationOptions!.longitude!)>180)
    throw new RangeError('Shadbala needs verified birth latitude and longitude.');
  if (!houses || houses.length!==12 ||
      houses.some((h,i)=>h.houseNumber!==i+1||!Number.isFinite(h.longitude)||
        !Number.isInteger(h.signIndex)||h.signIndex<0||h.signIndex>11))
    throw new RangeError('Shadbala needs twelve verified, ordered D1 house cusps.');
  const ids=['sun','moon','mars','mercury','jupiter','venus','saturn'];
  const grahas=ids.map(id=>{
    const matches=planets.filter(p=>p.id?.toLowerCase()===id&&!p.isTransitOverlay);
    if(matches.length!==1)throw new RangeError(`Shadbala needs exactly one natal ${id}.`);
    const p=matches[0];
    if (['mars','mercury','jupiter','venus','saturn'].includes(id) &&
        !Number.isFinite(p.speed)) {
      throw new RangeError(`Shadbala needs measured natal Cheshta speed for ${id}.`);
    }
    if(!Number.isFinite(p.longitude)||!Number.isInteger(p.signIndex)||
      p.signIndex<0||p.signIndex>11||Math.floor(normalizeDeg(p.longitude)/30)!==p.signIndex)
      throw new RangeError(`Shadbala needs consistent natal longitude/sign for ${id}.`);
    return p;
  });

  const ascLon = houses && houses.length > 0 ? houses[0].longitude : 0;
  const ascSignIdx = houses && houses.length > 0 ? houses[0].signIndex : Math.floor(ascLon / 30);

  const sunLon = grahas.find(p => p.id.toLowerCase() === 'sun')!.longitude;
  const moonLon = grahas.find(p => p.id.toLowerCase() === 'moon')!.longitude;
  const grahaWarLedger = inspectGrahaYuddhaCandidatesPhase401(
    grahas.filter(p => ['mars','mercury','jupiter','venus','saturn'].includes(p.id.toLowerCase()))
  );

  const results: PlanetShadbala[] = grahas.map(p => {
    const pId = p.id.toLowerCase();
    const candidateWars = grahaWarLedger.candidates.filter(c =>
      c.firstPlanetId === pId || c.secondPlanetId === pId
    );
    const warOpponentIds = candidateWars.map(c =>
      c.firstPlanetId === pId ? c.secondPlanetId : c.firstPlanetId
    );

    // 1. Sthana Bala
    const sthana = calculateSthanaBala(p, grahas, ascSignIdx);
    const sthanaBala = sthana.total;
    const sthanaBreakdown = sthana.breakdown;

    // 2. Dig Bala
    const digBala = calculateDigBala(pId, p.longitude, houses, ascLon);

    // 3. Kala Bala
    const kala = calculateKalaBala(p, grahas, birthDate, {
      sunriseDate,
      sunsetDate,
      latitude: locationOptions?.latitude,
      longitude: locationOptions?.longitude,
      timezoneOffsetHours: locationOptions?.timezoneOffsetHours,
      ayanamsha
    });
    const kalaBala = kala.total;
    const kalaBreakdown = kala.breakdown;

    // 4. Cheshta Bala
    const chestaBala = calculateCheshtaBala(
      p, sunLon, moonLon, kalaBreakdown.ayanaBala, kalaBreakdown.pakshaBala
    );
    const motionEvidence = ['sun','moon'].includes(pId) ? null : evaluateCheshtaMotionEvidence({
      planetId: pId,
      trueLongitude: p.longitude,
      sunLongitude: sunLon,
      measuredSpeed: p.speed,
      isRetrograde: p.isRetrograde,
      meanDailyMotion: MEAN_DAILY_MOTION_DEG[pId],
      meanLongitude: (p as PlanetPosition & {meanLongitude?:number}).meanLongitude,
      seeghrochaLongitude: (p as PlanetPosition & {seeghrochaLongitude?:number}).seeghrochaLongitude
    });
    const sourceCheshta = ['sun','moon'].includes(pId)
      ? evaluateLuminaryCheshtaFromText(pId, {
          ayanaBala: kalaBreakdown.ayanaBala, pakshaBala: kalaBreakdown.pakshaBala
        })
      : evaluateCheshtaKendraFromText({
          trueLongitude: p.longitude,
          meanLongitude: (p as PlanetPosition & {meanLongitude?:number}).meanLongitude,
          seeghrochaLongitude: (p as PlanetPosition & {seeghrochaLongitude?:number}).seeghrochaLongitude
        });
    const chestaMethod = ['sun','moon'].includes(pId)
      ? 'BPHS_27_18_LUMINARY' as const
      : motionEvidence!.method as NonNullable<PlanetShadbala['chestaMethod']>;

    // 5. Naisargika Bala
    const naisargikaBala = calculateNaisargikaBala(pId);

    // 6. Drik Bala
    const drikEvidence = evaluateDrikBalaPhase402(p, grahas);
    const drikBala = drikEvidence.virupas;

    // Total Shadbala, Rupas & Reference Strength Ratio
    const totalVirupas = Number(
      (sthanaBala + digBala + kalaBala + chestaBala + naisargikaBala + drikBala).toFixed(2)
    );
    const totalRupas = Number((totalVirupas / 60).toFixed(2));
    const requiredRupas = REQUIRED_RUPAS[pId] ?? 6.0;
    const requiredVirupas = REQUIRED_VIRUPAS[pId] ?? 360;
    const exactStrengthRatio = Number((totalVirupas / requiredVirupas).toFixed(4));
    const strengthRatio = Number((totalVirupas / requiredVirupas).toFixed(2));
    const strengthPercentage = Number(((totalVirupas / requiredVirupas) * 100).toFixed(1));

    return {
      calculationStatus: 'REVIEW_REQUIRED',
      pendingSourceChecks: [
        ...(['sun','moon'].includes(pId) ? [] : sourceCheshta.virupas !== null
          ? ['CHESHTA_EPHEMERIS_PROVENANCE'] : ['CHESHTA_KENDRA']),
        'AYANA_BALA',
        ...(Number.isFinite(p.latitude) ? [] : ['AYANA_ECLIPTIC_LATITUDE_MISSING']),
        ...(kalaBreakdown.ayanaWasBounded ? ['AYANA_OUTSIDE_EXPECTED_RANGE_REVIEW'] : []),
        ...(kalaBreakdown.ayanaAyanamshaSource === 'LAHIRI_DEFAULT_UNVERIFIED'
          ? ['AYANA_AYANAMSHA_DEFAULT_NOT_CHART_VERIFIED'] : []),
        'AHARGANA_EPOCH',
        ...(kalaBreakdown.aharganaTimezoneEvidence === 'LONGITUDE_ESTIMATE_UNVERIFIED'
          ? ['AHARGANA_LONGITUDE_TIMEZONE_ESTIMATE'] : []),
        ...(kalaBreakdown.aharganaTimezoneEvidence === 'BIRTH_OFFSET_ASSUMED_AT_SUNRISE'
          ? ['AHARGANA_HISTORIC_SUNRISE_TIMEZONE_UNVERIFIED'] : []),
        ...(candidateWars.length ? ['GRAHA_YUDDHA_WINNER_UNVERIFIED'] : []),
        ...(candidateWars.length > 1 ? ['GRAHA_YUDDHA_MULTIPLE_CANDIDATES'] : []),
        ...(drikEvidence.uncertainNatureIds.length ? ['DRIK_NATURE_MIXED_OR_PHASE_BOUNDARY'] : []),
        ...(drikEvidence.editionBoundaryReview.length ? ['SPHUTA_DRISHTI_EDITION_BOUNDARY_REVIEW'] : [])
      ],
      planetId: p.id,
      name: p.name,
      hindiName: p.hindiName,
      grahaYuddhaStatus: grahaWarLedger.status as PlanetShadbala['grahaYuddhaStatus'],
      grahaYuddhaOpponentIds: warOpponentIds,
      grahaYuddhaNearestGapDegrees: candidateWars.length
        ? Math.min(...candidateWars.map(c => c.longitudeSeparationDegrees)) : undefined,
      grahaYuddhaAdjustmentVirupas: candidateWars.length ? null : 0,
      grahaYuddhaAppliedToTotal: false,
      sthanaBala,
      sthanaBreakdown,
      digBala,
      kalaBala,
      kalaBreakdown,
      chestaBala,
      chestaMethod,
      chestaIsStudyEstimate: motionEvidence?.isStudyEstimate ?? false,
      chestaMethodSourceStatus: sourceCheshta.status === 'INSUFFICIENT_SOURCE_INPUT'
        ? 'INSUFFICIENT_SOURCE_INPUT'
        : 'NUMERICALLY_EVALUATED_SOURCE_REVIEW',
      naisargikaBala,
      drikBala,
      drikNatureUncertainIds: drikEvidence.uncertainNatureIds,
      drikMinVirupas: drikEvidence.minimumVirupas,
      drikMaxVirupas: drikEvidence.maximumVirupas,
      drikEditionBoundaryReview: drikEvidence.editionBoundaryReview,
      totalVirupas,
      totalRupas,
      requiredVirupas,
      requiredRupas,
      strengthRatio,
      exactStrengthRatio,
      strengthPercentage,
      // Avoid classifying 0.995 as strong merely because 2-decimal rounding gives 1.00.
      isStrong: totalVirupas >= requiredVirupas,
      strengthRank: 1,
      rankLabelHindi: '1 नंबर (सर्वाधिक बलवान)'
    };
  });

  // Sort by strengthRatio descending (breaking ties by exactStrengthRatio and totalVirupas) and assign ranks 1 to 7
  results.sort(
    (a, b) =>
      b.strengthRatio - a.strengthRatio ||
      (b.exactStrengthRatio ?? b.strengthRatio) - (a.exactStrengthRatio ?? a.strengthRatio) ||
      b.totalVirupas - a.totalVirupas
  );
  results.forEach((r, idx) => {
    const rankNum = idx + 1;
    r.strengthRank = rankNum;
    r.rankLabelHindi =
      rankNum === 1
        ? '1 नंबर (सर्वाधिक बलवान)'
        : rankNum === 7
          ? '7 नंबर (न्यूनतम बलवान)'
          : `${rankNum} नंबर`;
  });

  return results;
}

/**
 * Bhava Dig Bala: BPHS 27.26–28 (not Ch. 28), angular distance from the
 * sign-class reference cusp / 3, 0–60 Virupas. The optional ordered D1
 * house cusps supply true 4th/7th/10th midpoints (unequal houses supported).
 * Without them, only an equal-90° reference approximation is available;
 * the full Bhava engine always passes observed cusps.
 */
export function calculateBhavaDigBala(
  cuspLongitude: number,
  ascendantLongitude: number,
  houses?: readonly HouseCusp[]
): number {
  if (!Number.isFinite(ascendantLongitude)) {
    throw new RangeError('Bhava Dig Bala needs a valid lagna longitude.');
  }
  const cusps = houses ? {
    lagna: houses[0]?.longitude,
    fourth: houses[3]?.longitude,
    seventh: houses[6]?.longitude,
    tenth: houses[9]?.longitude
  } : {
    lagna: ascendantLongitude,
    fourth: normalizeDeg(ascendantLongitude + 90),
    seventh: normalizeDeg(ascendantLongitude + 180),
    tenth: normalizeDeg(ascendantLongitude + 270)
  };
  return calculateClassicalBhavaDigBala(cuspLongitude, cusps).virupas;
}

/**
 * Calculates 12-House Bhava Bala (Bhava Adhipati Bala, Bhava Dig Bala, Bhava Drishti Bala)
 * in accordance with BPHS Ch. 28.
 */
export function calculateBhavaBala(
  houses: HouseCusp[],
  planets: PlanetPosition[],
  shadbalaResults: PlanetShadbala[]
): BhavaBalaAnalysis {
  if(!shadbalaResults||shadbalaResults.length!==7)
    throw new RangeError('Bhava Bala requires separately verified natal Shadbala for seven planets.');
  if (!houses || houses.length !== 12 || houses.some((h, i) =>
      h?.houseNumber !== i + 1 || !Number.isFinite(h.longitude))) {
    throw new RangeError('Bhava Bala requires twelve ordered, measured D1 house cusps.');
  }
  const shadbala=shadbalaResults;
  const grahas = planets.filter(p =>
    !p.isTransitOverlay &&
    ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'].includes(p.id.toLowerCase())
  );
  const bhavaNatureLedger = resolveShadbalaGrahaNaturePhase402(grahas) as {
    values: Record<string, { nature: string }>
  };
  const houseEvaluations: HouseBhavaBala[] = houses.slice(0, 12).map((h, idx) => {
    const houseNum = h.houseNumber || idx + 1;
    const rawSignIdx =
      typeof h.signIndex === 'number' && Number.isFinite(h.signIndex) && h.signIndex >= 0 && h.signIndex <= 11
        ? Math.floor(h.signIndex)
        : Math.floor(normalizeDeg(h.longitude) / 30) % 12;
    const sIdx = ((rawSignIdx % 12) + 12) % 12;
    const signInfo = ZODIAC_SIGNS[sIdx] || ZODIAC_SIGNS[0];
    const lordId = SIGN_LORD_ID[sIdx];
    const lordShadbala = shadbala.find(s => s.planetId.toLowerCase() === lordId);

    // 1. Bhava Adhipati Bala = Total Virupas of the house lord
    if(!lordShadbala)
      throw new RangeError(`Bhava Bala missing Shadbala for ${lordId}.`);
    const bhavaAdhipatiBala = lordShadbala.totalVirupas;

    // 2. BPHS 27.26–28: actual four cardinal house cusps and sign-group reference.
    const digEvidence = calculateClassicalBhavaDigBala(h.longitude, {
      lagna: houses[0].longitude,
      fourth: houses[3].longitude,
      seventh: houses[6].longitude,
      tenth: houses[9].longitude
    });
    const bhavaDigBala = digEvidence.virupas;

    // 3. Bhava Drishti Bala: Aspectual strength cast by planets onto the house cusp
    let drishtiSum = 0, drishtiMinimum = 0, drishtiMaximum = 0;
    const bhavaDrishtiUncertainIds: string[] = [];
    const bhavaDrishtiEditionBoundaryReview: string[] = [];
    for (const p of grahas) {
      const drishti = calculateParashariDrishti(p.id, p.longitude, h.longitude);
      const nature = bhavaNatureLedger.values[p.id.toLowerCase()]?.nature;
      if (!nature) throw new RangeError(`Missing verified graha nature for ${p.id}`);
      const signed = evaluateSignedAspectPhase402(nature,drishti);
      drishtiSum += signed.estimate;
      drishtiMinimum += signed.minimum;
      drishtiMaximum += signed.maximum;
      if (signed.uncertain) bhavaDrishtiUncertainIds.push(p.id.toLowerCase());
      if (inspectSphutaBoundaryPhase402(p.id,h.longitude-p.longitude).reviewRequired) {
        bhavaDrishtiEditionBoundaryReview.push(p.id.toLowerCase());
      }
    }
    const bhavaDrishtiBala = Number(drishtiSum.toFixed(2));

    const totalVirupas = Number((bhavaAdhipatiBala + bhavaDigBala + bhavaDrishtiBala).toFixed(2));
    const totalRupas = Number((totalVirupas / 60).toFixed(2));

    return {
      calculationStatus: 'REVIEW_REQUIRED' as const,
      pendingSourceChecks: [...(lordShadbala.pendingSourceChecks ?? []), 'BHAVA_DRISHTI_SOURCE_AUDIT',
        ...(bhavaDrishtiUncertainIds.length ? ['BHAVA_DRISHTI_NATURE_MIXED_OR_PHASE_BOUNDARY'] : []),
        ...(bhavaDrishtiEditionBoundaryReview.length ? ['SPHUTA_DRISHTI_EDITION_BOUNDARY_REVIEW'] : [])],
      bhavaAdhipatiPlanetId: lordId,
      houseNumber: houseNum,
      signIndex: sIdx,
      signName: signInfo.name,
      signHindiName: signInfo.hindiName,
      signLord: signInfo.lord,
      bhavaAdhipatiBala,
      bhavaDigBala,
      bhavaDigReference: digEvidence.reference,
      bhavaDigReferenceLongitude: digEvidence.referenceLongitude,
      bhavaDigMethod: BHAVA_DIG_METHOD,
      bhavaDrishtiBala,
      bhavaDrishtiUncertainIds,
      bhavaDrishtiMinVirupas:Number(drishtiMinimum.toFixed(2)),
      bhavaDrishtiMaxVirupas:Number(drishtiMaximum.toFixed(2)),
      bhavaDrishtiEditionBoundaryReview,
      totalVirupas,
      totalRupas,
      rank: 1
    };
  });

  const sortedByStrength = [...houseEvaluations].sort((a, b) => b.totalVirupas - a.totalVirupas);
  sortedByStrength.forEach((item, index) => {
    const target = houseEvaluations.find(h => h.houseNumber === item.houseNumber);
    if (target) target.rank = index + 1;
  });

  return {
    calculationStatus: 'REVIEW_REQUIRED',
    pendingSourceChecks: [...new Set(houseEvaluations.flatMap(h=>h.pendingSourceChecks ?? []))],
    houses: houseEvaluations,
    strongestHouses: sortedByStrength.slice(0, 3),
    weakestHouses: sortedByStrength.slice(-3).reverse()
  };
}
