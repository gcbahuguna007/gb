/**
 * KP (Krishnamurti Padhdhati) Astrology Calculation Engine
 *
 * Classical KP Principles & Documented Conventions (Prof. K.S. Krishnamurti, KP Readers I–VI):
 * 1. KP Ayanamsa:
 *    - Based on Prof. K.S. Krishnamurti's zero-precession epoch (~291 CE, Newcomb precession rate),
 *      sitting 0° 05' 52" (0.0978°) below Chitra Paksha (Lahiri) Ayanamsa (~23° 45' 33" at J2000.0).
 *    - Validated via `validateKPAyanamsha()` and `getKPAyanamshaValue()`.
 * 2. Stellar & Sub-Lord Hierarchy (Nakshatra -> Sub -> Sub-Sub):
 *    - Zodiac (360°) = 27 Nakshatras of 13° 20' (800' = 120 KP sub-years where 1 sub-year = 1/9° = 6' 40").
 *    - Each Nakshatra is subdivided into 9 Unequal Subs proportional to Vimshottari Dasha years
 *      (Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17; sum = 120),
 *      starting with the Nakshatra Lord itself.
 *    - Each Sub is further subdivided into 9 Sub-Subs in the same Vimshottari ratio, starting with the Sub Lord.
 * 3. Classical 1–249 Horary Table:
 *    - 27 Nakshatras × 9 Subs = 243 planetary subs.
 *    - 6 subs cross 30° sign boundaries (at 30° in Krittika, 90° in Punarvasu, 150° in Uttara Phalguni,
 *      210° in Vishakha, 270° in Uttara Ashadha, and 330° in Purva Bhadrapada; note that at 60° Mrigashira,
 *      180° Chitra, and 300° Dhanishta, 7+18+16+19 = 60 years = 6° 40' lands exactly on the sign boundary).
 *    - Total = 243 + 6 = 249 Horary Sub-Divisions.
 * 4. Placidus House Cusps & Cusp Sub-Lords:
 *    - KP exclusively uses the Placidus Semi-Arc House System.
 *    - A planet occupies the house whose cusp longitude precedes it (with 360° wrap-around).
 * 5. 4-Fold Significators Hierarchy (Levels I to IV) & Nodal Representation:
 *    - Level 1: Planet in the Nakshatra (Star) of an occupant of the house.
 *    - Level 2: Planet occupying the house itself.
 *    - Level 3: Planet in the Nakshatra (Star) of the Cusp Sign Lord of the house.
 *    - Level 4: Planet that is the Cusp Sign Lord (owner) of the house itself.
 *    - Rahu & Ketu (Nodes): Act as agents of planets conjoined with them and of the Lord of the Sign
 *      they occupy (`signLord`).
 * 6. Ruling Planets (RP) with Local Sunrise & Timezone:
 *    - Day Lord (Vara Lord) is determined strictly from **Local Astronomical Sunrise** (Suryodaya Vara)
 *      in the observer's timezone (a birth/query before local sunrise belongs to the previous Vedic weekday).
 *    - Includes Ascendant (Lagna) Sign Lord, Star Lord, Sub Lord, Moon Sign Lord, Star Lord, Sub Lord, and Day Lord.
 * 7. Event-Specific House Groups:
 *    - Classical KP house groups (Primary Cusp + Favorable Houses + Negating 12th-from-Favorable Houses)
 *      for Marriage (7: 2,7,11 vs 1,6,10), Childbirth (5: 2,5,11 vs 1,4,10), Career (10: 2,6,10,11 vs 1,5,9,12),
 *      Finance (2: 2,6,10,11 vs 5,8,12), Education (4: 4,9,11 vs 3,8,12), Property (4: 4,11,12 vs 3,6,10),
 *      Foreign Travel (12: 3,9,12 vs 2,4,8,11), Health Recovery (1: 1,5,11 vs 6,8,12), Litigation (6: 1,6,11 vs 5,7,12),
 *      and General Fulfillment (11: 1,2,3,6,10,11 vs 5,8,12).
 */

import { auditKP249Segments, findKP249Segment } from './kpBoundaryAudit.ts';
import * as Astronomy from 'astronomy-engine';
import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import {
  ZODIAC_SIGNS,
  NAKSHATRAS,
  formatDMS,
  getAyanamsha,
  getKPAyanamsha,
  getKPNewAyanamsha,
  getKPOldAyanamsha,
  getLahiriAyanamsha,
  calculateHouseCusps,
  calculateMidheaven,
  calculateVedicPlanets,
  toRad,
  toDeg,
  normalizeDeg,
  type AyanamshaSystemChoice
} from './astronomy.ts';
import {
  DASHA_LORDS,
  TOTAL_DASHA_YEARS,
  calculateVimshottariDasha,
  formatDate,
  type DashaPeriod
} from './dashaEngine.ts';
import { resolveSavanaAhoratra } from './shadbalaEngine.ts';
import { resolveTimezoneOffset } from './timezoneEngine.ts';

export interface KPSubEntry {
  number: number;
  signIndex: number;
  signName: string;
  signHindiName: string;
  signLord: string;
  starIndex: number;
  starName: string;
  starHindiName: string;
  starLord: string;
  subLord: string;
  subLordHindi: string;
  startDeg: number;
  endDeg: number;
  startDegInSign: number;
  endDegInSign: number;
  formattedRange: string;
}

export interface KPEntity {
  name: string;
  hindiName: string;
  longitude: number;
  signIndex: number;
  signName: string;
  signLord: string;
  starName: string;
  starHindiName?: string;
  starLord: string;
  subLord: string;
  subSubLord: string;
  subNumber?: number;
  degFormatted: string;
  degreeInSign: number;
  house?: number;
}

export interface KPSignificatorEntry {
  planetName: string;
  planetHindi: string;
  starLord: string;
  subLord: string;
  level1: number[]; // In star of occupant
  level2: number[]; // Occupant
  level3: number[]; // In star of house lord (or node agent)
  level4: number[]; // House lord (or node sign-lord agent)
  allHouses: number[];
  isUntenanted: boolean; // True if no planet is in this planet's stars
}

export interface KPHouseSignificator {
  houseNumber: number;
  cuspSignLord: string;
  cuspStarLord: string;
  cuspSubLord: string;
  level1Planets: string[];
  level2Planets: string[];
  level3Planets: string[];
  level4Planets: string[];
  allPlanets: string[];
  level1PlanetNames: string[];
  level2PlanetNames: string[];
  level3PlanetNames: string[];
  level4PlanetNames: string[];
  allPlanetNames: string[];
}

export interface KPRulingPlanets {
  lagnaStarLord: string;
  lagnaSignLord: string;
  lagnaSubLord: string;
  moonStarLord: string;
  moonSignLord: string;
  moonSubLord: string;
  dayLord: string;
  dayLordHindi: string;
  lagnaStarLordHindi: string;
  lagnaSignLordHindi: string;
  lagnaSubLordHindi: string;
  moonStarLordHindi: string;
  moonSignLordHindi: string;
  moonSubLordHindi: string;
  orderedRulingPlanets: string[];
  localSunriseUtc: string;
  isBeforeCivilSunrise: boolean;
  effectiveTimezoneOffsetHours: number;
}

export interface KPAyanamshaValidation {
  isValidKPAyanamsha: boolean;
  ayanamshaSystem: string;
  providedAyanamshaDeg: number;
  expectedKPAyanamshaDeg: number;
  lahiriAyanamshaDeg: number;
  kpMinusLahiriDiffDeg: number;
  deviationArcMinutes: number;
  formattedKPAyanamsha: string;
}

export interface KPAnalysis {
  planets: KPEntity[];
  cusps: KPEntity[];
  significators: KPSignificatorEntry[];
  houseSignificators: KPHouseSignificator[];
  rulingPlanets?: KPRulingPlanets;
  ayanamshaChoice: string;
  ayanamshaValue: number;
  ayanamshaValidation: KPAyanamshaValidation;
  rawPlanets?: PlanetPosition[];
  rawHouses?: HouseCusp[];
  rawAscendant?: HouseCusp;
  birthDate?: Date;
  latitude?: number;
  longitude?: number;
}

export interface KPHoraryResult {
  horaryNumber: number;
  subEntry: KPSubEntry;
  ascendant: HouseCusp;
  cusps: HouseCusp[];
  kpCusps: KPEntity[];
  kpPlanets: KPEntity[];
  chartPlanets: PlanetPosition[];
  significators: KPSignificatorEntry[];
  houseSignificators: KPHouseSignificator[];
  rulingPlanets: KPRulingPlanets;
  ayanamshaValidation: KPAyanamshaValidation;
}

// -------------------------------------------------------------
// 0. KP AYANAMSA VALIDATION ENGINE
// -------------------------------------------------------------

/**
 * Fixed Ayanamsha constant mandated for the entire KP Tab.
 * Never depends on user's general Kundli Ayanamsha setting.
 */
export const KP_TAB_FIXED_AYANAMSHA: 'KP_New' = 'KP_New';

/**
 * Returns authoritative KP (Krishnamurti) Ayanamsa in degrees for a Julian Day or Date.
 */
export function getKPAyanamshaValue(jdOrDate: number | Date): number {
  const jd =
    typeof jdOrDate === 'number'
      ? jdOrDate
      : new Astronomy.AstroTime(jdOrDate).ut + 2451545.0;
  return getKPAyanamsha(jd);
}

/**
 * Returns authoritative KP New Ayanamsa (VP291 / modern IAU polynomial) in degrees for a Julian Day or Date.
 * Distinct from KP Old (`getKPOldAyanamshaValue`).
 */
export function getKPNewAyanamshaValue(jdOrDate: number | Date): number {
  const jd =
    typeof jdOrDate === 'number'
      ? jdOrDate
      : new Astronomy.AstroTime(jdOrDate).ut + 2451545.0;
  return getKPNewAyanamsha(jd);
}

/**
 * Returns KP Old Ayanamsa (1900.0 table with linear Newcomb rate) in degrees for a Julian Day or Date.
 * Distinct from KP New (`getKPNewAyanamshaValue`).
 */
export function getKPOldAyanamshaValue(jdOrDate: number | Date): number {
  const jd =
    typeof jdOrDate === 'number'
      ? jdOrDate
      : new Astronomy.AstroTime(jdOrDate).ut + 2451545.0;
  return getKPOldAyanamsha(jd);
}

