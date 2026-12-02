import { type PlanetPosition, getVedicGrahaHindiName, ZODIAC_SIGNS } from './astronomy.ts';

export interface SarvatobhadraCell {
  row: number;
  col: number;
  type: 'swara' | 'nakshatra' | 'rashi' | 'akshara' | 'tithi';
  label: string;
  subLabel?: string;
  nakshatra28Index?: number; // 0..27 in 28-nakshatra scheme
  nakshatra27Index?: number; // 0..26 in 27-nakshatra scheme (undefined for Abhijit)
  rashiIndex?: number; // 0..11
  isJanmaNakshatra?: boolean;
  isJanmaRashi?: boolean;
  isLagnaRashi?: boolean;
  isNamaAkshara?: boolean;
  transitPlanets: {
    id: string;
    hindiName: string;
    isRetrograde: boolean;
    nature: 'shubha' | 'ashubha';
    speedFormatted?: string;
  }[];
  natalPlanets: {
    id: string;
    hindiName: string;
  }[];
  vedhaFrom: {
    planetId: string;
    planetHindiName: string;
    direction: 'वाम वेध (बायाँ)' | 'संमुख वेध (सामने)' | 'दक्षिण वेध (दायाँ)';
    nature: 'shubha' | 'ashubha';
    isRetrograde: boolean;
  }[];
}

export interface Nakshatra28Info {
  index28: number;
  index27?: number;
  hindiName: string;
  startDeg: number;
  endDeg: number;
  row: number;
  col: number;
  side: 'north' | 'east' | 'south' | 'west';
}

export interface PlanetNakshatraVedhaItem {
  planetId: string;
  planetHindiName: string;
  longitude: number;
  degFormatted: string;
  signHindiName: string;
  isRetrograde: boolean;
  speed: number;
  nature: 'shubha' | 'ashubha';
  occupiedNakshatra28: string;
  occupiedRow: number;
  occupiedCol: number;
  vamaVedha: {
    targetNakshatra: string;
    intersectedRashis: string[];
    intersectedAksharas: string[];
    intersectedTithis: string[];
    hitsJanmaNakshatra: boolean;
    hitsJanmaRashi: boolean;
    hitsLagnaRashi: boolean;
    hitsNamaAkshara: boolean;
    hitTransitPlanets: string[];
    hitNatalPlanets: string[];
  };
  sammukhaVedha: {
    targetNakshatra: string;
    intersectedRashis: string[];
    intersectedAksharas: string[];
    intersectedTithis: string[];
    hitsJanmaNakshatra: boolean;
    hitsJanmaRashi: boolean;
    hitsLagnaRashi: boolean;
    hitsNamaAkshara: boolean;
    hitTransitPlanets: string[];
    hitNatalPlanets: string[];
  };
  dakshinaVedha: {
    targetNakshatra: string;
    intersectedRashis: string[];
    intersectedAksharas: string[];
    intersectedTithis: string[];
    hitsJanmaNakshatra: boolean;
    hitsJanmaRashi: boolean;
    hitsLagnaRashi: boolean;
    hitsNamaAkshara: boolean;
    hitTransitPlanets: string[];
    hitNatalPlanets: string[];
  };
  overallImpactSummary: string;
}

export interface SarvatobhadraAnalysisResult {
  grid: SarvatobhadraCell[][];
  janmaNakshatra28: string;
  janmaRashiHindi: string;
  lagnaRashiHindi: string;
  detectedNamaAkshara: string;
  planetVedhaList: PlanetNakshatraVedhaItem[];
  janmaNakshatraVedhas: {
    planetHindiName: string;
    fromNakshatra: string;
    direction: string;
    nature: 'shubha' | 'ashubha';
    isRetrograde: boolean;
  }[];
  janmaRashiVedhas: {
    planetHindiName: string;
    fromNakshatra: string;
    direction: string;
    nature: 'shubha' | 'ashubha';
    isRetrograde: boolean;
  }[];
  namaAksharaVedhas: {
    planetHindiName: string;
    fromNakshatra: string;
    direction: string;
    nature: 'shubha' | 'ashubha';
    isRetrograde: boolean;
  }[];
}

export interface ShubhaAshubhaVedhaRow {
  planetId: string;
  planetHindiName: string;
  transitSignHindi: string;
  transitNakshatraHindi: string;
  degFormatted: string;
  isRetrograde: boolean;
  speed: number;
  houseFromMoon: number;
  houseFromLagna: number;
  classicalShubhaHouses: number[];
  vedhaMapText: string;
  pairedVedhaHouse: number | null;
  isRawShubha: boolean;
  isVedhaBlocked: boolean;
  obstructingPlanets: string[];
  exemptPlanetsInVedhaHouse: string[];
  isVipareetaVedha: boolean;
  vipareetaHelpingPlanets: string[];
  exceptionRuleNote?: string;
}

export interface ShubhaAshubhaVedhaSummary {
  rows: ShubhaAshubhaVedhaRow[];
  netShubhaCount: number;
  vedhaBlockedCount: number;
  vipareetaCount: number;
  ashubhaCount: number;
}

export interface TaraDefinition {
  taraNumber: number; // 1..9
  taraName: string;
  taraLord: string;
  nature: 'अति शुभ' | 'शुभ' | 'मध्यम' | 'अशुभ' | 'अति अशुभ';
  isAuspicious: boolean;
}

export interface PlanetTarabalaRow {
  planetId: string;
  planetHindiName: string;
  transitNakshatraIndex: number;
  transitNakshatraHindi: string;
  pada: number;
  isRetrograde: boolean;
  speed: number;
  distanceFromJanma: number; // 1..27
  paryaya: 1 | 2 | 3;
  paryayaLabel: string;
  taraNumber: number; // 1..9
  taraName: string;
  taraLord: string;
  nature: 'अति शुभ' | 'शुभ' | 'मध्यम' | 'अशुभ' | 'अति अशुभ';
  isAuspicious: boolean;
  specialRuleNote: string;
  positionText: string;
}

