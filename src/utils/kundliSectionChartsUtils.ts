/**
 * Pure Astrological Section Chart & Classical Table Utilities
 * Used across KundliManagerView, KundliPanchangVivaranPanel, BhriguNandiNadiView, and PDF Generator.
 */

import {
  calculateVedicPlanets,
  type PlanetPosition,
  type HouseCusp,
  ZODIAC_SIGNS,
  getVedicGrahaHindiName
} from '../engine/astronomy.ts';
import type { AshtakavargaAnalysis } from '../engine/ashtakavargaEngine.ts';
import type { BhavaBalaAnalysis, HouseBhavaBala } from '../engine/shadbalaEngine.ts';
import type { KPAnalysis } from '../engine/kpEngine.ts';
import {
  calculateCompleteVarshaphal,
  getPanchadhaRelationship,
  SEVEN_PLANET_IDS,
  type SevenPlanetId,
  type VarshaphalCompleteAnalysis
} from '../engine/varshphalEngine.ts';

export const INDU_GOCHAR_JUPITER_COLOR_HEX = '#1D4ED8';
export const INDU_GOCHAR_SATURN_COLOR_HEX = '#7E22CE';
export const INDU_GOCHAR_JUPITER_LABEL = 'गुरु(गो)';
export const INDU_GOCHAR_SATURN_LABEL = 'शनि(गो)';

export interface RecenteredChartResult {
  ascendant: HouseCusp & {
    lagnaSignIndex?: number;
    lagnaDegreeInSign?: number;
  };
  planets: PlanetPosition[];
  transitJupiter?: PlanetPosition;
  transitSaturn?: PlanetPosition;
}

/**
 * Recenters a Vedic chart so that `targetSignIndex` (0..11) becomes the 1st house,
 * while strictly preserving the original Natal Lagna sign index and degree for superscript display.
 */
export function recenterChartToSign(
  planets: PlanetPosition[],
  ascendant: HouseCusp,
  targetSignIndex: number,
  customDegreeFormatted?: string
): RecenteredChartResult {
  const safeTarget = ((Math.round(targetSignIndex) % 12) + 12) % 12;
  const targetMeta = ZODIAC_SIGNS[safeTarget] || ZODIAC_SIGNS[0];
  const origLagnaSign =
    (ascendant as HouseCusp & { lagnaSignIndex?: number }).lagnaSignIndex ?? ascendant.signIndex;
  const origLagnaDeg =
    (ascendant as HouseCusp & { lagnaDegreeInSign?: number }).lagnaDegreeInSign ??
    ascendant.degreeInSign;

  const newAscendant: HouseCusp & { lagnaSignIndex?: number; lagnaDegreeInSign?: number } = {
    ...ascendant,
    houseNumber: 1,
    signIndex: safeTarget,
    signName: targetMeta.name,
    signHindiName: targetMeta.hindiName,
    degFormatted: customDegreeFormatted || ascendant.degFormatted,
    lagnaSignIndex: origLagnaSign,
    lagnaDegreeInSign: origLagnaDeg
  };

  const newPlanets: PlanetPosition[] = planets.map(p => ({
    ...p,
    house: ((p.signIndex - safeTarget + 12) % 12) + 1
  }));

  return {
    ascendant: newAscendant,
    planets: newPlanets
  };
}

/**
 * Builds the Indu Lagna Kundli with real Nirayana Gochar Jupiter (गुरु(गो) in Blue #1D4ED8)
 * and Gochar Saturn (शनि(गो) in Purple #7E22CE) overlaid without mutating natal planets.
 */
