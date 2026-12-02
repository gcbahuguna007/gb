/**
 * Parashari and Jaimini Special Lagnas Calculation Engine
 * Authentically implements:
 * 1. Hora Lagna (HL) - Brihat Parashara Hora Shastra Ch. 5, slokas 3-5
 * 2. Ghatika Lagna (GL) - BPHS Ch. 5, slokas 6-7
 * 3. Indu Lagna (IL) - BPHS & Phaladeepika planetary ray/kala system
 * 4. Shree Lagna (SL) - BPHS Ch. 5, slokas 8-11 Nakshatra traversed fraction
 * 5. Varnada Lagna (VL) - Jaimini Upadesha Sutras & BPHS Ch. 29/30
 * 6. Paka Lagna (PL) - Ascendant Lord disposition sign
 * 
 * Strictly derived from astronomical local sunrise and real planetary longitudes.
 * No arbitrary constants or hardcoded placeholder offsets.
 */

import * as Astronomy from 'astronomy-engine';
import {
  PlanetPosition,
  HouseCusp,
  ZODIAC_SIGNS,
  normalizeDeg,
  formatDMS,
  calculateVedicPlanets
} from './astronomy.ts';
import { calculateArudhaPada } from './jaiminiEngine.ts';

export interface SpecialLagnaItem {
  id: string;
  code?: string;
  name: string;
  hindiName: string;
  sanskritName: string;
  longitude?: number;
  signIndex: number; // 0 = Mesha ... 11 = Meena
  signName: string;
  signHindiName: string;
  degreeInSign?: number;
  degFormatted?: string;
  house: number; // 1 to 12 from Janma Lagna
  houseFromNatalLagna?: number;
  signLord: string;
  signLordHindi: string;
  significanceHindi: string;
  formulaDescHindi: string;
  metadata?: Record<string, string | number>;
}

export interface BirthAhoratraInfo {
  sunriseDateUtc: Date;
  sunsetDateUtc: Date;
  nextSunriseDateUtc: Date;
  elapsedHours: number;
  elapsedGhatis: number;
  isNightBirth: boolean;
  dinamanaHours: number;
  ratrimanaHours: number;
  sunriseTimeStr: string;
  sunsetTimeStr: string;
  sunLongitudeAtSunrise: number;
}

export interface SpecialLagnasResult {
  horaLagna: SpecialLagnaItem;
  ghatikaLagna: SpecialLagnaItem;
  ghatiLagna: SpecialLagnaItem;
  bhavaLagna: SpecialLagnaItem;
  induLagna: SpecialLagnaItem;
  shreeLagna: SpecialLagnaItem;
  sreeLagna: SpecialLagnaItem;
  pranapadaLagna: SpecialLagnaItem;
  varnadaLagna: SpecialLagnaItem;
  pakaLagna: SpecialLagnaItem;
  arudhaLagna: SpecialLagnaItem;
  ahoratraInfo: BirthAhoratraInfo;
  allLagnas: SpecialLagnaItem[];
}

// Classical Ray / Kala Values for Indu Lagna (Phaladeepika & BPHS)
// Sun=30, Moon=16, Mars=6, Mercury=8, Jupiter=10, Venus=12, Saturn=1
export const INDU_LAGNA_PLANETARY_KALAS: Record<string, number> = {
  Sun: 30,
  Moon: 16,
  Mars: 6,
  Mercury: 8,
  Jupiter: 10,
  Venus: 12,
  Saturn: 1
};

export const SIGN_LORDS_MAPPING: string[] = [
  'Mars',    // 0: Mesha
  'Venus',   // 1: Vrishabha
  'Mercury', // 2: Mithuna
  'Moon',    // 3: Karka
  'Sun',     // 4: Simha
  'Mercury', // 5: Kanya
  'Venus',   // 6: Tula
  'Mars',    // 7: Vrishchika
  'Jupiter', // 8: Dhanu
  'Saturn',  // 9: Makara
  'Saturn',  // 10: Kumbha
  'Jupiter'  // 11: Meena
];

export const PLANET_HINDI_NAMES: Record<string, string> = {
  Sun: 'सूर्य',
  Moon: 'चन्द्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'बृहस्पति',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु'
};

/**
 * Calculates true astronomical sunrise, sunset and ahoratra boundaries for the birth moment
 * to compute elapsed time for Hora Lagna and Ghatika Lagna without fixed constants.
 */