/**
 * Validates KP / KP New Ayanamsa against authoritative Krishnamurti ephemeris standard.
 */
export function validateKPAyanamsha(
  jdOrDate: number | Date = 2451545.0,
  providedAyanamshaDeg?: number,
  ayanamshaSystem: string = 'KP'
): KPAyanamshaValidation {
  const jd =
    typeof jdOrDate === 'number'
      ? jdOrDate
      : new Astronomy.AstroTime(jdOrDate).ut + 2451545.0;

  const expectedKP =
    ayanamshaSystem === 'KP_New'
      ? getKPNewAyanamsha(jd)
      : ayanamshaSystem === 'KP_Old'
        ? getKPOldAyanamsha(jd)
        : getKPAyanamsha(jd);
  const lahiri = getLahiriAyanamsha(jd);
  const actualProvided = providedAyanamshaDeg ?? expectedKP;
  const deviationArcMinutes = Math.abs(actualProvided - expectedKP) * 60;

  const isValidKPAyanamsha =
    expectedKP > 18 &&
    expectedKP < 28 &&
    (ayanamshaSystem === 'KP_New' ||
      ayanamshaSystem === 'KP_Old' ||
      Math.abs((lahiri - expectedKP) - 0.0978) < 1e-4) &&
    deviationArcMinutes <= 1.5;

  return {
    isValidKPAyanamsha,
    ayanamshaSystem,
    providedAyanamshaDeg: Number(actualProvided.toFixed(6)),
    expectedKPAyanamshaDeg: Number(expectedKP.toFixed(6)),
    lahiriAyanamshaDeg: Number(lahiri.toFixed(6)),
    kpMinusLahiriDiffDeg: Number((expectedKP - lahiri).toFixed(6)),
    deviationArcMinutes: Number(deviationArcMinutes.toFixed(3)),
    formattedKPAyanamsha: formatDMS(expectedKP)
  };
}

// -------------------------------------------------------------
// 1. GENERATE THE CLASSICAL 249 KP SUB TABLE
// -------------------------------------------------------------

/**
 * Generates the exact 249 KP Sub-Lord entries across 360° using exact rational
 * Vimshottari sub-year arithmetic (`1 KP sub-year = 1/9° = 6' 40"`), eliminating
 * cumulative floating-point drift at all 12 zodiac sign boundaries and 27 nakshatra boundaries.
 */
function generateKP249Table(): KPSubEntry[] {
  const table: KPSubEntry[] = [];

  for (let n = 0; n < 27; n++) {
    const nak = NAKSHATRAS[n];
    const starLordIdx = n % 9;
    let cumYearsInNak = 0;

    for (let s = 0; s < 9; s++) {
      const sIdx = (starLordIdx + s) % 9;
      const subLordMeta = DASHA_LORDS[sIdx];
      const nextCumYearsInNak = cumYearsInNak + subLordMeta.years;

      // Exact degree formula: (n * 120 + cumYears) / 9
      const subStart = (n * 120 + cumYearsInNak) / 9;
      const subEnd = (n * 120 + nextCumYearsInNak) / 9;

      const signOfStart = Math.min(11, Math.floor((subStart + 1e-9) / 30));
      const nextSignBoundary = (signOfStart + 1) * 30;

      // Check if sub strictly crosses a 30° zodiac sign boundary
      if (subEnd > nextSignBoundary + 1e-7 && subStart < nextSignBoundary - 1e-7) {
        // First part in starting sign
        const num1 = table.length + 1;
        const s1 = ZODIAC_SIGNS[signOfStart];
        const startInSign1 = subStart - signOfStart * 30;
        table.push({
          number: num1,
          signIndex: signOfStart,
          signName: s1.name,
          signHindiName: s1.hindiName,
          signLord: s1.lord,
          starIndex: n,
          starName: nak.name,
          starHindiName: nak.hindiName,
          starLord: nak.lord,
          subLord: subLordMeta.lord,
          subLordHindi: subLordMeta.hindi,
          startDeg: subStart,
          endDeg: nextSignBoundary,
          startDegInSign: startInSign1,
          endDegInSign: 30,
          formattedRange: `${formatDMS(startInSign1)} - 30° 00' 00"`
        });

        // Second part in next sign
        const num2 = table.length + 1;
        const nextSignIdx = (signOfStart + 1) % 12;
        const s2 = ZODIAC_SIGNS[nextSignIdx];
        const endInSign2 = subEnd - nextSignBoundary;
        table.push({
          number: num2,
          signIndex: nextSignIdx,
          signName: s2.name,
          signHindiName: s2.hindiName,
          signLord: s2.lord,
          starIndex: n,
          starName: nak.name,
          starHindiName: nak.hindiName,
          starLord: nak.lord,
          subLord: subLordMeta.lord,
          subLordHindi: subLordMeta.hindi,
          startDeg: nextSignBoundary,
          endDeg: subEnd,
          startDegInSign: 0,
          endDegInSign: endInSign2,
          formattedRange: `00° 00' 00" - ${formatDMS(endInSign2)}`
        });
      } else {
        const num = table.length + 1;
        const sSign = ZODIAC_SIGNS[signOfStart];
        const startInSign = subStart - signOfStart * 30;
        const endInSign = subEnd - signOfStart * 30;
        table.push({
          number: num,
          signIndex: signOfStart,
          signName: sSign.name,
          signHindiName: sSign.hindiName,
          signLord: sSign.lord,
          starIndex: n,
          starName: nak.name,
          starHindiName: nak.hindiName,
          starLord: nak.lord,
          subLord: subLordMeta.lord,
          subLordHindi: subLordMeta.hindi,
          startDeg: subStart,
          endDeg: subEnd,
          startDegInSign: startInSign,
          endDegInSign: endInSign,
          formattedRange: `${formatDMS(startInSign)} - ${formatDMS(endInSign)}`
        });
      }

      cumYearsInNak = nextCumYearsInNak;
    }
  }

  return table;
}

export const KP_249_SUBS: KPSubEntry[] = generateKP249Table();
// Fail closed when generated horary boundaries are malformed.
const KP_TABLE_ISSUES = auditKP249Segments(KP_249_SUBS);
if (KP_TABLE_ISSUES.length) {
  throw new Error(`Invalid KP 249 table: ${KP_TABLE_ISSUES.map(issue => issue.code + '@' + issue.index).join(', ')}`);
}


// -------------------------------------------------------------
// 2. NAKSHATRA LORD, SUB LORD & SUB-SUB LORD CALCULATION
// -------------------------------------------------------------

/**
 * Computes Nakshatra (Star) Lord, Sub Lord, Sub-Sub Lord, and 1–249 Sub Number
 * for any sidereal longitude in [0°, 360°).
 * Uses half-open `[start, end)` intervals in exact KP sub-year units (`longitude * 9`)
 * so that `getKPSubLord(sub.startDeg)` matches `sub` for all 249 horary boundaries.
 */
export function getKPSubLord(longitude: number): {
  starLord: string;
  subLord: string;
  subSubLord: string;
  subNumber: number;
  starName: string;
  starHindiName: string;
  signLord: string;
} {
  const normLong = normalizeDeg(longitude);
  // 1 degree = 9 KP sub-years; 360 degrees = 3240 KP sub-years; 1 Nakshatra = 120 KP sub-years
  const totalSubYears = normLong * 9;
  const nakIdx = Math.min(26, Math.max(0, Math.floor((totalSubYears + 1e-9) / 120)));
  const yearsInNak = Math.max(0, totalSubYears - nakIdx * 120);

  const lordIdx = nakIdx % 9;
  const starLord = DASHA_LORDS[lordIdx].lord;
  const starName = NAKSHATRAS[nakIdx].name;
  const starHindiName = NAKSHATRAS[nakIdx].hindiName;
  const signIdx = Math.min(11, Math.floor((normLong + 1e-9) / 30));
  const signLord = ZODIAC_SIGNS[signIdx].lord;

  let cumYears = 0;
  let subLord = starLord;
  let subStartYears = 0;
  let subSpanYears = DASHA_LORDS[lordIdx].years;

  for (let i = 0; i < 9; i++) {
    const sIdx = (lordIdx + i) % 9;
    const sLord = DASHA_LORDS[sIdx];
    const nextCumYears = cumYears + sLord.years;
    // Half-open [cumYears, nextCumYears) so exact boundary belongs to the new sub
    if (i === 8 || (yearsInNak >= cumYears - 1e-9 && yearsInNak < nextCumYears - 1e-9)) {
      subLord = sLord.lord;
      subStartYears = cumYears;
      subSpanYears = sLord.years;
      break;
    }
    cumYears = nextCumYears;
  }

  // Sub-Sub Lord (Pratyantar subdivision within the Sub)
  const yearsIntoSub = Math.max(0, yearsInNak - subStartYears);
  const subSubYearsScaled = (yearsIntoSub / subSpanYears) * 120;
  const subLordIdx = DASHA_LORDS.findIndex(d => d.lord === subLord);
  let ssCumYears = 0;
  let subSubLord = subLord;

  for (let j = 0; j < 9; j++) {
    const ssIdx = (subLordIdx + j) % 9;
    const ssLord = DASHA_LORDS[ssIdx];
    const nextSsCum = ssCumYears + ssLord.years;
    if (j === 8 || (subSubYearsScaled >= ssCumYears - 1e-9 && subSubYearsScaled < nextSsCum - 1e-9)) {
      subSubLord = ssLord.lord;
      break;
    }
    ssCumYears = nextSsCum;
  }

  // Resolve exact half-open segment boundaries with one audited binary search.
  // Never silently fall back to the first segment for a lookup failure.
  const matched = findKP249Segment(KP_249_SUBS, normLong);
  if (!matched) throw new RangeError(`No KP segment for sidereal longitude ${normLong}`);

  return {
    starLord,
    subLord,
    subSubLord,
    subNumber: matched.number,
    starName,
    starHindiName,
    signLord
  };
}

// -------------------------------------------------------------
// 3. INVERSE RAMC FROM ASCENDANT (FOR HORARY CHART CUSPS)
// -------------------------------------------------------------

