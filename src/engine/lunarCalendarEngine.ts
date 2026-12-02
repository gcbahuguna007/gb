/** LunarCalendarEngine: observed Sun–Moon elongation and astronomical tithi boundaries. */
import type { PanchangInfo } from './astronomy.ts';
import type { CalendarProfile } from './calendarProfile.ts';

export const TITHI_HINDI = [
  'प्रतिपदा','द्वितीया','तृतीया','चतुर्थी','पंचमी','षष्ठी','सप्तमी',
  'अष्टमी','नवमी','दशमी','एकादशी','द्वादशी','त्रयोदशी','चतुर्दशी','पूर्णिमा',
  'प्रतिपदा','द्वितीया','तृतीया','चतुर्थी','पंचमी','षष्ठी','सप्तमी',
  'अष्टमी','नवमी','दशमी','एकादशी','द्वादशी','त्रयोदशी','चतुर्दशी','अमावस्या'
] as const;

export interface LunarEphemerisAdapter {
  getMoonSunDifference(date: Date): number;
  findTithiCrossing(refDate: Date, targetDegrees: number, forward: boolean): Date;
  calculateLunarMonthDetails(refDate: Date): {
    amantaName:string; purnimantaName:string; isAdhika:boolean; isKshaya:boolean;
  };
}

export interface LunarTithiInterval {
  tithiNumber: number;
  tithiHindi: string;
  paksha: 'Shukla' | 'Krishna';
  beginUtcMs: number;
  endUtcMs: number;
  /** Only the intersection with the local Hindu sunrise-to-sunrise day. */
  overlapBeginUtcMs: number;
  overlapEndUtcMs: number;
  atSunrise: boolean;
  amantaMonth: string;
  purnimantaMonth: string;
  isAdhikaMonth: boolean;
  isKshayaMonth: boolean;
}
export interface LunarCalendarDay {
  elongationAtSunriseDeg: number;
  sunriseTithi: number;
  sunriseUtcMs: number;
  nextSunriseUtcMs: number;
  occurrences: LunarTithiInterval[];
  kshayaTithiNumbers: number[];
  vriddhiTithiNumbers: number[];
  calculationVersion: string;
}

export function tithiNumberFromElongation(deg: number): number {
  if (!Number.isFinite(deg)) throw new Error('सूर्य-चन्द्र देशांतर-अंतर उपलब्ध नहीं है।');
  return Math.floor((((deg % 360) + 360) % 360) / 12) + 1;
}

/** Calculate actual *complete* start/end boundaries (not a 24-hour approximation). */
export function resolveLunarCalendarDay(
  p: PanchangInfo, profile: CalendarProfile, ephemeris: LunarEphemerisAdapter
): LunarCalendarDay {
  const ts = p.astronomicalTimestamps;
  const sunrise = ts?.sunriseMs;
  const next = ts?.nextSunriseMs;
  if (ts?.hinduSunriseObserved !== true || ts?.sunriseObserved !== true ||
      ts?.nextSunriseObserved !== true || typeof sunrise !== 'number' ||
      typeof next !== 'number' || !Number.isFinite(sunrise) ||
      !Number.isFinite(next) || next <= sunrise || next - sunrise > 48*3600000) {
    throw new Error('दो लगातार वास्तविक सूर्योदय उपलब्ध नहीं हैं।');
  }
  const elongation = ephemeris.getMoonSunDifference(new Date(sunrise + 100));
  const number = tithiNumberFromElongation(elongation);
  if (!Number.isInteger(p.tithi.number) || p.tithi.number !== number) {
    throw new Error('सूर्य-चन्द्र कोणांतर और दैनिक पंचांग की उदया तिथि में विरोध है।');
  }
  const occurrences: LunarTithiInterval[] = [];
  let cursor = sunrise;
  for (let index=0; index<5 && cursor < next; index++) {
    const probe = cursor + 100;
    const n = tithiNumberFromElongation(ephemeris.getMoonSunDifference(new Date(probe)));
    const start = index === 0 ? ts.tithiStartMs : cursor;
    if (!Number.isFinite(start) || start > cursor) {
      throw new Error('तिथि प्रारम्भ-क्षण अविश्वसनीय है।');
    }
    const endDate = index === 0
      ? new Date(ts.tithiEndMs)
      : ephemeris.findTithiCrossing(new Date(probe), (n * 12) % 360, true);
    const end = endDate.getTime();
    // Verify the true Sun–Moon 12° sector boundary using the same ephemeris.
    const actualEndpointAngle = ephemeris.getMoonSunDifference(new Date(end));
    const expectedEndpointAngle = (n*12)%360;
    const endpointResidual = ((actualEndpointAngle-expectedEndpointAngle+540)%360+360)%360-180;
    if (!Number.isFinite(actualEndpointAngle) || Math.abs(endpointResidual)>0.02) {
      throw new Error('तिथि संक्रमण पर सूर्य-चन्द्र कोणांतर सीमा से मेल नहीं खाता।');
    }
    if (!Number.isFinite(end) || end <= cursor || end - cursor > 2*86400000) {
      throw new Error('तिथि का वास्तविक समाप्ति-क्षण अनुपलब्ध है।');
    }
    const refMoment = new Date(cursor + Math.min(1000, Math.floor((Math.min(next,end)-cursor)/2)));
    const month = index === 0 ? null : ephemeris.calculateLunarMonthDetails(refMoment);
    const amanta = index === 0 ? p.samvat?.masaAmavasyanta : month?.amantaName;
    const purnimanta = index === 0 ? p.samvat?.masaPurnimanta : month?.purnimantaName;
    if (!amanta || !purnimanta) throw new Error('अमान्त/पूर्णिमान्त चन्द्र मास उपलब्ध नहीं है।');
    occurrences.push({
      tithiNumber:n, tithiHindi:TITHI_HINDI[n-1], paksha:n<=15?'Shukla':'Krishna',
      beginUtcMs:start, endUtcMs:end, overlapBeginUtcMs:cursor,
      overlapEndUtcMs:Math.min(next,end), atSunrise:index===0,
      amantaMonth:amanta, purnimantaMonth:purnimanta,
      isAdhikaMonth:/^अधिक\s/.test(amanta) || /^अधिक\s/.test(purnimanta),
      isKshayaMonth:/^क्षय\s/.test(amanta) || /^क्षय\s/.test(purnimanta)
    });
    cursor=end;
  }
  if (!occurrences.length || cursor < next) throw new Error('हिन्दू दिवस की सभी तिथि-सीमाएँ उपलब्ध नहीं हैं।');
  const nextTithiNumber = tithiNumberFromElongation(ephemeris.getMoonSunDifference(new Date(next + 100)));
  const skipped: number[] = [];
  const delta = (nextTithiNumber-number+30)%30;
  if (delta > 3) throw new Error('असामान्य तिथि-क्रम; गणना सत्यापित नहीं हुई।');
  for (let i=1;i<delta;i++) skipped.push((number-1+i)%30+1);
  return {
    elongationAtSunriseDeg:elongation, sunriseTithi:number,
    sunriseUtcMs:sunrise, nextSunriseUtcMs:next,
    occurrences, kshayaTithiNumbers:skipped,
    vriddhiTithiNumbers:delta===0?[number]:[],
    calculationVersion:profile.calculationVersion
  };
}
