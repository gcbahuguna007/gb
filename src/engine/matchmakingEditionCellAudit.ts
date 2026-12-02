/**
 * An exhaustive, reproducible CELL COMPARISON of the app's Ashtakoota
 * scoring conventions against two published transcriptions of scanned books.
 *
 * IMPORTANT EVIDENCE LIMIT: the source's published transcription is not a
 * direct re-reading of all cells in the original photographic plates. The
 * plates contain degraded OCR, and we have independently checked only the
 * explicitly listed legible worked examples and textual classification rules.
 * Do not label this dataset primary-image-verified or silently replace the
 * customer's selected convention with values transcribed from another edition.
 *
 * Source of edition-specific transcriptions:
 * https://thetelugucalendar.com/marriage-matching/method/
 * Referenced scanned editions:
 * https://archive.org/details/muhurta-chintamani-kedar-datt-joshi_202501
 * https://archive.org/details/wg987
 * Legible primary text independently cross-checked:
 * https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/476
 * https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/477
 * https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/478
 * https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/481
 */

import {
  GANA_MATRIX, getVashyaCategoryFromLongitude, NAKSHATRA_YONI, PLANET_MAITRI,
  VASHYA_MATRIX, YONI_COMPATIBILITY_MATRIX, YONI_LIST,
  type GanaType
} from './matchmakingEngine.ts';

export type EditionId = 'muhurta-chintamani-joshi' | 'bharatiya-jyotish-nemichandra';
export type MatchingAuditKoota = 'Varna' | 'Vashya' | 'Tara' | 'Yoni' | 'Graha Maitri' | 'Gana' | 'Bhakoot' | 'Nadi';
export type CellEvidence = 'scan-linked-secondary-transcription';

export const EDITION_TRANSCRIPTION_SOURCES = {
  'muhurta-chintamani-joshi': {
    title: 'मुहूर्तचिन्तामणि, पीयूषधारा और केदारदत्त जोशी टीका (संस्करणीय अंक-सारणी)',
    scannedOriginalUrl: 'https://archive.org/details/muhurta-chintamani-kedar-datt-joshi_202501',
    transcriptionUrl: 'https://thetelugucalendar.com/marriage-matching/method/',
    caveat: 'प्रकाशित द्वितीयक लिप्यंतरण; मूल चित्र की हर कोशिका स्वतंत्र रूप से पठित नहीं।'
  },
  'bharatiya-jyotish-nemichandra': {
    title: 'नेमीचन्द्र शास्त्री, भारतीय ज्योतिष, भारतीय ज्ञानपीठ 1970 (अंक-सारणी)',
    scannedOriginalUrl: 'https://archive.org/details/wg987',
    transcriptionUrl: 'https://thetelugucalendar.com/marriage-matching/method/',
    caveat: '1970 अंक-सारणी का प्रकाशित लिप्यंतरण; 1981 मुद्रण के पठनीय उदाहरण कुछ बिंदुओं की पुष्टि करते हैं, पूरे चार्ट की नहीं।'
  }
} as const;

/** All matrices below have BRIDE in rows and GROOM in columns. */
const VASHYA_MCJOSHI = [
  [2, 0.5, 0.5, 1],
  [0.5, 2, 2, 2],
  [0.5, 2, 2, 2],
  [1, 2, 2, 2]
] as const; // Dvipada, Chatushpada, Jalachara, Keeta

const VASHYA_NEMICHANDRA = [
  [2, 1, 1, 0.5, 2],
  [1, 2, 1, 0, 1],
  [1, 1, 2, 0, 1],
  [0, 0, 0, 2, 1],
  [1, 1, 1, 1, 2]
] as const; // Chatushpada, Keeta (Cancer), Sarpa (Scorpio), Dvipada, Jalachara

const VASHYA_MCJOSHI_NAMES = ['Dvipada', 'Chatushpada', 'Jalachara', 'Keeta'] as const;
const VASHYA_NEMICHANDRA_NAMES = ['Chatushpada', 'Keeta', 'Sarpa', 'Dvipada', 'Jalachara'] as const;