export function buildInduLagnaChartWithGochar(
  natalPlanets: PlanetPosition[],
  natalAscendant: HouseCusp,
  induLagnaSignIndex: number,
  induLagnaDegFormatted: string = '',
  transitPlanets: PlanetPosition[] = []
): RecenteredChartResult {
  const safeIlSign = ((Math.round(induLagnaSignIndex) % 12) + 12) % 12;
  const base = recenterChartToSign(
    natalPlanets,
    natalAscendant,
    safeIlSign,
    induLagnaDegFormatted
  );

  const overlays: PlanetPosition[] = [];
  let transitJupiterOverlay: PlanetPosition | undefined;
  let transitSaturnOverlay: PlanetPosition | undefined;

  const rawTransitJup = transitPlanets.find(p => p.id === 'jupiter');
  if (rawTransitJup) {
    transitJupiterOverlay = {
      ...rawTransitJup,
      id: 'jupiter_gochar',
      name: 'Jupiter (Gochar)',
      hindiName: INDU_GOCHAR_JUPITER_LABEL,
      customChartLabel: INDU_GOCHAR_JUPITER_LABEL,
      customColorHex: INDU_GOCHAR_JUPITER_COLOR_HEX,
      isTransitOverlay: true,
      house: ((rawTransitJup.signIndex - safeIlSign + 12) % 12) + 1
    };
    overlays.push(transitJupiterOverlay);
  }

  const rawTransitSat = transitPlanets.find(p => p.id === 'saturn');
  if (rawTransitSat) {
    transitSaturnOverlay = {
      ...rawTransitSat,
      id: 'saturn_gochar',
      name: 'Saturn (Gochar)',
      hindiName: INDU_GOCHAR_SATURN_LABEL,
      customChartLabel: INDU_GOCHAR_SATURN_LABEL,
      customColorHex: INDU_GOCHAR_SATURN_COLOR_HEX,
      isTransitOverlay: true,
      house: ((rawTransitSat.signIndex - safeIlSign + 12) % 12) + 1
    };
    overlays.push(transitSaturnOverlay);
  }

  return {
    ascendant: base.ascendant,
    planets: [...base.planets, ...overlays],
    transitJupiter: transitJupiterOverlay,
    transitSaturn: transitSaturnOverlay
  };
}

/**
 * Converts a single planet's Bhinnashtakavarga (BAV) row into an AshtakavargaAnalysis
 * structure so KundliChart can display that planet's BAV bindus (0..8) in each Rashi.
 */
export function buildBavKundliAshtakavarga(
  ashtakavarga: AshtakavargaAnalysis,
  planetId: string
): AshtakavargaAnalysis {
  const found =
    ashtakavarga.bav.find(b => b.planetId === planetId) || ashtakavarga.bav[0];
  if (!found) return ashtakavarga;
  return {
    ...ashtakavarga,
    sav: [...found.bindus],
    totalBindus: found.total
  };
}

/**
 * Converts 12-house Bhava Bala Rupas into an Ashtakavarga overlay structure for visual display.
 */
export function buildBhavaBalaKundliAshtakavarga(
  bhavaBala: BhavaBalaAnalysis | HouseBhavaBala[],
  fallbackAshtakavarga: AshtakavargaAnalysis
): AshtakavargaAnalysis {
  const houseList: HouseBhavaBala[] = Array.isArray(bhavaBala)
    ? bhavaBala
    : bhavaBala?.houses || [];
  if (houseList.length === 0) return fallbackAshtakavarga;

  const sav = new Array<number>(12).fill(0);
  let totalBindus = 0;

  for (let i = 0; i < 12; i++) {
    const row = houseList.find(b => b.houseNumber === i + 1) || houseList[i];
    const val = row ? Math.max(1, Math.round(row.totalRupas)) : 8;
    const sIdx = row?.signIndex !== undefined ? ((row.signIndex % 12) + 12) % 12 : i;
    sav[sIdx] = val;
    totalBindus += val;
  }

  return {
    ...fallbackAshtakavarga,
    sav,
    totalBindus
  };
}

export interface BnnDirectionalTrineGroup {
  key: 'east' | 'south' | 'west' | 'north';
  directionHindi: string;
  elementHindi: string;
  signsHindiLabel: string;
  signIndices: [number, number, number];
  planets: PlanetPosition[];
}