export interface TaraCycleMatrixRow {
  tara: TaraDefinition;
  paryaya1: {
    nakshatraIndex: number;
    nakshatraHindi: string;
    distance: number;
    transitPlanets: string[];
    natalPlanets: string[];
  };
  paryaya2: {
    nakshatraIndex: number;
    nakshatraHindi: string;
    distance: number;
    transitPlanets: string[];
    natalPlanets: string[];
  };
  paryaya3: {
    nakshatraIndex: number;
    nakshatraHindi: string;
    distance: number;
    transitPlanets: string[];
    natalPlanets: string[];
  };
}

export interface TarabalaChakraResult {
  janmaNakshatraIndex: number;
  janmaNakshatraHindi: string;
  janmaRashiHindi: string;
  transitMoonNakshatraHindi: string;
  chandrabalaHouse: number;
  isChandrabalaShubha: boolean;
  chandrabalaNote: string;
  planetTarabalaRows: PlanetTarabalaRow[];
  taraMatrix: TaraCycleMatrixRow[];
  auspiciousPlanetCount: number;
  inauspiciousPlanetCount: number;
}

export const NAKSHATRA_27_HINDI_NAMES = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वाफाल्गुनी', 'उत्तराफाल्गुनी', 'हस्त', 'चित्रा', 'स्वाती', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती'
];

// ============================================================================
// 1. 28 NAKSHATRAS & SARVATOBHADRA CHAKRA CONSTANTS
// ============================================================================

export const NAKSHATRAS_28: Nakshatra28Info[] = [
  // 0: Ashwini (West col 0, row 2)
  { index28: 0, index27: 0, hindiName: 'अश्विनी', startDeg: 0, endDeg: 40 / 3, row: 2, col: 0, side: 'west' },
  // 1: Bharani (West col 0, row 1)
  { index28: 1, index27: 1, hindiName: 'भरणी', startDeg: 40 / 3, endDeg: 80 / 3, row: 1, col: 0, side: 'west' },
  // 2..8: North side (row 0, cols 1..7) -> Krittika to Ashlesha
  { index28: 2, index27: 2, hindiName: 'कृत्तिका', startDeg: 80 / 3, endDeg: 40, row: 0, col: 1, side: 'north' },
  { index28: 3, index27: 3, hindiName: 'रोहिणी', startDeg: 40, endDeg: 160 / 3, row: 0, col: 2, side: 'north' },
  { index28: 4, index27: 4, hindiName: 'मृगशिरा', startDeg: 160 / 3, endDeg: 200 / 3, row: 0, col: 3, side: 'north' },
  { index28: 5, index27: 5, hindiName: 'आर्द्रा', startDeg: 200 / 3, endDeg: 80, row: 0, col: 4, side: 'north' },
  { index28: 6, index27: 6, hindiName: 'पुनर्वसु', startDeg: 80, endDeg: 280 / 3, row: 0, col: 5, side: 'north' },
  { index28: 7, index27: 7, hindiName: 'पुष्य', startDeg: 280 / 3, endDeg: 320 / 3, row: 0, col: 6, side: 'north' },
  { index28: 8, index27: 8, hindiName: 'आश्लेषा', startDeg: 320 / 3, endDeg: 120, row: 0, col: 7, side: 'north' },
  // 9..15: East side (col 8, rows 1..7) -> Magha to Vishakha
  { index28: 9, index27: 9, hindiName: 'मघा', startDeg: 120, endDeg: 400 / 3, row: 1, col: 8, side: 'east' },
  { index28: 10, index27: 10, hindiName: 'पू.फाल्गुनी', startDeg: 400 / 3, endDeg: 440 / 3, row: 2, col: 8, side: 'east' },
  { index28: 11, index27: 11, hindiName: 'उ.फाल्गुनी', startDeg: 440 / 3, endDeg: 160, row: 3, col: 8, side: 'east' },
  { index28: 12, index27: 12, hindiName: 'हस्त', startDeg: 160, endDeg: 520 / 3, row: 4, col: 8, side: 'east' },
  { index28: 13, index27: 13, hindiName: 'चित्रा', startDeg: 520 / 3, endDeg: 560 / 3, row: 5, col: 8, side: 'east' },
  { index28: 14, index27: 14, hindiName: 'स्वाती', startDeg: 560 / 3, endDeg: 200, row: 6, col: 8, side: 'east' },
  { index28: 15, index27: 15, hindiName: 'विशाखा', startDeg: 200, endDeg: 640 / 3, row: 7, col: 8, side: 'east' },
  // 16..22: South side (row 8, cols 7..1) -> Anuradha to Shravana (including Abhijit)
  { index28: 16, index27: 16, hindiName: 'अनुराधा', startDeg: 640 / 3, endDeg: 680 / 3, row: 8, col: 7, side: 'south' },
  { index28: 17, index27: 17, hindiName: 'ज्येष्ठा', startDeg: 680 / 3, endDeg: 240, row: 8, col: 6, side: 'south' },
  { index28: 18, index27: 18, hindiName: 'मूल', startDeg: 240, endDeg: 760 / 3, row: 8, col: 5, side: 'south' },
  { index28: 19, index27: 19, hindiName: 'पूर्वाषाढ़ा', startDeg: 760 / 3, endDeg: 800 / 3, row: 8, col: 4, side: 'south' },
  { index28: 20, index27: 20, hindiName: 'उत्तराषाढ़ा', startDeg: 800 / 3, endDeg: 276 + 40 / 60, row: 8, col: 3, side: 'south' },
  { index28: 21, index27: undefined, hindiName: 'अभिजित', startDeg: 276 + 40 / 60, endDeg: 280 + 53 / 60 + 20 / 3600, row: 8, col: 2, side: 'south' },
  { index28: 22, index27: 21, hindiName: 'श्रवण', startDeg: 280 + 53 / 60 + 20 / 3600, endDeg: 880 / 3, row: 8, col: 1, side: 'south' },
  // 23..27: West side (col 0, rows 7..3) -> Dhanishta to Revati
  { index28: 23, index27: 22, hindiName: 'धनिष्ठा', startDeg: 880 / 3, endDeg: 306 + 40 / 60, row: 7, col: 0, side: 'west' },
  { index28: 24, index27: 23, hindiName: 'शतभिषा', startDeg: 306 + 40 / 60, endDeg: 320, row: 6, col: 0, side: 'west' },
  { index28: 25, index27: 24, hindiName: 'पू.भाद्रपद', startDeg: 320, endDeg: 333 + 20 / 60, row: 5, col: 0, side: 'west' },
  { index28: 26, index27: 25, hindiName: 'उ.भाद्रपद', startDeg: 333 + 20 / 60, endDeg: 346 + 40 / 60, row: 4, col: 0, side: 'west' },
  { index28: 27, index27: 26, hindiName: 'रेवती', startDeg: 346 + 40 / 60, endDeg: 360, row: 3, col: 0, side: 'west' },
];