/** MC/Joshi Yoni, editorially amended in the cited transcription. */
const YONI_MCJOSHI: readonly (readonly number[])[] = [
  [4, 2, 3, 2, 2, 3, 3, 3, 0, 1, 3, 2, 2, 1],
  [2, 4, 3, 2, 2, 3, 3, 3, 3, 2, 2, 2, 2, 0],
  [3, 3, 4, 3, 2, 3, 1, 3, 3, 1, 3, 0, 3, 1],
  [2, 2, 3, 4, 2, 2, 1, 1, 2, 2, 2, 2, 0, 2],
  [2, 2, 2, 2, 4, 1, 1, 2, 2, 1, 0, 2, 2, 1],
  [2, 2, 3, 2, 1, 4, 0, 2, 2, 1, 2, 2, 2, 2],
  [2, 2, 2, 1, 1, 0, 4, 2, 2, 2, 2, 2, 2, 1],
  [3, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 3, 1],
  [0, 3, 3, 2, 2, 2, 2, 3, 4, 1, 2, 2, 2, 3],
  [1, 2, 1, 2, 1, 1, 2, 0, 1, 4, 2, 1, 2, 2],
  [3, 2, 3, 2, 0, 2, 2, 3, 2, 1, 4, 2, 2, 2],
  [2, 3, 0, 2, 2, 2, 2, 2, 2, 1, 2, 4, 2, 3],
  [2, 2, 3, 0, 2, 2, 2, 3, 2, 2, 2, 2, 4, 2],
  [1, 0, 1, 2, 1, 2, 1, 1, 3, 2, 2, 2, 2, 4]
];

/** Alternate superscript readings explicitly supplied by the transcription. */
const YONI_NEMICHANDRA_OVERRIDES: Readonly<Record<number, Readonly<Record<number, number>>>> = {
  1: { 9: 1, 10: 3 },
  2: { 3: 2, 6: 3, 12: 2 },
  3: { 2: 2, 5: 1, 7: 2, 11: 1 },
  4: { 6: 2, 9: 2, 13: 2 },
  5: { 0: 3, 1: 3, 3: 1, 7: 3, 8: 3, 9: 2, 10: 3 },
  6: { 0: 3, 1: 3, 2: 3, 4: 2, 7: 3, 8: 3, 10: 3, 12: 1 },
  7: { 1: 3, 3: 2, 5: 3, 6: 3, 12: 2 },
  8: { 5: 3, 6: 3, 10: 1, 13: 1 },
  9: { 1: 1, 4: 2, 5: 2, 10: 1, 11: 2, 13: 1 },
  10: { 1: 3, 5: 3, 8: 3, 13: 3 },
  11: { 1: 2, 3: 1, 9: 2, 13: 2 },
  12: { 2: 2, 6: 1, 7: 2 },
  13: { 4: 2, 6: 2, 8: 1, 10: 1 }
};

const YONI_NEMICHANDRA = YONI_MCJOSHI.map((row, bride) =>
  row.map((value, groom) => YONI_NEMICHANDRA_OVERRIDES[bride]?.[groom] ?? value)
);

/** In the MC transcription these are EDITORIAL corrections, not literal print. */
const MC_YONI_EDITORIAL_CELLS = new Set(['0:8', '8:0', '12:11']);

const GRAHA_ORDER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const;
const GRAHA_SOURCE = [
  [5, 5, 5, 4, 5, 0, 0],
  [5, 5, 4, 1, 4, 0.5, 0.5],
  [5, 4, 5, 0.5, 5, 3, 0.5],
  [4, 1, 0.5, 5, 0.5, 5, 4],
  [5, 4, 5, 0.5, 5, 0.5, 3],
  [0, 0.5, 3, 5, 0.5, 5, 5],
  [0, 0.5, 0.5, 4, 3, 5, 5]
] as const;
const GANA_ORDER: readonly GanaType[] = ['Deva', 'Manushya', 'Rakshasa'];
const GANA_SOURCE = [
  [6, 5, 1],
  [6, 6, 0],
  [0, 0, 6]
] as const;
const VARNA_SOURCE = [
  [1, 0, 0, 0],
  [1, 1, 0, 0],
  [1, 1, 1, 0],
  [1, 1, 1, 1]
] as const;

