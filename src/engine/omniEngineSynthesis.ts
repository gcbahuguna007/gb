/**
 * सर्व-इंजन महा-संश्लेषण इंजन (Omni-Engine Master Synthesis Engine)
 * Integrates calculation engine families of the application
 * into a single deterministic, auditable, 100% offline synthesis pipeline:
 *
 *  1. Astronomy & Panchang Engine (astronomy.ts)
 *  2. Shodashavarga 16-Divisional Engine (vargaEngine.ts)
 *  3. Shadbala & 12-Bhava Bala Engine (shadbalaEngine.ts)
 *  4. Ashtakavarga 337-Bindu & Shodhana Engine (ashtakavargaEngine.ts)
 *  5. Vimshottari (120y) & Yogini (36y) Dasha Engine (dashaEngine.ts)
 *  6. KP Placidus Cusp, 249 Sub-Lord & 4-Fold Significator Engine (kpEngine.ts, kpBoundaryAudit.ts)
 *  7. Jaimini Chara Karaka, Arudha Pada & Chara Dasha Engine (jaiminiEngine.ts)
 *  8. Bhrigu Nandi Nadi (BNN) & 12-Year Jupiter Progression Engine (bhriguNandiNadiEngine.ts, bnnAdvancedEngine.ts)
 *  9. Gochar Sarvatobhadra Vedha & Tarabala Chakra Engine (gocharAdvancedEngine.ts)
 * 10. Special Lagnas (HL, GL, IL, SL, PP) & Sudarshana Chakra Engine (specialLagnaEngine.ts, specialChakraEngine.ts)
 * 12. Planetary Avasthas, Vimshopaka & Ishta-Kashta Engine (planetAvasthaEngine.ts)
 * 13. Birth Time Rectification (BTR — Pranapada, Kunda & Tattva) Engine (btrEngine.ts)
 * 14. Advanced Numerology, Chaldean & Lo-Shu Grid Engine (numerologyEngine.ts, numerologyAdvanced.ts)
 * 15. Shubh Muhurat, Choghadiya & Sanskrit Vedic Sankalp Engine (muhuratEngine.ts, sankalpEngine.ts)
 * 16. Vedic Cosmic Time & calculation-only 8-method identities
 *     (vedicCosmicTime.ts, tenMethodFormulaEngine.ts)
 */

import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  ZODIAC_SIGNS,
  type PlanetPosition,
  type CalculationOptions
} from './astronomy.ts';
import {
  VERIFIED_SHODASHAVARGA_DIVISIONS,
  getVargaSignIndex
} from './vargaEngine.ts';
import {
  calculateShadbala,
  calculateBhavaBala,
  REQUIRED_RUPAS
} from './shadbalaEngine.ts';
import { calculateAshtakavarga } from './ashtakavargaEngine.ts';
import {
  calculateVimshottariDasha,
  calculateYoginiDasha,
  getVimshottariBalance,
  type DashaPeriod
} from './dashaEngine.ts';
import { calculateKPSystem, KP_TAB_FIXED_AYANAMSHA } from './kpEngine.ts';
import { findKP249Segment } from './kpBoundaryAudit.ts';
import { calculateJaimini } from './jaiminiEngine.ts';
import { analyzeBhriguNandiNadi } from './bhriguNandiNadiEngine.ts';
import {
  bnnTimingWindow,
  analyzeBNNTransits,
  bnnKaraka
} from './bnnAdvancedEngine.ts';
import {
  calculateSarvatobhadraAndNakshatraVedha,
  calculateTarabalaChakra
} from './gocharAdvancedEngine.ts';
import { calculateSpecialLagnas } from './specialLagnaEngine.ts';
import { calculateSudarshanaPositions } from './specialChakraEngine.ts';
import { calculateAllPlanetaryAvasthasAndBala } from './planetAvasthaEngine.ts';
import { calculateBirthTimeRectification } from './btrEngine.ts';
import { birthNumbers } from './numerologyEngine.ts';
import {
  chaldeanName,
  loShu,
  personalCycles,
  numerologyPlanetPeriods,
  PLANET_NAMES as NUMEROLOGY_PLANET_NAMES
} from './numerologyAdvanced.ts';
import {
  calculateChoghadiya,
  calculateAuspiciousMuhurats,
  calculateInauspiciousTimings,
  checkGuruShukraAsta
} from './muhuratEngine.ts';
import { generateVedicSankalp } from './sankalpEngine.ts';
import { calculateVedicCosmicTime } from './vedicCosmicTime.ts';
import {
  TEN_METHOD_FORMULAS,
  d1Sign,
  d9Sign,
  nakshatraPada,
  oppositeNode,
  numerologyFromISODate,
  formulaCoverage
} from './tenMethodFormulaEngine.ts';
import { localTimeToUtc } from './timezoneEngine.ts';
import type { CityLocation } from './citiesData.ts';

export interface OmniEngineInput {
  personName: string;
  gotra: string;
  gender: 'Male' | 'Female';
  birthDate: string;   // YYYY-MM-DD
  birthTime: string;   // HH:MM
  targetDate: string;  // YYYY-MM-DD
  targetTime: string;  // HH:MM
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'KP' | 'Raman';
  calculationOptions?: CalculationOptions;
}

export interface EngineExecutionLedgerItem {
  engineNumber: number;
  engineId: string;
  titleHindi: string;
  moduleSource: string;
  status: 'VERIFIED_ACTIVE';
  headlineMetricHindi: string;
  detailHindi: string;
}

export interface VargaPlanetSummaryRow {
  planetId: string;
  planetHindi: string;
  d1SignHindi: string;
  d9SignHindi: string;
  d10SignHindi: string;
  d60SignHindi: string;
  isVargottama: boolean;
  ownOrExaltedCount16: number;
}