export function getNakshatra28FromLongitude(longitude: number): Nakshatra28Info {
  const norm = ((longitude % 360) + 360) % 360;
  for (const nak of NAKSHATRAS_28) {
    if (norm >= nak.startDeg && norm < nak.endDeg) {
      return nak;
    }
  }
  return NAKSHATRAS_28[27];
}

const NATURAL_SHUBHA_PLANETS_LOWER = new Set(['jupiter', 'venus', 'mercury', 'moon']);

function getPlanetVedhaNature(planetId: string): 'shubha' | 'ashubha' {
  return NATURAL_SHUBHA_PLANETS_LOWER.has(planetId.toLowerCase()) ? 'shubha' : 'ashubha';
}

function getPureHindiPlanetName(p: PlanetPosition): string {
  return getVedicGrahaHindiName(p.id, p.hindiName);
}

interface StaticCellDef {
  type: 'swara' | 'nakshatra' | 'rashi' | 'akshara' | 'tithi';
  label: string;
  subLabel?: string;
  rashiIndex?: number;
}

const INNER_SBC_CELLS: Record<string, StaticCellDef> = {
  // 4 Corners (16 Swaras)
  '0,0': { type: 'swara', label: 'अ आ इ ई', subLabel: 'ईशान स्वर' },
  '0,8': { type: 'swara', label: 'उ ऊ ऋ ॠ', subLabel: 'अग्नि स्वर' },
  '8,8': { type: 'swara', label: 'ऌ ॡ ए ऐ', subLabel: 'नैऋत्य स्वर' },
  '8,0': { type: 'swara', label: 'ओ औ अं अः', subLabel: 'वायव्य स्वर' },

  // Row 1 (cols 1..7)
  '1,1': { type: 'akshara', label: 'अ', subLabel: 'अक्षर' },
  '1,2': { type: 'akshara', label: 'ल', subLabel: 'अक्षर' },
  '1,3': { type: 'akshara', label: 'व', subLabel: 'अक्षर' },
  '1,4': { type: 'akshara', label: 'क', subLabel: 'अक्षर' },
  '1,5': { type: 'akshara', label: 'ह', subLabel: 'अक्षर' },
  '1,6': { type: 'akshara', label: 'द', subLabel: 'अक्षर' },
  '1,7': { type: 'akshara', label: 'उ', subLabel: 'अक्षर' },

  // Row 2 (cols 1..7) -> contains Meena (2,3), Mesha (2,4), Vrishabha (2,5)
  '2,1': { type: 'akshara', label: 'म', subLabel: 'अक्षर' },
  '2,2': { type: 'akshara', label: 'आ', subLabel: 'अक्षर' },
  '2,3': { type: 'rashi', label: 'मीन', subLabel: 'राशि 12', rashiIndex: 11 },
  '2,4': { type: 'rashi', label: 'मेष', subLabel: 'राशि 1', rashiIndex: 0 },
  '2,5': { type: 'rashi', label: 'वृषभ', subLabel: 'राशि 2', rashiIndex: 1 },
  '2,6': { type: 'akshara', label: 'ऊ', subLabel: 'अक्षर' },
  '2,7': { type: 'akshara', label: 'ट', subLabel: 'अक्षर' },

  // Row 3 (cols 1..7) -> contains Kumbha (3,2), Center Tithis, Mithuna (3,6)
  '3,1': { type: 'akshara', label: 'प', subLabel: 'अक्षर' },
  '3,2': { type: 'rashi', label: 'कुंभ', subLabel: 'राशि 11', rashiIndex: 10 },
  '3,3': { type: 'akshara', label: 'इ', subLabel: 'स्वर/अक्षर' },
  '3,4': { type: 'tithi', label: 'नन्दा', subLabel: 'मंगल • 1,6,11' },
  '3,5': { type: 'akshara', label: 'ऋ', subLabel: 'स्वर/अक्षर' },
  '3,6': { type: 'rashi', label: 'मिथुन', subLabel: 'राशि 3', rashiIndex: 2 },
  '3,7': { type: 'akshara', label: 'ण', subLabel: 'अक्षर' },

  // Row 4 (cols 1..7) -> contains Makara (4,2), Tithis (Bhadra, Purna, Rikta), Karka (4,6)
  '4,1': { type: 'akshara', label: 'र', subLabel: 'अक्षर' },
  '4,2': { type: 'rashi', label: 'मकर', subLabel: 'राशि 10', rashiIndex: 9 },
  '4,3': { type: 'tithi', label: 'रिक्ता', subLabel: 'शनि • 4,9,14' },
  '4,4': { type: 'tithi', label: 'पूर्णा', subLabel: 'गुरु/शुक्र • 5,10,15,30' },
  '4,5': { type: 'tithi', label: 'भद्रा', subLabel: 'बुध • 2,7,12' },
  '4,6': { type: 'rashi', label: 'कर्क', subLabel: 'राशि 4', rashiIndex: 3 },
  '4,7': { type: 'akshara', label: 'ख', subLabel: 'अक्षर' },

  // Row 5 (cols 1..7) -> contains Dhanu (5,2), Tithi Jaya (5,4), Simha (5,6)
  '5,1': { type: 'akshara', label: 'त', subLabel: 'अक्षर' },
  '5,2': { type: 'rashi', label: 'धनु', subLabel: 'राशि 9', rashiIndex: 8 },
  '5,3': { type: 'akshara', label: 'ओ', subLabel: 'स्वर/अक्षर' },
  '5,4': { type: 'tithi', label: 'जया', subLabel: 'सूर्य/चंद्र • 3,8,13' },
  '5,5': { type: 'akshara', label: 'ए', subLabel: 'स्वर/अक्षर' },
  '5,6': { type: 'rashi', label: 'सिंह', subLabel: 'राशि 5', rashiIndex: 4 },
  '5,7': { type: 'akshara', label: 'ग', subLabel: 'अक्षर' },

  // Row 6 (cols 1..7) -> contains Vrishchika (6,3), Tula (6,4), Kanya (6,5)
  '6,1': { type: 'akshara', label: 'न', subLabel: 'अक्षर' },
  '6,2': { type: 'akshara', label: 'औ', subLabel: 'अक्षर' },
  '6,3': { type: 'rashi', label: 'वृश्चिक', subLabel: 'राशि 8', rashiIndex: 7 },
  '6,4': { type: 'rashi', label: 'तुला', subLabel: 'राशि 7', rashiIndex: 6 },
  '6,5': { type: 'rashi', label: 'कन्या', subLabel: 'राशि 6', rashiIndex: 5 },
  '6,6': { type: 'akshara', label: 'ऐ', subLabel: 'अक्षर' },
  '6,7': { type: 'akshara', label: 'स', subLabel: 'अक्षर' },

  // Row 7 (cols 1..7)
  '7,1': { type: 'akshara', label: 'य', subLabel: 'अक्षर' },
  '7,2': { type: 'akshara', label: 'भ', subLabel: 'अक्षर' },
  '7,3': { type: 'akshara', label: 'ज', subLabel: 'अक्षर' },
  '7,4': { type: 'akshara', label: 'छ', subLabel: 'अक्षर' },
  '7,5': { type: 'akshara', label: 'ध', subLabel: 'अक्षर' },
  '7,6': { type: 'akshara', label: 'च', subLabel: 'अक्षर' },
  '7,7': { type: 'akshara', label: 'लृ', subLabel: 'अक्षर' },
};