/**
 * Groups the 9 Vedic planets into the 4 Bhrigu Nandi Nadi (BNN) Directional / Elemental Trines.
 */
export function computeBnnDirectionalTrines(
  planets: PlanetPosition[]
): BnnDirectionalTrineGroup[] {
  const definitions: Array<Omit<BnnDirectionalTrineGroup, 'planets'>> = [
    {
      key: 'east',
      directionHindi: 'पूर्व दिशा',
      elementHindi: 'अग्नि त्रिकोण (धर्म)',
      signsHindiLabel: 'मेष • सिंह • धनु',
      signIndices: [0, 4, 8]
    },
    {
      key: 'south',
      directionHindi: 'दक्षिण दिशा',
      elementHindi: 'पृथ्वी त्रिकोण (अर्थ)',
      signsHindiLabel: 'वृषभ • कन्या • मकर',
      signIndices: [1, 5, 9]
    },
    {
      key: 'west',
      directionHindi: 'पश्चिम दिशा',
      elementHindi: 'वायु त्रिकोण (काम)',
      signsHindiLabel: 'मिथुन • तुला • कुंभ',
      signIndices: [2, 6, 10]
    },
    {
      key: 'north',
      directionHindi: 'उत्तर दिशा',
      elementHindi: 'जल त्रिकोण (मोक्ष)',
      signsHindiLabel: 'कर्क • वृश्चिक • मीन',
      signIndices: [3, 7, 11]
    }
  ];

  return definitions.map(def => ({
    ...def,
    planets: planets.filter(p => def.signIndices.includes(((p.signIndex % 12) + 12) % 12))
  }));
}

/**
 * Builds Rashi or Nirayana Bhava Chalit chart data for the KP section chart,
 * always preferring KP_New `rawPlanets` and `rawAscendant` from `kpAnalysis` when present.
 */
export function buildKpChartData(
  kpAnalysis: KPAnalysis,
  ascendant: HouseCusp,
  planets: PlanetPosition[],
  mode: 'rashi' | 'chalit' = 'chalit'
): { ascendant: HouseCusp; planets: PlanetPosition[] } {
  const effectiveAscendant = kpAnalysis.rawAscendant || ascendant;
  const sourcePlanets =
    kpAnalysis.rawPlanets && kpAnalysis.rawPlanets.length > 0
      ? kpAnalysis.rawPlanets
      : planets;

  if (mode === 'rashi') {
    return {
      ascendant: effectiveAscendant,
      planets: sourcePlanets
    };
  }

  const chalitPlanets: PlanetPosition[] = sourcePlanets.map(p => {
    const kpPlanet = kpAnalysis.planets.find(
      kp => kp.name.toLowerCase() === p.name.toLowerCase() || kp.name.toLowerCase() === p.id.toLowerCase()
    );
    const bhavaHouse = kpPlanet?.house ?? p.house;
    const effectiveSignIdx = (effectiveAscendant.signIndex + bhavaHouse - 1) % 12;
    const signMeta = ZODIAC_SIGNS[effectiveSignIdx] || ZODIAC_SIGNS[p.signIndex];

    return {
      ...p,
      house: bhavaHouse,
      signIndex: effectiveSignIdx,
      signName: signMeta.name,
      signHindiName: signMeta.hindiName
    };
  });

  return {
    ascendant: effectiveAscendant,
    planets: chalitPlanets
  };
}

/**
 * Computes the complete Tajika Varshaphal chart and analysis for a target year.
 */
export function calculateVarshaphalChart(
  natalPlanets: PlanetPosition[],
  natalAscendant: HouseCusp,
  birthUtc: Date,
  targetYear: number,
  latitude: number,
  longitude: number,
  ayanamsha: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri',
  timezoneId: string = 'Asia/Kolkata',
  timezoneOffsetHours: number = 5.5
): VarshaphalCompleteAnalysis {
  return calculateCompleteVarshaphal(
    natalPlanets,
    natalAscendant,
    birthUtc,
    targetYear,
    latitude,
    longitude,
    ayanamsha,
    timezoneId,
    timezoneOffsetHours
  );
}