const ZODIAC_ENGLISH = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const VASHYA_HALF_SIGNS = ZODIAC_ENGLISH.flatMap(sign => [`${sign} (0–15°)`, `${sign} (15–30°)`]);
const TARA_ORDER = Array.from({ length: 9 }, (_, i) => String(i + 1));
const VARNA_ORDER = ['Brahmin', 'Kshatriya', 'Vaishya', 'Shudra'];
const NADI_ORDER = ['Adi', 'Madhya', 'Antya'];
const YONI_ORDER = YONI_LIST.map(y => y.animal);

/** 24 half-sign categories also capture the traditional Sagittarius/Capricorn split. */
function vashyaMcCategory(halfSignIndex: number): number {
  const sign = Math.floor(halfSignIndex / 2);
  if ([2, 5, 6].includes(sign)) return 0; // Dvipada
  if ([0, 1, 4, 8].includes(sign)) return 1; // Chatushpada
  if ([3, 9, 10, 11].includes(sign)) return 2; // Jalachara
  return 3; // Keeta (Scorpio)
}

function vashyaNemichandraCategory(halfSignIndex: number): number {
  const sign = Math.floor(halfSignIndex / 2);
  const latterHalf = halfSignIndex % 2 === 1;
  if ([0, 1, 4].includes(sign) || (sign === 8 && latterHalf) || (sign === 9 && !latterHalf)) return 0;
  if (sign === 3) return 1; // Keeta (Cancer); 1981 primary text confirms
  if (sign === 7) return 2; // Sarpa (Scorpio); 1981 primary text confirms
  if ([2, 5, 6].includes(sign) || (sign === 8 && !latterHalf)) return 3;
  return 4;
}

export const NEMICHANDRA_1981_PRIMARY_VASHYA_CLASSIFICATION = {
  sourceUrl: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/476',
  evidenceKind: 'readable-primary-text-sign-classification-not-numeric-point-chart',
  notesHindi: 'कर्क = कीट, वृश्चिक = सर्प, सिंह = चतुष्पद; धनु/मकर के 15° पर वर्ग-विभाजन।'
} as const;

/** Primary 1981 p. 478 states these seven ENMITY pairings in readable prose.
 * This verifies the animal relationships, not every 0–4 numeric cell. */
export const NEMICHANDRA_1981_PRIMARY_YONI_ENMITY = {
  sourceUrl: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/478',
  evidenceKind: 'readable-primary-text-enmity-pairs-not-full-numeric-point-chart',
  swornEnemyPairs: [
    ['Cow', 'Tiger'],
    ['Buffalo', 'Horse'],
    ['Dog', 'Deer'],
    ['Lion', 'Elephant'],
    ['Monkey', 'Sheep'],
    ['Rat', 'Cat'],
    ['Mongoose', 'Serpent']
  ]
} as const;

/** Future edition activation must fail closed until EVERY original cell is checked. */
export const NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES = {
  'muhurta-chintamani-joshi': {
    vashya: { directPrimaryCellsRead: 0, totalOriginalCells: 16, verified: false },
    yoni: { directPrimaryCellsRead: 0, totalOriginalCells: 196, verified: false }
  },
  'bharatiya-jyotish-nemichandra': {
    // One readable 1981 worked example, not a direct reading of 1970's 5x5 plate.
    vashya: { directPrimaryCellsRead: 0, totalOriginalCells: 25, verified: false },
    yoni: { directPrimaryCellsRead: 0, totalOriginalCells: 196, verified: false }
  }
} as const;

export function isEditionDirectlyCertifiedForMatching(edition: EditionId): boolean {
  const gate = NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES[edition];
  return gate.vashya.verified && gate.yoni.verified &&
    Number(gate.vashya.directPrimaryCellsRead) === gate.vashya.totalOriginalCells &&
    Number(gate.yoni.directPrimaryCellsRead) === gate.yoni.totalOriginalCells;
}

/** Primary-text-supported category assignments (1981 edition), not score verification. */
export function getEditionVashyaClass(edition: EditionId, longitude: number): string {
  if (!Number.isFinite(longitude)) throw new RangeError('वश्य-अंश अंक नहीं है।');
  const normalized = ((longitude % 360) + 360) % 360;
  const halfSignIndex = Math.floor(normalized / 15);
  return edition === 'bharatiya-jyotish-nemichandra'
    ? VASHYA_NEMICHANDRA_NAMES[vashyaNemichandraCategory(halfSignIndex)]
    : VASHYA_MCJOSHI_NAMES[vashyaMcCategory(halfSignIndex)];
}

