/**
 * Smart Birthplace Search Engine — Offline-First, Multilingual (Hindi / English / Hinglish),
 * 3-Tier Ranked (Exact -> Prefix -> Fuzzy), Duplicate Disambiguation, Recent & Favorites,
 * and Verified Coordinates & Timezone Confirmation.
 *
 * सख्त निर्देश: बिना सत्यापित डेटा के कोई नया स्थान, निर्देशांक या टाइमज़ोन नहीं बनाया जाता।
 * केवल मौजूदा सत्यापित ऑफ़लाइन डेटाबेस (locationDatabase.ts) का ही उपयोग किया जाता है।
 */

import type { CityLocation } from './citiesData.ts';
import {
  queryLocations as searchLocationsDatabase,
  resolveAuthoritativeLocation as resolveLocationByIdOrCoords
} from './locationDatabase.ts';
import { OFFLINE_CITIES } from './citiesData.ts';

export type LocationMatchTier = 'EXACT' | 'PREFIX' | 'FUZZY';

export interface RankedLocationResult {
  city: CityLocation;
  matchTier: LocationMatchTier;
  matchTierLabelHindi: 'सटीक मिलान' | 'नाम से प्रारम्भ' | 'मिलता-जुलता';
  score: number;
  /** Full 4-part hierarchy: स्थान → जिला → राज्य → देश */
  hierarchyLabelHindi: string;
  /** Structured hierarchy parts in Hindi & English */
  hierarchyParts: {
    placeHindi: string;
    placeEnglish: string;
    districtHindi: string;
    districtEnglish: string;
    stateHindi: string;
    stateEnglish: string;
    countryHindi: string;
    countryEnglish: string;
  };
  /** Clean subtitle e.g. "उत्तरकाशी, उत्तराखण्ड, भारत" or "कर्नाटक, भारत" */
  compactSubtitleHindi: string;
  /** True if another place in the offline database shares the same primary name in a different state/district */
  isDuplicateName: boolean;
  /** Disambiguation badge e.g. "हिमाचल प्रदेश" vs "उत्तर प्रदेश" */
  disambiguationBadgeHindi?: string;
  /** Sibling locations sharing the same name for Confirmation / Disambiguation UI */
  siblingLocations?: CityLocation[];
  /** Verified coordinate & timezone summary */
  verifiedCoordinates: VerifiedLocationConfirmation;
}

export interface VerifiedLocationConfirmation {
  isVerified: boolean;
  hasValidCoordinates: boolean;
  hasValidTimezone: boolean;
  needsUserConfirmation: boolean;
  confirmationReasonHindi?: string;
  latFormatted: string;
  lonFormatted: string;
  timezoneId: string;
  utcOffsetFormatted: string;
  /** e.g. "30.7268°N | 78.4354°E | Asia/Kolkata (UTC+5:30)" */
  compactBarText: string;
  /** e.g. "अक्षांश: 30.7268°N | देशांतर: 78.4354°E | टाइमज़ोन: Asia/Kolkata (UTC+5:30)" */
  labeledBarTextHindi: string;
}

export interface SmartLocationSearchOptions {
  query: string;
  limit?: number;
  offset?: number;
  countryFilter?: string;
  stateFilter?: string;
}

const SMART_SEARCH_CACHE_MAX = 256;
const smartSearchLruCache = new Map<string, RankedLocationResult[]>();

export function clearSmartSearchCache(): void {
  smartSearchLruCache.clear();
}

export const RECENT_LOCATIONS_STORAGE_KEY = 'jyotish_recent_birthplaces_v1';
const FAVORITE_LOCATIONS_STORAGE_KEY = 'jyotish_favorite_birthplaces_v1';
export const RECENT_LOCATIONS_UPDATED_EVENT = 'jyotish_recent_locations_updated';
export const MAX_RECENT_LOCATIONS = 10;
export const MIN_RECENT_LOCATIONS_DISPLAY = 5;

let inMemoryRecentLocations: CityLocation[] | null = null;
let inMemoryFavoriteLocations: CityLocation[] | null = null;
const recentLocationListeners = new Set<(locations: CityLocation[]) => void>();

/**
 * Devanagari to Roman/Hinglish phonetic map so users can type in Hindi, English, or Hinglish
 * (e.g. "uttarkashi", "उत्तरकाशी", "uttar kannad", "उत्तर कन्नड़", "banaras", "dilli", "pauri")
 * and match seamlessly against both Hindi and English records.
 */
const DEVANAGARI_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'ळ': 'l',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'ड़': 'd', 'ढ़': 'dh', 'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'फ़': 'f'
};

const DEVANAGARI_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah'
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ं': 'n', 'ँ': 'n', 'ः': 'h'
};

/**
 * Transliterates Devanagari text into a compact phonetic Latin representation
 * for Hinglish cross-script matching.
 */
export function transliterateDevanagariToPhonetic(input: string): string {
  if (!input) return '';
  const str = input.normalize('NFC').trim();
  let out = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const next = str[i + 1] || '';

    // Handle nukta two-char combinations
    if (next === '़') {
      const combined = ch + next;
      const mapped = DEVANAGARI_CONSONANTS[combined] || DEVANAGARI_CONSONANTS[ch] || '';
      out += mapped;
      i++;
      const afterNukta = str[i + 1] || '';
      if (afterNukta === '्') {
        i++;
      } else if (DEVANAGARI_MATRAS[afterNukta]) {
        out += DEVANAGARI_MATRAS[afterNukta];
        i++;
      } else if (afterNukta && !/\s|[,./()-]/.test(afterNukta)) {
        out += 'a';
      }
      continue;
    }

    if (DEVANAGARI_VOWELS[ch]) {
      out += DEVANAGARI_VOWELS[ch];
      continue;
    }

    if (DEVANAGARI_CONSONANTS[ch]) {
      out += DEVANAGARI_CONSONANTS[ch];
      if (next === '्') {
        i++; // Virama suppresses inherent 'a'
      } else if (DEVANAGARI_MATRAS[next]) {
        out += DEVANAGARI_MATRAS[next];
        i++;
      } else if (next && !/\s|[,./()-]/.test(next)) {
        // Add inherent 'a' unless at word end
        out += 'a';
      }
      continue;
    }

    if (DEVANAGARI_MATRAS[ch]) {
      out += DEVANAGARI_MATRAS[ch];
      continue;
    }

    if (ch === '्' || ch === '़') {
      continue;
    }

    out += ch.toLowerCase();
  }

  return out;
}

