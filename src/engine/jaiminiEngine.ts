/**
 * Jaimini Astrology Calculation Engine (जैमिनी सूत्र पद्धति)
 *
 * Documented Classical Conventions (Maharshi Jaimini's Upadesha Sutras & Brihat Parashara Hora Shastra):
 *
 * 1. Chara Karakas (सप्त चर कारक — Primary Classical Convention):
 *    - Primary convention: Parashara / Jaimini 7-Karaka (Saptakaraka) scheme using the 7 physical
 *      Grahas (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn — excluding Rahu/Ketu).
 *    - Ranked in strictly descending order of `degreeInSign` (0° to 30° traversed in the sign):
 *      1. AK  (Atmakaraka / आत्मकारक)       — Highest degree in sign
 *      2. AmK (Amatyakaraka / अमात्यकारक)   — 2nd highest degree in sign
 *      3. BK  (Bhratrukaraka / भ्रातृकारक)  — 3rd highest degree in sign
 *      4. MK  (Matrukaraka / मातृकारक)      — 4th highest degree in sign
 *      5. PK  (Putrakaraka / पुत्रकारक)      — 5th highest degree in sign
 *      6. GK  (Gnatikaraka / ज्ञातिकारक)     — 6th highest degree in sign
 *      7. DK  (Darakaraka / दाराकारक)       — Lowest degree in sign
 *    - Secondary reference (`karakas8`): 8-Karaka scheme including Rahu with retrograde degree
 *      `(30° - rahu.degreeInSign)` and Pitrukaraka (`PiK`).
 *
 * 2. Jaimini Rashi Drishti (राशि दृष्टि — Sign Aspects Only, NEVER Parashari Graha Drishti):
 *    - Jaimini aspects are strictly sign-based (Rashi Drishti) by sign modality (Jaimini Sutras 1.1.15–19).
 *    - Parashari planetary aspects (such as 4th/8th for Mars, 5th/9th for Jupiter, 3rd/10th for Saturn,
 *      or universal 7th-house planetary opposition) are NEVER mixed into Jaimini Rashi Drishti:
 *      - Chara Rashis (Movable: Aries 0, Cancer 3, Libra 6, Capricorn 9) aspect all Sthira (Fixed)
 *        Rashis EXCEPT the adjacent Sthira Rashi `(sIdx + 1) % 12`.
 *      - Sthira Rashis (Fixed: Taurus 1, Leo 4, Scorpio 7, Aquarius 10) aspect all Chara (Movable)
 *        Rashis EXCEPT the adjacent preceding Chara Rashi `(sIdx - 1 + 12) % 12`.
 *      - Dvisvabhava Rashis (Dual: Gemini 2, Virgo 5, Sagittarius 8, Pisces 11) aspect the other 3 Dual Rashis.
 *    - Every sign aspects 3 signs, and Jaimini Rashi Drishti is 100% mutually symmetric.
 *
 * 3. Arudha Padas (A1–A12), Arudha Lagna (AL), and Upapada Lagna (UL):
 *    - Nominal Arudha of a house `H`: count from `H` to its Lord's sign (`dist = (lordSign - H + 12) % 12`),
 *      then count the same distance further from the Lord's sign (`nominal = (lordSign + dist) % 12`).
 *    - Classical Swastha / Darapada Exception (BPHS Ch. 29 / Jaimini Sutras 1.1.30–32):
 *      An Arudha Pada cannot fall in the 1st (`H`) or 7th (`(H + 6) % 12`) from the house itself:
 *      - If Lord is in 1st from `H` (`dist === 0`): Pada shifts 10th from `H` -> `(H + 9) % 12`.
 *      - If Lord is in 7th from `H` (`dist === 6`): Pada shifts 10th from 7th = 4th from `H` -> `(H + 3) % 12`.
 *      - If Lord is in 4th (`dist === 3`) or 10th (`dist === 9`) from `H`: nominal Pada lands in 7th from `H`,
 *        so it shifts 10th from that 7th position = 4th from `H` -> `(H + 3) % 12`.
 *    - `AL` (Arudha Lagna) = `A1` (Arudha of 1st house).
 *    - `UL` (Upapada Lagna) = `A12` (Arudha of 12th house).
 *
 * 4. Jaimini Chara Dasha (जैमिनी चर दशा — Classical Parashara / K.N. Rao Convention):
 *    - Savya (Direct / Odd-Footed) Signs: `[0, 1, 2, 6, 7, 8]` (Aries, Taurus, Gemini, Libra, Scorpio, Sagittarius).
 *    - Apasavya (Reverse / Even-Footed) Signs: `[3, 4, 5, 9, 10, 11]` (Cancer, Leo, Virgo, Capricorn, Aquarius, Pisces).
 *    - Progression of 12 Rashi Mahadashas from Lagna:
 *      Determined by the 9th house from Lagna (`ninthSign = (lagnaSignIndex + 8) % 12`):
 *      - If `ninthSign` is Savya -> Mahadashas proceed Forward (Zodiacally) from Lagna.
 *      - If `ninthSign` is Apasavya -> Mahadashas proceed Backward (Anti-Zodiacally) from Lagna.
 *    - Duration of each Rashi Mahadasha (`1` to `12` years):
 *      - For a Savya sign `S`, count forward from `S` to its Lord's sign: `dist = (lordSign - S + 12) % 12`.
 *      - For an Apasavya sign `S`, count backward from `S` to its Lord's sign: `dist = (S - lordSign + 12) % 12`.
 *      - If the Lord is in its own sign (`dist === 0`), duration is **12 years**; otherwise duration is **`dist` years** (`1..11`).
 *    - Antardashas: 12 equal sub-periods per Mahadasha (each of `years` months), proceeding Forward for Savya
 *      Mahadasha signs and Backward for Apasavya Mahadasha signs, starting from the sign next to the Mahadasha
 *      sign and ending with the Mahadasha sign itself.
 */

