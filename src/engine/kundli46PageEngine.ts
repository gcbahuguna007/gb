/**
 * गणनात्मक जन्मकुंडली रिपोर्ट: पृष्ठ 1–18 के लिए ग्रह, पंचांग,
 * षोडशवर्ग, षड्बल, अष्टकवर्ग, KP तथा दशा की प्रामाणिक गणनाएँ।
 * स्वतः फलादेश, उपाय, रत्न तथा अनुमानित शनि-दशा तिथियाँ शामिल नहीं हैं।
 */

import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  calculateHouseCusps,
  PlanetPosition,
  HouseCusp,
  type CalculationOptions
} from './astronomy.ts';
import {
  calculateKundliPanchangVivaran,
  KundliPanchangVivaranReport
} from './kundliPanchangVivaranEngine.ts';
import { calculateDivisionalChart, isVerifiedVarga, VargaChartResult } from './vargaEngine.ts';
import { calculateShadbala, calculateBhavaBala, PlanetShadbala, BhavaBalaAnalysis } from './shadbalaEngine.ts';
import { calculateAshtakavarga, AshtakavargaAnalysis } from './ashtakavargaEngine.ts';
import { calculateVimshottariDasha, calculateYoginiDasha, DashaPeriod, getVimshottariBalance } from './dashaEngine.ts';
import { CityLocation } from './citiesData.ts';
import { localTimeToUtc } from './timezoneEngine.ts';
import { formatIsoToDdMmYyyy } from './dateOfBirthEngine.ts';
import { calculateKPSystem, KPAnalysis, KP_TAB_FIXED_AYANAMSHA } from './kpEngine.ts';
import type { VedicPdfReportInput } from './pdfGeneratorEngine.ts';
import { chartPointDisplayLabel } from './chartLabelPresentation.mjs';

export interface Kundli46PageInput {
  personName: string;
  gender?: 'स्त्री' | 'पुरुष' | 'अन्य';
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:MM
  city: CityLocation;
  cityName?: string;
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP';
  calculationOptions?: CalculationOptions;
  familyDetails?: {
    grandfatherName?: string;
    fatherName?: string;
    motherName?: string;
    caste?: string;
    gotra?: string;
  };
  branding?: {
    acharyaName?: string;
    designation?: string;
    organization?: string;
    phone?: string;
    locationLine?: string;
    logoUrl?: string;
  };
}

export interface VectorChartBox {
  title: string;
  subtitle?: string;
  ascendantSignIndex: number;
  planetsByHouse: Record<number, { text: string; retro?: boolean; degree?: string }[]>;
}

import {
  KeyValueField,
  GhatachakraRow
} from './kundliPanchangVivaranEngine.ts';

export interface EnrichedPanchangVivaran extends KundliPanchangVivaranReport {
  avakahadaFields: KeyValueField[];
  panchangadiFields: KeyValueField[];
  bioFields: KeyValueField[];
  ghatachakraRows: GhatachakraRow[];
}

export interface Kundli46PageData {
  input: Kundli46PageInput;
  formattedDate: string;
  formattedTime: string;
  utcDate: Date;
  planets: PlanetPosition[];
  ascendant: HouseCusp;
  panchangVivaran: EnrichedPanchangVivaran;
  shadbala: PlanetShadbala[];
  bhavaBala: BhavaBalaAnalysis;
  ashtakavarga: AshtakavargaAnalysis;
  kpAnalysis: KPAnalysis;
  vimshottariDasha: DashaPeriod[];
  yoginiDasha: DashaPeriod[];
  sripatiCusps: HouseCusp[];
  sripatiPlanets: PlanetPosition[];
  vargaChartsMap: Record<string, VargaChartResult>;
}

// Classical planetary abbreviations for Kundli charts
export const GRAHA_ABBR: Record<string, string> = {
  Sun: 'सू',
  Moon: 'चं',
  Mars: 'मं',
  Mercury: 'बु',
  Jupiter: 'गु',
  Venus: 'शु',
  Saturn: 'श',
  Rahu: 'रा',
  Ketu: 'के',
  Lagna: 'ल'
};

