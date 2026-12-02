/**
 * Authoritative Vedic Dasha Calculation Engine
 * - Vimshottari Dasha: 120-year cycle (Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17)
 * - Yogini Dasha: 36-year classical cycle (Mangala 1, Pingala 2, Dhanya 3, Bhramari 4, Bhadrika 5, Ulka 6, Siddha 7, Sankata 8)
 * High-precision balance of Dasha at birth, Mahadasha, Antardasha, and Pratyantardasha.
 */

import { NAKSHATRAS } from './astronomy.ts';

export interface DashaPeriod {
  lord: string;
  hindiLord: string;
  planetLord?: string;
  planetHindiLord?: string;
  years: number;
  startDate: Date;
  endDate: Date;
  startFormatted: string;
  endFormatted: string;
  isCurrent: boolean;
  level?: number;
  subPeriods?: DashaPeriod[];
}

export const DashaPeriod = {};

export interface DashaBirthBalance {
  nakshatraIndex: number;
  nakshatraName: string;
  nakshatraHindiName: string;
  lord: string;
  hindiLord: string;
  planetLord?: string;
  planetHindiLord?: string;
  totalYears: number;
  elapsedFraction: number;
  remainingFraction: number;
  elapsedYears: number;
  remainingYears: number;
  /** Exact nominal days in the current 365.2425-day/year convention; not rounded Y/M/D. */
  elapsedDaysExact: number;
  remainingDaysExact: number;
  yearsPart: number;
  monthsPart: number;
  daysPart: number;
  balanceFormattedHindi: string;
}

export const DASHA_LORDS = [
  { lord: 'Ketu', hindi: 'केतु', years: 7 },
  { lord: 'Venus', hindi: 'शुक्र', years: 20 },
  { lord: 'Sun', hindi: 'सूर्य', years: 6 },
  { lord: 'Moon', hindi: 'चन्द्र', years: 10 },
  { lord: 'Mars', hindi: 'मंगल', years: 7 },
  { lord: 'Rahu', hindi: 'राहु', years: 18 },
  { lord: 'Jupiter', hindi: 'बृहस्पति', years: 16 },
  { lord: 'Saturn', hindi: 'शनि', years: 19 },
  { lord: 'Mercury', hindi: 'बुध', years: 17 }
];

/**
 * Classical 8 Yogini Dasha Sequence (Brihat Parashara Hora Shastra / Rudrayamala)
 * Total Cycle = 1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 = 36 Years.
 * Starting Yogini Formula:
 * Let Nakshatra number N be 1-based (Ashwini = 1 ... Revati = 27).
 * Remainder R = (N + 3) % 8 (where 1=Mangala, 2=Pingala, 3=Dhanya, 4=Bhramari, 5=Bhadrika, 6=Ulka, 7=Siddha, 0/8=Sankata).
 * In 0-based index (0..7) with 0-based nakIndex (0..26):
 * yoginiIndex = (nakIndex + 3) % 8.
 * Example: Ashwini (nakIndex=0, N=1) -> (1+3)=4 -> 4th Yogini = Bhramari (index 3).
 * Ardra (nakIndex=5, N=6) -> (6+3)%8 = 1 -> 1st Yogini = Mangala (index 0).
 */
export const YOGINI_LORDS = [
  { lord: 'Mangala', hindi: 'मंगला', planetLord: 'Moon', planetHindi: 'चन्द्र', years: 1 },
  { lord: 'Pingala', hindi: 'पिंगला', planetLord: 'Sun', planetHindi: 'सूर्य', years: 2 },
  { lord: 'Dhanya', hindi: 'धान्या', planetLord: 'Jupiter', planetHindi: 'बृहस्पति', years: 3 },
  { lord: 'Bhramari', hindi: 'भ्रामरी', planetLord: 'Mars', planetHindi: 'मंगल', years: 4 },
  { lord: 'Bhadrika', hindi: 'भद्रिका', planetLord: 'Mercury', planetHindi: 'बुध', years: 5 },
  { lord: 'Ulka', hindi: 'उल्का', planetLord: 'Saturn', planetHindi: 'शनि', years: 6 },
  { lord: 'Siddha', hindi: 'सिद्धा', planetLord: 'Venus', planetHindi: 'शुक्र', years: 7 },
  { lord: 'Sankata', hindi: 'संकटा', planetLord: 'Rahu', planetHindi: 'राहु', years: 8 }
];