function traceGridRay(startRow: number, startCol: number, dRow: number, dCol: number): { row: number; col: number }[] {
  const path: { row: number; col: number }[] = [];
  let r = startRow + dRow;
  let c = startCol + dCol;
  while (r >= 0 && r <= 8 && c >= 0 && c <= 8) {
    path.push({ row: r, col: c });
    r += dRow;
    c += dCol;
  }
  return path;
}

function getThreeVedhaRaysForPerimeterCell(row: number, col: number, side: 'north' | 'east' | 'south' | 'west') {
  if (side === 'north') {
    return {
      vama: traceGridRay(row, col, 1, 1),
      sammukha: traceGridRay(row, col, 1, 0),
      dakshina: traceGridRay(row, col, 1, -1),
    };
  }
  if (side === 'east') {
    return {
      vama: traceGridRay(row, col, 1, -1),
      sammukha: traceGridRay(row, col, 0, -1),
      dakshina: traceGridRay(row, col, -1, -1),
    };
  }
  if (side === 'south') {
    return {
      vama: traceGridRay(row, col, -1, -1),
      sammukha: traceGridRay(row, col, -1, 0),
      dakshina: traceGridRay(row, col, -1, 1),
    };
  }
  return {
    vama: traceGridRay(row, col, -1, 1),
    sammukha: traceGridRay(row, col, 0, 1),
    dakshina: traceGridRay(row, col, 1, 1),
  };
}

function detectNamaAksharaCellLabel(personName: string): string {
  const trimmed = (personName || '').trim();
  if (!trimmed) return 'क';
  const firstChar = trimmed[0].toUpperCase();
  const latinToHindiMap: Record<string, string> = {
    A: 'अ', B: 'भ', C: 'च', D: 'द', E: 'ए', F: 'प', G: 'ग', H: 'ह',
    I: 'इ', J: 'ज', K: 'क', L: 'ल', M: 'म', N: 'न', O: 'ओ', P: 'प',
    Q: 'क', R: 'र', S: 'स', T: 'त', U: 'उ', V: 'व', W: 'व', X: 'ख',
    Y: 'य', Z: 'ज',
  };
  if (latinToHindiMap[firstChar]) {
    return latinToHindiMap[firstChar];
  }
  return firstChar;
}