import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import { ZODIAC_SIGNS } from './astronomy.ts';
import { getVargaSignIndex } from './vargaEngine.ts';
import { formatDate } from './dashaEngine.ts';

export interface CharaKaraka {
  code: 'AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK' | 'PiK';
  name: string;
  hindiName: string;
  significanceHindi: string;
  planetName: string;
  planetHindi: string;
  degreesInSign: number;
  degFormatted: string;
  signIndex: number;
  signName: string;
  signHindiName: string;
  navamshaSignIndex: number;
  navamshaSignName: string;
  navamshaSignHindiName: string;
}

export interface ArudhaPadaInfo {
  houseNumber: number; // 1 to 12
  code: string; // A1 (AL), A2, ..., A12 (UL)
  nameHindi: string;
  houseSignIndex: number;
  houseSignHindiName?: string;
  houseLordName: string;
  houseLordHindi?: string;
  lordSignIndex: number;
  lordSignHindiName?: string;
  distanceToLord?: number; // 1..12 (inclusive count from house to lord)
  nominalSignIndex?: number;
  nominalSignHindiName?: string;
  exceptionApplied: boolean;
  exceptionRuleHindi?: string;
  signIndex: number;
  signName: string;
  signHindiName: string;
  signLordName?: string;
  signLordHindi?: string;
  houseFromLagna: number;
  occupyingPlanetsHindi?: string[];
  significanceHindi: string;
}

export interface JaiminiAspect {
  fromSignIndex: number;
  fromSignName: string;
  fromSignHindi: string;
  modality: 'Chara' | 'Sthira' | 'Dvisvabhava';
  occupyingPlanets: string[];
  occupyingPlanetsHindi: string[];
  aspectedSigns: {
    signIndex: number;
    signName: string;
    signHindi: string;
    planets: string[];
    planetNames: string[];
  }[];
}

export interface JaiminiCharaDashaSubPeriod {
  signIndex: number;
  signName: string;
  signHindiName: string;
  months: number;
  years: number;
  startDate: Date;
  endDate: Date;
  startFormatted: string;
  endFormatted: string;
  isCurrent: boolean;
}

export interface JaiminiCharaDashaPeriod {
  signIndex: number;
  signName: string;
  signHindiName: string;
  lordName: string;
  lordSignIndex: number;
  countingGroup: 'Savya' | 'Apasavya';
  countingDirection: 'Forward' | 'Backward';
  years: number;
  startYearOffset: number;
  endYearOffset: number;
  startDate: Date;
  endDate: Date;
  startFormatted: string;
  endFormatted: string;
  isCurrent: boolean;
  antardashas: JaiminiCharaDashaSubPeriod[];
}

export interface JaiminiCharaDashaResult {
  convention: string;
  lagnaSignIndex: number;
  ninthHouseSignIndex: number;
  progressionDirection: 'Forward' | 'Backward';
  totalCycleYears: number;
  periods: JaiminiCharaDashaPeriod[];
}

export interface JaiminiAnalysis {
  conventionSummary: string;
  karakas: CharaKaraka[];
  karakas8?: CharaKaraka[];
  atmakaraka: CharaKaraka;
  amatyakaraka: CharaKaraka;
  allArudhas: ArudhaPadaInfo[];
  arudhaLagna: ArudhaPadaInfo & {
    lordName: string;
  };
  upapadaLagna: ArudhaPadaInfo & {
    lordName: string;
  };
  karakamsha: {
    signIndex: number;
    signName: string;
    signHindiName: string;
    houseFromLagna: number;
    atmakarakaPlanet: string;
    atmakarakaPlanetHindi: string;
  };
  swamsha: {
    signIndex: number;
    signName: string;
    signHindiName: string;
  };
  rashiAspects: JaiminiAspect[];
  charaDasha: JaiminiCharaDashaResult;
}

export const SAVYA_SIGNS = [0, 1, 2, 6, 7, 8] as const;     // Aries, Taurus, Gemini, Libra, Scorpio, Sagittarius
export const APASAVYA_SIGNS = [3, 4, 5, 9, 10, 11] as const; // Cancer, Leo, Virgo, Capricorn, Aquarius, Pisces

