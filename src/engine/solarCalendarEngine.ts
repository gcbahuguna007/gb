/** SolarCalendarEngine: real daily-engine sidereal Sun + regional ingress-derived month-day. */
import type { PanchangInfo } from './astronomy.ts';
import { dateInProfileZone, previousCivilDate, type CalendarProfile } from './calendarProfile.ts';
import { underlyingSolarConvention, solarDayNumbers, FINDER_REGIONAL_RULE_HINDI } from './finderSolarTraditions.ts';

export const SOLAR_RASHI_HINDI = [
  'मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या',
  'तुला','वृश्चिक','धनु','मकर','कुम्भ','मीन'
] as const;
export interface SolarCalendarDay {
  isoDate: string;
  siderealSunLongitudeDeg: number;
  sauraMasaIndex: number;
  sauraMasaHindi: string;
  pravishte: number;
  /* In existing printed usage 'गते' is an alias for प्रविष्टे, not assumed elapsed days. */
  gate: number;
  /** Distinct arithmetic count: completed civil days since the first solar day (zero based). */
  elapsedDays: number;
  regionalRuleHindi: string;
  firstDayIsoDate: string;
  regionalRule: CalendarProfile['sankrantiDayRule'];
  /** Previous astronomical ingress is provided separately from first civil solar day. */
  precedingIngressUtcMs: number;
  precedingIngressLocalDate: string;
  precedingIngressName: string;
  nextIngressUtcMs: number;
  nextIngressLocalDate: string;
  nextIngressName: string;
  calculationVersion: string;
  accuracyNotice: string;
}

export function resolveSolarCalendarDay(
  p: PanchangInfo, isoDate: string, profile: CalendarProfile,
  ingressResolver?: (start: Date, longitudeDegrees: number) => Date,
  sunLongitudeAt?: (date: Date) => number
): SolarCalendarDay {
  const record = p.sauraVivaran;
  const convention = record?.conventions?.[underlyingSolarConvention(profile.sankrantiDayRule)];
  const ts = p.astronomicalTimestamps;
  if (!ts || ts.hinduSunriseObserved !== true || ts.sunriseObserved !== true ||
      ts.nextSunriseObserved !== true ||
      ((profile.sankrantiDayRule === 'NorthIndiaPravishte' || profile.sankrantiDayRule === 'TamilSunset' ||
        profile.sankrantiDayRule === 'TamilAparahna') && ts.sunsetObserved !== true)) {
    throw new Error('क्षेत्रीय सौर दिन के लिए वास्तविक सूर्योदय/सूर्यास्त अनुपलब्ध है।');
  }
  const lon = record?.sunLongitude;
  if (!Number.isFinite(lon) || typeof lon !== 'number' || lon < 0 || lon >= 360 ||
      !convention || !Number.isInteger(convention.sauraMasaIndex) ||
      convention.sauraMasaIndex < 0 || convention.sauraMasaIndex > 11 ||
      !Number.isInteger(convention.dayOfMonth) ||
      convention.dayOfMonth < 1 || convention.dayOfMonth > 32) {
    throw new Error('सूर्य देशांतर अथवा सौर मास/प्रविष्टे की गणना उपलब्ध नहीं है।');
  }
  // Near an ingress the convention may still assign the day to the previous
  // solar month, although the sunrise Sun has already entered the next sign.
  // Resolve the matching month's own entry, not the currently active entry.
  const monthDiffers = convention.sauraMasaIndex !== record.sauraMasaIndex;
  if (monthDiffers && !ingressResolver) {
    throw new Error('क्षेत्रीय मास और सूर्योदय राशि अलग हैं; पिछली संक्रांति पुनर्गणना आवश्यक है।');
  }
  const shifted = monthDiffers
    ? ingressResolver!(new Date(Date.parse(isoDate+'T00:00:00Z') - 40*86400000), convention.sauraMasaIndex*30).getTime()
    : null;
  const last = shifted ?? record.activeSankrantiUtcMs;
  const next = monthDiffers ? record.activeSankrantiUtcMs : record.nextSankrantiUtcMs;
  const precedingName = monthDiffers
    ? `${SOLAR_RASHI_HINDI[convention.sauraMasaIndex]} संक्रान्ति`
    : record.activeSankrantiNameHindi;
  const nextName = monthDiffers ? record.activeSankrantiNameHindi : record.nextSankrantiNameHindi;
  if (!Number.isFinite(last) || !Number.isFinite(next) || next <= last ||
      !precedingName || !nextName) {
    throw new Error('सटीक संक्रांति-प्रवेश का खगोलीय क्षण उपलब्ध नहीं है।');
  }
  if (sunLongitudeAt) {
    // Root residual is a consistency check WITHIN the installed ephemeris,
    // not evidence of Swiss/JPL absolute accuracy.
    for (const [event, sector] of [[last,convention.sauraMasaIndex],
      [next,(convention.sauraMasaIndex+1)%12]] as const) {
      const actualLongitude = sunLongitudeAt(new Date(event));
      const targetLongitude = sector*30;
      const residual = ((actualLongitude-targetLongitude+540)%360+360)%360-180;
      if (!Number.isFinite(actualLongitude) || Math.abs(residual)>0.001) {
        throw new Error('संक्रांति प्रवेश पर सूर्य का निरयण देशांतर सीमा से मेल नहीं खाता।');
      }
    }
  }
  const firstDay = previousCivilDate(isoDate, convention.dayOfMonth - 1);
  const ingressLocal = dateInProfileZone(last, profile.timezoneId);
  const distance = Math.abs((Date.parse(firstDay+'T00:00:00Z') - Date.parse(ingressLocal+'T00:00:00Z'))/86400000);
  if (distance > 2) {
    throw new Error('सौर मास का पहला दिन और संक्रांति प्रवेश परस्पर संगत नहीं हैं।');
  }
  return {
    isoDate, siderealSunLongitudeDeg: lon,
    sauraMasaIndex: convention.sauraMasaIndex, sauraMasaHindi: convention.sauraMasaHindi,
    pravishte: solarDayNumbers(convention.dayOfMonth).pravishte,
    gate: solarDayNumbers(convention.dayOfMonth).gateAlias,
    elapsedDays: solarDayNumbers(convention.dayOfMonth).elapsedDays,
    regionalRuleHindi: FINDER_REGIONAL_RULE_HINDI[profile.sankrantiDayRule],
    firstDayIsoDate: firstDay, regionalRule: profile.sankrantiDayRule,
    precedingIngressUtcMs:last, precedingIngressLocalDate:ingressLocal,
    precedingIngressName:precedingName,
    nextIngressUtcMs:next, nextIngressLocalDate:dateInProfileZone(next,profile.timezoneId),
    nextIngressName:nextName,
    calculationVersion:profile.calculationVersion,
    accuracyNotice:'स्थानीय astronomy-engine मॉडल; Swiss/JPL-प्रमाणित शुद्धता का दावा नहीं। क्षेत्रीय सौर दिवस तथा पर्व-दिवस अलग हो सकते हैं।'
  };
}