export const TOTAL_DASHA_YEARS = 120;
export const TOTAL_YOGINI_YEARS = 36;

// Mean Gregorian-calendar year: explicit existing app date convention, 365.2425 days.
const SOLAR_YEAR_DAYS = 365.2425;
const SOLAR_YEAR_MS = SOLAR_YEAR_DAYS * 24 * 3600 * 1000;
/** Explicit date convention; 360-day Savana alternatives must not be silently mixed. */
export const DASHA_YEAR_CONVENTION={id:'MEAN_GREGORIAN_365_2425',days:SOLAR_YEAR_DAYS} as const;
const checkedMoonLongitude=(longitude:number):number=>{
  if(!Number.isFinite(longitude))throw new RangeError('Dasha requires a finite sidereal Moon longitude.');
  const reduced=longitude%360;
  return reduced<0?reduced+360:reduced;
};
/** Snap only sub-10^-12-nakshatra floating point noise at a mathematically exact boundary. */
const nakshatraAt=(normalizedLong:number)=>{
  const length=360/27;
  const position=normalizedLong/length;
  const nearest=Math.round(position);
  const safePosition=Math.abs(position-nearest)<1e-12?nearest:position;
  // The 27th boundary is 360° = 0° Aries. Clamping it to index 26
  // incorrectly produced a zero-balance Revati/Mercury Dasha instead of
  // Ashwini/Ketu (and Yogini Bhramari) in the same tolerance window.
  if (safePosition >= 27) return {index:0,elapsed:0};
  const index=Math.max(0,Math.floor(safePosition));
  return {index,elapsed:Math.max(0,Math.min(1,safePosition-index))};
};
const checkedBirthDate=(birthDate:Date):number=>{
  if(!(birthDate instanceof Date)||!Number.isFinite(birthDate.getTime()))
    throw new RangeError('Dasha requires a valid birth date/time.');
  return birthDate.getTime();
};

/**
 * A rounded *display* of the birth balance, not the duration used to compute
 * Dasha dates. The exact fractional years remain authoritative.
 *
 * A nominal month is 1/12 of the ACTIVE year basis, not a fixed 30-day month.
 * Pick the nearest day/month boundary, so a 29.95-day remainder is displayed
 * as 30 days (error 0.05 day), not 1 month (error ~0.49 day).
 * The displayed approximation is within half a nominal day of exact duration.
 */
function normalizeBalanceYMD(remainingYearsTotal: number): {
  yearsPart: number;
  monthsPart: number;
  daysPart: number;
} {
  const totalDays = Math.max(0, remainingYearsTotal) * SOLAR_YEAR_DAYS;
  const monthDays = SOLAR_YEAR_DAYS / 12;
  let yearsPart = Math.floor(totalDays / SOLAR_YEAR_DAYS);
  const daysAfterYears = Math.max(0, totalDays - yearsPart * SOLAR_YEAR_DAYS);
  let monthsPart = Math.min(11, Math.floor(daysAfterYears / monthDays));
  const daysAfterMonths = Math.max(0, daysAfterYears - monthsPart * monthDays);
  let daysPart = Math.round(daysAfterMonths);

  // Prefer the nearest normalized month whenever its approximation is better
  // than the nearest whole day. A 30-day display is legitimate here: a nominal
  // month is ~30.436875 days, NOT 30 days.
  if (monthDays - daysAfterMonths < Math.abs(daysPart - daysAfterMonths)) {
    monthsPart += 1;
    daysPart = 0;
  }
  if (monthsPart === 12) {
    monthsPart = 0;
    yearsPart += 1;
  }
  return { yearsPart, monthsPart, daysPart };
}

