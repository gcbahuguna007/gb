/**
 * Vedic Cosmic Chronology & Yuga Cycle Calculation Engine
 * High-precision BigInt arithmetic for traditional Hindu cosmic chronology (Sūrya Siddhānta & Purāṇic standards).
 */

export interface ManuInfo {
  index: number; // 1 to 14
  name: string;
  hindiName: string;
  sanskritName: string;
  isCurrent: boolean;
  status: 'Completed' | 'Running' | 'Upcoming';
  statusHindi: string;
  descriptionHindi: string;
}

export interface YugaCycleBreakdown {
  // Constants (in human solar years)
  kaliYugaDuration: bigint;
  dvaparaYugaDuration: bigint;
  tretaYugaDuration: bigint;
  satyaYugaDuration: bigint;
  mahayugaDuration: bigint;
  manvantaraDuration: bigint;
  sandhiDuration: bigint;
  kalpaDuration: bigint;
  brahmaDayDuration: bigint;
  brahmaYearDuration: bigint;
  brahmaLifespanDuration: bigint;

  // Current Cosmic Coordinates
  currentBrahmaYear: number;
  currentParardha: number; // 1st or 2nd (50 years per Parardha)
  currentKalpaName: string;
  currentKalpaHindi: string;
  currentManu: ManuInfo;
  currentMahayugaNumber: number; // 28th
  currentYugaName: string;
  currentYugaHindi: string;

  // Exact Elapsed Calculations (BigInt)
  kaliYugaElapsedYears: bigint;
  kaliYugaRemainingYears: bigint;

  kalpaElapsedYears: bigint;
  kalpaRemainingYears: bigint;

  brahmaLifespanElapsedYears: bigint;
  brahmaLifespanRemainingYears: bigint;

  // Completed counts
  completedManus: number;
  completedMahayugasInCurrentManu: number;
  completedYugasInCurrentMahayuga: {
    satya: boolean;
    treta: boolean;
    dvapara: boolean;
    kali: boolean;
  };

  all14Manus: ManuInfo[];
  stepByStepFormulasHindi: {
    title: string;
    formula: string;
    calculation: string;
    result: string;
  }[];
}

// 1 Divine Year (Deva Varsha) = 360 Human Years
const DEVA_YEAR_IN_HUMAN_YEARS = 360n;

// Yuga Durations in Human Solar Years (Surya Siddhanta)
// Satya: 4,800 divine years = 1,728,000 human years
// Treta: 3,600 divine years = 1,296,000 human years
// Dvapara: 2,400 divine years = 864,000 human years
// Kali: 1,200 divine years = 432,000 human years
export const KALI_YUGA_YEARS = 432000n;
export const DVAPARA_YUGA_YEARS = 864000n;
export const TRETA_YUGA_YEARS = 1296000n;
export const SATYA_YUGA_YEARS = 1728000n;
export const MAHAYUGA_YEARS = 4320000n; // 1,728,000 + 1,296,000 + 864,000 + 432,000

// 1 Manvantara = 71 Mahayugas = 306,720,000 human years
export const MANVANTARA_MAHAYUGAS = 71n;
export const MANVANTARA_YEARS = 306720000n;

// Sandhi period between Manvantaras = duration of 1 Satya Yuga = 1,728,000 years
// There are 15 Sandhis in a Kalpa (one preceding the 1st Manu, and 14 following each Manu)
export const SANDHI_YEARS = SATYA_YUGA_YEARS; // 1,728,000n

// 1 Kalpa (Day of Brahma) = 14 Manvantaras + 15 Sandhis = 1,000 Mahayugas = 4,320,000,000 human years
export const KALPA_YEARS = 4320000000n; // 4.32 Billion human years
export const BRAHMA_DAY_NIGHT_YEARS = 8640000000n; // Day + Night = 2 Kalpas

// 1 Brahma Year = 360 Brahma Days & Nights = 3,110,400,000,000 human years
export const BRAHMA_YEAR_YEARS = 3110400000000n;

// Brahma's Full Lifespan = 100 Brahma Years = 311,040,000,000,000 human years (311.04 Trillion)
export const BRAHMA_LIFESPAN_YEARS = 311040000000000n;

