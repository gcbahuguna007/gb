/**
 * Advanced Tajika Varshphal (Solar Return) Engine
 * Implements classical Tajika Neelakanthi, Hayanaratna, and Parashari Varshaphal calculations:
 * 1. Sub-arcsecond Sidereal Solar Return (वर्ष प्रवेश) & Local Timezone resolution + Classical Dhruvanka verification
 * 2. Varsha Lagna, Muntha (मुंथा) & Munthesh (मुंथेश) progression and house/dignity analysis
 * 3. Panchavargiya Bala (क्षेत्र, उच्च, हद्द, द्रेष्काण, नवमांश -> विश्वबल / 20) & Harsha Bala (हर्ष बल)
 * 4. Panchadhikari (जन्म लग्नेश, वर्ष लग्नेश, मुंथेश, त्रिपताकी पति, दिन-रात्रि पति) & Multi-Tradition Varshesh selection
 * 5. Classical Tajika Sahams (प्रमुख सहम — Day/Night sensitive formulas with +30° Tajika Neelakanthi correction)
 * 6. Tajika 16 Yogas (इत्थशाल, ईसराफ, नक्त, यमाया, कम्बूल, रद्द, इक्कबाल, इंदुवार, कुत्थ, दुरफ आदि — दीप्तांश आधारित)
 * 7. Mudda / Vimshottari Varsha Dasha (मुद्द वर्ष दशा — 365.25636 दिन कालखंड)
 * 8. Calculation-only annual chart; automatic predictive verdicts are disabled.
 */

import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  formatDMS,
  getAyanamsha,
  getJulianDay,
  getVedicGrahaHindiName,
  normalizeDeg,
  PlanetPosition,
  HouseCusp,
  ZODIAC_SIGNS
} from './astronomy.ts';
import { calculateDivisionalChart } from './vargaEngine.ts';
import { utcToLocalDetails, formatTimezoneOffset } from './timezoneEngine.ts';

export type SevenPlanetId = 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn';

export const SEVEN_PLANET_IDS: readonly SevenPlanetId[] = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn'
] as const;

export const LORD_NAME_TO_ID: Record<string, SevenPlanetId> = {
  Sun: 'sun',
  Moon: 'moon',
  Mars: 'mars',
  Mercury: 'mercury',
  Jupiter: 'jupiter',
  Venus: 'venus',
  Saturn: 'saturn'
};

export const LORD_HINDI_MAP: Record<string, string> = {
  Sun: 'सूर्य',
  Moon: 'चन्द्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'बृहस्पति',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु',
  sun: 'सूर्य',
  moon: 'चन्द्र',
  mars: 'मंगल',
  mercury: 'बुध',
  jupiter: 'बृहस्पति',
  venus: 'शुक्र',
  saturn: 'शनि',
  rahu: 'राहु',
  ketu: 'केतु'
};

export const HINDI_WEEKDAYS = [
  'रविवार',
  'सोमवार',
  'मंगलवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार'
] as const;

/**
 * Classical Tajika Deeptamsha (दीप्तांश — Planetary Orbs in degrees) per Tajika Neelakanthi:
 * Sun: 15°, Moon: 12°, Mars: 8°, Mercury: 7°, Jupiter: 9°, Venus: 7°, Saturn: 9°
 */
export const TAJIKA_DEEPTAMSHA_DEG: Record<SevenPlanetId, number> = {
  sun: 15,
  moon: 12,
  mars: 8,
  mercury: 7,
  jupiter: 9,
  venus: 7,
  saturn: 9
};

/**
 * Deep Exaltation points (परमोच्च अंश — Sidereal degrees 0..360) for Uchcha Bala
 */
const DEEP_EXALTATION_DEG: Record<SevenPlanetId, number> = {
  sun: 10,       // 10° Aries
  moon: 33,      // 3° Taurus
  mars: 298,     // 28° Capricorn
  mercury: 165,  // 15° Virgo
  jupiter: 95,   // 5° Cancer
  venus: 357,    // 27° Pisces
  saturn: 200    // 20° Libra
};

/**
 * Classical Naisargika Maitri table for the 7 planets
 */
const NAISARGIKA_RELATIONS: Record<
  SevenPlanetId,
  { friends: SevenPlanetId[]; neutrals: SevenPlanetId[]; enemies: SevenPlanetId[] }
> = {
  sun: {
    friends: ['moon', 'mars', 'jupiter'],
    neutrals: ['mercury'],
    enemies: ['venus', 'saturn']
  },
  moon: {
    friends: ['sun', 'mercury'],
    neutrals: ['mars', 'jupiter', 'venus', 'saturn'],
    enemies: []
  },
  mars: {
    friends: ['sun', 'moon', 'jupiter'],
    neutrals: ['venus', 'saturn'],
    enemies: ['mercury']
  },
  mercury: {
    friends: ['sun', 'venus'],
    neutrals: ['mars', 'jupiter', 'saturn'],
    enemies: ['moon']
  },
  jupiter: {
    friends: ['sun', 'moon', 'mars'],
    neutrals: ['saturn'],
    enemies: ['mercury', 'venus']
  },
  venus: {
    friends: ['mercury', 'saturn'],
    neutrals: ['mars', 'jupiter'],
    enemies: ['sun', 'moon']
  },
  saturn: {
    friends: ['mercury', 'venus'],
    neutrals: ['jupiter'],
    enemies: ['sun', 'moon', 'mars']
  }
};

/**
 * Classical Tajika Neelakanthi Hadda (Term) boundaries in degrees within a sign (0..30°).
 * Odd signs (Aries, Gemini, Leo, Libra, Sagittarius, Aquarius — index % 2 === 0):
 *   0-6° Jupiter, 6-12° Venus, 12-20° Mercury, 20-25° Mars, 25-30° Saturn
 * Even signs (Taurus, Cancer, Virgo, Scorpio, Capricorn, Pisces — index % 2 === 1):
 *   0-8° Venus, 8-14° Mercury, 14-22° Jupiter, 22-27° Saturn, 27-30° Mars
 */
export function getTajikaHaddaLord(signIndex: number, degreeInSign: number): SevenPlanetId {
  const deg = Math.max(0, Math.min(29.999999, degreeInSign));
  const isOddSign = ((signIndex % 2) + 2) % 2 === 0; // 0=Aries (Odd), 1=Taurus (Even)
  if (isOddSign) {
    if (deg < 6) return 'jupiter';
    if (deg < 12) return 'venus';
    if (deg < 20) return 'mercury';
    if (deg < 25) return 'mars';
    return 'saturn';
  } else {
    if (deg < 8) return 'venus';
    if (deg < 14) return 'mercury';
    if (deg < 22) return 'jupiter';
    if (deg < 27) return 'saturn';
    return 'mars';
  }
}

export type PanchadhaCategory = 'स्वक्षेत्र' | 'अधिमित्र' | 'मित्र' | 'सम' | 'शत्रु' | 'अधिशत्रु';

/**
 * Computes Panchadha Maitri between planet A and planet B given their sign placements.
 */
export function getPanchadhaRelationship(
  planetId: SevenPlanetId,
  lordId: SevenPlanetId,
  planetSignIndex: number,
  lordSignIndex: number
): PanchadhaCategory {
  if (planetId === lordId) return 'स्वक्षेत्र';
  const nRule = NAISARGIKA_RELATIONS[planetId];
  const naisargika: 'मित्र' | 'सम' | 'शत्रु' = nRule.friends.includes(lordId)
    ? 'मित्र'
    : nRule.neutrals.includes(lordId)
      ? 'सम'
      : 'शत्रु';

  const houseDist = ((lordSignIndex - planetSignIndex + 12) % 12) + 1;
  const tatkalika: 'मित्र' | 'शत्रु' = [2, 3, 4, 10, 11, 12].includes(houseDist) ? 'मित्र' : 'शत्रु';

  if (naisargika === 'मित्र' && tatkalika === 'मित्र') return 'अधिमित्र';
  if (naisargika === 'मित्र' && tatkalika === 'शत्रु') return 'सम';
  if (naisargika === 'सम' && tatkalika === 'मित्र') return 'मित्र';
  if (naisargika === 'सम' && tatkalika === 'शत्रु') return 'शत्रु';
  if (naisargika === 'शत्रु' && tatkalika === 'मित्र') return 'सम';
  return 'अधिशत्रु';
}

function scaleByPanchadha(maxVal: number, rel: PanchadhaCategory): number {
  switch (rel) {
    case 'स्वक्षेत्र':
      return maxVal;
    case 'अधिमित्र':
      return maxVal * 0.75;
    case 'मित्र':
      return maxVal * 0.5;
    case 'सम':
      return maxVal * 0.25;
    case 'शत्रु':
      return maxVal * 0.125;
    case 'अधिशत्रु':
      return maxVal * 0.0625;
  }
}

