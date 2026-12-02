/**
 * Panchang Date Finder — read-only consumer of the existing daily Panchang output.
 * No civil-date guesses are returned: every match comes from calculateDailyPanchang.
 * No natal, dasha, PDF, festival interpretation or cloud dependency.
 */
import type { PanchangInfo, SauraDayConvention } from './astronomy.ts';

export type FinderMode = 'gregorian' | 'solar' | 'lunar' | 'combined';
export type VikramTradition = 'Chaitradi' | 'GujaratiKartikadi' | 'PunjabiDesiSolar';
export type LunarConvention = 'Purnimanta' | 'Amanta';
export type LunarMonthKind = '' | 'normal' | 'adhika' | 'kshaya';
export type TithiBasis = 'sunrise' | 'sunriseDay';

export interface FinderCriteria {
  mode: FinderMode;
  englishDate: string;
  vikramSamvat: string;
  vikramTradition: VikramTradition;
  punjabiYearStart?: 'Chet' | 'Vaisakh';
  solarMonth: string;
  sauraPravishte: string;
  solarConvention: SauraDayConvention;
  lunarMonth: string;
  lunarConvention: LunarConvention;
  lunarMonthKind: LunarMonthKind;
  paksha: '' | 'Shukla' | 'Krishna';
  tithi: string; // 1-15 within chosen paksha, NOT 1-30
  tithiBasis?: TithiBasis; // explicit: sunrise only (default) or sunrise-to-next-sunrise intervals
  weekday: string; // 0..6
  yearFrom: string;
  yearTo: string;
}

export interface FinderWindow {
  startYear: number;
  endYear: number;
  singleDate?: string;
  totalDays: number;
}

export interface FinderResult {
  isoDate: string;
  weekday: string;
  sunrise: string;
  tithi: string;
  paksha: string;
  lunarMonth: string;
  lunarConvention: LunarConvention;
  solarMonth: string;
  solarConvention: SauraDayConvention;
  sauraPravishte: number;
  vikramSamvat: number;
  vikramTradition: VikramTradition;
  punjabiYearStart?: 'Chet' | 'Vaisakh';
  solarFirstDayIsoDate?: string;
  tithiActualStartUtcMs?: number;
  tithiActualEndUtcMs?: number;
  calculationVersion?: string;
  ephemerisSource?: string;
  samvatRuleHindi?: string;
  sankranti: string | null;
  isKshayaTithi: boolean;
  isVriddhiTithi: boolean;
  tithiBasis: TithiBasis;
  tithiOccurrence: 'sunrise' | 'intraday';
  tithiIntervalStartUtcMs?: number;
  tithiIntervalEndUtcMs?: number;
  tithiIntervalLocalStart?: string;
  tithiIntervalLocalEnd?: string;
  sankrantiIngressUtcMs: number | null;
  sankrantiIngressLocalTime: string | null;
}

export const SOLAR_MONTH_OPTIONS = [
  'मेष (वैशाख सौर)', 'वृषभ (ज्येष्ठ सौर)', 'मिथुन (आषाढ़ सौर)',
  'कर्क (श्रावण सौर)', 'सिंह (भाद्रपद सौर)', 'कन्या (आश्विन सौर)',
  'तुला (कार्तिक सौर)', 'वृश्चिक (मार्गशीर्ष सौर)', 'धनु (पौष सौर)',
  'मकर (माघ सौर)', 'कुंभ (फाल्गुन सौर)', 'मीन (चैत्र सौर)'
] as const;
export const LUNAR_MONTH_OPTIONS = [
  'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद',
  'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'
] as const;
export const TITHI_OPTIONS = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी',
  'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी',
  'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा/अमावस्या'
] as const;
export const WEEKDAY_OPTIONS = [
  'रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'
] as const;