export function findRamcForAscendant(targetTropAsc: number, lat: number, eps: number): number {
  const lamRad = toRad(targetTropAsc);
  const epsRad = toRad(eps);
  const sinDelta = Math.sin(epsRad) * Math.sin(lamRad);
  const delta = Math.asin(sinDelta);
  const alpha = normalizeDeg(toDeg(Math.atan2(Math.sin(lamRad) * Math.cos(epsRad), Math.cos(lamRad))));

  const tanPhi = Math.tan(toRad(lat));
  const tanDelta = Math.tan(delta);
  const cosH = -tanPhi * tanDelta;

  if (Math.abs(cosH) > 1) {
    // Circumpolar fallback
    return alpha;
  }
  const H = toDeg(Math.acos(cosH));
  // Eastern rising horizon: RAMC = alpha - H
  return normalizeDeg(alpha - H);
}

// -------------------------------------------------------------
// 4. KP 4-FOLD SIGNIFICATORS HIERARCHY (WITH NODAL REPRESENTATION)
// -------------------------------------------------------------

export function calculateKPSignificators(
  kpPlanets: KPEntity[],
  kpCusps: KPEntity[]
): {
  significators: KPSignificatorEntry[];
  houseSignificators: KPHouseSignificator[];
} {
  // 1. Determine which Placidus house (1..12) each planet occupies
  const houseOccupants: Record<number, string[]> = {};
  for (let h = 1; h <= 12; h++) {
    houseOccupants[h] = [];
  }

  kpPlanets.forEach(p => {
    let assignedHouse = 1;
    for (let h = 1; h <= 12; h++) {
      const currentCusp = kpCusps[h - 1];
      const nextH = h === 12 ? 1 : h + 1;
      const nextCusp = kpCusps[nextH - 1];

      const start = currentCusp.longitude;
      const end = nextCusp.longitude;

      let isInside = false;
      if (end >= start) {
        isInside = p.longitude >= start - 1e-9 && p.longitude < end - 1e-9;
      } else {
        // Wrap around 360°
        isInside = p.longitude >= start - 1e-9 || p.longitude < end - 1e-9;
      }

      if (isInside) {
        assignedHouse = h;
        break;
      }
    }
    p.house = assignedHouse;
    houseOccupants[assignedHouse].push(p.name);
  });

  // 2. House Lords (from Sign Lord of each Placidus Cusp)
  const houseLords: Record<number, string> = {};
  for (let h = 1; h <= 12; h++) {
    houseLords[h] = kpCusps[h - 1].signLord;
  }

  // Helper: Houses owned by a planet (for Rahu/Ketu, they act as agents of their Sign Lord and conjoined planets)
  const getOwnedOrAgentHouses = (planet: KPEntity): number[] => {
    const owned: Set<number> = new Set();
    if (planet.name === 'Rahu' || planet.name === 'Ketu') {
      // Classical KP rule: Nodes represent the Lord of the Sign they occupy + planets conjoined in same sign
      const agentLordName = planet.signLord;
      for (let h = 1; h <= 12; h++) {
        if (houseLords[h] === agentLordName) {
          owned.add(h);
        }
      }
      // Conjoined planets in the same sign
      kpPlanets.forEach(other => {
        if (other.name !== planet.name && other.signIndex === planet.signIndex) {
          if (other.house) owned.add(other.house);
          for (let h = 1; h <= 12; h++) {
            if (houseLords[h] === other.name) owned.add(h);
          }
        }
      });
    } else {
      for (let h = 1; h <= 12; h++) {
        if (houseLords[h] === planet.name) {
          owned.add(h);
        }
      }
    }
    return Array.from(owned).sort((a, b) => a - b);
  };

  // 3. 4-Fold Significators for each planet:
  // Level 1: Houses occupied by this planet's Star Lord (Planet in the star of occupant)
  // Level 2: House occupied by this planet itself (Occupant of house)
  // Level 3: Houses owned by this planet's Star Lord (Planet in the star of owner)
  // Level 4: Houses owned by this planet itself (Owner of house; for Rahu/Ketu, agent of Sign Lord & conjunction)
  const significators: KPSignificatorEntry[] = kpPlanets.map(p => {
    const level1: Set<number> = new Set();
    const level2: Set<number> = new Set();
    const level3: Set<number> = new Set();
    const level4: Set<number> = new Set();

    // Level 2: Occupant
    if (p.house) {
      level2.add(p.house);
    }

    // Level 4: Owner (or Node Agent)
    getOwnedOrAgentHouses(p).forEach(h => level4.add(h));

    // Level 1 & Level 3: Through Star Lord (`p.starLord`)
    const starLordPlanet = kpPlanets.find(pl => pl.name === p.starLord);
    if (starLordPlanet) {
      if (starLordPlanet.house) {
        level1.add(starLordPlanet.house);
      }
      getOwnedOrAgentHouses(starLordPlanet).forEach(h => level3.add(h));
    }

    const isUntenanted = !kpPlanets.some(other => other.name !== p.name && other.starLord === p.name);
    const all = Array.from(new Set([...level1, ...level2, ...level3, ...level4])).sort((a, b) => a - b);

    return {
      planetName: p.name,
      planetHindi: p.hindiName,
      starLord: p.starLord,
      subLord: p.subLord,
      level1: Array.from(level1).sort((a, b) => a - b),
      level2: Array.from(level2).sort((a, b) => a - b),
      level3: Array.from(level3).sort((a, b) => a - b),
      level4: Array.from(level4).sort((a, b) => a - b),
      allHouses: all,
      isUntenanted
    };
  });

  // 4. House-centric significators (Levels 1 to 4 for each house 1..12)
  const houseSignificators: KPHouseSignificator[] = [];
  for (let h = 1; h <= 12; h++) {
    const cusp = kpCusps[h - 1];
    const l1Hindi: string[] = [];
    const l2Hindi: string[] = [];
    const l3Hindi: string[] = [];
    const l4Hindi: string[] = [];
    const l1Names: string[] = [];
    const l2Names: string[] = [];
    const l3Names: string[] = [];
    const l4Names: string[] = [];

    significators.forEach(s => {
      if (s.level1.includes(h)) {
        l1Hindi.push(s.planetHindi);
        l1Names.push(s.planetName);
      }
      if (s.level2.includes(h)) {
        l2Hindi.push(s.planetHindi);
        l2Names.push(s.planetName);
      }
      if (s.level3.includes(h)) {
        l3Hindi.push(s.planetHindi);
        l3Names.push(s.planetName);
      }
      if (s.level4.includes(h)) {
        l4Hindi.push(s.planetHindi);
        l4Names.push(s.planetName);
      }
    });

    const allHindi = Array.from(new Set([...l1Hindi, ...l2Hindi, ...l3Hindi, ...l4Hindi]));
    const allNames = Array.from(new Set([...l1Names, ...l2Names, ...l3Names, ...l4Names]));

    houseSignificators.push({
      houseNumber: h,
      cuspSignLord: cusp.signLord,
      cuspStarLord: cusp.starLord,
      cuspSubLord: cusp.subLord,
      level1Planets: l1Hindi,
      level2Planets: l2Hindi,
      level3Planets: l3Hindi,
      level4Planets: l4Hindi,
      allPlanets: allHindi,
      level1PlanetNames: l1Names,
      level2PlanetNames: l2Names,
      level3PlanetNames: l3Names,
      level4PlanetNames: l4Names,
      allPlanetNames: allNames
    });
  }

  return { significators, houseSignificators };
}

// -------------------------------------------------------------
// 5. RULING PLANETS (RP) WITH LOCAL SUNRISE & TIMEZONE
// -------------------------------------------------------------

/**
 * Calculates KP Ruling Planets at a given moment and geographic location.
 * Uses true Local Astronomical Sunrise (Suryodaya Vara) and IANA/UTC timezone offset
 * so that pre-sunrise moments are assigned to the preceding Vedic day lord.
 */
