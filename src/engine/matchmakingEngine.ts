/**
 * Vedic Astrology Kundli Matching (अष्टकूट 36 गुण मिलान एवं मांगलिक दोष विश्लेषण) Engine
 *
 * Classical Basis & Documented Conventions:
 * 1. Ashtakoota 36-Guna Milan (Brihat Parashara Hora Shastra / Muhurta Chintamani, Vivaha Prakarana):
 *    - Koota 1: Varna (वर्ण कूट — Max 1 pt): Brahmin (Cancer, Scorpio, Pisces = 4),
 *      Kshatriya (Aries, Leo, Sagittarius = 3), Vaishya (Taurus, Virgo, Capricorn = 2),
 *      Shudra (Gemini, Libra, Aquarius = 1). Groom Varna >= Bride Varna => 1 pt, else 0.
 *    - Koota 2: Vashya (वश्य कूट — Max 2 pts): 5 categories with degree-accurate Sagittarius
 *      (0–15° Manava, 15–30° Chatushpada) & Capricorn (0–15° Chatushpada, 15–30° Jalachara)
 *      splits, evaluated via a documented customary 5×5 Vashya scoring matrix
 *      (0, 0.5, 1, 2 pts); the full numerical matrix is NOT attested in MC 6.23.
 *    - Koota 3: Tara (तारा कूट — Max 3 pts): Mutual 9-fold Nakshatra distance (1..9).
 *      Taras 3 (Vipat), 5 (Pratyari), 7 (Vadha) are inauspicious; 1, 2, 4, 6, 8, 9 are auspicious.
 *      Both auspicious => 3 pts; one auspicious => 1.5 pts; both inauspicious => 0 pts.
 *    - Koota 4: Yoni (योनि कूट — Max 4 pts): User-Panchang-checked 14×14 Yoni scoring matrix (0, 1, 2, 3, 4 pts)
 *      across all 14 Yoni animals (Horse, Elephant, Sheep, Serpent, Dog, Cat, Rat, Cow, Buffalo,
 *      Tiger, Deer, Monkey, Mongoose, Lion). Never reduced to a 3-state same/enemy/neutral shortcut.
 *    - Koota 5: Graha Maitri (ग्रहमैत्री कूट — Max 5 pts): Parashari Naisargika Maitri of Moon
 *      Rashi Lords (5, 4, 3, 1, 0.5, 0 pts).
 *    - Koota 6: Gana (गण कूट — Max 6 pts): Deva, Manushya, Rakshasa per Muhurta Chintamani
 *      (Same = 6; Groom Deva + Bride Manushya = 6; Groom Manushya + Bride Deva = 5;
 *      Groom Rakshasa + Bride Deva = 1; Groom Deva + Bride Rakshasa = 0; Manushya + Rakshasa = 0).
 *    - Koota 7: Bhakoot (भकूट कूट — Max 7 pts): Rashi distances 1/1, 1/7, 3/11, 4/10 => 7 pts;
 *      2/12 (Dwidwadasha), 5/9 (Navapanchama), 6/8 (Shadashtaka) => 0 pts in the 36-Guna table,
 *      with classical Parihara documented when Rashi Lords are identical or mutual friends;
 *      the friendship exception requires Nadi and Nakshatra purity (MC 6.31–32).
 *      Parihara changes interpretation, NOT the original 7-point score.
 *    - Koota 8: Nadi (नाड़ी कूट — Max 8 pts): Adi, Madhya, Antya. Different Nadi => 8 pts;
 *      Same Nadi => 0 pts in the 36-Guna table, with classical Parihara documented when
 *      (a) Same Rashi & different Nakshatra, (b) Same Nakshatra & different Rashi, or
 *      (c) Same Nakshatra & different Pada (Charana), MC 6.36 (not 6.35).
 *      Parihara changes interpretation, NOT the original 8-point score.
 *
 * 2. Manglik / Kuja Dosha (मांगलिक / कुज दोष):
 *    - Primary convention: Mars in houses 1, 4, 7, 8, or 12 from Lagna (Ascendant).
 *    - Secondary cross-check: Mars in houses 1, 4, 7, 8, or 12 from Chandra Lagna (Moon Sign).
 *    - Classical individual sign/house Pariharas are evaluated separately from ritual remedies so
 *      ritual remedies never falsely mask active Manglik Dosha.
 *
 * 3. Holistic Verdict:
 *    - Never reduces marriage compatibility to a simplistic "good/bad marriage" label from the
 *      total 36-Guna score alone; integrates Nadi/Bhakoot/Yoni/Gana Doshas, classical Pariharas,
 *      Graha Maitri, and Manglik compatibility.
 */

import { NAKSHATRAS, ZODIAC_SIGNS, normalizeDeg, calculateVedicPlanets, PlanetPosition, HouseCusp } from './astronomy.ts';
import { CityLocation } from './citiesData.ts';
import { localTimeToUtc, resolveTimezoneOffset } from './timezoneEngine.ts';
import { DEFAULT_KUNDLI_CALCULATION_SETTINGS, validateKundliBirthFacts, type KundliCalculationSettings } from './kundliStorageEngine.ts';

import { MATCHING_SCORE_CONVENTION, MATCHING_SCORE_CONVENTION_HINDI, getExactLongitudeSector, validateMatchingScoreIntegrity } from './matchmakingScoringAudit.mjs';
import { buildSymmetricPanchangYoniMatrix, isPanchangYoniPrintedPairDisputed } from './panchangYoniKoota.mjs';
export { MATCHING_SCORE_CONVENTION, MATCHING_SCORE_CONVENTION_HINDI, getExactLongitudeSector, validateMatchingScoreIntegrity } from './matchmakingScoringAudit.mjs';

export interface GunaScore {
  name: string;
  hindiName: string;
  obtainedPoints: number;
  effectivePoints?: number;
  maxPoints: number;
  descriptionHindi: string;
  groomValue: string;
  brideValue: string;
  isDosha: boolean;
  hasDoshaParihara?: boolean;
  doshaExceptionHindi?: string;
}

export interface ManglikAnalysis {
  /** False when Moon-only input was supplied; do not manufacture a Mars/Lagna chart. */
  isEvaluated: boolean;
  isManglik: boolean;
  isRawManglik: boolean;
  isMoonManglik: boolean;
  hasCancellation: boolean;
  intensity: 'Unknown' | 'None' | 'Mild' | 'Moderate' | 'Severe';
  marsHouse: number | null;
  marsHouseFromMoon: number | null;
  marsSignIndex: number;
  marsSignHindi: string;
  factorsHindi: string[];
  cancellationsHindi: string[];
}

export interface MatchingResult {
  totalPointsObtained: number;
  /** Legacy API: this equals the original 36-point sum; exceptions add no points. */
  effectivePointsWithParihara: number;
  /** Kept for stored-report compatibility; always zero for sourced calculations. */
  pariharaPointsAdded: number;
  maxPossiblePoints: number; // 36
  percentageScore: number;
  /** Explicit source-convention identifier; printed editions differ on Vashya/Yoni cells. */
  scoreConvention: 'JGB-customary-5-vashya-14-yoni-v1';
  compatibilityLevel: 'Excellent' | 'Good' | 'Average' | 'Poor';
  compatibilityHindi: string;
  gunas: GunaScore[];
  groomManglik: ManglikAnalysis;
  brideManglik: ManglikAnalysis;
  manglikMatchStatus: 'Compatible' | 'Mitigated' | 'Dosha Present' | 'Not Evaluated';
  manglikMatchHindi: string;
  verdictHindi: string;
  detailedAssessmentHindi: string[];
  activeDoshasHindi: string[];
  remediesHindi: string[];
}

export interface MatchmakingBirthProfile {
  name: string;
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:MM or HH:MM:SS
  city: CityLocation;
  latitude?: number;
  longitude?: number;
  timezoneId?: string;
  timezoneOffsetHours?: number;
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP';
  calculationSettings?: KundliCalculationSettings;
}

export interface ResolvedPartnerChartSummary {
  name: string;
  birthDate: string;
  birthTime: string;
  birthCityHindi: string;
  latitude: number;
  longitude: number;
  timezoneId: string;
  effectiveTimezoneOffsetHours: number;
  birthUtcIso: string;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  calculationSettings: KundliCalculationSettings;
  actualHouseSystem: string;
  calculationWarnings: string[];
  ascendant: HouseCusp;
  planets: PlanetPosition[];
  moonLongitude: number;
  marsLongitude: number;
  moonSignIndex: number;
  moonSignHindi: string;
  nakshatraIndex: number;
  nakshatraHindi: string;
  nakshatraPada: number;
}

export interface MatchingResultWithProfiles extends MatchingResult {
  groomProfile: ResolvedPartnerChartSummary;
  brideProfile: ResolvedPartnerChartSummary;
}

// ============================================================================
// 1. VARNA KOOTA (वर्ण कूट — Max 1 Point)
// ============================================================================
// Brahmin (Cancer=3, Scorpio=7, Pisces=11 => 4)
// Kshatriya (Aries=0, Leo=4, Sagittarius=8 => 3)
// Vaishya (Taurus=1, Virgo=5, Capricorn=9 => 2)
// Shudra (Gemini=2, Libra=6, Aquarius=10 => 1)
export const SIGN_VARNA: Record<number, number> = {
  3: 4, 7: 4, 11: 4, // Brahmin (ब्राह्मण = 4)
  0: 3, 4: 3, 8: 3,  // Kshatriya (क्षत्रिय = 3)
  1: 2, 5: 2, 9: 2,  // Vaishya (वैश्य = 2)
  2: 1, 6: 1, 10: 1  // Shudra (शूद्र = 1)
};