export function getVimshottariBalance(moonLongitude: number): DashaBirthBalance {
  const normalizedLong = checkedMoonLongitude(moonLongitude);
  const position=nakshatraAt(normalizedLong);
  const nakIndex=position.index;
  const nak = NAKSHATRAS[nakIndex] || NAKSHATRAS[0];

  const fractionElapsed=position.elapsed;
  const fractionRemaining = 1 - fractionElapsed;

  const lordIndexAtBirth = nakIndex % 9;
  const birthLord = DASHA_LORDS[lordIndexAtBirth];

  const remainingYearsTotal = birthLord.years * fractionRemaining;
  const elapsedYearsTotal = birthLord.years * fractionElapsed;
  const remainingDaysExact = remainingYearsTotal * SOLAR_YEAR_DAYS;
  const elapsedDaysExact = elapsedYearsTotal * SOLAR_YEAR_DAYS;

  const { yearsPart, monthsPart, daysPart } = normalizeBalanceYMD(remainingYearsTotal);

  const balanceFormattedHindi = `${birthLord.hindi} महादशा शेष: लगभग ${yearsPart} वर्ष, ${monthsPart} माह, ${daysPart} दिन`;

  return {
    nakshatraIndex: nakIndex,
    nakshatraName: nak.name,
    nakshatraHindiName: nak.hindiName,
    lord: birthLord.lord,
    hindiLord: birthLord.hindi,
    totalYears: birthLord.years,
    elapsedFraction: fractionElapsed,
    remainingFraction: fractionRemaining,
    elapsedYears: elapsedYearsTotal,
    remainingYears: remainingYearsTotal,
    elapsedDaysExact,
    remainingDaysExact,
    yearsPart,
    monthsPart,
    daysPart,
    balanceFormattedHindi
  };
}

export function getYoginiBalance(moonLongitude: number): DashaBirthBalance {
  const normalizedLong = checkedMoonLongitude(moonLongitude);
  const position=nakshatraAt(normalizedLong);
  const nakIndex=position.index;
  const nak = NAKSHATRAS[nakIndex] || NAKSHATRAS[0];

  const fractionElapsed=position.elapsed;
  const fractionRemaining = 1 - fractionElapsed;

  // Classical formula: (Nakshatra_1_based + 3) mod 8 => 0-based index is (nakIndex + 3) % 8
  const yoginiIndexAtBirth = (nakIndex + 3) % 8;
  const birthYogini = YOGINI_LORDS[yoginiIndexAtBirth];

  const remainingYearsTotal = birthYogini.years * fractionRemaining;
  const elapsedYearsTotal = birthYogini.years * fractionElapsed;
  const remainingDaysExact = remainingYearsTotal * SOLAR_YEAR_DAYS;
  const elapsedDaysExact = elapsedYearsTotal * SOLAR_YEAR_DAYS;

  const { yearsPart, monthsPart, daysPart } = normalizeBalanceYMD(remainingYearsTotal);

  const balanceFormattedHindi = `${birthYogini.hindi} (${birthYogini.planetHindi}) योगिनी दशा शेष: लगभग ${yearsPart} वर्ष, ${monthsPart} माह, ${daysPart} दिन`;

  return {
    nakshatraIndex: nakIndex,
    nakshatraName: nak.name,
    nakshatraHindiName: nak.hindiName,
    lord: birthYogini.lord,
    hindiLord: birthYogini.hindi,
    planetLord: birthYogini.planetLord,
    planetHindiLord: birthYogini.planetHindi,
    totalYears: birthYogini.years,
    elapsedFraction: fractionElapsed,
    remainingFraction: fractionRemaining,
    elapsedYears: elapsedYearsTotal,
    remainingYears: remainingYearsTotal,
    elapsedDaysExact,
    remainingDaysExact,
    yearsPart,
    monthsPart,
    daysPart,
    balanceFormattedHindi
  };
}