/** A first-day locator uses actual day-of-month calculations, not fixed March/April constants. */
export type DailySolarSnapshot = (isoDate: string) => SolarCalendarDay;
export function findRegionalSolarYearStart(
  gregorianYear: number, monthIndex: 0 | 11, calculateDay: DailySolarSnapshot
): string {
  if (!Number.isInteger(gregorianYear) || gregorianYear < 1900 || gregorianYear > 2100) {
    throw new Error('इस अंग्रेज़ी वर्ष का सौर संवत् समर्थित नहीं है।');
  }
  const month = monthIndex === 11 ? 3 : 4;
  // Fast path uses the real calculated first civil day and verifies it.
  const sampleDate = `${gregorianYear}-${String(month).padStart(2,'0')}-20`;
  try {
    const sample = calculateDay(sampleDate);
    if (sample.sauraMasaIndex === monthIndex && sample.firstDayIsoDate.startsWith(`${gregorianYear}-`)) {
      const first = calculateDay(sample.firstDayIsoDate);
      if (first.sauraMasaIndex === monthIndex && first.pravishte === 1) return sample.firstDayIsoDate;
    }
  } catch { /* A missing sample does not authorize a fabricated first day. */ }
  // Fallback scans observed regional days, never fixed festival dates.
  for (let day = 5; day <= 23; day++) {
    const date = `${gregorianYear}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const solar = calculateDay(date);
    if (solar.sauraMasaIndex === monthIndex && solar.pravishte === 1) return date;
  }
  throw new Error('क्षेत्रीय सौर नववर्ष का खगोलीय प्रथम दिन नहीं मिला; संवत् नहीं दिखाया जाएगा।');
}

/** A sidereal solar Vikram-year label requires an actually resolved regional first day.
 * This is a civil era-number conversion, not an independent ephemeris.
 * Different regional first-month choices are explicitly selected in CalendarProfile.
 */
export function computeSolarVikramSamvat(isoDate: string, regionalFirstDayIsoDate: string): number {
  const format = /^\d{4}-\d{2}-\d{2}$/;
  if (!format.test(isoDate) || !format.test(regionalFirstDayIsoDate) ||
      isoDate.slice(0,4) !== regionalFirstDayIsoDate.slice(0,4)) {
    throw new Error('सौर विक्रम संवत् के वर्षारम्भ का गणना-प्रमाण नहीं मिला।');
  }
  const year = Number(isoDate.slice(0,4));
  if (year < 1900 || year > 2100) throw new Error('इस वर्ष का सौर संवत् समर्थित नहीं है।');
  return year + (isoDate >= regionalFirstDayIsoDate ? 57 : 56);
}
