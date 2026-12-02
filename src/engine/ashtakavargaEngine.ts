/**
 * Ashtakavarga Calculation Engine (अष्टकवर्ग एवं प्रस्तारक गणना चक्र)
 * Implements legacy eight-contributor Bhinnashtakavarga (BAV) tables,
 * Prastaraka contributor matrices, Sarvashtakavarga (SAV - 337 total bindus),
 * Trikona Shodhana (त्रिकोण शोधन - BPHS Ch. 68),
 * Ekadhipatya Shodhana (एकाधिपत्य शोधन - BPHS Ch. 68),
 * and Shodhya Pinda (शोध्य पिण्ड: राशि पिण्ड + ग्रह पिण्ड - BPHS Ch. 69).
 */

import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import { ZODIAC_SIGNS, normalizeDeg } from './astronomy.ts';

export const PHYSICAL_GRAHA_IDS = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn'
] as const;

export const CONTRIBUTOR_KEYS = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'lagna'
] as const;

// IMPORTANT: The Moon-from-Moon, Moon-from-Mars, Moon-from-Jupiter and
// Venus-from-Mars contributor rows match a common Varahamihira-style table,
// not the alternate BPHS/Parashara recension printed in some editions.
// See ashtakavargaRecensionAudit.mjs. Do not silently change these rows:
// both traditions keep the total at 337 while per-sign BAV/SAV differs.
// Provenance requires owner/edition selection before certification.
export const BAV_RULES_PROVENANCE = 'CLASSICAL_RECENSION_OWNER_REVIEW_REQUIRED' as const;
// Legacy common contributor table (BPHS edition comparison pending).
export const BAV_RULES: Record<string, Record<string, number[]>> = {
  sun: {
    sun: [1, 2, 4, 7, 8, 9, 10, 11],       // 8
    moon: [3, 6, 10, 11],                  // 4
    mars: [1, 2, 4, 7, 8, 9, 10, 11],      // 8
    mercury: [3, 5, 6, 9, 10, 11, 12],     // 7
    jupiter: [5, 6, 9, 11],                // 4
    venus: [6, 7, 12],                     // 3
    saturn: [1, 2, 4, 7, 8, 9, 10, 11],    // 8
    lagna: [3, 4, 6, 10, 11, 12]           // 6
    // Total = 48
  },
  moon: {
    sun: [3, 6, 7, 8, 10, 11],             // 6
    moon: [1, 3, 6, 7, 10, 11],            // 6
    mars: [2, 3, 5, 6, 9, 10, 11],         // 7
    mercury: [1, 3, 4, 5, 7, 8, 10, 11],   // 8
    jupiter: [1, 4, 7, 8, 10, 11, 12],     // 7
    venus: [3, 4, 5, 7, 9, 10, 11],        // 7
    saturn: [3, 5, 6, 11],                 // 4
    lagna: [3, 6, 10, 11]                  // 4
    // Total = 49
  },
  mars: {
    sun: [3, 5, 6, 10, 11],                // 5
    moon: [3, 6, 11],                      // 3
    mars: [1, 2, 4, 7, 8, 10, 11],         // 7
    mercury: [3, 5, 6, 11],                // 4
    jupiter: [6, 10, 11, 12],              // 4
    venus: [6, 8, 11, 12],                 // 4
    saturn: [1, 4, 7, 8, 9, 10, 11],       // 7
    lagna: [1, 3, 6, 10, 11]               // 5
    // Total = 39
  },
  mercury: {
    sun: [5, 6, 9, 11, 12],                // 5
    moon: [2, 4, 6, 8, 10, 11],            // 6
    mars: [1, 2, 4, 7, 8, 9, 10, 11],      // 8
    mercury: [1, 3, 5, 6, 9, 10, 11, 12],  // 8
    jupiter: [6, 8, 11, 12],               // 4
    venus: [1, 2, 3, 4, 5, 8, 9, 11],      // 8
    saturn: [1, 2, 4, 7, 8, 9, 10, 11],    // 8
    lagna: [1, 2, 4, 6, 8, 10, 11]         // 7
    // Total = 54
  },
  jupiter: {
    sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],    // 9
    moon: [2, 5, 7, 9, 11],                // 5
    mars: [1, 2, 4, 7, 8, 10, 11],         // 7
    mercury: [1, 2, 4, 5, 6, 9, 10, 11],   // 8
    jupiter: [1, 2, 3, 4, 7, 8, 10, 11],   // 8
    venus: [2, 5, 6, 9, 10, 11],           // 6
    saturn: [3, 5, 6, 12],                 // 4
    lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11]   // 9
    // Total = 56
  },
  venus: {
    sun: [8, 11, 12],                      // 3
    moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],   // 9
    mars: [3, 5, 6, 9, 11, 12],            // 6
    mercury: [3, 5, 6, 9, 11],             // 5
    jupiter: [5, 8, 9, 10, 11],            // 5
    venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],  // 9
    saturn: [3, 4, 5, 8, 9, 10, 11],       // 7
    lagna: [1, 2, 3, 4, 5, 8, 9, 11]       // 8
    // Total = 52
  },
  saturn: {
    sun: [1, 2, 4, 7, 8, 10, 11],          // 7
    moon: [3, 6, 11],                      // 3
    mars: [3, 5, 6, 10, 11, 12],           // 6
    mercury: [6, 8, 9, 10, 11, 12],        // 6
    jupiter: [5, 6, 11, 12],               // 4
    venus: [6, 11, 12],                    // 3
    saturn: [3, 5, 6, 11],                 // 4
    lagna: [1, 3, 4, 6, 10, 11]            // 6
    // Total = 39
  }
};