export function isSavyaSign(signIndex: number): boolean {
  const norm = ((signIndex % 12) + 12) % 12;
  return (SAVYA_SIGNS as readonly number[]).includes(norm);
}

const ARUDHA_METAS: { code: string; nameHindi: string; sigHindi: string }[] = [
  { code: 'AL (A1)', nameHindi: 'आरूढ़ लग्न (AL)', sigHindi: 'सामाजिक छवि, बाह्य व्यक्तित्व, प्रतिष्ठा व सांसारिक स्थिति' },
  { code: 'A2', nameHindi: 'धन आरूढ़ (A2)', sigHindi: 'आर्थिक स्थिति, संचित धन, कुटुंब की धारणा व संसाधन' },
  { code: 'A3', nameHindi: 'भ्रातृ आरूढ़ (A3)', sigHindi: 'पराक्रम, छोटे भाई-बहन, लेखन, संचार व बाह्य साहस' },
  { code: 'A4', nameHindi: 'मातृ/सुख आरूढ़ (A4)', sigHindi: 'गृहसुख, वाहन, अचल सम्पत्ति व पारिवारिक सुख' },
  { code: 'A5', nameHindi: 'पुत्र आरूढ़ (A5)', sigHindi: 'संतान, बौद्धिक ख्याति, पूर्वपुण्य व मन्त्र सिद्धि' },
  { code: 'A6', nameHindi: 'शत्रु आरूढ़ (A6)', sigHindi: 'शत्रु, रोग, ऋण, प्रतियोगिता व कानूनी विवाद' },
  { code: 'A7', nameHindi: 'दार आरूढ़ (A7)', sigHindi: 'जीवनसाथी, व्यापारिक साझेदार, बाह्य सम्बंध व सहयोग' },
  { code: 'A8', nameHindi: 'मृत्यु आरूढ़ (A8)', sigHindi: 'आयु, गुप्त रहस्य, अचानक परिवर्तन व संकट' },
  { code: 'A9', nameHindi: 'भाग्य आरूढ़ (A9)', sigHindi: 'धर्म, गुरु, तीर्थयात्रा, उच्च ज्ञान व ईश्वरीय अनुग्रह' },
  { code: 'A10', nameHindi: 'राज्य आरूढ़ (A10)', sigHindi: 'कर्मक्षेत्र, पदोन्नति, शासन से लाभ, यश व नेतृत्व' },
  { code: 'A11', nameHindi: 'लाभ आरूढ़ (A11)', sigHindi: 'आय, मित्र, अभिलाषा पूर्ति व वित्तीय लाभ' },
  { code: 'UL (A12)', nameHindi: 'उपपद लग्न (UL)', sigHindi: 'वैवाहिक स्थिरता, जीवनसाथी का कुल, विवाह का स्थायित्व व मोक्ष' }
];

// -------------------------------------------------------------
// 1. ARUDHA PADAS (A1-A12, AL, UL) WITH CLASSICAL EXCEPTIONS
// -------------------------------------------------------------

const JAIMINI_LORD_HINDI_MAP: Record<string, string> = {
  Sun: 'सूर्य',
  Moon: 'चंद्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'गुरु',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु'
};

function findPlanetByLordName(planets: PlanetPosition[], lordName: string): PlanetPosition {
  const lower = (lordName || '').toLowerCase();
  const hindi = JAIMINI_LORD_HINDI_MAP[lordName];
  const matches = planets.filter(
      p => !p.isTransitOverlay && (
        p.id.toLowerCase() === lower ||
        p.name.toLowerCase() === lower ||
        (hindi && p.hindiName === hindi)
      )
  );
  // The first planet in the list is NOT a valid substitute for a missing lord.
  if (matches.length !== 1 || !Number.isInteger(matches[0].signIndex) ||
      matches[0].signIndex < 0 || matches[0].signIndex > 11) {
    throw new Error(`Jaimini requires exactly one verified natal ${lordName} with sign 0..11.`);
  }
  return matches[0];
}

const JAIMINI_SEVEN_IDS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const;

function verifyJaiminiNatalPlanets(planets: PlanetPosition[], requireDegrees: boolean): PlanetPosition[] {
  if (!Array.isArray(planets)) throw new Error('Jaimini requires natal planetary positions.');
  const natal = planets.filter(p => !p.isTransitOverlay);
  for (const id of JAIMINI_SEVEN_IDS) {
    const matches = natal.filter(p => p.id.toLowerCase() === id);
    if (matches.length !== 1) throw new Error(`Jaimini requires exactly one natal ${id}.`);
    const p = matches[0];
    if (!Number.isInteger(p.signIndex) || p.signIndex < 0 || p.signIndex > 11) {
      throw new Error(`Invalid natal ${id} zodiac sign for Jaimini.`);
    }
    if (requireDegrees) {
      if (!Number.isFinite(p.longitude) || !Number.isFinite(p.degreeInSign) ||
          p.degreeInSign < 0 || p.degreeInSign >= 30) {
        throw new Error(`Invalid natal ${id} longitude/degrees for Jaimini karakas.`);
      }
      const norm = ((p.longitude % 360) + 360) % 360;
      const expectedLongitude = p.signIndex * 30 + p.degreeInSign;
      if (Math.abs(norm - expectedLongitude) > 1e-7) {
        throw new Error(`Inconsistent natal ${id} sign and longitude for Jaimini.`);
      }
    }
  }
  return natal;
}