export interface OmniEngineSynthesisResult {
  computedAtISO: string;
  input: OmniEngineInput;
  engineLedger: EngineExecutionLedgerItem[];
  totalEnginesExecuted: number;

  // 1. Astronomy & Panchang
  astronomySummary: {
    lagnaSignHindi: string;
    lagnaDegFormatted: string;
    moonSignHindi: string;
    sunSignHindi: string;
    janmaNakshatraHindi: string;
    janmaPada: number;
    ayanamshaModel: string;
    ayanamshaFormatted: string;
    birthTithiHindi: string;
    birthVaraHindi: string;
    birthYogaHindi: string;
    birthKaranaHindi: string;
    birthSunrise: string;
    birthSunset: string;
    planets: PlanetPosition[];
  };

  // 2. Shodashavarga (16 Divisional Charts)
  vargaSummary: {
    divisionsCount: number;
    d9LagnaSignHindi: string;
    d10LagnaSignHindi: string;
    vargottamaPlanetsHindi: string[];
    planetRows: VargaPlanetSummaryRow[];
  };

  // 3. Shadbala & Bhava Bala
  shadbalaSummary: {
    strongestPlanetHindi: string;
    strongestRatio: number;
    weakestPlanetHindi: string;
    weakestRatio: number;
    averageRatioPercent: number;
    strongestHouseNumber: number;
    strongestHouseRupas: number;
    planetStrengths: {
      planetHindi: string;
      totalRupas: number;
      requiredRupas: number;
      ratioPercent: number;
    }[];
  };

  // 4. Ashtakavarga (337 Bindus)
  ashtakavargaSummary: {
    totalBindus: number;
    strongestSignHindi: string;
    strongestSignBindus: number;
    weakestSignHindi: string;
    weakestSignBindus: number;
    dharmaBindus: number;
    arthaBindus: number;
    kamaBindus: number;
    mokshaBindus: number;
    signBindus: { signHindi: string; bindus: number }[];
  };

  // 5. Vimshottari & Yogini Dasha
  dashaSummary: {
    birthBalanceHindi: string;
    vimshottariMahadasha: string;
    vimshottariAntardasha: string;
    vimshottariPratyantar: string;
    vimshottariWindow: string;
    yoginiMahadasha: string;
    yoginiAntardasha: string;
    yoginiPlanetHindi: string;
  };

  // 6. KP 249 System
  kpSummary: {
    ascendant249SubNumber: number;
    ascendantStarLord: string;
    ascendantSubLord: string;
    moonStarLord: string;
    moonSubLord: string;
    tenthCuspSubLord: string;
    seventhCuspSubLord: string;
    rulingPlanetsSummary: string;
    cuspRows: {
      house: number;
      signName: string;
      degFormatted: string;
      starLord: string;
      subLord: string;
      significators: string;
    }[];
  };

  // 7. Jaimini Sutras
  jaiminiSummary: {
    atmakarakaHindi: string;
    amatyakarakaHindi: string;
    darakarakaHindi: string;
    arudhaLagnaSignHindi: string;
    upapadaLagnaSignHindi: string;
    karakamsaSignHindi: string;
    activeCharaDashaSignHindi: string;
  };

  // 8. Bhrigu Nandi Nadi (BNN)
  bnnSummary: {
    totalRelations: number;
    yutiCount: number;
    trikonaCount: number;
    jupiterProgressionAge: number;
    jupiterProgressionCycle: number;
    jupiterProgressionSignHindi: string;
    activeTransitContactsCount: number;
    topRelations: {
      pairHindi: string;
      category: string;
      weight: number;
      karakaNote: string;
    }[];
  };

  // 9. Gochar, Sarvatobhadra Vedha & Tarabala
  gocharSummary: {
    janmaNakshatra28: string;
    auspiciousTarabalaCount: number;
    vedhaActivePlanetsCount: number;
    transitJupiterSignHindi: string;
    transitSaturnSignHindi: string;
    tarabalaRows: {
      planetHindi: string;
      taraNameHindi: string;
      isAuspicious: boolean;
    }[];
  };

  // 10 & 11. Special Lagnas, Sudarshana & Avasthas
  specialLagnaAvasthaSummary: {
    horaLagnaSignHindi: string;
    ghatikaLagnaSignHindi: string;
    induLagnaSignHindi: string;
    shreeLagnaSignHindi: string;
    pranapadaLagnaSignHindi: string;
    varnadaLagnaSignHindi: string;
    sudarshanaLagnaSignHindi: string;
    avasthaRows: {
      planetHindi: string;
      baladiHindi: string;
      jagradadiHindi: string;
      deeptadiHindi: string;
      vimshopakaScore: number;
      ishtaPhala: number;
      kashtaPhala: number;
    }[];
  };

  // 12. Birth Time Rectification (BTR)
  btrSummary: {
    bestCandidateTime24: string;
    offsetSeconds: number;
    confidence: string;
    score: number;
    pranapadaSignHindi: string;
    kundaNakshatraHindi: string;
    pranapadaAligned: boolean;
  };

  // 13. Advanced Numerology & Lo-Shu
  numerologySummary: {
    mulank: number;
    mulankLordHindi: string;
    bhagyank: number;
    bhagyankLordHindi: string;
    chaldeanCompound: number | null;
    chaldeanRoot: number | null;
    personalYear: number;
    personalMonth: number;
    activePeriodPlanetHindi: string;
    loShuGrid: { number: number; count: number }[];
  };

  // 14. Muhurat, Choghadiya & Sankalp
  muhuratSankalpSummary: {
    abhijitMuhurat: string;
    brahmaMuhurat: string;
    amritKaal: string;
    rahuKaal: string;
    guruShukraAstaNote: string;
    activeDayChoghadiyaCount: number;
    sankalpSanskritMantra: string;
    sankalpHindiMeaning: string;
  };