export function calculateKPRulingPlanets(
  date: Date,
  lat: number,
  lon: number,
  ayanamshaChoice: AyanamshaSystemChoice = 'KP',
  options?: {
    timezoneOffsetHours?: number;
    timezoneId?: string;
    sunriseDate?: Date;
    sunsetDate?: Date;
  }
): KPRulingPlanets {
  const astroTime = new Astronomy.AstroTime(date);
  const jd = astroTime.ut + 2451545.0;
  const tilt = Astronomy.e_tilt(astroTime);
  const ayan = getAyanamsha(jd, ayanamshaChoice) + tilt.dpsi / 3600.0;

  // Tropical Ascendant & Moon
  const gast = Astronomy.SiderealTime(astroTime);
  const ramc = normalizeDeg(gast * 15 + lon);
  const eps = tilt.tobl;

  const y = Math.cos(toRad(ramc));
  const x = -(Math.sin(toRad(ramc)) * Math.cos(toRad(eps)) + Math.tan(toRad(lat)) * Math.sin(toRad(eps)));
  const tropAsc = normalizeDeg(toDeg(Math.atan2(y, x)));
  const siderealAsc = normalizeDeg(tropAsc - ayan);

  const moonVec = Astronomy.GeoVector(Astronomy.Body.Moon, astroTime, true);
  const moonEcl = Astronomy.Ecliptic(moonVec);
  const siderealMoon = normalizeDeg(moonEcl.elon - ayan);

  // Ascendant lords (Sign, Star, Sub)
  const ascSignIdx = Math.floor(siderealAsc / 30);
  const ascSign = ZODIAC_SIGNS[ascSignIdx];
  const ascSub = getKPSubLord(siderealAsc);

  // Moon lords (Sign, Star, Sub)
  const moonSignIdx = Math.floor(siderealMoon / 30);
  const moonSign = ZODIAC_SIGNS[moonSignIdx];
  const moonSub = getKPSubLord(siderealMoon);

  // Resolve effective timezone offset in hours
  const fallbackOffset = options?.timezoneOffsetHours ?? Math.round((lon / 15) * 2) / 2;
  const effectiveTzOffset = resolveTimezoneOffset(date, options?.timezoneId, fallbackOffset);

  // Resolve local astronomical sunrise (Suryodaya) for the Vedic Savana day containing `date`
  const ahoratra = resolveSavanaAhoratra(
    date,
    options?.sunriseDate,
    options?.sunsetDate,
    lat,
    lon
  );

  // Determine the Vedic weekday (Vara) at local sunrise in the observer's timezone
  const localSunriseShifted = new Date(ahoratra.sunriseUtc.getTime() + effectiveTzOffset * 3600000);
  const localMomentShifted = new Date(date.getTime() + effectiveTzOffset * 3600000);
  const sunriseDayIdx = localSunriseShifted.getUTCDay();
  const civilDayIdx = localMomentShifted.getUTCDay();
  const isBeforeCivilSunrise = sunriseDayIdx !== civilDayIdx;

  const VARA_LORDS = [
    { lord: 'Sun', hindi: 'सूर्य' },       // Sunday = 0
    { lord: 'Moon', hindi: 'चन्द्र' },      // Monday = 1
    { lord: 'Mars', hindi: 'मंगल' },       // Tuesday = 2
    { lord: 'Mercury', hindi: 'बुध' },     // Wednesday = 3
    { lord: 'Jupiter', hindi: 'बृहस्पति' }, // Thursday = 4
    { lord: 'Venus', hindi: 'शुक्र' },      // Friday = 5
    { lord: 'Saturn', hindi: 'शनि' }       // Saturday = 6
  ];
  const dayLordMeta = VARA_LORDS[sunriseDayIdx] || VARA_LORDS[0];

  const getHindiLord = (lordName: string) => {
    const found = DASHA_LORDS.find(d => d.lord === lordName);
    return found ? found.hindi : lordName;
  };

  // Ordered Ruling Planets from strongest to weakest in KP:
  // 1. Lagna Sub Lord, 2. Lagna Star Lord, 3. Lagna Sign Lord,
  // 4. Moon Sub Lord, 5. Moon Star Lord, 6. Moon Sign Lord, 7. Day Lord
  const orderedRulingPlanets = Array.from(
    new Set([
      ascSub.subLord,
      ascSub.starLord,
      ascSign.lord,
      moonSub.subLord,
      moonSub.starLord,
      moonSign.lord,
      dayLordMeta.lord
    ])
  );

  return {
    lagnaStarLord: ascSub.starLord,
    lagnaSignLord: ascSign.lord,
    lagnaSubLord: ascSub.subLord,
    moonStarLord: moonSub.starLord,
    moonSignLord: moonSign.lord,
    moonSubLord: moonSub.subLord,
    dayLord: dayLordMeta.lord,
    dayLordHindi: dayLordMeta.hindi,
    lagnaStarLordHindi: getHindiLord(ascSub.starLord),
    lagnaSignLordHindi: getHindiLord(ascSign.lord),
    lagnaSubLordHindi: getHindiLord(ascSub.subLord),
    moonStarLordHindi: getHindiLord(moonSub.starLord),
    moonSignLordHindi: getHindiLord(moonSign.lord),
    moonSubLordHindi: getHindiLord(moonSub.subLord),
    orderedRulingPlanets,
    localSunriseUtc: ahoratra.sunriseUtc.toISOString(),
    isBeforeCivilSunrise,
    effectiveTimezoneOffsetHours: effectiveTzOffset
  };
}

// -------------------------------------------------------------
// 7. MASTER KP ANALYSIS
// -------------------------------------------------------------

export function calculateKPSystem(
  planets: PlanetPosition[],
  houses: HouseCusp[],
  ayanamshaChoice: string = 'KP',
  ayanamshaValue: number = 23.85,
  options?: {
    date?: Date;
    latitude?: number;
    longitude?: number;
    timezoneOffsetHours?: number;
    timezoneId?: string;
    sunriseDate?: Date;
    sunsetDate?: Date;
  }
): KPAnalysis {
  const kpPlanets: KPEntity[] = planets.map(p => {
    const lords = getKPSubLord(p.longitude);
    const sign = ZODIAC_SIGNS[p.signIndex];
    return {
      name: p.name,
      hindiName: p.hindiName,
      longitude: p.longitude,
      signIndex: p.signIndex,
      signName: sign.hindiName,
      signLord: sign.lord,
      starName: lords.starName,
      starHindiName: lords.starHindiName,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
      subNumber: lords.subNumber,
      degFormatted: formatDMS(p.degreeInSign),
      degreeInSign: p.degreeInSign
    };
  });

  const kpCusps: KPEntity[] = houses.map(h => {
    const lords = getKPSubLord(h.longitude);
    const sign = ZODIAC_SIGNS[h.signIndex];
    return {
      name: `Cusp ${h.houseNumber}`,
      hindiName: `भाव ${h.houseNumber}`,
      longitude: h.longitude,
      signIndex: h.signIndex,
      signName: sign.hindiName,
      signLord: sign.lord,
      starName: lords.starName,
      starHindiName: lords.starHindiName,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
      subNumber: lords.subNumber,
      degFormatted: formatDMS(h.degreeInSign),
      degreeInSign: h.degreeInSign
    };
  });

  const { significators, houseSignificators } = calculateKPSignificators(kpPlanets, kpCusps);

  const ayanamshaValidation = validateKPAyanamsha(
    options?.date || 2451545.0,
    ayanamshaValue,
    ayanamshaChoice
  );

  let rulingPlanets: KPRulingPlanets | undefined;
  if (options?.date && options.latitude !== undefined && options.longitude !== undefined) {
    const rpAyanamsha: AyanamshaSystemChoice =
      ayanamshaChoice === 'KP_New'
        ? 'KP_New'
        : ayanamshaChoice === 'KP_Old'
          ? 'KP_Old'
          : ayanamshaChoice === 'Lahiri'
            ? 'Lahiri'
            : 'KP';
    rulingPlanets = calculateKPRulingPlanets(
      options.date,
      options.latitude,
      options.longitude,
      rpAyanamsha,
      {
        timezoneOffsetHours: options.timezoneOffsetHours,
        timezoneId: options.timezoneId,
        sunriseDate: options.sunriseDate,
        sunsetDate: options.sunsetDate
      }
    );
  }

  return {
    planets: kpPlanets,
    cusps: kpCusps,
    significators,
    houseSignificators,
    rulingPlanets,
    ayanamshaChoice,
    ayanamshaValue,
    ayanamshaValidation,
    rawPlanets: planets,
    rawHouses: houses,
    rawAscendant: houses[0],
    birthDate: options?.date,
    latitude: options?.latitude,
    longitude: options?.longitude
  };
}

// -------------------------------------------------------------
// 8. KP HORARY 1-249 CALCULATION ENGINE
// -------------------------------------------------------------

export function calculateKPHorary(
  horaryNumber: number,
  date: Date,
  lat: number,
  lon: number,
  ayanamshaChoice: 'KP' | 'Lahiri' = 'KP',
  options?: {
    timezoneOffsetHours?: number;
    timezoneId?: string;
  }
): KPHoraryResult {
  // Validate boundaries: strictly 1 to 249
  const validNum = Math.min(249, Math.max(1, Math.round(horaryNumber) || 1));
  const sub = KP_249_SUBS[validNum - 1];

  const astroTime = new Astronomy.AstroTime(date);
  const jd = astroTime.ut + 2451545.0;
  const ayanamsha = getAyanamsha(jd, ayanamshaChoice);
  // Houses/MC must use true obliquity of the actual question date.
  const eps = Astronomy.e_tilt(astroTime).tobl;

  // Sidereal Horary Ascendant is the exact starting longitude of this 1-249 sub
  const siderealAsc = sub.startDeg;
  const tropAsc = normalizeDeg(siderealAsc + ayanamsha);

  // Invert RAMC to match this exact Horary Ascendant at this latitude
  const ramc = findRamcForAscendant(tropAsc, lat, eps);
  const tropMC = calculateMidheaven(ramc, eps);
  const siderealMC = normalizeDeg(tropMC - ayanamsha);

  // Calculate all 12 Placidus cusps from this exact Horary Ascendant
  const cusps = calculateHouseCusps(
    siderealAsc,
    siderealMC,
    ramc,
    lat,
    eps,
    ayanamsha,
    'Placidus'
  );

  // Use authoritative planetary engine (`calculateVedicPlanets`) at the question moment
  const baseChart = calculateVedicPlanets(date, lat, lon, ayanamshaChoice, {
    houseSystem: 'Placidus',
    nodeMode: 'Mean'
  });

  const kpPlanets: KPEntity[] = baseChart.planets.map(p => {
    const lords = getKPSubLord(p.longitude);
    return {
      name: p.name,
      hindiName: p.hindiName,
      longitude: p.longitude,
      signIndex: p.signIndex,
      signName: p.signHindiName,
      signLord: ZODIAC_SIGNS[p.signIndex].lord,
      starName: lords.starName,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
      subNumber: lords.subNumber,
      degFormatted: p.degFormatted,
      degreeInSign: p.degreeInSign
    };
  });

  const kpCusps: KPEntity[] = cusps.map(h => {
    const lords = getKPSubLord(h.longitude);
    const sign = ZODIAC_SIGNS[h.signIndex];
    return {
      name: `Cusp ${h.houseNumber}`,
      hindiName: `भाव ${h.houseNumber}`,
      longitude: h.longitude,
      signIndex: h.signIndex,
      signName: sign.hindiName,
      signLord: sign.lord,
      starName: lords.starName,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
      subNumber: lords.subNumber,
      degFormatted: formatDMS(h.degreeInSign),
      degreeInSign: h.degreeInSign
    };
  });

  const { significators, houseSignificators } = calculateKPSignificators(kpPlanets, kpCusps);
  const rulingPlanets = calculateKPRulingPlanets(date, lat, lon, ayanamshaChoice, {
    timezoneOffsetHours: options?.timezoneOffsetHours,
    timezoneId: options?.timezoneId
  });
  const ayanamshaValidation = validateKPAyanamsha(date, ayanamsha, ayanamshaChoice);

  const ascCusp = cusps[0];
  const chartPlanets: PlanetPosition[] = baseChart.planets.map((p, idx) => {
    const kpP = kpPlanets[idx];
    const houseNum = kpP.house || (((p.signIndex - ascCusp.signIndex + 12) % 12) + 1);
    return {
      ...p,
      house: houseNum
    };
  });

  return {
    horaryNumber: validNum,
    subEntry: sub,
    ascendant: ascCusp,
    cusps,
    kpCusps,
    kpPlanets,
    chartPlanets,
    significators,
    houseSignificators,
    rulingPlanets,
    ayanamshaValidation,
  };
}

// -------------------------------------------------------------
// 9. KP ACTIVE HOUSE ENGINE (0-100% INDEPENDENT HOUSE ACTIVATION)
// -------------------------------------------------------------