/**
 * Maps planets into 1..12 houses for a North Indian chart given ascendant sign index (0..11)
 */
export function buildHousePlanetsMap(
  ascendantSignIndex: number,
  planets: { name: string; signIndex: number; isRetrograde?: boolean; isCombust?: boolean; degFormatted?: string; customChartLabel?: string }[],
  includeLagnaDegree?: string
): Record<number, { text: string; retro?: boolean; combust?: boolean; degree?: string }[]> {
  const map: Record<number, { text: string; retro?: boolean; combust?: boolean; degree?: string }[]> = {};
  for (let h = 1; h <= 12; h++) map[h] = [];

  // Add Lagna indicator in House 1
  map[1].push({
    text: 'ल',
    degree: includeLagnaDegree
  });

  for (const p of planets) {
    const house = ((p.signIndex - ascendantSignIndex + 12) % 12) + 1;
    const abbr = chartPointDisplayLabel(p, GRAHA_ABBR);
    map[house].push({
      text: abbr,
      retro: Boolean(p.isRetrograde),
      combust: Boolean(p.isCombust),
      degree: p.degFormatted
    });
  }

  return map;
}

/** House-cusp-based positions for Sripati Bhava chart, not sign-based D1. */
export function buildBhavaPlanetsMap(
  planets: (Pick<PlanetPosition, 'name' | 'house' | 'isRetrograde' | 'degFormatted'> & Partial<Pick<PlanetPosition, 'isCombust'>>)[],
  includeLagnaDegree?: string
): Record<number, { text: string; retro?: boolean; combust?: boolean; degree?: string }[]> {
  const map: Record<number, { text: string; retro?: boolean; combust?: boolean; degree?: string }[]> = {};
  for (let h = 1; h <= 12; h++) map[h] = [];
  map[1].push({ text: 'ल', degree: includeLagnaDegree });
  for (const p of planets) {
    if (!Number.isInteger(p.house) || p.house < 1 || p.house > 12) continue;
    map[p.house].push({ text: GRAHA_ABBR[p.name] || p.name.substring(0, 2),
      retro: Boolean(p.isRetrograde), combust: Boolean(p.isCombust), degree: p.degFormatted });
  }
  return map;
}

/**
 * Assembles the calculation-only 18-page Janmakundali preview. Existing
 * authoritative payload fields take precedence over duplicate recalculation.
 */