export function calculateArudhaPada(
  houseIndex: number, // 0 to 11 (0 = 1st house, ..., 11 = 12th house)
  lagnaSignIndex: number,
  planets: PlanetPosition[]
): number {
  if (!Number.isInteger(houseIndex) || houseIndex < 0 || houseIndex > 11 ||
      !Number.isInteger(lagnaSignIndex) || lagnaSignIndex < 0 || lagnaSignIndex > 11) {
    throw new Error('Arudha requires house 0..11 and Lagna sign 0..11.');
  }
  const houseSign = ((lagnaSignIndex + houseIndex) % 12 + 12) % 12;
  const houseLordName = ZODIAC_SIGNS[houseSign].lord;
  const lordPlanet = findPlanetByLordName(planets, houseLordName);
  const lordSign = lordPlanet.signIndex;

  const distToLord = (lordSign - houseSign + 12) % 12;
  const nominalPada = (lordSign + distToLord) % 12;

  // Classical Jaimini Upadesha Sutra & Parashari (Swastha / Darapada) exceptions:
  // 1. If lord is in the house itself (distToLord === 0): jump to 10th from house
  if (distToLord === 0) {
    return (houseSign + 9) % 12;
  }
  // 2. If lord is in 7th from house (distToLord === 6): jump to 10th from 7th = 4th from house
  if (distToLord === 6) {
    return (houseSign + 3) % 12;
  }
  // 3. If nominal Pada falls in the house itself
  if (nominalPada === houseSign) {
    return (houseSign + 9) % 12;
  }
  // 4. If nominal Pada falls in 7th from the house (occurs when distToLord === 3 or 9)
  if (nominalPada === (houseSign + 6) % 12) {
    return (houseSign + 3) % 12;
  }

  return nominalPada;
}

// -------------------------------------------------------------
// 2. JAIMINI RASHI DRISHTI (SIGN ASPECTS ONLY — NO PARASHARI MIXING)
// -------------------------------------------------------------

/**
 * Pure Jaimini Rashi Drishti check between two zodiac signs (0..11).
 * Never uses Parashari planetary aspects (no 4/8 Mars, 5/9 Jupiter, 3/10 Saturn, or 7th-house opposition for Chara/Sthira).
 */
export function doesJaiminiSignAspect(fromSignIndex: number, toSignIndex: number): boolean {
  if (!Number.isInteger(fromSignIndex) || fromSignIndex < 0 || fromSignIndex > 11 ||
      !Number.isInteger(toSignIndex) || toSignIndex < 0 || toSignIndex > 11) {
    throw new Error('Jaimini Rashi Drishti requires two zodiac signs indexed 0..11.');
  }
  const from = ((fromSignIndex % 12) + 12) % 12;
  const to = ((toSignIndex % 12) + 12) % 12;
  if (from === to) return false;

  const fromModality = from % 3; // 0 = Chara (Movable), 1 = Sthira (Fixed), 2 = Dvisvabhava (Dual)
  const toModality = to % 3;

  if (fromModality === 0) {
    // Chara (0, 3, 6, 9) aspects Sthira (1, 4, 7, 10) except adjacent (from + 1) % 12
    return toModality === 1 && to !== (from + 1) % 12;
  }
  if (fromModality === 1) {
    // Sthira (1, 4, 7, 10) aspects Chara (0, 3, 6, 9) except adjacent preceding (from - 1 + 12) % 12
    return toModality === 0 && to !== (from + 11) % 12;
  }
  // Dvisvabhava (2, 5, 8, 11) aspects all other Dvisvabhava signs
  return toModality === 2;
}