export type KPHouseActivationLevel = 'high' | 'medium' | 'low';

export interface KPActiveDashaNode {
  role: 'mahadasha' | 'antardasha' | 'pratyantardasha' | 'sookshma';
  roleHindi: 'महादशा' | 'अन्तर्दशा' | 'प्रत्यन्तर दशा' | 'सूक्ष्म दशा';
  weight: number; // 0.40, 0.30, 0.20, 0.10
  weightPercent: number; // 40, 30, 20, 10
  lord: string;
  hindiLord: string;
  startDate?: Date;
  endDate?: Date;
  startFormatted?: string;
  endFormatted?: string;
}

export interface KPActiveDashaChain {
  mahadasha: KPActiveDashaNode;
  antardasha: KPActiveDashaNode;
  pratyantardasha: KPActiveDashaNode;
  sookshma: KPActiveDashaNode;
  targetDate: Date;
  summaryHindi: string;
}

export interface KPDashaHouseContribution {
  role: 'mahadasha' | 'antardasha' | 'pratyantardasha' | 'sookshma';
  roleHindi: 'महादशा' | 'अन्तर्दशा' | 'प्रत्यन्तर दशा' | 'सूक्ष्म दशा';
  weightPercent: number;
  planetName: string;
  planetHindi: string;
  starLord: string;
  starLordHindi: string;
  subLord: string;
  subLordHindi: string;
  matchedGrades: ('A' | 'B' | 'C' | 'D')[];
  starLordMatchedGrades: ('A' | 'B' | 'C' | 'D')[];
  subLordMatchedGrades: ('A' | 'B' | 'C' | 'D')[];
  isUntenanted: boolean;
  isCuspSubLord: boolean;
  isCuspStarLord: boolean;
  isCuspSignLord: boolean;
  contributionPoints: number;
  isActivating: boolean;
  reasonHindi: string;
}

export interface KPGocharPlanetItem {
  name: string;
  hindiName: string;
  longitude: number;
  signIndex: number;
  signHindi: string;
  degFormatted: string;
  isRetrograde: boolean;
  starName: string;
  starHindi: string;
  starLord: string;
  starLordHindi: string;
  subLord: string;
  subLordHindi: string;
  subSubLord: string;
  subSubLordHindi: string;
  natalPlacidusHouse: number;
  activatedNatalHouses: number[];
  summaryHindi: string;
}

export interface KPGocharAnalysis {
  transitDate: Date;
  ayanamshaValue: number;
  planets: KPGocharPlanetItem[];
  rulingPlanets: KPRulingPlanets;
  mostActivatedTransitHouses: number[];
}

export interface KPActiveHouseItem {
  houseNumber: number; // 1..12 Placidus House number (displayed in exact House 1..12 of North Indian Lagna chart)
  houseOrdinalHindi: string; // e.g., '10वाँ भाव'
  houseNameHindi: string; // e.g., 'कर्म एवं राज्य भाव'
  badgeLabelHindi: string; // e.g., '10वाँ भाव — 85%'
  shortBadgeText: string; // e.g., '85%'
  karakaHindi: string;
  activationPercent: number; // 0..100 Current KP Activation %
  level: KPHouseActivationLevel; // 'high' (>50% Green), 'medium' (30-50% Yellow), 'low' (<30% Light Gray)
  levelLabelHindi: 'अधिक सक्रिय' | 'मध्यम सक्रिय' | 'कम सक्रिय';
  colorHex: {
    bg: string;
    border: string;
    text: string;
    dot: string;
  };
  cuspSignName: string;
  cuspSignHindi: string;
  cuspDegFormatted: string;
  cuspSignLord: string;
  cuspSignLordHindi: string;
  cuspStarLord: string;
  cuspStarLordHindi: string;
  cuspSubLord: string;
  cuspSubLordHindi: string;
  cuspSubSubLord: string;
  cuspSubSubLordHindi: string;
  abcdSignificators: {
    A: string[];
    B: string[];
    C: string[];
    D: string[];
    A_Hindi: string[];
    B_Hindi: string[];
    C_Hindi: string[];
    D_Hindi: string[];
  };
  dashaContributions: KPDashaHouseContribution[];
  activeDashaPlanetsHindi: string[];
  fullReasonHindi: string;
  analyticalNoteHindi: string;
}

export interface KPActiveHousesAnalysis {
  houses: KPActiveHouseItem[];
  byHouseNumber: Record<number, KPActiveHouseItem>;
  dashaChain: KPActiveDashaChain;
  highActiveHouses: number[];
  mediumActiveHouses: number[];
  lowActiveHouses: number[];
  topActiveHouse: KPActiveHouseItem;
  analyticalDisclaimerHindi: string;
  gochar?: KPGocharAnalysis;
}

export const KP_HOUSE_METADATA_HINDI: Record<number, { ordinal: string; karaka: string }> = {
  1: { ordinal: '1ला भाव', karaka: 'लग्न, देह, स्वास्थ्य, व्यक्तित्व एवं आत्मबल' },
  2: { ordinal: '2रा भाव', karaka: 'धन, कोष, कुटुम्ब, वाणी एवं संचित संपत्ति' },
  3: { ordinal: '3रा भाव', karaka: 'पराक्रम, छोटे भाई-बहन, संवाद, अनुबंध एवं छोटी यात्रा' },
  4: { ordinal: '4था भाव', karaka: 'सुख, माता, भूमि-भवन, वाहन एवं प्रारम्भिक शिक्षा' },
  5: { ordinal: '5वाँ भाव', karaka: 'संतान, बुद्धि, प्रेम, रचनात्मकता एवं पूर्वपुण्य' },
  6: { ordinal: '6वाँ भाव', karaka: 'रोग, ऋण, प्रतिस्पर्धा, दैनिक नौकरी एवं सेवा' },
  7: { ordinal: '7वाँ भाव', karaka: 'विवाह, जीवनसाथी, साझेदारी, व्यापार एवं सामाजिक सम्बन्ध' },
  8: { ordinal: '8वाँ भाव', karaka: 'आयु, आकस्मिक घटनाएं, गुप्त विद्या, शोध एवं पैतृक धन' },
  9: { ordinal: '9वाँ भाव', karaka: 'भाग्य, धर्म, पिता, गुरु, उच्च शिक्षा एवं लंबी यात्रा' },
  10: { ordinal: '10वाँ भाव', karaka: 'कर्म, आजीविका, करियर, पद-प्रतिष्ठा एवं अधिकार' },
  11: { ordinal: '11वाँ भाव', karaka: 'लाभ, आय, इच्छापूर्ति, मित्र एवं बड़े भाई-बहन' },
  12: { ordinal: '12वाँ भाव', karaka: 'व्यय, विदेश यात्रा, निवेश, एकान्त एवं मोक्ष' }
};

export const KP_HOUSE_FAVORABLE_TRIAD: Record<
  number,
  { favorable: number[]; negating: number[]; naisargikaKaraka: string; eventNameHindi: string }
> = {
  1: { favorable: [1, 5, 9, 11], negating: [6, 8, 12], naisargikaKaraka: 'Sun', eventNameHindi: 'देह बल, आरोग्य एवं आत्मोन्नति' },
  2: { favorable: [2, 6, 10, 11], negating: [5, 8, 12], naisargikaKaraka: 'Jupiter', eventNameHindi: 'धन संचय, कोष वृद्धि एवं कुटुम्ब सुख' },
  3: { favorable: [3, 9, 11], negating: [2, 8, 12], naisargikaKaraka: 'Mars', eventNameHindi: 'पराक्रम, संवाद, समझौता एवं लघु यात्रा' },
  4: { favorable: [4, 9, 11, 12], negating: [3, 6, 8, 10], naisargikaKaraka: 'Moon', eventNameHindi: 'भूमि-भवन, वाहन, शिक्षा एवं सुख' },
  5: { favorable: [2, 5, 11], negating: [1, 4, 10], naisargikaKaraka: 'Jupiter', eventNameHindi: 'संतान, प्रज्ञा, रचनात्मकता एवं प्रेम' },
  6: { favorable: [1, 6, 10, 11], negating: [5, 8, 12], naisargikaKaraka: 'Saturn', eventNameHindi: 'दैनिक सेवा, प्रतिस्पर्धा विजय एवं ऋण मुक्ति' },
  7: { favorable: [2, 7, 11], negating: [1, 6, 10], naisargikaKaraka: 'Venus', eventNameHindi: 'विवाह, दांपत्य, साझेदारी एवं लोक-व्यवहार' },
  8: { favorable: [2, 8, 11], negating: [1, 7, 12], naisargikaKaraka: 'Saturn', eventNameHindi: 'आयुष्य, शोध, गुप्त ज्ञान एवं पैतृक निधि' },
  9: { favorable: [3, 9, 11], negating: [2, 8, 12], naisargikaKaraka: 'Jupiter', eventNameHindi: 'भाग्योदय, धर्म, उच्च शिक्षा एवं दीर्घ यात्रा' },
  10: { favorable: [2, 6, 10, 11], negating: [1, 5, 9, 12], naisargikaKaraka: 'Sun', eventNameHindi: 'कर्म, आजीविका, पदोन्नति एवं राजसम्मान' },
  11: { favorable: [1, 2, 3, 6, 10, 11], negating: [5, 8, 12], naisargikaKaraka: 'Jupiter', eventNameHindi: 'सर्वविध लाभ, आय वृद्धि एवं मनोरथ सिद्धि' },
  12: { favorable: [3, 9, 12], negating: [2, 4, 8, 11], naisargikaKaraka: 'Ketu', eventNameHindi: 'विदेश प्रवास, शुभ विनियोग एवं आध्यात्मिक उत्कर्ष' }
};

const PLANET_HINDI: Record<string, string> = {
  Sun: 'सूर्य',
  Moon: 'चन्द्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'गुरु',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु'
};