export interface PanchadhaMaitriRow {
  planetId: SevenPlanetId;
  planetHindi: string;
  signIndex: number;
  signHindi: string;
  relations: Record<
    SevenPlanetId,
    {
      panchadha: 'स्वक्षेत्र' | 'अधिमित्र' | 'मित्र' | 'सम' | 'शत्रु' | 'अधिशत्रु';
    }
  >;
}

const PLANET_HINDI_SHORT: Record<SevenPlanetId, string> = {
  sun: 'सूर्य',
  moon: 'चन्द्र',
  mars: 'मंगल',
  mercury: 'बुध',
  jupiter: 'गुरु',
  venus: 'शुक्र',
  saturn: 'शनि'
};

/**
 * Computes the 7x7 Panchadha Maitri (Five-Fold Planetary Friendship) Chakra.
 */
export function calculatePanchadhaMaitriChakra(
  planets: PlanetPosition[]
): PanchadhaMaitriRow[] {
  const byId: Record<string, PlanetPosition> = {};
  for (const p of planets) {
    byId[p.id] = p;
  }

  return SEVEN_PLANET_IDS.map(pid => {
    const p = byId[pid] || planets[0];
    const relations = {} as PanchadhaMaitriRow['relations'];

    for (const otherId of SEVEN_PLANET_IDS) {
      if (otherId === pid) continue;
      const other = byId[otherId] || planets[0];
      const panchadha = getPanchadhaRelationship(pid, otherId, p.signIndex, other.signIndex);
      relations[otherId] = {
        panchadha
      };
    }

    return {
      planetId: pid,
      planetHindi: PLANET_HINDI_SHORT[pid],
      signIndex: p.signIndex,
      signHindi: p.signHindiName,
      relations
    };
  });
}

export interface BhavamadhyaDrishtiRow {
  houseNumber: number;
  signIndex: number;
  signHindiName: string;
  bhavamadhyaDegFormatted: string;
  occupantsHindi: string[];
  fullAspectsHindi: Array<{
    planetId: string;
    planetHindi: string;
    drishtiTypeHindi: string;
  }>;
}

/**
 * Computes the 12-house Bhavamadhya & Classical Parashari Planetary Aspects (Drishti) table.
 */
export function calculateBhavamadhyaDrishti(
  planets: PlanetPosition[],
  houses: HouseCusp[]
): BhavamadhyaDrishtiRow[] {
  const rows: BhavamadhyaDrishtiRow[] = [];

  for (let h = 1; h <= 12; h++) {
    const cusp = houses.find(c => c.houseNumber === h) || houses[h - 1] || houses[0];
    const occupants = planets
      .filter(p => p.house === h)
      .map(p => `${getVedicGrahaHindiName(p.id, p.hindiName)} (${p.degFormatted})`);

    const aspects: BhavamadhyaDrishtiRow['fullAspectsHindi'] = [];
    for (const p of planets) {
      const dist = ((h - p.house + 12) % 12) + 1;
      const pName = getVedicGrahaHindiName(p.id, p.hindiName);

      if (dist === 7) {
        aspects.push({
          planetId: p.id,
          planetHindi: pName,
          drishtiTypeHindi: '७वीं पूर्ण दृष्टि'
        });
      } else if (p.id === 'mars' && (dist === 4 || dist === 8)) {
        aspects.push({
          planetId: p.id,
          planetHindi: pName,
          drishtiTypeHindi: `${dist === 4 ? '४थी' : '८वीं'} विशेष दृष्टि`
        });
      } else if (
        (p.id === 'jupiter' || p.id === 'rahu' || p.id === 'ketu') &&
        (dist === 5 || dist === 9)
      ) {
        aspects.push({
          planetId: p.id,
          planetHindi: pName,
          drishtiTypeHindi: `${dist === 5 ? '५वीं' : '९वीं'} विशेष दृष्टि`
        });
      } else if (p.id === 'saturn' && (dist === 3 || dist === 10)) {
        aspects.push({
          planetId: p.id,
          planetHindi: pName,
          drishtiTypeHindi: `${dist === 3 ? '३री' : '१०वीं'} विशेष दृष्टि`
        });
      }
    }

    rows.push({
      houseNumber: h,
      signIndex: cusp.signIndex,
      signHindiName: cusp.signHindiName,
      bhavamadhyaDegFormatted: cusp.degFormatted,
      occupantsHindi: occupants,
      fullAspectsHindi: aspects
    });
  }

  return rows;
}

