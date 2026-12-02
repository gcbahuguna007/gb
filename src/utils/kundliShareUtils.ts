/**
 * Kundli Text Summary & Complete AI Format Export Utilities
 * Formats complete Vedic birth chart data (Panchang, Avakahada, Spashta Graha, Bhava Chalit,
 * Shodashvarga D1-D60, Avasthas, Ashtakavarga, Vimshottari Dasha, Jaimini, Special Lagnas,
 * Yogas/Doshas & structured JSON schema vedic_kundli_ai_v1) for 1-click sharing and AI analysis.
 */

import {
  PlanetPosition,
  HouseCusp,
  ZODIAC_SIGNS,
  formatSpeedKalaVikala,
  getVedicGrahaHindiName,
  calculateDailyPanchang
} from '../engine/astronomy.ts';
import { calculateDivisionalChart } from '../engine/vargaEngine.ts';
import { DashaPeriod } from '../engine/dashaEngine.ts';
import { AshtakavargaAnalysis } from '../engine/ashtakavargaEngine.ts';
import { calculateJaimini } from '../engine/jaiminiEngine.ts';
import { calculateSpecialLagnas } from '../engine/specialLagnaEngine.ts';
import { NAKSHATRA_GANA, NAKSHATRA_NADI, GANA_HINDI, NADI_HINDI, getVashyaCategoryFromLongitude } from '../engine/matchmakingEngine.ts';
import { localTimeToUtc, parseAndValidateLocalDateParts, utcToLocalDetails } from '../engine/timezoneEngine.ts';
import { calculateSankalpInstantAngas } from '../engine/liveSankalpPanchang.ts';
import { shareNativeText } from '../engine/capacitorBridge.ts';
import type {PlanetAvasthaAndBalaResult} from '../engine/planetAvasthaEngine.ts';

export type KundliShareMode = 'text' | 'ai' | 'screenshot';

export interface KundliSharePayload {
  personName: string;
  gender?: 'पुरुष' | 'स्त्री' | 'अन्य' | string;
  birthDateFormatted: string;
  birthTime: string;
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  timezoneId?: string;
  ayanamshaName: string;
  ayanamshaValueFormatted: string;
  chartLabel: string;
  ascendant: HouseCusp;
  d9Ascendant?: HouseCusp;
  planets: PlanetPosition[];
  d9Planets?: PlanetPosition[];
  houses?: HouseCusp[];
  dashaList?: DashaPeriod[];
  ashtakavarga?: AshtakavargaAnalysis;
  planetaryAvasthasAndBala?: readonly PlanetAvasthaAndBalaResult[];
  parsedBirthDate?: Date;
}

const BHAVA_NAMES_HINDI: Record<number, string> = {
  1: 'तनु भाव (लग्न)',
  2: 'धन भाव',
  3: 'सहज / पराक्रम भाव',
  4: 'सुख / मातृ भाव',
  5: 'संतान / विद्या भाव',
  6: 'रोग / रिपु / ऋण भाव',
  7: 'जाया / दांपत्य भाव',
  8: 'आयु / रंध्र भाव',
  9: 'धर्म / भाग्य भाव',
  10: 'कर्म / राज्य भाव',
  11: 'लाभ / आय भाव',
  12: 'व्यय भाव (मोक्ष भाव)'
};