function computeSookshmaPeriodsForPratyantar(
  mahaPeriod: DashaPeriod,
  antarPeriod: DashaPeriod,
  pratyantarPeriod: DashaPeriod,
  birthDate: Date,
  targetDate: Date
): DashaPeriod[] {
  const mahaYears = DASHA_LORDS.find(d => d.lord === mahaPeriod.lord)?.years ?? mahaPeriod.years;
  const antarYears =
    (mahaYears * (DASHA_LORDS.find(d => d.lord === antarPeriod.lord)?.years ?? 10)) / TOTAL_DASHA_YEARS;
  const pratyantarYears =
    (antarYears * (DASHA_LORDS.find(d => d.lord === pratyantarPeriod.lord)?.years ?? 10)) / TOTAL_DASHA_YEARS;

  const SOLAR_YEAR_MS = 365.2425 * 24 * 3600 * 1000;
  const birthTimeMs = birthDate.getTime();
  const parentStartMs = pratyantarPeriod.startDate.getTime();
  const parentEndMs = pratyantarPeriod.endDate.getTime();
  const nominalStartMs =
    parentStartMs > birthTimeMs
      ? parentStartMs
      : parentEndMs - pratyantarYears * SOLAR_YEAR_MS;

  const startLordIndex = DASHA_LORDS.findIndex(d => d.lord === pratyantarPeriod.lord);
  if (startLordIndex === -1) return [];

  const sookshmaList: DashaPeriod[] = [];
  let currentStartMs = nominalStartMs;
  for (let i = 0; i < 9; i++) {
    const lordObj = DASHA_LORDS[(startLordIndex + i) % 9];
    const subYears = (pratyantarYears * lordObj.years) / TOTAL_DASHA_YEARS;
    const endMs = i === 8 ? parentEndMs : currentStartMs + subYears * SOLAR_YEAR_MS;

    if (endMs > birthTimeMs) {
      const effStartMs = Math.max(birthTimeMs, currentStartMs);
      const effStart = new Date(effStartMs);
      const effEnd = new Date(endMs);
      sookshmaList.push({
        lord: lordObj.lord,
        hindiLord: lordObj.hindi,
        years: (endMs - effStartMs) / SOLAR_YEAR_MS,
        startDate: effStart,
        endDate: effEnd,
        startFormatted: formatDate(effStart),
        endFormatted: formatDate(effEnd),
        isCurrent: targetDate >= effStart && targetDate <= effEnd,
        level: 4
      });
    }
    currentStartMs = endMs;
  }
  return sookshmaList;
}

function findPeriodAtDate(periods: DashaPeriod[], targetDate: Date): DashaPeriod {
  if (!periods || periods.length === 0) {
    return {
      lord: 'Sun',
      hindiLord: 'सूर्य',
      years: 6,
      startDate: targetDate,
      endDate: targetDate,
      startFormatted: formatDate(targetDate),
      endFormatted: formatDate(targetDate),
      isCurrent: true
    };
  }
  const tMs = targetDate.getTime();
  const matched = periods.find(p => tMs >= p.startDate.getTime() && tMs <= p.endDate.getTime());
  if (matched) return matched;
  if (tMs < periods[0].startDate.getTime()) return periods[0];
  return periods[periods.length - 1];
}

function normalizeVimshottariPlanetName(lordOrPlanet: string): string {
  const clean = (lordOrPlanet || '').trim();
  const found = DASHA_LORDS.find(
    d => d.lord.toLowerCase() === clean.toLowerCase() || d.hindi === clean
  );
  return found ? found.lord : clean;
}

/**
 * Resolves the active 4-level Vimshottari Dasha chain (Mahadasha -> Antardasha -> Pratyantardasha -> Sookshma)
 * for any given targetDate (and optional user-selected Dasha drilldown path).
 */
export function resolveActiveVimshottariDashaChain(
  moonLongitude: number,
  birthDate: Date,
  targetDate: Date = new Date(),
  selectedPath: DashaPeriod[] = []
): KPActiveDashaChain {
  const mahaList = calculateVimshottariDasha(moonLongitude, birthDate, 3);

  const maha =
    selectedPath.length >= 1 && DASHA_LORDS.some(d => d.lord === selectedPath[0].lord)
      ? selectedPath[0]
      : findPeriodAtDate(mahaList, targetDate);

  const antarList = maha.subPeriods && maha.subPeriods.length > 0 ? maha.subPeriods : [];
  const antar =
    selectedPath.length >= 2 && DASHA_LORDS.some(d => d.lord === selectedPath[1].lord)
      ? selectedPath[1]
      : findPeriodAtDate(antarList, targetDate);

  const pratyantarList = antar.subPeriods && antar.subPeriods.length > 0 ? antar.subPeriods : [];
  const pratyantar =
    selectedPath.length >= 3 && DASHA_LORDS.some(d => d.lord === selectedPath[2].lord)
      ? selectedPath[2]
      : findPeriodAtDate(pratyantarList, targetDate);

  const sookshmaList = computeSookshmaPeriodsForPratyantar(maha, antar, pratyantar, birthDate, targetDate);
  const sookshma =
    selectedPath.length >= 4 && DASHA_LORDS.some(d => d.lord === selectedPath[3].lord)
      ? selectedPath[3]
      : findPeriodAtDate(sookshmaList, targetDate);

  const mdLord = normalizeVimshottariPlanetName(maha.planetLord || maha.lord);
  const adLord = normalizeVimshottariPlanetName(antar.planetLord || antar.lord);
  const pdLord = normalizeVimshottariPlanetName(pratyantar.planetLord || pratyantar.lord);
  const sdLord = normalizeVimshottariPlanetName(sookshma.planetLord || sookshma.lord);

  const mdHindi = PLANET_HINDI[mdLord] || maha.hindiLord;
  const adHindi = PLANET_HINDI[adLord] || antar.hindiLord;
  const pdHindi = PLANET_HINDI[pdLord] || pratyantar.hindiLord;
  const sdHindi = PLANET_HINDI[sdLord] || sookshma.hindiLord;

  return {
    mahadasha: {
      role: 'mahadasha',
      roleHindi: 'महादशा',
      weight: 0.4,
      weightPercent: 40,
      lord: mdLord,
      hindiLord: mdHindi,
      startDate: maha.startDate,
      endDate: maha.endDate,
      startFormatted: maha.startFormatted,
      endFormatted: maha.endFormatted
    },
    antardasha: {
      role: 'antardasha',
      roleHindi: 'अन्तर्दशा',
      weight: 0.3,
      weightPercent: 30,
      lord: adLord,
      hindiLord: adHindi,
      startDate: antar.startDate,
      endDate: antar.endDate,
      startFormatted: antar.startFormatted,
      endFormatted: antar.endFormatted
    },
    pratyantardasha: {
      role: 'pratyantardasha',
      roleHindi: 'प्रत्यन्तर दशा',
      weight: 0.2,
      weightPercent: 20,
      lord: pdLord,
      hindiLord: pdHindi,
      startDate: pratyantar.startDate,
      endDate: pratyantar.endDate,
      startFormatted: pratyantar.startFormatted,
      endFormatted: pratyantar.endFormatted
    },
    sookshma: {
      role: 'sookshma',
      roleHindi: 'सूक्ष्म दशा',
      weight: 0.1,
      weightPercent: 10,
      lord: sdLord,
      hindiLord: sdHindi,
      startDate: sookshma.startDate,
      endDate: sookshma.endDate,
      startFormatted: sookshma.startFormatted,
      endFormatted: sookshma.endFormatted
    },
    targetDate,
    summaryHindi: `${mdHindi} – ${adHindi} – ${pdHindi} – ${sdHindi}`
  };
}

function getABCDGradesForHouse(sig: KPSignificatorEntry | undefined, houseNum: number): ('A' | 'B' | 'C' | 'D')[] {
  if (!sig) return [];
  const grades: ('A' | 'B' | 'C' | 'D')[] = [];
  if (sig.level1.includes(houseNum)) grades.push('A');
  if (sig.level2.includes(houseNum)) grades.push('B');
  if (sig.level3.includes(houseNum)) grades.push('C');
  if (sig.level4.includes(houseNum)) grades.push('D');
  return grades;
}

// -------------------------------------------------------------
// 10. KP GOCHAR ANALYSIS (STRICTLY KP NEW AYANAMSHA)
// -------------------------------------------------------------

/**
 * Computes KP Gochar (Transit) planetary positions, Star/Sub/Sub-Sub Lords, and natal Placidus house
 * placements strictly using `KP_TAB_FIXED_AYANAMSHA` (`'KP_New'`).
 */
export function calculateKPGocharAnalysis(
  transitDate: Date,
  lat: number,
  lon: number,
  natalKpAnalysis: KPAnalysis,
  options?: {
    timezoneOffsetHours?: number;
    timezoneId?: string;
  }
): KPGocharAnalysis {
  const transitChart = calculateVedicPlanets(
    transitDate,
    lat,
    lon,
    KP_TAB_FIXED_AYANAMSHA,
    { houseSystem: 'Placidus', nodeMode: 'Mean' }
  );

  const sigByPlanet = new Map<string, KPSignificatorEntry>();
  for (const s of natalKpAnalysis.significators) {
    sigByPlanet.set(s.planetName, s);
  }

  const houseActivationCounts: Record<number, number> = {};
  for (let h = 1; h <= 12; h++) houseActivationCounts[h] = 0;

  const planets: KPGocharPlanetItem[] = transitChart.planets.map(tp => {
    const lords = getKPSubLord(tp.longitude);
    const starLordHindi = PLANET_HINDI[lords.starLord] || lords.starLord;
    const subLordHindi = PLANET_HINDI[lords.subLord] || lords.subLord;
    const subSubLordHindi = PLANET_HINDI[lords.subSubLord] || lords.subSubLord;
    const hindiName = PLANET_HINDI[tp.name] || tp.hindiName;

    // Determine which natal Placidus house (1..12) this transit planet occupies
    let natalPlacidusHouse = 1;
    for (let h = 1; h <= 12; h++) {
      const currentCusp = natalKpAnalysis.cusps[h - 1];
      const nextH = h === 12 ? 1 : h + 1;
      const nextCusp = natalKpAnalysis.cusps[nextH - 1];
      const start = currentCusp.longitude;
      const end = nextCusp.longitude;
      const isInside =
        end >= start
          ? tp.longitude >= start - 1e-9 && tp.longitude < end - 1e-9
          : tp.longitude >= start - 1e-9 || tp.longitude < end - 1e-9;
      if (isInside) {
        natalPlacidusHouse = h;
        break;
      }
    }

    const starSig = sigByPlanet.get(lords.starLord);
    const subSig = sigByPlanet.get(lords.subLord);
    const activatedSet = new Set<number>([
      natalPlacidusHouse,
      ...(starSig?.allHouses || []),
      ...(subSig?.allHouses || [])
    ]);
    const activatedNatalHouses = Array.from(activatedSet).sort((a, b) => a - b);
    activatedNatalHouses.forEach(h => {
      houseActivationCounts[h] = (houseActivationCounts[h] || 0) + 1;
    });

    return {
      name: tp.name,
      hindiName,
      longitude: tp.longitude,
      signIndex: tp.signIndex,
      signHindi: tp.signHindiName,
      degFormatted: tp.degFormatted,
      isRetrograde: tp.isRetrograde,
      starName: lords.starName,
      starHindi: lords.starHindiName,
      starLord: lords.starLord,
      starLordHindi,
      subLord: lords.subLord,
      subLordHindi,
      subSubLord: lords.subSubLord,
      subSubLordHindi,
      natalPlacidusHouse,
      activatedNatalHouses,
      summaryHindi: `गोचर ${hindiName}: ${tp.signHindiName} (${tp.degFormatted}) • भाव ${natalPlacidusHouse} • नक्षत्र: ${starLordHindi} • सब: ${subLordHindi}`
    };
  });

  const rulingPlanets = calculateKPRulingPlanets(
    transitDate,
    lat,
    lon,
    KP_TAB_FIXED_AYANAMSHA,
    {
      timezoneOffsetHours: options?.timezoneOffsetHours,
      timezoneId: options?.timezoneId
    }
  );

  const mostActivatedTransitHouses = Object.entries(houseActivationCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([hStr]) => Number(hStr));

  return {
    transitDate,
    ayanamshaValue: transitChart.ayanamsha,
    planets,
    rulingPlanets,
    mostActivatedTransitHouses
  };
}