  // 15. Vedic Cosmic Time
  cosmicTimeSummary: {
    kalpaNameHindi: string;
    manvantaraNameHindi: string;
    kaliYugaElapsedYears: string;
    srishtiSamvatYears: string;
    mahayugaElapsedYears: string;
  };

  // 16. Calculation-only identities; no automated life predictions.
  formulaSummary: {
    tenMethodComputableCount: number;
    tenMethodLagnaD1D9Result: string;
  };

}

function validateDateISO(dateStr: string, label: string): { year: number; month: number; day: number } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`अमान्य ${label} प्रारूप (YYYY-MM-DD आवश्यक)`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`अमान्य ${label} तिथि`);
  }
  return { year: y, month: m, day: d };
}

function validateTimeHHMM(timeStr: string, label: string): { hour: number; minute: number } {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
    throw new Error(`अमान्य ${label} समय (HH:MM आवश्यक)`);
  }
  const [h, m] = timeStr.split(':').map(Number);
  return { hour: h, minute: m };
}

function findActivePeriod(periods: readonly DashaPeriod[], targetMs: number): DashaPeriod | undefined {
  return periods.find(p => p.startDate.getTime() <= targetMs && targetMs < p.endDate.getTime()) || periods[0];
}

export function computeOmniEngineSynthesis(input: OmniEngineInput): OmniEngineSynthesisResult {
  const birthDateParts = validateDateISO(input.birthDate, 'जन्म');
  const birthTimeParts = validateTimeHHMM(input.birthTime, 'जन्म');
  const targetDateParts = validateDateISO(input.targetDate, 'लक्ष्य/गोचर');
  validateTimeHHMM(input.targetTime, 'लक्ष्य/गोचर');

  const city = input.city;
  const birthUtc = localTimeToUtc(input.birthDate, input.birthTime, city);
  const targetUtc = localTimeToUtc(input.targetDate, input.targetTime, city);

  // 1. Astronomy & Panchang Engine
  const natalChart = calculateVedicPlanets(birthUtc, city.latitude, city.longitude, input.ayanamsha, input.calculationOptions);
  const transitChart = calculateVedicPlanets(targetUtc, city.latitude, city.longitude, input.ayanamsha, input.calculationOptions);
  const birthPanchang = calculateDailyPanchang(birthUtc, city.latitude, city.longitude, city.timezone, city.timezoneId);
  const targetPanchang = calculateDailyPanchang(targetUtc, city.latitude, city.longitude, city.timezone, city.timezoneId);

  const natalPlanets = natalChart.planets;
  const natalHouses = natalChart.houses;
  const natalAscendant = natalChart.ascendant;
  const moonPlanet = natalPlanets.find(p => p.id === 'moon') || natalPlanets[1];
  const sunPlanet = natalPlanets.find(p => p.id === 'sun') || natalPlanets[0];
  const jupiterPlanet = natalPlanets.find(p => p.id === 'jupiter') || natalPlanets[4];
  const rahuPlanet = natalPlanets.find(p => p.id === 'rahu') || natalPlanets[7];

  // 2. Shodashavarga (16 Divisional Charts) Engine
  const d9LagnaIdx = getVargaSignIndex(natalAscendant.longitude, 9);
  const d10LagnaIdx = getVargaSignIndex(natalAscendant.longitude, 10);
  const vargottamaPlanetsHindi: string[] = [];

  const vargaPlanetRows: VargaPlanetSummaryRow[] = natalPlanets.map((p) => {
    const d1Idx = p.signIndex;
    const d9Idx = getVargaSignIndex(p.longitude, 9);
    const d10Idx = getVargaSignIndex(p.longitude, 10);
    const d60Idx = getVargaSignIndex(p.longitude, 60);
    const isVargottama = d1Idx === d9Idx;
    if (isVargottama) {
      vargottamaPlanetsHindi.push(p.hindiName);
    }
    let ownOrExaltedCount16 = 0;
    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const sIdx = getVargaSignIndex(p.longitude, div);
      const signMeta = ZODIAC_SIGNS[sIdx];
      if (signMeta && signMeta.lord.toLowerCase() === p.id.toLowerCase()) {
        ownOrExaltedCount16 += 1;
      }
    }
    return {
      planetId: p.id,
      planetHindi: p.hindiName,
      d1SignHindi: ZODIAC_SIGNS[d1Idx]?.hindiName || p.signHindiName,
      d9SignHindi: ZODIAC_SIGNS[d9Idx]?.hindiName || '—',
      d10SignHindi: ZODIAC_SIGNS[d10Idx]?.hindiName || '—',
      d60SignHindi: ZODIAC_SIGNS[d60Idx]?.hindiName || '—',
      isVargottama,
      ownOrExaltedCount16
    };
  });

  // 3. KP 249 Engine
  const kpBirthChart = calculateVedicPlanets(birthUtc, city.latitude, city.longitude, KP_TAB_FIXED_AYANAMSHA, {
    houseSystem: 'Placidus', nodeMode: 'Mean'
  });
  const kpAnalysis = calculateKPSystem(
    kpBirthChart.planets,
    kpBirthChart.houses,
    KP_TAB_FIXED_AYANAMSHA,
    kpBirthChart.ayanamshaValue,
    { date: birthUtc, latitude: city.latitude, longitude: city.longitude }
  );
  const asc249SubNumber = kpAnalysis.cusps[0]?.subNumber || 1;

  // Also run Shadbala & BhavaBala on the user's selected Ayanamsha natal chart
  const shadbalaList = calculateShadbala(
    natalPlanets,
    natalHouses,
    birthUtc,
    undefined,
    undefined,
    natalChart.ayanamshaValue,
    { latitude: city.latitude, longitude: city.longitude }
  );
  const bhavaBalaResult = calculateBhavaBala(natalHouses, natalPlanets, shadbalaList);

  const planetStrengths = shadbalaList.map((s) => {
    const req = REQUIRED_RUPAS[s.planetId.toLowerCase()] || 6.0;
    const ratioPercent = Math.round((s.totalRupas / req) * 100);
    return {
      planetHindi: s.hindiName,
      totalRupas: Number(s.totalRupas.toFixed(2)),
      requiredRupas: req,
      ratioPercent
    };
  });
  const sortedShadbala = [...planetStrengths].sort((a, b) => b.ratioPercent - a.ratioPercent);
  const strongestShadbala = sortedShadbala[0] || { planetHindi: 'सूर्य', ratioPercent: 100 };
  const weakestShadbala = sortedShadbala[sortedShadbala.length - 1] || { planetHindi: 'शनि', ratioPercent: 85 };
  const avgShadbalaRatio = Math.round(
    planetStrengths.reduce((acc, item) => acc + item.ratioPercent, 0) / Math.max(1, planetStrengths.length)
  );

  const sortedHouses = [...bhavaBalaResult.houses].sort((a, b) => b.totalRupas - a.totalRupas);
  const strongestHouse = sortedHouses[0] || { houseNumber: 1, totalRupas: 8.5 };

  // 4. Ashtakavarga (337 Bindus)
  const ashtakavarga = calculateAshtakavarga(natalPlanets, natalAscendant);
  const savPoints = ashtakavarga.sav;
  const signBindus = savPoints.map((pts, idx) => ({
    signHindi: ZODIAC_SIGNS[idx]?.hindiName || `राशि ${idx + 1}`,
    bindus: pts
  }));
  const sortedSignBindus = [...signBindus].sort((a, b) => b.bindus - a.bindus);
  const lagnaIdx = natalAscendant.signIndex;
  // Zero is a real SAV count, not missing data. Never replace it with 28.
  const houseBindus = (h: number) => savPoints[(lagnaIdx + h - 1) % 12] ?? 0;
  const dharmaBindus = houseBindus(1) + houseBindus(5) + houseBindus(9);
  const arthaBindus = houseBindus(2) + houseBindus(6) + houseBindus(10);
  const kamaBindus = houseBindus(3) + houseBindus(7) + houseBindus(11);
  const mokshaBindus = houseBindus(4) + houseBindus(8) + houseBindus(12);

  // 5. Vimshottari & Yogini Dasha Engine
  const vimshottariBalance = getVimshottariBalance(moonPlanet.longitude);
  const vimshottariPeriods = calculateVimshottariDasha(moonPlanet.longitude, birthUtc, 3);
  const targetMs = targetUtc.getTime();
  const activeMaha = findActivePeriod(vimshottariPeriods, targetMs);
  const activeAntar = activeMaha?.subPeriods ? findActivePeriod(activeMaha.subPeriods, targetMs) : undefined;
  const activePratyantar = activeAntar?.subPeriods ? findActivePeriod(activeAntar.subPeriods, targetMs) : undefined;

  const yoginiPeriods = calculateYoginiDasha(moonPlanet.longitude, birthUtc, 3, 3);
  const activeYoginiMaha = findActivePeriod(yoginiPeriods, targetMs);
  const activeYoginiAntar = activeYoginiMaha?.subPeriods
    ? findActivePeriod(activeYoginiMaha.subPeriods, targetMs)
    : undefined;

  // 6. Jaimini Sutras Engine
  const jaimini = calculateJaimini(natalPlanets, natalAscendant, birthUtc);
  const akEntry = jaimini.atmakaraka || jaimini.karakas[0];
  const amkEntry = jaimini.amatyakaraka || jaimini.karakas[1];
  const dkEntry = jaimini.karakas.find(k => k.code === 'DK') || jaimini.karakas[jaimini.karakas.length - 1];
  const activeCharaDasha = jaimini.charaDasha.periods.find(d => d.isCurrent) || jaimini.charaDasha.periods[0];

  // 7. Bhrigu Nandi Nadi (BNN) & Progression Engine
  const bnnInput = natalPlanets.map(p => ({
    id: p.name,
    hindiName: p.hindiName,
    longitude: p.longitude,
    isRetrograde: p.isRetrograde
  }));
  const bnnResult = analyzeBhriguNandiNadi(bnnInput, 'rao-hierarchy');
  const bnnTiming = bnnTimingWindow(birthUtc, targetUtc, jupiterPlanet.longitude);
  const bnnTransitContacts = analyzeBNNTransits(
    bnnInput,
    transitChart.planets.map(tp => ({
      id: tp.name,
      longitude: tp.longitude,
      isRetrograde: tp.isRetrograde
    })),
    'rao-hierarchy'
  );

  // 8. Gochar, Sarvatobhadra Vedha & Tarabala Engine
  const sarvatobhadra = calculateSarvatobhadraAndNakshatraVedha(
    natalPlanets,
    transitChart.planets,
    natalAscendant.signIndex,
    input.personName
  );
  const tarabala = calculateTarabalaChakra(
    moonPlanet.nakshatraIndex,
    moonPlanet.signIndex,
    transitChart.planets,
    natalPlanets
  );
  const transitJupiter = transitChart.planets.find(p => p.id === 'jupiter') || transitChart.planets[4];
  const transitSaturn = transitChart.planets.find(p => p.id === 'saturn') || transitChart.planets[6];

  // 9. Special Lagnas, Sudarshana & Planetary Avasthas
  const specialLagnas = calculateSpecialLagnas(
    natalPlanets,
    natalAscendant,
    birthUtc,
    city.latitude,
    city.longitude,
    input.ayanamsha
  );
  const sudarshana = calculateSudarshanaPositions(natalPlanets, natalAscendant.signIndex);
  const avasthas = calculateAllPlanetaryAvasthasAndBala(
    natalPlanets,
    natalHouses,
    natalAscendant,
    birthUtc
  );

  // 10. Birth Time Rectification (BTR) Engine
  const btrResult = calculateBirthTimeRectification({
    date: birthUtc,
    gender: input.gender,
    latitude: city.latitude,
    longitude: city.longitude,
    timezoneOffsetHours: city.timezone,
    timezoneId: city.timezoneId,
    localHour: birthTimeParts.hour,
    localMinute: birthTimeParts.minute,
    uncertaintyMinutes: 8,
    stepSeconds: 120,
    ayanamsha: input.ayanamsha
  });
  const topBtr = btrResult.topCandidate || btrResult.candidates[0];

  // 11. Advanced Numerology & Lo-Shu Engine
  const baseNums = birthNumbers(input.birthDate);
  const rawName = (input.personName || '').trim();
  // Chaldean mapping here supports Latin-letter spellings only. Never silently
  // calculate a different person's name when the client's name is Devanagari.
  const hasSupportedLatinSpelling = /^[A-Za-z][A-Za-z\s.'-]*$/.test(rawName);
  const chaldean = hasSupportedLatinSpelling ? chaldeanName(rawName) : null;
  const loShuGrid = loShu(input.birthDate) || [];
  const pCycles = personalCycles(input.birthDate, targetDateParts.year, targetDateParts.month);
  const numPeriods = numerologyPlanetPeriods(input.birthDate, targetDateParts.year) || [];
  const activeNumPeriod = numPeriods.find(p => p.active) || numPeriods[0];

  // 12. Muhurat, Choghadiya & Sankalp Engine
  const choghadiya = calculateChoghadiya(targetPanchang);
  const auspiciousMuhurats = calculateAuspiciousMuhurats(targetPanchang);
  const inauspiciousTimings = calculateInauspiciousTimings(targetPanchang);
  const guruShukraAsta = checkGuruShukraAsta(targetUtc, city.latitude, city.longitude);
  const sankalp = generateVedicSankalp(
    {
      name: input.personName || 'यजमान',
      gotra: input.gotra?.trim() || 'अज्ञात',
      locationCity: city.hindiName || city.name,
      locationStateOrCountry: city.state || 'भारत',
      ritualPurpose: 'Sarva Karya Siddhi',
      date: targetUtc,
      latitude: city.latitude,
      longitude: city.longitude
    },
    targetPanchang
  );

  // 13. Vedic Cosmic Time Engine
  const cosmicTime = calculateVedicCosmicTime(targetUtc);

  // 14. Calculation-only mathematical identities
  const lagnaD1 = d1Sign(natalAscendant.longitude);
  const lagnaD9 = d9Sign(natalAscendant.longitude);
  const sunNak = nakshatraPada(sunPlanet.longitude);
  const computedKetu = oppositeNode(rahuPlanet.longitude);
  const isoNum = numerologyFromISODate(input.birthDate);
  const fCov = formulaCoverage();

  // Preserve the measured tarabala count without a fabricated composite life score.
  const auspiciousTaras = tarabala.auspiciousPlanetCount;

  const engineLedger: EngineExecutionLedgerItem[] = [
    {
      engineNumber: 1,
      engineId: 'astronomy-panchang',
      titleHindi: 'खगोलीय एवं दैनिक पंचांग इंजन',
      moduleSource: 'astronomy.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `लग्न: ${natalAscendant.signHindiName} (${natalAscendant.degFormatted})`,
      detailHindi: `राशि: ${moonPlanet.signHindiName} · नक्षत्र: ${moonPlanet.nakshatraHindiName} (चरण ${moonPlanet.pada}) · तिथि: ${birthPanchang.tithi.hindiName}`
    },
    {
      engineNumber: 2,
      engineId: 'shodashavarga',
      titleHindi: 'पाराशरी षोडशवर्ग (D1–D60) इंजन',
      moduleSource: 'vargaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `16 वर्ग · वर्गोत्तम ग्रह: ${vargottamaPlanetsHindi.length}`,
      detailHindi: `D9 लग्न: ${ZODIAC_SIGNS[d9LagnaIdx]?.hindiName} · D10 लग्न: ${ZODIAC_SIGNS[d10LagnaIdx]?.hindiName}`
    },
    {
      engineNumber: 3,
      engineId: 'shadbala-bhavabala',
      titleHindi: 'षड्बल एवं 12-भावबल इंजन',
      moduleSource: 'shadbalaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `सर्वोच्च बली: ${strongestShadbala.planetHindi} (${strongestShadbala.ratioPercent}%)`,
      detailHindi: `औसत षड्बल: ${avgShadbalaRatio}% · सर्वोच्च बली भाव: ${strongestHouse.houseNumber}वाँ भाव (${strongestHouse.totalRupas.toFixed(1)} रूपा)`
    },
    {
      engineNumber: 4,
      engineId: 'ashtakavarga',
      titleHindi: 'अष्टकवर्ग (337 बिंदु) एवं शोधन इंजन',
      moduleSource: 'ashtakavargaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `कुल बिंदु: ${ashtakavarga.totalBindus} · सर्वोच्च: ${sortedSignBindus[0]?.signHindi} (${sortedSignBindus[0]?.bindus})`,
      detailHindi: `धर्म: ${dharmaBindus} · अर्थ: ${arthaBindus} · काम: ${kamaBindus} · मोक्ष: ${mokshaBindus}`
    },
    {
      engineNumber: 5,
      engineId: 'vimshottari-yogini-dasha',
      titleHindi: 'विंशोत्तरी (120 वर्ष) एवं योगिनी (36 वर्ष) दशा इंजन',
      moduleSource: 'dashaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `विंशोत्तरी: ${activeMaha?.hindiLord || '—'} → ${activeAntar?.hindiLord || '—'} → ${activePratyantar?.hindiLord || '—'}`,
      detailHindi: `योगिनी दशा: ${activeYoginiMaha?.hindiLord || '—'} (${activeYoginiMaha?.planetHindiLord || '—'})`
    },
    {
      engineNumber: 6,
      engineId: 'kp-249-system',
      titleHindi: 'कृष्णमूर्ति पद्धति (KP 249 एवं 4-स्तरीय कार्येश) इंजन',
      moduleSource: 'kpEngine.ts + kpBoundaryAudit.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `लग्न उपस्वामी: ${kpAnalysis.cusps[0]?.subLord || '—'} (KP #${asc249SubNumber})`,
      detailHindi: `10वें भाव का उपस्वामी: ${kpAnalysis.cusps[9]?.subLord || '—'} · 7वें भाव का उपस्वामी: ${kpAnalysis.cusps[6]?.subLord || '—'}`
    },
    {
      engineNumber: 7,
      engineId: 'jaimini-sutras',
      titleHindi: 'जैमिनी सूत्र (चर कारक, आरूढ़ पद व चर दशा) इंजन',
      moduleSource: 'jaiminiEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `आत्मकारक (AK): ${akEntry?.planetHindi || '—'} · अमात्यकारक: ${amkEntry?.planetHindi || '—'}`,
      detailHindi: `आरूढ़ लग्न (AL): ${jaimini.arudhaLagna.signHindiName} · उपपद (UL): ${jaimini.upapadaLagna.signHindiName} · चर दशा: ${activeCharaDasha?.signHindiName || '—'}`
    },
    {
      engineNumber: 8,
      engineId: 'bhrigu-nandi-nadi',
      titleHindi: 'भृगु नन्दी नाड़ी (BNN) एवं 12-वर्षीय गुरु प्रगति इंजन',
      moduleSource: 'bhriguNandiNadiEngine.ts + bnnAdvancedEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `नाड़ी संबंध: ${bnnResult.relations.length} · गुरु प्रगति: ${bnnTiming.progression.signHindi}`,
      detailHindi: `आयु: ${bnnTiming.ageYears.toFixed(1)} वर्ष (चक्र ${bnnTiming.progression.cycle}) · सक्रिय गोचर नाड़ी स्पर्श: ${bnnTransitContacts.length}`
    },
    {
      engineNumber: 9,
      engineId: 'gochar-sarvatobhadra-tarabala',
      titleHindi: 'गोचर, सर्वतोभद्र चक्र वेध एवं ताराबल इंजन',
      moduleSource: 'gocharAdvancedEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `शुभ ताराबल ग्रह: ${auspiciousTaras}/${tarabala.planetTarabalaRows.length}`,
      detailHindi: `गोचर गुरु: ${transitJupiter.signHindiName} · गोचर शनि: ${transitSaturn.signHindiName} · जन्म नक्षत्र (28): ${sarvatobhadra.janmaNakshatra28}`
    },
    {
      engineNumber: 10,
      engineId: 'special-lagnas-sudarshana',
      titleHindi: 'विशेष लग्न (HL, GL, IL, SL, PP) एवं सुदर्शन चक्र इंजन',
      moduleSource: 'specialLagnaEngine.ts + specialChakraEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `इन्दु लग्न: ${specialLagnas.induLagna.signHindiName} · श्री लग्न: ${specialLagnas.shreeLagna.signHindiName}`,
      detailHindi: `होरा लग्न: ${specialLagnas.horaLagna.signHindiName} · घटी लग्न: ${specialLagnas.ghatikaLagna.signHindiName} · सुदर्शन ग्रह: ${sudarshana?.length || 0}`
    },
    {
      engineNumber: 11,
      engineId: 'planetary-avasthas',
      titleHindi: 'ग्रह पंच-अवस्था, विंशोपक बल एवं इष्ट-कष्ट इंजन',
      moduleSource: 'planetAvasthaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `लग्न/सूर्य दीप्तादि: ${avasthas[0]?.deeptadi.nameHindi || '—'}`,
      detailHindi: `सर्वोच्च विंशोपक बल: ${Math.max(...avasthas.map(a => a.vimshopaka.shodashavarga)).toFixed(2)}/20`
    },
    {
      engineNumber: 12,
      engineId: 'btr-rectification',
      titleHindi: 'जन्म समय शोधन (BTR — प्राणपद, कुन्द व तत्व) इंजन',
      moduleSource: 'btrEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `शोधित समय: ${topBtr.time24Formatted} (स्कोर: ${topBtr.score}/100)`,
      detailHindi: `प्राणपद: ${topBtr.pranapadaSignHindi} · कुन्द नक्षत्र: ${topBtr.kundaNakshatraHindi}`
    },
    {
      engineNumber: 13,
      engineId: 'advanced-numerology',
      titleHindi: 'एडवांस अंक ज्योतिष, चाल्डियन एवं लो-शू ग्रिड इंजन',
      moduleSource: 'numerologyEngine.ts + numerologyAdvanced.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `मूलांक: ${baseNums?.birthNumber || 0} · भाग्यांक: ${baseNums?.lifePath || 0}`,
      detailHindi: `पर्सनल ईयर: ${pCycles?.personalYear || 0} · चाल्डियन नामांक: ${chaldean?.root ?? '—'}`
    },
    {
      engineNumber: 14,
      engineId: 'muhurat-sankalp',
      titleHindi: 'शुभ मुहूर्त, चौघड़िया एवं वैदिक संस्कृत संकल्प इंजन',
      moduleSource: 'muhuratEngine.ts + sankalpEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `अभिजीत: ${auspiciousMuhurats.abhijitMuhurat}`,
      detailHindi: `राहुकाल: ${inauspiciousTimings.rahuKaal} · वैदिक संकल्प मंत्र निर्मित`
    },
    {
      engineNumber: 15,
      engineId: 'cosmic-calculation-identities',
      titleHindi: 'वैदिक काल-गणना एवं 8-पद्धति गणितीय सूत्र',
      moduleSource: 'vedicCosmicTime.ts + tenMethodFormulaEngine.ts',
      status: 'VERIFIED_ACTIVE',
      headlineMetricHindi: `कलियुग वर्ष: ${cosmicTime.kaliYugaElapsedYears.toString()} · मन्वन्तर: ${cosmicTime.currentManu.hindiName}`,
      detailHindi: `गणनायोग्य सूत्र: ${fCov.computable} · केवल सत्यापन योग्य गणना`
    }
  ];

  return {
    computedAtISO: targetUtc.toISOString(),
    input,
    engineLedger,
    totalEnginesExecuted: engineLedger.length,

    astronomySummary: {
      lagnaSignHindi: natalAscendant.signHindiName,
      lagnaDegFormatted: natalAscendant.degFormatted,
      moonSignHindi: moonPlanet.signHindiName,
      sunSignHindi: sunPlanet.signHindiName,
      janmaNakshatraHindi: moonPlanet.nakshatraHindiName,
      janmaPada: moonPlanet.pada,
      ayanamshaModel: input.ayanamsha,
      ayanamshaFormatted: natalChart.ayanamsha ? `${natalChart.ayanamsha.toFixed(4)}°` : '0°',
      birthTithiHindi: birthPanchang.tithi.hindiName,
      birthVaraHindi: birthPanchang.vara.hindiName || birthPanchang.vara.name,
      birthYogaHindi: birthPanchang.yoga.hindiName,
      birthKaranaHindi: birthPanchang.karana.hindiName,
      birthSunrise: birthPanchang.sunrise,
      birthSunset: birthPanchang.sunset,
      planets: natalPlanets
    },

    vargaSummary: {
      divisionsCount: VERIFIED_SHODASHAVARGA_DIVISIONS.length,
      d9LagnaSignHindi: ZODIAC_SIGNS[d9LagnaIdx]?.hindiName || '—',
      d10LagnaSignHindi: ZODIAC_SIGNS[d10LagnaIdx]?.hindiName || '—',
      vargottamaPlanetsHindi,
      planetRows: vargaPlanetRows
    },

    shadbalaSummary: {
      strongestPlanetHindi: strongestShadbala.planetHindi,
      strongestRatio: strongestShadbala.ratioPercent,
      weakestPlanetHindi: weakestShadbala.planetHindi,
      weakestRatio: weakestShadbala.ratioPercent,
      averageRatioPercent: avgShadbalaRatio,
      strongestHouseNumber: strongestHouse.houseNumber,
      strongestHouseRupas: Number(strongestHouse.totalRupas.toFixed(2)),
      planetStrengths
    },

    ashtakavargaSummary: {
      totalBindus: ashtakavarga.totalBindus,
      strongestSignHindi: sortedSignBindus[0]?.signHindi || '—',
      strongestSignBindus: sortedSignBindus[0]?.bindus || 0,
      weakestSignHindi: sortedSignBindus[sortedSignBindus.length - 1]?.signHindi || '—',
      weakestSignBindus: sortedSignBindus[sortedSignBindus.length - 1]?.bindus || 0,
      dharmaBindus,
      arthaBindus,
      kamaBindus,
      mokshaBindus,
      signBindus
    },

    dashaSummary: {
      birthBalanceHindi: vimshottariBalance.balanceFormattedHindi,
      vimshottariMahadasha: activeMaha?.hindiLord || '—',
      vimshottariAntardasha: activeAntar?.hindiLord || '—',
      vimshottariPratyantar: activePratyantar?.hindiLord || '—',
      vimshottariWindow: activeAntar ? `${activeAntar.startFormatted} – ${activeAntar.endFormatted}` : '—',
      yoginiMahadasha: activeYoginiMaha?.hindiLord || '—',
      yoginiAntardasha: activeYoginiAntar?.hindiLord || '—',
      yoginiPlanetHindi: activeYoginiMaha?.planetHindiLord || '—'
    },

    kpSummary: {
      ascendant249SubNumber: asc249SubNumber,
      ascendantStarLord: kpAnalysis.cusps[0]?.starLord || '—',
      ascendantSubLord: kpAnalysis.cusps[0]?.subLord || '—',
      moonStarLord: kpAnalysis.planets.find(p => p.name === 'Moon')?.starLord || '—',
      moonSubLord: kpAnalysis.planets.find(p => p.name === 'Moon')?.subLord || '—',
      tenthCuspSubLord: kpAnalysis.cusps[9]?.subLord || '—',
      seventhCuspSubLord: kpAnalysis.cusps[6]?.subLord || '—',
      rulingPlanetsSummary: `लग्न उपनक्षत्र: ${kpAnalysis.rulingPlanets?.lagnaSubLord || kpAnalysis.cusps[0]?.subLord || '—'} · चन्द्र उपनक्षत्र: ${kpAnalysis.rulingPlanets?.moonSubLord || '—'} · वारेश: ${kpAnalysis.rulingPlanets?.dayLord || '—'}`,
      cuspRows: kpAnalysis.cusps.map((c, idx) => {
        const sig = kpAnalysis.houseSignificators.find(h => h.houseNumber === idx + 1);
        return {
          house: idx + 1,
          signName: c.signName,
          degFormatted: c.degFormatted,
          starLord: c.starLord,
          subLord: c.subLord,
          significators: sig ? sig.allPlanetNames.join(', ') : '—'
        };
      })
    },

    jaiminiSummary: {
      atmakarakaHindi: `${akEntry?.planetHindi || '—'} (${akEntry?.signHindiName || ''})`,
      amatyakarakaHindi: `${amkEntry?.planetHindi || '—'} (${amkEntry?.signHindiName || ''})`,
      darakarakaHindi: `${dkEntry?.planetHindi || '—'} (${dkEntry?.signHindiName || ''})`,
      arudhaLagnaSignHindi: jaimini.arudhaLagna.signHindiName,
      upapadaLagnaSignHindi: jaimini.upapadaLagna.signHindiName,
      karakamsaSignHindi: jaimini.karakamsha.signHindiName,
      activeCharaDashaSignHindi: activeCharaDasha ? `${activeCharaDasha.signHindiName} (${activeCharaDasha.startFormatted} – ${activeCharaDasha.endFormatted})` : '—'
    },

    bnnSummary: {
      totalRelations: bnnResult.relations.length,
      yutiCount: bnnResult.relations.filter(r => r.category === 'युति').length,
      trikonaCount: bnnResult.relations.filter(r => r.category === 'त्रिकोण').length,
      jupiterProgressionAge: Number(bnnTiming.ageYears.toFixed(1)),
      jupiterProgressionCycle: bnnTiming.progression.cycle,
      jupiterProgressionSignHindi: bnnTiming.progression.signHindi,
      activeTransitContactsCount: bnnTransitContacts.length,
      topRelations: bnnResult.relations.slice(0, 6).map(r => ({
        pairHindi: `${r.first} – ${r.second}`,
        category: r.category,
        weight: r.weight,
        karakaNote: bnnKaraka(r.first)
      }))
    },

    gocharSummary: {
      janmaNakshatra28: sarvatobhadra.janmaNakshatra28,
      auspiciousTarabalaCount: auspiciousTaras,
      vedhaActivePlanetsCount: sarvatobhadra.janmaNakshatraVedhas.length,
      transitJupiterSignHindi: transitJupiter.signHindiName,
      transitSaturnSignHindi: transitSaturn.signHindiName,
      tarabalaRows: tarabala.planetTarabalaRows.map(r => ({
        planetHindi: r.planetHindiName,
        taraNameHindi: r.taraName,
        isAuspicious: r.isAuspicious
      }))
    },

    specialLagnaAvasthaSummary: {
      horaLagnaSignHindi: specialLagnas.horaLagna.signHindiName,
      ghatikaLagnaSignHindi: specialLagnas.ghatikaLagna.signHindiName,
      induLagnaSignHindi: specialLagnas.induLagna.signHindiName,
      shreeLagnaSignHindi: specialLagnas.shreeLagna.signHindiName,
      pranapadaLagnaSignHindi: specialLagnas.pranapadaLagna.signHindiName,
      varnadaLagnaSignHindi: specialLagnas.varnadaLagna.signHindiName,
      sudarshanaLagnaSignHindi: natalAscendant.signHindiName,
      avasthaRows: avasthas.slice(0, 7).map(a => ({
        planetHindi: a.nameHindi,
        baladiHindi: a.baladi.nameHindi,
        jagradadiHindi: a.jagradadi.nameHindi,
        deeptadiHindi: a.deeptadi.nameHindi,
        vimshopakaScore: Number(a.vimshopaka.shodashavarga.toFixed(2)),
        ishtaPhala: Number(a.ishtaKashta.ishtaPhala.toFixed(1)),
        kashtaPhala: Number(a.ishtaKashta.kashtaPhala.toFixed(1))
      }))
    },

    btrSummary: {
      bestCandidateTime24: topBtr.time24Formatted,
      offsetSeconds: topBtr.offsetSeconds,
      confidence: topBtr.confidence,
      score: topBtr.score,
      pranapadaSignHindi: topBtr.pranapadaSignHindi,
      kundaNakshatraHindi: topBtr.kundaNakshatraHindi,
      pranapadaAligned: topBtr.pranapadaAligned
    },

    numerologySummary: {
      mulank: baseNums?.birthNumber || 1,
      mulankLordHindi: NUMEROLOGY_PLANET_NAMES[baseNums?.birthNumber || 1] || 'सूर्य',
      bhagyank: baseNums?.lifePath || 1,
      bhagyankLordHindi: NUMEROLOGY_PLANET_NAMES[baseNums?.lifePath || 1] || 'सूर्य',
      chaldeanCompound: chaldean?.compound ?? null,
      chaldeanRoot: chaldean?.root ?? null,
      personalYear: pCycles?.personalYear || 1,
      personalMonth: pCycles?.personalMonth || 1,
      activePeriodPlanetHindi: activeNumPeriod?.planet || 'सूर्य',
      loShuGrid
    },

    muhuratSankalpSummary: {
      abhijitMuhurat: auspiciousMuhurats.abhijitMuhurat,
      brahmaMuhurat: auspiciousMuhurats.brahmaMuhurat,
      amritKaal: auspiciousMuhurats.amritKaal,
      rahuKaal: inauspiciousTimings.rahuKaal,
      guruShukraAstaNote: guruShukraAsta.statusHindi,
      activeDayChoghadiyaCount: choghadiya.dayChoghadiya.filter(c => c.nature === 'Auspicious').length,
      sankalpSanskritMantra: sankalp.sanskritMantra,
      sankalpHindiMeaning: sankalp.hindiTranslation
    },

    cosmicTimeSummary: {
      kalpaNameHindi: cosmicTime.currentKalpaHindi || 'श्वेतवाराह कल्प',
      manvantaraNameHindi: cosmicTime.currentManu.hindiName,
      kaliYugaElapsedYears: cosmicTime.kaliYugaElapsedYears.toString(),
      srishtiSamvatYears: cosmicTime.kalpaElapsedYears.toString(),
      mahayugaElapsedYears: cosmicTime.brahmaLifespanElapsedYears.toString()
    },

    formulaSummary: {
      tenMethodComputableCount: fCov.computable,
      tenMethodLagnaD1D9Result: `D1 ${ZODIAC_SIGNS[lagnaD1.signIndex]?.hindiName} (${lagnaD1.degreeInSign.toFixed(2)}°) · D9 ${ZODIAC_SIGNS[lagnaD9]?.hindiName} · सूर्य नक्षत्र #${sunNak.nakshatraIndex + 1} चरण ${sunNak.pada} · केतु ${computedKetu.toFixed(2)}° · अंक (${isoNum.birthNumber}/${isoNum.lifePath})`
    }
  };
}
