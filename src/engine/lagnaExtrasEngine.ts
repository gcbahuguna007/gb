/**
 * Phase391 - sidereal D1-only outer planets + method-explicit upagraha overlay.
 * Calculations are never fed into classical nine-graha interpretation engines.
 * Gulika: beginning of Saturn's eighth-day/night segment (Parashari convention).
 * Mandi: Phaladeepika day/night ghati fractions or selectable Saturn-segment conventions.
 * Classical kala-velas: rising sidereal ascendant at segment start.
 */
import * as Astronomy from 'astronomy-engine';
import {
  calculateAscendant, formatDMS, getAyanamsha, NAKSHATRAS, normalizeDeg,
  type AyanamshaSystemChoice, type HouseCusp, type PlanetPosition, ZODIAC_SIGNS
} from './astronomy.ts';
import type { LagnaExtrasPreferences } from './lagnaExtrasPreferences.ts';
import { resolveSunriseWeekday, resolveUpagrahaDayNight } from './upagrahaBoundaryMath.ts';
import { calculateOuterPlanetMeasurement, type OuterPlanetMotionStatus } from './outerPlanetPrecision.ts';
import { getExactLongitudeSector } from './matchmakingScoringAudit.mjs';
import {
  getUpagrahaSegmentIndex, phaladeepikaMandiFraction, solarUpagrahaLongitudes, upagrahaPointTimeMs
} from './lagnaExtrasMath.ts';
export { getUpagrahaSegmentIndex, phaladeepikaMandiFraction, solarUpagrahaLongitudes, upagrahaPointTimeMs } from './lagnaExtrasMath.ts';

export type LagnaExtrasGroup = 'outer' | 'upagraha';
export interface LagnaExtrasPoint extends PlanetPosition {
  extraGroup: LagnaExtrasGroup;
  calculationBasisHindi: string;
  outerMotionStatus?: OuterPlanetMotionStatus;
}
export interface LagnaExtrasResult {
  points: LagnaExtrasPoint[];
  warningsHindi: string[];
}

const HORA_UPAGRAHAS = [
  { id: 'kala', lord: 'sun', hindi: 'काल', short: 'काल' },
  { id: 'mrityu', lord: 'mars', hindi: 'मृत्यु', short: 'मृ' },
  { id: 'yamaghantaka', lord: 'jupiter', hindi: 'यमघण्टक', short: 'यघ' },
  { id: 'ardhaprahara', lord: 'mercury', hindi: 'अर्धप्रहर', short: 'अप्र' },
  { id: 'gulika', lord: 'saturn', hindi: 'गुलिक', short: 'गुलि' }
] as const;

function createPoint(
  id: string, hindiName: string, short: string, longitude: number, ascSignIndex: number,
  extraGroup: LagnaExtrasGroup, basis: string, speed = 0, latitude = 0, outerMotionStatus?: OuterPlanetMotionStatus
): LagnaExtrasPoint {
  if (!Number.isFinite(longitude) || !Number.isFinite(speed) || !Number.isFinite(latitude) || Math.abs(latitude) > 90) throw new RangeError('Invalid extra planet ecliptic position or speed');
  const loc = normalizeDeg(longitude);
  const signIndex = Math.floor(loc / 30);
  const sign = ZODIAC_SIGNS[signIndex];
  const padaSector = getExactLongitudeSector(loc, 108);
  const nakIndex = Math.floor(padaSector / 4);
  const nak = NAKSHATRAS[nakIndex];
  return {
    id, name: id, hindiName, symbol: '', longitude: loc, latitude,
    speed, isRetrograde: speed < 0, isCombust: false,
    signIndex, signName: sign.name, signHindiName: sign.hindiName,
    degreeInSign: loc % 30, degFormatted: formatDMS(loc % 30),
    nakshatraIndex: nakIndex, nakshatraName: nak.name,
    nakshatraHindiName: nak.hindiName, nakshatraLord: nak.lord,
    pada: (padaSector % 4) + 1,
    house: ((signIndex - ascSignIndex + 12) % 12) + 1,
    dignity: 'Neutral', dignityHindi: 'उपग्रह/बाह्य ग्रह — नवग्रह बल लागू नहीं',
    customChartLabel: short, customColorHex: extraGroup === 'outer' ? '#6D28D9' : '#0369A1',
    extraGroup, calculationBasisHindi: basis, ...(outerMotionStatus ? { outerMotionStatus } : {})
  };
}