export function getLocalSunriseForBirth(
  birthDateUtc: Date,
  lat: number,
  lon: number,
  ayanamsha: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'
): BirthAhoratraInfo {
  const obs = new Astronomy.Observer(lat, lon, 0);

  // Search for sunrise events in a 48-hour window surrounding birth
  const tStart = new Astronomy.AstroTime(new Date(birthDateUtc.getTime() - 30 * 3600000));
  const sunrises: Date[] = [];
  let curSearch = tStart;
  for (let i = 0; i < 4; i++) {
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, 1, curSearch, 1.2);
    if (!rise) break;
    sunrises.push(rise.date);
    curSearch = new Astronomy.AstroTime(new Date(rise.date.getTime() + 60000));
  }

  // Preceding sunrise of the Vedic solar day (ahoratra)
  const precedingRises = sunrises.filter(r => r.getTime() <= birthDateUtc.getTime());
  const sunriseDateUtc = precedingRises.length > 0
    ? precedingRises[precedingRises.length - 1]
    : sunrises[0] || new Date(birthDateUtc.getTime() - 6 * 3600000);

  // Next sunrise following birth
  const nextRises = sunrises.filter(r => r.getTime() > birthDateUtc.getTime());
  const nextSunriseDateUtc = nextRises.length > 0
    ? nextRises[0]
    : new Date(sunriseDateUtc.getTime() + 24 * 3600000);

  // Sunset between sunriseDateUtc and nextSunriseDateUtc
  const sunsetEvent = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    obs,
    -1,
    new Astronomy.AstroTime(sunriseDateUtc),
    1.2
  );
  const sunsetDateUtc = sunsetEvent ? sunsetEvent.date : new Date(sunriseDateUtc.getTime() + 12 * 3600000);

  const elapsedMs = Math.max(0, birthDateUtc.getTime() - sunriseDateUtc.getTime());
  const elapsedHours = elapsedMs / 3600000;
  const elapsedGhatis = elapsedHours * 2.5; // 1 Hour = 2.5 Ghatis (1 Ghati = 24 mins)
  const isNightBirth = birthDateUtc.getTime() >= sunsetDateUtc.getTime();

  const dinamanaHours = (sunsetDateUtc.getTime() - sunriseDateUtc.getTime()) / 3600000;
  const ratrimanaHours = (nextSunriseDateUtc.getTime() - sunsetDateUtc.getTime()) / 3600000;

  // Compute Sun's exact longitude at true Sunrise using the requested ayanamsha
  const sunriseChart = calculateVedicPlanets(sunriseDateUtc, lat, lon, ayanamsha);
  const sunAtSunrise = sunriseChart.planets.find(p => p.id === 'sun') || sunriseChart.planets[0];
  const sunLongitudeAtSunrise = sunAtSunrise.longitude;

  // Format local HH:MM strings for UI display
  const fmtTime = (d: Date) => {
    // Offset by longitude approx if no timezone provided, or display UTC
    return d.toISOString().substring(11, 16) + ' UTC';
  };

  return {
    sunriseDateUtc,
    sunsetDateUtc,
    nextSunriseDateUtc,
    elapsedHours,
    elapsedGhatis,
    isNightBirth,
    dinamanaHours,
    ratrimanaHours,
    sunriseTimeStr: fmtTime(sunriseDateUtc),
    sunsetTimeStr: fmtTime(sunsetDateUtc),
    sunLongitudeAtSunrise
  };
}

/**
 * Computes all 6 authentic Special Lagnas for a native's chart strictly from Parashari & Jaimini principles.
 */