export function calculateSarvatobhadraAndNakshatraVedha(
  natalPlanets: PlanetPosition[],
  transitPlanets: PlanetPosition[],
  natalAscendantSignIndex: number,
  personName: string = ''
): SarvatobhadraAnalysisResult {
  const grid: SarvatobhadraCell[][] = [];
  for (let r = 0; r < 9; r++) {
    const rowCells: SarvatobhadraCell[] = [];
    for (let c = 0; c < 9; c++) {
      const key = `${r},${c}`;
      const staticDef = INNER_SBC_CELLS[key];
      if (staticDef) {
        rowCells.push({
          row: r,
          col: c,
          type: staticDef.type,
          label: staticDef.label,
          subLabel: staticDef.subLabel,
          rashiIndex: staticDef.rashiIndex,
          transitPlanets: [],
          natalPlanets: [],
          vedhaFrom: [],
        });
      } else {
        rowCells.push({
          row: r,
          col: c,
          type: 'nakshatra',
          label: '',
          transitPlanets: [],
          natalPlanets: [],
          vedhaFrom: [],
        });
      }
    }
    grid.push(rowCells);
  }

  for (const nak of NAKSHATRAS_28) {
    const cell = grid[nak.row][nak.col];
    cell.type = 'nakshatra';
    cell.label = nak.hindiName;
    cell.subLabel = `नक्षत्र ${nak.index28 + 1}`;
    cell.nakshatra28Index = nak.index28;
    cell.nakshatra27Index = nak.index27;
  }

  const natalMoon = natalPlanets.find((p) => p.id.toLowerCase() === 'moon') || natalPlanets[0];
  const janmaNak28 = getNakshatra28FromLongitude(natalMoon ? natalMoon.longitude : 0);
  const janmaRashiIndex = natalMoon ? natalMoon.signIndex : 0;
  const detectedAkshara = detectNamaAksharaCellLabel(personName);

  grid[janmaNak28.row][janmaNak28.col].isJanmaNakshatra = true;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = grid[r][c];
      if (cell.type === 'rashi') {
        if (cell.rashiIndex === janmaRashiIndex) cell.isJanmaRashi = true;
        if (cell.rashiIndex === natalAscendantSignIndex) cell.isLagnaRashi = true;
      }
      if (cell.type === 'akshara' && cell.label === detectedAkshara) {
        cell.isNamaAkshara = true;
      }
    }
  }

  for (const np of natalPlanets) {
    const nak28 = getNakshatra28FromLongitude(np.longitude);
    grid[nak28.row][nak28.col].natalPlanets.push({
      id: np.id,
      hindiName: getPureHindiPlanetName(np),
    });
  }

  for (const tp of transitPlanets) {
    const nak28 = getNakshatra28FromLongitude(tp.longitude);
    grid[nak28.row][nak28.col].transitPlanets.push({
      id: tp.id,
      hindiName: getPureHindiPlanetName(tp),
      isRetrograde: tp.isRetrograde,
      nature: getPlanetVedhaNature(tp.id),
    });
  }

  const planetVedhaList: PlanetNakshatraVedhaItem[] = [];
  const janmaNakshatraVedhas: SarvatobhadraAnalysisResult['janmaNakshatraVedhas'] = [];
  const janmaRashiVedhas: SarvatobhadraAnalysisResult['janmaRashiVedhas'] = [];
  const namaAksharaVedhas: SarvatobhadraAnalysisResult['namaAksharaVedhas'] = [];

  const analyzeRay = (
    rayCoords: { row: number; col: number }[],
    tp: PlanetPosition,
    directionLabel: 'वाम वेध (बायाँ)' | 'संमुख वेध (सामने)' | 'दक्षिण वेध (दायाँ)',
    fromNakName: string
  ) => {
    let targetNakshatra = 'कोना / स्वर';
    const intersectedRashis: string[] = [];
    const intersectedAksharas: string[] = [];
    const intersectedTithis: string[] = [];
    let hitsJanmaNakshatra = false;
    let hitsJanmaRashi = false;
    let hitsLagnaRashi = false;
    let hitsNamaAkshara = false;
    const hitTransitPlanets: string[] = [];
    const hitNatalPlanets: string[] = [];
    const nature = getPlanetVedhaNature(tp.id);
    const tpHindi = getPureHindiPlanetName(tp);

    for (const coord of rayCoords) {
      const targetCell = grid[coord.row][coord.col];
      targetCell.vedhaFrom.push({
        planetId: tp.id,
        planetHindiName: tpHindi,
        direction: directionLabel,
        nature,
        isRetrograde: tp.isRetrograde,
      });

      if (targetCell.type === 'nakshatra') {
        targetNakshatra = targetCell.label;
        if (targetCell.isJanmaNakshatra) {
          hitsJanmaNakshatra = true;
          janmaNakshatraVedhas.push({
            planetHindiName: tpHindi,
            fromNakshatra: fromNakName,
            direction: directionLabel,
            nature,
            isRetrograde: tp.isRetrograde,
          });
        }
        for (const t of targetCell.transitPlanets) {
          if (t.id.toLowerCase() !== tp.id.toLowerCase()) hitTransitPlanets.push(t.hindiName);
        }
        for (const n of targetCell.natalPlanets) {
          hitNatalPlanets.push(n.hindiName);
        }
      } else if (targetCell.type === 'swara') {
        targetNakshatra = `स्वर (${targetCell.label})`;
      } else if (targetCell.type === 'rashi') {
        intersectedRashis.push(targetCell.label);
        if (targetCell.isJanmaRashi) {
          hitsJanmaRashi = true;
          janmaRashiVedhas.push({
            planetHindiName: tpHindi,
            fromNakshatra: fromNakName,
            direction: directionLabel,
            nature,
            isRetrograde: tp.isRetrograde,
          });
        }
        if (targetCell.isLagnaRashi) {
          hitsLagnaRashi = true;
        }
      } else if (targetCell.type === 'akshara') {
        intersectedAksharas.push(targetCell.label);
        if (targetCell.isNamaAkshara) {
          hitsNamaAkshara = true;
          namaAksharaVedhas.push({
            planetHindiName: tpHindi,
            fromNakshatra: fromNakName,
            direction: directionLabel,
            nature,
            isRetrograde: tp.isRetrograde,
          });
        }
      } else if (targetCell.type === 'tithi') {
        intersectedTithis.push(targetCell.label);
      }
    }

    return {
      targetNakshatra,
      intersectedRashis,
      intersectedAksharas,
      intersectedTithis,
      hitsJanmaNakshatra,
      hitsJanmaRashi,
      hitsLagnaRashi,
      hitsNamaAkshara,
      hitTransitPlanets,
      hitNatalPlanets,
    };
  };

  for (const tp of transitPlanets) {
    const nak28 = getNakshatra28FromLongitude(tp.longitude);
    const rays = getThreeVedhaRaysForPerimeterCell(nak28.row, nak28.col, nak28.side);
    const tpHindi = getPureHindiPlanetName(tp);

    const vama = analyzeRay(rays.vama, tp, 'वाम वेध (बायाँ)', nak28.hindiName);
    const sammukha = analyzeRay(rays.sammukha, tp, 'संमुख वेध (सामने)', nak28.hindiName);
    const dakshina = analyzeRay(rays.dakshina, tp, 'दक्षिण वेध (दायाँ)', nak28.hindiName);

    const isOnJanmaNak = nak28.index28 === janmaNak28.index28;
    const nature = getPlanetVedhaNature(tp.id);
    if (isOnJanmaNak) {
      janmaNakshatraVedhas.push({
        planetHindiName: tpHindi,
        fromNakshatra: nak28.hindiName,
        direction: 'जन्म नक्षत्र पर गोचर (प्रत्यक्ष युति वेध)',
        nature,
        isRetrograde: tp.isRetrograde,
      });
    }

    const hitPoints: string[] = [];
    if (isOnJanmaNak) hitPoints.push('जन्म नक्षत्र युति');
    if (vama.hitsJanmaNakshatra || sammukha.hitsJanmaNakshatra || dakshina.hitsJanmaNakshatra) {
      hitPoints.push('जन्म नक्षत्र वेध');
    }
    if (vama.hitsJanmaRashi || sammukha.hitsJanmaRashi || dakshina.hitsJanmaRashi) {
      hitPoints.push('जन्म राशि वेध');
    }
    if (vama.hitsLagnaRashi || sammukha.hitsLagnaRashi || dakshina.hitsLagnaRashi) {
      hitPoints.push('लग्न राशि वेध');
    }
    if (vama.hitsNamaAkshara || sammukha.hitsNamaAkshara || dakshina.hitsNamaAkshara) {
      hitPoints.push(`नामाक्षर (${detectedAkshara}) वेध`);
    }

    const overallImpactSummary =
      hitPoints.length > 0
        ? hitPoints.join(', ')
        : `सामान्य गोचर वेध (${vama.targetNakshatra}, ${sammukha.targetNakshatra}, ${dakshina.targetNakshatra})`;

    planetVedhaList.push({
      planetId: tp.id,
      planetHindiName: tpHindi,
      longitude: tp.longitude,
      degFormatted: tp.degFormatted,
      signHindiName: tp.signHindiName,
      isRetrograde: tp.isRetrograde,
      speed: tp.speed,
      nature,
      occupiedNakshatra28: nak28.hindiName,
      occupiedRow: nak28.row,
      occupiedCol: nak28.col,
      vamaVedha: vama,
      sammukhaVedha: sammukha,
      dakshinaVedha: dakshina,
      overallImpactSummary,
    });
  }

  return {
    grid,
    janmaNakshatra28: janmaNak28.hindiName,
    janmaRashiHindi: ZODIAC_SIGNS[janmaRashiIndex]?.hindiName || 'मेष',
    lagnaRashiHindi: ZODIAC_SIGNS[natalAscendantSignIndex]?.hindiName || 'मेष',
    detectedNamaAkshara: detectedAkshara,
    planetVedhaList,
    janmaNakshatraVedhas,
    janmaRashiVedhas,
    namaAksharaVedhas,
  };
}