const LORD_ENGLISH_TO_HINDI: Record<string, string> = {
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

function getSignLordHindi(signIndex: number): string {
  const safeIdx = ((Math.round(signIndex) % 12) + 12) % 12;
  const meta = ZODIAC_SIGNS[safeIdx];
  return LORD_ENGLISH_TO_HINDI[meta?.lord || 'Mars'] || meta?.lord || 'मंगल';
}

function cleanPlanetPureHindi(p: PlanetPosition): string {
  const pure = getVedicGrahaHindiName(p.id, p.hindiName);
  if (pure === 'चन्द्र') return 'चंद्र';
  if (pure === 'बृहस्पति') return 'गुरु';
  return pure.replace(/\s*\(.*?\)/g, '').trim();
}

function getBaladiAvastha(signIndex: number, degreeInSign: number): string {
  const isOddSign = signIndex % 2 === 0; // Aries = 0 (1st sign = odd)
  const slice = Math.min(4, Math.floor(Math.max(0, degreeInSign) / 6));
  const oddLabels = ['बाल', 'कुमार', 'युवा', 'वृद्ध', 'मृत'];
  const evenLabels = ['मृत', 'वृद्ध', 'युवा', 'कुमार', 'बाल'];
  return isOddSign ? oddLabels[slice] : evenLabels[slice];
}

function getJagratadiAvastha(dignityHindi?: string): string {
  const d = dignityHindi || '';
  if (d.includes('उच्च') || d.includes('स्वराशि') || d.includes('मूलत्रिकोण')) return 'जाग्रत';
  if (d.includes('मित्र') || d.includes('सम')) return 'स्वप्न';
  return 'सुषुप्त';
}

function getDeeptadiAvastha(p: PlanetPosition): string {
  if (p.isCombust) return 'विकल (अस्त)';
  const d = p.dignityHindi || '';
  if (d.includes('उच्च')) return 'दीप्त';
  if (d.includes('स्वराशि') || d.includes('मूलत्रिकोण')) return 'स्वस्थ';
  if (d.includes('अधिमित्र') || d.includes('मित्र')) return 'मुदित';
  if (d.includes('सम')) return 'शांत';
  if (d.includes('नीच')) return 'दुःखित / दीन';
  return 'पीड़ित';
}

export function resolveCurrentDashaSummary(
  dashaList?: DashaPeriod[],
  targetDate: Date = new Date()
): {
  mahadashaLordHindi: string;
  antardashaLordHindi: string;
  endDateFormatted: string;
} | null {
  if (!dashaList || dashaList.length === 0) return null;
  const targetMs = targetDate.getTime();
  if (!Number.isFinite(targetMs)) return null;

  // Dasha engine uses half-open intervals [start, end). In particular, a
  // boundary instant belongs to the NEXT period, never the preceding one.
  // isCurrent is only a snapshot from the calculation time, not a share-time
  // source of truth; do not fall back to it (or to the first period).
  const atInstant = (periods: readonly DashaPeriod[] | undefined): DashaPeriod | undefined =>
    periods?.filter(period => {
      const start = new Date(period.startDate).getTime();
      const end = new Date(period.endDate).getTime();
      return Number.isFinite(start) && Number.isFinite(end) &&
        start <= targetMs && targetMs < end && start < end;
    }).sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];

  const activeMaha = atInstant(dashaList);
  if (!activeMaha) return null;
  const activeAntar = atInstant(activeMaha.subPeriods);
  return {
    mahadashaLordHindi: activeMaha.hindiLord || activeMaha.lord || '—',
    antardashaLordHindi: activeAntar?.hindiLord || activeAntar?.lord || 'गणना उपलब्ध नहीं',
    endDateFormatted: activeAntar?.endFormatted || activeMaha.endFormatted || '—'
  };
}

/** Shared Nakshatra taxonomy. AI output must never use nakshatraIndex % 3:
 * that differs from the authoritative 36-Guna matching table for many stars.
 */
export function getAiAvakahadaGanaNadi(nakshatraIndex: number): {
  ganaHindi: string;
  nadiHindi: string;
} {
  if (!Number.isInteger(nakshatraIndex) || nakshatraIndex < 0 || nakshatraIndex >= NAKSHATRA_GANA.length ||
      nakshatraIndex >= NAKSHATRA_NADI.length) {
    throw new Error('जन्म नक्षत्र क्रमांक अमान्य है; गण/नाड़ी का अनुमान नहीं लगाया जाएगा।');
  }
  const ganaCode = NAKSHATRA_GANA[nakshatraIndex];
  const nadiCode = NAKSHATRA_NADI[nakshatraIndex];
  return {
    ganaHindi: `${GANA_HINDI[ganaCode]} गण`,
    nadiHindi: `${NADI_HINDI[nadiCode].split(' (')[0]} नाड़ी`
  };
}

/**
 * Formats a concise human-readable Hindi Kundli summary for WhatsApp/Telegram/Clipboard.
 */