export const VARNA_NAMES: Record<number, string> = {
  4: 'ब्राह्मण',
  3: 'क्षत्रिय',
  2: 'वैश्य',
  1: 'शूद्र'
};

// ============================================================================
// 2. VASHYA KOOTA (वश्य कूट — Max 2 Points)
// ============================================================================
export type VashyaCode = 'Manava' | 'Chatushpada' | 'Jalachara' | 'Vanachara' | 'Keeta';

export const VASHYA_HINDI: Record<VashyaCode, string> = {
  Manava: 'मानव/द्विपद',
  Chatushpada: 'चतुष्पाद',
  Jalachara: 'जलचर',
  Vanachara: 'वनचर',
  Keeta: 'कीट'
};

/**
 * Customary 5×5 Vashya points table. MC 6.23 describes qualitative
 * relationships, not the individual fractional scores below:
 * - Same Vashya: 2 pts
 * - Manava & Chatushpada: 1 pt (domesticated/controlled)
 * - Manava & Jalachara: 0.5 pt (bhakshya-bhakshaka)
 * - Manava & Keeta: 1 pt
 * - Chatushpada & Jalachara: 1 pt
 * - Chatushpada & Keeta: 1 pt
 * - Jalachara & Vanachara: 1 pt (separate domains, no enmity)
 * - Jalachara & Keeta: 1 pt
 * - Vanachara with Manava / Chatushpada / Keeta: 0 pts
 */
export const VASHYA_MATRIX: Record<VashyaCode, Record<VashyaCode, number>> = {
  Manava:      { Manava: 2,   Chatushpada: 1, Jalachara: 0.5, Vanachara: 0, Keeta: 1 },
  Chatushpada: { Manava: 1,   Chatushpada: 2, Jalachara: 1,   Vanachara: 0, Keeta: 1 },
  Jalachara:   { Manava: 0.5, Chatushpada: 1, Jalachara: 2,   Vanachara: 1, Keeta: 1 },
  Vanachara:   { Manava: 0,   Chatushpada: 0, Jalachara: 1,   Vanachara: 2, Keeta: 0 },
  Keeta:       { Manava: 1,   Chatushpada: 1, Jalachara: 1,   Vanachara: 0, Keeta: 2 }
};

/**
 * Determines Vashya category from Moon longitude (or sign index if only sign is known).
 * Per Muhurta Chintamani:
 * - Gemini (2), Virgo (5), Libra (6), Aquarius (10), Sagittarius 0–15° (240–255°): Manava (Dwipada)
 * - Aries (0), Taurus (1), Sagittarius 15–30° (255–270°), Capricorn 0–15° (270–285°): Chatushpada
 * - Cancer (3), Pisces (11), Capricorn 15–30° (285–300°): Jalachara
 * - Leo (4): Vanachara
 * - Scorpio (7): Keeta
 */
export function getVashyaCategoryFromLongitude(moonLongitude: number): { code: VashyaCode; hindi: string } {
  const norm = normalizeDeg(moonLongitude);
  const signIdx = Math.floor(norm / 30);
  const degInSign = norm % 30;

  if (signIdx === 8) {
    // Sagittarius: 0-15° Manava (Dwipada), 15-30° Chatushpada
    const code: VashyaCode = degInSign < 15 ? 'Manava' : 'Chatushpada';
    return { code, hindi: VASHYA_HINDI[code] };
  }
  if (signIdx === 9) {
    // Capricorn: 0-15° Chatushpada, 15-30° Jalachara
    const code: VashyaCode = degInSign < 15 ? 'Chatushpada' : 'Jalachara';
    return { code, hindi: VASHYA_HINDI[code] };
  }
  if ([0, 1].includes(signIdx)) return { code: 'Chatushpada', hindi: VASHYA_HINDI.Chatushpada };
  if ([2, 5, 6, 10].includes(signIdx)) return { code: 'Manava', hindi: VASHYA_HINDI.Manava };
  if ([3, 11].includes(signIdx)) return { code: 'Jalachara', hindi: VASHYA_HINDI.Jalachara };
  if (signIdx === 4) return { code: 'Vanachara', hindi: VASHYA_HINDI.Vanachara };
  return { code: 'Keeta', hindi: VASHYA_HINDI.Keeta }; // Scorpio (7)
}

// ============================================================================
// 3. TARA KOOTA (तारा कूट — Max 3 Points)
// ============================================================================
export const TARA_NAMES_HINDI: Record<number, string> = {
  1: 'जन्म',
  2: 'सम्पत्',
  3: 'विपत्',
  4: 'क्षेम',
  5: 'प्रत्यरि',
  6: 'साधक',
  7: 'वध',
  8: 'मित्र',
  9: 'अतिमित्र'
};

// ============================================================================
// 4. YONI KOOTA (योनि कूट — Max 4 Points) — FULL 14×14 CLASSICAL MATRIX
// ============================================================================
export type YoniAnimal =
  | 'Horse'
  | 'Elephant'
  | 'Sheep'
  | 'Serpent'
  | 'Dog'
  | 'Cat'
  | 'Rat'
  | 'Cow'
  | 'Buffalo'
  | 'Tiger'
  | 'Deer'
  | 'Monkey'
  | 'Mongoose'
  | 'Lion';

export interface YoniDefinition {
  index: number;
  animal: YoniAnimal;
  hindi: string;
  swornEnemy: YoniAnimal;
}

export const YONI_LIST: readonly YoniDefinition[] = [
  { index: 0,  animal: 'Horse',    hindi: 'अश्व',    swornEnemy: 'Buffalo' },
  { index: 1,  animal: 'Elephant', hindi: 'गज',     swornEnemy: 'Lion' },
  { index: 2,  animal: 'Sheep',    hindi: 'मेष',    swornEnemy: 'Monkey' },
  { index: 3,  animal: 'Serpent',  hindi: 'सर्प',    swornEnemy: 'Mongoose' },
  { index: 4,  animal: 'Dog',      hindi: 'श्वान',   swornEnemy: 'Deer' },
  { index: 5,  animal: 'Cat',      hindi: 'मार्जार', swornEnemy: 'Rat' },
  { index: 6,  animal: 'Rat',      hindi: 'मूषक',   swornEnemy: 'Cat' },
  { index: 7,  animal: 'Cow',      hindi: 'गौ',     swornEnemy: 'Tiger' },
  { index: 8,  animal: 'Buffalo',  hindi: 'महिष',   swornEnemy: 'Horse' },
  { index: 9,  animal: 'Tiger',    hindi: 'व्याघ्र', swornEnemy: 'Cow' },
  { index: 10, animal: 'Deer',     hindi: 'मृग',    swornEnemy: 'Dog' },
  { index: 11, animal: 'Monkey',   hindi: 'वानर',   swornEnemy: 'Sheep' },
  { index: 12, animal: 'Mongoose', hindi: 'नकुल',   swornEnemy: 'Serpent' },
  { index: 13, animal: 'Lion',     hindi: 'सिंह',    swornEnemy: 'Elephant' }
] as const;

/**
 * Full 14×14 Classical Yoni Compatibility Matrix (0–4 Points)
 * Indices 0..13 correspond to YONI_LIST:
 * 0:Horse, 1:Elephant, 2:Sheep, 3:Serpent, 4:Dog, 5:Cat, 6:Rat,
 * 7:Cow, 8:Buffalo, 9:Tiger, 10:Deer, 11:Monkey, 12:Mongoose, 13:Lion
 *
 * Scores:
 * - 4: Same Yoni (स्वजाति)
 * - 3: Friendly Yoni (मित्र)
 * - 2: Neutral Yoni (सम / तटस्थ)
 * - 1: Unfriendly Yoni (अमित्र)
 * - 0: Sworn Enemy Yoni (महाशत्रु / स्वभाव वैरी)
 */
const LEGACY_YONI_COMPATIBILITY_MATRIX: readonly (readonly number[])[] = [
  // 0:Hor 1:Ele 2:She 3:Ser 4:Dog 5:Cat 6:Rat 7:Cow 8:Buf 9:Tig 10:Dee 11:Mon 12:Mng 13:Lio
  [    4,    2,    2,    3,    2,    2,    2,    1,    0,    1,     3,     3,     2,    1 ], // 0: Horse (अश्व)
  [    2,    4,    3,    3,    2,    2,    2,    2,    3,    1,     2,     3,     2,    0 ], // 1: Elephant (गज)
  [    2,    3,    4,    2,    1,    2,    2,    3,    3,    1,     2,     0,     3,    1 ], // 2: Sheep (मेष)
  [    3,    3,    2,    4,    2,    1,    1,    1,    2,    2,     2,     2,     0,    2 ], // 3: Serpent (सर्प)
  [    2,    2,    1,    2,    4,    2,    1,    2,    2,    1,     0,     2,     2,    1 ], // 4: Dog (श्वान)
  [    2,    2,    2,    1,    2,    4,    0,    2,    2,    1,     3,     3,     2,    1 ], // 5: Cat (मार्जार)
  [    2,    2,    2,    1,    1,    0,    4,    2,    2,    2,     2,     2,     2,    2 ], // 6: Rat (मूषक)
  [    1,    2,    3,    1,    2,    2,    2,    4,    3,    0,     3,     2,     2,    1 ], // 7: Cow (गौ)
  [    0,    3,    3,    2,    2,    2,    2,    3,    4,    1,     2,     2,     2,    1 ], // 8: Buffalo (महिष)
  [    1,    1,    1,    2,    1,    1,    2,    0,    1,    4,     1,     1,     2,    1 ], // 9: Tiger (व्याघ्र)
  [    3,    2,    2,    2,    0,    3,    2,    3,    2,    1,     4,     2,     2,    1 ], // 10: Deer (मृग)
  [    3,    3,    0,    2,    2,    3,    2,    2,    2,    1,     2,     4,     3,    2 ], // 11: Monkey (वानर)
  [    2,    2,    3,    0,    2,    2,    2,    2,    2,    2,     2,     3,     4,    2 ], // 12: Mongoose (नकुल)
  [    1,    0,    1,    2,    1,    1,    2,    1,    1,    1,     1,     2,     2,    4 ]  // 13: Lion (सिंह)
] as const;

