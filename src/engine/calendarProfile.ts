/** Panchang Finder-only calculation profile. Never alters natal/other engines. */
import type { AyanamshaSystemChoice } from './astronomy.ts';
import type { FinderSolarConvention } from './finderSolarTraditions.ts';

export type CalendarVikramTradition = 'Chaitradi' | 'GujaratiKartikadi' | 'PunjabiDesiSolar';
export type PunjabiSolarYearStart = 'Chet' | 'Vaisakh';
export type LunarMonthConvention = 'Amanta' | 'Purnimanta';
export type SunriseDefinition = 'ApparentUpperLimb';
export const FINDER_CALCULATION_VERSION = 'finder-calculation-1.1.0';
export const FINDER_EPHEMERIS_SOURCE = 'astronomy-engine / existing astronomy.ts (not Swiss or JPL certified)';

export interface CalendarProfile {
  ayanamsha: AyanamshaSystemChoice;
  latitude: number;
  longitude: number;
  timezoneId: string;
  /** UI offset is metadata only; DST offsets must come from timezoneId. */
  nominalTimezoneHours: number;
  sunriseDefinition: SunriseDefinition;
  sankrantiDayRule: FinderSolarConvention;
  lunarTradition: LunarMonthConvention;
  vikramTradition: CalendarVikramTradition;
  /** Explicit because Punjabi desi calendars have Chet- and Vaisakh-based year starts. */
  punjabiYearStart: PunjabiSolarYearStart;
  calculationVersion: string;
  ephemerisSource: string;
}

export interface CalendarProfileInput extends Partial<CalendarProfile> {
  latitude: number; longitude: number; timezoneId: string; nominalTimezoneHours: number;
}

export function makeCalendarProfile(input: CalendarProfileInput): Readonly<CalendarProfile> {
  const profile: CalendarProfile = {
    ayanamsha: input.ayanamsha ?? 'Lahiri',
    latitude: input.latitude,
    longitude: input.longitude,
    timezoneId: input.timezoneId,
    nominalTimezoneHours: input.nominalTimezoneHours,
    sunriseDefinition: input.sunriseDefinition ?? 'ApparentUpperLimb',
    sankrantiDayRule: input.sankrantiDayRule ?? 'NorthIndiaPravishte',
    lunarTradition: input.lunarTradition ?? 'Purnimanta',
    vikramTradition: input.vikramTradition ?? 'Chaitradi',
    punjabiYearStart: input.punjabiYearStart ?? 'Chet',
    calculationVersion: FINDER_CALCULATION_VERSION,
    ephemerisSource: FINDER_EPHEMERIS_SOURCE
  };
  if (!Number.isFinite(profile.latitude) || Math.abs(profile.latitude) > 90 ||
      !Number.isFinite(profile.longitude) || Math.abs(profile.longitude) > 180 ||
      !Number.isFinite(profile.nominalTimezoneHours) || Math.abs(profile.nominalTimezoneHours) > 14) {
    throw new Error('खोजक का स्थान अथवा समयक्षेत्र अमान्य है।');
  }
  try { new Intl.DateTimeFormat('en-US', { timeZone: profile.timezoneId }).format(new Date()); }
  catch { throw new Error('चयनित IANA समयक्षेत्र अनुपलब्ध है।'); }
  if (profile.ayanamsha !== 'Lahiri') {
    // Existing calculateDailyPanchang does not accept arbitrary ayanamsha.
    throw new Error('मौजूदा दैनिक पंचांग इंजन में खोजक हेतु केवल लाहिड़ी अयनांश समर्थित है।');
  }
  if (profile.sunriseDefinition !== 'ApparentUpperLimb') {
    throw new Error('चुनी गई सूर्योदय परिभाषा की गणना उपलब्ध नहीं है।');
  }
  if (!['NorthIndiaPravishte','OdiaSunrise','TamilSunset','TamilAparahna','BengalMidnight'].includes(profile.sankrantiDayRule)) {
    throw new Error('क्षेत्रीय संक्रांति दिवस नियम अमान्य है।');
  }
  if (!['Chaitradi','GujaratiKartikadi','PunjabiDesiSolar'].includes(profile.vikramTradition) ||
      !['Chet','Vaisakh'].includes(profile.punjabiYearStart) ||
      !['Amanta','Purnimanta'].includes(profile.lunarTradition)) {
    throw new Error('पंचांग परम्परा अमान्य है।');
  }
  return Object.freeze(profile);
}

/** Local civil date is resolved by IANA timezone, never by a fixed UTC offset. */
export function dateInProfileZone(utcMs: number, timezoneId: string): string {
  if (!Number.isFinite(utcMs)) throw new Error('खगोलीय समय अनुपलब्ध है।');
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezoneId, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(utcMs));
  const values = Object.fromEntries(parts.filter(p => p.type !== 'literal').map(p => [p.type,p.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function previousCivilDate(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !Number.isInteger(days) || days < 0 || days > 45) {
    throw new Error('सौर मास के दिनांक से गणना नहीं हो सकी।');
  }
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) - days * 86400000).toISOString().slice(0,10);
}