export type DashaPeriodList = DashaPeriod[] & {
  balance?: DashaBirthBalance;
};

/** Date labels, not astronomical instants, are rendered in the birthplace zone. */
export interface DashaBirthplaceTimeZone {
  timezoneId?: string;
  utcOffset?: number;
}

/**
 * Preserve the real UTC start/end instants and convert only their displayed
 * calendar date. A device in another country must not change the printed
 * Vimshottari/Yogini dates. IANA rules include historical DST when available.
 */
export function formatDashaDateAtBirthplace(date: Date, zone: DashaBirthplaceTimeZone): string {
  const timeMs = checkedBirthDate(date);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (zone.timezoneId?.trim()) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone.timezoneId.trim(), year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(date);
      const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
      const month = part('month');
      if (month >= 1 && month <= 12) return `${part('day')} ${months[month - 1]} ${part('year')}`;
    } catch { /* Explicit fixed offset may still be available. */ }
  }
  const offset = Number.isFinite(zone.utcOffset) ? zone.utcOffset! * 3600000 : 0;
  const local = new Date(timeMs + offset);
  return `${local.getUTCDate()} ${months[local.getUTCMonth()]} ${local.getUTCFullYear()}`;
}

/**
 * Without an explicit birthplace zone, date-only labels must be UTC, never
 * dependent on the device's current TZ. The underlying instants are UTC in
 * all cases; callers with a confirmed birthplace always pass its IANA zone.
 * This helper is scoped to the two Dasha timelines: exported formatDate is
 * also consumed by other engines and retains its existing API/behavior.
 */
function formatDashaDateUTC(date: Date): string {
  return formatDashaDateAtBirthplace(date, { utcOffset: 0 });
}

function labelPeriodsAtBirthplace(periods: readonly DashaPeriod[], zone: DashaBirthplaceTimeZone): void {
  for (const period of periods) {
    period.startFormatted = formatDashaDateAtBirthplace(period.startDate, zone);
    period.endFormatted = formatDashaDateAtBirthplace(period.endDate, zone);
    if (period.subPeriods?.length) labelPeriodsAtBirthplace(period.subPeriods, zone);
  }
}