export function assembleKundli46PageData(input: Kundli46PageInput, sourceReport?: VedicPdfReportInput): Kundli46PageData {
  const birthDate = input.birthDate;
  const birthTime = input.birthTime;
  const city = input.city;
  const ayanamsha = input.ayanamsha || 'Lahiri';

  const natalUtc = localTimeToUtc(birthDate, birthTime, city);
  const formattedDate = formatIsoToDdMmYyyy(birthDate, birthDate);
  const formattedTime = `${birthTime}:00 घंटे`;

  // Core Planetary Positions
  const vedicChart = calculateVedicPlanets(natalUtc, city.latitude, city.longitude, ayanamsha, input.calculationOptions);
  const planets = sourceReport?.planets?.length ? sourceReport.planets : vedicChart.planets;
  const ascendant = sourceReport?.birthDetails.ascendant || vedicChart.ascendant;

  // Sripati House Cusps for Bhava Chart (Page 9)
  const sripatiChart = calculateVedicPlanets(natalUtc, city.latitude, city.longitude, ayanamsha, {
    ...input.calculationOptions,
    houseSystem: 'Sripati'
  });
  const sripatiCusps = sripatiChart.houses || vedicChart.houses;
  const sripatiPlanets = sripatiChart.planets;

  // Panchang Vivaran, Avakahada & Ghatachakra (Page 2 & Page 18)
  const panchangVivaran = calculateKundliPanchangVivaran({
    personName: input.personName,
    gender: input.gender || 'स्त्री',
    birthDate,
    birthTime,
    city,
    ayanamsha,
    familyDetails: input.familyDetails
  });

  // Shadbala & Bhava Bala (Page 8)
  const houses = sourceReport?.birthDetails.houses || vedicChart.houses;
  const shadbala = sourceReport?.shadbala ?? calculateShadbala(
    planets,
    houses,
    natalUtc,
    undefined,
    undefined,
    vedicChart.ayanamsha,
    {
      latitude: city.latitude,
      longitude: city.longitude,
      timezoneOffsetHours: city.timezone
    }
  );
  const bhavaBala = sourceReport?.bhavaBala ?? calculateBhavaBala(houses, planets, shadbala);

  // Ashtakavarga (Page 15)
  const ashtakavarga = sourceReport?.ashtakavarga ?? calculateAshtakavarga(planets, ascendant);

  // KP Analysis for Sub Lord & Sub-Sub Lord (Page 3)
  const kpChart = calculateVedicPlanets(natalUtc, city.latitude, city.longitude,
    KP_TAB_FIXED_AYANAMSHA, { houseSystem: 'Placidus', nodeMode: 'Mean' });
  const kpAnalysis = sourceReport?.kp ?? calculateKPSystem(
    kpChart.planets,
    kpChart.houses,
    KP_TAB_FIXED_AYANAMSHA,
    kpChart.ayanamsha,
    {
      date: natalUtc,
      latitude: city.latitude,
      longitude: city.longitude,
      timezoneOffsetHours: city.timezone,
      timezoneId: city.timezoneId
    }
  );

  // Vimshottari Dasha (Pages 12, 13, 14, 30-46)
  const moon = planets.find(p => p.name === 'Moon') || planets[1];
  // Third argument controls hierarchy depth, not years. The cycle is 120 years by definition.
  const vimshottariDasha = sourceReport?.dasha ?? calculateVimshottariDasha(moon.longitude, natalUtc, 3, {
    timezoneId: city.timezoneId, utcOffset: city.timezone
  });

  // Yogini Dasha (Pages 16, 17)
  const yoginiDasha = sourceReport?.yoginiDasha ?? calculateYoginiDasha(moon.longitude, natalUtc, 3, 3, {
    timezoneId: city.timezoneId, utcOffset: city.timezone
  });

  // Compute all 20+ Divisional Charts (Pages 4, 5, 6, 7)
  const vargaDivisions = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24, 27, 30, 40, 45, 60, 150
  ];
  const vargaChartsMap: Record<string, VargaChartResult> = {};
  for (const div of vargaDivisions) {
    const previouslyCalculated = sourceReport?.vargaCharts?.find(c => c.varga.division === div);
    if (previouslyCalculated) {
      vargaChartsMap[`D${div}`] = previouslyCalculated;
    } else if (isVerifiedVarga(div)) {
      // A partial saved report may include only D1/D9. The remaining 16
      // verified classical Vargas are reproducible from the SAME preserved
      // natal planets and ascendant; do not substitute unverified D5/D8 etc.
      try {
        vargaChartsMap[`D${div}`] = calculateDivisionalChart(planets, ascendant, div);
      } catch {
        // Unavailable source remains unavailable; never mislabel the natal chart.
      }
    }
  }

  const rawPanFields = [
    ...(panchangVivaran.section1JanmaPanchang?.fields || []),
    ...(panchangVivaran.section6AstronomicalCorrections?.fields || [])
  ];
  const seenKeys = new Set<string>();
  const uniquePanchangadiFields = rawPanFields.filter(f => {
    if (seenKeys.has(f.key)) return false;
    seenKeys.add(f.key);
    return true;
  });

  const enrichedPanchangVivaran = {
    ...panchangVivaran,
    avakahadaFields: panchangVivaran.section3NakshatraAstrology?.fields || [],
    panchangadiFields: uniquePanchangadiFields,
    bioFields: panchangVivaran.section2PlaceAndFamily?.fields || [],
    ghatachakraRows: panchangVivaran.section4Ghatachakra?.rows || []
  };

  return {
    input,
    formattedDate,
    formattedTime,
    utcDate: natalUtc,
    planets,
    ascendant,
    panchangVivaran: enrichedPanchangVivaran as any,
    shadbala,
    bhavaBala,
    ashtakavarga,
    kpAnalysis,
    vimshottariDasha,
    yoginiDasha,
    sripatiCusps,
    sripatiPlanets,
    vargaChartsMap
  };
}