function risingSiderealAscendant(date: Date, latitude: number, longitude: number, aya: AyanamshaSystemChoice): number {
  const at = new Astronomy.AstroTime(date);
  const apparentAyanamsha = getAyanamsha(at.ut + 2451545, aya) + Astronomy.e_tilt(at).dpsi / 3600;
  const ramc = normalizeDeg(Astronomy.SiderealTime(at) * 15 + longitude);
  const tropicalAsc = calculateAscendant(ramc, latitude, Astronomy.e_tilt(at).tobl);
  return normalizeDeg(tropicalAsc - apparentAyanamsha);
}

/** Astronomical day/night boundaries; never infer night from civil midnight. */
function findBirthDaylightInterval(date: Date, latitude: number, longitude: number, sunriseMethod: LagnaExtrasPreferences['sunriseMethod']) {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  const at = new Astronomy.AstroTime(date);
  const findSolarEvent = (direction: number, from: Astronomy.AstroTime, limitDays: number) =>
    sunriseMethod === 'hinduCenter'
      // Same zero-altitude solar-centre convention as the app's Hindu sunrise/ishta-kala.
      ? Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, direction, from, limitDays, 0)
      : Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, direction, from, limitDays);
  // The backward search starts 1 ms after birth, allowing an exactly
  // coincident sunrise to belong to the NEW Hindu day.
  const priorSunrise = findSolarEvent(+1, new Astronomy.AstroTime(new Date(date.getTime() + 1)), -3);
  if (!priorSunrise) return null;
  // Always search for the next event AFTER the PREVIOUS sunrise, not after
  // birth. Otherwise an inclusive search at exact sunrise can select the same
  // event twice, and an event near birth can silently break the interval.
  const nextSunrise = findSolarEvent(+1, new Astronomy.AstroTime(new Date(priorSunrise.date.getTime() + 1000)), 4);
  if (!nextSunrise) return null;
  const sunset = findSolarEvent(-1, new Astronomy.AstroTime(new Date(priorSunrise.date.getTime() + 1000)), 3);
  if (!sunset) return null;
  try {
    const resolved = resolveUpagrahaDayNight(date.getTime(), priorSunrise.date.getTime(),
      sunset.date.getTime(), nextSunrise.date.getTime());
    return { sunrise: priorSunrise.date, sunset: sunset.date, nextSunrise: nextSunrise.date,
      startMs: resolved.startMs, endMs: resolved.endMs, isDay: resolved.isDay };
  } catch {
    return null;
  }
}