export function calculateJaiminiRashiAspects(
  planets: PlanetPosition[]
): JaiminiAspect[] {
  const aspects: JaiminiAspect[] = [];
  const natal = planets.filter(p => !p.isTransitOverlay);
  if (natal.some(p => !Number.isInteger(p.signIndex) || p.signIndex < 0 || p.signIndex > 11)) {
    throw new Error('Jaimini Rashi Drishti requires valid natal zodiac signs 0..11.');
  }

  for (let sIdx = 0; sIdx < 12; sIdx++) {
    const fromSign = ZODIAC_SIGNS[sIdx];
    const modality: JaiminiAspect['modality'] =
      sIdx % 3 === 0 ? 'Chara' : sIdx % 3 === 1 ? 'Sthira' : 'Dvisvabhava';

    const targetSignIndices: number[] = [];
    for (let tIdx = 0; tIdx < 12; tIdx++) {
      if (doesJaiminiSignAspect(sIdx, tIdx)) {
        targetSignIndices.push(tIdx);
      }
    }

    const occupying = natal.filter(p => p.signIndex === sIdx);

    const aspectedSigns = targetSignIndices.map(tIdx => {
      const tSign = ZODIAC_SIGNS[tIdx];
      const inTarget = natal.filter(p => p.signIndex === tIdx);
      return {
        signIndex: tIdx,
        signName: tSign.name,
        signHindi: tSign.hindiName,
        planets: inTarget.map(p => p.hindiName),
        planetNames: inTarget.map(p => p.name)
      };
    });

    aspects.push({
      fromSignIndex: sIdx,
      fromSignName: fromSign.name,
      fromSignHindi: fromSign.hindiName,
      modality,
      occupyingPlanets: occupying.map(p => p.name),
      occupyingPlanetsHindi: occupying.map(p => p.hindiName),
      aspectedSigns
    });
  }

  return aspects;
}

// -------------------------------------------------------------
// 3. JAIMINI CHARA DASHA (PARASHARA / K.N. RAO CONVENTION)
// -------------------------------------------------------------

const SOLAR_YEAR_MS = 365.2425 * 24 * 3600 * 1000;

/**
 * Calculates Jaimini Chara Dasha (12 Rashi Mahadashas and 12 Antardashas per Mahadasha)
 * according to the documented Parashara / K.N. Rao Savya-Apasavya convention.
 */
export function calculateJaiminiCharaDasha(
  planets: PlanetPosition[],
  lagnaSignIndex: number,
  birthDate: Date,
  evaluationDate: Date = new Date()
): JaiminiCharaDashaResult {
  if (!Number.isInteger(lagnaSignIndex) || lagnaSignIndex < 0 || lagnaSignIndex > 11) {
    throw new Error('Jaimini Chara Dasha requires a valid Lagna sign 0..11.');
  }
  if (!(birthDate instanceof Date) || !Number.isFinite(birthDate.getTime()) ||
      !(evaluationDate instanceof Date) || !Number.isFinite(evaluationDate.getTime())) {
    throw new Error('Jaimini Chara Dasha requires a real birth and evaluation date.');
  }
  const natal = verifyJaiminiNatalPlanets(planets, false);
  const normLagna = ((lagnaSignIndex % 12) + 12) % 12;
  const ninthSignIndex = (normLagna + 8) % 12;
  const isDirectProgression = isSavyaSign(ninthSignIndex);
  const progressionDirection: 'Forward' | 'Backward' = isDirectProgression ? 'Forward' : 'Backward';

  const nowMs = evaluationDate.getTime();
  let currentStartMs = birthDate.getTime();
  let cumYears = 0;

  const periods: JaiminiCharaDashaPeriod[] = [];

  for (let i = 0; i < 12; i++) {
    const dashaSignIdx = isDirectProgression
      ? (normLagna + i) % 12
      : (normLagna - i + 12) % 12;

    const signMeta = ZODIAC_SIGNS[dashaSignIdx];
    const lordName = signMeta.lord;
    const lordPlanet = findPlanetByLordName(natal, lordName);
    const lordSignIdx = lordPlanet.signIndex;

    const savya = isSavyaSign(dashaSignIdx);
    const countingGroup: 'Savya' | 'Apasavya' = savya ? 'Savya' : 'Apasavya';
    const countingDirection: 'Forward' | 'Backward' = savya ? 'Forward' : 'Backward';

    // Distance in signs from Dasha Sign to Lord's Sign along the sign's Savya/Apasavya direction
    const rawDist = savya
      ? (lordSignIdx - dashaSignIdx + 12) % 12
      : (dashaSignIdx - lordSignIdx + 12) % 12;

    // Classical rule: Subtract 1 from inclusive sign count (= rawDist); if Lord is in Own Sign (rawDist === 0), full 12 years
    const years = rawDist === 0 ? 12 : rawDist;

    const durationMs = years * SOLAR_YEAR_MS;
    const endMs = currentStartMs + durationMs;
    const startDate = new Date(currentStartMs);
    const endDate = new Date(endMs);

    // 12 equal Antardashas (each of `years` months = `years / 12` years)
    // Starting from the sign next to the Mahadasha sign in the Mahadasha sign's Savya/Apasavya direction,
    // and ending with the Mahadasha sign itself as the 12th Antardasha.
    const antardashas: JaiminiCharaDashaSubPeriod[] = [];
    const antarDurationMs = durationMs / 12;
    let antarStartMs = currentStartMs;

    for (let j = 1; j <= 12; j++) {
      const antarSignIdx = savya
        ? (dashaSignIdx + j) % 12
        : (dashaSignIdx - j + 12) % 12;
      const antarSignMeta = ZODIAC_SIGNS[antarSignIdx];
      const antarEndMs = j === 12 ? endMs : antarStartMs + antarDurationMs;
      const aStart = new Date(antarStartMs);
      const aEnd = new Date(antarEndMs);

      antardashas.push({
        signIndex: antarSignIdx,
        signName: antarSignMeta.name,
        signHindiName: antarSignMeta.hindiName,
        months: years,
        years: Number((years / 12).toFixed(4)),
        startDate: aStart,
        endDate: aEnd,
        startFormatted: formatDate(aStart),
        endFormatted: formatDate(aEnd),
        isCurrent: nowMs >= antarStartMs && nowMs < antarEndMs
      });

      antarStartMs = antarEndMs;
    }

    periods.push({
      signIndex: dashaSignIdx,
      signName: signMeta.name,
      signHindiName: signMeta.hindiName,
      lordName,
      lordSignIndex: lordSignIdx,
      countingGroup,
      countingDirection,
      years,
      startYearOffset: cumYears,
      endYearOffset: cumYears + years,
      startDate,
      endDate,
      startFormatted: formatDate(startDate),
      endFormatted: formatDate(endDate),
      isCurrent: nowMs >= currentStartMs && nowMs < endMs,
      antardashas
    });

    currentStartMs = endMs;
    cumYears += years;
  }

  return {
    convention: 'Parashara / K.N. Rao Savya-Apasavya Chara Dasha (7-Lord, 1–12 Years)',
    lagnaSignIndex: normLagna,
    ninthHouseSignIndex: ninthSignIndex,
    progressionDirection,
    totalCycleYears: cumYears,
    periods
  };
}