export const MANU_LIST: { name: string; hindi: string; sanskrit: string; descHindi: string }[] = [
  { name: 'Svayambhuva', hindi: 'स्वायम्भुव मनु', sanskrit: 'स्वायम्भुव', descHindi: 'ब्रह्मा जी के मानस पुत्र, प्रथम मनु जिन्होंने मनुस्मृति का विधान किया।' },
  { name: 'Svarochisha', hindi: 'स्वारोचिष मनु', sanskrit: 'स्वारोचिष', descHindi: 'अग्निदेव के तेज से उत्पन्न द्वितीय मनु।' },
  { name: 'Uttama', hindi: 'उत्तम मनु', sanskrit: 'उत्तम', descHindi: 'प्रियव्रत के पुत्र, तृतीय मनु।' },
  { name: 'Tamasa', hindi: 'तामस मनु', sanskrit: 'तामस', descHindi: 'उत्तम मनु के भ्राता, चतुर्थ मनु।' },
  { name: 'Raivata', hindi: 'रैवत मनु', sanskrit: 'रैवत', descHindi: 'पंचम मनु, जिनके काल में शुभ्र नामक अवतार हुआ था।' },
  { name: 'Chakshusha', hindi: 'चाक्षुष मनु', sanskrit: 'चाक्षुष', descHindi: 'षष्ठ मनु, जिनके काल के अंत में मत्स्य अवतार हुआ था।' },
  { name: 'Vaivasvata (Current)', hindi: 'वैवस्वत मनु (वर्तमान)', sanskrit: 'वैवस्वत', descHindi: 'सूर्यदेव विवस्वान् के पुत्र, वर्तमान सप्तम मन्वन्तर के अधिपति।' },
  { name: 'Savarni', hindi: 'सावर्णि मनु', sanskrit: 'सावर्णि', descHindi: 'आगामी अष्टम मनु, सूर्य और छाया के पुत्र।' },
  { name: 'Daksha-savarni', hindi: 'दक्ष-सावर्णि मनु', sanskrit: 'दक्षसावर्णि', descHindi: 'नवम भावी मनु, वरुण के अंश से प्रादुर्भूत।' },
  { name: 'Brahma-savarni', hindi: 'ब्रह्म-सावर्णि मनु', sanskrit: 'ब्रह्मसावर्णि', descHindi: 'दशम भावी मनु, उपश्लोक के पुत्र।' },
  { name: 'Dharma-savarni', hindi: 'धर्म-सावर्णि मनु', sanskrit: 'धर्मसावर्णि', descHindi: 'एकादश भावी मनु।' },
  { name: 'Rudra-savarni', hindi: 'रुद्र-सावर्णि मनु', sanskrit: 'रुद्रसावर्णि', descHindi: 'द्वादश भावी मनु।' },
  { name: 'Deva-savarni', hindi: 'देव-सावर्णि मनु', sanskrit: 'देवसावर्णि', descHindi: 'त्रयोदश भावी मनु।' },
  { name: 'Indra-savarni', hindi: 'इन्द्र-सावर्णि मनु', sanskrit: 'इन्द्रसावर्णि', descHindi: 'चतुर्दश अन्तिम भावी मनु।' }
];

/**
 * Calculates Vedic Cosmic Chronology for any Gregorian date (defaults to current time).
 * Kali Yuga began on Feb 18, 3102 BCE at midnight Ujjain meridian (Julian Day 588465.5).
 */