export function formatKundliTextShare(
  payload: KundliSharePayload,
  referenceDate: Date = new Date()
): string {
  const safeName = payload.personName?.trim() || 'जातक';
  const safeGender = payload.gender || 'अज्ञात';
  const safeDob = payload.birthDateFormatted || '—';
  const safeTob = payload.birthTime || '—';
  const safePlace = payload.birthPlace || 'भारत';
  const asc = payload.ascendant;
  const moon = payload.planets.find(p => p.id === 'moon') || payload.planets[0];
  const dashaSum = resolveCurrentDashaSummary(payload.dashaList, referenceDate);

  const lines: string[] = [
    '🔱 *ज्योतिषाचार्य गणेश बहुगुणा — वैदिक जन्म कुंडली सार* 🔱',
    '━━━━━━━━━━━━━━━━━━━━',
    `👤 *नाम:* ${safeName} (${safeGender})`,
    `📅 *जन्म दिनांक:* ${safeDob} | ⏰ *समय:* ${safeTob}`,
    `📍 *जन्म स्थान:* ${safePlace}`,
    `🧭 *अयनांश:* ${payload.ayanamshaName || 'Lahiri'} (${payload.ayanamshaValueFormatted || '24.00°'})`,
    '━━━━━━━━━━━━━━━━━━━━',
    `✨ *लग्न (Ascendant):* ${asc.signHindiName} (${asc.degFormatted})`,
    `🌙 *जन्म राशि:* ${moon?.signHindiName || '—'} | *नक्षत्र:* ${moon?.nakshatraHindiName || '—'} (चरण ${moon?.pada || 1})`,
    dashaSum
      ? `⏳ *वर्तमान विंशोत्तरी दशा:* ${dashaSum.mahadashaLordHindi} महादशा${dashaSum.antardashaLordHindi === 'गणना उपलब्ध नहीं' ? ' (अंतर्दशा विवरण उपलब्ध नहीं)' : ` में ${dashaSum.antardashaLordHindi} अंतर्दशा`} (${dashaSum.endDateFormatted} तक)`
      : '⏳ *वर्तमान विंशोत्तरी दशा:* गणना उपलब्ध नहीं',
    '━━━━━━━━━━━━━━━━━━━━',
    '🪐 *ग्रह स्थिति (D1 लग्न कुंडली):*'
  ];

  for (const p of payload.planets) {
    const pureName = cleanPlanetPureHindi(p);
    const retro = p.isRetrograde ? ' (वक्री)' : '';
    const comb = p.isCombust ? ' (अस्त)' : '';
    lines.push(
      `• *${pureName}:* ${p.signHindiName} ${p.degFormatted} | भाव ${p.house} | ${p.nakshatraHindiName}-${p.pada}${retro}${comb}`
    );
  }

  return lines.join('\n');
}

/**
 * Formats the Complete 12-Section + Structured JSON AI Astrology Export (`vedic_kundli_ai_v1`).
 */