/**
 * Active score table: use the 21 unambiguous, symmetric pairs from the
 * Panchang photo on p. 214 (42 reciprocal cells). For the 11 printed pairs
 * with unequal reverse scores, retain the previous symmetric convention.
 * No spouse-dependent directional assumption is introduced.
 */
export const YONI_COMPATIBILITY_MATRIX: readonly (readonly number[])[] =
  buildSymmetricPanchangYoniMatrix(LEGACY_YONI_COMPATIBILITY_MATRIX);


// 27 Nakshatras mapped to their canonical Yoni (0..13)
export const NAKSHATRA_YONI: readonly YoniDefinition[] = [
  YONI_LIST[0],  // 0  Ashwini -> Horse (अश्व)
  YONI_LIST[1],  // 1  Bharani -> Elephant (गज)
  YONI_LIST[2],  // 2  Krittika -> Sheep (मेष)
  YONI_LIST[3],  // 3  Rohini -> Serpent (सर्प)
  YONI_LIST[3],  // 4  Mrigashira -> Serpent (सर्प)
  YONI_LIST[4],  // 5  Ardra -> Dog (श्वान)
  YONI_LIST[5],  // 6  Punarvasu -> Cat (मार्जार)
  YONI_LIST[2],  // 7  Pushya -> Sheep (मेष)
  YONI_LIST[5],  // 8  Ashlesha -> Cat (मार्जार)
  YONI_LIST[6],  // 9  Magha -> Rat (मूषक)
  YONI_LIST[6],  // 10 Purva Phalguni -> Rat (मूषक)
  YONI_LIST[7],  // 11 Uttara Phalguni -> Cow (गौ)
  YONI_LIST[8],  // 12 Hasta -> Buffalo (महिष)
  YONI_LIST[9],  // 13 Chitra -> Tiger (व्याघ्र)
  YONI_LIST[8],  // 14 Swati -> Buffalo (महिष)
  YONI_LIST[9],  // 15 Vishakha -> Tiger (व्याघ्र)
  YONI_LIST[10], // 16 Anuradha -> Deer (मृग)
  YONI_LIST[10], // 17 Jyeshtha -> Deer (मृग)
  YONI_LIST[4],  // 18 Mula -> Dog (श्वान)
  YONI_LIST[11], // 19 Purva Ashadha -> Monkey (वानर)
  YONI_LIST[12], // 20 Uttara Ashadha -> Mongoose (नकुल)
  YONI_LIST[11], // 21 Shravana -> Monkey (वानर)
  YONI_LIST[13], // 22 Dhanishta -> Lion (सिंह)
  YONI_LIST[0],  // 23 Shatabhisha -> Horse (अश्व)
  YONI_LIST[13], // 24 Purva Bhadrapada -> Lion (सिंह)
  YONI_LIST[7],  // 25 Uttara Bhadrapada -> Cow (गौ)
  YONI_LIST[1]   // 26 Revati -> Elephant (गज)
] as const;

export function getYoniScore(groomYoniIndex: number, brideYoniIndex: number): number {
  const row = YONI_COMPATIBILITY_MATRIX[groomYoniIndex];
  if (!Number.isInteger(groomYoniIndex) || !Number.isInteger(brideYoniIndex) ||
    !row || brideYoniIndex < 0 || brideYoniIndex >= row.length) {
    throw new RangeError('योनि कूट: अमान्य पशु-सूचक; इसे शून्य अंक या दोष न मानें।');
  }
  return row[brideYoniIndex];
}

// ============================================================================
// 5. GRAHA MAITRI KOOTA (ग्रहमैत्री कूट — Max 5 Points)
// ============================================================================
export const PLANET_MAITRI: Record<string, Record<string, 'Friend' | 'Neutral' | 'Enemy'>> = {
  Sun:     { Sun: 'Friend',  Moon: 'Friend',  Mars: 'Friend',  Jupiter: 'Friend',  Mercury: 'Neutral', Venus: 'Enemy',   Saturn: 'Enemy' },
  Moon:    { Sun: 'Friend',  Moon: 'Friend',  Mercury: 'Friend', Mars: 'Neutral', Jupiter: 'Neutral', Venus: 'Neutral', Saturn: 'Neutral' },
  Mars:    { Sun: 'Friend',  Moon: 'Friend',  Jupiter: 'Friend', Mars: 'Friend',   Venus: 'Neutral',  Saturn: 'Neutral', Mercury: 'Enemy' },
  Mercury: { Sun: 'Friend',  Venus: 'Friend', Mercury: 'Friend', Mars: 'Neutral', Jupiter: 'Neutral', Saturn: 'Neutral', Moon: 'Enemy' },
  Jupiter: { Sun: 'Friend',  Moon: 'Friend',  Mars: 'Friend',  Jupiter: 'Friend',  Saturn: 'Neutral', Mercury: 'Enemy', Venus: 'Enemy' },
  Venus:   { Mercury: 'Friend', Saturn: 'Friend', Venus: 'Friend', Mars: 'Neutral', Jupiter: 'Neutral', Sun: 'Enemy',   Moon: 'Enemy' },
  Saturn:  { Mercury: 'Friend', Venus: 'Friend', Saturn: 'Friend', Jupiter: 'Neutral', Sun: 'Enemy',  Moon: 'Enemy',    Mars: 'Enemy' }
};

/** One-sided Friend/Neutral is not automatically mutual natural friendship. */
export function areMutualNaturalFriends(a: string, b: string): boolean {
  return PLANET_MAITRI[a]?.[b] === 'Friend' && PLANET_MAITRI[b]?.[a] === 'Friend';
}

/** Moon's Navamsha sign for a sidereal longitude. */
export function moonNavamshaSignIndex(moonLongitude: number): number {
  if (!Number.isFinite(moonLongitude)) throw new RangeError('नवांश: चन्द्र देशांतर अमान्य है।');
  return getExactLongitudeSector(moonLongitude, 108) % 12;
}

// ============================================================================
// 6. GANA KOOTA (गण कूट — Max 6 Points)
// ============================================================================
export type GanaType = 'Deva' | 'Manushya' | 'Rakshasa';

export const NAKSHATRA_GANA: readonly GanaType[] = [
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya',
  'Deva', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya',
  'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa',
  'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Rakshasa',
  'Manushya', 'Manushya', 'Deva'
] as const;

export const GANA_HINDI: Record<GanaType, string> = {
  Deva: 'देव',
  Manushya: 'मनुष्य',
  Rakshasa: 'राक्षस'
};

/**
 * Classical 3×3 Gana Koota Matrix (Brihat Avakahada Chakra / Muhurta Chintamani):
 * - Same Gana (Deva-Deva, Manushya-Manushya, Rakshasa-Rakshasa): 6 pts
 * - Groom Deva + Bride Manushya: 6 pts
 * - Groom Manushya + Bride Deva: 5 pts
 * - Groom Rakshasa + Bride Deva: 1 pt; Groom Deva + Bride Rakshasa: 0 pt.
 *   Direction independently supported by Nemichandra Shastri's printed
 *   Krittika-bride / Revati-groom worked example (Bharatiya Jyotish, p. 464).
 * - Manushya + Rakshasa (either order): 0 pts (Gana Dosha)
 */
export const GANA_MATRIX: Record<GanaType, Record<GanaType, number>> = {
  Deva:     { Deva: 6, Manushya: 6, Rakshasa: 0 },
  Manushya: { Deva: 5, Manushya: 6, Rakshasa: 0 },
  Rakshasa: { Deva: 1, Manushya: 0, Rakshasa: 6 }
};

// ============================================================================
// 8. NADI KOOTA (नाड़ी कूट — Max 8 Points)
// ============================================================================
export type NadiType = 'Adi' | 'Madhya' | 'Antya';

export const NAKSHATRA_NADI: readonly NadiType[] = [
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
  'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya'
] as const;

export const NADI_HINDI: Record<NadiType, string> = {
  Adi: 'आदि (वात)',
  Madhya: 'मध्य (पित्त)',
  Antya: 'अन्त्य (कफ)'
};

/**
 * Returns the exact midpoint sidereal Moon longitude (0°..360°) for a given
 * Nakshatra index (0..26) and Pada (1..4). Since each Pada of 3°20' (200')
 * corresponds to exactly 1 Navamsha and lies completely inside a single Rashi
 * (even for 2-pada/2-pada split Nakshatras like Mrigashira, Chitra, Dhanishta,
 * and 1-pada/3-pada split Nakshatras like Krittika, Punarvasu, Uttara Phalguni,
 * Vishakha, Uttara Ashadha, Purva Bhadrapada), Nakshatra + Pada uniquely
 * determines both the Rashi (signIndex) and Vashya degree half (0–15° vs 15–30°)!
 */