// Expected Classical Total Bindus per Planet
export const EXPECTED_BAV_TOTALS: Record<string, number> = {
  sun: 48,
  moon: 49,
  mars: 39,
  mercury: 54,
  jupiter: 56,
  venus: 52,
  saturn: 39
};

// Multipliers for Shodhya Pinda (BPHS Ch. 69: Rashi Mana & Graha Mana)
export const RASHI_PINDA_MULTIPLIERS = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];
export const GRAHA_PINDA_MULTIPLIERS: Record<string, number> = {
  sun: 5,
  moon: 5,
  mars: 8,
  mercury: 5,
  jupiter: 10,
  venus: 7,
  saturn: 5
};

export interface ShodhanaResult {
  trikonaReduced: number[];
  ekadhipatyaReduced: number[];
  rashiPinda: number;
  grahaPinda: number;
  shodhyaPinda: number;
}

export interface BAVEntry {
  planetId: string;
  planetName: string;
  hindiName: string;
  bindus: number[]; // 12 signs (index 0 = Aries, 11 = Pisces)
  contributorMatrix?: Record<string, number[]>; // 8 contributors -> 12 signs (0 or 1)
  total: number;
  shodhana: ShodhanaResult;
}

export interface AshtakavargaAnalysis {
  bav: BAVEntry[];
  sav: number[]; // 12 signs
  totalBindus: number; // Precisely 337
  strongestSigns: { signIndex: number; signName: string; signHindiName: string; bindus: number }[];
  weakestSigns: { signIndex: number; signName: string; signHindiName: string; bindus: number }[];
  houseBindus: { houseNumber: number; signIndex: number; signName: string; signHindiName: string; bindus: number; category: string }[];
  savTrikonaReduced: number[];
}

export type AshtakavargaResult = AshtakavargaAnalysis;

/**
 * Safely normalizes any sign index into [0, 11] (0 = Aries ... 11 = Pisces),
 * ensuring exact Aries/Pisces wrap-around.
 */
export function normalizeSignIndex(signIdx: number): number {
  return ((Math.floor(signIdx) % 12) + 12) % 12;
}

/**
 * Resolves the canonical sign index [0, 11] from a PlanetPosition or HouseCusp.
 * If longitude is provided and signIndex is out of range, derives signIndex from longitude.
 */
export function resolveEntitySignIndex(entity: { signIndex?: number; longitude?: number }): number {
  if (typeof entity.signIndex === 'number' && Number.isFinite(entity.signIndex)) {
    if (entity.signIndex >= 0 && entity.signIndex <= 11) {
      return Math.floor(entity.signIndex);
    }
  }
  if (typeof entity.longitude === 'number' && Number.isFinite(entity.longitude)) {
    return Math.floor(normalizeDeg(entity.longitude) / 30) % 12;
  }
  return normalizeSignIndex(entity.signIndex ?? 0);
}