// -------------------------------------------------------------
// 11. KP HOUSE ACTIVATION CALCULATION (no predictive Bhava Siddhi verdicts)
// -------------------------------------------------------------

/**
 * Calculates the independent analytical KP House Activation score for all 12 houses.
 * This is a structural weighting, not a claim about future event probabilities.
 */
export function calculateKPActiveHouses(
  kpAnalysis: KPAnalysis,
  dashaChain: KPActiveDashaChain,
  gochar?: KPGocharAnalysis
): KPActiveHousesAnalysis {
  const sigByPlanet = new Map<string, KPSignificatorEntry>();
  for (const s of kpAnalysis.significators) {
    sigByPlanet.set(s.planetName, s);
  }

  const dashaNodes: KPActiveDashaNode[] = [
    dashaChain.mahadasha,
    dashaChain.antardasha,
    dashaChain.pratyantardasha,
    dashaChain.sookshma
  ];

  const houses: KPActiveHouseItem[] = [];
  const byHouseNumber: Record<number, KPActiveHouseItem> = {};
  const highActiveHouses: number[] = [];
  const mediumActiveHouses: number[] = [];
  const lowActiveHouses: number[] = [];

  for (let h = 1; h <= 12; h++) {
    const cusp = kpAnalysis.cusps[h - 1];
    const houseSig = kpAnalysis.houseSignificators[h - 1];
    const meta = KP_HOUSE_METADATA_HINDI[h] || { ordinal: `${h}वाँ भाव`, karaka: 'भाव विचार' };

    const cuspSignLordHindi = PLANET_HINDI[cusp.signLord] || cusp.signLord;
    const cuspStarLordHindi = PLANET_HINDI[cusp.starLord] || cusp.starLord;
    const cuspSubLordHindi = PLANET_HINDI[cusp.subLord] || cusp.subLord;
    const cuspSubSubLordHindi = PLANET_HINDI[cusp.subSubLord] || cusp.subSubLord;

    const dashaContributions: KPDashaHouseContribution[] = [];
    let totalDashaPoints = 0;

    for (const node of dashaNodes) {
      const planetName = node.lord;
      const planetHindi = PLANET_HINDI[planetName] || node.hindiLord;
      const sig = sigByPlanet.get(planetName);
      const starLord = sig?.starLord || 'Sun';
      const subLord = sig?.subLord || 'Sun';
      const starLordHindi = PLANET_HINDI[starLord] || starLord;
      const subLordHindi = PLANET_HINDI[subLord] || subLord;

      const starSig = sigByPlanet.get(starLord);
      const subSig = sigByPlanet.get(subLord);

      const matchedGrades = getABCDGradesForHouse(sig, h);
      const starLordMatchedGrades = getABCDGradesForHouse(starSig, h);
      const subLordMatchedGrades = getABCDGradesForHouse(subSig, h);
      const isUntenanted = Boolean(sig?.isUntenanted);

      const isCuspSubLord = cusp.subLord === planetName;
      const isCuspStarLord = cusp.starLord === planetName;
      const isCuspSignLord = cusp.signLord === planetName;

      // 1. Direct ABCD Significator factor for Dasha planet
      let directFactor = 0;
      if (matchedGrades.includes('A')) directFactor = 0.88;
      else if (matchedGrades.includes('B')) directFactor = 0.76;
      else if (matchedGrades.includes('C')) directFactor = 0.60;
      else if (matchedGrades.includes('D')) directFactor = 0.45;

      if (matchedGrades.length > 1) {
        directFactor += (matchedGrades.length - 1) * 0.08;
      }
      if (isUntenanted && matchedGrades.length > 0) {
        directFactor += 0.06;
      }

      // 2. Star Lord connection factor
      let starFactor = 0;
      if (starLordMatchedGrades.includes('A') || starLordMatchedGrades.includes('B')) {
        starFactor = 0.22;
      } else if (starLordMatchedGrades.includes('C') || starLordMatchedGrades.includes('D')) {
        starFactor = 0.14;
      }

      // 3. Sub Lord confirmation factor
      let subFactor = 0;
      if (subLordMatchedGrades.includes('A')) subFactor = 0.36;
      else if (subLordMatchedGrades.includes('B')) subFactor = 0.30;
      else if (subLordMatchedGrades.includes('C')) subFactor = 0.22;
      else if (subLordMatchedGrades.includes('D')) subFactor = 0.16;

      // 4. Placidus Cusp Lordship bonus
      const cuspBonus =
        (isCuspSubLord ? 0.22 : 0) +
        (isCuspStarLord ? 0.14 : 0) +
        (isCuspSignLord ? 0.08 : 0);

      const nodeNormalized = Math.min(1.0, directFactor + starFactor + subFactor + cuspBonus);
      // Up to 85 points come from the weighted 4-level Dasha chain (40% + 30% + 20% + 10% = 100% * 0.85 = 85)
      const contributionPoints = Math.round(nodeNormalized * node.weightPercent * 0.85 * 10) / 10;
      totalDashaPoints += contributionPoints;

      const reasonParts: string[] = [];
      if (matchedGrades.length > 0) {
        reasonParts.push(`श्रेणी [${matchedGrades.join(', ')}] कार्येश`);
      }
      if (starLordMatchedGrades.length > 0) {
        reasonParts.push(`नक्षत्र स्वामी ${starLordHindi} द्वारा श्रेणी [${starLordMatchedGrades.join(', ')}] सम्बन्ध`);
      }
      if (subLordMatchedGrades.length > 0) {
        reasonParts.push(`सब-लॉर्ड ${subLordHindi} द्वारा श्रेणी [${subLordMatchedGrades.join(', ')}] पुष्टि`);
      }
      if (isCuspSubLord) {
        reasonParts.push(`भाव कस्प का उप-स्वामी (Sub-Lord)`);
      } else if (isCuspStarLord) {
        reasonParts.push(`भाव कस्प का नक्षत्र स्वामी`);
      } else if (isCuspSignLord) {
        reasonParts.push(`भाव कस्प का राशि स्वामी`);
      }

      const isActivating = contributionPoints >= 1.5;
      const reasonHindi =
        reasonParts.length > 0
          ? `${node.roleHindi} ग्रह ${planetHindi} (नक्षत्र स्वामी: ${starLordHindi}, सब-लॉर्ड: ${subLordHindi}) — ${reasonParts.join(' • ')} (+${contributionPoints.toFixed(1)} अंक)`
          : `${node.roleHindi} ग्रह ${planetHindi} (नक्षत्र स्वामी: ${starLordHindi}, सब-लॉर्ड: ${subLordHindi}) का इस भाव से प्रत्यक्ष कार्येश सम्बन्ध नहीं है (0 अंक)`;

      dashaContributions.push({
        role: node.role,
        roleHindi: node.roleHindi,
        weightPercent: node.weightPercent,
        planetName,
        planetHindi,
        starLord,
        starLordHindi,
        subLord,
        subLordHindi,
        matchedGrades,
        starLordMatchedGrades,
        subLordMatchedGrades,
        isUntenanted,
        isCuspSubLord,
        isCuspStarLord,
        isCuspSignLord,
        contributionPoints,
        isActivating,
        reasonHindi
      });
    }

    // Placidus Cusp Sub-Lord & Structural Significator baseline (up to 15 points)
    let cuspPromisePoints = 0;
    const cuspSubSig = sigByPlanet.get(cusp.subLord);
    const cuspSubGradesForSelf = getABCDGradesForHouse(cuspSubSig, h);
    if (cuspSubGradesForSelf.includes('A') || cuspSubGradesForSelf.includes('B')) {
      cuspPromisePoints += 7;
    } else if (cuspSubGradesForSelf.includes('C') || cuspSubGradesForSelf.includes('D')) {
      cuspPromisePoints += 4.5;
    }

    const activeDashaLordSet = new Set(dashaNodes.map(n => n.lord));
    if (activeDashaLordSet.has(cusp.subLord)) {
      cuspPromisePoints += 4.5;
    } else if (activeDashaLordSet.has(cusp.starLord)) {
      cuspPromisePoints += 2.5;
    }

    if ((houseSig?.level1PlanetNames.length || 0) + (houseSig?.level2PlanetNames.length || 0) > 0) {
      cuspPromisePoints += 3.5;
    } else if ((houseSig?.allPlanetNames.length || 0) > 0) {
      cuspPromisePoints += 1.5;
    }

    const rawPercent = Math.round(totalDashaPoints + Math.min(15, cuspPromisePoints));
    const activationPercent = Math.min(100, Math.max(0, rawPercent));

    let level: KPHouseActivationLevel = 'low';
    let levelLabelHindi: 'अधिक सक्रिय' | 'मध्यम सक्रिय' | 'कम सक्रिय' = 'कम सक्रिय';
    let colorHex = {
      bg: '#F1F5F9', // हल्का ग्रे
      border: '#94A3B8',
      text: '#334155',
      dot: '#64748B'
    };

    if (activationPercent > 50) {
      level = 'high';
      levelLabelHindi = 'अधिक सक्रिय';
      colorHex = {
        bg: '#DCFCE7', // हरा (Green)
        border: '#15803D',
        text: '#14532D',
        dot: '#16A34A'
      };
      highActiveHouses.push(h);
    } else if (activationPercent >= 30) {
      level = 'medium';
      levelLabelHindi = 'मध्यम सक्रिय';
      colorHex = {
        bg: '#FEF3C7', // पीला (Yellow/Amber)
        border: '#D97706',
        text: '#78350F',
        dot: '#F59E0B'
      };
      mediumActiveHouses.push(h);
    } else {
      lowActiveHouses.push(h);
    }

    const activeDashaPlanetsHindi = Array.from(
      new Set(dashaContributions.filter(c => c.isActivating).map(c => `${c.planetHindi} (${c.roleHindi})`))
    );

    const abcdSignificators = {
      A: houseSig?.level1PlanetNames || [],
      B: houseSig?.level2PlanetNames || [],
      C: houseSig?.level3PlanetNames || [],
      D: houseSig?.level4PlanetNames || [],
      A_Hindi: (houseSig?.level1PlanetNames || []).map(p => PLANET_HINDI[p] || p),
      B_Hindi: (houseSig?.level2PlanetNames || []).map(p => PLANET_HINDI[p] || p),
      C_Hindi: (houseSig?.level3PlanetNames || []).map(p => PLANET_HINDI[p] || p),
      D_Hindi: (houseSig?.level4PlanetNames || []).map(p => PLANET_HINDI[p] || p)
    };

    const activatingSummaryLines = dashaContributions
      .filter(c => c.isActivating)
      .map(c => c.reasonHindi);

    const fullReasonHindi =
      activatingSummaryLines.length > 0
        ? `${meta.ordinal} (${meta.karaka}) वर्तमान में ${activationPercent}% (${levelLabelHindi}) है। KP Placidus कस्प ${h} (${cusp.signName} ${cusp.degFormatted}) का राशि स्वामी ${cuspSignLordHindi}, नक्षत्र स्वामी ${cuspStarLordHindi} तथा उप-स्वामी (Sub-Lord) ${cuspSubLordHindi} है। वर्तमान दशा श्रृंखला (${dashaChain.summaryHindi}) में: ${activatingSummaryLines.join(' | ')}।`
        : `${meta.ordinal} (${meta.karaka}) वर्तमान में ${activationPercent}% (${levelLabelHindi}) है। KP Placidus कस्प ${h} (${cusp.signName} ${cusp.degFormatted}) का उप-स्वामी (Sub-Lord) ${cuspSubLordHindi} है, तथा वर्तमान दशा ग्रहों से इस भाव का प्रत्यक्ष उच्च-स्तरीय (A/B) कार्येश सम्बन्ध सीमित है।`;

    const analyticalNoteHindi =
      'नोट: यह प्रतिशत KP A/B/C/D कार्येश, नक्षत्र/सब-लॉर्ड एवं वर्तमान दशा भार पर आधारित स्वतंत्र विश्लेषणात्मक सक्रियता स्कोर (0–100%) है, किसी घटना की निश्चित संभावना नहीं।';

    const item: KPActiveHouseItem = {
      houseNumber: h,
      houseOrdinalHindi: meta.ordinal,
      houseNameHindi: meta.karaka,
      badgeLabelHindi: `${meta.ordinal} — ${activationPercent}%`,
      shortBadgeText: `${activationPercent}%`,
      karakaHindi: meta.karaka,
      activationPercent,
      level,
      levelLabelHindi,
      colorHex,
      cuspSignName: cusp.signName,
      cuspSignHindi: cusp.signName,
      cuspDegFormatted: cusp.degFormatted,
      cuspSignLord: cusp.signLord,
      cuspSignLordHindi,
      cuspStarLord: cusp.starLord,
      cuspStarLordHindi,
      cuspSubLord: cusp.subLord,
      cuspSubLordHindi,
      cuspSubSubLord: cusp.subSubLord,
      cuspSubSubLordHindi,
      abcdSignificators,
      dashaContributions,
      activeDashaPlanetsHindi,
      fullReasonHindi,
      analyticalNoteHindi
    };

    houses.push(item);
    byHouseNumber[h] = item;
  }

  const topActiveHouse = [...houses].sort((a, b) => b.activationPercent - a.activationPercent)[0] || houses[0];

  return {
    houses,
    byHouseNumber,
    dashaChain,
    highActiveHouses,
    mediumActiveHouses,
    lowActiveHouses,
    topActiveHouse,
    analyticalDisclaimerHindi:
      'प्रत्येक भाव का KP सक्रियता स्कोर (0–100%) दशा ग्रहों एवं A/B/C/D कार्येश-संबंध का संरचनात्मक भार है, घटना की भविष्यवाणी नहीं। सभी 12 भावों का योग 100% होना आवश्यक नहीं है।',
    gochar
  };
}