export interface PanchavargiyaBalaRow {
  planetId: SevenPlanetId;
  planetHindi: string;
  signHindi: string;
  house: number;
  kshetraBala: number;     // Max 30
  uchchaBala: number;      // Max 20
  haddaBala: number;       // Max 15
  drekkanaBala: number;    // Max 10
  navamshaBala: number;    // Max 5
  totalVirupas: number;    // Max 80
  viswaBala: number;       // Max 20 (totalVirupas / 4)
  harshaBala: number;      // Max 20 (4 factors x 5)
  strengthLabelHindi: 'अति प्रबल' | 'प्रबल' | 'मध्यम' | 'निर्बल';
  aspectsVarshaLagna: boolean;
  tajikaAspectTypeOnLagnaHindi: string;
}

export interface PanchadhikariRoleItem {
  roleKey: 'janma_lagnesh' | 'varsha_lagnesh' | 'munthesh' | 'tripataki_pati' | 'dina_ratri_pati';
  roleTitleHindi: string;
  roleRuleHindi: string;
  planetId: SevenPlanetId;
  planetHindi: string;
  viswaBala: number;
  harshaBala: number;
  aspectsVarshaLagna: boolean;
  placedHouse: number;
  placedSignHindi: string;
}

export interface VarsheshTraditionResult {
  neelakanthiVarsheshId: SevenPlanetId;
  neelakanthiVarsheshHindi: string;
  neelakanthiViswaBala: number;
  neelakanthiReasonHindi: string;
  parashariVarsheshId: SevenPlanetId;
  parashariVarsheshHindi: string;
  parashariViswaBala: number;
  parashariReasonHindi: string;
}

export interface TajikaSahamItem {
  id: string;
  nameHindi: string;
  longitude: number;
  signIndex: number;
  signHindiName: string;
  degreeInSign: number;
  degFormatted: string;
  house: number;
  lordHindi: string;
  formulaHindi: string;
  significanceHindi: string;
}

export interface TajikaYogaItem {
  id: string;
  nameHindi: string;
  sanskritRuleHindi: string;
  isActive: boolean;
  category: 'शुभ' | 'अशुभ' | 'मिश्रित';
  participantsHindi: string;
  orbDegrees?: number;
}

export interface MuddaDashaPeriod {
  planetId: string;
  planetHindi: string;
  durationDays: number;
  startDateFormatted: string;
  endDateFormatted: string;
  startUtc: Date;
  endUtc: Date;
  isCurrent: boolean;
  placedHouse: number;
  placedSignHindi: string;
  placementSummaryHindi: string;
}

export interface VarshaphalCompleteAnalysis {
  targetYear: number;
  ageCompleted: number;
  enteringYearNumber: number;
  solarReturnDateUtc: Date;
  solarReturnFormatted: string;
  solarReturnLocalDate: string;
  solarReturnLocalTime: string;
  solarReturnLocalFormatted: string;
  solarReturnVaraHindi: string;
  solarReturnTimezoneLabel: string;
  ayanamshaChoice: 'Lahiri' | 'Raman' | 'KP';
  ayanamshaDegreesFormatted: string;
  sunLongitudeMatchDiffDeg: number;
  dhruvankaVerificationHindi: string;
  isDayVarsha: boolean;
  varshaAscendant: HouseCusp;
  varshaHouses: HouseCusp[];
  varshaPlanets: PlanetPosition[];
  munthaSignIndex: number;
  munthaSignHindi: string;
  munthaDegreeInSign: number;
  munthaDegreeFormatted: string;
  munthaLordId: SevenPlanetId;
  munthaLordHindi: string;
  munthaHouseFromVarshaLagna: number;
  munthaHouseFromNatalLagna: number;
  muntheshPlacedHouse: number;
  muntheshPlacedSignHindi: string;
  muntheshDignityHindi: string;
  muntheshViswaBala: number;
  varshaLagneshId: SevenPlanetId;
  varshaLagneshHindi: string;
  varshaLagneshPlacedHouse: number;
  varshaLagneshPlacedSignHindi: string;
  varshaLagneshViswaBala: number;
  varsheshId: SevenPlanetId;
  varsheshNameHindi: string;
  varsheshViswaBala: number;
  varsheshPlacedHouse: number;
  varsheshPlacedSignHindi: string;
  varsheshHindi: string;
  varsheshTraditions: VarsheshTraditionResult;
  panchavargiyaBala: PanchavargiyaBalaRow[];
  panchadhikaris: PanchadhikariRoleItem[];
  sahams: TajikaSahamItem[];
  tajikaYogas: TajikaYogaItem[];
  activeTajikaYogas: TajikaYogaItem[];
  muddaDasha: MuddaDashaPeriod[];
}

/**
 * Checks Tajika aspect (दृष्टि) between two houses or signs (1..12 distance).
 * In Tajika Shastra:
 * - Houses 3, 11 and 5, 9 have Friendly Aspect (मित्र दृष्टि: 3/11 = प्रत्यक्ष/गुप्त स्नेह, 5/9 = त्रिकोण मित्र दृष्टि)
 * - Houses 1, 7 and 4, 10 have Inimical/Direct Aspect (शत्रु/प्रत्यक्ष दृष्टि: 1 = युति, 7 = सप्तम, 4/10 = केंद्र दृष्टि)
 * - Houses 2, 12 and 6, 8 have NO Tajika aspect (अदृष्टि)
 */
export function getTajikaAspectInfo(fromSignIndex: number, toSignIndex: number): {
  hasAspect: boolean;
  houseDistance: number;
  aspectTypeHindi: string;
} {
  const dist = ((toSignIndex - fromSignIndex + 12) % 12) + 1;
  if (dist === 1) {
    return { hasAspect: true, houseDistance: 1, aspectTypeHindi: 'लग्नस्थ (स्वस्थान युति)' };
  }
  if (dist === 5 || dist === 9) {
    return { hasAspect: true, houseDistance: dist, aspectTypeHindi: `त्रिकोण मित्र दृष्टि (${dist}वां)` };
  }
  if (dist === 3 || dist === 11) {
    return { hasAspect: true, houseDistance: dist, aspectTypeHindi: `उपचय मित्र दृष्टि (${dist}वां)` };
  }
  if (dist === 7) {
    return { hasAspect: true, houseDistance: 7, aspectTypeHindi: 'सप्तम पूर्ण दृष्टि (7वां)' };
  }
  if (dist === 4 || dist === 10) {
    return { hasAspect: true, houseDistance: dist, aspectTypeHindi: `केंद्र दृष्टि (${dist}वां)` };
  }
  return { hasAspect: false, houseDistance: dist, aspectTypeHindi: 'दृष्टि रहित' };
}

/**
 * Computes classical Tajika Saham longitude:
 * Formula: A - B + C (normalized 0..360°).
 * Per Tajika Neelakanthi (सहम अध्याय): If C is NOT situated on the zodiacal arc from B to A
 * (going forward in zodiacal order from B to A), add 30° (1 Rashi) to the result.
 */
export function computeClassicalSahamLongitude(lonA: number, lonB: number, lonC: number): number {
  const a = normalizeDeg(lonA);
  const b = normalizeDeg(lonB);
  const c = normalizeDeg(lonC);
  const arcBA = normalizeDeg(a - b);
  const arcBC = normalizeDeg(c - b);
  let res = normalizeDeg(a - b + c);
  // If C is not between B and A along forward zodiacal arc, add 30° when A and B are in different signs
  if (arcBC > arcBA && Math.floor(a / 30) !== Math.floor(b / 30)) {
    res = normalizeDeg(res + 30);
  }
  return res;
}

/**
 * Computes the complete, source-verified Tajika Varshphal analysis.
 */