export function calculateVedicCosmicTime(date: Date | string = new Date()): YugaCycleBreakdown {
  let currentYear: number;
  if (typeof date === 'string') {
    const trimmed = date.trim();
    if (!trimmed) {
      currentYear = new Date().getFullYear();
    } else {
      const yearPart = parseInt(trimmed.split('-')[0], 10);
      if (!Number.isFinite(yearPart)) {
        throw new Error(`Invalid date argument for calculateVedicCosmicTime: "${date}"`);
      }
      currentYear = yearPart;
    }
  } else if (date instanceof Date) {
    if (!Number.isFinite(date.getTime())) {
      throw new Error('Invalid Date object passed to calculateVedicCosmicTime.');
    }
    currentYear = date.getFullYear();
  } else {
    currentYear = new Date().getFullYear();
  }

  // Kali Yuga started in 3102 BCE.
  // In year 2026 CE: Elapsed Kali Yuga = 3102 + 2026 - 1 = 5,127 solar years (approx based on Chaitra Shukla Pratipada)
  const kaliStartBCE = 3102;
  const safeYear = Math.trunc(Number.isFinite(currentYear) ? currentYear : new Date().getFullYear());
  const kaliElapsedYearsNumber = safeYear >= 0
    ? kaliStartBCE + safeYear - 1
    : kaliStartBCE - Math.abs(safeYear);
  const kaliYugaElapsedYears = BigInt(kaliElapsedYearsNumber);
  const kaliYugaRemainingYears = KALI_YUGA_YEARS - kaliYugaElapsedYears;

  // Elapsed in current Kalpa (Shveta-Varaha Kalpa):
  // Formula according to Surya Siddhanta (Madhyamadhikara):
  // 1. Initial Kalpa Sandhi = 1 Satya Yuga duration = 1,728,000 years
  // 2. 6 Completed Manvantaras = 6 * (71 Mahayugas) = 6 * 306,720,000 = 1,840,320,000 years
  // 3. 6 Sandhis following each of the 6 completed Manvantaras = 6 * 1,728,000 = 10,368,000 years
  // 4. In current 7th Vaivasvata Manvantara:
  //    27 completed Mahayugas = 27 * 4,320,000 = 116,640,000 years
  // 5. In current 28th Mahayuga:
  //    Completed Satya Yuga = 1,728,000 years
  //    Completed Treta Yuga = 1,296,000 years
  //    Completed Dvapara Yuga = 864,000 years
  //    Total completed in 28th Mahayuga = 3,888,000 years
  // 6. Elapsed Kali Yuga in current 28th Mahayuga = ~5,127 years
  // Total Kalpa Elapsed = 1,728,000 + 1,840,320,000 + 10,368,000 + 116,640,000 + 3,888,000 + 5,127
  //                     = 1,972,949,127 solar years (~1.9729 Billion years)

  const initialSandhi = SANDHI_YEARS;
  const completed6Manus = 6n * MANVANTARA_YEARS;
  const completed6Sandhis = 6n * SANDHI_YEARS;
  const completed27Mahayugas = 27n * MAHAYUGA_YEARS;
  const completed3YugasIn28th = SATYA_YUGA_YEARS + TRETA_YUGA_YEARS + DVAPARA_YUGA_YEARS;

  const kalpaElapsedYears = initialSandhi + completed6Manus + completed6Sandhis + completed27Mahayugas + completed3YugasIn28th + kaliYugaElapsedYears;
  const kalpaRemainingYears = KALPA_YEARS - kalpaElapsedYears;

  // Brahma's Lifespan Calculation:
  // Current Brahma is in His 51st year (Shvetavaraha Kalpa is the first day of the 51st year).
  // First 50 years of Brahma are completed (1st Parardha):
  // 50 * 360 Brahma days & nights
  // 1st Parardha = 50 * BRAHMA_YEAR_YEARS = 155,520,000,000,000 human years
  // In 51st year: Today is the 1st Day of Brahma (Day elapsed = Kalpa elapsed)
  const firstParardhaYears = 50n * BRAHMA_YEAR_YEARS;
  const brahmaLifespanElapsedYears = firstParardhaYears + kalpaElapsedYears;
  const brahmaLifespanRemainingYears = BRAHMA_LIFESPAN_YEARS - brahmaLifespanElapsedYears;

  const all14Manus: ManuInfo[] = MANU_LIST.map((m, idx) => {
    const num = idx + 1;
    let status: ManuInfo['status'] = 'Upcoming';
    let statusHindi = 'भावी (आगामी)';
    if (num < 7) {
      status = 'Completed';
      statusHindi = 'पूर्ण (व्यतीत)';
    } else if (num === 7) {
      status = 'Running';
      statusHindi = 'वर्तमान (प्रचलित)';
    }
    return {
      index: num,
      name: m.name,
      hindiName: m.hindi,
      sanskritName: m.sanskrit,
      isCurrent: num === 7,
      status,
      statusHindi,
      descriptionHindi: m.descHindi
    };
  });

  const stepByStepFormulasHindi = [
    {
      title: '1. कलियुग की व्यतीत व शेष समयावधि',
      formula: 'कलियुग कुल = 4,32,000 वर्ष | व्यतीत = (3102 ई.पू. + वर्तमान ईस्वी वर्ष)',
      calculation: `कलियुग प्रारंभ = 3102 ई.पू. | व्यतीत वर्ष = ${kaliYugaElapsedYears.toLocaleString('hi-IN')} वर्ष`,
      result: `शेष कलियुग = ${kaliYugaRemainingYears.toLocaleString('hi-IN')} सौर वर्ष`
    },
    {
      title: '2. वर्तमान 28वें महायुग का गणित',
      formula: '1 महायुग = सत्य (17,28,000) + त्रेता (12,96,000) + द्वापर (8,64,000) + कलि (4,32,000) = 43,20,000 वर्ष',
      calculation: `व्यतीत 3 युग (सत्य+त्रेता+द्वापर) = 38,88,000 वर्ष + कलियुग व्यतीत (${kaliYugaElapsedYears.toLocaleString('hi-IN')})`,
      result: `28वें महायुग में व्यतीत = ${(completed3YugasIn28th + kaliYugaElapsedYears).toLocaleString('hi-IN')} वर्ष`
    },
    {
      title: '3. वैवस्वत मन्वन्तर का समय',
      formula: '1 मन्वन्तर = 71 महायुग (30,67,20,000 वर्ष) | वर्तमान = 28वाँ महायुग प्रचलित',
      calculation: `व्यतीत 27 महायुग = 27 × 43,20,000 = 11,66,40,000 वर्ष + 28वें महायुग का व्यतीत भाग`,
      result: `वैवस्वत मन्वन्तर व्यतीत = ${(completed27Mahayugas + completed3YugasIn28th + kaliYugaElapsedYears).toLocaleString('hi-IN')} वर्ष`
    },
    {
      title: '4. श्वेतवाराह कल्प (ब्रह्मा जी का दिन) का कुल व्यतीत समय',
      formula: 'कल्प व्यतीत = आदि सन्धि + 6 मन्वन्तर + 6 सन्धि + 27 महायुग + 3 युग + कलि व्यतीत',
      calculation: `17,28,000 + 1,84,03,20,000 + 1,03,68,000 + 11,66,40,000 + 38,88,000 + ${kaliYugaElapsedYears.toLocaleString('hi-IN')}`,
      result: `सृष्टि का वर्तमान कल्प व्यतीत = ${kalpaElapsedYears.toLocaleString('hi-IN')} वर्ष (~1 अरब 97 करोड़ 29 लाख वर्ष)`
    },
    {
      title: '5. ब्रह्मा जी की कुल आयु एवं द्वितीय परार्ध',
      formula: 'परम आयु = 100 ब्रह्म वर्ष = 311.04 नील (3,11,040 अरब) वर्ष | प्रथम परार्ध (50 वर्ष) समाप्त',
      calculation: `50 वर्ष व्यतीत = 1,55,52,00,00,00,000 वर्ष + 51वें वर्ष का प्रथम श्वेतवाराह कल्प दिन`,
      result: `ब्रह्मा जी की आयु व्यतीत = ${brahmaLifespanElapsedYears.toLocaleString('hi-IN')} वर्ष`
    }
  ];

  return {
    kaliYugaDuration: KALI_YUGA_YEARS,
    dvaparaYugaDuration: DVAPARA_YUGA_YEARS,
    tretaYugaDuration: TRETA_YUGA_YEARS,
    satyaYugaDuration: SATYA_YUGA_YEARS,
    mahayugaDuration: MAHAYUGA_YEARS,
    manvantaraDuration: MANVANTARA_YEARS,
    sandhiDuration: SANDHI_YEARS,
    kalpaDuration: KALPA_YEARS,
    brahmaDayDuration: KALPA_YEARS,
    brahmaYearDuration: BRAHMA_YEAR_YEARS,
    brahmaLifespanDuration: BRAHMA_LIFESPAN_YEARS,

    currentBrahmaYear: 51,
    currentParardha: 2, // In the 2nd Parardha (51st year)
    currentKalpaName: 'Shveta-Varaha Kalpa',
    currentKalpaHindi: 'श्वेतवाराह कल्प (प्रथम दिवस)',
    currentManu: all14Manus[6],
    currentMahayugaNumber: 28,
    currentYugaName: 'Kali Yuga (First Quarter)',
    currentYugaHindi: 'कलियुग (प्रथम चरण)',

    kaliYugaElapsedYears,
    kaliYugaRemainingYears,

    kalpaElapsedYears,
    kalpaRemainingYears,

    brahmaLifespanElapsedYears,
    brahmaLifespanRemainingYears,

    completedManus: 6,
    completedMahayugasInCurrentManu: 27,
    completedYugasInCurrentMahayuga: {
      satya: true,
      treta: true,
      dvapara: true,
      kali: false
    },

    all14Manus,
    stepByStepFormulasHindi
  };
}