// ============================================================================
// 2. SHUBHA-ASHUBHA GOCHAR BHAVA VEDHA (CLASSICAL PHALADEEPIKA / BRIHAT SAMHITA)
// ============================================================================

export const CLASSICAL_GOCHAR_VEDHA_RULES: Record<
  string,
  {
    shubhaToVedha: Record<number, number>;
    exemptPlanetIdsLower: string[];
    exceptionText?: string;
  }
> = {
  sun: {
    shubhaToVedha: { 3: 9, 6: 12, 10: 4, 11: 5 },
    exemptPlanetIdsLower: ['saturn'],
    exceptionText: 'सूर्य-शनि पिता-पुत्र होने से एक-दूसरे को वेध नहीं देते',
  },
  moon: {
    shubhaToVedha: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
    exemptPlanetIdsLower: ['mercury'],
    exceptionText: 'चंद्र-बुध एक-दूसरे को वेध नहीं देते',
  },
  mars: {
    shubhaToVedha: { 3: 12, 6: 9, 11: 5 },
    exemptPlanetIdsLower: [],
  },
  mercury: {
    shubhaToVedha: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
    exemptPlanetIdsLower: ['moon'],
    exceptionText: 'बुध-चंद्र एक-दूसरे को वेध नहीं देते',
  },
  jupiter: {
    shubhaToVedha: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
    exemptPlanetIdsLower: [],
  },
  venus: {
    shubhaToVedha: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
    exemptPlanetIdsLower: [],
  },
  saturn: {
    shubhaToVedha: { 3: 12, 6: 9, 11: 5 },
    exemptPlanetIdsLower: ['sun'],
    exceptionText: 'शनि-सूर्य एक-दूसरे को वेध नहीं देते',
  },
  rahu: {
    shubhaToVedha: { 3: 12, 6: 9, 11: 5 },
    exemptPlanetIdsLower: [],
  },
  ketu: {
    shubhaToVedha: { 3: 12, 6: 9, 11: 5 },
    exemptPlanetIdsLower: [],
  },
};