export function getRepresentativeMoonLongitudeForNakshatraPada(
  nakshatraIndex: number,
  pada: number
): number {
  if (!Number.isInteger(nakshatraIndex) || nakshatraIndex < 0 || nakshatraIndex > 26 ||
      !Number.isInteger(pada) || pada < 1 || pada > 4) {
    throw new RangeError('जन्म नक्षत्र 0–26 और चरण 1–4 होना आवश्यक है।');
  }
  const nakSpan = 360 / 27; // 13.333333333333334°
  const padaSpan = 360 / 108; // 3.3333333333333335°
  return normalizeDeg(nakshatraIndex * nakSpan + (pada - 0.5) * padaSpan);
}

// ============================================================================
// MANGLIK / KUJA DOSHA AUDIT ENGINE
// ============================================================================
/**
 * Evaluates Manglik / Kuja Dosha for an individual chart using the application's
 * documented convention:
 * - Primary check: Mars in houses 1, 4, 7, 8, or 12 from Lagna (Ascendant).
 * - Secondary check: Mars in houses 1, 4, 7, 8, or 12 from Chandra Lagna (Moon Sign).
 * - Evaluates classical astrological sign/house Pariharas separately from ritual remedies
 *   so ritual remedies never mask active Manglik Dosha.
 */
export function evaluateManglikDosha(
  lagnaIdx: number,
  marsLong: number,
  moonLong?: number
): ManglikAnalysis {
  const normLagna = ((Math.floor(lagnaIdx) % 12) + 12) % 12;
  const normMars = normalizeDeg(marsLong);
  const marsSignIdx = Math.floor(normMars / 30);
  const marsSignHindi = ZODIAC_SIGNS[marsSignIdx]?.hindiName || '';

  const houseFromLagna = ((marsSignIdx - normLagna + 12) % 12) + 1;
  const isMarsInManglikHouse = [1, 4, 7, 8, 12].includes(houseFromLagna);

  const moonSignIdx = moonLong !== undefined ? Math.floor(normalizeDeg(moonLong) / 30) : normLagna;
  const houseFromMoon = ((marsSignIdx - moonSignIdx + 12) % 12) + 1;
  const isMarsInManglikFromMoon = moonLong !== undefined && [1, 4, 7, 8, 12].includes(houseFromMoon);

  const factors: string[] = [];
  const cancellations: string[] = [];

  if (isMarsInManglikHouse) {
    factors.push(
      `लग्न कुण्डली में मंगल ${marsSignHindi} राशि में लग्न से ${houseFromLagna}वें भाव में स्थित है (मांगलिक भाव: 1, 4, 7, 8, 12)।`
    );
    if (isMarsInManglikFromMoon) {
      factors.push(`चन्द्र लग्न से भी मंगल ${houseFromMoon}वें भाव में स्थित है (द्विगुणित/पुष्ट कुज स्थिति)।`);
    }

    // Classical Individual Sign/House Pariharas (Muhurta Chintamani / BPHS)
    if (marsSignIdx === 0 && houseFromLagna === 1) {
      cancellations.push('स्वराशि मेष में लग्नस्थ (प्रथम भाव) मंगल होने से मांगलिक दोष का शास्त्रीय परिहार होता है।');
    }
    if (marsSignIdx === 7 && houseFromLagna === 4) {
      cancellations.push('स्वराशि वृश्चिक में चतुर्थ भावस्थ मंगल होने से मांगलिक दोष का शास्त्रीय परिहार होता है।');
    }
    if ((marsSignIdx === 0 || marsSignIdx === 7) && ![1, 4].includes(houseFromLagna)) {
      cancellations.push(`स्वराशि (${marsSignHindi}) में स्थित मंगल होने से कुज दोष की तीव्रता का शमन होता है।`);
    }
    if (marsSignIdx === 9) {
      cancellations.push('उच्च राशि मकर में स्थित मंगल होने से मांगलिक दोष का शास्त्रीय परिहार होता है।');
    }
    if ((marsSignIdx === 8 || marsSignIdx === 11) && houseFromLagna === 8) {
      cancellations.push(`गुरु की राशि (${marsSignHindi}) में अष्टम भावस्थ मंगल होने से दोष परिहार होता है।`);
    }
    if ((marsSignIdx === 1 || marsSignIdx === 6) && houseFromLagna === 12) {
      cancellations.push(`शुक्र की राशि (${marsSignHindi}) में द्वादश भावस्थ मंगल होने से दोष परिहार होता है।`);
    }
  } else {
    factors.push(`लग्न से मंगल ${houseFromLagna}वें भाव (${marsSignHindi} राशि) में है — लग्न कुण्डली मांगलिक दोष से मुक्त है।`);
    if (isMarsInManglikFromMoon) {
      factors.push(`लग्न से दोष मुक्त होने पर भी चन्द्र कुण्डली से मंगल ${houseFromMoon}वें भाव में है (आंशिक चन्द्र-मंगल विचार)।`);
    }
  }

  const hasCancellation = isMarsInManglikHouse && cancellations.length > 0;
  const isManglik = isMarsInManglikHouse && !hasCancellation;

  let intensity: ManglikAnalysis['intensity'] = 'None';
  if (isMarsInManglikHouse) {
    if (hasCancellation) {
      intensity = 'Mild';
    } else if (houseFromLagna === 7 || houseFromLagna === 8) {
      intensity = 'Severe';
    } else {
      intensity = 'Moderate';
    }
  } else if (isMarsInManglikFromMoon) {
    intensity = 'Mild';
  }

  return {
    isEvaluated: true,
    isManglik,
    isRawManglik: isMarsInManglikHouse,
    isMoonManglik: isMarsInManglikFromMoon,
    hasCancellation,
    intensity,
    marsHouse: houseFromLagna,
    marsHouseFromMoon: houseFromMoon,
    marsSignIndex: marsSignIdx,
    marsSignHindi,
    factorsHindi: factors,
    cancellationsHindi: cancellations
  };
}

/** An 8-koota-only comparison cannot claim a Mars/Lagna diagnosis. */
function unevaluatedManglik(): ManglikAnalysis {
  return {
    isEvaluated: false, isManglik: false, isRawManglik: false, isMoonManglik: false,
    hasCancellation: false, intensity: 'Unknown', marsHouse: null,
    marsHouseFromMoon: null, marsSignIndex: -1, marsSignHindi: '',
    factorsHindi: ['लग्न और मंगल के सत्यापित जन्म-डेटा के बिना मांगलिक स्थिति की गणना नहीं की गई।'],
    cancellationsHindi: []
  };
}