/**
 * Normalizes any Hindi, English, or Hinglish string into a canonical phonetic key
 * so that spelling variations like:
 * - "Uttarkashi" / "Utarkashi" / "उत्तरकाशी"
 * - "Uttar Kannad" / "Uttara Kannada" / "उत्तर कन्नड़"
 * - "Dilli" / "Delhi" / "दिल्ली"
 * - "Banaras" / "Varanasi" / "वाराणसी"
 * - "Pauri" / "Pauri Garhwal" / "पौड़ी"
 * match reliably.
 */
export function normalizeHinglishPhonetic(raw: string): string {
  if (!raw) return '';
  const hasDevanagari = /[\u0900-\u097F]/.test(raw);
  const latinBase = hasDevanagari
    ? transliterateDevanagariToPhonetic(raw)
    : raw.toLowerCase();

  return latinBase
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    // Common Hinglish phonetic equivalences
    .replace(/w/g, 'v')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/shh/g, 'sh')
    .replace(/chh/g, 'ch')
    .replace(/ph/g, 'f')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/([a-z])\1+/g, '$1') // collapse double letters e.g. uttarkashi -> utarkashi, kannada -> kanada
    // Indo-Aryan compound boundary schwa deletion (e.g., utarakashi -> utarkashi, hamirapur -> hamirpur, bilasapur -> bilaspur)
    .replace(/a(?=(kashi|pur|garh|bad|ganj|nagar|gram|vald|kot|dvar|khand|chal|pradesh|patnam|varam))/g, '')
    .replace(/a\b/g, '') // strip trailing schwa 'a' (e.g. kannada -> kannad, kerala -> keral)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Common Hinglish / vernacular / historical synonym map to English search tokens
 * so users typing colloquial Hinglish immediately get the verified database record.
 */
const HINGLISH_COLLOQUIAL_EXPANSIONS: Record<string, string> = {
  dilli: 'delhi',
  newdilli: 'new delhi',
  banaras: 'varanasi',
  benaras: 'varanasi',
  kashi: 'varanasi',
  prayag: 'prayagraj',
  allahabad: 'prayagraj',
  ilhabad: 'prayagraj',
  bombay: 'mumbai',
  calcutta: 'kolkata',
  madras: 'chennai',
  bangalore: 'bengaluru',
  bangaluru: 'bengaluru',
  poona: 'pune',
  baroda: 'vadodara',
  kovai: 'coimbatore',
  trivandrum: 'thiruvananthapuram',
  cochin: 'kochi',
  mysore: 'mysuru',
  mangalore: 'mangaluru',
  bellary: 'ballari',
  hubli: 'hubballi',
  belgaum: 'belagavi',
  gulbarga: 'kalaburagi',
  bijapur: 'vijayapura',
  shimoga: 'shivamogga',
  chikmagalur: 'chikkamagaluru',
  uttarakhand: 'uttarakhand',
  uttaranchal: 'uttarakhand',
  garhwal: 'pauri garhwal',
  pauri: 'pauri garhwal',
  tehri: 'tehri garhwal',
  haridwar: 'haridwar',
  hardwar: 'haridwar',
  hrishikesh: 'rishikesh',
  haldwani: 'nainital',
  kumaon: 'almora',
  uttarakashi: 'uttarkashi',
  utarkashi: 'uttarkashi',
  uttarkashi: 'uttarkashi',
  'uttar kannad': 'uttara kannada',
  'uttarkannad': 'uttara kannada',
  'uttar kannada': 'uttara kannada',
  ' उत्तर कन्नड़': 'uttara kannada',
  karwar: 'uttara kannada',
  ujain: 'ujjain',
  avantika: 'ujjain',
  ayodhya: 'ayodhya',
  faizabad: 'ayodhya',
  gurgaon: 'gurugram',
  noida: 'gautam buddha nagar',
  greater_noida: 'gautam buddha nagar',
  kanpur: 'kanpur nagar',
  lakhnau: 'lucknow',
  lakhanau: 'lucknow',
  patliputra: 'patna',
  gauhati: 'guwahati',
  simla: 'shimla'
};

const districtHindiCache = new Map<string, string>();
function resolveDistrictHindiName(districtEn: string, stateEn: string, fallback: string): string {
  if (!districtEn) return fallback;
  if (/[\u0900-\u097F]/.test(districtEn)) return districtEn;
  const key = `${stateEn.toLowerCase()}:${districtEn.toLowerCase()}`;
  const cached = districtHindiCache.get(key);
  if (cached) return cached;

  const matches = searchLocationsDatabase({ query: districtEn, limit: 8 });
  for (const m of matches) {
    if (m.districtHindi && (m.district || '').toLowerCase() === districtEn.toLowerCase()) {
      districtHindiCache.set(key, m.districtHindi);
      return m.districtHindi;
    }
    if (m.hindiName && (m.name || '').toLowerCase() === districtEn.toLowerCase()) {
      districtHindiCache.set(key, m.hindiName);
      return m.hindiName;
    }
  }
  return districtEn || fallback;
}

/**
 * Formats a CityLocation into the 4-part Hindi hierarchy required by the user:
 * स्थान → जिला → राज्य → देश
 */
export function formatLocationHierarchyHindi(city: CityLocation): {
  hierarchyLabelHindi: string;
  compactSubtitleHindi: string;
  hierarchyParts: RankedLocationResult['hierarchyParts'];
} {
  const placeHindi = (city.hindiName || city.name || '').trim();
  const placeEnglish = (city.name || city.hindiName || '').trim();
  const districtEnglish = (city.district || city.districtHindi || placeEnglish).trim();
  const stateEnglish = (city.state || city.stateHindi || '').trim();
  const rawDistrictHindi = (city.districtHindi || '').trim();
  const districtHindi = (
    /[\u0900-\u097F]/.test(rawDistrictHindi)
      ? rawDistrictHindi
      : resolveDistrictHindiName(districtEnglish || rawDistrictHindi, stateEnglish, placeHindi)
  ).trim();
  const stateHindi = (city.stateHindi || city.state || '').trim();
  const countryHindi = (
    city.countryHindi ||
    (city.country === 'India' ? 'भारत' : city.country) ||
    'भारत'
  ).trim();
  const countryEnglish = (city.country || 'India').trim();

  // Always show all 4 hierarchy levels: स्थान → जिला → राज्य → देश
  const hierarchyLabelHindi = [
    placeHindi,
    districtHindi || placeHindi,
    stateHindi || stateEnglish,
    countryHindi
  ]
    .filter(Boolean)
    .join(' → ');

  // Clean subtitle matching the interactive design sample:
  // If district differs from place name or is a district headquarters, format cleanly:
  // e.g. "उत्तरकाशी, उत्तराखण्ड, भारत" or "कर्नाटक, भारत"
  const subtitleParts: string[] = [];
  if (districtHindi && districtHindi !== stateHindi) {
    subtitleParts.push(districtHindi);
  }
  if (stateHindi && !subtitleParts.includes(stateHindi)) {
    subtitleParts.push(stateHindi);
  }
  if (countryHindi && !subtitleParts.includes(countryHindi)) {
    subtitleParts.push(countryHindi);
  }

  return {
    hierarchyLabelHindi,
    compactSubtitleHindi: subtitleParts.join(', '),
    hierarchyParts: {
      placeHindi,
      placeEnglish,
      districtHindi,
      districtEnglish,
      stateHindi,
      stateEnglish,
      countryHindi,
      countryEnglish
    }
  };
}