export function calculateVimshottariDasha(
  moonLongitude: number,
  birthDate: Date,
  depth: number = 3, // 1 = Maha, 2 = Antar, 3 = Pratyantar
  birthplaceTimeZone?: DashaBirthplaceTimeZone
): DashaPeriodList {
  const birthTimeMs=checkedBirthDate(birthDate);
  if(!Number.isInteger(depth)||depth<1||depth>5)
    throw new RangeError('Vimshottari depth must be between 1 and 5.');
  const balance = getVimshottariBalance(moonLongitude);
  const nakIndex = balance.nakshatraIndex;
  const lordIndexAtBirth = nakIndex % 9;
  const firstLord = DASHA_LORDS[lordIndexAtBirth];

  const now = new Date();

  // Nominal start of first Mahadasha before birth
  const nominalFirstMahaStartMs = birthTimeMs - balance.elapsedYears * SOLAR_YEAR_MS;
  const firstMahaEndMs = birthTimeMs + balance.remainingYears * SOLAR_YEAR_MS;

  const mahadashas: DashaPeriod[] = [];

  // 1st Mahadasha (starts at birth for native's lifespan, balance displayed)
  const firstMaha: DashaPeriod = {
    lord: firstLord.lord,
    hindiLord: firstLord.hindi,
    years: balance.remainingYears,
    startDate: new Date(birthTimeMs),
    endDate: new Date(firstMahaEndMs),
    startFormatted: formatDashaDateUTC(new Date(birthTimeMs)),
    endFormatted: formatDashaDateUTC(new Date(firstMahaEndMs)),
    isCurrent: now >= birthDate && now < new Date(firstMahaEndMs),
    level: 1
  };

  // Antardashas for 1st Mahadasha: Each has standard length (firstLord.years * aLord.years / 120)
  if (depth >= 2) {
    const antarList: DashaPeriod[] = [];
    let curAntarNominalStart = nominalFirstMahaStartMs;

    for (let j = 0; j < 9; j++) {
      const aIdx = (lordIndexAtBirth + j) % 9;
      const aLord = DASHA_LORDS[aIdx];
      const aYears = (firstLord.years * aLord.years) / 120;
      const aEndMs = j === 8 ? firstMahaEndMs : curAntarNominalStart + aYears * SOLAR_YEAR_MS;

      // Only include Antardashas that end on or after birthDate
      if (aEndMs > birthTimeMs) {
        const effectiveStartMs = Math.max(birthTimeMs, curAntarNominalStart);
        const antarItem: DashaPeriod = {
          lord: aLord.lord,
          hindiLord: aLord.hindi,
          years: (aEndMs - effectiveStartMs) / SOLAR_YEAR_MS,
          startDate: new Date(effectiveStartMs),
          endDate: new Date(aEndMs),
          startFormatted: formatDashaDateUTC(new Date(effectiveStartMs)),
          endFormatted: formatDashaDateUTC(new Date(aEndMs)),
          isCurrent: now >= new Date(effectiveStartMs) && now < new Date(aEndMs),
          level: 2
        };

        // Pratyantardashas if depth >= 3
        if (depth >= 3) {
          antarItem.subPeriods = calculatePratyantardashas(
            aLord,
            aYears,
            curAntarNominalStart,
            aEndMs,
            birthTimeMs,
            now
          );
        }

        antarList.push(antarItem);
      }

      curAntarNominalStart = aEndMs;
    }
    firstMaha.subPeriods = antarList;
  }

  mahadashas.push(firstMaha);

  // Subsequent 8 Mahadashas (full periods)
  let currentStartMs = firstMahaEndMs;

  for (let i = 1; i < 9; i++) {
    const lIdx = (lordIndexAtBirth + i) % 9;
    const l = DASHA_LORDS[lIdx];
    const durationMs = l.years * SOLAR_YEAR_MS;
    const endMs = currentStartMs + durationMs;

    const mahaItem: DashaPeriod = {
      lord: l.lord,
      hindiLord: l.hindi,
      years: l.years,
      startDate: new Date(currentStartMs),
      endDate: new Date(endMs),
      startFormatted: formatDashaDateUTC(new Date(currentStartMs)),
      endFormatted: formatDashaDateUTC(new Date(endMs)),
      isCurrent: now >= new Date(currentStartMs) && now < new Date(endMs),
      level: 1
    };

    if (depth >= 2) {
      const antarList: DashaPeriod[] = [];
      let aStartMs = currentStartMs;

      for (let j = 0; j < 9; j++) {
        const aIdx = (lIdx + j) % 9;
        const aLord = DASHA_LORDS[aIdx];
        const aYears = (l.years * aLord.years) / 120;
        const aDurationMs = aYears * SOLAR_YEAR_MS;
        const aEndMs = j === 8 ? endMs : aStartMs + aDurationMs;

        const antarItem: DashaPeriod = {
          lord: aLord.lord,
          hindiLord: aLord.hindi,
          years: aYears,
          startDate: new Date(aStartMs),
          endDate: new Date(aEndMs),
          startFormatted: formatDashaDateUTC(new Date(aStartMs)),
          endFormatted: formatDashaDateUTC(new Date(aEndMs)),
          isCurrent: now >= new Date(aStartMs) && now < new Date(aEndMs),
          level: 2
        };

        if (depth >= 3) {
          // Never pass 0 as an "unbounded" sentinel: it means 1970-01-01 UTC
          // and silently deletes historical Pratyantardashas for pre-1970 births.
          antarItem.subPeriods = calculatePratyantardashas(aLord, aYears, aStartMs, aEndMs, birthTimeMs, now);
        }

        antarList.push(antarItem);
        aStartMs = aEndMs;
      }

      mahaItem.subPeriods = antarList;
    }

    mahadashas.push(mahaItem);
    currentStartMs = endMs;
  }

  const result = mahadashas as DashaPeriodList;
  result.balance = balance;
  if (birthplaceTimeZone) labelPeriodsAtBirthplace(result, birthplaceTimeZone);
  return result;
}