// ============================================================================
// MAIN ASHTAKOOTA 36-GUNA & MANGLIK MATCHING ENGINE
// ============================================================================
export function calculateKundliMatching(
  groomMoonLong: number,
  brideMoonLong: number,
  groomLagnaIdx?: number,
  groomMarsLong?: number,
  brideLagnaIdx?: number,
  brideMarsLong?: number
): MatchingResult {
  if (![groomMoonLong, brideMoonLong].every(Number.isFinite) ||
      [groomLagnaIdx, groomMarsLong, brideLagnaIdx, brideMarsLong]
        .some(value => value !== undefined && !Number.isFinite(value))) {
    throw new RangeError('कुंडली मिलान: ग्रह या लग्न का कोणीय मान अमान्य है।');
  }
  const chartInputs = [groomLagnaIdx, groomMarsLong, brideLagnaIdx, brideMarsLong];
  const manglikEvaluated = chartInputs.every(value => value !== undefined);
  if (!manglikEvaluated && chartInputs.some(value => value !== undefined)) {
    throw new RangeError('मांगलिक गणना: दोनों व्यक्तियों के लग्न और मंगल के पूरे मान आवश्यक हैं।');
  }
  if (manglikEvaluated && (![groomLagnaIdx!, brideLagnaIdx!].every(
    value => Number.isInteger(value) && value >= 0 && value <= 11))) {
    throw new RangeError('मांगलिक गणना: लग्न राशि सूचक 0–11 होना चाहिए।');
  }
  const normGroomMoon = normalizeDeg(groomMoonLong);
  const normBrideMoon = normalizeDeg(brideMoonLong);

  const groomPadaSector = getExactLongitudeSector(normGroomMoon, 108);
  const bridePadaSector = getExactLongitudeSector(normBrideMoon, 108);
  const gNakIdx = Math.floor(groomPadaSector / 4);
  const bNakIdx = Math.floor(bridePadaSector / 4);
  const gPada = groomPadaSector % 4 + 1;
  const bPada = bridePadaSector % 4 + 1;

  const gSignIdx = Math.min(11, Math.floor(normGroomMoon / 30));
  const bSignIdx = Math.min(11, Math.floor(normBrideMoon / 30));

  const gLord = ZODIAC_SIGNS[gSignIdx].lord;
  const bLord = ZODIAC_SIGNS[bSignIdx].lord;

  const gunas: GunaScore[] = [];

  // --------------------------------------------------------------------------
  // 1. Varna Koota (1 Point)
  // --------------------------------------------------------------------------
  const gVarna = SIGN_VARNA[gSignIdx] || 1;
  const bVarna = SIGN_VARNA[bSignIdx] || 1;
  const varnaPoints = gVarna >= bVarna ? 1 : 0;
  gunas.push({
    name: 'Varna',
    hindiName: 'वर्ण कूट',
    obtainedPoints: varnaPoints,
    effectivePoints: varnaPoints,
    maxPoints: 1,
    groomValue: VARNA_NAMES[gVarna],
    brideValue: VARNA_NAMES[bVarna],
    descriptionHindi:
      varnaPoints === 1
        ? 'परंपरागत वर्ण-कूट वर्गीकरण में वर का वर्ग कन्या के समकक्ष अथवा उच्च है (1/1)। यह सामाजिक मूल्यांकन या व्यक्ति के वास्तविक गुण का माप नहीं है।'
        : 'कन्या का वर्ण वर के वर्ण से उच्च होने के कारण वर्ण कूट में 0 अंक प्राप्त हुआ है।',
    isDosha: varnaPoints === 0
  });

  // --------------------------------------------------------------------------
  // 2. Vashya Koota (2 Points) — Classical 5×5 Matrix + Degree Split
  // --------------------------------------------------------------------------
  const gVashya = getVashyaCategoryFromLongitude(normGroomMoon);
  const bVashya = getVashyaCategoryFromLongitude(normBrideMoon);
  const vashyaPoints = VASHYA_MATRIX[gVashya.code][bVashya.code];

  gunas.push({
    name: 'Vashya',
    hindiName: 'वश्य कूट',
    obtainedPoints: vashyaPoints,
    effectivePoints: vashyaPoints,
    maxPoints: 2,
    groomValue: gVashya.hindi,
    brideValue: bVashya.hindi,
    descriptionHindi:
      vashyaPoints === 2
        ? 'समान वश्य वर्ग के कारण पारंपरिक वश्य-कूट में अधिकतम 2/2 अंक हैं।'
        : vashyaPoints === 1
        ? 'मध्यम वश्य अनुकूलता है; परस्पर सहयोग एवं सामंजस्य बना रहेगा।'
        : vashyaPoints === 0.5
        ? 'भक्ष्य-भक्षक संबंध के कारण आंशिक (0.5) वश्य अनुकूलता है।'
        : 'वश्य वर्गों में वैर/असंगति होने से वश्य सामंजस्य शून्य है।',
    isDosha: vashyaPoints === 0
  });

  // --------------------------------------------------------------------------
  // 3. Tara Koota (3 Points) — Mutual 9-fold Nakshatra Count
  // --------------------------------------------------------------------------
  const countGB = ((bNakIdx - gNakIdx + 27) % 27) + 1;
  const countBG = ((gNakIdx - bNakIdx + 27) % 27) + 1;
  const diffGB = ((countGB - 1) % 9) + 1; // 1..9 (Groom Nakshatra -> Bride Nakshatra)
  const diffBG = ((countBG - 1) % 9) + 1; // 1..9 (Bride Nakshatra -> Groom Nakshatra)

  // Auspicious Taras: 1 (Janma), 2 (Sampat), 4 (Kshema), 6 (Sadhaka), 8 (Mitra), 9 (Ati-Mitra)
  // Inauspicious Taras: 3 (Vipat), 5 (Pratyari), 7 (Vadha)
  const isAuspiciousTara = (t: number) => [1, 2, 4, 6, 8, 9].includes(t);
  const gTaraPts = isAuspiciousTara(diffGB) ? 1.5 : 0;
  const bTaraPts = isAuspiciousTara(diffBG) ? 1.5 : 0;
  const taraPoints = gTaraPts + bTaraPts;

  gunas.push({
    name: 'Tara',
    hindiName: 'तारा कूट',
    obtainedPoints: taraPoints,
    effectivePoints: taraPoints,
    maxPoints: 3,
    groomValue: `तारा ${diffGB} (${TARA_NAMES_HINDI[diffGB]}: ${gTaraPts}/1.5)`,
    brideValue: `तारा ${diffBG} (${TARA_NAMES_HINDI[diffBG]}: ${bTaraPts}/1.5)`,
    descriptionHindi:
      taraPoints === 3
        ? 'उभयपक्षीय तारा गणना अनुकूल है (3/3); इससे वास्तविक स्वास्थ्य या आयु का निष्कर्ष नहीं निकलता।'
        : taraPoints === 1.5
        ? 'एकपक्षीय तारा शुभ तथा एकपक्षीय तारा अशुभ (3/5/7) होने से मध्यम (1.5) अनुकूलता है।'
        : 'उभयपक्षीय तारा अशुभ (विपत्/प्रत्यरि/वध) होने से तारा दोष बनता है।',
    isDosha: taraPoints === 0
  });

  // --------------------------------------------------------------------------
  // 4. Yoni Koota (4 Points) — Full 14×14 Classical Matrix (0–4 Scores)
  // --------------------------------------------------------------------------
  const gYoni = NAKSHATRA_YONI[gNakIdx];
  const bYoni = NAKSHATRA_YONI[bNakIdx];
  const yoniPoints = getYoniScore(gYoni.index, bYoni.index);

  let yoniDescHindi = '';
  if (yoniPoints === 4) {
    yoniDescHindi = 'समान योनि वर्ग के कारण पारंपरिक योनि-कूट में 4/4 अंक हैं; यह जैविक या दाम्पत्य व्यवहार का वैज्ञानिक माप नहीं है।';
  } else if (yoniPoints === 3) {
    yoniDescHindi = 'मित्र योनि होने से परस्पर सहजता, स्नेह एवं अनुकूलता उत्तम (3/4) है।';
  } else if (yoniPoints === 2) {
    yoniDescHindi = 'सम/तटस्थ योनि होने से परस्पर सामान्य एवं संतोषजनक अनुकूलता (2/4) है।';
  } else if (yoniPoints === 1) {
    yoniDescHindi = 'अमित्र योनि होने से स्वभावगत सामंजस्य न्यून (1/4) है; धैर्य एवं समझ आवश्यक है।';
  } else {
    yoniDescHindi = `परस्पर स्वभाव-वैरी (महाशत्रु: ${gYoni.hindi} एवं ${bYoni.hindi}) योनि होने से योनि दोष (0/4) बनता है।`;
  }

  gunas.push({
    name: 'Yoni',
    hindiName: 'योनि कूट',
    obtainedPoints: yoniPoints,
    effectivePoints: yoniPoints,
    maxPoints: 4,
    groomValue: `${gYoni.hindi} योनि`,
    brideValue: `${bYoni.hindi} योनि`,
    descriptionHindi: yoniDescHindi,
    isDosha: yoniPoints === 0
  });

  // The user's printed Panchang has 11 non-reciprocal Yoni readings.
  // Expose this limitation for those pairs; never fabricate a bride/groom direction.
  if (isPanchangYoniPrintedPairDisputed(gYoni.index, bYoni.index)) {
    yoniDescHindi += ' पंचांग में इस युग्म के उलटे क्रम के अंक भिन्न हैं; पुराना सममित अंक सुरक्षित है।';
  }

  // --------------------------------------------------------------------------
  // 5. Graha Maitri Koota (5 Points) — Parashari Naisargika Maitri
  // --------------------------------------------------------------------------
  let maitriPoints = 0;
  const gToB = PLANET_MAITRI[gLord]?.[bLord] || 'Neutral';
  const bToG = PLANET_MAITRI[bLord]?.[gLord] || 'Neutral';

  if (gLord === bLord) {
    maitriPoints = 5;
  } else if (gToB === 'Friend' && bToG === 'Friend') {
    maitriPoints = 5;
  } else if ((gToB === 'Friend' && bToG === 'Neutral') || (gToB === 'Neutral' && bToG === 'Friend')) {
    maitriPoints = 4;
  } else if (gToB === 'Neutral' && bToG === 'Neutral') {
    maitriPoints = 3;
  } else if ((gToB === 'Friend' && bToG === 'Enemy') || (gToB === 'Enemy' && bToG === 'Friend')) {
    maitriPoints = 1;
  } else if ((gToB === 'Neutral' && bToG === 'Enemy') || (gToB === 'Enemy' && bToG === 'Neutral')) {
    maitriPoints = 0.5;
  } else {
    maitriPoints = 0;
  }

  gunas.push({
    name: 'Graha Maitri',
    hindiName: 'ग्रहमैत्री कूट',
    obtainedPoints: maitriPoints,
    effectivePoints: maitriPoints,
    maxPoints: 5,
    groomValue: `${gLord} (${ZODIAC_SIGNS[gSignIdx].hindiName})`,
    brideValue: `${bLord} (${ZODIAC_SIGNS[bSignIdx].hindiName})`,
    descriptionHindi:
      maitriPoints === 5
        ? 'चन्द्र राशि स्वामियों में परम मित्रता/एकल स्वामित्व है; मानसिक एवं वैचारिक सामंजस्य श्रेष्ठ रहेगा।'
        : maitriPoints === 4
        ? 'राशि स्वामियों में मित्र-सम संबंध होने से उत्तम मानसिक अनुकूलता (4/5) है।'
        : maitriPoints === 3
        ? 'राशि स्वामियों में सम भाव होने से मध्यम वैचारिक अनुकूलता (3/5) है।'
        : maitriPoints >= 0.5
        ? 'राशि स्वामियों में एकपक्षीय शत्रुता होने से वैचारिक सामंजस्य हेतु विशेष समझ आवश्यक है।'
        : 'राशि स्वामियों में परस्पर शत्रुता होने से ग्रहमैत्री दोष (0/5) बनता है।',
    isDosha: maitriPoints === 0
  });

  // --------------------------------------------------------------------------
  // 6. Gana Koota (6 Points) — Classical 3×3 Matrix
  // --------------------------------------------------------------------------
  const gGana = NAKSHATRA_GANA[gNakIdx];
  const bGana = NAKSHATRA_GANA[bNakIdx];
  const ganaPoints = GANA_MATRIX[gGana][bGana];
  // Muhurta Chintamani, Vivaha 6.33: mutual friendship of Rashi lords OR
  // Navamsha lords qualifies as a Gana exception. Verse 6.36 also considers
  // same-sign/different-star and same-star/different-sign pairings auspicious.
  const gNavLord = ZODIAC_SIGNS[moonNavamshaSignIndex(normGroomMoon)].lord;
  const bNavLord = ZODIAC_SIGNS[moonNavamshaSignIndex(normBrideMoon)].lord;
  const ganaMoonFriendship = gLord === bLord || areMutualNaturalFriends(gLord, bLord);
  const ganaNavamshaFriendship = gNavLord === bNavLord || areMutualNaturalFriends(gNavLord, bNavLord);
  const ganaRashiNakshatraPurity =
    (gSignIdx === bSignIdx && gNakIdx !== bNakIdx) ||
    (gNakIdx === bNakIdx && gSignIdx !== bSignIdx);
  const ganaParihara = ganaPoints === 0 &&
    (ganaMoonFriendship || ganaNavamshaFriendship || ganaRashiNakshatraPurity);
  const ganaPariharaReason = ganaMoonFriendship
    ? 'चन्द्रराशि स्वामियों की एकता/पारस्परिक मित्रता (मुहूर्तचिन्तामणि 6.33)'
    : ganaNavamshaFriendship
      ? 'चन्द्र-नवांश स्वामियों की एकता/पारस्परिक मित्रता (मुहूर्तचिन्तामणि 6.33)'
      : 'राशि-नक्षत्र भेद (मुहूर्तचिन्तामणि 6.36)';

  gunas.push({
    name: 'Gana',
    hindiName: 'गण कूट',
    obtainedPoints: ganaPoints,
    effectivePoints: ganaPoints,
    maxPoints: 6,
    groomValue: `${GANA_HINDI[gGana]} गण`,
    brideValue: `${GANA_HINDI[bGana]} गण`,
    descriptionHindi:
      ganaPoints === 6
        ? 'समान अथवा उत्तम (वर देव, कन्या मनुष्य) गण होने से स्वभाव एवं आचरण की संगति श्रेष्ठ (6/6) है।'
        : ganaPoints === 5
        ? 'वर मनुष्य गण एवं कन्या देव गण होने से उत्तम स्वभावगत सामंजस्य (5/6) है।'
        : ganaPoints === 1
        ? `देव एवं राक्षस गण (${GANA_HINDI[gGana]}-${GANA_HINDI[bGana]}) होने से अल्प (1/6) गण सामंजस्य है।`
        : ganaParihara
        ? `गण की मूल सारणी में 0 अंक हैं, किन्तु ${ganaPariharaReason} के कारण गण-दोष का सशर्त परिहार है।`
        : `गण दोष उत्पन्न होता है (${GANA_HINDI[gGana]} एवं ${GANA_HINDI[bGana]} गण का मेल)।`,
    isDosha: ganaPoints === 0,
    hasDoshaParihara: ganaParihara,
    doshaExceptionHindi: ganaParihara
      ? `${ganaPariharaReason}; गण के मूल 0/6 अंक अपरिवर्तित हैं।`
      : undefined
  });

  // --------------------------------------------------------------------------
  // 7. Bhakoot Koota (7 Points) — 12×12 Rashi Distance + Classical Parihara
  // --------------------------------------------------------------------------
  const signDistance = ((bSignIdx - gSignIdx + 12) % 12) + 1;
  let bhakootPoints = 7;
  let bhakootDosha = false;
  let bhakootHasParihara = false;
  let bhakootException = '';

  if ([2, 12].includes(signDistance)) {
    bhakootPoints = 0;
    bhakootDosha = true;
    bhakootException = 'द्विर्द्वादश (2/12) भकूट दोष — आर्थिक व्यय एवं संसाधन प्रबंधन में सावधानी आवश्यक।';
  } else if ([6, 8].includes(signDistance)) {
    bhakootPoints = 0;
    bhakootDosha = true;
    bhakootException = 'षडाष्टक (6/8) भकूट दोष — परस्पर मतभेद एवं स्वास्थ्य के प्रति सजगता आवश्यक।';
  } else if ([5, 9].includes(signDistance)) {
    bhakootPoints = 0;
    bhakootDosha = true;
    bhakootException = 'नवपंचम (5/9) भकूट दोष — संतान एवं परंपरागत समन्वय हेतु विचारणीय।';
  }

  // Muhurta Chintamani, Vivaha 6.31–32: distinguish ekadhipatya from
  // the *conditional* mutual-friendship exception. The friendship path
  // explicitly also calls for Nadi / Nakshatra shuddhi; otherwise a
  // couple with simultaneous Nadi dosha could be incorrectly marked clear.
  // Parihara is an interpretation of the original score, not permission
  // to add seven points to the canonical 36-guna total.
  const bhakootFriendshipPurity =
    areMutualNaturalFriends(gLord, bLord) &&
    NAKSHATRA_NADI[gNakIdx] !== NAKSHATRA_NADI[bNakIdx] &&
    gNakIdx !== bNakIdx;
  if (bhakootDosha && (gLord === bLord || bhakootFriendshipPurity)) {
    bhakootHasParihara = true;
    const reason =
      gLord === bLord
        ? `दोनों राशियों के स्वामी एक ही ग्रह (${gLord}) होने`
        : `दोनों राशि स्वामियों (${gLord} एवं ${bLord}) में मित्रता और नाड़ी-नक्षत्र शुद्धि होने`;
    bhakootException = `${bhakootException} (परिहार: ${reason} के कारण भकूट दोष का शास्त्रीय परिहार उपलब्ध है।)`;
  }

  const bhakootEffectivePoints = bhakootPoints;

  gunas.push({
    name: 'Bhakoot',
    hindiName: 'भकूट कूट',
    obtainedPoints: bhakootPoints,
    effectivePoints: bhakootEffectivePoints,
    maxPoints: 7,
    groomValue: ZODIAC_SIGNS[gSignIdx].hindiName,
    brideValue: ZODIAC_SIGNS[bSignIdx].hindiName,
    descriptionHindi:
      bhakootPoints === 7
        ? 'भकूट योग शुभ (समसप्तक/तृतीय-एकादश/चतुर्थ-दशम) है। पारिवारिक सुख एवं समृद्धि हेतु अनुकूल।'
        : bhakootException,
    isDosha: bhakootDosha && !bhakootHasParihara,
    hasDoshaParihara: bhakootHasParihara,
    doshaExceptionHindi: bhakootException || undefined
  });

  // --------------------------------------------------------------------------
  // 8. Nadi Koota (8 Points) — Adi, Madhya, Antya + Classical Parihara
  // --------------------------------------------------------------------------
  const gNadi = NAKSHATRA_NADI[gNakIdx];
  const bNadi = NAKSHATRA_NADI[bNakIdx];
  let nadiPoints = 8;
  let nadiDosha = false;
  let nadiHasParihara = false;
  let nadiException = '';

  if (gNadi === bNadi) {
    nadiPoints = 0;
    nadiDosha = true;
    nadiException = `समान ${NADI_HINDI[gNadi]} नाड़ी होने से नाड़ी दोष (0/8) उत्पन्न होता है।`;

    // Classical Nadi Dosha Pariharas (Muhurta Chintamani 6.36 / Peeyushadhara):
    // 1. Same Rashi, different Nakshatra (एक राशि भिन्न नक्षत्र)
    // 2. Same Nakshatra, different Rashi (एक नक्षत्र भिन्न राशि)
    // 3. Same Nakshatra, different Pada/Charana (एक नक्षत्र भिन्न चरण)
    if (gSignIdx === bSignIdx && gNakIdx !== bNakIdx) {
      nadiHasParihara = true;
      nadiException = `${nadiException} (परिहार: एक ही चन्द्र राशि '${ZODIAC_SIGNS[gSignIdx].hindiName}' किन्तु भिन्न नक्षत्र होने से नाड़ी दोष का शास्त्रीय परिहार उपलब्ध है।)`;
    } else if (gNakIdx === bNakIdx && gSignIdx !== bSignIdx) {
      nadiHasParihara = true;
      nadiException = `${nadiException} (परिहार: एक ही नक्षत्र '${NAKSHATRAS[gNakIdx].hindiName}' किन्तु भिन्न चन्द्र राशि होने से नाड़ी दोष का शास्त्रीय परिहार उपलब्ध है।)`;
    } else if (gNakIdx === bNakIdx && gPada !== bPada) {
      nadiHasParihara = true;
      nadiException = `${nadiException} (परिहार: एक ही नक्षत्र '${NAKSHATRAS[gNakIdx].hindiName}' में भिन्न चरण — वर चरण ${gPada}, कन्या चरण ${bPada} — होने से नाड़ी दोष का आंशिक परिहार उपलब्ध है।)`;
    } else if (gNakIdx === bNakIdx && gPada === bPada) {
      nadiException = `${nadiException} दोनों का जन्म नक्षत्र (${NAKSHATRAS[gNakIdx].hindiName}) एवं चरण (${gPada}) समान होने से यह गम्भीर अपरिहार्य नाड़ी दोष है।`;
    }
  }

  const nadiEffectivePoints = nadiPoints;

  gunas.push({
    name: 'Nadi',
    hindiName: 'नाड़ी कूट',
    obtainedPoints: nadiPoints,
    effectivePoints: nadiEffectivePoints,
    maxPoints: 8,
    groomValue: `${NADI_HINDI[gNadi]} (चरण ${gPada})`,
    brideValue: `${NADI_HINDI[bNadi]} (चरण ${bPada})`,
    descriptionHindi:
      nadiPoints === 8
        ? 'भिन्न नाड़ी होने से पारंपरिक नाड़ी-कूट में 8/8 अंक हैं। इसे स्वास्थ्य या संतान का चिकित्सकीय पूर्वानुमान न समझें।'
        : nadiException,
    isDosha: nadiDosha && !nadiHasParihara,
    hasDoshaParihara: nadiHasParihara,
    doshaExceptionHindi: nadiException || undefined
  });

  // --------------------------------------------------------------------------
  // Total 36-Guna Score & Parihara-Adjusted Effective Score
  // --------------------------------------------------------------------------
  const totalPointsObtained = Number(
    gunas.reduce((acc, g) => acc + g.obtainedPoints, 0).toFixed(2)
  );
  const effectivePointsWithParihara = Number(
    gunas.reduce((acc, g) => acc + (g.effectivePoints ?? g.obtainedPoints), 0).toFixed(2)
  );
  const pariharaPointsAdded = Number(
    (effectivePointsWithParihara - totalPointsObtained).toFixed(2)
  );
  const hasClassicalException = ganaParihara || bhakootHasParihara || nadiHasParihara;
  const percentageScore = Math.round((totalPointsObtained / 36) * 100);

  // --------------------------------------------------------------------------
  // Manglik / Kuja Dosha Separate Audit
  // --------------------------------------------------------------------------
  const groomManglik = manglikEvaluated
    ? evaluateManglikDosha(groomLagnaIdx!, groomMarsLong!, normGroomMoon) : unevaluatedManglik();
  const brideManglik = manglikEvaluated
    ? evaluateManglikDosha(brideLagnaIdx!, brideMarsLong!, normBrideMoon) : unevaluatedManglik();

  let manglikMatchStatus: MatchingResult['manglikMatchStatus'] = 'Not Evaluated';
  let manglikMatchHindi = 'केवल चन्द्र-आधारित 36 गुण गणना हुई है; दोनों के लग्न और मंगल बिना मांगलिक निष्कर्ष उपलब्ध नहीं।';

  if (!manglikEvaluated) {
    // Do not create a fake Mars placement when callers request only Ashtakoota.
  } else if (!groomManglik.isManglik && !brideManglik.isManglik) {
    if (groomManglik.hasCancellation || brideManglik.hasCancellation) {
      manglikMatchStatus = 'Compatible';
      manglikMatchHindi = 'शास्त्रीय राशि/भाव परिहार के कारण मांगलिक स्थिति अनुकूल है।';
    } else if (groomManglik.isMoonManglik || brideManglik.isMoonManglik) {
      manglikMatchStatus = 'Mitigated';
      manglikMatchHindi = 'लग्न से सक्रिय कुज दोष नहीं, लेकिन कम-से-कम एक पत्रिका में चन्द्र लग्न से मांगलिक स्थिति है; इसे पूर्णतः दोषमुक्त न लिखें।';
    } else {
      manglikMatchStatus = 'Compatible';
      manglikMatchHindi = 'दोनों पत्रिकाएं मांगलिक दोष से मुक्त एवं अनुकूल हैं।';
    }
  } else if (groomManglik.isManglik && brideManglik.isManglik) {
    manglikMatchStatus = 'Compatible';
    manglikMatchHindi = 'दोनों कुण्डलियां मांगलिक होने से परस्पर मांगलिक दोष का शास्त्रीय परिहार हो जाता है।';
  } else if (
    (groomManglik.isManglik && (brideManglik.hasCancellation || brideManglik.isMoonManglik)) ||
    (brideManglik.isManglik && (groomManglik.hasCancellation || groomManglik.isMoonManglik))
  ) {
    manglikMatchStatus = 'Mitigated';
    manglikMatchHindi = 'एक पत्रिका में लग्न मांगलिक दोष है तथा दूसरी में आंशिक चन्द्र-मंगल/परिहार स्थिति है — विशेष मिलान विचार अपेक्षित।';
  } else {
    manglikMatchStatus = 'Dosha Present';
    manglikMatchHindi = 'एक कुण्डली मांगलिक तथा दूसरी अ-मांगलिक है — एकपक्षीय कुज दोष के कारण शास्त्रीय परिहार अथवा अनुष्ठान विचारणीय है।';
  }

  // --------------------------------------------------------------------------
  // Holistic Multi-Factor Compatibility Assessment (No Simplistic Score-Only Verdict)
  // --------------------------------------------------------------------------
  const activeDoshasHindi: string[] = [];
  const detailedAssessmentHindi: string[] = [];

  const hasUnmitigatedNadiDosha = nadiDosha && !nadiHasParihara;
  const hasUnmitigatedBhakootDosha = bhakootDosha && !bhakootHasParihara;
  const hasYoniMahaShatru = yoniPoints === 0;
  const hasUnmitigatedGanaDosha = ganaPoints === 0 && !ganaParihara;
  const hasOneSidedManglik = manglikMatchStatus === 'Dosha Present';

  if (hasUnmitigatedNadiDosha) {
    activeDoshasHindi.push(`अपरिहार्य नाड़ी दोष (${NADI_HINDI[gNadi]})`);
  }
  if (hasUnmitigatedBhakootDosha) {
    activeDoshasHindi.push('अपरिहार्य भकूट दोष');
  }
  if (hasYoniMahaShatru) {
    activeDoshasHindi.push(`योनि महाशत्रु दोष (${gYoni.hindi} - ${bYoni.hindi})`);
  }
  if (hasUnmitigatedGanaDosha) {
    activeDoshasHindi.push(`गण दोष (${GANA_HINDI[gGana]} - ${GANA_HINDI[bGana]})`);
  }
  if (hasOneSidedManglik) {
    activeDoshasHindi.push('एकपक्षीय मांगलिक (कुज) दोष');
  }

  detailedAssessmentHindi.push(MATCHING_SCORE_CONVENTION_HINDI);
  if (!manglikEvaluated) {
    detailedAssessmentHindi.push('मांगलिक स्थिति उपलब्ध नहीं: केवल चन्द्र देशांतर देकर लग्न/मंगल गणना नहीं की जा सकती।');
  }
  detailedAssessmentHindi.push(
    `अष्टकूट मूल अंक: ${totalPointsObtained} / 36 (${percentageScore}%)। शास्त्रीय दोष-परिहार निर्णय को प्रभावित करते हैं; मूल 36 गुणों के अंक नहीं बदलते।`
  );
  if (nadiHasParihara) {
    detailedAssessmentHindi.push('नाड़ी कूट में 0 अंक रहते हैं; मुहूर्तचिन्तामणि 6.36 के अनुसार राशि/नक्षत्र/चरण भेद परिहार अलग से दर्ज है।');
  }
  if (bhakootHasParihara) {
    detailedAssessmentHindi.push('भकूट कूट में 0 अंक रहते हैं; मुहूर्तचिन्तामणि 6.32 के अनुसार राशि स्वामी मित्रता/एकता का परिहार अलग से दर्ज है।');
  }
  if (ganaParihara) {
    detailedAssessmentHindi.push(`गण कूट में 0 अंक रहते हैं; ${ganaPariharaReason} का परिहार अलग से दर्ज है।`);
  }

  const criticalDoshaCount =
    (hasUnmitigatedNadiDosha ? 1 : 0) +
    (hasUnmitigatedBhakootDosha ? 1 : 0) +
    (hasOneSidedManglik ? 1 : 0);

  let compatibilityLevel: MatchingResult['compatibilityLevel'] = 'Poor';
  let compatibilityHindi = 'विशेष विचारणीय / परिहार आवश्यक';

  if (totalPointsObtained >= 28 && criticalDoshaCount === 0 && !hasYoniMahaShatru) {
    compatibilityLevel = 'Excellent';
    compatibilityHindi = 'अति उत्तम समन्वय (दोष-मुक्त उच्च गुण)';
  } else if (
    totalPointsObtained >= 24 &&
    criticalDoshaCount === 0 &&
    !hasYoniMahaShatru
  ) {
    compatibilityLevel = 'Good';
    compatibilityHindi = hasClassicalException
      ? `उत्तम समन्वय (${totalPointsObtained}/36 मूल गुण; दोष-परिहार अलग दर्ज)`
      : 'उत्तम समन्वय (संतुलित अष्टकूट एवं कुज विचार)';
  } else if (
    (totalPointsObtained >= 18 && criticalDoshaCount <= 1) ||
    (totalPointsObtained >= 15 &&
      (nadiHasParihara || bhakootHasParihara) &&
      criticalDoshaCount === 0)
  ) {
    compatibilityLevel = 'Average';
    compatibilityHindi =
      criticalDoshaCount > 0
        ? `मध्यम गुण (${totalPointsObtained}/36) — प्रमुख दोष विचारणीय`
        : hasClassicalException
        ? `संतुलित समन्वय (${totalPointsObtained}/36 मूल गुण; परिहार अलग दर्ज)`
        : `मध्यम/संतुलित समन्वय (${totalPointsObtained}/36)`;
  } else {
    compatibilityLevel = 'Poor';
    compatibilityHindi =
      totalPointsObtained >= 18
        ? `उच्च गुण (${totalPointsObtained}/36) के बावजूद गम्भीर दोष विचारणीय`
        : `न्यून गुण (${totalPointsObtained}/36) एवं दोष विचारणीय`;
  }

  // Construct nuanced, non-simplistic verdictHindi
  const verdictParts: string[] = [
    hasClassicalException
      ? `अष्टकूट मिलान में 36 में से ${totalPointsObtained} मूल गुण (${percentageScore}%) प्राप्त हुए हैं। दोष-परिहार शास्त्रीय व्याख्या में दर्ज है; अतिरिक्त गुण नहीं जोड़े गए हैं।`
      : `अष्टकूट मिलान में 36 में से ${totalPointsObtained} गुण (${percentageScore}%) प्राप्त हुए हैं।`
  ];

  if (!manglikEvaluated) {
    verdictParts.push('मांगलिक विचार का निर्णय जन्म समय, स्थान और वास्तविक मंगल-लग्न के बिना लंबित है।');
  }
  if (activeDoshasHindi.length === 0) {
    if (nadiHasParihara || bhakootHasParihara) {
      verdictParts.push(
        'यद्यपि कूट तालिका में नाड़ी/भकूट के गणितीय अंक 0 हैं, तथापि राशि स्वामी मैत्री अथवा नक्षत्र-राशि भेद से शास्त्रीय परिहार उपलब्ध है और मांगलिक स्थिति अनुकूल है।'
      );
    } else if (totalPointsObtained >= 18) {
      verdictParts.push(
        'अष्टकूट गुण, ग्रहमैत्री, नाड़ी एवं मांगलिक विचार संतुलित हैं। अन्तिम निर्णय हेतु नवांश (D9), सप्तम भाव बल एवं दशा-संधि का समग्र परीक्षण भी अनुशंसित है।'
      );
    } else {
      verdictParts.push(
        'प्रमुख महादोष नहीं हैं, किन्तु कुल अष्टकूट गुण 18 से कम होने के कारण दोनों पत्रिकाओं के सप्तमेश बल, नवांश (D9) एवं दशा अनुकूलता का सूक्ष्म परीक्षण आवश्यक है।'
      );
    }
  } else {
    verdictParts.push(
      `केवल कुल गुण (${totalPointsObtained}/36) के आधार पर एकपक्षीय निष्कर्ष पर्याप्त नहीं है, क्योंकि पत्रिका में ${activeDoshasHindi.join(', ')} विद्यमान है। विवाह निर्णय से पूर्व नवांश (D9), सप्तम भाव/सप्तमेश बल, आयु-दशा तथा शास्त्रीय परिहार का समग्र परीक्षण आवश्यक है।`
    );
  }

  const verdictHindi = verdictParts.join(' ');

  // --------------------------------------------------------------------------
  // Remedies (परिहार व उपाय)
  // --------------------------------------------------------------------------
  const remediesHindi: string[] = [];
  if (hasUnmitigatedNadiDosha) {
    remediesHindi.push(
      'नाड़ी दोष निवारणार्थ महामृत्युंजय मन्त्र अनुष्ठान, नाड़ी-पूजन तथा स्वर्ण/अन्न/गोदान का शास्त्रीय विधान है।'
    );
  } else if (nadiHasParihara) {
    remediesHindi.push(
      'नाड़ी कूट में शास्त्रीय परिहार विद्यमान है; स्वास्थ्य एवं संतति कल्याणार्थ भगवान शिव-पार्वती पूजन शुभकर रहेगा।'
    );
  }

  if (hasUnmitigatedBhakootDosha) {
    remediesHindi.push(
      'भकूट दोष के शमन हेतु दोनों राशि स्वामियों की शांति, रुद्राभिषेक तथा पारस्परिक संवाद में संयम अनुशंसित है।'
    );
  }

  if (hasYoniMahaShatru) {
    remediesHindi.push(
      `योनि वैर (${gYoni.hindi}-${bYoni.hindi}) के शमनार्थ नक्षत्र देवता पूजन एवं लक्ष्मी-नारायण आराधना श्रेयस्कर है।`
    );
  }

  if (hasOneSidedManglik || manglikMatchStatus === 'Mitigated') {
    remediesHindi.push(
      'एकपक्षीय मांगलिक दोष के परिहार हेतु कुम्भ विवाह / विष्णु प्रतिमा विवाह, मंगल चण्डी स्तोत्र अथवा हनुमान उपासना का विधान है।'
    );
  }

  if (totalPointsObtained < 18) {
    remediesHindi.push(
      'अष्टकूट गुण 18 से कम होने पर उमा-महेश्वर पूजन तथा नवांश कुण्डली के सप्तमेश की आराधना करनी चाहिए।'
    );
  }

  if (remediesHindi.length === 0 && !manglikEvaluated) {
    remediesHindi.push('केवल अष्टकूट मूल्यांकन हुआ है; मांगलिक निर्णय के लिए दोनों की पूर्ण जन्मकुंडली आवश्यक है।');
  }
  if (remediesHindi.length === 0) {
    remediesHindi.push(
      'अष्टकूट एवं मांगलिक विचार अनुकूल हैं। दाम्पत्य सौख्य हेतु नियमित शिव-पार्वती अथवा लक्ष्मी-नारायण उपासना मंगलकारी रहेगी।'
    );
  }

  return {
    totalPointsObtained,
    effectivePointsWithParihara,
    pariharaPointsAdded,
    maxPossiblePoints: 36,
    percentageScore,
    scoreConvention: MATCHING_SCORE_CONVENTION,
    compatibilityLevel,
    compatibilityHindi,
    gunas,
    groomManglik,
    brideManglik,
    manglikMatchStatus,
    manglikMatchHindi,
    verdictHindi,
    detailedAssessmentHindi,
    activeDoshasHindi,
    remediesHindi
  };
}