/**
 * Formats UTC offset hours (e.g. 5.5 -> "UTC+5:30", -5 -> "UTC-5:00")
 */
export function formatUtcOffset(offsetHours: number): string {
  if (!Number.isFinite(offsetHours)) return 'UTC+5:30';
  const sign = offsetHours >= 0 ? '+' : '-';
  const abs = Math.abs(offsetHours);
  const hours = Math.floor(abs);
  const mins = Math.round((abs - hours) * 60);
  return `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

/**
 * Verifies a location's coordinates and timezone for astrological calculation accuracy.
 * Flags incomplete records (e.g. unverified 0,0 coordinates from raw LGD subdistrict imports)
 * or duplicate-name locations that benefit from user confirmation.
 */
export function verifyLocationForAstrology(
  city: CityLocation,
  options?: { isDuplicateName?: boolean }
): VerifiedLocationConfirmation {
  const lat = Number(city.latitude);
  const lon = Number(city.longitude);
  const hasValidCoordinates =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    !(Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001);

  const timezoneId = (city.timezoneId || '').trim();
  let hasValidTimezone = Boolean(city.isCustom && !timezoneId && Number.isFinite(Number(city.timezone)) && Number(city.timezone) >= -14 && Number(city.timezone) <= 14);
  if (timezoneId) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezoneId });
      hasValidTimezone = true;
    } catch {
      hasValidTimezone = false;
    }
  }
  const isVerified = hasValidCoordinates && hasValidTimezone;

  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  const latFormatted = hasValidCoordinates ? `${Math.abs(lat).toFixed(4)}°${latDir}` : 'असत्यापित';
  const lonFormatted = hasValidCoordinates ? `${Math.abs(lon).toFixed(4)}°${lonDir}` : 'असत्यापित';
  const utcOffsetFormatted = formatUtcOffset(city.timezone ?? 5.5);

  const compactBarText = `${latFormatted} | ${lonFormatted} | ${timezoneId} (${utcOffsetFormatted})`;
  const labeledBarTextHindi = `अक्षांश: ${latFormatted} | देशांतर: ${lonFormatted} | टाइमज़ोन: ${timezoneId} (${utcOffsetFormatted})`;

  let needsUserConfirmation = false;
  let confirmationReasonHindi: string | undefined;

  if (!hasValidCoordinates) {
    needsUserConfirmation = true;
    confirmationReasonHindi =
      'इस प्रशासनिक इकाई के सटीक निर्देशांक (Latitude/Longitude) अधूरे हैं। कृपया निकटतम सत्यापित जिला/शहर चुनें या निर्देशांक की पुष्टि करें।';
  } else if (options?.isDuplicateName) {
    needsUserConfirmation = true;
    confirmationReasonHindi = `एक ही नाम ("${city.hindiName || city.name}") के एकाधिक स्थान उपलब्ध हैं। कृपया जिला एवं राज्य (${city.districtHindi || city.district}, ${city.stateHindi || city.state}) की पुष्टि करें।`;
  }

  return {
    isVerified,
    hasValidCoordinates,
    hasValidTimezone,
    needsUserConfirmation,
    confirmationReasonHindi,
    latFormatted,
    lonFormatted,
    timezoneId,
    utcOffsetFormatted,
    compactBarText,
    labeledBarTextHindi
  };
}

/**
 * Computes bounded character-overlap / edit similarity for fuzzy matching (0..1)
 */
function computeFuzzySimilarity(queryNorm: string, targetNorm: string): number {
  if (!queryNorm || !targetNorm) return 0;
  if (queryNorm === targetNorm) return 1;
  if (targetNorm.includes(queryNorm)) {
    return 0.85 + Math.min(0.14, queryNorm.length / Math.max(1, targetNorm.length) * 0.14);
  }

  // Check subsequence match
  let qi = 0;
  for (let ti = 0; ti < targetNorm.length && qi < queryNorm.length; ti++) {
    if (targetNorm[ti] === queryNorm[qi]) qi++;
  }
  const subseqRatio = qi / queryNorm.length;
  if (subseqRatio < 0.75) return 0;

  // Bounded Levenshtein distance on first max(queryNorm.length + 2, targetNorm.length) chars
  const a = queryNorm;
  const b = targetNorm.slice(0, Math.min(targetNorm.length, queryNorm.length + 3));
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }

  const dist = dp[n];
  const maxLen = Math.max(m, n);
  const editSim = Math.max(0, 1 - dist / maxLen);
  return Math.max(editSim, subseqRatio * 0.72);
}

/**
 * Extracts the canonical base name of a place by stripping parenthetical disambiguation tags
 * e.g. "Hamirpur (HP)" -> "hamirpur", "हमीरपुर (हिमाचल)" -> "हमीरपुर"
 */
export function extractBasePlaceName(name: string): string {
  return (name || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .toLowerCase()
    .trim();
}

/**
 * Known duplicate place names across Indian states/districts (e.g., Hamirpur HP vs UP,
 * Pratapgarh RJ vs UP, Bilaspur HP vs CG, Aurangabad BR vs MH, Rampur, Balrampur, etc.)
 */
const KNOWN_DUPLICATE_PLACE_NAMES = new Set([
  'hamirpur',
  'pratapgarh',
  'bilaspur',
  'aurangabad',
  'rampur',
  'balrampur',
  'maharajganj',
  'sultanpur',
  'lalitpur',
  'patan',
  'fatehpur',
  'jamui',
  'kota',
  'una',
  'bijapur'
]);

/**
 * Classifies a candidate CityLocation into one of the 3 strict ranking tiers:
 * 1. EXACT ('सटीक मिलान'): Place name (Hindi, English, or phonetic Hinglish) or alias equals query
 * 2. PREFIX ('नाम से प्रारम्भ'): Place name starts with query
 * 3. FUZZY ('मिलता-जुलता'): District/State match, substring match, or phonetic fuzzy match
 */
function classifyAndScoreCandidate(
  city: CityLocation,
  rawQuery: string,
  queryLower: string,
  queryPhonetic: string,
  expandedQueryLower: string
): { matchTier: LocationMatchTier; score: number } | null {
  const nameEnLower = (city.name || '').toLowerCase().trim();
  const baseNameEnLower = extractBasePlaceName(city.name || '');
  const nameHi = (city.hindiName || '').normalize('NFC').trim();
  const baseNameHi = extractBasePlaceName(city.hindiName || '').normalize('NFC');
  const nameEnPhonetic = normalizeHinglishPhonetic(baseNameEnLower || city.name || '');
  const nameHiPhonetic = normalizeHinglishPhonetic(baseNameHi || city.hindiName || '');

  const districtEnLower = (city.district || '').toLowerCase().trim();
  const districtHi = (city.districtHindi || '').normalize('NFC').trim();
  const districtPhonetic = normalizeHinglishPhonetic(city.district || city.districtHindi || '');

  const stateEnLower = (city.state || '').toLowerCase().trim();
  const stateHi = (city.stateHindi || '').normalize('NFC').trim();
  const statePhonetic = normalizeHinglishPhonetic(city.state || city.stateHindi || '');

  const countryEnLower = (city.country || '').toLowerCase().trim();
  const countryHi = (city.countryHindi || '').normalize('NFC').trim();

  const nonDistrictAliases = (city.aliases || [])
    .map(a => a.toLowerCase().trim())
    .filter(a => a !== districtEnLower && a !== districtHi);
  const aliasesPhonetic = nonDistrictAliases.map(a => normalizeHinglishPhonetic(a));

  // Multi-token query check (e.g. "hamirpur hp", "uttar kannad", "pauri garhwal")
  const queryTokens = queryLower.split(/\s+/).filter(Boolean);
  const fullComposite = `${nameEnLower} ${nameHi} ${districtEnLower} ${districtHi} ${stateEnLower} ${stateHi} ${countryEnLower} ${countryHi} ${nonDistrictAliases.join(' ')}`;
  const fullPhonetic = `${nameEnPhonetic} ${nameHiPhonetic} ${districtPhonetic} ${statePhonetic} ${aliasesPhonetic.join(' ')}`;

  // 1. TIER 1: EXACT MATCH (Score 10000+)
  const isPrimaryExactName =
    nameEnLower === queryLower ||
    baseNameEnLower === queryLower ||
    nameHi === rawQuery ||
    baseNameHi === rawQuery ||
    nameEnLower === expandedQueryLower ||
    baseNameEnLower === expandedQueryLower ||
    (queryPhonetic.length >= 2 &&
      (nameEnPhonetic === queryPhonetic || nameHiPhonetic === queryPhonetic));

  if (isPrimaryExactName) {
    const primaryExactBonus =
      nameHi === rawQuery || nameEnLower === queryLower ? 800 : 500;
    return {
      matchTier: 'EXACT',
      score: 10000 + primaryExactBonus
    };
  }

  const isAliasExact =
    nonDistrictAliases.includes(queryLower) ||
    (expandedQueryLower && nonDistrictAliases.includes(expandedQueryLower)) ||
    (queryPhonetic.length >= 3 && aliasesPhonetic.includes(queryPhonetic));

  if (isAliasExact) {
    return {
      matchTier: 'EXACT',
      score: 10100
    };
  }

  // Also check if user typed "Place State" e.g. "Hamirpur Himachal Pradesh" or "Hamirpur UP"
  if (queryTokens.length >= 2) {
    const firstToken = queryTokens[0];
    const restTokens = queryTokens.slice(1);
    const firstMatchesPlace =
      nameEnLower === firstToken ||
      nameHi === firstToken ||
      nameEnPhonetic === normalizeHinglishPhonetic(firstToken);
    const restMatchContext = restTokens.every(
      t =>
        fullComposite.includes(t) ||
        fullPhonetic.includes(normalizeHinglishPhonetic(t))
    );
    if (firstMatchesPlace && restMatchContext) {
      return {
        matchTier: 'EXACT',
        score: 9800
      };
    }
  }

  // 2. TIER 2: PREFIX MATCH (Score 5000–8999)
  const isPrefixName =
    nameEnLower.startsWith(queryLower) ||
    nameHi.startsWith(rawQuery) ||
    (expandedQueryLower && nameEnLower.startsWith(expandedQueryLower)) ||
    (queryPhonetic.length >= 2 &&
      (nameEnPhonetic.startsWith(queryPhonetic) ||
        nameHiPhonetic.startsWith(queryPhonetic))) ||
    nonDistrictAliases.some(a => a.startsWith(queryLower) || (expandedQueryLower && a.startsWith(expandedQueryLower))) ||
    (queryPhonetic.length >= 3 && aliasesPhonetic.some(ap => ap.startsWith(queryPhonetic)));

  if (isPrefixName) {
    const directPrefixBonus =
      nameHi.startsWith(rawQuery) || nameEnLower.startsWith(queryLower) ? 600 : 250;
    // Dual-script prefix bonus: both Hindi and English names share the same phonetic prefix (e.g. उत्तरकाशी / Uttarkashi, उत्तर कन्नड़ / Uttara Kannada)
    const dualScriptPrefixBonus =
      queryPhonetic.length >= 2 &&
      nameEnPhonetic.startsWith(queryPhonetic) &&
      nameHiPhonetic.startsWith(queryPhonetic)
        ? 350
        : 0;
    // Exact stem prefix bonus in Devanagari (e.g. "उत्तरकाशी" / "उत्तर कन्नड़" where next char is not a vowel matra like 'ी' in "उत्तरी")
    const nextCharHi = nameHi.startsWith(rawQuery) ? nameHi[rawQuery.length] || '' : '';
    const exactStemBonus =
      nameHi.startsWith(rawQuery) && !/[\u093E-\u094C]/.test(nextCharHi) ? 200 : 0;
    const targetLen = /[\u0900-\u097F]/.test(rawQuery) ? baseNameHi.length : baseNameEnLower.length;
    const lengthCloseness = Math.max(0, 120 - Math.abs(targetLen - rawQuery.length) * 6);
    return {
      matchTier: 'PREFIX',
      score: 6000 + directPrefixBonus + dualScriptPrefixBonus + exactStemBonus + lengthCloseness
    };
  }

  // 3. TIER 3: FUZZY / SUBSTRING / HIERARCHY MATCH (Score 100–4999)
  // 3a. Substring in place name or alias
  if (
    nameEnLower.includes(queryLower) ||
    nameHi.includes(rawQuery) ||
    (queryPhonetic.length >= 3 &&
      (nameEnPhonetic.includes(queryPhonetic) || nameHiPhonetic.includes(queryPhonetic))) ||
    nonDistrictAliases.some(a => a.includes(queryLower))
  ) {
    return {
      matchTier: 'FUZZY',
      score: 3500
    };
  }

  // 3b. District / State / Country match
  if (
    districtEnLower.startsWith(queryLower) ||
    districtHi.startsWith(rawQuery) ||
    (queryPhonetic.length >= 3 && districtPhonetic.startsWith(queryPhonetic))
  ) {
    return {
      matchTier: 'FUZZY',
      score: 3100
    };
  }

  if (
    stateEnLower.startsWith(queryLower) ||
    stateHi.startsWith(rawQuery) ||
    (queryPhonetic.length >= 3 && statePhonetic.startsWith(queryPhonetic))
  ) {
    return {
      matchTier: 'FUZZY',
      score: 2600
    };
  }

  if (
    fullComposite.includes(queryLower) ||
    fullComposite.includes(rawQuery) ||
    (expandedQueryLower && fullComposite.includes(expandedQueryLower))
  ) {
    return {
      matchTier: 'FUZZY',
      score: 2200
    };
  }

  // 3c. Multi-token phonetic or partial match
  if (queryTokens.length > 1) {
    const allTokensMatch = queryTokens.every(tok => {
      const tokPh = normalizeHinglishPhonetic(tok);
      return (
        fullComposite.includes(tok) ||
        (tokPh.length >= 2 && fullPhonetic.includes(tokPh))
      );
    });
    if (allTokensMatch) {
      return {
        matchTier: 'FUZZY',
        score: 2800
      };
    }
  }

  // 3d. Phonetic edit-distance / subsequence similarity on place name
  if (queryPhonetic.length >= 3) {
    const simEn = computeFuzzySimilarity(queryPhonetic, nameEnPhonetic);
    const simHi = computeFuzzySimilarity(queryPhonetic, nameHiPhonetic);
    const bestSim = Math.max(simEn, simHi);
    if (bestSim >= 0.72) {
      return {
        matchTier: 'FUZZY',
        score: Math.round(1000 + bestSim * 1000)
      };
    }
  }

  return null;
}

const TIER_ORDER: Record<LocationMatchTier, number> = {
  EXACT: 1,
  PREFIX: 2,
  FUZZY: 3
};

const TIER_LABELS_HINDI: Record<
  LocationMatchTier,
  'सटीक मिलान' | 'नाम से प्रारम्भ' | 'मिलता-जुलता'
> = {
  EXACT: 'सटीक मिलान',
  PREFIX: 'नाम से प्रारम्भ',
  FUZZY: 'मिलता-जुलता'
};

/**
 * Primary Smart Location Search API.
 * Searches the offline indexed database across Hindi, English, and Hinglish,
 * ranks results strictly by Exact Match -> Prefix Match -> Fuzzy Match,
 * computes 4-level hierarchy (स्थान → जिला → राज्य → देश),
 * detects duplicate names across states, and attaches verified coordinate metadata.
 */
export function searchSmartLocations(
  options: SmartLocationSearchOptions
): RankedLocationResult[] {
  const rawQuery = (options.query || '').normalize('NFC').trim();
  const limit = options.limit ?? 60;
  const offset = Math.max(0, options.offset ?? 0);
  const cacheKey = `${rawQuery}|${limit}|${offset}|${options.countryFilter || ''}|${options.stateFilter || ''}`;

  const cached = smartSearchLruCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    smartSearchLruCache.delete(cacheKey);
    smartSearchLruCache.set(cacheKey, cached);
    return cached;
  }

  const storeResult = (results: RankedLocationResult[]): RankedLocationResult[] => {
    const sliced = offset > 0 ? results.slice(offset, offset + limit) : results.slice(0, limit);
    if (smartSearchLruCache.size >= SMART_SEARCH_CACHE_MAX) {
      const oldestKey = smartSearchLruCache.keys().next().value;
      if (oldestKey !== undefined) {
        smartSearchLruCache.delete(oldestKey);
      }
    }
    smartSearchLruCache.set(cacheKey, sliced);
    return sliced;
  };

  if (!rawQuery) {
    const defaults = searchLocationsDatabase({
      query: '',
      limit: offset + limit,
      countryFilter: options.countryFilter,
      stateFilter: options.stateFilter
    });
    return storeResult(decorateAndRankCandidates(defaults, '', offset + limit));
  }

  const queryLower = rawQuery.toLowerCase();
  const queryPhonetic = normalizeHinglishPhonetic(rawQuery);
  const expandedQueryLower =
    HINGLISH_COLLOQUIAL_EXPANSIONS[queryLower] ||
    HINGLISH_COLLOQUIAL_EXPANSIONS[queryPhonetic] ||
    '';

  // Gather candidates from the indexed database using raw query, phonetic query, and colloquial expansion
  const candidateMap = new Map<string, CityLocation>();
  const addCandidates = (list: CityLocation[]) => {
    for (const c of list) {
      const key = c.locationId || `${c.country}:${c.state}:${c.name}:${c.latitude}`;
      if (!candidateMap.has(key)) {
        candidateMap.set(key, c);
      }
    }
  };

  addCandidates(
    searchLocationsDatabase({
      query: rawQuery,
      limit: Math.max(limit * 2, 80),
      countryFilter: options.countryFilter,
      stateFilter: options.stateFilter
    })
  );

  if (expandedQueryLower && expandedQueryLower !== queryLower) {
    addCandidates(
      searchLocationsDatabase({
        query: expandedQueryLower,
        limit: 40,
        countryFilter: options.countryFilter,
        stateFilter: options.stateFilter
      })
    );
  }

  // Always also query the phonetic Latin form when the user typed in Devanagari or Hinglish
  // so all duplicate-name records across states (e.g. Hamirpur HP & Hamirpur UP) are retrieved
  if (queryPhonetic && queryPhonetic !== queryLower && queryPhonetic.length >= 2) {
    addCandidates(
      searchLocationsDatabase({
        query: queryPhonetic,
        limit: 40,
        countryFilter: options.countryFilter,
        stateFilter: options.stateFilter
      })
    );
  }

  // If the user typed in Hinglish (e.g. "uttarkashi", "utarkashi", "uttar kannad", "dilli")
  // or Devanagari that didn't hit all prefix buckets, also query the first 3 phonetic letters
  if (candidateMap.size < limit && queryPhonetic.length >= 2) {
    const prefixProbe = queryPhonetic.slice(0, Math.min(4, queryPhonetic.length));
    addCandidates(
      searchLocationsDatabase({
        query: prefixProbe,
        limit: 80,
        countryFilter: options.countryFilter,
        stateFilter: options.stateFilter
      })
    );
  }

  // If still few candidates, scan top prefix of first token
  if (candidateMap.size < 15 && queryPhonetic.length >= 2) {
    const twoCharProbe = queryPhonetic.slice(0, 2);
    addCandidates(
      searchLocationsDatabase({
        query: twoCharProbe,
        limit: 120,
        countryFilter: options.countryFilter,
        stateFilter: options.stateFilter
      })
    );
  }

  return storeResult(
    decorateAndRankCandidates(
      Array.from(candidateMap.values()),
      rawQuery,
      offset + limit
    )
  );
}

function decorateAndRankCandidates(
  candidates: CityLocation[],
  rawQuery: string,
  limit: number
): RankedLocationResult[] {
  const queryLower = rawQuery.toLowerCase();
  const queryPhonetic = normalizeHinglishPhonetic(rawQuery);
  const expandedQueryLower =
    HINGLISH_COLLOQUIAL_EXPANSIONS[queryLower] ||
    HINGLISH_COLLOQUIAL_EXPANSIONS[queryPhonetic] ||
    '';

  // Count how many candidates share the same base name to flag duplicate names
  const nameGroupMap = new Map<string, CityLocation[]>();
  for (const c of candidates) {
    const normName = extractBasePlaceName(c.name || '');
    if (!normName) continue;
    const list = nameGroupMap.get(normName) || [];
    list.push(c);
    nameGroupMap.set(normName, list);
  }

  const scored: RankedLocationResult[] = [];

  for (const city of candidates) {
    const classification = rawQuery
      ? classifyAndScoreCandidate(
          city,
          rawQuery,
          queryLower,
          queryPhonetic,
          expandedQueryLower
        )
      : { matchTier: 'EXACT' as LocationMatchTier, score: 5000 };

    if (!classification) continue;

    const normName = extractBasePlaceName(city.name || '');
    const siblingsInBatch = (nameGroupMap.get(normName) || []).filter(
      s =>
        (s.locationId || `${s.state}:${s.name}`) !==
        (city.locationId || `${city.state}:${city.name}`)
    );

    const isKnownDup = KNOWN_DUPLICATE_PLACE_NAMES.has(normName);
    let siblingLocations = siblingsInBatch;
    if (isKnownDup && siblingLocations.length === 0) {
      // Fetch sibling locations with same base name from database for disambiguation
      siblingLocations = searchLocationsDatabase({ query: normName, limit: 15 }).filter(
        s =>
          extractBasePlaceName(s.name) === normName &&
          (s.locationId || `${s.state}:${s.name}`) !==
            (city.locationId || `${city.state}:${city.name}`)
      );
    }

    const isDuplicateName = siblingLocations.length > 0;
    const { hierarchyLabelHindi, compactSubtitleHindi, hierarchyParts } =
      formatLocationHierarchyHindi(city);

    const disambiguationBadgeHindi = isDuplicateName
      ? `${hierarchyParts.districtHindi !== hierarchyParts.placeHindi ? `${hierarchyParts.districtHindi}, ` : ''}${hierarchyParts.stateHindi}`
      : undefined;

    const verifiedCoordinates = verifyLocationForAstrology(city, {
      isDuplicateName
    });
    if (!verifiedCoordinates.isVerified) continue;

    scored.push({
      city,
      matchTier: classification.matchTier,
      matchTierLabelHindi: TIER_LABELS_HINDI[classification.matchTier],
      score: classification.score,
      hierarchyLabelHindi,
      hierarchyParts,
      compactSubtitleHindi,
      isDuplicateName,
      disambiguationBadgeHindi,
      siblingLocations: isDuplicateName ? siblingLocations : undefined,
      verifiedCoordinates
    });
  }

  // Sort strictly by Tier (EXACT -> PREFIX -> FUZZY), then by score descending, then Hindi/English name length
  scored.sort((a, b) => {
    const tierDiff = TIER_ORDER[a.matchTier] - TIER_ORDER[b.matchTier];
    if (tierDiff !== 0) return tierDiff;
    if (b.score !== a.score) return b.score - a.score;
    return a.city.name.length - b.city.name.length;
  });

  return scored.slice(0, limit);
}

/**
 * Offline Recent Locations (5–10 locations persisted in localStorage)
 */
const DEFAULT_SEED_RECENT_SPECS: Array<{ locationId?: string; name: string; state: string }> = [
  { locationId: 'IN-UK-UTTARKASHI', name: 'Uttarkashi', state: 'Uttarakhand' },
  { locationId: 'IN-UK-DEHRADUN', name: 'Dehradun', state: 'Uttarakhand' },
  { locationId: 'IN-UK-HARIDWAR', name: 'Haridwar', state: 'Uttarakhand' },
  { locationId: 'IN-MP-UJJAIN', name: 'Ujjain', state: 'Madhya Pradesh' },
  { locationId: 'IN-UP-VARANASI', name: 'Varanasi', state: 'Uttar Pradesh' },
  { locationId: 'IN-DL-NEW-DELHI', name: 'New Delhi', state: 'Delhi' },
  { locationId: 'IN-UP-PRAYAGRAJ', name: 'Prayagraj', state: 'Uttar Pradesh' },
  { locationId: 'IN-RJ-JAIPUR', name: 'Jaipur', state: 'Rajasthan' },
  { locationId: 'IN-MH-MUMBAI', name: 'Mumbai', state: 'Maharashtra' },
  { locationId: 'IN-UP-AYODHYA', name: 'Ayodhya', state: 'Uttar Pradesh' }
];

const STATE_HINDI_FALLBACK_MAP: Record<string, string> = {
  'Uttarakhand': 'उत्तराखण्ड',
  'Uttar Pradesh': 'उत्तर प्रदेश',
  'Madhya Pradesh': 'मध्य प्रदेश',
  'Delhi': 'दिल्ली',
  'Rajasthan': 'राजस्थान',
  'Maharashtra': 'महाराष्ट्र',
  'Gujarat': 'गुजरात',
  'Bihar': 'बिहार',
  'Himachal Pradesh': 'हिमाचल प्रदेश',
  'Haryana': 'हरियाणा',
  'Punjab': 'पंजाब',
  'Jammu & Kashmir': 'जम्मू और कश्मीर',
  'Ladakh': 'लद्दाख',
  'Chhattisgarh': 'छत्तीसगढ़',
  'Jharkhand': 'झारखण्ड',
  'West Bengal': 'पश्चिम बंगाल',
  'Odisha': 'ओडिशा',
  'Assam': 'असम',
  'Karnataka': 'कर्नाटक',
  'Tamil Nadu': 'तमिलनाडु',
  'Telangana': 'तेलंगाना',
  'Andhra Pradesh': 'आंध्र प्रदेश',
  'Kerala': 'केरल',
  'Goa': 'गोवा',
  'Chandigarh': 'चण्डीगढ़',
  'Puducherry': 'पुदुच्चेरी',
  'Sikkim': 'सिक्किम',
  'Tripura': 'त्रिपुरा',
  'Meghalaya': 'मेघालय',
  'Manipur': 'मणिपुर',
  'Nagaland': 'नागालैण्ड',
  'Arunachal Pradesh': 'अरुणाचल प्रदेश',
  'Mizoram': 'मिज़ोरम'
};

/**
 * Formats a CityLocation into a strict single-line "स्थान, राज्य" string (e.g. "उत्तरकाशी, उत्तराखण्ड").
 */
export function formatCityPlaceStateLine(city?: Partial<CityLocation> | null): string {
  if (!city) return 'उज्जैन, मध्य प्रदेश';
  const rawPlace = (city.hindiName || city.name || '').split('(')[0].split('/')[0].trim();
  const place = rawPlace || city.name || 'उज्जैन';
  const rawState = (
    city.stateHindi ||
    (city.state ? STATE_HINDI_FALLBACK_MAP[city.state] || city.state : '') ||
    city.countryHindi ||
    city.country ||
    ''
  )
    .split('(')[0]
    .trim();

  if (!rawState) return place;
  return `${place}, ${rawState}`;
}

/**
 * Checks whether two CityLocation entries represent the same location for deduplication in the Recent List.
 */
export function areSameRecentLocation(a?: Partial<CityLocation> | null, b?: Partial<CityLocation> | null): boolean {
  if (!a || !b) return false;
  if (a.locationId && b.locationId) return a.locationId === b.locationId;
  const nameA = (a.name || '').trim().toLowerCase();
  const nameB = (b.name || '').trim().toLowerCase();
  const stateA = (a.state || '').trim().toLowerCase();
  const stateB = (b.state || '').trim().toLowerCase();
  if (!nameA || !nameB || nameA !== nameB || !stateA || stateA !== stateB) return false;
  if (!a.country || !b.country || a.country.trim().toLowerCase() !== b.country.trim().toLowerCase()) return false;
  if (a.district && b.district && a.district.trim().toLowerCase() !== b.district.trim().toLowerCase()) return false;
  const latA = Number(a.latitude);
  const lonA = Number(a.longitude);
  const latB = Number(b.latitude);
  const lonB = Number(b.longitude);
  if (
    Number.isFinite(latA) &&
    Number.isFinite(lonA) &&
    Number.isFinite(latB) &&
    Number.isFinite(lonB) &&
    Math.abs(latA - latB) < 0.0001 &&
    Math.abs(lonA - lonB) < 0.0001
  ) {
    return true;
  }
  return false;
}

function deduplicateLocationsList(list: CityLocation[], maxItems: number = MAX_RECENT_LOCATIONS): CityLocation[] {
  const unique: CityLocation[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object' || (!item.name && !item.hindiName)) continue;
    const lat = Number(item.latitude);
    const lon = Number(item.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (!unique.some(existing => areSameRecentLocation(existing, item))) {
      unique.push(item);
      if (unique.length >= maxItems) break;
    }
  }
  return unique;
}

function getDefaultRecentLocations(): CityLocation[] {
  const candidates: CityLocation[] = [];

  for (const spec of DEFAULT_SEED_RECENT_SPECS) {
    const resolved = resolveLocationByIdOrCoords(spec);
    if (resolved) {
      candidates.push(resolved);
    }
  }

  for (const c of OFFLINE_CITIES) {
    if (candidates.length >= MAX_RECENT_LOCATIONS * 2) break;
    candidates.push(c);
  }

  return deduplicateLocationsList(candidates, MAX_RECENT_LOCATIONS);
}

export function getRecentLocations(limit: number = MAX_RECENT_LOCATIONS): CityLocation[] {
  const effectiveLimit = Math.min(MAX_RECENT_LOCATIONS, Math.max(1, limit));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(RECENT_LOCATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const deduped = deduplicateLocationsList(parsed, MAX_RECENT_LOCATIONS);
          if (deduped.length > 0) {
            inMemoryRecentLocations = deduped;
            return deduped.slice(0, effectiveLimit);
          }
        }
      }
    }
  } catch {
    // Fallback to in-memory
  }

  if (inMemoryRecentLocations && inMemoryRecentLocations.length > 0) {
    return deduplicateLocationsList(inMemoryRecentLocations, MAX_RECENT_LOCATIONS).slice(0, effectiveLimit);
  }

  const seeded = getDefaultRecentLocations();
  inMemoryRecentLocations = seeded;
  return seeded.slice(0, effectiveLimit);
}

export function recordRecentLocation(city: CityLocation): CityLocation[] {
  if (!city || typeof city !== 'object' || (!city.name && !city.hindiName)) {
    return getRecentLocations();
  }
  const lat = Number(city.latitude);
  const lon = Number(city.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return getRecentLocations();
  }

  // Enrich with authoritative database fields while preserving custom labels if custom
  const resolved = city.isCustom ? city : resolveLocationByIdOrCoords(city);
  const normalizedCity: CityLocation = {
    ...resolved,
    ...city,
    locationId: city.locationId || resolved.locationId,
    name: city.name || resolved.name,
    hindiName: city.hindiName || resolved.hindiName || city.name,
    state: city.state || resolved.state || '',
    stateHindi: city.stateHindi || resolved.stateHindi,
    latitude: Number.isFinite(Number(city.latitude)) ? Number(city.latitude) : resolved.latitude,
    longitude: Number.isFinite(Number(city.longitude)) ? Number(city.longitude) : resolved.longitude,
    timezone: Number.isFinite(Number(city.timezone)) ? Number(city.timezone) : resolved.timezone,
    timezoneId: city.timezoneId || resolved.timezoneId || 'Asia/Kolkata'
  };

  const current = getRecentLocations(MAX_RECENT_LOCATIONS);
  const filtered = current.filter(item => !areSameRecentLocation(item, normalizedCity));
  const updated = [normalizedCity, ...filtered].slice(0, MAX_RECENT_LOCATIONS);
  inMemoryRecentLocations = updated;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_LOCATIONS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // Ignore storage quota errors
  }

  for (const listener of recentLocationListeners) {
    try {
      listener(updated);
    } catch {
      // Ignore listener errors
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(RECENT_LOCATIONS_UPDATED_EVENT, { detail: updated }));
    } catch {
      // Ignore event errors
    }
  }

  return updated;
}

export function subscribeToRecentLocations(listener: (locations: CityLocation[]) => void): () => void {
  recentLocationListeners.add(listener);
  const handleWindowEvent = () => {
    listener(getRecentLocations(MAX_RECENT_LOCATIONS));
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener(RECENT_LOCATIONS_UPDATED_EVENT, handleWindowEvent);
  }
  return () => {
    recentLocationListeners.delete(listener);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener(RECENT_LOCATIONS_UPDATED_EVENT, handleWindowEvent);
    }
  };
}

export function clearRecentLocations(): void {
  inMemoryRecentLocations = [];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(RECENT_LOCATIONS_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

/**
 * Offline Favorite Locations persisted in localStorage
 */
export function getFavoriteLocations(): CityLocation[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(FAVORITE_LOCATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          inMemoryFavoriteLocations = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // Fallback
  }
  return inMemoryFavoriteLocations || [];
}

export function isLocationFavorite(city: CityLocation): boolean {
  if (!city) return false;
  const favs = getFavoriteLocations();
  const targetKey = city.locationId || `${city.country}:${city.state}:${city.name}`;
  return favs.some(
    item => (item.locationId || `${item.country}:${item.state}:${item.name}`) === targetKey
  );
}

export function toggleFavoriteLocation(city: CityLocation): {
  isFavorite: boolean;
  favorites: CityLocation[];
} {
  const favs = getFavoriteLocations();
  const targetKey = city.locationId || `${city.country}:${city.state}:${city.name}`;
  const exists = favs.some(
    item => (item.locationId || `${item.country}:${item.state}:${item.name}`) === targetKey
  );

  const updated = exists
    ? favs.filter(
        item => (item.locationId || `${item.country}:${item.state}:${item.name}`) !== targetKey
      )
    : [city, ...favs];

  inMemoryFavoriteLocations = updated;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FAVORITE_LOCATIONS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // Ignore
  }

  return {
    isFavorite: !exists,
    favorites: updated
  };
}

export interface KeyboardAwarePanelMetricsInput {
  innerHeight: number;
  visualViewportHeight?: number;
  visualViewportOffsetTop?: number;
  keyboardInsetPx?: number;
  anchorTopPx: number;
  anchorBottomPx?: number;
  safeAreaBottomPx?: number;
  headerHeightPx?: number;
}

export interface KeyboardAwarePanelMetrics {
  effectiveViewportBottom: number;
  availableBelowPx: number;
  availableAbovePx: number;
  dropDirection: 'down' | 'up';
  panelMaxHeightPx: number;
  listMaxHeightPx: number;
  isCompactKeyboardViewport: boolean;
}

/**
 * Pure calculation of Keyboard-Aware Search Panel positioning & dynamic height.
 * Guarantees that the Search Panel never clips below the Android soft keyboard
 * or outside the visible viewport.
 */
export function calculateKeyboardAwarePanelMetrics(
  input: KeyboardAwarePanelMetricsInput
): KeyboardAwarePanelMetrics {
  const innerH = Math.max(240, input.innerHeight || 800);
  const vvH = input.visualViewportHeight && input.visualViewportHeight > 0
    ? input.visualViewportHeight
    : innerH;
  const vvTop = Math.max(0, input.visualViewportOffsetTop || 0);
  const kbInset = Math.max(0, input.keyboardInsetPx || 0);
  const safeBottom = Math.max(6, input.safeAreaBottomPx ?? 10);
  const headerH = Math.max(52, input.headerHeightPx ?? 58);

  // Effective bottom edge of the visible screen above the soft keyboard
  const effectiveViewportBottom = Math.min(innerH - kbInset, vvTop + vvH);
  const visibleHeight = effectiveViewportBottom - vvTop;
  const isCompactKeyboardViewport =
    visibleHeight < 540 || innerH - effectiveViewportBottom > 120;

  const anchorTop = Math.max(headerH, input.anchorTopPx);
  const anchorBottom = input.anchorBottomPx ?? anchorTop;

  const availableBelowPx = Math.floor(effectiveViewportBottom - anchorBottom - safeBottom - 6);
  const availableAbovePx = Math.floor(anchorTop - (vvTop + headerH + 8));

  let dropDirection: 'down' | 'up' = 'down';
  let rawMaxHeight = availableBelowPx;

  if (availableBelowPx < 160 && availableAbovePx > availableBelowPx && availableAbovePx >= 150) {
    dropDirection = 'up';
    rawMaxHeight = availableAbovePx;
  }

  // Clamp panel height so it never overflows the visible area above the keyboard
  const maxAllowed = Math.max(150, Math.min(440, rawMaxHeight));
  const panelMaxHeightPx = Math.max(150, Math.min(maxAllowed, visibleHeight - headerH - 24));
  // Fixed header + tabs inside panel take ~76px
  const listMaxHeightPx = Math.max(96, panelMaxHeightPx - 78);

  return {
    effectiveViewportBottom,
    availableBelowPx,
    availableAbovePx,
    dropDirection,
    panelMaxHeightPx,
    listMaxHeightPx,
    isCompactKeyboardViewport
  };
}