export function calculateLagnaExtras(args: {
  birthUtc: Date; latitude: number; longitude: number;
  ayanamsha: AyanamshaSystemChoice; ascendant: HouseCusp;
  natalPlanets: readonly PlanetPosition[];
  timezoneId?: string; utcOffsetHours?: number;
  preferences: LagnaExtrasPreferences;
}): LagnaExtrasResult {
  const { birthUtc, latitude, longitude, ayanamsha, ascendant, natalPlanets, preferences } = args;
  const points: LagnaExtrasPoint[] = [];
  const warningsHindi: string[] = [];
  if (!preferences.enabled) return { points, warningsHindi };
  if (!Number.isFinite(birthUtc.getTime()) || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    return { points, warningsHindi: ['जन्मतिथि या स्थानांक अमान्य हैं; अतिरिक्त बिंदु नहीं दिखाए गए।'] };
  }

  // Keep the same true-equinox / mean-ayanamsha conversion as the natal 7 planets.
  if (birthUtc.getUTCFullYear() < 1600 || birthUtc.getUTCFullYear() > 2100) {
    warningsHindi.push('1600–2100 के बाहर चयनित अयनांश मॉडल extrapolated है; अतिरिक्त ग्रहों/उपग्रहों के अंश स्वतंत्र रूप से प्रमाणित नहीं हैं।');
  }
  const time = new Astronomy.AstroTime(birthUtc);
  const aya = getAyanamsha(time.ut + 2451545, ayanamsha) + Astronomy.e_tilt(time).dpsi / 3600;
  if (preferences.outerPlanets) {
    for (const planet of [
      { id: 'uranus', hindi: 'अरुण', short: 'अरु', body: Astronomy.Body.Uranus },
      { id: 'neptune', hindi: 'वरुण', short: 'वरु', body: Astronomy.Body.Neptune },
      { id: 'pluto', hindi: 'यम', short: 'यम', body: Astronomy.Body.Pluto }
    ]) {
      try {
        const ecl = Astronomy.Ecliptic(Astronomy.GeoVector(planet.body, time, true));
        const observe = (offsetDays: number) => {
          const observationTime = time.AddDays(offsetDays);
          const pos = Astronomy.Ecliptic(Astronomy.GeoVector(planet.body, observationTime, true));
          return {
            tropicalLongitudeDeg: pos.elon, tropicalLatitudeDeg: pos.elat,
            apparentAyanamshaDeg: getAyanamsha(observationTime.ut + 2451545, ayanamsha)
              + Astronomy.e_tilt(observationTime).dpsi / 3600
          };
        };
        const measurement = calculateOuterPlanetMeasurement(
          { tropicalLongitudeDeg: ecl.elon, tropicalLatitudeDeg: ecl.elat, apparentAyanamshaDeg: aya },
          {
            minusShort: observe(-0.005), plusShort: observe(0.005),
            minusWide: observe(-0.05), plusWide: observe(0.05),
            shortHalfIntervalDays: 0.005, wideHalfIntervalDays: 0.05
          }
        );
        const label = `${planet.short}${measurement.motionStatus === 'STATIONARY_UNCERTAIN' ? '(स्थि)' : measurement.motionStatus === 'RETROGRADE' ? '(व)' : ''}`;
        points.push(createPoint(planet.id, planet.hindi, label, measurement.longitude,
          ascendant.signIndex, 'outer', 'भूकेंद्रीय apparent ecliptic − निरयन अयनांश; गति दो केंद्रीय अंतरालों से जाँची गई (पूर्ण Swiss रनटाइम-मिलान लंबित)',
          measurement.speed, measurement.latitude, measurement.motionStatus));
        if (measurement.motionStatus === 'STATIONARY_UNCERTAIN') {
          warningsHindi.push(`${planet.hindi} ग्रह स्थिरगति के निकट है; वक्री/मार्गी की निश्चित घोषणा नहीं की गई।`);
        }
      } catch {
        warningsHindi.push(`${planet.hindi} की खगोलीय स्थिति उपलब्ध नहीं; अनुमान नहीं दिखाया गया।`);
      }
    }
  }

  if (preferences.upagrahas) {
    try {
      // Recalculate from birth instant rather than trusting a potentially stale
      // natal planets cache or a Sun calculated using a different ayanamsha.
      const actualSun = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, time, true)).elon - aya);
      const cachedSun = natalPlanets.find(p => p.id === 'sun');
      if (cachedSun && Number.isFinite(cachedSun.longitude)) {
        const deviation = Math.abs(((cachedSun.longitude - actualSun + 540) % 360) - 180);
        if (deviation > 0.05) warningsHindi.push('मुख्य कुंडली में सूर्य-अंश एवं जन्मक्षण की नवीन गणना में अंतर मिला; उपग्रहों हेतु जन्मक्षण से पुनर्गणित सूर्य-अंश प्रयुक्त है।');
      }
      const solar = solarUpagrahaLongitudes(actualSun);
      for (const entry of [
        { id: 'dhuma', hindi: 'धूम', short: 'धू', value: solar.dhuma },
        { id: 'vyatipata', hindi: 'व्यतीपात', short: 'व्य', value: solar.vyatipata },
        { id: 'parivesha', hindi: 'परिवेष', short: 'परि', value: solar.parivesha },
        { id: 'indrachapa', hindi: 'इन्द्रचाप', short: 'इं', value: solar.indrachapa },
        { id: 'upaketu', hindi: 'उपकेतु', short: 'उप', value: solar.upaketu }
      ]) {
        points.push(createPoint(entry.id, entry.hindi, entry.short, entry.value,
          ascendant.signIndex, 'upagraha', 'जन्मक्षण पर पुनर्गणित निरयन सूर्य-अंश से: धूम +133°20′, अनुपूरक, +180°, अनुपूरक, +16°40′'));
      }
    } catch {
      warningsHindi.push('सूर्य की खगोलीय स्थिति उपलब्ध नहीं; अनुमानित सूर्य-आधारित उपग्रह नहीं दिखाए गए।');
    }

    try {
      const interval = Math.abs(latitude) >= 89.89 ? null
        : findBirthDaylightInterval(birthUtc, latitude, longitude, preferences.sunriseMethod);
      if (!interval) warningsHindi.push('इस अक्षांश/तिथि पर सूर्योदय-सूर्यास्त नहीं मिला; गुलिक, मांदी आदि काल-आधारित उपग्रह नहीं दिखाए गए।');
      else {
        const dayResolution = resolveSunriseWeekday(interval.sunrise.getTime(), args.timezoneId, args.utcOffsetHours);
        if (dayResolution === null) {
          warningsHindi.push(args.timezoneId ? 'जन्मस्थान का दिया गया IANA टाइमज़ोन अमान्य है; अनुमानित UTC अंतर से काल-आधारित उपग्रह नहीं निकाले गए।' : 'जन्मस्थान का मान्य स्थानीय टाइमज़ोन/UTC अंतर उपलब्ध नहीं; दिन-रात्रि-आधारित उपग्रह नहीं निकाले गए।');
        } else {
          const weekday = dayResolution.weekday;
          if (dayResolution.basis === 'fixed-offset') warningsHindi.push('स्थिर UTC अंतर से सूर्योदय का वार निकाला गया है; ऐतिहासिक DST/समयक्षेत्र की स्वतंत्र पुष्टि लंबित है।');
          // Atomic overlay: never leave partially calculated time-based points.
          const timePoints: LagnaExtrasPoint[] = [];
          for (const entry of HORA_UPAGRAHAS) {
            const index = getUpagrahaSegmentIndex(weekday, interval.isDay, entry.lord);
            const instantMs = upagrahaPointTimeMs(interval.startMs, interval.endMs, weekday, interval.isDay, entry.lord);
            const longitudeAtStart = risingSiderealAscendant(new Date(instantMs), latitude, longitude, ayanamsha);
            timePoints.push(createPoint(entry.id, entry.hindi, entry.short, longitudeAtStart,
              ascendant.signIndex, 'upagraha', `पराशरी: ${preferences.sunriseMethod === 'hinduCenter' ? 'सूर्यकेंद्र, बिना अपवर्तन' : 'दृश्य ऊपरी किनारा'} सूर्योदय/सूर्यास्त; वास्तविक ${interval.isDay ? 'दिन' : 'रात्रि'} का ${index + 1}वाँ खंड आरंभ`));
            if (entry.id === 'gulika') {
              const method = preferences.mandiMethod;
              const mandiInstant = new Date(upagrahaPointTimeMs(interval.startMs, interval.endMs, weekday, interval.isDay, 'saturn', method));
              const basis = method === 'phaladeepika'
                ? `फलदीपिका: वास्तविक ${interval.isDay ? 'दिनमान' : 'रात्रिमान'} × ${Math.round(phaladeepikaMandiFraction(weekday, interval.isDay) * 30)}/30, ${interval.isDay ? 'सूर्योदय' : 'सूर्यास्त'} से`
                : `शनि खंड का ${method === 'middle' ? 'मध्य' : method === 'end' ? 'अंत' : 'आरंभ'} (चयनित परंपरा)`;
              timePoints.push(createPoint('mandi', 'मांदी', 'मां', risingSiderealAscendant(mandiInstant, latitude, longitude, ayanamsha),
                ascendant.signIndex, 'upagraha', basis));
            }
          }
          points.push(...timePoints);
        }
      }
    } catch {
      warningsHindi.push('काल-आधारित उपग्रह की गणना असफल रही; गलत स्थिति नहीं दिखाई गई।');
    }
  }
  return { points, warningsHindi };
}