export function formatKundliAiShare(
  payload: KundliSharePayload,
  referenceDate: Date = new Date()
): string {
  const safeName = payload.personName?.trim() || 'जातक';
  const safeGender = payload.gender || 'अज्ञात';
  const safeTob = payload.birthTime || '—';
  const safePlace = payload.birthPlace || 'जन्मस्थान उपलब्ध नहीं';
  if(!Number.isFinite(payload.latitude)||!Number.isFinite(payload.longitude)||
    !Number.isFinite(payload.timezoneOffset))
    throw Error('जन्मस्थान के वास्तविक निर्देशांक/समय-क्षेत्र उपलब्ध नहीं; अनुमानित स्थान नहीं भरा जाएगा।');
  const safeLat = payload.latitude;
  const safeLon = payload.longitude;
  const safeTz = payload.timezoneOffset;
  const timezoneId = payload.timezoneId?.trim() || undefined;
  const rawBirthDate = payload.birthDateFormatted?.trim() || '';
  // The displayed DOB is DD/MM/YYYY in KundliManagerView. Also accept DD-MM-YYYY
  // and ISO YYYY-MM-DD (or its timestamp prefix), using the shared strict parser.
  // Parsing a Date string with `new Date` would change civil days in some zones.
  let formattedBirthDateIso: string | null = null;
  if (rawBirthDate) {
    try { formattedBirthDateIso = parseAndValidateLocalDateParts(rawBirthDate).normalizedDateStr; }
    catch { /* A validated UTC birth instant can recover the local date. */ }
  }
  let localBirthDateIso = formattedBirthDateIso;
  let birthDateObj = payload.parsedBirthDate instanceof Date &&
    Number.isFinite(payload.parsedBirthDate.getTime()) ? payload.parsedBirthDate : null;
  if (!birthDateObj && localBirthDateIso && safeTob !== '—') {
    // Reconstruct only from complete, validated birth facts; DST folds/gaps throw.
    birthDateObj = localTimeToUtc(localBirthDateIso, safeTob,
      { timezoneId, timezone: safeTz });
  }
  const localFromInstant = birthDateObj
    ? utcToLocalDetails(birthDateObj, timezoneId, safeTz).formattedDate
    : null;
  if (localBirthDateIso && localFromInstant && localBirthDateIso !== localFromInstant) {
    throw new Error('जन्मतिथि और वास्तविक जन्मक्षण का स्थानीय दिनांक अलग है; AI कॉपी से पहले जन्म-विवरण जाँचें।');
  }
  localBirthDateIso = localBirthDateIso || localFromInstant;
  if (!localBirthDateIso) {
    throw new Error('जन्मतिथि का मान्य प्रारूप/जन्मक्षण उपलब्ध नहीं; अधूरा जन्म-पंचांग AI कॉपी में नहीं भेजा जाएगा।');
  }
  // Preserve the entered date for display only when it passed strict validation.
  const safeDob = formattedBirthDateIso ? rawBirthDate : localBirthDateIso;

  const asc = payload.ascendant;
  const d9Result =
    payload.d9Planets && payload.d9Ascendant
      ? { planets: payload.d9Planets, ascendant: payload.d9Ascendant }
      : calculateDivisionalChart(payload.planets, asc, 9);

  const d9Map = new Map<string, PlanetPosition>();
  for (const p of d9Result.planets) {
    d9Map.set(p.id, p);
  }

  const moon = payload.planets.find(p => p.id === 'moon');
  if(!moon)throw Error('चन्द्रमा की जन्मस्थिति उपलब्ध नहीं; अधूरी कुंडली कॉपी नहीं की गई।');

  // The civil Panchang is sunrise-based. When an exact UTC natal instant exists,
  // evaluate the five angas AT BIRTH, not at sunrise; for birth before Hindu
  // sunrise the weekday is resolved by calculateDailyPanchang(Date, ...).
  const sunrisePanchang = calculateDailyPanchang(
    birthDateObj || localBirthDateIso, safeLat, safeLon, timezoneId || safeTz
  );
  const birthPanchang = birthDateObj
    ? calculateSankalpInstantAngas(birthDateObj, sunrisePanchang)
    : sunrisePanchang;
  const birthPanchangReference = birthDateObj ? 'जन्मक्षण' : 'सूर्योदय-आधारित (जन्म समय अनुपलब्ध)';

  // Avakahada Chakra
  const signMod4 = (moon?.signIndex ?? 0) % 4;
  const varnaHindi =
    signMod4 === 3 ? 'ब्राह्मण' : signMod4 === 0 ? 'क्षत्रिय' : signMod4 === 1 ? 'वैश्य' : 'शूद्र';
  // Use the same longitude-sensitive 5-Vashya taxonomy as the matching
  // engine and Janma Panchang (Dhanu/Makara half-sign boundaries included).
  if (!Number.isFinite(moon.longitude)) {
    throw new Error('जन्म चन्द्रमा का सटीक देशांतर उपलब्ध नहीं; वश्य वर्ग का अनुमान नहीं लगाया जाएगा।');
  }
  const vashyaHindi = getVashyaCategoryFromLongitude(moon.longitude).hindi;
  const nakIdx = moon.nakshatraIndex;
  const { nadiHindi, ganaHindi } = getAiAvakahadaGanaNadi(nakIdx);

  // Shodashvarga 16 Divisional Charts
  const shodashDivisions = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
  const shodashNameMap: Record<number, string> = {
    1: 'D1 लग्न',
    2: 'D2 होरा',
    3: 'D3 द्रेष्काण',
    4: 'D4 चतुर्थांश',
    7: 'D7 सप्तांश',
    9: 'D9 नवांश',
    10: 'D10 दशमांश',
    12: 'D12 द्वादशांश',
    16: 'D16 षोडशांश',
    20: 'D20 विंशांश',
    24: 'D24 चतुर्विंशांश',
    27: 'D27 भांश',
    30: 'D30 त्रिशांश',
    40: 'D40 खवेदांश',
    45: 'D45 अक्षवेदांश',
    60: 'D60 षष्ट्यंश'
  };

  const shodashvargasJson: Record<string, Record<string, string>> = {};
  const shodashTableLines: string[] = [];

  for (const div of shodashDivisions) {
    const vChart = calculateDivisionalChart(payload.planets, asc, div);
    const label = shodashNameMap[div] || `D${div}`;
    const rowMap: Record<string, string> = {
      लग्न: vChart.ascendant.signHindiName
    };
    const cells: string[] = [`लग्न: ${vChart.ascendant.signHindiName}`];
    for (const vp of vChart.planets) {
      const pName = cleanPlanetPureHindi(vp);
      rowMap[pName] = `${vp.signHindiName} (भाव ${vp.house})`;
      cells.push(`${pName}: ${vp.signHindiName}`);
    }
    shodashvargasJson[`D${div}`] = rowMap;
    shodashTableLines.push(`- **${label}:** ${cells.join(' | ')}`);
  }

  // Jaimini & Special Lagnas
  const jaimini = birthDateObj ? calculateJaimini(payload.planets, asc, birthDateObj) : null;
  const specialLagnas = birthDateObj ? calculateSpecialLagnas(
    birthDateObj,
    safeLat,
    safeLon,
    payload.planets,
    asc,
    ['Lahiri','Raman','KP'].includes(payload.ayanamshaName)
      ?payload.ayanamshaName as 'Lahiri'|'Raman'|'KP':'Lahiri'
  ) : null;

  // Manglik Evaluation
  const mars = payload.planets.find(p => p.id === 'mars');
  const isManglikFromLagna = mars ? [1, 4, 7, 8, 12].includes(mars.house) : false;
  const marsHouseFromMoon =
    mars && moon ? ((mars.signIndex - moon.signIndex + 12) % 12) + 1 : 0;
  const isManglikFromMoon = [1, 4, 7, 8, 12].includes(marsHouseFromMoon);

  // Planetary Avasthas
  const avasthasRows = payload.planets.map(p => {
    const pName = cleanPlanetPureHindi(p);
    const baladi = getBaladiAvastha(p.signIndex, p.degreeInSign);
    const jagratadi = getJagratadiAvastha(p.dignityHindi);
    const deeptadi = getDeeptadiAvastha(p);
    const dStr = p.dignity || '';
    const measured=payload.planetaryAvasthasAndBala?.find(row=>row.planetId===p.id);
    const realVimshopaka=measured?.vimshopaka?.shodashavarga;
    const vimshopaka=typeof realVimshopaka==='number'&&Number.isFinite(realVimshopaka)
      ?`${realVimshopaka.toFixed(2)} / 20`:'गणना उपलब्ध नहीं';
    return {
      planetHindi: pName,
      baladi:measured?.baladi?.nameHindi??baladi,
      jagratadi:measured?.jagradadi?.nameHindi??jagratadi,
      deeptadi:measured?.deeptadi?.nameHindi??deeptadi,
      vimshopaka
    };
  });

  // Houses 1..12
  const houseRows: string[] = [];
  for (let h = 1; h <= 12; h++) {
    const actualHouse=payload.houses?.find(row=>row.houseNumber===h);
    const hSignIdx = actualHouse?.signIndex;
    const hSign = hSignIdx===undefined?null:ZODIAC_SIGNS[hSignIdx];
    const hLordHindi=hSignIdx===undefined?'गणना उपलब्ध नहीं':getSignLordHindi(hSignIdx);
    const occ = payload.planets
      .filter(p => p.house === h)
      .map(p => `${cleanPlanetPureHindi(p)} (${p.degFormatted})`);
    houseRows.push(
      `| भाव ${h} (${BHAVA_NAMES_HINDI[h]}) | ${hSign?.hindiName??'गणना उपलब्ध नहीं'} | ${hLordHindi} | ${
        occ.length > 0 ? occ.join(', ') : 'रिक्त'
      } |`
    );
  }

  // Dasha Summary
  const dashaSummary = resolveCurrentDashaSummary(payload.dashaList, referenceDate);
  const mahaSequenceLines = (payload.dashaList || []).map(
    d => `- **${d.hindiLord} महादशा:** ${d.startFormatted} से ${d.endFormatted}`
  );

  // SAV Bindus
  const savArray = payload.ashtakavarga?.sav?.length===12?payload.ashtakavarga.sav:null;
  const savTotal = savArray?payload.ashtakavarga?.totalBindus??savArray.reduce((a,b)=>a+b,0):null;
  const savBySignNumber: Record<string, number> = {};
  savArray?.forEach((pts, idx) => {
    savBySignNumber[`${idx + 1}_${ZODIAC_SIGNS[idx].hindiName}`] = pts;
  });

  const structuredJson = {
    schema: 'vedic_kundli_ai_v1',
    native: {
      name: safeName,
      gender: safeGender,
      birthDate: safeDob,
      birthTime: safeTob,
      birthPlace: safePlace,
      latitude: safeLat,
      longitude: safeLon,
      timezoneOffset: safeTz,
      ayanamsha: payload.ayanamshaName || 'Lahiri',
      ayanamshaValue: payload.ayanamshaValueFormatted || '24.00°'
    },
    ascendant: {
      signIndex: asc.signIndex,
      signHindi: asc.signHindiName,
      degreeFormatted: asc.degFormatted,
      d9SignHindi: d9Result.ascendant.signHindiName
    },
    planetsD1AndD9: payload.planets.map(p => {
      const d9p = d9Map.get(p.id);
      return {
        id: p.id,
        planetHindi: cleanPlanetPureHindi(p),
        d1SignHindi: p.signHindiName,
        d1House: p.house,
        degreeFormatted: p.degFormatted,
        nakshatraHindi: p.nakshatraHindiName,
        pada: p.pada,
        retrograde: Boolean(p.isRetrograde),
        combust: Boolean(p.isCombust),
        dailySpeedKalaVikala: p.speedKalaVikala || formatSpeedKalaVikala(p.speed ?? 0),
        d9SignHindi: d9p?.signHindiName || '—',
        d9House: d9p?.house??null
      };
    }),
    shodashvargas: shodashvargasJson,
    planetaryAvasthas: avasthasRows,
    sarvashtakavargaBySignNumber: savBySignNumber,
    sarvashtakavargaTotal: savTotal,
    currentVimshottariDasha: dashaSummary,
    completeVimshottariDasha:payload.dashaList??null,
    housesD1:payload.houses??null,
    calculatedPlanetAvasthasAndBala:payload.planetaryAvasthasAndBala??null,
    completeAshtakavarga:payload.ashtakavarga??null,
    birthPanchang: {
      reference: birthPanchangReference,
      localBirthDate: localBirthDateIso,
      calculationAyanamsha: 'Lahiri',
      weekday: birthPanchang.vara.hindiName,
      tithi: `${birthPanchang.tithi.pakshaHindi} ${birthPanchang.tithi.hindiName}`,
      nakshatra: birthPanchang.nakshatra.hindiName,
      yoga: birthPanchang.yoga.hindiName,
      karana: birthPanchang.karana.hindiName
    },
    avakahada: {nakshatraIndex: nakIdx, varna: varnaHindi, vashya: vashyaHindi,
      gana: ganaHindi, nadi: nadiHindi}
  };

  const ascNakshatraHindi =
    (asc as HouseCusp & { nakshatraHindiName?: string }).nakshatraHindiName ||
    asc.nakshatraName ||
    '—';
  const ascPada = (asc as HouseCusp & { pada?: number }).pada || 1;

  const sections: string[] = [
    '# AI ज्योतिष विश्लेषण इनपुट (Vedic Kundli AI Format)',
    '',
    '### AI ज्योतिषी निर्देश (System Instructions for AI)',
    'आप एक विद्वान पारंपरिक वैदिक ज्योतिषाचार्य हैं। बृहत्पाराशर होराशास्त्र (BPHS), सारावली, फलदीपिका एवं जैमिनी सूत्र के शास्त्रीय सिद्धांतों के आधार पर नीचे दिए गए प्रामाणिक गणितीय कुंडली डेटा का गहन विश्लेषण करें।',
    '',
    "## 1. जातक जन्म विवरण (Native's Birth Details)",
    `- **नाम:** ${safeName} (${safeGender})`,
    `- **जन्म दिनांक एवं समय:** ${safeDob} | ${safeTob}`,
    `- **जन्म स्थान:** ${safePlace} (अक्षांश: ${safeLat.toFixed(4)}°, देशांतर: ${safeLon.toFixed(4)}°, UTC+${safeTz})`,
    `- **अयनांश:** ${payload.ayanamshaName || 'Lahiri'} (${payload.ayanamshaValueFormatted || '24.00°'})`,
    '',
    '## 2. जन्मकालिक पंचांग (Panchang at Birth)',
    `- **पंचांग संदर्भ:** ${birthPanchangReference} | स्थानीय दिनांक: ${localBirthDateIso} | पंचांग अयनांश: लाहिड़ी`,
    `- **वार:** ${birthPanchang?.vara.hindiName??'गणना उपलब्ध नहीं'}`,
    `- **तिथि:** ${birthPanchang?`${birthPanchang.tithi.pakshaHindi} ${birthPanchang.tithi.hindiName}`:'गणना उपलब्ध नहीं'}`,
    `- **जन्म नक्षत्र:** ${moon.nakshatraHindiName||birthPanchang?.nakshatra.hindiName||'गणना उपलब्ध नहीं'} (चरण ${moon.pada??'अज्ञात'})`,
    `- **योग:** ${birthPanchang?.yoga.hindiName??'गणना उपलब्ध नहीं'} | **करण:** ${birthPanchang?.karana.hindiName??'गणना उपलब्ध नहीं'}`,
    '',
    '## 3. अवकहड़ा चक्र (Avakahada Chakra / Astrological Constitution)',
    `- **लग्न:** ${asc.signHindiName} (${asc.degFormatted}) | **लग्नेश:** ${getSignLordHindi(asc.signIndex)}`,
    `- **जन्म राशि:** ${moon?.signHindiName || '—'} | **राशीश:** ${getSignLordHindi(moon?.signIndex ?? 0)}`,
    `- **वर्ण:** ${varnaHindi} | **वश्य:** ${vashyaHindi} | **गण:** ${ganaHindi} | **नाड़ी:** ${nadiHindi}`,
    '',
    '## 4. स्पष्ट लग्न एवं नवग्रह विस्तृत तालिका (Ascendant & 9 Grahas Table)',
    '| ग्रह | D1 राशि | अंश | भाव | नक्षत्र (चरण) | D9 नवांश | दैनिक गति (कला/विकला) | स्थिति |',
    '|---|---|---|---|---|---|---|---|',
    `| लग्न | ${asc.signHindiName} | ${asc.degFormatted} | 1 | ${ascNakshatraHindi} (${ascPada}) | ${d9Result.ascendant.signHindiName} | — | लग्न स्पष्ट |`,
    ...payload.planets.map(p => {
      const pureName = cleanPlanetPureHindi(p);
      const d9p = d9Map.get(p.id);
      const speedKv = p.speedKalaVikala || formatSpeedKalaVikala(p.speed ?? 0);
      const status = [
        p.dignityHindi || 'सामान्य',
        p.isRetrograde ? 'वक्री' : 'मार्गी',
        p.isCombust ? 'अस्त' : ''
      ]
        .filter(Boolean)
        .join(', ');
      return `| ${pureName} | ${p.signHindiName} | ${p.degFormatted} | ${p.house} | ${p.nakshatraHindiName} (${p.pada}) | ${
        d9p?.signHindiName || '—'
      } | ${speedKv} | ${status} |`;
    }),
    '',
    '## 5. द्वादश भाव स्थिति (Bhava Chalit / Houses 1 to 12)',
    '| भाव एवं संज्ञा | राशि | भावेश | स्थित ग्रह |',
    '|---|---|---|---|',
    ...houseRows,
    '',
    '## 6. षोडशवर्ग चक्र सारणी (16 Classical Divisional Charts Placements)',
    ...shodashTableLines,
    '',
    '## 7. ग्रह अवस्था एवं बल (Planetary Avasthas & Strengths)',
    '| ग्रह | बालादि अवस्था | जाग्रतादि अवस्था | दीप्तादि अवस्था | विंशोपक बल |',
    '|---|---|---|---|---|',
    ...avasthasRows.map(
      r => `| ${r.planetHindi} | ${r.baladi} | ${r.jagratadi} | ${r.deeptadi} | ${r.vimshopaka} |`
    ),
    '',
    '## 8. अष्टकवर्ग विवरण (Ashtakavarga Analysis)',
    `- **सर्वाष्टकवर्ग (SAV) कुल योग:** ${savTotal===null?'गणना उपलब्ध नहीं':`${savTotal} बिंदु`} (मानक: 337 बिंदु)`,
    `- **राशि अनुसार SAV बिंदु:** ${savArray?savArray
      .map((pts, idx) => `${ZODIAC_SIGNS[idx].hindiName}: ${pts}`)
      .join(' | '):'गणना उपलब्ध नहीं'}`,
    '',
    '## 9. विंशोत्तरी महादशा चक्र (Vimshottari Dasha)',
    `- **जन्म समय दशा शेष:** ${
      payload.dashaList?.[0]
        ? `${payload.dashaList[0].hindiLord} महादशा (${payload.dashaList[0].endFormatted} तक)`
        : 'गणना उपलब्ध नहीं'
    }`,
    `- **वर्तमान सक्रिय दशा:** ${
      dashaSummary
        ? `${dashaSummary.mahadashaLordHindi} महादशा${dashaSummary.antardashaLordHindi === 'गणना उपलब्ध नहीं' ? ' — अंतर्दशा विवरण उपलब्ध नहीं' : ` — ${dashaSummary.antardashaLordHindi} अंतर्दशा`} (${dashaSummary.endDateFormatted} तक)`
        : 'गणना उपलब्ध नहीं'
    }`,
    '- **सम्पूर्ण महादशा अनुक्रम (120 वर्ष):**',
    ...mahaSequenceLines,
    '- **उपलब्ध अन्तर्दशाओं का पूरा क्रम:**',
    ...(payload.dashaList??[]).flatMap(maha=>
      (maha.subPeriods??[]).map(antar=>`  - ${maha.hindiLord} महादशा / ${antar.hindiLord} अन्तर्दशा: ${antar.startFormatted} से ${antar.endFormatted}`)),
    '',
    '## 10. विशेष लग्न एवं जैमिनी चर कारक (Special Lagnas & Jaimini Karakas)',
    `- **आरूढ़ लग्न (AL):** ${specialLagnas?`${specialLagnas.arudhaLagna.signHindiName} (भाव ${specialLagnas.arudhaLagna.house})`:'गणना उपलब्ध नहीं'}`,
    `- **इंदु लग्न (IL):** ${specialLagnas?`${specialLagnas.induLagna.signHindiName} (भाव ${specialLagnas.induLagna.house})`:'गणना उपलब्ध नहीं'}`,
    `- **होरा लग्न (HL):** ${specialLagnas?.horaLagna.signHindiName??'गणना उपलब्ध नहीं'} | **घटी लग्न (GL):** ${specialLagnas?.ghatiLagna.signHindiName??'गणना उपलब्ध नहीं'}`,
    `- **जैमिनी चर कारक:** ${jaimini?.karakas
      .map(k => `${k.code} (${k.hindiName}): ${k.planetHindi}`)
      .join(' | ')??'गणना उपलब्ध नहीं'}`,
    '',
    '## 11. प्रमुख योग एवं मांगलिक विचार (Key Yogas & Doshas)',
    `- **मांगलिक विचार:** लग्न से मंगल भाव ${mars?.house || 1} (${
      isManglikFromLagna ? 'मांगलिक प्रभाव' : 'अमांगलिक / सौम्य'
    }) | चंद्र से मंगल भाव ${marsHouseFromMoon} (${
      isManglikFromMoon ? 'चंद्र से मांगलिक' : 'चंद्र से सौम्य'
    })`,
    '- **पंचमहापुरुष एवं राजयोग विचार:** लग्नेश, पंचमेश, नवमेश एवं दशमेश के परस्पर संबंध और नवांश बल के आधार पर मूल्यांकन करें।',
    '',
    '## 12. AI फलकथन एवं परामर्श निर्देश (AI Astrological Consultation Questions)',
    '1. जातक के व्यक्तित्व, स्वास्थ्य, शिक्षा एवं आजीविका (D1, D9, D10) का विस्तृत विश्लेषण करें।',
    '2. धन, कुटुंब, विवाह एवं भाग्योदय के प्रमुख योगों और वर्तमान दशा-गोचर के प्रभाव को स्पष्ट करें।',
    '3. वैदिक सात्विक उपाय (मंत्र, दान, उपासना एवं जीवनशैली) सुझाएँ।',
    '',
    '```json',
    JSON.stringify(structuredJson, null, 2),
    '```'
  ];

  return sections.join('\n');
}