/**
 * Calculate Classical Yogini Dasha (36-year cycle, repeated across 3 cycles = 108 years)
 * Includes Mahadasha, Antardasha (proportion: mahaYears * antarYears / 36),
 * and Pratyantardasha (proportion: antarYears * pratyantarYears / 36).
 */
export function calculateYoginiDasha(
  moonLongitude: number,
  birthDate: Date,
  cycles: number = 3, // 3 * 36 = 108 years coverage
  depth: number = 3, // 1 = Maha, 2 = Antar, 3 = Pratyantar
  birthplaceTimeZone?: DashaBirthplaceTimeZone
): DashaPeriodList {
  const birthTimeMs=checkedBirthDate(birthDate);
  if(!Number.isInteger(cycles)||cycles<1||cycles>10)
    throw new RangeError('Yogini cycles must be an integer between 1 and 10.');
  if(!Number.isInteger(depth)||depth<1||depth>5)
    throw new RangeError('Yogini depth must be between 1 and 5.');
  const balance = getYoginiBalance(moonLongitude);
  const nakIndex = balance.nakshatraIndex;
  const yoginiIndexAtBirth = (nakIndex + 3) % 8;
  const firstYogini = YOGINI_LORDS[yoginiIndexAtBirth];

  const now = new Date();

  const nominalFirstMahaStartMs = birthTimeMs - balance.elapsedYears * SOLAR_YEAR_MS;
  const firstMahaEndMs = birthTimeMs + balance.remainingYears * SOLAR_YEAR_MS;

  const mahadashas: DashaPeriod[] = [];

  // 1st Yogini Mahadasha (balance at birth)
  const firstMaha: DashaPeriod = {
    lord: firstYogini.lord,
    hindiLord: `${firstYogini.hindi} (${firstYogini.planetHindi})`,
    planetLord: firstYogini.planetLord,
    planetHindiLord: firstYogini.planetHindi,
    years: balance.remainingYears,
    startDate: new Date(birthTimeMs),
    endDate: new Date(firstMahaEndMs),
    startFormatted: formatDashaDateUTC(new Date(birthTimeMs)),
    endFormatted: formatDashaDateUTC(new Date(firstMahaEndMs)),
    isCurrent: now >= birthDate && now < new Date(firstMahaEndMs),
    level: 1
  };

  // Antardashas for 1st Yogini Mahadasha
  if (depth >= 2) {
    const firstAntarList: DashaPeriod[] = [];
    let curAntarNominalStart = nominalFirstMahaStartMs;
    for (let j = 0; j < 8; j++) {
      const aIdx = (yoginiIndexAtBirth + j) % 8;
      const aYogini = YOGINI_LORDS[aIdx];
      const aYears = (firstYogini.years * aYogini.years) / TOTAL_YOGINI_YEARS;
      const aEndMs = j === 7 ? firstMahaEndMs : curAntarNominalStart + aYears * SOLAR_YEAR_MS;

      if (aEndMs > birthTimeMs) {
        const effectiveStartMs = Math.max(birthTimeMs, curAntarNominalStart);
        const antarItem: DashaPeriod = {
          lord: aYogini.lord,
          hindiLord: `${aYogini.hindi} (${aYogini.planetHindi})`,
          planetLord: aYogini.planetLord,
          planetHindiLord: aYogini.planetHindi,
          years: (aEndMs - effectiveStartMs) / SOLAR_YEAR_MS,
          startDate: new Date(effectiveStartMs),
          endDate: new Date(aEndMs),
          startFormatted: formatDashaDateUTC(new Date(effectiveStartMs)),
          endFormatted: formatDashaDateUTC(new Date(aEndMs)),
          isCurrent: now >= new Date(effectiveStartMs) && now < new Date(aEndMs),
          level: 2
        };

        if (depth >= 3) {
          antarItem.subPeriods = calculateYoginiPratyantardashas(
            aIdx,
            aYears,
            curAntarNominalStart,
            aEndMs,
            birthTimeMs,
            now
          );
        }

        firstAntarList.push(antarItem);
      }
      curAntarNominalStart = aEndMs;
    }
    firstMaha.subPeriods = firstAntarList;
  }
  mahadashas.push(firstMaha);

  // Subsequent Yogini periods across requested cycles (default 23 more periods = 24 total = 3 full 36-year cycles)
  const totalPeriods = Math.max(8, cycles * 8);
  let currentStartMs = firstMahaEndMs;

  for (let i = 1; i < totalPeriods; i++) {
    const yIdx = (yoginiIndexAtBirth + i) % 8;
    const yLord = YOGINI_LORDS[yIdx];
    const durationMs = yLord.years * SOLAR_YEAR_MS;
    const endMs = currentStartMs + durationMs;

    const antarList: DashaPeriod[] = [];
    if (depth >= 2) {
      let aStartMs = currentStartMs;
      for (let j = 0; j < 8; j++) {
        const aIdx = (yIdx + j) % 8;
        const aYogini = YOGINI_LORDS[aIdx];
        const aYears = (yLord.years * aYogini.years) / TOTAL_YOGINI_YEARS;
        const aEndMs = j === 7 ? endMs : aStartMs + aYears * SOLAR_YEAR_MS;

        const antarItem: DashaPeriod = {
          lord: aYogini.lord,
          hindiLord: `${aYogini.hindi} (${aYogini.planetHindi})`,
          planetLord: aYogini.planetLord,
          planetHindiLord: aYogini.planetHindi,
          years: aYears,
          startDate: new Date(aStartMs),
          endDate: new Date(aEndMs),
          startFormatted: formatDashaDateUTC(new Date(aStartMs)),
          endFormatted: formatDashaDateUTC(new Date(aEndMs)),
          isCurrent: now >= new Date(aStartMs) && now < new Date(aEndMs),
          level: 2
        };

        if (depth >= 3) {
          // A historical birth instant is the correct lower bound, not Unix epoch zero.
          antarItem.subPeriods = calculateYoginiPratyantardashas(
            aIdx,
            aYears,
            aStartMs,
            aEndMs,
            birthTimeMs,
            now
          );
        }

        antarList.push(antarItem);
        aStartMs = aEndMs;
      }
    }

    mahadashas.push({
      lord: yLord.lord,
      hindiLord: `${yLord.hindi} (${yLord.planetHindi})`,
      planetLord: yLord.planetLord,
      planetHindiLord: yLord.planetHindi,
      years: yLord.years,
      startDate: new Date(currentStartMs),
      endDate: new Date(endMs),
      startFormatted: formatDashaDateUTC(new Date(currentStartMs)),
      endFormatted: formatDashaDateUTC(new Date(endMs)),
      isCurrent: now >= new Date(currentStartMs) && now < new Date(endMs),
      level: 1,
      subPeriods: depth >= 2 ? antarList : undefined
    });

    currentStartMs = endMs;
  }

  const result = mahadashas as DashaPeriodList;
  result.balance = balance;
  if (birthplaceTimeZone) labelPeriodsAtBirthplace(result, birthplaceTimeZone);
  return result;
}