/**
 * Computes the 12-sign Bhinnashtakavarga (BAV) and 8-contributor Prastaraka matrix
 * for a single planet given the sign indices (0..11) of the 8 contributors.
 */
export function calculatePlanetBAV(
  planetId: string,
  contributorSignPositions: Record<string, number>
): {
  bindus: number[];
  contributorMatrix: Record<string, number[]>;
  total: number;
} {
  const pKey = planetId.toLowerCase();
  const rules = BAV_RULES[pKey];
  if (!rules) {
    throw new Error(`Unknown BAV planet key: ${planetId}`);
  }

  // An incomplete 8-contributor matrix is not an authoritative BAV calculation.
  // In particular, silently omitting Lagna creates plausible but false totals.
  for (const sourceKey of CONTRIBUTOR_KEYS) {
    const sourceSign = contributorSignPositions[sourceKey];
    if (!Number.isInteger(sourceSign) || sourceSign < 0 || sourceSign > 11) {
      throw new Error(`BAV requires a verified zodiac sign (0..11) for ${sourceKey}.`);
    }
  }

  const bindus = new Array(12).fill(0);
  const contributorMatrix: Record<string, number[]> = {};

  for (const sourceKey of CONTRIBUTOR_KEYS) {
    const row = new Array(12).fill(0);
    const sourceSign = contributorSignPositions[sourceKey];
    const validOffsets = rules[sourceKey] || [];
    for (const offset of validOffsets) {
      // 1-indexed house offset from contributor sign, wrapping Pisces (11) -> Aries (0)
      const targetSign = normalizeSignIndex(sourceSign + (offset - 1));
      row[targetSign] = 1;
      bindus[targetSign] += 1;
    }
    contributorMatrix[sourceKey] = row;
  }

  const total = bindus.reduce((a, b) => a + b, 0);
  return { bindus, contributorMatrix, total };
}

function requireTwelveBindus(values: number[], label: string): void {
  if (!Array.isArray(values) || values.length !== 12 ||
      values.some(value => !Number.isSafeInteger(value) || value < 0)) {
    throw new Error(`${label} requires exactly 12 finite non-negative integer bindu counts.`);
  }
}

/**
 * 1. Trikona Shodhana (त्रिकोण शोधन — BPHS Ch. 68, Sloka 1-3)
 * Across each of the 4 elemental triads:
 * - Fire: Aries (0), Leo (4), Sagittarius (8)
 * - Earth: Taurus (1), Virgo (5), Capricorn (9)
 * - Air: Gemini (2), Libra (6), Aquarius (10)
 * - Water: Cancer (3), Scorpio (7), Pisces (11)
 * Subtracts the minimum of the 3 signs in the triad from all 3 signs.
 * If any sign in the triad is 0, min(v0, v1, v2) is 0 (no reduction).
 */
export function applyTrikonaShodhana(bindus: number[]): number[] {
  requireTwelveBindus(bindus, 'Trikona Shodhana');
  const reduced = [...bindus];
  const triads: [number, number, number][] = [
    [0, 4, 8],
    [1, 5, 9],
    [2, 6, 10],
    [3, 7, 11]
  ];

  for (const [i0, i1, i2] of triads) {
    const minVal = Math.min(reduced[i0], reduced[i1], reduced[i2]);
    if (minVal > 0) {
      reduced[i0] -= minVal;
      reduced[i1] -= minVal;
      reduced[i2] -= minVal;
    }
  }

  return reduced;
}

/**
 * 2. Ekadhipatya Shodhana (एकाधिपत्य शोधन — BPHS Ch. 68, Sloka 4-8)
 * Applied to the 5 dual-ruled sign pairs after Trikona Shodhana:
 * - Mars: Aries (0) & Scorpio (7)
 * - Venus: Taurus (1) & Libra (6)
 * - Mercury: Gemini (2) & Virgo (5)
 * - Jupiter: Sagittarius (8) & Pisces (11)
 * - Saturn: Capricorn (9) & Aquarius (10)
 * Note: Cancer (3) and Leo (4) are single-ruled (Moon, Sun) and remain unchanged.
 */