/**
 * Full profile-based Kundli Matching calculation that preserves both partners'
 * exact birth date, exact birth time, geographic coordinates, IANA timezone ID,
 * historical/DST timezone offset at birth, and ayanamsha.
 */
export function calculateKundliMatchingFromProfiles(
  groom: MatchmakingBirthProfile,
  bride: MatchmakingBirthProfile
): MatchingResultWithProfiles {
  const resolvePartner = (profile: MatchmakingBirthProfile): ResolvedPartnerChartSummary => {
    const latitude = profile.latitude ?? profile.city.latitude;
    const longitude = profile.longitude ?? profile.city.longitude;
    const timezoneId = profile.timezoneId ?? profile.city.timezoneId;
    const standardOffset = profile.timezoneOffsetHours ?? profile.city.timezone;
    const ayanamsha = profile.ayanamsha ?? 'Lahiri';
    const calculationSettings = profile.calculationSettings ?? DEFAULT_KUNDLI_CALCULATION_SETTINGS;
    const validatedBirth = validateKundliBirthFacts(profile.birthDate, profile.birthTime);
    if (!profile.name?.trim() || !validatedBirth.valid || validatedBirth.birthDate !== profile.birthDate) {
      throw new RangeError('कुंडली मिलान: सत्यापित नाम, YYYY-MM-DD जन्मतिथि और HH:mm जन्मसमय आवश्यक हैं।');
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
        !Number.isFinite(standardOffset) || standardOffset < -14 || standardOffset > 14 ||
        typeof timezoneId !== 'string' || !timezoneId.trim()) {
      throw new RangeError('कुंडली मिलान: सही जन्मस्थान, निर्देशांक और समय क्षेत्र आवश्यक हैं।');
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezoneId });
    } catch {
      throw new RangeError('कुंडली मिलान: जन्मस्थान का IANA समय-क्षेत्र अमान्य है।');
    }
    if (!['Lahiri', 'Raman', 'KP'].includes(ayanamsha)) {
      throw new RangeError('कुंडली मिलान: अयनांश पद्धति अमान्य है।');
    }

    const effectiveCity: CityLocation = {
      ...profile.city,
      latitude,
      longitude,
      timezone: standardOffset,
      timezoneId
    };

    const utcDate = localTimeToUtc(profile.birthDate, profile.birthTime, effectiveCity);
    if (Number.isNaN(utcDate.getTime())) throw new RangeError('जन्मतिथि या स्थानीय जन्मसमय का UTC रूपांतरण असफल।');
    const effectiveOffset = resolveTimezoneOffset(utcDate, timezoneId, standardOffset);
    const chart = calculateVedicPlanets(utcDate, latitude, longitude, ayanamsha, {
      houseSystem: calculationSettings.houseSystem,
      nodeMode: calculationSettings.nodeType
    });

    const moon = chart.planets.find(p => p.id === 'moon');
    const mars = chart.planets.find(p => p.id === 'mars');
    if (!moon || !mars || !Number.isFinite(moon.longitude) || !Number.isFinite(mars.longitude) ||
        !Number.isInteger(chart.ascendant?.signIndex) ||
        chart.ascendant.signIndex < 0 || chart.ascendant.signIndex > 11) {
      throw new RangeError('कुंडली मिलान: सत्यापित चन्द्र, मंगल और लग्न के बिना गुण मिलान उपलब्ध नहीं।');
    }

    return {
      name: profile.name,
      birthDate: profile.birthDate,
      birthTime: profile.birthTime,
      birthCityHindi: [profile.city.hindiName || profile.city.name, profile.city.stateHindi || profile.city.state || profile.city.countryHindi || profile.city.country].filter(Boolean).join(', '),
      latitude,
      longitude,
      timezoneId,
      effectiveTimezoneOffsetHours: effectiveOffset,
      birthUtcIso: utcDate.toISOString(),
      ayanamsha,
      calculationSettings: { ...calculationSettings },
      actualHouseSystem: chart.houseSystem,
      calculationWarnings: chart.calculationWarnings,
      ascendant: chart.ascendant,
      planets: chart.planets,
      moonLongitude: moon.longitude,
      marsLongitude: mars.longitude,
      moonSignIndex: moon.signIndex,
      moonSignHindi: moon.signHindiName,
      nakshatraIndex: moon.nakshatraIndex,
      nakshatraHindi: moon.nakshatraHindiName,
      nakshatraPada: moon.pada
    };
  };

  const groomProfile = resolvePartner(groom);
  const brideProfile = resolvePartner(bride);

  const baseResult = calculateKundliMatching(
    groomProfile.moonLongitude,
    brideProfile.moonLongitude,
    groomProfile.ascendant.signIndex,
    groomProfile.marsLongitude,
    brideProfile.ascendant.signIndex,
    brideProfile.marsLongitude
  );

  return {
    ...baseResult,
    groomProfile,
    brideProfile
  };
}