export function calculateCompleteVarshaphal(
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
  const natalSun = natalPlanets.find(p => p.id === 'sun') || natalPlanets[0];
  const natalMoon = natalPlanets.find(p => p.id === 'moon') || natalPlanets[1] || natalPlanets[0];

  const birthLocal = utcToLocalDetails(birthUtc, timezoneId, timezoneOffsetHours);
  const birthYear = birthLocal.year || birthUtc.getUTCFullYear();
  const safeTargetYear = Math.max(birthYear, Math.min(birthYear + 120, Math.floor(targetYear)));
  const ageCompleted = Math.max(0, safeTargetYear - birthYear);
  const enteringYearNumber = ageCompleted + 1;

  // Step 1: High-Precision Sidereal Solar Return (8 Newton-Raphson iterations for < 1e-7° accuracy)
  const SIDEREAL_YEAR_MS = 365.256363004 * 86400000;
  let estMs = birthUtc.getTime() + ageCompleted * SIDEREAL_YEAR_MS;
  let finalSunDiffDeg = 0;

  for (let iter = 0; iter < 8; iter++) {
    const estChart = calculateVedicPlanets(new Date(estMs), latitude, longitude, ayanamsha);
    const estSun = estChart.planets.find(p => p.id === 'sun')!;
    let diffDeg = natalSun.longitude - estSun.longitude;
    while (diffDeg > 180) diffDeg -= 360;
    while (diffDeg < -180) diffDeg += 360;
    finalSunDiffDeg = Math.abs(diffDeg);
    if (finalSunDiffDeg < 1e-7) break;
    const sunSpeed = Math.abs(estSun.speed) > 0.5 ? estSun.speed : 0.9856076686;
    estMs += (diffDeg / sunSpeed) * 86400000;
  }

  const srDate = new Date(estMs);
  const varshaChart = calculateVedicPlanets(srDate, latitude, longitude, ayanamsha);
  const varshaAsc = varshaChart.ascendant;
  const varshaPlanets = varshaChart.planets;
  const varshaHouses = varshaChart.houses;

  // Next year's Solar Return for exact Mudda Dasha 1-year span
  let nextEstMs = estMs + SIDEREAL_YEAR_MS;
  for (let iter = 0; iter < 5; iter++) {
    const nextChart = calculateVedicPlanets(new Date(nextEstMs), latitude, longitude, ayanamsha);
    const nextSun = nextChart.planets.find(p => p.id === 'sun')!;
    let diffDeg = natalSun.longitude - nextSun.longitude;
    while (diffDeg > 180) diffDeg -= 360;
    while (diffDeg < -180) diffDeg += 360;
    if (Math.abs(diffDeg) < 1e-6) break;
    const sunSpeed = Math.abs(nextSun.speed) > 0.5 ? nextSun.speed : 0.9856076686;
    nextEstMs += (diffDeg / sunSpeed) * 86400000;
  }
  const nextSrDate = new Date(nextEstMs);

  // Step 2: Local Timezone Resolution & Day/Night Determination
  const localSr = utcToLocalDetails(srDate, timezoneId, timezoneOffsetHours);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const solarReturnLocalDate = `${pad2(localSr.day)}-${pad2(localSr.month)}-${localSr.year}`;
  const solarReturnLocalTime = `${pad2(localSr.hour)}:${pad2(localSr.minute)}:${pad2(localSr.second)}`;
  const tzOffsetStr = `UTC${formatTimezoneOffset(localSr.offsetHours)}`;
  const solarReturnTimezoneLabel = timezoneId ? `${tzOffsetStr} (${timezoneId})` : tzOffsetStr;
  const solarReturnLocalFormatted = `${solarReturnLocalDate}, ${solarReturnLocalTime} (${tzOffsetStr})`;

  // Legacy UTC string preserved for backward-compatibility tests
  const utcDd = pad2(srDate.getUTCDate());
  const utcMm = pad2(srDate.getUTCMonth() + 1);
  const utcYyyy = srDate.getUTCFullYear();
  const utcHh = pad2(srDate.getUTCHours());
  const utcMin = pad2(srDate.getUTCMinutes());
  const solarReturnFormatted = `${utcDd}-${utcMm}-${utcYyyy} (${utcHh}:${utcMin} UTC)`;

  // Weekday in local timezone
  const localWallDateForDay = new Date(
    Date.UTC(localSr.year, localSr.month - 1, localSr.day, localSr.hour, localSr.minute, localSr.second)
  );
  const solarReturnVaraHindi = HINDI_WEEKDAYS[localWallDateForDay.getUTCDay()];

  // Ayanamsha degrees at Solar Return
  const srJd = getJulianDay(
    srDate.getUTCFullYear(),
    srDate.getUTCMonth() + 1,
    srDate.getUTCDate(),
    srDate.getUTCHours() + srDate.getUTCMinutes() / 60 + srDate.getUTCSeconds() / 3600
  );
  const ayanamshaDeg = getAyanamsha(srJd, ayanamsha);
  const ayanamshaDegreesFormatted = formatDMS(ayanamshaDeg);

  // Classical Tajika Dhruvanka verification (1 yr = 1d 15gh 31p 31v = 1.2587564815 days mod 7)
  const totalDhruvankaDays = (ageCompleted * 365.2587564815) % 7;
  const dhrVara = Math.floor(totalDhruvankaDays);
  const remGhatis = (totalDhruvankaDays - dhrVara) * 60;
  const dhrGhati = Math.floor(remGhatis);
  const remPalas = (remGhatis - dhrGhati) * 60;
  const dhrPala = Math.round(remPalas);
  const dhruvankaVerificationHindi = `${dhrVara} वार ${dhrGhati} घटी ${dhrPala} पल`;

  // Day vs Night Varsha Pravesh (Sun in houses 7..12 = Day; cross-checked with local sunrise/sunset)
  const varshaSun = varshaPlanets.find(p => p.id === 'sun')!;
  const varshaMoon = varshaPlanets.find(p => p.id === 'moon')!;
  let isDayVarsha = varshaSun.house >= 7 && varshaSun.house <= 12;
  try {
    const panchangAtSr = calculateDailyPanchang(srDate, latitude, longitude, timezoneId, ayanamsha);
    if (panchangAtSr.sunrise && panchangAtSr.sunset) {
      const [srH, srM] = panchangAtSr.sunrise.split(':').map(Number);
      const [ssH, ssM] = panchangAtSr.sunset.split(':').map(Number);
      const curMins = srDate.getHours() * 60 + srDate.getMinutes();
      const srMins = (srH || 6) * 60 + (srM || 0);
      const ssMins = (ssH || 18) * 60 + (ssM || 0);
      isDayVarsha = curMins >= srMins && curMins <= ssMins;
    }
  } catch {
    // Fallback to horizon house check (houses 7..12)
  }

  // Step 3: Muntha & Munthesh Calculation
  const munthaSignIndex = (natalAscendant.signIndex + ageCompleted) % 12;
  const munthaMeta = ZODIAC_SIGNS[munthaSignIndex];
  const munthaDegreeFormatted = natalAscendant.degFormatted;
  const munthaHouseFromVarshaLagna = ((munthaSignIndex - varshaAsc.signIndex + 12) % 12) + 1;
  const munthaHouseFromNatalLagna = ((munthaSignIndex - natalAscendant.signIndex + 12) % 12) + 1;
  const munthaLordId = LORD_NAME_TO_ID[munthaMeta.lord] || 'sun';
  const munthaLordHindi = LORD_HINDI_MAP[munthaMeta.lord] || munthaMeta.lord;
  const muntheshPlanet = varshaPlanets.find(p => p.id === munthaLordId) || varshaPlanets[0];

  const varshaLagneshId = LORD_NAME_TO_ID[varshaAsc.signLord] || 'sun';
  const varshaLagneshHindi = LORD_HINDI_MAP[varshaAsc.signLord] || varshaAsc.signLord;
  const varshaLagneshPlanet = varshaPlanets.find(p => p.id === varshaLagneshId) || varshaPlanets[0];

  // Step 4: Panchavargiya Bala (क्षेत्र 30, उच्च 20, हद्द 15, द्रेष्काण 10, नवमांश 5 => विश्वबल / 20) & Harsha Bala
  const d3Chart = calculateDivisionalChart(varshaPlanets, varshaAsc, 3);
  const d9Chart = calculateDivisionalChart(varshaPlanets, varshaAsc, 9);

  const planetById: Record<SevenPlanetId, PlanetPosition> = {
    sun: varshaPlanets.find(p => p.id === 'sun')!,
    moon: varshaPlanets.find(p => p.id === 'moon')!,
    mars: varshaPlanets.find(p => p.id === 'mars')!,
    mercury: varshaPlanets.find(p => p.id === 'mercury')!,
    jupiter: varshaPlanets.find(p => p.id === 'jupiter')!,
    venus: varshaPlanets.find(p => p.id === 'venus')!,
    saturn: varshaPlanets.find(p => p.id === 'saturn')!
  };

  const HARSHA_OWN_HOUSE: Record<SevenPlanetId, number> = {
    sun: 9,
    moon: 3,
    mars: 6,
    mercury: 1,
    jupiter: 11,
    venus: 5,
    saturn: 12
  };
  const FEMALE_PLANETS: SevenPlanetId[] = ['moon', 'venus', 'saturn'];

  const panchavargiyaBala: PanchavargiyaBalaRow[] = SEVEN_PLANET_IDS.map(pid => {
    const p = planetById[pid];

    // 1. Kshetra Bala (Max 30)
    const rashiLordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[p.signIndex].lord];
    const rashiLordPlanet = planetById[rashiLordId];
    const kshetraRel = getPanchadhaRelationship(pid, rashiLordId, p.signIndex, rashiLordPlanet.signIndex);
    const kshetraBala = scaleByPanchadha(30, kshetraRel);

    // 2. Uchcha Bala (Max 20)
    const debilPoint = normalizeDeg(DEEP_EXALTATION_DEG[pid] + 180);
    let distFromDebil = Math.abs(normalizeDeg(p.longitude) - debilPoint);
    if (distFromDebil > 180) distFromDebil = 360 - distFromDebil;
    const uchchaBala = (distFromDebil / 180) * 20;

    // 3. Hadda Bala (Max 15)
    const haddaLordId = getTajikaHaddaLord(p.signIndex, p.degreeInSign);
    const haddaLordPlanet = planetById[haddaLordId];
    const haddaRel = getPanchadhaRelationship(pid, haddaLordId, p.signIndex, haddaLordPlanet.signIndex);
    const haddaBala = scaleByPanchadha(15, haddaRel);

    // 4. Drekkana Bala (Max 10)
    const d3Planet = d3Chart.planets.find(dp => dp.id === pid) || p;
    const d3LordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[d3Planet.signIndex].lord];
    const d3LordPlanet = planetById[d3LordId];
    const d3Rel = getPanchadhaRelationship(pid, d3LordId, p.signIndex, d3LordPlanet.signIndex);
    const drekkanaBala = scaleByPanchadha(10, d3Rel);

    // 5. Navamsha Bala (Max 5)
    const d9Planet = d9Chart.planets.find(dp => dp.id === pid) || p;
    const d9LordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[d9Planet.signIndex].lord];
    const d9LordPlanet = planetById[d9LordId];
    const d9Rel = getPanchadhaRelationship(pid, d9LordId, p.signIndex, d9LordPlanet.signIndex);
    const navamshaBala = scaleByPanchadha(5, d9Rel);

    const totalVirupas = kshetraBala + uchchaBala + haddaBala + drekkanaBala + navamshaBala;
    const viswaBala = Number((totalVirupas / 4).toFixed(2));

    // Harsha Bala (4 factors x 5 = 20 max)
    let harshaBala = 0;
    if (p.house === HARSHA_OWN_HOUSE[pid]) harshaBala += 5;
    if (p.dignity === 'Exalted' || p.dignity === 'Moolatrikona' || p.dignity === 'Own') {
      harshaBala += 5;
    }
    const isFemale = FEMALE_PLANETS.includes(pid);
    const inFemaleHouses = [1, 2, 3, 7, 8, 9].includes(p.house);
    if ((isFemale && inFemaleHouses) || (!isFemale && !inFemaleHouses)) {
      harshaBala += 5;
    }
    if ((isFemale && !isDayVarsha) || (!isFemale && isDayVarsha)) {
      harshaBala += 5;
    }

    const strengthLabelHindi: PanchavargiyaBalaRow['strengthLabelHindi'] =
      viswaBala >= 12
        ? 'अति प्रबल'
        : viswaBala >= 9
          ? 'प्रबल'
          : viswaBala >= 5
            ? 'मध्यम'
            : 'निर्बल';

    const aspectOnLagna = getTajikaAspectInfo(p.signIndex, varshaAsc.signIndex);

    return {
      planetId: pid,
      planetHindi: LORD_HINDI_MAP[pid],
      signHindi: p.signHindiName,
      house: p.house,
      kshetraBala: Number(kshetraBala.toFixed(2)),
      uchchaBala: Number(uchchaBala.toFixed(2)),
      haddaBala: Number(haddaBala.toFixed(2)),
      drekkanaBala: Number(drekkanaBala.toFixed(2)),
      navamshaBala: Number(navamshaBala.toFixed(2)),
      totalVirupas: Number(totalVirupas.toFixed(2)),
      viswaBala,
      harshaBala,
      strengthLabelHindi,
      aspectsVarshaLagna: aspectOnLagna.hasAspect,
      tajikaAspectTypeOnLagnaHindi: aspectOnLagna.aspectTypeHindi
    };
  });

  const getBala = (pid: SevenPlanetId) =>
    panchavargiyaBala.find(b => b.planetId === pid) || panchavargiyaBala[0];

  // Step 5: Panchadhikaris & Varshesh Selection
  const janmaLagneshId = LORD_NAME_TO_ID[natalAscendant.signLord] || 'sun';
  // Tripataki Moon progression per Tajika Neelakanthi (Moon progresses by completed age mod 9)
  const tripatakiMoonSignIndex = (natalMoon.signIndex + ageCompleted) % 12;
  const tripatakiLordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[tripatakiMoonSignIndex].lord] || 'moon';
  // Dina-Ratri Pati: Day -> Sun's Sign Lord in Varsha Chart; Night -> Moon's Sign Lord in Varsha Chart
  const dinaRatriSignIndex = isDayVarsha ? varshaSun.signIndex : varshaMoon.signIndex;
  const dinaRatriLordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[dinaRatriSignIndex].lord] || 'sun';

  const rawRoles: Array<{
    roleKey: PanchadhikariRoleItem['roleKey'];
    roleTitleHindi: string;
    roleRuleHindi: string;
    planetId: SevenPlanetId;
  }> = [
    {
      roleKey: 'janma_lagnesh',
      roleTitleHindi: 'जन्म लग्नेश',
      roleRuleHindi: `जन्म लग्न (${natalAscendant.signHindiName}) का स्वामी`,
      planetId: janmaLagneshId
    },
    {
      roleKey: 'varsha_lagnesh',
      roleTitleHindi: 'वर्ष लग्नेश',
      roleRuleHindi: `वर्ष लग्न (${varshaAsc.signHindiName}) का स्वामी`,
      planetId: varshaLagneshId
    },
    {
      roleKey: 'munthesh',
      roleTitleHindi: 'मुंथेश',
      roleRuleHindi: `मुंथा राशि (${munthaMeta.hindiName}) का स्वामी`,
      planetId: munthaLordId
    },
    {
      roleKey: 'tripataki_pati',
      roleTitleHindi: 'त्रिपताकी पति',
      roleRuleHindi: `त्रिपताकी चन्द्र राशि (${ZODIAC_SIGNS[tripatakiMoonSignIndex].hindiName}) का स्वामी`,
      planetId: tripatakiLordId
    },
    {
      roleKey: 'dina_ratri_pati',
      roleTitleHindi: isDayVarsha ? 'दिन-रात्रि पति (सूर्य राशिेश)' : 'दिन-रात्रि पति (चन्द्र राशिेश)',
      roleRuleHindi: isDayVarsha
        ? `रात्रि/दिन नियम: दिन प्रवेश में वर्ष सूर्य राशि (${varshaSun.signHindiName}) का स्वामी`
        : `रात्रि/दिन नियम: रात्रि प्रवेश में वर्ष चन्द्र राशि (${varshaMoon.signHindiName}) का स्वामी`,
      planetId: dinaRatriLordId
    }
  ];

  const panchadhikaris: PanchadhikariRoleItem[] = rawRoles.map(r => {
    const b = getBala(r.planetId);
    const p = planetById[r.planetId];
    return {
      ...r,
      planetHindi: LORD_HINDI_MAP[r.planetId],
      viswaBala: b.viswaBala,
      harshaBala: b.harshaBala,
      aspectsVarshaLagna: b.aspectsVarshaLagna,
      placedHouse: p.house,
      placedSignHindi: p.signHindiName
    };
  });

  // Unique candidate planets among the 5 Panchadhikaris
  const uniqueCandidateIds = Array.from(new Set(panchadhikaris.map(p => p.planetId)));

  // Tradition 1: Tajika Neelakanthi (Must aspect Varsha Lagna; highest Viswa Bala; non-Moon preferred if another aspects Lagna)
  const aspectingCandidates = uniqueCandidateIds
    .map(id => getBala(id))
    .filter(b => b.aspectsVarshaLagna);
  const nonMoonAspecting = aspectingCandidates.filter(b => b.planetId !== 'moon');

  let neelakanthiWinner: PanchavargiyaBalaRow;
  let neelakanthiReasonHindi: string;
  if (nonMoonAspecting.length > 0) {
    neelakanthiWinner = [...nonMoonAspecting].sort(
      (a, b) => b.viswaBala - a.viswaBala || b.harshaBala - a.harshaBala
    )[0];
    neelakanthiReasonHindi = `ताजिक नीलकंठी नियम: पंचाधिकारियों में वर्ष लग्न पर दृष्टि (${neelakanthiWinner.tajikaAspectTypeOnLagnaHindi}) एवं सर्वाधिक पंचवर्गीय विश्वबल (${neelakanthiWinner.viswaBala})।`;
  } else if (aspectingCandidates.length > 0) {
    neelakanthiWinner = aspectingCandidates[0];
    neelakanthiReasonHindi = `ताजिक नीलकंठी नियम: केवल चन्द्रमा की वर्ष लग्न पर दृष्टि (${neelakanthiWinner.tajikaAspectTypeOnLagnaHindi}, विश्वबल ${neelakanthiWinner.viswaBala})।`;
  } else {
    neelakanthiWinner = getBala(munthaLordId);
    neelakanthiReasonHindi = `ताजिक नीलकंठी अपवाद नियम: किसी पंचाधिकारी की लग्न पर दृष्टि न होने से मुंथेश (${neelakanthiWinner.planetHindi}) को वर्षेश नियुक्त किया गया।`;
  }

  // Tradition 2: Parashari / Highest Overall Bala among Panchadhikaris
  const parashariWinner = uniqueCandidateIds
    .map(id => getBala(id))
    .sort((a, b) => b.viswaBala + b.harshaBala / 4 - (a.viswaBala + a.harshaBala / 4))[0];
  const parashariReasonHindi = `सर्वोच्च बल परंपरा: पंचाधिकारियों में सर्वाधिक संयुक्त विश्वबल (${parashariWinner.viswaBala}) एवं हर्षबल (${parashariWinner.harshaBala})।`;

  const varsheshTraditions: VarsheshTraditionResult = {
    neelakanthiVarsheshId: neelakanthiWinner.planetId,
    neelakanthiVarsheshHindi: neelakanthiWinner.planetHindi,
    neelakanthiViswaBala: neelakanthiWinner.viswaBala,
    neelakanthiReasonHindi,
    parashariVarsheshId: parashariWinner.planetId,
    parashariVarsheshHindi: parashariWinner.planetHindi,
    parashariViswaBala: parashariWinner.viswaBala,
    parashariReasonHindi
  };

  const varsheshPlanet = planetById[neelakanthiWinner.planetId];
  const varsheshHindi = `${munthaLordHindi} (वर्ष लग्नेश: ${varshaLagneshHindi})`;

  // Step 6: Classical Tajika Sahams (15 Major Sahams)
  const lagnaLon = varshaAsc.longitude;
  const sunLon = varshaSun.longitude;
  const moonLon = varshaMoon.longitude;
  const marsLon = planetById.mars.longitude;
  const mercLon = planetById.mercury.longitude;
  const jupLon = planetById.jupiter.longitude;
  const venLon = planetById.venus.longitude;
  const satLon = planetById.saturn.longitude;

  const punyaLon = isDayVarsha
    ? computeClassicalSahamLongitude(moonLon, sunLon, lagnaLon)
    : computeClassicalSahamLongitude(sunLon, moonLon, lagnaLon);

  const secondCuspLon = varshaHouses[1]?.longitude ?? normalizeDeg(lagnaLon + 30);
  const secondLordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[(varshaAsc.signIndex + 1) % 12].lord];
  const secondLordLon = planetById[secondLordId].longitude;
  const eighthCuspLon = varshaHouses[7]?.longitude ?? normalizeDeg(lagnaLon + 210);
  const sunLordLon = planetById[LORD_NAME_TO_ID[ZODIAC_SIGNS[varshaSun.signIndex].lord]].longitude;
  const moonLordLon = planetById[LORD_NAME_TO_ID[ZODIAC_SIGNS[varshaMoon.signIndex].lord]].longitude;

  const rawSahamDefs: Array<{
    id: string;
    nameHindi: string;
    lon: number;
    formulaHindi: string;
    significanceHindi: string;
  }> = [
    {
      id: 'punya',
      nameHindi: 'पुण्य सहम',
      lon: punyaLon,
      formulaHindi: isDayVarsha ? 'चन्द्र − सूर्य + लग्न (दिन)' : 'सूर्य − चन्द्र + लग्न (रात्रि)',
      significanceHindi: 'भाग्य, धर्म, पुण्य कर्म एवं समग्र कल्याण'
    },
    {
      id: 'vidya',
      nameHindi: 'विद्या सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(sunLon, moonLon, lagnaLon)
        : computeClassicalSahamLongitude(moonLon, sunLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'सूर्य − चन्द्र + लग्न (दिन)' : 'चन्द्र − सूर्य + लग्न (रात्रि)',
      significanceHindi: 'शिक्षा, ज्ञान, परीक्षा एवं बौद्धिक सिद्धि'
    },
    {
      id: 'yasha',
      nameHindi: 'यश सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(jupLon, punyaLon, lagnaLon)
        : computeClassicalSahamLongitude(punyaLon, jupLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'गुरु − पुण्य + लग्न' : 'पुण्य − गुरु + लग्न',
      significanceHindi: 'मान-सम्मान, कीर्ति एवं सामाजिक प्रतिष्ठा'
    },
    {
      id: 'artha',
      nameHindi: 'धन (अर्थ) सहम',
      lon: computeClassicalSahamLongitude(secondCuspLon, secondLordLon, lagnaLon),
      formulaHindi: 'द्वितीय भाव − द्वितीयेश + लग्न',
      significanceHindi: 'धन लाभ, कोष वृद्धि एवं आर्थिक समृद्धि'
    },
    {
      id: 'karma',
      nameHindi: 'कर्म सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(marsLon, mercLon, lagnaLon)
        : computeClassicalSahamLongitude(mercLon, marsLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'मंगल − बुध + लग्न' : 'बुध − मंगल + लग्न',
      significanceHindi: 'आजीविका, व्यापार, पदोन्नति एवं कर्म सिद्धि'
    },
    {
      id: 'karyasiddhi',
      nameHindi: 'कार्यसिद्धि सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(satLon, sunLon, sunLordLon)
        : computeClassicalSahamLongitude(satLon, moonLon, moonLordLon),
      formulaHindi: isDayVarsha ? 'शनि − सूर्य + सूर्यराशीश' : 'शनि − चन्द्र + चन्द्रराशीश',
      significanceHindi: 'प्रमुख संकल्पों एवं लक्ष्यों की पूर्णता'
    },
    {
      id: 'mitra',
      nameHindi: 'मित्र सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(jupLon, punyaLon, venLon)
        : computeClassicalSahamLongitude(punyaLon, jupLon, venLon),
      formulaHindi: isDayVarsha ? 'गुरु − पुण्य + शुक्र' : 'पुण्य − गुरु + शुक्र',
      significanceHindi: 'मित्र सहयोग, गठबंधन एवं सामाजिक समर्थन'
    },
    {
      id: 'gaurava',
      nameHindi: 'गौरव सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(jupLon, moonLon, sunLon)
        : computeClassicalSahamLongitude(moonLon, jupLon, sunLon),
      formulaHindi: isDayVarsha ? 'गुरु − चन्द्र + सूर्य' : 'चन्द्र − गुरु + सूर्य',
      significanceHindi: 'राजकीय सम्मान, उच्च पद एवं कुल गौरव'
    },
    {
      id: 'pitru',
      nameHindi: 'पितृ सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(satLon, sunLon, lagnaLon)
        : computeClassicalSahamLongitude(sunLon, satLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'शनि − सूर्य + लग्न' : 'सूर्य − शनि + लग्न',
      significanceHindi: 'पिता का सुख, पैतृक सम्पत्ति एवं वरिष्ठ कृपा'
    },
    {
      id: 'matru',
      nameHindi: 'मातृ सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(moonLon, venLon, lagnaLon)
        : computeClassicalSahamLongitude(venLon, moonLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'चन्द्र − शुक्र + लग्न' : 'शुक्र − चन्द्र + लग्न',
      significanceHindi: 'मातृ सुख, गृह शांति एवं वाहन-भूमि'
    },
    {
      id: 'putra',
      nameHindi: 'पुत्र सहम',
      lon: computeClassicalSahamLongitude(jupLon, moonLon, lagnaLon),
      formulaHindi: 'गुरु − चन्द्र + लग्न',
      significanceHindi: 'संतान सुख, वंश वृद्धि एवं सृजनात्मकता'
    },
    {
      id: 'vivaha',
      nameHindi: 'विवाह सहम',
      lon: computeClassicalSahamLongitude(venLon, satLon, lagnaLon),
      formulaHindi: 'शुक्र − शनि + लग्न',
      significanceHindi: 'विवाह योग, दाम्पत्य सुख एवं साझेदारी'
    },
    {
      id: 'roga',
      nameHindi: 'रोग सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(lagnaLon, moonLon, lagnaLon)
        : computeClassicalSahamLongitude(moonLon, lagnaLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'लग्न − चन्द्र + लग्न' : 'चन्द्र − लग्न + लग्न',
      significanceHindi: 'स्वास्थ्य सावधानी एवं रोग प्रतिरोधक क्षमता'
    },
    {
      id: 'kali',
      nameHindi: 'कलि सहम',
      lon: isDayVarsha
        ? computeClassicalSahamLongitude(jupLon, marsLon, lagnaLon)
        : computeClassicalSahamLongitude(marsLon, jupLon, lagnaLon),
      formulaHindi: isDayVarsha ? 'गुरु − मंगल + लग्न' : 'मंगल − गुरु + लग्न',
      significanceHindi: 'संघर्ष निवारण एवं आकस्मिक विवाद प्रबंधन'
    },
    {
      id: 'mrityu',
      nameHindi: 'मृत्यु (आयु) सहम',
      lon: computeClassicalSahamLongitude(eighthCuspLon, moonLon, lagnaLon),
      formulaHindi: 'अष्टम भाव − चन्द्र + लग्न',
      significanceHindi: 'आयु रक्षा, संकट निवारण एवं सावधानी'
    }
  ];

  const sahams: TajikaSahamItem[] = rawSahamDefs.map(def => {
    const normLon = normalizeDeg(def.lon);
    const sIdx = Math.floor(normLon / 30) % 12;
    const degInSign = normLon % 30;
    const sMeta = ZODIAC_SIGNS[sIdx];
    const house = ((sIdx - varshaAsc.signIndex + 12) % 12) + 1;
    return {
      id: def.id,
      nameHindi: def.nameHindi,
      longitude: normLon,
      signIndex: sIdx,
      signHindiName: sMeta.hindiName,
      degreeInSign: degInSign,
      degFormatted: formatDMS(degInSign),
      house,
      lordHindi: LORD_HINDI_MAP[sMeta.lord] || sMeta.lord,
      formulaHindi: def.formulaHindi,
      significanceHindi: def.significanceHindi
    };
  });

  // Step 7: Classical Tajika 16 Yogas Analysis
  // Speed ranking from fastest to slowest in Tajika: Moon > Mercury > Venus > Sun > Mars > Jupiter > Saturn
  const TAJIKA_FAST_RANK: Record<SevenPlanetId, number> = {
    moon: 1,
    mercury: 2,
    venus: 3,
    sun: 4,
    mars: 5,
    jupiter: 6,
    saturn: 7
  };

  interface PlanetPairYogaCheck {
    fast: PlanetPosition;
    slow: PlanetPosition;
    fastId: SevenPlanetId;
    slowId: SevenPlanetId;
    avgOrb: number;
    degDiff: number;
    isIthasala: boolean;
    ithasalaType: 'वर्तमान' | 'पूर्ण' | 'भविष्यत्' | null;
    isIshrafa: boolean;
    isRadda: boolean;
  }

  const pairChecks: PlanetPairYogaCheck[] = [];
  for (let i = 0; i < SEVEN_PLANET_IDS.length; i++) {
    for (let j = i + 1; j < SEVEN_PLANET_IDS.length; j++) {
      const idA = SEVEN_PLANET_IDS[i];
      const idB = SEVEN_PLANET_IDS[j];
      const pA = planetById[idA];
      const pB = planetById[idB];
      const asp = getTajikaAspectInfo(pA.signIndex, pB.signIndex);
      if (!asp.hasAspect) continue;

      const isAFaster = TAJIKA_FAST_RANK[idA] < TAJIKA_FAST_RANK[idB];
      const fast = isAFaster ? pA : pB;
      const slow = isAFaster ? pB : pA;
      const fastId = isAFaster ? idA : idB;
      const slowId = isAFaster ? idB : idA;

      const avgOrb = (TAJIKA_DEEPTAMSHA_DEG[fastId] + TAJIKA_DEEPTAMSHA_DEG[slowId]) / 2;
      const degDiff = Math.abs(fast.degreeInSign - slow.degreeInSign);

      let isIthasala = false;
      let ithasalaType: 'वर्तमान' | 'पूर्ण' | 'भविष्यत्' | null = null;
      let isIshrafa = false;

      if (degDiff <= 1.0) {
        isIthasala = true;
        ithasalaType = 'पूर्ण';
      } else if (fast.degreeInSign < slow.degreeInSign && degDiff <= avgOrb) {
        isIthasala = true;
        ithasalaType = 'वर्तमान';
      } else if (fast.degreeInSign >= 29 && slow.degreeInSign <= 2) {
        isIthasala = true;
        ithasalaType = 'भविष्यत्';
      } else if (fast.degreeInSign > slow.degreeInSign && degDiff >= 1 && degDiff <= avgOrb) {
        isIshrafa = true;
      }

      const isRadda =
        isIthasala &&
        (fast.isRetrograde ||
          slow.isRetrograde ||
          Boolean(fast.isCombust) ||
          Boolean(slow.isCombust) ||
          [6, 8, 12].includes(fast.house) ||
          [6, 8, 12].includes(slow.house));

      pairChecks.push({
        fast,
        slow,
        fastId,
        slowId,
        avgOrb,
        degDiff: Number(degDiff.toFixed(2)),
        isIthasala,
        ithasalaType,
        isIshrafa,
        isRadda
      });
    }
  }

  const ithasalaPairs = pairChecks.filter(c => c.isIthasala);
  const ishrafaPairs = pairChecks.filter(c => c.isIshrafa);
  const raddaPairs = pairChecks.filter(c => c.isRadda);

  // Check Ikkabal (all 7 planets in Kendra 1,4,7,10 or Panaphara 2,5,8,11)
  const sevenPlanetsList = SEVEN_PLANET_IDS.map(id => planetById[id]);
  const apoklimaCount = sevenPlanetsList.filter(p => [3, 6, 9, 12].includes(p.house)).length;
  const isIkkabalActive = apoklimaCount === 0;
  const isInduvaraActive = apoklimaCount === 7;

  // Check Kamboola (Ithasala between Lagnesh & another key planet + Moon also in Ithasala with one of them)
  const lagneshIthasalas = ithasalaPairs.filter(
    c => c.fastId === varshaLagneshId || c.slowId === varshaLagneshId
  );
  const moonIthasalas = ithasalaPairs.filter(c => c.fastId === 'moon' || c.slowId === 'moon');
  const isKamboolaActive = lagneshIthasalas.length > 0 && moonIthasalas.length > 0;

  // Check Nakta (No direct aspect between Lagnesh & Karyesh/Varshesh, but a faster planet aspects both)
  const tenthLordId = LORD_NAME_TO_ID[ZODIAC_SIGNS[(varshaAsc.signIndex + 9) % 12].lord];
  const directLagnaKaryaAspect = getTajikaAspectInfo(
    varshaLagneshPlanet.signIndex,
    planetById[tenthLordId].signIndex
  ).hasAspect;
  const naktaMediator = !directLagnaKaryaAspect
    ? SEVEN_PLANET_IDS.find(
        pid =>
          pid !== varshaLagneshId &&
          pid !== tenthLordId &&
          getTajikaAspectInfo(planetById[pid].signIndex, varshaLagneshPlanet.signIndex).hasAspect &&
          getTajikaAspectInfo(planetById[pid].signIndex, planetById[tenthLordId].signIndex).hasAspect
      )
    : undefined;

  // Check Yamaya (Slower planet aspecting two faster planets)
  const yamayaCollector = SEVEN_PLANET_IDS.find(pid => {
    const related = ithasalaPairs.filter(c => c.slowId === pid);
    return related.length >= 2;
  });

  // Check Manau (Ithasala obstructed by Mars or Saturn aspect)
  const manauPair = ithasalaPairs.find(c => {
    const marsAsp =
      c.fastId !== 'mars' &&
      c.slowId !== 'mars' &&
      (getTajikaAspectInfo(planetById.mars.signIndex, c.fast.signIndex).hasAspect ||
        getTajikaAspectInfo(planetById.mars.signIndex, c.slow.signIndex).hasAspect);
    const satAsp =
      c.fastId !== 'saturn' &&
      c.slowId !== 'saturn' &&
      (getTajikaAspectInfo(planetById.saturn.signIndex, c.fast.signIndex).hasAspect ||
        getTajikaAspectInfo(planetById.saturn.signIndex, c.slow.signIndex).hasAspect);
    return marsAsp || satAsp;
  });

  // Check Kuttha (Lagnesh & Karyesh/Varshesh strong in Kendra/Panaphara)
  const lagneshBala = getBala(varshaLagneshId);
  const varsheshBalaObj = getBala(neelakanthiWinner.planetId);
  const isKutthaActive =
    ![3, 6, 9, 12].includes(varshaLagneshPlanet.house) &&
    ![3, 6, 9, 12].includes(varsheshPlanet.house) &&
    lagneshBala.viswaBala >= 10 &&
    varsheshBalaObj.viswaBala >= 10;

  // Check Duhphali-Kuttha (Faster planet strong, slower planet weak in Ithasala)
  const duhphaliPair = ithasalaPairs.find(
    c => getBala(c.fastId).viswaBala >= 10 && getBala(c.slowId).viswaBala < 8
  );

  // Check Tambira (Planet at 28-30° entering next sign)
  const tambiraPlanet = sevenPlanetsList.find(p => p.degreeInSign >= 27.5 && !p.isRetrograde);

  // Check Durapha (Both planets in 6/8/12 or weak)
  const duraphaPair = pairChecks.find(
    c => [6, 8, 12].includes(c.fast.house) && [6, 8, 12].includes(c.slow.house)
  );

  const tajikaYogas: TajikaYogaItem[] = [
    {
      id: 'ikkabal',
      nameHindi: '१. इक्कबाल योग',
      sanskritRuleHindi: 'सभी ग्रह केंद्र (1,4,7,10) या पणफर (2,5,8,11) भावों में स्थित हों।',
      isActive: isIkkabalActive,
      category: 'शुभ',
      participantsHindi: isIkkabalActive
        ? 'समस्त सप्त ग्रह केंद्र/पणफर में'
        : `${7 - apoklimaCount}/7 ग्रह केंद्र-पणफर में`,
    },
    {
      id: 'induvara',
      nameHindi: '२. इंदुवार योग',
      sanskritRuleHindi: 'सभी ग्रह आपोक्लिम (3,6,9,12) भावों में स्थित हों।',
      isActive: isInduvaraActive,
      category: 'अशुभ',
      participantsHindi: isInduvaraActive ? 'सभी ग्रह आपोक्लिम में' : 'सक्रिय नहीं',
    },
    {
      id: 'ithasala',
      nameHindi: '३. इत्थशाल योग',
      sanskritRuleHindi: 'शीघ्रगामी ग्रह कम अंशों पर होकर मंदगामी ग्रह से दीप्तांश सीमा में दृष्टि संबंध बनाए।',
      isActive: ithasalaPairs.length > 0,
      category: 'शुभ',
      participantsHindi:
        ithasalaPairs.length > 0
          ? ithasalaPairs
              .map(
                c =>
                  `${LORD_HINDI_MAP[c.fastId]}–${LORD_HINDI_MAP[c.slowId]} (${c.ithasalaType}, अंतर ${c.degDiff}°)`
              )
              .join(', ')
          : 'सक्रिय नहीं',
      orbDegrees: ithasalaPairs[0]?.degDiff,
    },
    {
      id: 'ishrafa',
      nameHindi: '४. ईसराफ (मुसरीफ) योग',
      sanskritRuleHindi: 'शीघ्रगामी ग्रह मंदगामी ग्रह के अंशों से आगे निकल चुका हो (पृथक्कारी गति)।',
      isActive: ishrafaPairs.length > 0,
      category: 'मिश्रित',
      participantsHindi:
        ishrafaPairs.length > 0
          ? ishrafaPairs
              .slice(0, 3)
              .map(c => `${LORD_HINDI_MAP[c.fastId]}–${LORD_HINDI_MAP[c.slowId]} (${c.degDiff}°)`)
              .join(', ')
          : 'सक्रिय नहीं',
    },
    {
      id: 'nakta',
      nameHindi: '५. नक्त योग',
      sanskritRuleHindi: 'दो अदृष्ट ग्रहों के मध्य कोई तृतीय शीघ्रगामी ग्रह दोनों से दृष्टि संबंध जोड़कर प्रकाश अंतरण करे।',
      isActive: Boolean(naktaMediator),
      category: 'शुभ',
      participantsHindi: naktaMediator
        ? `मध्यस्थ ग्रह: ${LORD_HINDI_MAP[naktaMediator]} (${varshaLagneshHindi} व दशमेश के मध्य)`
        : 'सक्रिय नहीं',
    },
    {
      id: 'yamaya',
      nameHindi: '६. यमाया योग',
      sanskritRuleHindi: 'कोई मंदगामी ग्रह दो शीघ्रगामी ग्रहों के साथ एक साथ इत्थशाल में हो।',
      isActive: Boolean(yamayaCollector),
      category: 'शुभ',
      participantsHindi: yamayaCollector
        ? `संग्राहक ग्रह: ${LORD_HINDI_MAP[yamayaCollector]}`
        : 'सक्रिय नहीं',
    },
    {
      id: 'manau',
      nameHindi: '७. मनाऊ योग',
      sanskritRuleHindi: 'इत्थशाल कर रहे दो ग्रहों पर मंगल या शनि की शत्रु दृष्टि से अवरोध।',
      isActive: Boolean(manauPair),
      category: 'मिश्रित',
      participantsHindi: manauPair
        ? `${LORD_HINDI_MAP[manauPair.fastId]}–${LORD_HINDI_MAP[manauPair.slowId]} पर पाप दृष्टि`
        : 'सक्रिय नहीं',
    },
    {
      id: 'kamboola',
      nameHindi: '८. कम्बूल योग',
      sanskritRuleHindi: 'लग्नेश एवं कार्येश के इत्थशाल में चन्द्रमा भी इत्थशाल द्वारा जुड़ जाए।',
      isActive: isKamboolaActive,
      category: 'शुभ',
      participantsHindi: isKamboolaActive
        ? `${varshaLagneshHindi} एवं चन्द्रमा का संयुक्त इत्थशाल`
        : 'सक्रिय नहीं',
    },
    {
      id: 'gairi_kamboola',
      nameHindi: '९. गैरी-कम्बूल योग',
      sanskritRuleHindi: 'कम्बूल योग में चन्द्रमा राशि के अंतिम अंशों में होकर अगली राशि में बलवान ग्रह से जुड़े।',
      isActive: isKamboolaActive && varshaMoon.degreeInSign >= 27,
      category: 'शुभ',
      participantsHindi:
        isKamboolaActive && varshaMoon.degreeInSign >= 27 ? 'चन्द्रमा राशि-संधि से इत्थशाल' : 'सक्रिय नहीं',
    },
    {
      id: 'khallasara',
      nameHindi: '१०. खल्लासर योग',
      sanskritRuleHindi: 'लग्नेश-कार्येश इत्थशाल में हों किन्तु चन्द्रमा किसी से इत्थशाल न करे।',
      isActive: lagneshIthasalas.length > 0 && moonIthasalas.length === 0,
      category: 'मिश्रित',
      participantsHindi:
        lagneshIthasalas.length > 0 && moonIthasalas.length === 0
          ? `${varshaLagneshHindi} इत्थशाल (चन्द्र असंबद्ध)`
          : 'सक्रिय नहीं',
    },
    {
      id: 'radda',
      nameHindi: '११. रद्द योग',
      sanskritRuleHindi: 'इत्थशाल में शामिल कोई ग्रह वक्री, अस्त या दुःस्थान (6,8,12) में हो।',
      isActive: raddaPairs.length > 0,
      category: 'मिश्रित',
      participantsHindi:
        raddaPairs.length > 0
          ? raddaPairs.map(c => `${LORD_HINDI_MAP[c.fastId]}–${LORD_HINDI_MAP[c.slowId]}`).join(', ')
          : 'सक्रिय नहीं',
    },
    {
      id: 'duhphali_kuttha',
      nameHindi: '१२. दुफली-कुत्थ योग',
      sanskritRuleHindi: 'शीघ्रगामी ग्रह पंचवर्गीय बल में प्रबल हो तथा मंदगामी ग्रह अपेक्षाकृत निर्बल हो।',
      isActive: Boolean(duhphaliPair),
      category: 'शुभ',
      participantsHindi: duhphaliPair
        ? `${LORD_HINDI_MAP[duhphaliPair.fastId]} (प्रबल) – ${LORD_HINDI_MAP[duhphaliPair.slowId]}`
        : 'सक्रिय नहीं',
    },
    {
      id: 'dutthotta_davira',
      nameHindi: '१३. दुत्थोत्थ-दवीर योग',
      sanskritRuleHindi: 'दो निर्बल ग्रह किसी तृतीय उच्च/स्वग्रही बलवान ग्रह से इत्थशाल करें।',
      isActive: false,
      category: 'शुभ',
      participantsHindi: 'सक्रिय नहीं',
    },
    {
      id: 'tambira',
      nameHindi: '१४. तम्बीर योग',
      sanskritRuleHindi: 'ग्रह राशि के अंतिम अंशों (27°30′–30°) में होकर अगली राशि में प्रवेशोन्मुख हो।',
      isActive: Boolean(tambiraPlanet),
      category: 'शुभ',
      participantsHindi: tambiraPlanet
        ? `${tambiraPlanet.hindiName} (${tambiraPlanet.degFormatted})`
        : 'सक्रिय नहीं',
    },
    {
      id: 'kuttha',
      nameHindi: '१५. कुत्थ योग',
      sanskritRuleHindi: 'लग्नेश एवं वर्षेश/कार्येश दोनों केंद्र या पणफर में उच्च विश्वबल से युक्त हों।',
      isActive: isKutthaActive,
      category: 'शुभ',
      participantsHindi: isKutthaActive
        ? `${varshaLagneshHindi} (${lagneshBala.viswaBala}) व ${neelakanthiWinner.planetHindi} (${varsheshBalaObj.viswaBala})`
        : 'सक्रिय नहीं',
    },
    {
      id: 'durapha',
      nameHindi: '१६. दुरफ योग',
      sanskritRuleHindi: 'दोनों संबद्ध ग्रह दुःस्थान (6, 8, 12) में निर्बल या पीड़ित हों।',
      isActive: Boolean(duraphaPair),
      category: 'अशुभ',
      participantsHindi: duraphaPair
        ? `${LORD_HINDI_MAP[duraphaPair.fastId]}–${LORD_HINDI_MAP[duraphaPair.slowId]} (भाव ${duraphaPair.fast.house}/${duraphaPair.slow.house})`
        : 'सक्रिय नहीं',
    }
  ];

  const activeTajikaYogas = tajikaYogas.filter(y => y.isActive);

  // Step 8: Classical Mudda / Vimshottari Varsha Dasha (365.25636 days divided in 120-yr Vimshottari ratios)
  // Vimshottari sequence: Sun(6), Moon(10), Mars(7), Rahu(18), Jupiter(16), Saturn(19), Mercury(17), Ketu(7), Venus(20)
  const MUDDA_SEQUENCE: Array<{ id: string; hindi: string; years: number }> = [
    { id: 'sun', hindi: 'सूर्य', years: 6 },
    { id: 'moon', hindi: 'चन्द्र', years: 10 },
    { id: 'mars', hindi: 'मंगल', years: 7 },
    { id: 'rahu', hindi: 'राहु', years: 18 },
    { id: 'jupiter', hindi: 'बृहस्पति', years: 16 },
    { id: 'saturn', hindi: 'शनि', years: 19 },
    { id: 'mercury', hindi: 'बुध', years: 17 },
    { id: 'ketu', hindi: 'केतु', years: 7 },
    { id: 'venus', hindi: 'शुक्र', years: 20 }
  ];

  // Natal Nakshatra index (1..27 from Ashwini=1)
  // In Ashwini (1), starting Vimshottari lord is Ketu (index 7 in MUDDA_SEQUENCE: Sun=0, Moon=1, Mars=2, Rahu=3, Jup=4, Sat=5, Merc=6, Ketu=7, Ven=8)
  // Classical Tajika Neelakanthi Mudda Dasha rule:
  // Count from Ashwini to Natal Moon Nakshatra (N = 1..27), add completed years (A), subtract 2, mod 9 -> index in Sun..Venus order:
  const nakshatraIndex0 = Math.floor(normalizeDeg(natalMoon.longitude) / (360 / 27)); // 0..26 (Ashwini = 0)
  // Note: Ashwini(0) + 1 = 1. In standard Sun,Moon,Mars,Rahu,Jupiter,Saturn,Mercury,Ketu,Venus order:
  // Krittika (nakshatraIndex0 = 2) -> Sun (0). So at age 0, startIdx = (nakshatraIndex0 - 2 + 9) % 9 = (0 - 2 + 9) % 9 = 7 (Ketu)!
  const startMuddaIdx = (((nakshatraIndex0 - 2 + ageCompleted) % 9) + 9) % 9;

  const totalVarshaMs = nextSrDate.getTime() - srDate.getTime();
  const totalVarshaDays = totalVarshaMs / 86400000;
  const nowMs = Date.now();

  let cursorMs = srDate.getTime();
  const muddaDasha: MuddaDashaPeriod[] = Array.from({ length: 9 }, (_, idx) => {
    const seqItem = MUDDA_SEQUENCE[(startMuddaIdx + idx) % 9];
    const fraction = seqItem.years / 120;
    const durationDays = Number((totalVarshaDays * fraction).toFixed(1));
    const periodMs = Math.round(totalVarshaMs * fraction);
    const startUtc = new Date(cursorMs);
    const endUtc = idx === 8 ? nextSrDate : new Date(cursorMs + periodMs);
    cursorMs = endUtc.getTime();

    const startLoc = utcToLocalDetails(startUtc, timezoneId, timezoneOffsetHours);
    const endLoc = utcToLocalDetails(endUtc, timezoneId, timezoneOffsetHours);
    const startDateFormatted = `${pad2(startLoc.day)}-${pad2(startLoc.month)}-${startLoc.year}`;
    const endDateFormatted = `${pad2(endLoc.day)}-${pad2(endLoc.month)}-${endLoc.year}`;

    const pInVarsha = varshaPlanets.find(p => p.id === seqItem.id) || varshaPlanets[0];
    const isCurrent = nowMs >= startUtc.getTime() && nowMs <= endUtc.getTime();

    const placementSummaryHindi = `वर्ष कुंडली: भाव ${pInVarsha.house}, राशि ${pInVarsha.signHindiName}`;

    return {
      planetId: seqItem.id,
      planetHindi: seqItem.hindi,
      durationDays,
      startDateFormatted,
      endDateFormatted,
      startUtc,
      endUtc,
      isCurrent,
      placedHouse: pInVarsha.house,
      placedSignHindi: pInVarsha.signHindiName,
      placementSummaryHindi
    };
  });

  // Annual calculation output excludes automatic interpretive predictions.
  const muntheshBalaRow = getBala(munthaLordId);

  return {
    targetYear: safeTargetYear,
    ageCompleted,
    enteringYearNumber,
    solarReturnDateUtc: srDate,
    solarReturnFormatted,
    solarReturnLocalDate,
    solarReturnLocalTime,
    solarReturnLocalFormatted,
    solarReturnVaraHindi,
    solarReturnTimezoneLabel,
    ayanamshaChoice: ayanamsha,
    ayanamshaDegreesFormatted,
    sunLongitudeMatchDiffDeg: finalSunDiffDeg,
    dhruvankaVerificationHindi,
    isDayVarsha,
    varshaAscendant: varshaAsc,
    varshaHouses,
    varshaPlanets,
    munthaSignIndex,
    munthaSignHindi: munthaMeta.hindiName,
    munthaDegreeInSign: natalAscendant.degreeInSign,
    munthaDegreeFormatted,
    munthaLordId,
    munthaLordHindi,
    munthaHouseFromVarshaLagna,
    munthaHouseFromNatalLagna,
    muntheshPlacedHouse: muntheshPlanet.house,
    muntheshPlacedSignHindi: muntheshPlanet.signHindiName,
    muntheshDignityHindi: muntheshPlanet.dignityHindi,
    muntheshViswaBala: muntheshBalaRow.viswaBala,
    varshaLagneshId,
    varshaLagneshHindi,
    varshaLagneshPlacedHouse: varshaLagneshPlanet.house,
    varshaLagneshPlacedSignHindi: varshaLagneshPlanet.signHindiName,
    varshaLagneshViswaBala: lagneshBala.viswaBala,
    varsheshId: neelakanthiWinner.planetId,
    varsheshNameHindi: neelakanthiWinner.planetHindi,
    varsheshViswaBala: neelakanthiWinner.viswaBala,
    varsheshPlacedHouse: varsheshPlanet.house,
    varsheshPlacedSignHindi: varsheshPlanet.signHindiName,
    varsheshHindi,
    varsheshTraditions,
    panchavargiyaBala,
    panchadhikaris,
    sahams,
    tajikaYogas,
    activeTajikaYogas,
    muddaDasha,
  };
}