function calculateYoginiPratyantardashas(
  antarYoginiIdx: number,
  antarYears: number,
  antarStartMs: number,
  antarEndMs: number,
  birthTimeClampMs: number,
  now: Date
): DashaPeriod[] {
  const pList: DashaPeriod[] = [];
  let pStartMs = antarStartMs;

  for (let k = 0; k < 8; k++) {
    const pIdx = (antarYoginiIdx + k) % 8;
    const pYogini = YOGINI_LORDS[pIdx];
    const pYears = (antarYears * pYogini.years) / TOTAL_YOGINI_YEARS;
    const pEndMs = k === 7 ? antarEndMs : pStartMs + pYears * SOLAR_YEAR_MS;

    if (pEndMs > birthTimeClampMs) {
      const effStart = Math.max(birthTimeClampMs, pStartMs);
      pList.push({
        lord: pYogini.lord,
        hindiLord: `${pYogini.hindi} (${pYogini.planetHindi})`,
        planetLord: pYogini.planetLord,
        planetHindiLord: pYogini.planetHindi,
        years: (pEndMs - effStart) / SOLAR_YEAR_MS,
        startDate: new Date(effStart),
        endDate: new Date(pEndMs),
        startFormatted: formatDashaDateUTC(new Date(effStart)),
        endFormatted: formatDashaDateUTC(new Date(pEndMs)),
        isCurrent: now >= new Date(effStart) && now < new Date(pEndMs),
        level: 3
      });
    }

    pStartMs = pEndMs;
  }

  return pList;
}