export function applyEkadhipatyaShodhana(
  trikonaBindus: number[],
  occupiedSignMap: Record<number, boolean>
): number[] {
  requireTwelveBindus(trikonaBindus, 'Ekadhipatya Shodhana');
  if (!occupiedSignMap || typeof occupiedSignMap !== 'object') {
    throw new Error('Ekadhipatya Shodhana requires a sign-occupancy map.');
  }
  const res = [...trikonaBindus];
  const dualPairs: [number, number][] = [
    [0, 7],   // Mars: Aries & Scorpio
    [1, 6],   // Venus: Taurus & Libra
    [2, 5],   // Mercury: Gemini & Virgo
    [8, 11],  // Jupiter: Sagittarius & Pisces
    [9, 10]   // Saturn: Capricorn & Aquarius
  ];

  for (const [s1, s2] of dualPairs) {
    const v1 = res[s1];
    const v2 = res[s2];
    const occ1 = Boolean(occupiedSignMap[s1]);
    const occ2 = Boolean(occupiedSignMap[s2]);

    // If either sign already has 0 bindus, no reduction is performed
    if (v1 === 0 || v2 === 0) continue;

    // Case 1: Both signs are occupied by physical planets -> no reduction
    if (occ1 && occ2) {
      continue;
    }

    // Case 2: Both signs are unoccupied
    if (!occ1 && !occ2) {
      if (v1 === v2) {
        res[s1] = 0;
        res[s2] = 0;
      } else {
        const minVal = Math.min(v1, v2);
        res[s1] = minVal;
        res[s2] = minVal;
      }
      continue;
    }

    // Case 3: Exactly one sign is occupied and the other is unoccupied
    const occSign = occ1 ? s1 : s2;
    const unoccSign = occ1 ? s2 : s1;

    // BPHS Ch.68: retain the occupied sign's points; reduce the vacant sign
    // by the occupied sign's points, never replace it with their minimum.
    res[unoccSign] = Math.max(0, res[unoccSign] - res[occSign]);
  }

  return res;
}

/**
 * 3. Shodhya Pinda Calculation (शोध्य पिण्ड: राशि पिण्ड + ग्रह पिण्ड — BPHS Ch. 69)
 */
export function calculateShodhyaPinda(
  reducedBindus: number[],
  planets: PlanetPosition[]
): { rashiPinda: number; grahaPinda: number; shodhyaPinda: number } {
  requireTwelveBindus(reducedBindus, 'Shodhya Pinda');
  if (!Array.isArray(planets)) throw new Error('Shodhya Pinda requires natal planet positions.');
  const natal = planets.filter(p => !p.isTransitOverlay);
  for (const id of Object.keys(GRAHA_PINDA_MULTIPLIERS)) {
    const matching = natal.filter(p => p.id?.toLowerCase() === id);
    if (matching.length !== 1 || !Number.isInteger(matching[0].signIndex) ||
        matching[0].signIndex < 0 || matching[0].signIndex > 11 ||
        !Number.isFinite(matching[0].longitude) ||
        Math.floor(normalizeDeg(matching[0].longitude) / 30) !== matching[0].signIndex) {
      throw new Error(`Shodhya Pinda requires one consistent natal ${id} position.`);
    }
  }
  let rashiPinda = 0;
  for (let s = 0; s < 12; s++) {
    rashiPinda += reducedBindus[s] * RASHI_PINDA_MULTIPLIERS[s];
  }

  let grahaPinda = 0;
  for (const p of natal) {
    const pId = p.id.toLowerCase();
    const mult = GRAHA_PINDA_MULTIPLIERS[pId];
    if (mult) {
      const sIdx = resolveEntitySignIndex(p);
      grahaPinda += reducedBindus[sIdx] * mult;
    }
  }

  return {
    rashiPinda,
    grahaPinda,
    shodhyaPinda: rashiPinda + grahaPinda
  };
}

/**
 * MASTER ASHTAKAVARGA ENGINE
 * Consumes the authoritative planetary positions and Lagna cusp directly from Kundli.
 */