export function calculateShubhaAshubhaGocharVedha(
  natalMoonSignIndex: number,
  natalLagnaSignIndex: number,
  transitPlanets: PlanetPosition[]
): ShubhaAshubhaVedhaSummary {
  const houseOccupants: Record<number, PlanetPosition[]> = {};
  for (let h = 1; h <= 12; h++) houseOccupants[h] = [];

  for (const tp of transitPlanets) {
    const houseFromMoon = ((tp.signIndex - natalMoonSignIndex + 12) % 12) + 1;
    houseOccupants[houseFromMoon].push(tp);
  }

  const rows: ShubhaAshubhaVedhaRow[] = [];
  let netShubhaCount = 0;
  let vedhaBlockedCount = 0;
  let vipareetaCount = 0;
  let ashubhaCount = 0;

  for (const tp of transitPlanets) {
    const lowerId = tp.id.toLowerCase();
    const tpHindi = getPureHindiPlanetName(tp);
    const rule = CLASSICAL_GOCHAR_VEDHA_RULES[lowerId] || CLASSICAL_GOCHAR_VEDHA_RULES.mars;
    const houseFromMoon = ((tp.signIndex - natalMoonSignIndex + 12) % 12) + 1;
    const houseFromLagna = ((tp.signIndex - natalLagnaSignIndex + 12) % 12) + 1;

    const classicalShubhaHouses = Object.keys(rule.shubhaToVedha).map(Number);
    const vedhaMapText = classicalShubhaHouses
      .map((sh) => `${sh}→${rule.shubhaToVedha[sh]}`)
      .join(', ');

    const isRawShubha = classicalShubhaHouses.includes(houseFromMoon);

    let pairedVedhaHouse: number | null = null;
    let isVedhaBlocked = false;
    const obstructingPlanets: string[] = [];
    const exemptPlanetsInVedhaHouse: string[] = [];
    let isVipareetaVedha = false;
    const vipareetaHelpingPlanets: string[] = [];

    if (isRawShubha) {
      pairedVedhaHouse = rule.shubhaToVedha[houseFromMoon] ?? null;
      if (pairedVedhaHouse !== null) {
        const occupants = houseOccupants[pairedVedhaHouse] || [];
        for (const occ of occupants) {
          if (occ.id.toLowerCase() === lowerId) continue;
          const occHindi = getPureHindiPlanetName(occ);
          if (rule.exemptPlanetIdsLower.includes(occ.id.toLowerCase())) {
            exemptPlanetsInVedhaHouse.push(occHindi);
          } else {
            obstructingPlanets.push(occHindi);
          }
        }
      }
      isVedhaBlocked = obstructingPlanets.length > 0;
    } else {
      const matchingShubhaHouses = classicalShubhaHouses.filter(
        (sh) => rule.shubhaToVedha[sh] === houseFromMoon
      );
      if (matchingShubhaHouses.length > 0) {
        pairedVedhaHouse = matchingShubhaHouses[0];
        for (const sh of matchingShubhaHouses) {
          const occupants = houseOccupants[sh] || [];
          for (const occ of occupants) {
            if (occ.id.toLowerCase() === lowerId) continue;
            const occHindi = getPureHindiPlanetName(occ);
            if (!rule.exemptPlanetIdsLower.includes(occ.id.toLowerCase())) {
              vipareetaHelpingPlanets.push(`${occHindi} (${sh}वें भाव में)`);
            }
          }
        }
        isVipareetaVedha = vipareetaHelpingPlanets.length > 0;
      }
    }

    if (isRawShubha && !isVedhaBlocked) {
      netShubhaCount++;
    } else if (isRawShubha && isVedhaBlocked) {
      vedhaBlockedCount++;
    } else if (!isRawShubha && isVipareetaVedha) {
      vipareetaCount++;
    } else {
      ashubhaCount++;
    }

    rows.push({
      planetId: tp.id,
      planetHindiName: tpHindi,
      transitSignHindi: tp.signHindiName,
      transitNakshatraHindi: tp.nakshatraHindiName,
      degFormatted: tp.degFormatted,
      isRetrograde: tp.isRetrograde,
      speed: tp.speed,
      houseFromMoon,
      houseFromLagna,
      classicalShubhaHouses,
      vedhaMapText,
      pairedVedhaHouse,
      isRawShubha,
      isVedhaBlocked,
      obstructingPlanets,
      exemptPlanetsInVedhaHouse,
      isVipareetaVedha,
      vipareetaHelpingPlanets,
      exceptionRuleNote: rule.exceptionText,
    });
  }

  return {
    rows,
    netShubhaCount,
    vedhaBlockedCount,
    vipareetaCount,
    ashubhaCount,
  };
}

// ============================================================================
// 3. TARABALA CHAKRA (9 TARAS × 3 PARYAYAS = 27 NAKSHATRAS)
// ============================================================================