export async function safeCopyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea copy
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }
  } catch {
    // Ignore
  }
  return false;
}

export async function triggerNativeKundliShare(
  titleOrOptions:
    | string
    | {
        mode?: KundliShareMode;
        title: string;
        textContent: string;
      },
  textArg?: string
): Promise<{ shared: boolean; method: 'native' | 'clipboard'; message: string }> {
  const title =
    typeof titleOrOptions === 'string'
      ? titleOrOptions
      : titleOrOptions.title || 'वैदिक जन्म कुंडली';
  const textContent =
    typeof titleOrOptions === 'string'
      ? textArg || ''
      : titleOrOptions.textContent || '';

  try {
    const shared = await shareNativeText(title, textContent);
    if (shared) {
      return {
        shared: true,
        method: 'native',
        message: 'कुंडली विवरण सफलतापूर्वक शेयर किया गया!'
      };
    }
  } catch {
    // Fallback to clipboard
  }
  const copied = await safeCopyToClipboard(textContent);
  return {
    shared: copied,
    method: 'clipboard',
    message: copied
      ? 'कुंडली विवरण क्लिपबोर्ड पर कॉपी हो गया! अब कहीं भी पेस्ट करें।'
      : 'शेयर करने के लिए टेक्स्ट कॉपी करें।'
  };
}