export function calculateAshtakavarga(
  planets: PlanetPosition[],
  ascendant: HouseCusp
): AshtakavargaAnalysis {
  const verifiedSign = (p:{signIndex?:number;longitude?:number},label:string):number => {
    if (!Number.isInteger(p?.signIndex) || p.signIndex! < 0 || p.signIndex! > 11 ||
      !Number.isFinite(p?.longitude) ||
      Math.floor(normalizeDeg(p.longitude!) / 30) !== p.signIndex) {
      throw new Error(`Ashtakavarga: ${label} requires consistent natal sign and sidereal longitude.`);
    }
    return p.signIndex!;
  };
  verifiedSign(ascendant,'Lagna');
  for(const id of PHYSICAL_GRAHA_IDS){
    const matches=planets.filter(p=>p.id?.toLowerCase()===id&&!p.isTransitOverlay);
    if(matches.length!==1)throw new Error(`Ashtakavarga requires exactly one natal ${id}.`);
    verifiedSign(matches[0],id);
  }
  const lagnaSignIdx = resolveEntitySignIndex(ascendant);
  const positions: Record<string, number> = {
    lagna: lagnaSignIdx
  };

  // Only the 7 physical Grahas count for sign occupancy in Ekadhipatya Shodhana (BPHS Ch. 68)
  const occupiedSignMap: Record<number, boolean> = {};

  for (const p of planets) {
    if(p.isTransitOverlay)continue;
    const pId = p.id.toLowerCase();
    if(!(PHYSICAL_GRAHA_IDS as readonly string[]).includes(pId))continue;
    const sIdx = verifiedSign(p,pId);
    positions[pId] = sIdx;
    if ((PHYSICAL_GRAHA_IDS as readonly string[]).includes(pId)) {
      occupiedSignMap[sIdx] = true;
    }
  }

  const planetHindiNames: Record<string, string> = {
    sun: 'सूर्य',
    moon: 'चन्द्र',
    mars: 'मंगल',
    mercury: 'बुध',
    jupiter: 'बृहस्पति',
    venus: 'शुक्र',
    saturn: 'शनि'
  };

  const bavResults: BAVEntry[] = [];
  const sav = new Array(12).fill(0);

  for (const pKey of PHYSICAL_GRAHA_IDS) {
    const { bindus, contributorMatrix, total } = calculatePlanetBAV(pKey, positions);

    for (let s = 0; s < 12; s++) {
      sav[s] += bindus[s];
    }

    const trikonaReduced = applyTrikonaShodhana(bindus);
    const ekadhipatyaReduced = applyEkadhipatyaShodhana(trikonaReduced, occupiedSignMap);
    const { rashiPinda, grahaPinda, shodhyaPinda } = calculateShodhyaPinda(
      ekadhipatyaReduced,
      planets
    );

    const pObj = planets.find(p => p.id.toLowerCase() === pKey);
    bavResults.push({
      planetId: pKey,
      planetName: pObj ? pObj.name : pKey.charAt(0).toUpperCase() + pKey.slice(1),
      hindiName: planetHindiNames[pKey] || pKey,
      bindus,
      contributorMatrix,
      total,
      shodhana: {
        trikonaReduced,
        ekadhipatyaReduced,
        rashiPinda,
        grahaPinda,
        shodhyaPinda
      }
    });
  }

  const totalBindus = sav.reduce((a, b) => a + b, 0);
  const savTrikonaReduced = applyTrikonaShodhana(sav);

  const houseBindus = [];
  for (let h = 1; h <= 12; h++) {
    const sIdx = normalizeSignIndex(lagnaSignIdx + (h - 1));
    const bCount = sav[sIdx];
    const rSign = ZODIAC_SIGNS[sIdx] || ZODIAC_SIGNS[0];
    let cat = 'मध्यम (Medium)';
    if (bCount >= 30) cat = 'अति शुभ (Very Auspicious)';
    else if (bCount >= 28) cat = 'शुभ (Auspicious)';
    else if (bCount < 25) cat = 'अशुभ/कष्टकारी (Challenging)';

    houseBindus.push({
      houseNumber: h,
      signIndex: sIdx,
      signName: rSign.name,
      signHindiName: rSign.hindiName,
      bindus: bCount,
      category: cat
    });
  }

  const sortedSigns = sav
    .map((b, idx) => {
      const s = ZODIAC_SIGNS[idx] || ZODIAC_SIGNS[0];
      return {
        signIndex: idx,
        signName: s.name,
        signHindiName: s.hindiName,
        bindus: b
      };
    })
    .sort((a, b) => b.bindus - a.bindus);

  return {
    bav: bavResults,
    sav,
    totalBindus,
    strongestSigns: sortedSigns.slice(0, 3),
    weakestSigns: sortedSigns.slice(-3).reverse(),
    houseBindus,
    savTrikonaReduced
  };
}