export const NINE_TARAS: TaraDefinition[] = [
  {
    taraNumber: 1,
    taraName: 'जन्म तारा',
    taraLord: 'सूर्य',
    nature: 'मध्यम',
    isAuspicious: false,
  },
  {
    taraNumber: 2,
    taraName: 'सम्पत तारा',
    taraLord: 'बुध',
    nature: 'अति शुभ',
    isAuspicious: true,
  },
  {
    taraNumber: 3,
    taraName: 'विपत तारा',
    taraLord: 'राहु',
    nature: 'अशुभ',
    isAuspicious: false,
  },
  {
    taraNumber: 4,
    taraName: 'क्षेम तारा',
    taraLord: 'गुरु',
    nature: 'शुभ',
    isAuspicious: true,
  },
  {
    taraNumber: 5,
    taraName: 'प्रत्यरि तारा',
    taraLord: 'केतु',
    nature: 'अशुभ',
    isAuspicious: false,
  },
  {
    taraNumber: 6,
    taraName: 'साधक तारा',
    taraLord: 'चंद्र',
    nature: 'अति शुभ',
    isAuspicious: true,
  },
  {
    taraNumber: 7,
    taraName: 'वध (नैधन) तारा',
    taraLord: 'शनि',
    nature: 'अति अशुभ',
    isAuspicious: false,
  },
  {
    taraNumber: 8,
    taraName: 'मित्र तारा',
    taraLord: 'शुक्र',
    nature: 'शुभ',
    isAuspicious: true,
  },
  {
    taraNumber: 9,
    taraName: 'अति-मित्र (परम मित्र) तारा',
    taraLord: 'मंगल',
    nature: 'अति शुभ',
    isAuspicious: true,
  },
];

export function calculateTarabalaChakra(
  natalMoonNakshatraIndex: number,
  natalMoonSignIndex: number,
  transitPlanets: PlanetPosition[],
  natalPlanets: PlanetPosition[]
): TarabalaChakraResult {
  const janmaNakIdx = ((natalMoonNakshatraIndex % 27) + 27) % 27;

  const transitMoon = transitPlanets.find((p) => p.id.toLowerCase() === 'moon') || transitPlanets[0];
  const chandrabalaHouse = transitMoon
    ? ((transitMoon.signIndex - natalMoonSignIndex + 12) % 12) + 1
    : 1;
  const isChandrabalaShubha = [1, 3, 6, 7, 10, 11].includes(chandrabalaHouse);
  const chandrabalaNote = `गोचर चन्द्रमा जन्म राशि से ${chandrabalaHouse}वें भाव में है; परंपरागत चन्द्रबल स्थान-वर्ग: ${isChandrabalaShubha ? 'शुभ स्थान' : 'अन्य स्थान'}।`;

  const planetTarabalaRows: PlanetTarabalaRow[] = transitPlanets.map((tp) => {
    const tpHindi = getPureHindiPlanetName(tp);
    const targetNakIdx = ((tp.nakshatraIndex % 27) + 27) % 27;
    const distanceFromJanma = ((targetNakIdx - janmaNakIdx + 27) % 27) + 1; // 1..27
    const taraIdx = (distanceFromJanma - 1) % 9; // 0..8
    const tara = NINE_TARAS[taraIdx];
    const paryaya = (Math.floor((distanceFromJanma - 1) / 9) + 1) as 1 | 2 | 3;
    const paryayaLabel =
      paryaya === 1 ? 'प्रथम पर्याय (1–9)' : paryaya === 2 ? 'द्वितीय पर्याय (10–18)' : 'तृतीय पर्याय (19–27)';

    const specialRuleNote = `${paryayaLabel} · तारा क्रमांक ${tara.taraNumber}`;

    const nakHindi = NAKSHATRA_27_HINDI_NAMES[targetNakIdx] || tp.nakshatraHindiName;

    return {
      planetId: tp.id,
      planetHindiName: tpHindi,
      transitNakshatraIndex: targetNakIdx,
      transitNakshatraHindi: nakHindi,
      pada: tp.pada,
      isRetrograde: tp.isRetrograde,
      speed: tp.speed,
      distanceFromJanma,
      paryaya,
      paryayaLabel,
      taraNumber: tara.taraNumber,
      taraName: tara.taraName,
      taraLord: tara.taraLord,
      nature: tara.nature,
      isAuspicious: tara.isAuspicious,
      specialRuleNote,
      positionText: `${tpHindi}: जन्म नक्षत्र से ${distanceFromJanma}वाँ नक्षत्र (${nakHindi}); वर्ग ${tara.taraName}।`,
    };
  });

  const taraMatrix: TaraCycleMatrixRow[] = NINE_TARAS.map((tara, idx) => {
    const buildParyayaCell = (paryayaZeroIdx: number) => {
      const distance = paryayaZeroIdx * 9 + idx + 1; // 1..27
      const nakIdx = (janmaNakIdx + distance - 1) % 27;
      const tPlanets = transitPlanets
        .filter((p) => ((p.nakshatraIndex % 27) + 27) % 27 === nakIdx)
        .map((p) => getPureHindiPlanetName(p));
      const nPlanets = natalPlanets
        .filter((p) => ((p.nakshatraIndex % 27) + 27) % 27 === nakIdx)
        .map((p) => getPureHindiPlanetName(p));
      return {
        nakshatraIndex: nakIdx,
        nakshatraHindi: NAKSHATRA_27_HINDI_NAMES[nakIdx] || '',
        distance,
        transitPlanets: tPlanets,
        natalPlanets: nPlanets,
      };
    };

    return {
      tara,
      paryaya1: buildParyayaCell(0),
      paryaya2: buildParyayaCell(1),
      paryaya3: buildParyayaCell(2),
    };
  });

  const auspiciousPlanetCount = planetTarabalaRows.filter((r) => r.isAuspicious).length;
  const inauspiciousPlanetCount = planetTarabalaRows.length - auspiciousPlanetCount;

  return {
    janmaNakshatraIndex: janmaNakIdx,
    janmaNakshatraHindi: NAKSHATRA_27_HINDI_NAMES[janmaNakIdx] || 'अश्विनी',
    janmaRashiHindi: ZODIAC_SIGNS[natalMoonSignIndex]?.hindiName || 'मेष',
    transitMoonNakshatraHindi: transitMoon?.nakshatraHindiName || '',
    chandrabalaHouse,
    isChandrabalaShubha,
    chandrabalaNote,
    planetTarabalaRows,
    taraMatrix,
    auspiciousPlanetCount,
    inauspiciousPlanetCount,
  };
}