export interface DisputedKootaEditionComparison {
  koota: 'Vashya' | 'Yoni';
  currentAppScore: number;
  sourceTranscriptionScores: Record<EditionId, number>;
  brideClassification: Record<EditionId, string>;
  groomClassification: Record<EditionId, string>;
  matchesBothSources: boolean;
  evidence: CellEvidence;
}

/** Read-only values for a real pair. Never changes the active 36-guna score. */
export function getDisputedKootaEditionComparisons(groomMoonLongitude: number, brideMoonLongitude: number):
  readonly DisputedKootaEditionComparison[] {
  if (!Number.isFinite(groomMoonLongitude) || !Number.isFinite(brideMoonLongitude)) {
    throw new RangeError('अंक-सारणी तुलना हेतु दोनों चन्द्र देशांतर आवश्यक हैं।');
  }
  const gNorm = ((groomMoonLongitude % 360) + 360) % 360;
  const bNorm = ((brideMoonLongitude % 360) + 360) % 360;
  const gHalf = Math.floor(gNorm / 15), bHalf = Math.floor(bNorm / 15);
  const gCode = getVashyaCategoryFromLongitude(gNorm).code;
  const bCode = getVashyaCategoryFromLongitude(bNorm).code;
  const currentVashya = VASHYA_MATRIX[gCode][bCode];
  const mcVashya = VASHYA_MCJOSHI[vashyaMcCategory(bHalf)][vashyaMcCategory(gHalf)];
  const nemVashya = VASHYA_NEMICHANDRA[vashyaNemichandraCategory(bHalf)][vashyaNemichandraCategory(gHalf)];
  const sourceScores = (mc: number, nem: number): Record<EditionId, number> => ({
    'muhurta-chintamani-joshi': mc, 'bharatiya-jyotish-nemichandra': nem
  });
  const named = (bride: string, groom: string): Record<EditionId, string> => ({
    'muhurta-chintamani-joshi': bride, 'bharatiya-jyotish-nemichandra': groom
  });
  const gYoniIndex = Math.min(26, Math.floor(gNorm / (360 / 27)));
  const bYoniIndex = Math.min(26, Math.floor(bNorm / (360 / 27)));
  const gYoni = NAKSHATRA_YONI[gYoniIndex].index;
  const bYoni = NAKSHATRA_YONI[bYoniIndex].index;
  const currentYoni = YONI_COMPATIBILITY_MATRIX[gYoni][bYoni];
  const mcYoni = YONI_MCJOSHI[bYoni][gYoni];
  const nemYoni = YONI_NEMICHANDRA[bYoni][gYoni];
  return [
    {
      koota: 'Vashya', currentAppScore: currentVashya,
      sourceTranscriptionScores: sourceScores(mcVashya, nemVashya),
      brideClassification: named(getEditionVashyaClass('muhurta-chintamani-joshi', bNorm), getEditionVashyaClass('bharatiya-jyotish-nemichandra', bNorm)),
      groomClassification: named(getEditionVashyaClass('muhurta-chintamani-joshi', gNorm), getEditionVashyaClass('bharatiya-jyotish-nemichandra', gNorm)),
      matchesBothSources: currentVashya === mcVashya && currentVashya === nemVashya,
      evidence: 'scan-linked-secondary-transcription'
    },
    {
      koota: 'Yoni', currentAppScore: currentYoni,
      sourceTranscriptionScores: sourceScores(mcYoni, nemYoni),
      brideClassification: named(YONI_LIST[bYoni].animal, YONI_LIST[bYoni].animal),
      groomClassification: named(YONI_LIST[gYoni].animal, YONI_LIST[gYoni].animal),
      matchesBothSources: currentYoni === mcYoni && currentYoni === nemYoni,
      evidence: 'scan-linked-secondary-transcription'
    }
  ];
}

export interface EditionCellComparison {
  edition: EditionId;
  koota: MatchingAuditKoota;
  brideKey: string;
  groomKey: string;
  appScore: number;
  transcribedScore: number;
  matches: boolean;
  evidence: CellEvidence;
  note?: string;
}