export function toAsciiDigits(value: string): string {
  return String(value)
    .replace(/[०-९]/g, ch => String(ch.charCodeAt(0) - 0x0966))
    .replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 0x0660));
}
export function toHindiDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, ch => '०१२३४५६७८९'[Number(ch)]);
}

function parseOptionalInteger(raw: string, field: string, lower: number, upper: number): number | null {
  const s = toAsciiDigits(raw.trim());
  if (s === '') return null;
  if (!/^\d+$/.test(s)) throw new Error(`${field}: केवल पूर्ण संख्या भरें।`);
  const number = Number(s);
  if (!Number.isSafeInteger(number) || number < lower || number > upper) {
    throw new Error(`${field}: ${toHindiDigits(lower)} से ${toHindiDigits(upper)} तक मान्य है।`);
  }
  return number;
}
function daysInYear(year: number): number {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
}
export function parseEnglishDate(raw: string): string {
  const normalized = toAsciiDigits(raw.trim());
  let year: number, month: number, day: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  const indian = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(normalized);
  if (iso) [year, month, day] = iso.slice(1).map(Number);
  else if (indian) [day, month, year] = indian.slice(1).map(Number);
  else throw new Error('अंग्रेज़ी तारीख DD/MM/YYYY या YYYY-MM-DD में दर्ज करें।');
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error('तारीख अमान्य है या समर्थित वर्ष १९००–२१०० से बाहर है।');
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) {
    throw new Error('यह कैलेंडर तारीख मौजूद नहीं है (महीना या लीप-वर्ष जाँचें)।');
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The default (visible in the UI) is the calendar year. Years are a search window, never returned as an answer. */
export function resolveFinderWindow(c: FinderCriteria, currentCalendarYear: number): FinderWindow {
  if (c.mode === 'gregorian') {
    const date = parseEnglishDate(c.englishDate);
    return { singleDate: date, startYear: Number(date.slice(0, 4)), endYear: Number(date.slice(0, 4)), totalDays: 1 };
  }
  const vikram = parseOptionalInteger(c.vikramSamvat, 'विक्रम संवत्', 1850, 2200);
  const solarDay = parseOptionalInteger(c.sauraPravishte, 'प्रविष्टे/गते', 1, 32);
  const tithi = parseOptionalInteger(c.tithi, 'तिथि', 1, 15);
  const weekday = parseOptionalInteger(c.weekday, 'वार', 0, 6);
  const solarMonth = parseOptionalInteger(c.solarMonth, 'सौर मास', 0, 11);
  if (solarMonth !== null && !SOLAR_MONTH_OPTIONS[solarMonth]) throw new Error('अमान्य सौर मास।');
  if (c.lunarMonth && !LUNAR_MONTH_OPTIONS.includes(c.lunarMonth as typeof LUNAR_MONTH_OPTIONS[number])) {
    throw new Error('अमान्य चन्द्र मास।');
  }
  const hasSolar = solarMonth !== null || solarDay !== null;
  const hasLunar = Boolean(c.lunarMonth || c.paksha || tithi !== null);
  if (c.mode === 'solar' && !hasSolar) throw new Error('सौर मास या प्रविष्टे/गते भरें।');
  if (c.mode === 'lunar' && !hasLunar) throw new Error('चन्द्र मास, पक्ष या तिथि में से कम-से-कम एक भरें।');
  if (c.mode === 'combined' && !(hasSolar || hasLunar || vikram !== null || weekday !== null)) {
    throw new Error('संयुक्त खोज के लिए कम-से-कम एक पंचांग विवरण भरें। खाली जानकारी अज्ञात मानी जाती है।');
  }
  if (c.lunarMonthKind && !c.lunarMonth) throw new Error('मास का प्रकार चुनने से पहले चन्द्र मास चुनें।');
  if (c.tithiBasis && !['sunrise', 'sunriseDay'].includes(c.tithiBasis)) {
    throw new Error('अमान्य तिथि खोज पद्धति।');
  }
  const explicitFrom = parseOptionalInteger(c.yearFrom, 'अंग्रेज़ी वर्ष (आरम्भ)', 1900, 2100);
  const explicitTo = parseOptionalInteger(c.yearTo, 'अंग्रेज़ी वर्ष (अन्त)', 1900, 2100);
  if ((explicitFrom === null) !== (explicitTo === null)) {
    throw new Error('वर्ष सीमा के लिए प्रारम्भ और अन्त, दोनों वर्ष भरें; अन्यथा दोनों खाली छोड़ें।');
  }
  // Vikram year constrains the candidate Gregorian range. It does not assert a result.
  const startYear = explicitFrom ?? (vikram === null ? currentCalendarYear : vikram - 57);
  const endYear = explicitTo ?? (vikram === null ? currentCalendarYear : vikram - 56);
  if (!Number.isInteger(startYear) || startYear < 1900 || endYear > 2100 || endYear < startYear) {
    throw new Error('समर्थित खोज सीमा १९००–२१०० है। कृपया अंग्रेज़ी वर्ष-सीमा भरें।');
  }
  if (endYear - startYear > 1) {
    throw new Error('मोबाइल की सुरक्षित सीमा: अधिकतम दो लगातार अंग्रेज़ी वर्ष एक बार में खोजें।');
  }
  let totalDays = 0;
  for (let year = startYear; year <= endYear; year++) totalDays += daysInYear(year);
  return { startYear, endYear, totalDays };
}

function getLunarMonth(p: PanchangInfo, c: FinderCriteria): string | null {
  return (c.lunarConvention === 'Amanta' ? p.samvat?.masaAmavasyanta : p.samvat?.masaPurnimanta) || null;
}
function getSolar(p: PanchangInfo, c: FinderCriteria) {
  // Regional convention must be observed; never substitute the default sāura day.
  return p.sauraVivaran?.conventions?.[c.solarConvention] ?? null;
}

/** A Hindu day's boundaries are consecutive *observed* sunrises, not civil midnights. */
export interface TithiOccurrence {
  number: number;
  startUtcMs: number;
  endUtcMs: number;
  kind: 'sunrise' | 'intraday';
  lunarMonth?: string;
}
export type LunarMonthAtMoment = (utcMs: number, convention: LunarConvention) => string | null;

function lunarMatches(lunar: string | null, c: FinderCriteria): boolean {
  if (!lunar) return !(c.lunarMonth || c.lunarMonthKind);
  // Do not confuse an Adhika or a Kshaya month with its normal namesake.
  if (c.lunarMonth && !(lunar === c.lunarMonth || lunar === `अधिक ${c.lunarMonth}` ||
      lunar === `क्षय ${c.lunarMonth}` || lunar.startsWith(`क्षय ${c.lunarMonth}-`) ||
      lunar.endsWith(`-${c.lunarMonth}`))) return false;
  if (c.lunarMonthKind === 'adhika' && !lunar.startsWith('अधिक ')) return false;
  if (c.lunarMonthKind === 'kshaya' && !lunar.startsWith('क्षय ')) return false;
  if (c.lunarMonthKind === 'normal' && /^(अधिक|क्षय) /.test(lunar)) return false;
  return true;
}

/**
 * Return only astronomically observed tithi intervals. When the second tithi starts
 * within a Hindu day, its moon-month is checked at its actual entry moment, never
 * borrowed from the earlier sunrise. Missing boundary or month evidence fails closed.
 */
export function getTithiOccurrences(
  p: PanchangInfo, c: FinderCriteria
): TithiOccurrence[] {
  const timestamps = p.astronomicalTimestamps;
  const sunrise = timestamps?.sunriseMs ?? timestamps?.hinduSunriseMs;
  const next = timestamps?.nextSunriseMs;
  const firstEnd = timestamps?.tithiEndMs;
  if (timestamps?.hinduSunriseObserved !== true || timestamps?.sunriseObserved !== true ||
      !Number.isFinite(sunrise) || !Number.isFinite(next) ||
      typeof sunrise !== 'number' || typeof next !== 'number' || next <= sunrise ||
      !Number.isInteger(p.tithi?.number) || p.tithi.number < 1 || p.tithi.number > 30) {
    return [];
  }
  // Even for sunrise-only matching, the displayed tithi span must use its
  // observed astronomical end, not a fabricated sunrise-to-sunrise duration.
  // A missing next sunrise or tithi end makes that duration unprovable.
  if (timestamps.nextSunriseObserved !== true || typeof firstEnd !== 'number' ||
      !Number.isFinite(firstEnd) || firstEnd <= sunrise) return [];
  const first: TithiOccurrence = {
    number: p.tithi.number, startUtcMs: sunrise, endUtcMs: Math.min(firstEnd, next),
    kind: 'sunrise', lunarMonth: getLunarMonth(p, c) ?? undefined
  };
  if (c.tithiBasis !== 'sunriseDay' || !c.tithi) return [first];
  const list = [first];
  if (firstEnd < next) {
    const secondEnd = timestamps.nextTithiEndMs;
    if (typeof secondEnd !== 'number' || !Number.isFinite(secondEnd) || secondEnd <= firstEnd) return [];
    const nextNumber = p.tithi.number % 30 + 1;
    list.push({ number: nextNumber, startUtcMs: firstEnd,
      endUtcMs: Math.min(secondEnd, next), kind: 'intraday' });
    // A skipped (kshaya) tithi can end before the next observed sunrise.
    if (secondEnd < next) {
      // We lack the third exact tithi ending, but its nonzero overlap from
      // secondEnd until next sunrise is known astronomically.
      const thirdNumber = nextNumber % 30 + 1;
      list.push({ number: thirdNumber, startUtcMs: secondEnd,
        endUtcMs: next, kind: 'intraday' });
    }
  }
  return list.filter(v => v.endUtcMs > v.startUtcMs);
}

/** Returns the matched interval, not just a boolean, so results cannot mislabel a skipped tithi. */
export function findFinderTithiMatch(
  p: PanchangInfo, c: FinderCriteria, lunarAt?: LunarMonthAtMoment
): TithiOccurrence | null {
  if (c.mode === 'gregorian') {
    return getTithiOccurrences(p, { ...c, tithiBasis: 'sunrise' })[0] ?? null;
  }
  const vikram = parseOptionalInteger(c.vikramSamvat, 'विक्रम संवत्', 1850, 2200);
  if (vikram !== null) {
    // Punjabi solar year depends on a separately observed regional Sangrand.
    // The Worker checks that year against SamvatResolver; never use Chaitradi as a proxy.
    if (c.vikramTradition !== 'PunjabiDesiSolar') {
      const value = c.vikramTradition === 'GujaratiKartikadi'
        ? p.samvat?.gujaratiVikramSamvat : p.samvat?.vikramSamvat;
      if (!Number.isInteger(value) || value !== vikram) return null;
    }
  }
  if (c.mode === 'solar' || c.mode === 'combined') {
    const solarMonth = parseOptionalInteger(c.solarMonth, 'सौर मास', 0, 11);
    const solarDay = parseOptionalInteger(c.sauraPravishte, 'प्रविष्टे/गते', 1, 32);
    if (solarMonth !== null || solarDay !== null) {
      const solar = getSolar(p, c);
      if (!solar) return null;
      if (solarMonth !== null && solar.sauraMasaIndex !== solarMonth) return null;
      if (solarDay !== null && solar.dayOfMonth !== solarDay) return null;
    }
  }
  const weekday = parseOptionalInteger(c.weekday, 'वार', 0, 6);
  if (weekday !== null && p.vara?.dayNumber !== weekday) return null;

  const lunarUsed = c.mode === 'lunar' || c.mode === 'combined';
  const targetTithi = lunarUsed ? parseOptionalInteger(c.tithi, 'तिथि', 1, 15) : null;
  const needsDaytime = lunarUsed && c.tithiBasis === 'sunriseDay' && targetTithi !== null;
  const occurrences = getTithiOccurrences(p, {
    ...c, tithiBasis: needsDaytime ? 'sunriseDay' : 'sunrise'
  });
  for (const occurrence of occurrences) {
    if (lunarUsed) {
      if (c.paksha && (occurrence.number <= 15 ? 'Shukla' : 'Krishna') !== c.paksha) continue;
      if (targetTithi !== null && ((occurrence.number - 1) % 15 + 1) !== targetTithi) continue;
    }
    // Costly lunar-month root-finding is deferred until a tithi candidate
    // actually satisfies the selected paksha/number. Never infer its month
    // from the sunrise snapshot at a transition boundary.
    let lunarMonth = occurrence.lunarMonth;
    if (occurrence.kind === 'intraday' && lunarAt) {
      const midpointAfterStart = occurrence.startUtcMs + Math.min(1000,
        (occurrence.endUtcMs - occurrence.startUtcMs) / 2);
      lunarMonth = lunarAt(midpointAfterStart, c.lunarConvention) ?? undefined;
    }
    if (lunarUsed) {
      if ((c.lunarMonth || c.lunarMonthKind) && !lunarMonth) continue;
      if (!lunarMatches(lunarMonth ?? null, c)) continue;
    }
    return { ...occurrence, lunarMonth };
  }
  return null;
}

export function matchesFinderCriteria(p: PanchangInfo, c: FinderCriteria): boolean {
  // This pure helper needs no external calculation for sunrise matching.
  // Daytime month-boundary matching is handled by the Worker's moon-month resolver.
  return findFinderTithiMatch(p, c) !== null;
}

/** Compare the actual ingress instant to the local CIVIL date, not a puṇyakāla label. */
export function getSankrantiIngressOnLocalDate(p: PanchangInfo, isoDate: string):
  { name: string; utcMs: number; localTime: string } | null {
  const zone = p.astronomicalTimestamps?.timezoneId;
  if (!zone) return null;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const timeFormatter = new Intl.DateTimeFormat('hi-IN', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const candidates = [
    [p.sauraVivaran?.activeSankrantiUtcMs, p.sauraVivaran?.activeSankrantiNameHindi],
    [p.sauraVivaran?.nextSankrantiUtcMs, p.sauraVivaran?.nextSankrantiNameHindi]
  ] as const;
  for (const [utcMs, name] of candidates) {
    if (typeof utcMs !== 'number' || !Number.isFinite(utcMs) || !name) continue;
    const date = new Date(utcMs);
    const parts = Object.fromEntries(formatter.formatToParts(date)
      .filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    if (`${parts.year}-${parts.month}-${parts.day}` === isoDate) {
      return { name, utcMs, localTime: timeFormatter.format(date) };
    }
  }
  return null;
}

export function toFinderResult(
  p: PanchangInfo, date: string, c: FinderCriteria, occurrence?: TithiOccurrence,
  resolvedSamvat?: number
): FinderResult {
  if (p.astronomicalTimestamps?.hinduSunriseObserved !== true ||
      p.astronomicalTimestamps?.sunriseObserved !== true) {
    throw new Error('इस स्थान/तारीख पर वास्तविक सूर्योदय उपलब्ध नहीं है।');
  }
  const solar = getSolar(p, c);
  if ((c.solarConvention === 'NorthIndiaPravishte' || c.solarConvention === 'TamilAparahna') &&
      p.astronomicalTimestamps?.sunsetObserved !== true) {
    throw new Error('चुने हुए सौर नियम के लिए वास्तविक सूर्यास्त उपलब्ध नहीं है।');
  }
  const matched = occurrence ?? getTithiOccurrences(p, { ...c, tithiBasis: 'sunrise' })[0];
  if (matched?.kind === 'intraday' && !matched.lunarMonth) {
    throw new Error('दिन में व्याप्त तिथि का वास्तविक चन्द्र मास सत्यापित नहीं है।');
  }
  const lunar = matched?.lunarMonth ?? getLunarMonth(p, c);
  if (!solar || !lunar || !p.sunrise || !p.tithi?.hindiName || !p.vara?.hindiName || !matched) {
    throw new Error('उक्त तारीख का विश्वसनीय पंचांग विवरण उपलब्ध नहीं है।');
  }
  const vikram = c.vikramTradition === 'PunjabiDesiSolar'
    ? resolvedSamvat : c.vikramTradition === 'GujaratiKartikadi'
      ? p.samvat?.gujaratiVikramSamvat : p.samvat?.vikramSamvat;
  if (!Number.isInteger(vikram)) throw new Error('चुनी हुई विक्रम संवत् परम्परा की गणना उपलब्ध नहीं है।');
  const isSunrise = matched.kind === 'sunrise';
  const tithiNumber = matched.number;
  const paksha = tithiNumber <= 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
  const tithiNames = [
    'प्रतिपदा','द्वितीया','तृतीया','चतुर्थी','पंचमी','षष्ठी','सप्तमी','अष्टमी',
    'नवमी','दशमी','एकादशी','द्वादशी','त्रयोदशी','चतुर्दशी',
    tithiNumber === 15 ? 'पूर्णिमा' : 'अमावस्या'
  ];
  // Correct special 15th name (15=Purnima; 30=Amavasya); the index is 1..15.
  const tithiName = isSunrise ? p.tithi.hindiName
    : tithiNames[(tithiNumber - 1) % 15];
  const ingress = getSankrantiIngressOnLocalDate(p, date);
  const zone = p.astronomicalTimestamps?.timezoneId;
  const intervalFormatter = zone ? new Intl.DateTimeFormat('hi-IN', {
    timeZone: zone, month: 'short', day: 'numeric', hour: '2-digit',
    minute: '2-digit', hourCycle: 'h23'
  }) : null;
  return {
    isoDate: date,
    weekday: p.vara.hindiName,
    sunrise: p.sunrise,
    tithi: tithiName,
    paksha: isSunrise ? p.tithi.pakshaHindi : paksha,
    lunarMonth: lunar,
    lunarConvention: c.lunarConvention,
    solarMonth: solar.sauraMasaHindi,
    solarConvention: c.solarConvention,
    sauraPravishte: solar.dayOfMonth,
    vikramSamvat: vikram as number,
    vikramTradition: c.vikramTradition,
    sankranti: ingress?.name ?? null,
    isKshayaTithi: !isSunrise && p.tithi.isKshaya === true &&
      matched.number === (p.tithi.number % 30 + 1),
    isVriddhiTithi: isSunrise && Boolean(p.tithi.isVriddhi),
    tithiBasis: c.tithiBasis ?? 'sunrise',
    tithiOccurrence: matched.kind,
    tithiIntervalStartUtcMs: matched.startUtcMs,
    tithiIntervalEndUtcMs: matched.endUtcMs,
    tithiIntervalLocalStart: intervalFormatter?.format(new Date(matched.startUtcMs)),
    tithiIntervalLocalEnd: intervalFormatter?.format(new Date(matched.endUtcMs)),
    sankrantiIngressUtcMs: ingress?.utcMs ?? null,
    sankrantiIngressLocalTime: ingress?.localTime ?? null
  };
}

export function* finderDates(window: FinderWindow): Generator<string> {
  if (window.singleDate) { yield window.singleDate; return; }
  for (let year = window.startYear; year <= window.endYear; year++) {
    for (let ms = Date.UTC(year, 0, 1), limit = Date.UTC(year + 1, 0, 1); ms < limit; ms += 86400000) {
      yield new Date(ms).toISOString().slice(0, 10);
    }
  }
}