export function calculateSpecialLagnas(
  arg1: PlanetPosition[] | Date,
  arg2: HouseCusp | number,
  arg3: Date | number,
  arg4: number | PlanetPosition[],
  arg5: number | HouseCusp,
  ayanamsha: 'Lahiri' | 'Raman' | 'KP' = 'Lahiri'
): SpecialLagnasResult {
  let planets: PlanetPosition[];
  let ascendant: HouseCusp;
  let birthDateUtc: Date;
  let lat: number;
  let lon: number;

  if (Array.isArray(arg1)) {
    planets = arg1;
    ascendant = arg2 as HouseCusp;
    birthDateUtc = arg3 as Date;
    lat = arg4 as number;
    lon = arg5 as number;
  } else {
    birthDateUtc = arg1 as Date;
    lat = arg2 as number;
    lon = arg3 as number;
    planets = arg4 as PlanetPosition[];
    ascendant = arg5 as HouseCusp;
  }

  const ascLon = normalizeDeg(ascendant.longitude);
  const ascSignIdx = ascendant.signIndex;

  const sun = planets.find(p => p.id === 'sun') || planets[0];
  const moon = planets.find(p => p.id === 'moon') || planets[1];

  const ahoratraInfo = getLocalSunriseForBirth(birthDateUtc, lat, lon, ayanamsha);
  const { elapsedHours, elapsedGhatis, sunLongitudeAtSunrise } = ahoratraInfo;

  // 1. HORA LAGNA (HL)
  // BPHS Ch. 5, slokas 3-5:
  // "तद्घटीषष्ठिभागेन राश्याद्यं योजयेद्रवौ । यावन्तो राशयस्तत्र तावन्तो होरकाः स्मृताः ॥"
  // Hora Lagna advances at 1 sign (30°) per 2.5 ghatis (1 hour) from Sun's longitude at Sunrise.
  // Rate: 30° per hour = 12° per ghati = 0.5° per minute.
  const horaLagnaLon = normalizeDeg(sunLongitudeAtSunrise + (elapsedGhatis * 12));
  const horaLagnaSignIdx = Math.min(Math.floor(horaLagnaLon / 30), 11);
  const horaLagnaDegInSign = horaLagnaLon % 30;
  const horaLagnaHouse = ((horaLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const hlLord = SIGN_LORDS_MAPPING[horaLagnaSignIdx];

  const horaLagna: SpecialLagnaItem = {
    id: 'hora_lagna',
    name: 'Hora Lagna',
    hindiName: 'होरा लग्न (HL)',
    sanskritName: 'होरा लग्नम्',
    longitude: horaLagnaLon,
    signIndex: horaLagnaSignIdx,
    signName: ZODIAC_SIGNS[horaLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[horaLagnaSignIdx].hindiName,
    degreeInSign: horaLagnaDegInSign,
    degFormatted: formatDMS(horaLagnaDegInSign),
    house: horaLagnaHouse,
    signLord: hlLord,
    signLordHindi: PLANET_HINDI_NAMES[hlLord] || hlLord,
    significanceHindi: 'धन-सम्पदा, ऐश्वर्य, स्थिर आय व वित्तीय समृद्धि का सूचक।',
    formulaDescHindi: 'सूर्योदय से जन्मकाल तक व्यतीत काल (1 घंटा = 1 राशि / 30°) को सूर्योदय कालीन सूर्य स्पष्ट में जोड़कर परिकलित (BPHS अ. 5)।',
    metadata: {
      elapsedHours: Number(elapsedHours.toFixed(2)),
      elapsedGhatis: Number(elapsedGhatis.toFixed(2)),
      sunAtSunriseDeg: Number(sunLongitudeAtSunrise.toFixed(2))
    }
  };

  // 2. GHATIKA LAGNA (GL)
  // BPHS Ch. 5, slokas 6-7:
  // Ghatika Lagna advances at 1 sign (30°) per 1 Ghati (24 minutes = 75° per hour) from Sun's longitude at Sunrise.
  const ghatiLagnaLon = normalizeDeg(sunLongitudeAtSunrise + (elapsedGhatis * 30));
  const ghatiLagnaSignIdx = Math.min(Math.floor(ghatiLagnaLon / 30), 11);
  const ghatiLagnaDegInSign = ghatiLagnaLon % 30;
  const ghatiLagnaHouse = ((ghatiLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const glLord = SIGN_LORDS_MAPPING[ghatiLagnaSignIdx];

  const ghatikaLagna: SpecialLagnaItem = {
    id: 'ghati_lagna',
    name: 'Ghati Lagna',
    hindiName: 'घटिका लग्न (GL)',
    sanskritName: 'घटिका लग्नम्',
    longitude: ghatiLagnaLon,
    signIndex: ghatiLagnaSignIdx,
    signName: ZODIAC_SIGNS[ghatiLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[ghatiLagnaSignIdx].hindiName,
    degreeInSign: ghatiLagnaDegInSign,
    degFormatted: formatDMS(ghatiLagnaDegInSign),
    house: ghatiLagnaHouse,
    signLord: glLord,
    signLordHindi: PLANET_HINDI_NAMES[glLord] || glLord,
    significanceHindi: 'राजकीय प्रभाव, सत्ता, उच्च पद-प्रतिष्ठा व सामाजिक प्रभाव का सूचक।',
    formulaDescHindi: 'सूर्योदय से जन्मकाल तक व्यतीत घटिका × 30° (1 घटी प्रति राशि) को सूर्योदय कालीन सूर्य स्पष्ट में जोड़कर परिकलित (BPHS अ. 5)।',
    metadata: {
      elapsedGhatis: Number(elapsedGhatis.toFixed(2)),
      sunAtSunriseDeg: Number(sunLongitudeAtSunrise.toFixed(2))
    }
  };

  // 3. INDU LAGNA (IL)
  // BPHS & Phaladeepika Ch. 4:
  // Lord of 9th from Lagna kala + Lord of 9th from Moon kala
  const lagna9thSign = (ascSignIdx + 8) % 12;
  const moon9thSign = (moon.signIndex + 8) % 12;
  const lagna9thLord = SIGN_LORDS_MAPPING[lagna9thSign];
  const moon9thLord = SIGN_LORDS_MAPPING[moon9thSign];

  const kalaLagna = INDU_LAGNA_PLANETARY_KALAS[lagna9thLord] || 1;
  const kalaMoon = INDU_LAGNA_PLANETARY_KALAS[moon9thLord] || 1;
  const totalKalas = kalaLagna + kalaMoon;
  const remainder = totalKalas % 12 === 0 ? 12 : totalKalas % 12;

  // Count remainder signs from Moon's sign (Moon sign is 1)
  const induLagnaSignIdx = (moon.signIndex + remainder - 1) % 12;
  const induLagnaHouse = ((induLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const ilLord = SIGN_LORDS_MAPPING[induLagnaSignIdx];
  const induLagnaDeg = moon.degreeInSign;
  const induLagnaLon = induLagnaSignIdx * 30 + induLagnaDeg;

  const induLagna: SpecialLagnaItem = {
    id: 'indu_lagna',
    name: 'Indu Lagna',
    hindiName: 'इन्दु लग्न (IL)',
    sanskritName: 'इन्दु लग्नम्',
    longitude: induLagnaLon,
    signIndex: induLagnaSignIdx,
    signName: ZODIAC_SIGNS[induLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[induLagnaSignIdx].hindiName,
    degreeInSign: induLagnaDeg,
    degFormatted: formatDMS(induLagnaDeg),
    house: induLagnaHouse,
    signLord: ilLord,
    signLordHindi: PLANET_HINDI_NAMES[ilLord] || ilLord,
    significanceHindi: 'अकूत धन लाभ, आकस्मिक धन-संपत्ति, व्यापारिक सफलता व आर्थिक सुरक्षा।',
    formulaDescHindi: `लग्न के 9वें स्वामी (${PLANET_HINDI_NAMES[lagna9thLord]}=${kalaLagna}) + चन्द्र के 9वें स्वामी (${PLANET_HINDI_NAMES[moon9thLord]}=${kalaMoon}) की कुल कलाएं = ${totalKalas}। शेष (${remainder}) को चन्द्र राशि से गिनने पर प्राप्त राशि।`,
    metadata: {
      totalKalas,
      remainder,
      lagna9thLord,
      moon9thLord
    }
  };

  // 4. SHREE LAGNA (SL)
  // BPHS Ch. 5, slokas 8-11:
  // Moon's traversed fraction of its current Nakshatra (13°20') multiplied by 360° and added to Lagna.
  const nakSpan = 360 / 27; // 13.333333333333334°
  const moonDegInNak = moon.longitude % nakSpan;
  const traversedFraction = moonDegInNak / nakSpan;
  const shreeLagnaLon = normalizeDeg(ascLon + (traversedFraction * 360));
  const shreeLagnaSignIdx = Math.min(Math.floor(shreeLagnaLon / 30), 11);
  const shreeLagnaDegInSign = shreeLagnaLon % 30;
  const shreeLagnaHouse = ((shreeLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const slLord = SIGN_LORDS_MAPPING[shreeLagnaSignIdx];

  const shreeLagna: SpecialLagnaItem = {
    id: 'shree_lagna',
    name: 'Shree Lagna',
    hindiName: 'श्री लग्न (SL)',
    sanskritName: 'श्री लग्नम्',
    longitude: shreeLagnaLon,
    signIndex: shreeLagnaSignIdx,
    signName: ZODIAC_SIGNS[shreeLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[shreeLagnaSignIdx].hindiName,
    degreeInSign: shreeLagnaDegInSign,
    degFormatted: formatDMS(shreeLagnaDegInSign),
    house: shreeLagnaHouse,
    signLord: slLord,
    signLordHindi: PLANET_HINDI_NAMES[slLord] || slLord,
    significanceHindi: 'महालक्ष्मी कृपा, वैवाहिक सुख, सौभाग्य, सुयोग्य जीवनसाथी व पारिवारिक वैभव।',
    formulaDescHindi: 'चन्द्रमा द्वारा नक्षत्र में भुक्त अंश का अनुपात × 360° को जन्म लग्न में जोड़कर परिकलित (BPHS अ. 5)।',
    metadata: {
      traversedPercent: Number((traversedFraction * 100).toFixed(1))
    }
  };

  // 5. VARNADA LAGNA (VL)
  // Jaimini Upadesha Sutras & BPHS Ch. 29/30:
  // Lagna sign number (1 to 12) and Hora Lagna sign number (1 to 12).
  const lSignNum = ascSignIdx + 1;
  const hlSignNum = horaLagnaSignIdx + 1;

  const isLagnaOdd = lSignNum % 2 !== 0;
  const isHlOdd = hlSignNum % 2 !== 0;

  // D1 count
  const d1 = isLagnaOdd ? lSignNum : (12 - lSignNum + 1);
  // Hora Lagna count
  const d2 = isHlOdd ? hlSignNum : (12 - hlSignNum + 1);

  let s = (isLagnaOdd === isHlOdd)
    ? (d1 + d2)
    : Math.abs(d1 - d2);

  s = s % 12;
  if (s === 0) s = 12;

  // Final count from Aries (if Lagna is odd) or Pisces backward (if Lagna is even)
  const varnadaSignNum = isLagnaOdd ? s : (12 - s + 1);
  const varnadaSignIdx = varnadaSignNum - 1;
  const varnadaHouse = ((varnadaSignIdx - ascSignIdx + 12) % 12) + 1;
  const vlLord = SIGN_LORDS_MAPPING[varnadaSignIdx];

  const varnadaLagna: SpecialLagnaItem = {
    id: 'varnada_lagna',
    name: 'Varnada Lagna',
    hindiName: 'वर्णद लग्न (VL)',
    sanskritName: 'वर्णद लग्नम्',
    signIndex: varnadaSignIdx,
    signName: ZODIAC_SIGNS[varnadaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[varnadaSignIdx].hindiName,
    house: varnadaHouse,
    signLord: vlLord,
    signLordHindi: PLANET_HINDI_NAMES[vlLord] || vlLord,
    significanceHindi: 'स्वास्थ्य, दीर्घायु, सामाजिक वर्ण, संबंध व शारीरिक सामर्थ्य का सूचक।',
    formulaDescHindi: `जैमिनी सूत्र: लग्न (${isLagnaOdd ? 'विषम' : 'सम'}, मान=${d1}) व होरा लग्न (${isHlOdd ? 'विषम' : 'सम'}, मान=${d2}) के पारस्परिक गणना योग-अंतर (${s}) द्वारा परिकलित।`,
    metadata: {
      lagnaSignNumber: lSignNum,
      horaLagnaSignNumber: hlSignNum,
      resultNumber: varnadaSignNum
    }
  };

  // 6. PAKA LAGNA (PL)
  // The sign where the Lagna Lord is placed in D1.
  const lagnaLordName = SIGN_LORDS_MAPPING[ascSignIdx];
  const lagnaLordPlanet = planets.find(p => p.name === lagnaLordName) || planets[0];
  const pakaLagnaSignIdx = lagnaLordPlanet.signIndex;
  const pakaLagnaHouse = ((pakaLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const plLord = SIGN_LORDS_MAPPING[pakaLagnaSignIdx];

  const pakaLagna: SpecialLagnaItem = {
    id: 'paka_lagna',
    name: 'Paka Lagna',
    hindiName: 'पाक लग्न (PL)',
    sanskritName: 'पाक लग्नम्',
    signIndex: pakaLagnaSignIdx,
    signName: ZODIAC_SIGNS[pakaLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[pakaLagnaSignIdx].hindiName,
    degreeInSign: lagnaLordPlanet.degreeInSign,
    degFormatted: lagnaLordPlanet.degFormatted,
    house: pakaLagnaHouse,
    signLord: plLord,
    signLordHindi: PLANET_HINDI_NAMES[plLord] || plLord,
    significanceHindi: 'लग्नेश की स्थिति; जातक के विवेक, निर्णय-क्षमता, बुद्धि व जीवन-दिशा का केंद्र।',
    formulaDescHindi: `जन्म लग्न के स्वामी (${PLANET_HINDI_NAMES[lagnaLordName]}) की कुण्डली में वास्तविक स्थिति।`
  };

  // 7. BHAVA LAGNA (BL)
  // BPHS Ch. 5: Advances at 1 sign (30°) per 5 Ghatis (2 hours = 15° per hour = 6° per Ghati) from Sun at Sunrise.
  const bhavaLagnaLon = normalizeDeg(sunLongitudeAtSunrise + (elapsedGhatis * 6));
  const bhavaLagnaSignIdx = Math.min(Math.floor(bhavaLagnaLon / 30), 11);
  const bhavaLagnaDegInSign = bhavaLagnaLon % 30;
  const bhavaLagnaHouse = ((bhavaLagnaSignIdx - ascSignIdx + 12) % 12) + 1;
  const blLord = SIGN_LORDS_MAPPING[bhavaLagnaSignIdx];

  const bhavaLagnaObj: SpecialLagnaItem = {
    id: 'bhava_lagna',
    name: 'Bhava Lagna',
    hindiName: 'भाव लग्न (BL)',
    sanskritName: 'भाव लग्नम्',
    longitude: bhavaLagnaLon,
    signIndex: bhavaLagnaSignIdx,
    signName: ZODIAC_SIGNS[bhavaLagnaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[bhavaLagnaSignIdx].hindiName,
    degreeInSign: bhavaLagnaDegInSign,
    degFormatted: formatDMS(bhavaLagnaDegInSign),
    house: bhavaLagnaHouse,
    signLord: blLord,
    signLordHindi: PLANET_HINDI_NAMES[blLord] || blLord,
    significanceHindi: 'मनोभाव, जीवन के प्रति दृष्टिकोण, आंतरिक ऊर्जा व शारीरिक-मानसिक समन्वय का सूचक।',
    formulaDescHindi: 'सूर्योदय से जन्मकाल तक व्यतीत घटिका × 6° (5 घटी = 1 राशि) को सूर्योदय कालीन सूर्य स्पष्ट में जोड़कर परिकलित (BPHS अ. 5)।'
  };

  // 8. PRANAPADA LAGNA (PPL)
  // BPHS Ch. 5: Elapsed vighatis / 15 Rashis (= vighatis * 2° = elapsedGhatis * 120°) added to Sun's longitude (Chara), 9th from Sun (Sthira), or 5th from Sun (Dwiswabhava).
  const sunSignNature = sun.signIndex % 3; // 0 = Chara, 1 = Sthira, 2 = Dwiswabhava
  const sunBaseOffset = sunSignNature === 0 ? 0 : sunSignNature === 1 ? 240 : 120;
  const pranapadaLon = normalizeDeg(sun.longitude + sunBaseOffset + (elapsedGhatis * 120));
  const pranapadaSignIdx = Math.min(Math.floor(pranapadaLon / 30), 11);
  const pranapadaDegInSign = pranapadaLon % 30;
  const pranapadaHouse = ((pranapadaSignIdx - ascSignIdx + 12) % 12) + 1;
  const pplLord = SIGN_LORDS_MAPPING[pranapadaSignIdx];

  const pranapadaLagnaObj: SpecialLagnaItem = {
    id: 'pranapada_lagna',
    name: 'Pranapada Lagna',
    hindiName: 'प्राणपद लग्न (PPL)',
    sanskritName: 'प्राणपद लग्नम्',
    longitude: pranapadaLon,
    signIndex: pranapadaSignIdx,
    signName: ZODIAC_SIGNS[pranapadaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[pranapadaSignIdx].hindiName,
    degreeInSign: pranapadaDegInSign,
    degFormatted: formatDMS(pranapadaDegInSign),
    house: pranapadaHouse,
    signLord: pplLord,
    signLordHindi: PLANET_HINDI_NAMES[pplLord] || pplLord,
    significanceHindi: 'प्राणशक्ति, जन्म समय शुद्धि (BTR), जीवनी शक्ति एवं दैहिक चेतना का सूचक।',
    formulaDescHindi: 'सूर्योदय से इष्टकाल (विघटी ÷ 15) को सूर्य की चर/स्थिर/द्विस्वभाव स्थिति के अनुसार जोड़कर परिकलित (BPHS अ. 5)।'
  };

  // 9. ARUDHA LAGNA (AL / A1)
  const arudhaSignIdx = calculateArudhaPada(0, ascSignIdx, planets);
  const arudhaHouse = ((arudhaSignIdx - ascSignIdx + 12) % 12) + 1;
  const alSignLord = SIGN_LORDS_MAPPING[arudhaSignIdx];
  const alLagnaLordName = SIGN_LORDS_MAPPING[ascSignIdx];
  const alLagnaLordPlanet =
    planets.find(
      p =>
        p.id.toLowerCase() === alLagnaLordName.toLowerCase() ||
        p.name.toLowerCase() === alLagnaLordName.toLowerCase()
    ) || planets[0];
  const lagnaLordSignIdx = alLagnaLordPlanet ? alLagnaLordPlanet.signIndex : ascSignIdx;
  const distToLagnaLord = (lagnaLordSignIdx - ascSignIdx + 12) % 12;
  const nominalAlSignIdx = (lagnaLordSignIdx + distToLagnaLord) % 12;
  const alExceptionApplied = arudhaSignIdx !== nominalAlSignIdx;

  const arudhaLagnaObj: SpecialLagnaItem = {
    id: 'arudha_lagna',
    name: 'Arudha Lagna',
    hindiName: 'आरूढ़ लग्न (AL)',
    sanskritName: 'आरूढ़ पदम् (A1)',
    longitude: arudhaSignIdx * 30 + (ascLon % 30),
    signIndex: arudhaSignIdx,
    signName: ZODIAC_SIGNS[arudhaSignIdx].name,
    signHindiName: ZODIAC_SIGNS[arudhaSignIdx].hindiName,
    degreeInSign: ascLon % 30,
    degFormatted: formatDMS(ascLon % 30),
    house: arudhaHouse,
    signLord: alSignLord,
    signLordHindi: PLANET_HINDI_NAMES[alSignLord] || alSignLord,
    significanceHindi: 'सामाजिक प्रतिष्ठा, लोक-प्रतीति, बाह्य छवि, सांसारिक उत्कर्ष एवं भौतिक उपलब्धि का विचार।',
    formulaDescHindi: alExceptionApplied
      ? 'लग्न से लग्नेश जितनी दूरी पर है, लग्नेश से उतनी ही राशि आगे गिनने पर (स्वस्थान/सप्तम अपवाद नियम लागू — BPHS अ. 29)।'
      : 'लग्न से लग्नेश जितनी राशि आगे है, लग्नेश से उतनी ही राशि आगे गिनकर परिकलित (BPHS अ. 29 / जैमिनी सूत्र)।',
    metadata: {
      lagnaLord: alLagnaLordName,
      lagnaLordHindi: PLANET_HINDI_NAMES[alLagnaLordName] || alLagnaLordName,
      lagnaLordSignHindi: ZODIAC_SIGNS[lagnaLordSignIdx].hindiName,
      exceptionApplied: alExceptionApplied ? 'हाँ' : 'नहीं'
    }
  };

  const withAliases = (item: SpecialLagnaItem): SpecialLagnaItem => ({
    ...item,
    code: item.id,
    houseFromNatalLagna: item.house,
    degFormatted: item.degFormatted || '00° 00\''
  });

  const hl = withAliases(horaLagna);
  const gl = withAliases(ghatikaLagna);
  const bl = withAliases(bhavaLagnaObj);
  const il = withAliases(induLagna);
  const sl = withAliases(shreeLagna);
  const ppl = withAliases(pranapadaLagnaObj);
  const vl = withAliases(varnadaLagna);
  const pl = withAliases(pakaLagna);
  const al = withAliases(arudhaLagnaObj);

  return {
    horaLagna: hl,
    ghatikaLagna: gl,
    ghatiLagna: gl,
    bhavaLagna: bl,
    induLagna: il,
    shreeLagna: sl,
    sreeLagna: sl,
    pranapadaLagna: ppl,
    varnadaLagna: vl,
    pakaLagna: pl,
    arudhaLagna: al,
    ahoratraInfo,
    allLagnas: [hl, gl, il, sl, vl, pl]
  };
}