function appMaitri(groom: string, bride: string): number {
  if (groom === bride) return 5;
  const a = PLANET_MAITRI[groom]?.[bride] ?? 'Neutral';
  const b = PLANET_MAITRI[bride]?.[groom] ?? 'Neutral';
  if (a === 'Friend' && b === 'Friend') return 5;
  if ((a === 'Friend' && b === 'Neutral') || (b === 'Friend' && a === 'Neutral')) return 4;
  if (a === 'Neutral' && b === 'Neutral') return 3;
  if ((a === 'Friend' && b === 'Enemy') || (b === 'Friend' && a === 'Enemy')) return 1;
  if ((a === 'Neutral' && b === 'Enemy') || (b === 'Neutral' && a === 'Enemy')) return 0.5;
  return 0;
}

/** All 8 kootas, all category-pair cells, separately for each cited edition. */
export function auditMatchmakingEditionCells(): EditionCellComparison[] {
  const comparisons: EditionCellComparison[] = [];
  const add = (edition: EditionId, koota: MatchingAuditKoota, brideKey: string, groomKey: string,
    appScore: number, transcribedScore: number, note?: string) => {
    comparisons.push({ edition, koota, brideKey, groomKey, appScore, transcribedScore,
      matches: appScore === transcribedScore, evidence: 'scan-linked-secondary-transcription', ...(note ? { note } : {}) });
  };
  for (const edition of Object.keys(EDITION_TRANSCRIPTION_SOURCES) as EditionId[]) {
    // Varna: groom rank >= bride rank; order high to low.
    for (let b = 0; b < 4; b++) for (let g = 0; g < 4; g++) {
      add(edition, 'Varna', VARNA_ORDER[b], VARNA_ORDER[g], Number(g <= b), VARNA_SOURCE[b][g]);
    }
    // The two editions do not share a Vashya category system; map both by Moon sign/degree.
    for (let b = 0; b < 24; b++) for (let g = 0; g < 24; g++) {
      const bCode = getVashyaCategoryFromLongitude(Math.floor(b / 2) * 30 + (b % 2) * 15 + 7.5).code;
      const gCode = getVashyaCategoryFromLongitude(Math.floor(g / 2) * 30 + (g % 2) * 15 + 7.5).code;
      const sourceScore = edition === 'muhurta-chintamani-joshi'
        ? VASHYA_MCJOSHI[vashyaMcCategory(b)][vashyaMcCategory(g)]
        : VASHYA_NEMICHANDRA[vashyaNemichandraCategory(b)][vashyaNemichandraCategory(g)];
      add(edition, 'Vashya', VASHYA_HALF_SIGNS[b], VASHYA_HALF_SIGNS[g],
        VASHYA_MATRIX[gCode][bCode], sourceScore,
        'अलग वश्य-वर्गीकरण: कुल राशियों के 24 अर्धांश लेकर तुलना; मूल-पट्टिका का पूर्ण चित्र-पठन अप्रमाणित।');
    }
    // Tara: nine possible tara classes in each direction (theoretical 9×9 score grid).
    for (let b = 0; b < 9; b++) for (let g = 0; g < 9; g++) {
      const score = (t: number) => [2, 4, 6, 8, 9, 1].includes(t) ? 1.5 : 0;
      const app = score(b + 1) + score(g + 1);
      add(edition, 'Tara', TARA_ORDER[b], TARA_ORDER[g], app, app,
        '9×9 सूत्र-आधारित अंक-सारणी; सभी दिशा-युग्म वास्तविक नक्षत्र-जोड़ी से बन सकें, यह आवश्यक नहीं।');
    }
    // Yoni: original scores are bride-rows / groom-columns, app is groom-row / bride-column.
    for (let b = 0; b < 14; b++) for (let g = 0; g < 14; g++) {
      const sourceScore = edition === 'muhurta-chintamani-joshi' ? YONI_MCJOSHI[b][g] : YONI_NEMICHANDRA[b][g];
      const editorial = edition === 'muhurta-chintamani-joshi' && MC_YONI_EDITORIAL_CELLS.has(`${b}:${g}`);
      add(edition, 'Yoni', YONI_ORDER[b], YONI_ORDER[g], YONI_COMPATIBILITY_MATRIX[g][b], sourceScore,
        editorial ? 'स्रोत-लिप्यंतरण में संपादकीय संशोधन; मूल प्रिंट के अक्षरशः अंक नहीं।' : undefined);
    }
    for (let b = 0; b < 7; b++) for (let g = 0; g < 7; g++) {
      add(edition, 'Graha Maitri', GRAHA_ORDER[b], GRAHA_ORDER[g],
        appMaitri(GRAHA_ORDER[g], GRAHA_ORDER[b]), GRAHA_SOURCE[b][g]);
    }
    for (let b = 0; b < 3; b++) for (let g = 0; g < 3; g++) {
      add(edition, 'Gana', GANA_ORDER[b], GANA_ORDER[g],
        GANA_MATRIX[GANA_ORDER[g]][GANA_ORDER[b]], GANA_SOURCE[b][g]);
    }
    for (let b = 0; b < 12; b++) for (let g = 0; g < 12; g++) {
      const distance = ((b - g + 12) % 12) + 1;
      const score = [2, 5, 6, 8, 9, 12].includes(distance) ? 0 : 7;
      add(edition, 'Bhakoot', ZODIAC_ENGLISH[b], ZODIAC_ENGLISH[g], score, score,
        'राशि-दूरी से निर्मित 12×12 नियम, परिहार के वैकल्पिक अंक शामिल नहीं।');
    }
    for (let b = 0; b < 3; b++) for (let g = 0; g < 3; g++) {
      const score = b === g ? 0 : 8;
      add(edition, 'Nadi', NADI_ORDER[b], NADI_ORDER[g], score, score,
        'मूल 3×3 स्कोर, नाड़ी-दोष के शर्तसापेक्ष परिहार से अलग।');
    }
  }
  return comparisons;
}