// -------------------------------------------------------------
// 12. MASTER KP TAB FIXED-AYANAMSHA ENGINE (STRICTLY KP_New)
// -------------------------------------------------------------

export interface KPTabCompleteAnalysis {
  kp: KPAnalysis;
  kpMoonLongitude: number;
  kpDashas: DashaPeriod[];
  kpGochar: KPGocharAnalysis;
  kpActiveHouses: KPActiveHousesAnalysis;
}

/**
 * Computes the complete KP Tab dataset strictly and permanently using `KP_TAB_FIXED_AYANAMSHA` ('KP_New').
 * Covers Lagna Kundli, Placidus Cusps, Planetary Positions, Nakshatras, Star/Sub/Sub-Sub Lords,
 * Vimshottari Dashas, structural KP Active Houses and KP Gochar Analysis.
 * Completely independent of any user/external Ayanamsha setting.
 */
export function calculateKPTabFixedAnalysis(
  birthDateUtc: Date,
  transitDateUtc: Date,
  latitude: number,
  longitude: number,
  options?: {
    timezoneOffsetHours?: number;
    timezoneId?: string;
    selectedDashaPath?: DashaPeriod[];
    dashaOverrideLords?: Partial<Record<'mahadasha' | 'antardasha' | 'pratyantardasha' | 'sookshma', string>> | null;
  }
): KPTabCompleteAnalysis {
  // 1. Natal KP New Planetary & Placidus Cusp Calculation
  const kpChartData = calculateVedicPlanets(
    birthDateUtc,
    latitude,
    longitude,
    KP_TAB_FIXED_AYANAMSHA,
    { houseSystem: 'Placidus', nodeMode: 'Mean' }
  );

  // 2. Master KP System Analysis (Placidus Cusps, Star/Sub/Sub-Sub Lords, 4-Fold Significators, Ruling Planets)
  const kp = calculateKPSystem(
    kpChartData.planets,
    kpChartData.houses,
    KP_TAB_FIXED_AYANAMSHA,
    kpChartData.ayanamsha,
    {
      date: birthDateUtc,
      latitude,
      longitude,
      timezoneOffsetHours: options?.timezoneOffsetHours,
      timezoneId: options?.timezoneId
    }
  );

  // 3. KP New Moon Longitude & Vimshottari Dashas
  const kpMoon = kpChartData.planets.find(p => p.id === 'moon' || p.name === 'Moon') || kpChartData.planets[1];
  const kpMoonLongitude = kpMoon.longitude;
  const kpDashas = calculateVimshottariDasha(kpMoonLongitude, birthDateUtc, 3);

  const baseChain = resolveActiveVimshottariDashaChain(
    kpMoonLongitude,
    birthDateUtc,
    transitDateUtc,
    options?.selectedDashaPath || []
  );

  const overrides = options?.dashaOverrideLords;
  const resolveHindi = (lordName: string) =>
    DASHA_LORDS.find(d => d.lord === lordName)?.hindi || PLANET_HINDI[lordName] || lordName;

  const effectiveChain: KPActiveDashaChain = overrides
    ? {
        ...baseChain,
        mahadasha: overrides.mahadasha
          ? { ...baseChain.mahadasha, lord: overrides.mahadasha, hindiLord: resolveHindi(overrides.mahadasha) }
          : baseChain.mahadasha,
        antardasha: overrides.antardasha
          ? { ...baseChain.antardasha, lord: overrides.antardasha, hindiLord: resolveHindi(overrides.antardasha) }
          : baseChain.antardasha,
        pratyantardasha: overrides.pratyantardasha
          ? {
              ...baseChain.pratyantardasha,
              lord: overrides.pratyantardasha,
              hindiLord: resolveHindi(overrides.pratyantardasha)
            }
          : baseChain.pratyantardasha,
        sookshma: overrides.sookshma
          ? { ...baseChain.sookshma, lord: overrides.sookshma, hindiLord: resolveHindi(overrides.sookshma) }
          : baseChain.sookshma,
        summaryHindi: `${
          overrides.mahadasha ? resolveHindi(overrides.mahadasha) : baseChain.mahadasha.hindiLord
        } – ${
          overrides.antardasha ? resolveHindi(overrides.antardasha) : baseChain.antardasha.hindiLord
        } – ${
          overrides.pratyantardasha ? resolveHindi(overrides.pratyantardasha) : baseChain.pratyantardasha.hindiLord
        } – ${
          overrides.sookshma ? resolveHindi(overrides.sookshma) : baseChain.sookshma.hindiLord
        }`
      }
    : baseChain;

  // 4. KP New Gochar Analysis
  const kpGochar = calculateKPGocharAnalysis(
    transitDateUtc,
    latitude,
    longitude,
    kp,
    {
      timezoneOffsetHours: options?.timezoneOffsetHours,
      timezoneId: options?.timezoneId
    }
  );

  // 5. KP Active Houses (structural strength indices only)
  const kpActiveHouses = calculateKPActiveHouses(kp, effectiveChain, kpGochar);

  return {
    kp,
    kpMoonLongitude,
    kpDashas,
    kpGochar,
    kpActiveHouses
  };
}