// -------------------------------------------------------------
// 4. MASTER JAIMINI SYSTEM CALCULATION
// -------------------------------------------------------------

const NATURAL_TIEBREAK_ORDER: Record<string, number> = {
  sun: 1,
  moon: 2,
  venus: 3,
  jupiter: 4,
  mercury: 5,
  mars: 6,
  saturn: 7
};

export function calculateJaimini(
  planets: PlanetPosition[],
  ascendant: HouseCusp,
  birthDate: Date
): JaiminiAnalysis {
  if (!Number.isInteger(ascendant?.signIndex) || ascendant.signIndex < 0 || ascendant.signIndex > 11 ||
      !Number.isFinite(ascendant.longitude) ||
      ((Math.floor(((ascendant.longitude % 360) + 360) % 360 / 30)) !== ascendant.signIndex)) {
    throw new Error('Jaimini requires a valid Lagna cusp with consistent sign and longitude.');
  }
  const natal = verifyJaiminiNatalPlanets(planets, true);
  // 1. Filter 7 physical planets (Rahu/Ketu excluded in standard 7-Karaka Saptakaraka convention)
  const physicalPlanets = natal.filter(p =>
    ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'].includes(p.id.toLowerCase())
  );

  // Sort descending by degree inside sign (0° to 30°), with deterministic tie-breaker
  const sorted = [...physicalPlanets].sort((a, b) => {
    const diff = b.degreeInSign - a.degreeInSign;
    if (Math.abs(diff) > 1e-9) return diff;
    return (NATURAL_TIEBREAK_ORDER[a.id.toLowerCase()] || 99) - (NATURAL_TIEBREAK_ORDER[b.id.toLowerCase()] || 99);
  });

  const KARAKA_METAS: { code: CharaKaraka['code']; name: string; hindi: string; sig: string }[] = [
    { code: 'AK', name: 'Atmakaraka (आत्मकारक)', hindi: 'आत्मकारक', sig: 'आत्मा, आत्मिक उन्नति, समग्र जीवन की दिशा एवं मूल स्वभाव का प्रतिनिधि' },
    { code: 'AmK', name: 'Amatyakaraka (अमात्यकारक)', hindi: 'अमात्यकारक', sig: 'आजीविका, पद, प्रतिष्ठा, बौद्धिक सामर्थ्य व कर्मक्षेत्र' },
    { code: 'BK', name: 'Bhratrukaraka (भ्रातृकारक)', hindi: 'भ्रातृकारक', sig: 'भ्रातृ सुख, पराक्रम, मार्गदर्शक एवं गुरु कृपा' },
    { code: 'MK', name: 'Matrukaraka (मातृकारक)', hindi: 'मातृकारक', sig: 'माता, गृहसुख, अचल सम्पत्ति व भावनात्मक संबल' },
    { code: 'PK', name: 'Putrakaraka (पुत्रकारक)', hindi: 'पुत्रकारक', sig: 'संतान, मेधा, पूर्वपुण्य, रचनात्मक प्रतिभा' },
    { code: 'GK', name: 'Gnatikaraka (ज्ञातिकारक)', hindi: 'ज्ञातिकारक', sig: 'शत्रु, रोग, ऋण, प्रतिस्पर्धा व जीवन की बाधाएं' },
    { code: 'DK', name: 'Darakaraka (दाराकारक)', hindi: 'दाराकारक', sig: 'जीवनसाथी, वैवाहिक सौख्य, साझेदारी एवं प्रेम' }
  ];

  const karakas: CharaKaraka[] = sorted.map((p, idx) => {
    const meta = KARAKA_METAS[idx];
    const d1Sign = ZODIAC_SIGNS[p.signIndex] || ZODIAC_SIGNS[0];
    const d9SignIdx = getVargaSignIndex(p.longitude, 9);
    const d9Sign = ZODIAC_SIGNS[d9SignIdx] || ZODIAC_SIGNS[0];

    return {
      code: meta.code,
      name: meta.name,
      hindiName: meta.hindi,
      significanceHindi: meta.sig,
      planetName: p.name,
      planetHindi: p.hindiName,
      degreesInSign: p.degreeInSign,
      degFormatted: p.degFormatted,
      signIndex: p.signIndex,
      signName: d1Sign.name,
      signHindiName: d1Sign.hindiName,
      navamshaSignIndex: d9SignIdx,
      navamshaSignName: d9Sign.name,
      navamshaSignHindiName: d9Sign.hindiName
    };
  });

  // 2. Calculate 8-Karaka system (including Rahu with retrograde degree `30° - rahu.degreeInSign`)
  const rahuPlanet = natal.find(p => p.id.toLowerCase() === 'rahu');
  let karakas8: CharaKaraka[] | undefined;
  if (rahuPlanet) {
    if (natal.filter(p => p.id.toLowerCase() === 'rahu').length !== 1 ||
        !Number.isFinite(rahuPlanet.longitude) || !Number.isFinite(rahuPlanet.degreeInSign) ||
        !Number.isInteger(rahuPlanet.signIndex) || rahuPlanet.signIndex < 0 || rahuPlanet.signIndex > 11 ||
        rahuPlanet.degreeInSign < 0 || rahuPlanet.degreeInSign >= 30 ||
        Math.abs(((rahuPlanet.longitude % 360) + 360) % 360 -
          (rahuPlanet.signIndex * 30 + rahuPlanet.degreeInSign)) > 1e-7) {
      throw new Error('8-Karaka Jaimini requires one internally consistent natal Rahu.');
    }
    const rahuEffectiveDeg = 30 - rahuPlanet.degreeInSign;
    const list8 = [
      ...physicalPlanets.map(p => ({ p, deg: p.degreeInSign })),
      { p: rahuPlanet, deg: rahuEffectiveDeg }
    ].sort((a, b) => b.deg - a.deg);

    const KARAKA_8_METAS: { code: CharaKaraka['code']; name: string; hindi: string; sig: string }[] = [
      { code: 'AK', name: 'Atmakaraka (आत्मकारक)', hindi: 'आत्मकारक', sig: 'आत्मा व मूल जीवन लक्ष्य' },
      { code: 'AmK', name: 'Amatyakaraka (अमात्यकारक)', hindi: 'अमात्यकारक', sig: 'कर्म व आजीविका' },
      { code: 'BK', name: 'Bhratrukaraka (भ्रातृकारक)', hindi: 'भ्रातृकारक', sig: 'भ्रातृ व गुरु' },
      { code: 'MK', name: 'Matrukaraka (मातृकारक)', hindi: 'मातृकारक', sig: 'माता व सुख' },
      { code: 'PiK', name: 'Pitrukaraka (पितृकारक)', hindi: 'पितृकारक', sig: 'पिता व धर्म' },
      { code: 'PK', name: 'Putrakaraka (पुत्रकारक)', hindi: 'पुत्रकारक', sig: 'संतान व मेधा' },
      { code: 'GK', name: 'Gnatikaraka (ज्ञातिकारक)', hindi: 'ज्ञातिकारक', sig: 'रोग व प्रतिस्पर्धा' },
      { code: 'DK', name: 'Darakaraka (दाराकारक)', hindi: 'दाराकारक', sig: 'जीवनसाथी व साझेदारी' }
    ];

    karakas8 = list8.map((item, idx) => {
      const meta = KARAKA_8_METAS[idx];
      const d1Sign = ZODIAC_SIGNS[item.p.signIndex] || ZODIAC_SIGNS[0];
      const d9SignIdx = getVargaSignIndex(item.p.longitude, 9);
      const d9Sign = ZODIAC_SIGNS[d9SignIdx] || ZODIAC_SIGNS[0];
      return {
        code: meta.code,
        name: meta.name,
        hindiName: meta.hindi,
        significanceHindi: meta.sig,
        planetName: item.p.name,
        planetHindi: item.p.hindiName,
        degreesInSign: item.deg,
        degFormatted: item.p.degFormatted,
        signIndex: item.p.signIndex,
        signName: d1Sign.name,
        signHindiName: d1Sign.hindiName,
        navamshaSignIndex: d9SignIdx,
        navamshaSignName: d9Sign.name,
        navamshaSignHindiName: d9Sign.hindiName
      };
    });
  }

  // 3. Calculate all 12 Arudha Padas (A1..A12)
  const lagnaSign = ascendant.signIndex;
  const allArudhas: ArudhaPadaInfo[] = ARUDHA_METAS.map((meta, hIdx) => {
    const houseSignIdx = (lagnaSign + hIdx) % 12;
    const houseSignMeta = ZODIAC_SIGNS[houseSignIdx];
    const houseLordName = houseSignMeta.lord;
    const houseLordHindi = JAIMINI_LORD_HINDI_MAP[houseLordName] || houseLordName;
    const lordPlanet = findPlanetByLordName(natal, houseLordName);
    const lordSignIdx = lordPlanet.signIndex;
    const lordSignMeta = ZODIAC_SIGNS[lordSignIdx];
    const dist = (lordSignIdx - houseSignIdx + 12) % 12;
    const distanceToLord = dist + 1; // 1..12 inclusive count
    const nominal = (lordSignIdx + dist) % 12;
    const nominalSignMeta = ZODIAC_SIGNS[nominal];
    const signIdx = calculateArudhaPada(hIdx, lagnaSign, natal);
    const exceptionApplied = signIdx !== nominal;
    let exceptionRuleHindi = 'सामान्य गणना (अपवाद रहित)';
    if (exceptionApplied) {
      if (nominal === houseSignIdx) {
        exceptionRuleHindi = 'स्वस्थान अपवाद (पद प्रथम भाव में पड़ने से 10वें भाव में स्थानांतरित)';
      } else if (nominal === (houseSignIdx + 6) % 12) {
        exceptionRuleHindi = 'सप्तम (दारापद) अपवाद (पद 7वें भाव में पड़ने से 4थे भाव में स्थानांतरित)';
      } else {
        exceptionRuleHindi = 'शास्त्रीय आरूढ़ अपवाद लागू';
      }
    }
    const sign = ZODIAC_SIGNS[signIdx];
    const signLordName = sign.lord;
    const signLordHindi = JAIMINI_LORD_HINDI_MAP[signLordName] || signLordName;
    const houseFromLagna = ((signIdx - lagnaSign + 12) % 12) + 1;
    const occupyingPlanetsHindi = natal
      .filter(p => p.signIndex === signIdx)
      .map(p => JAIMINI_LORD_HINDI_MAP[p.name] || p.hindiName);

    return {
      houseNumber: hIdx + 1,
      code: meta.code,
      nameHindi: meta.nameHindi,
      houseSignIndex: houseSignIdx,
      houseSignHindiName: houseSignMeta.hindiName,
      houseLordName,
      houseLordHindi,
      lordSignIndex: lordSignIdx,
      lordSignHindiName: lordSignMeta.hindiName,
      distanceToLord,
      nominalSignIndex: nominal,
      nominalSignHindiName: nominalSignMeta.hindiName,
      exceptionApplied,
      exceptionRuleHindi,
      signIndex: signIdx,
      signName: sign.name,
      signHindiName: sign.hindiName,
      signLordName,
      signLordHindi,
      houseFromLagna,
      occupyingPlanetsHindi,
      significanceHindi: meta.sigHindi
    };
  });

  const al = allArudhas[0];
  const ul = allArudhas[11];

  // 4. Karakamsha (Sign of Atmakaraka in D9 Navamsha placed in Rashi) & Swamsha (D9 Navamsha of AK)
  const akKaraka = karakas[0];
  const amkKaraka = karakas[1];
  const karakamshaSignIdx = akKaraka.navamshaSignIndex;
  const karakamshaSign = ZODIAC_SIGNS[karakamshaSignIdx];
  const karakamshaHouseFromLagna = ((karakamshaSignIdx - lagnaSign + 12) % 12) + 1;

  // 5. Pure Jaimini Rashi Aspects (Sign-to-Sign only)
  const rashiAspects = calculateJaiminiRashiAspects(natal);

  // 6. Jaimini Chara Dasha
  const charaDasha = calculateJaiminiCharaDasha(natal, lagnaSign, birthDate);

  return {
    conventionSummary:
      '7-Karaka Saptakaraka (AK..DK), Pure Rashi Drishti (Chara/Sthira/Dvisvabhava), Swastha/7th Arudha Exceptions (10th/4th jump), Parashara/K.N. Rao Chara Dasha',
    karakas,
    karakas8,
    atmakaraka: akKaraka,
    amatyakaraka: amkKaraka,
    allArudhas,
    arudhaLagna: {
      ...al,
      lordName: al.houseLordName
    },
    upapadaLagna: {
      ...ul,
      lordName: ul.houseLordName
    },
    karakamsha: {
      signIndex: karakamshaSignIdx,
      signName: karakamshaSign.name,
      signHindiName: karakamshaSign.hindiName,
      houseFromLagna: karakamshaHouseFromLagna,
      atmakarakaPlanet: akKaraka.planetName,
      atmakarakaPlanetHindi: akKaraka.planetHindi
    },
    swamsha: {
      signIndex: karakamshaSignIdx,
      signName: karakamshaSign.name,
      signHindiName: karakamshaSign.hindiName
    },
    rashiAspects,
    charaDasha
  };
}