export function summarizeEditionCellAudit(cells = auditMatchmakingEditionCells()) {
  const summary = [] as { edition: EditionId; koota: MatchingAuditKoota; total: number; matching: number; differing: number; secondaryEvidence: number }[];
  for (const edition of Object.keys(EDITION_TRANSCRIPTION_SOURCES) as EditionId[]) {
    for (const koota of ['Varna', 'Vashya', 'Tara', 'Yoni', 'Graha Maitri', 'Gana', 'Bhakoot', 'Nadi'] as MatchingAuditKoota[]) {
      const rows = cells.filter(x => x.edition === edition && x.koota === koota);
      summary.push({ edition, koota, total: rows.length, matching: rows.filter(x => x.matches).length,
        differing: rows.filter(x => !x.matches).length, secondaryEvidence: rows.length });
    }
  }
  return summary;
}

export const INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES = [
  {
    id: '1981-varna-pisces-groom-taurus-bride', koota: 'Varna' as const,
    url: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/476',
    bride: 'Taurus (Vaishya)', groom: 'Pisces (Brahmin)', points: 1,
    note: 'स्वतंत्र पठनीय 1981 पाठ-उदाहरण; 1970 मूल तालिका की हर कोशिका का प्रमाण नहीं।'
  },
  {
    id: '1981-vashya-taurus-groom-pisces-bride', koota: 'Vashya' as const,
    url: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/477',
    bride: 'Taurus (Chatushpada)', groom: 'Pisces (Jalachara)', points: 2,
    note: 'मुद्रित उदाहरण में पाठ-नाम भिन्न संदर्भ में हैं; स्पष्ट दो अंकों की पुष्टि।'
  },
  {
    id: '1981-gana-revati-groom-krittika-bride', koota: 'Gana' as const,
    url: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/481',
    bride: 'Krittika (Rakshasa)', groom: 'Revati (Deva)', points: 0,
    note: '1981 पठनीय प्राथमिक स्रोत: गण की दिशा-पहचान सहित 0 अंक।'
  },
  {
    id: '1981-nadi-krittika-revati', koota: 'Nadi' as const,
    url: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/482',
    bride: 'Krittika (Antya)', groom: 'Revati (Antya)', points: 0,
    note: '1981 पठनीय प्राथमिक स्रोत: एक नाड़ी 0 अंक।'
  }
] as const;