export interface LagnaShubhaAshubhaAnalysis {
  lagnaSignIndex: number;
  lagnaSignHindi: string;
  lagnaLordHindi: string;
  yogakarakaHindi: string;
  shubhaPlanetsHindi: string[];
  ashubhaPlanetsHindi: string[];
  marakaPlanetsHindi: string[];
  badhakeshHindi: string;
  planetClassifications: Array<{
    planetId: SevenPlanetId;
    planetHindi: string;
    ownedHouses: number[];
    placedHouse: number;
    placedSignHindi: string;
    functionalNatureHindi: 'योगकारक' | 'शुभ (कारक)' | 'सम / तटस्थ' | 'मारक' | 'अशुभ (पाप भावेश)';
  }>;
}

const SIGN_LORD_ID: readonly SevenPlanetId[] = [
  'mars',     // 0 Aries
  'venus',    // 1 Taurus
  'mercury',  // 2 Gemini
  'moon',     // 3 Cancer
  'sun',      // 4 Leo
  'mercury',  // 5 Virgo
  'venus',    // 6 Libra
  'mars',     // 7 Scorpio
  'jupiter',  // 8 Sagittarius
  'saturn',   // 9 Capricorn
  'saturn',   // 10 Aquarius
  'jupiter'   // 11 Pisces
];

/**
 * Evaluates classical Parashari Lagna-wise Functional Benefics (शुभ), Malefics (अशुभ),
 * Yogakaraka (योगकारक), Marakas (मारक), and Badhakesh (बाधकेश).
 */