/**
 * Resolves Yogini Dasha subperiods dynamically if not pre-populated.
 */
export function computeYoginiSubPeriods(
  parentPeriod: DashaPeriod,
  ancestors: DashaPeriod[],
  birthDate: Date
): DashaPeriod[] {
  if (parentPeriod.subPeriods && parentPeriod.subPeriods.length > 0) {
    return parentPeriod.subPeriods;
  }
  const nextLevel = (parentPeriod.level ?? 1) + 1;
  if (nextLevel > 5) return [];

  const chain = [...ancestors, parentPeriod];
  const nominalParentYears = chain.reduce((acc, period, idx) => {
    const fullYears = YOGINI_LORDS.find(y => y.lord === period.lord)?.years ?? period.years;
    return idx === 0 ? fullYears : (acc * fullYears) / TOTAL_YOGINI_YEARS;
  }, 0);

  const birthTimeMs = birthDate.getTime();
  const parentStartMs = parentPeriod.startDate.getTime();
  const parentEndMs = parentPeriod.endDate.getTime();
  const nominalStartMs =
    parentStartMs > birthTimeMs
      ? parentStartMs
      : parentEndMs - nominalParentYears * SOLAR_YEAR_MS;
  const startIdx = YOGINI_LORDS.findIndex(y => y.lord === parentPeriod.lord);
  if (startIdx === -1) return [];

  return calculateYoginiPratyantardashas(
    startIdx,
    nominalParentYears,
    nominalStartMs,
    parentEndMs,
    birthTimeMs,
    new Date()
  ).map(sp => ({ ...sp, level: nextLevel }));
}

function calculatePratyantardashas(
  antarLord: (typeof DASHA_LORDS)[number],
  antarYears: number,
  antarStartMs: number,
  antarEndMs: number,
  birthTimeClampMs: number,
  now: Date
): DashaPeriod[] {
  const pList: DashaPeriod[] = [];
  const antarLordIdx = DASHA_LORDS.findIndex(d => d.lord === antarLord.lord);
  let pStartMs = antarStartMs;

  for (let k = 0; k < 9; k++) {
    const pIdx = (antarLordIdx + k) % 9;
    const pLord = DASHA_LORDS[pIdx];
    const pYears = (antarYears * pLord.years) / 120;
    const pEndMs = k === 8 ? antarEndMs : pStartMs + pYears * SOLAR_YEAR_MS;

    if (pEndMs > birthTimeClampMs) {
      const effStart = Math.max(birthTimeClampMs, pStartMs);
      pList.push({
        lord: pLord.lord,
        hindiLord: pLord.hindi,
        years: (pEndMs - effStart) / SOLAR_YEAR_MS,
        startDate: new Date(effStart),
        endDate: new Date(pEndMs),
        startFormatted: formatDashaDateUTC(new Date(effStart)),
        endFormatted: formatDashaDateUTC(new Date(pEndMs)),
        isCurrent: now >= new Date(effStart) && now < new Date(pEndMs),
        level: 3
      });
    }

    pStartMs = pEndMs;
  }

  return pList;
}

export function formatDate(d: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