export function calculateLagnaShubhaAshubha(
  ascendant: HouseCusp,
  planets: PlanetPosition[]
): LagnaShubhaAshubhaAnalysis {
  const lagnaIdx = ((ascendant.signIndex % 12) + 12) % 12;
  const lagnaMeta = ZODIAC_SIGNS[lagnaIdx];
  const lagnaLordId = SIGN_LORD_ID[lagnaIdx];
  const lagnaLordHindi = PLANET_HINDI_SHORT[lagnaLordId];

  // Badhaka house: Movable (0,3,6,9) -> 11th; Fixed (1,4,7,10) -> 9th; Dual (2,5,8,11) -> 7th
  const modality = lagnaIdx % 3;
  const badhakaHouse = modality === 0 ? 11 : modality === 1 ? 9 : 7;
  const badhakaSignIdx = (lagnaIdx + badhakaHouse - 1) % 12;
  const badhakeshId = SIGN_LORD_ID[badhakaSignIdx];
  const badhakeshHindi = `${PLANET_HINDI_SHORT[badhakeshId]} (भाव ${badhakaHouse})`;

  const shubhaList: string[] = [];
  const ashubhaList: string[] = [];
  const marakaList: string[] = [];
  let yogakarakaHindi = 'कोई एकल ग्रह नहीं (त्रिकोण-केंद्र युति से)';

  const planetClassifications = SEVEN_PLANET_IDS.map(pid => {
    const pName = PLANET_HINDI_SHORT[pid];
    const ownedHouses: number[] = [];
    for (let h = 1; h <= 12; h++) {
      const sIdx = (lagnaIdx + h - 1) % 12;
      if (SIGN_LORD_ID[sIdx] === pid) {
        ownedHouses.push(h);
      }
    }

    const ownsTrikona = ownedHouses.some(h => h === 1 || h === 5 || h === 9);
    const ownsKendra = ownedHouses.some(h => h === 4 || h === 7 || h === 10);
    const ownsTrika = ownedHouses.some(h => h === 3 || h === 6 || h === 8 || h === 12);
    const ownsMaraka = ownedHouses.some(h => h === 2 || h === 7);

    let functionalNatureHindi: LagnaShubhaAshubhaAnalysis['planetClassifications'][number]['functionalNatureHindi'] =
      'सम / तटस्थ';

    if (ownsTrikona && ownsKendra && !ownedHouses.includes(1)) {
      functionalNatureHindi = 'योगकारक';
      yogakarakaHindi = `${pName} (भाव ${ownedHouses.join(' व ')} स्वामी)`;
      shubhaList.push(pName);
    } else if (ownsTrikona) {
      functionalNatureHindi = 'शुभ (कारक)';
      shubhaList.push(pName);
    } else if (ownsMaraka && !ownsTrikona) {
      functionalNatureHindi = 'मारक';
      marakaList.push(pName);
    } else if (ownsTrika && !ownsTrikona) {
      functionalNatureHindi = 'अशुभ (पाप भावेश)';
      ashubhaList.push(pName);
    }

    const placed = planets.find(pl => pl.id === pid) || planets[0];
    return {
      planetId: pid,
      planetHindi: pName,
      ownedHouses,
      placedHouse: placed?.house || 1,
      placedSignHindi: placed?.signHindiName || '—',
      functionalNatureHindi
    };
  });

  return {
    lagnaSignIndex: lagnaIdx,
    lagnaSignHindi: lagnaMeta.hindiName,
    lagnaLordHindi,
    yogakarakaHindi,
    shubhaPlanetsHindi: shubhaList,
    ashubhaPlanetsHindi: ashubhaList,
    marakaPlanetsHindi: marakaList,
    badhakeshHindi,
    planetClassifications
  };
}

/**
 * Computes the 3 Rashis currently under Shani Sade Sati (12th, 1st, 2nd from Saturn)
 * and the 2 Rashis under Shani Dhaiya (4th & 8th from Moon -> Moon in 10th or 6th from Saturn).
 */
export function computeCurrentSadeSatiAndDhaiyaRashis(transitSaturnSignIndex: number): {
  saturnSignIndex: number;
  saturnSignHindiName: string;
  sadeSatiSummaryHindi: string;
  dhaiyaSummaryHindi: string;
  sadeSatiRashis: Array<{
    signIndex: number;
    signHindiName: string;
    phaseHindi: string;
  }>;
  dhaiyaRashis: Array<{
    signIndex: number;
    signHindiName: string;
    houseFromMoon: 4 | 8;
    labelHindi: string;
  }>;
} {
  const satIdx = ((Math.round(transitSaturnSignIndex) % 12) + 12) % 12;
  const prevSign = (satIdx + 11) % 12; // Saturn is in 2nd from this Moon sign (Setting phase)
  const currSign = satIdx;             // Saturn is in 1st from this Moon sign (Peak phase)
  const nextSign = (satIdx + 1) % 12;  // Saturn is in 12th from this Moon sign (Rising phase)

  // Dhaiya occurs when Saturn is in 4th or 8th from Natal Moon:
  // (satIdx - moonSign + 12) % 12 === 3 (4th house) => moonSign = (satIdx - 3 + 12) % 12 = (satIdx + 9) % 12
  // (satIdx - moonSign + 12) % 12 === 7 (8th house) => moonSign = (satIdx - 7 + 12) % 12 = (satIdx + 5) % 12
  const dhaiya4thMoonSign = (satIdx + 9) % 12;
  const dhaiya8thMoonSign = (satIdx + 5) % 12;

  const sadeSatiRashis = [
    {
      signIndex: prevSign,
      signHindiName: ZODIAC_SIGNS[prevSign].hindiName,
      phaseHindi: 'अंतिम चरण (द्वितीय भाव शनि)'
    },
    {
      signIndex: currSign,
      signHindiName: ZODIAC_SIGNS[currSign].hindiName,
      phaseHindi: 'मध्य (शिखर) चरण (जन्म राशि शनि)'
    },
    {
      signIndex: nextSign,
      signHindiName: ZODIAC_SIGNS[nextSign].hindiName,
      phaseHindi: 'प्रथम (उदय) चरण (द्वादश भाव शनि)'
    }
  ];

  const dhaiyaRashis: Array<{
    signIndex: number;
    signHindiName: string;
    houseFromMoon: 4 | 8;
    labelHindi: string;
  }> = [
    {
      signIndex: dhaiya4thMoonSign,
      signHindiName: ZODIAC_SIGNS[dhaiya4thMoonSign].hindiName,
      houseFromMoon: 4,
      labelHindi: 'चतुर्थ ढैय्या (कंटक शनि)'
    },
    {
      signIndex: dhaiya8thMoonSign,
      signHindiName: ZODIAC_SIGNS[dhaiya8thMoonSign].hindiName,
      houseFromMoon: 8,
      labelHindi: 'अष्टम ढैय्या (अष्टम शनि)'
    }
  ];

  const sadeSatiSummaryHindi = sadeSatiRashis
    .map(r => `${r.signHindiName} (${r.phaseHindi.split(' ')[0]} चरण)`)
    .join(', ');
  const dhaiyaSummaryHindi = dhaiyaRashis
    .map(r => `${r.signHindiName} (${r.houseFromMoon === 4 ? 'चतुर्थ' : 'अष्टम'} ढैय्या)`)
    .join(', ');

  return {
    saturnSignIndex: satIdx,
    saturnSignHindiName: ZODIAC_SIGNS[satIdx].hindiName,
    sadeSatiSummaryHindi,
    dhaiyaSummaryHindi,
    sadeSatiRashis,
    dhaiyaRashis
  };
}

/**
 * Returns ONLY "साढ़ेसाती" or "ढैय्या" when active for the given Natal Moon sign and Transit Saturn sign,
 * or `null` when neither is active.
 */
export function getActiveSadeSatiOrDhaiyaLabel(
  natalMoonSignIndex: number,
  transitSaturnSignIndex: number
): 'साढ़ेसाती' | 'ढैय्या' | null {
  if (!Number.isFinite(natalMoonSignIndex) || !Number.isFinite(transitSaturnSignIndex)) {
    return null;
  }
  const moonSign = ((Math.round(natalMoonSignIndex) % 12) + 12) % 12;
  const saturnSign = ((Math.round(transitSaturnSignIndex) % 12) + 12) % 12;
  const houseFromMoon = ((saturnSign - moonSign + 12) % 12) + 1;

  if (houseFromMoon === 12 || houseFromMoon === 1 || houseFromMoon === 2) {
    return 'साढ़ेसाती';
  }
  if (houseFromMoon === 4 || houseFromMoon === 8) {
    return 'ढैय्या';
  }
  return null;
}

/**
 * Offline calculation of current Transit Saturn's Nirayana Rashi index (0..11).
 */
export function resolveOfflineTransitSaturnSignIndex(
  referenceDate: Date = new Date(),
  latitude: number = 28.6139,
  longitude: number = 77.209,
  ayanamsha: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'
): number {
  const safeDate =
    referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())
      ? referenceDate
      : new Date();
  const safeLat = Number.isFinite(latitude) ? latitude : 28.6139;
  const safeLon = Number.isFinite(longitude) ? longitude : 77.209;
  const chart = calculateVedicPlanets(safeDate, safeLat, safeLon, ayanamsha);
  const saturn = chart.planets.find(p => p.id === 'saturn');
  return saturn ? saturn.signIndex : 11;
}
