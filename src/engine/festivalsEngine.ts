/**
 * Rule-Based Hindu Festival, Vrat & Parana Calculation Engine
 * Grounded in authentic Dharmashastra, Nirnaya Sindhu & Dharma Sindhu conventions.
 *
 * Dynamically computes festivals using exact astronomical Udaya Tithi, Arunodaya (4 Ghatis before Sunrise),
 * Purvahna, Madhyahna (middle 1/5th of Dinamana), Aparahna (4th 1/5th of Dinamana), Pradosha Kaal
 * (first 1/5th of Ratrimana after Sunset), Nishita Kaal (8th Muhurta of Night), local Moonrise,
 * Solar Ingress (Sankranti), Vishti/Bhadra avoidance (174° Purnima midpoint), and Ekadashi Parana
 * windows with exact Hari Vasara (first 3° / 1st quarter of Dwadashi) avoidance in the selected IANA timezone.
 */

import {
  type PanchangInfo,
  findTithiCrossing,
  findKaranaCrossing,
  getMoonSunDifference,
  getSiderealMoonLongitude,
  formatLocalTimeWithDayOffset
} from './astronomy.ts';
import type { CityLocation } from './citiesData.ts';

export type FestivalPramanaLevel =
  | 'VERIFIED_UNANIMOUS'
  | 'SAMPRADAYA_REGIONAL_VARIANCE'
  | 'DISPUTED_TITHI_DWAYA';

export interface CalculatedFestival {
  id: string;
  name: string;
  hindiName: string;
  sanskritName: string;
  category: 'Major Festival' | 'Ekadashi' | 'Vrat' | 'Jayanti' | 'Purnima' | 'Amavasya' | 'Sankranti' | 'Special';
  categoryHindi: string;
  hinduMonthHindi: string;
  pakshaHindi: string;
  tithiHindi: string;
  isToday: boolean;
  muhuratDescriptionHindi: string;
  pujaTimeRangeHindi?: string;
  paranaTimingHindi?: string;
  fastingRulesHindi: string;
  significanceHindi: string;
  pujaVidhiHindi: string[];
  mantras: {
    sanskrit: string;
    meaningHindi: string;
  }[];
  decisionRuleKey: string;
  decisionRuleDescriptionHindi: string;
  regionalTraditionHindi?: string;
  /** कर्मकाल व्याप्ति आधार (उदयातिथि / चन्द्रोदय / मध्याह्न / अपराह्न / प्रदोष / निशीथ / अरुणोदय) */
  vyaptiTypeHindi?: string;
  /** शास्त्रीय प्रमाण एवं सत्यापन स्तर */
  pramanaLevel?: FestivalPramanaLevel;
  /** प्रमाण स्तर बैज (UI प्रदर्शन हेतु) */
  pramanaBadgeHindi?: string;
  /** शास्त्रीय ग्रन्थ सन्दर्भ (धर्मसिन्धु / निर्णयसिन्धु / स्कन्दपुराण आदि) */
  shastricGranthRefHindi?: string;
  /** सम्प्रदायगत निर्णय (स्मार्त / वैष्णव / क्षेत्रीय नियम) */
  sampradayaBindingHindi?: string;
  /** तिथि-द्वय या मतान्तर चेतावनी (विवादित पर्व-तारीख को बिना सत्यापन निश्चित घोषित न करने हेतु) */
  disputeWarningHindi?: string;
}

// 24 Nija Ekadashi Names indexed by Purnimanta Lunar Month (0=Chaitra to 11=Phalguna) and Paksha
export const EKADASHI_DIRECTORY: Record<number, { shukla: { name: string; hindi: string; meaning: string }; krishna: { name: string; hindi: string; meaning: string } }> = {
  0: { // Chaitra
    shukla: { name: 'Kamada Ekadashi', hindi: 'कामदा एकादशी', meaning: 'समस्त कामनाओं की पूर्ति एवं सर्वपाप निवारक' },
    krishna: { name: 'Papmochani Ekadashi', hindi: 'पापमोचिनी एकादशी', meaning: 'महापापों से मुक्ति एवं उद्धार प्रदायिनी' }
  },
  1: { // Vaishakha
    shukla: { name: 'Mohini Ekadashi', hindi: 'मोहिनी एकादशी', meaning: 'मोह-माया के बन्धनों से मुक्ति एवं ऐश्वर्य प्रदायिनी' },
    krishna: { name: 'Varuthini Ekadashi', hindi: 'वरूथिनी एकादशी', meaning: 'अक्षय सौभाग्य एवं समस्त विघ्नों का नाश' }
  },
  2: { // Jyeshtha
    shukla: { name: 'Nirjala Ekadashi', hindi: 'निर्जला (भीमसेनी) एकादशी', meaning: 'वर्ष भर की 24 एकादशियों का पुण्य फल प्रदान करने वाली' },
    krishna: { name: 'Apara Ekadashi', hindi: 'अपरा एकादशी', meaning: 'अपार धन-धान्य, यश एवं कीर्ति प्रदायिनी' }
  },
  3: { // Ashadha
    shukla: { name: 'Devshayani Ekadashi', hindi: 'देवशयनी (हरिशयनी) एकादशी', meaning: 'चातुर्मास आरम्भ, भगवान विष्णु का क्षीरसागर में योगनिद्रा शयन' },
    krishna: { name: 'Yogini Ekadashi', hindi: 'योगिनी एकादशी', meaning: 'कुष्ठ व असाध्य रोगों की निवृत्ति एवं परम पद' }
  },
  4: { // Shravana
    shukla: { name: 'Shravana Putrada Ekadashi', hindi: 'श्रावण पुत्रदा एकादशी', meaning: 'सुयोग्य सन्तान प्राप्ति एवं वंश वृद्धि' },
    krishna: { name: 'Kamika Ekadashi', hindi: 'कामिका एकादशी', meaning: 'सर्वपाप हरण एवं पितृ तृप्ति प्रदायिनी' }
  },
  5: { // Bhadrapada
    shukla: { name: 'Parivartini Ekadashi', hindi: 'परिवर्तिनी (पद्मा) एकादशी', meaning: 'भगवान विष्णु का करवट बदलना, समस्त दुःखों का नाश' },
    krishna: { name: 'Aja Ekadashi', hindi: 'अजा (अन्नदा) एकादशी', meaning: 'राजा हरिश्चन्द्र को राज व परिवार पुनः दिलाने वाली' }
  },
  6: { // Ashvina
    shukla: { name: 'Papankusha Ekadashi', hindi: 'पापांकुशा एकादशी', meaning: 'पापों पर अंकुश लगाने वाली एवं वैकुण्ठ धाम प्रदायिनी' },
    krishna: { name: 'Indira Ekadashi', hindi: 'इन्दिरा एकादशी', meaning: 'पितृ पक्ष में पितरों को सद्गति एवं मोक्ष दिलाने वाली' }
  },
  7: { // Kartika
    shukla: { name: 'Devutthana Ekadashi', hindi: 'देवउठनी (प्रबोधिनी) एकादशी', meaning: 'चातुर्मास समाप्ति, भगवान हरि का जागरण एवं तुलसी विवाह' },
    krishna: { name: 'Rama Ekadashi', hindi: 'रमा एकादशी', meaning: 'महालक्ष्मी की परम कृपा एवं धन-धान्य ऐश्वर्य प्रदायिनी' }
  },
  8: { // Margashirsha
    shukla: { name: 'Mokshada Ekadashi', hindi: 'मोक्षदा एकादशी (गीता जयन्ती)', meaning: 'श्रीमद्भगवद्गीता प्राकट्य दिवस एवं मोक्ष फल प्रदायिनी' },
    krishna: { name: 'Utpanna Ekadashi', hindi: 'उत्पन्ना एकादशी', meaning: 'मुर दैत्य के वध हेतु एकादशी देवी का प्राकट्य दिवस' }
  },
  9: { // Pausha
    shukla: { name: 'Pausha Putrada Ekadashi', hindi: 'पौष पुत्रदा एकादशी', meaning: 'पुत्र व सन्तान सुख, परिवार में मंगल एवं शांति' },
    krishna: { name: 'Saphala Ekadashi', hindi: 'सफला एकादशी', meaning: 'समस्त कार्यों में शत-प्रतिशत सफलता एवं सौभाग्य' }
  },
  10: { // Magha
    shukla: { name: 'Jaya Ekadashi', hindi: 'जया (भैमी) एकादशी', meaning: 'पिशाच योनि से मुक्ति एवं विजय प्रदायिनी' },
    krishna: { name: 'Shattila Ekadashi', hindi: 'षट्तिला एकादशी', meaning: 'तिल के छह प्रकार के प्रयोग से अक्षय पुण्य लाभ' }
  },
  11: { // Phalguna
    shukla: { name: 'Amalaki Ekadashi', hindi: 'आमलकी (आंवला) एकादशी', meaning: 'आंवले के वृक्ष का पूजन, विष्णु कृपा एवं आरोग्य' },
    krishna: { name: 'Vijaya Ekadashi', hindi: 'विजया एकादशी', meaning: 'श्री राम द्वारा लंका विजय हेतु समुद्र तट पर किया गया व्रत' }
  }
};

// 2 Adhika Masa (Purushottama Masa) Ekadashis prescribed by Padma Purana
export const ADHIKA_EKADASHI_DIRECTORY = {
  shukla: {
    name: 'Padmini (Kamala) Ekadashi',
    hindi: 'पद्मिनी (कमला) एकादशी (अधिक मास)',
    meaning: 'पुरुषोत्तम (अधिक) मास के शुक्ल पक्ष की परम पुण्यमयी एकादशी, भगवान श्रीहरि एवं महालक्ष्मी की कृपा प्रदायिनी'
  },
  krishna: {
    name: 'Parama Ekadashi',
    hindi: 'परमा एकादशी (अधिक मास)',
    meaning: 'पुरुषोत्तम (अधिक) मास के कृष्ण पक्ष की दारिद्र्य-दुःख नाशिनी एवं परम सिद्धि प्रदायिनी एकादशी'
  }
};

const HINDU_MONTH_INDEX_MAP: Record<string, number> = {
  'चैत्र': 0,
  'वैशाख': 1,
  'ज्येष्ठ': 2,
  'आषाढ़': 3,
  'श्रावण': 4,
  'भाद्रपद': 5,
  'आश्विन': 6,
  'कार्तिक': 7,
  'मार्गशीर्ष': 8,
  'पौष': 9,
  'माघ': 10,
  'फाल्गुन': 11
};

function resolveLunarMonthIndex(monthHindi: string, explicitIndex?: number): number {
  if (explicitIndex !== undefined && explicitIndex >= 0 && explicitIndex <= 11) {
    return explicitIndex;
  }
  for (const [name, idx] of Object.entries(HINDU_MONTH_INDEX_MAP)) {
    if (monthHindi.includes(name)) return idx;
  }
  return 0;
}

function getTithiNumberAtMs(utcMs: number): number {
  const diff = getMoonSunDifference(new Date(utcMs));
  return Math.floor(diff / 12) + 1; // 1 to 30
}

function getNakshatraIndexAtMs(utcMs: number): number {
  const moonLon = getSiderealMoonLongitude(new Date(utcMs), 'Lahiri');
  return Math.floor(moonLon / (360 / 27)); // 0 to 26
}

const DAILY_FESTIVALS_CACHE_MAX = 750;
const dailyFestivalsCache = new Map<string, CalculatedFestival[]>();

function cloneFestivalList(list: CalculatedFestival[]): CalculatedFestival[] {
  return list.map(f => ({
    ...f,
    pujaVidhiHindi: [...f.pujaVidhiHindi],
    mantras: f.mantras.map(m => ({ ...m }))
  }));
}

/**
 * Calculates rule-based festivals and vrats that occur on the given day.
 * Uses exact astronomical boundaries, Udaya Tithi, Arunodaya, Madhyahna, Aparahna,
 * Pradosha, Nishita, Moonrise, Solar Ingress, and regional traditions.
 * Memoized in an L1 LRU cache for instantaneous (<0.01ms) repeat lookups across Calendar & Detail views.
 */
export function calculateDailyFestivals(
  panchang: PanchangInfo,
  selectedDate: string,
  city?: CityLocation
): CalculatedFestival[] {
  const tsForKey = panchang.astronomicalTimestamps;
  const tzOffKey = tsForKey?.effectiveTzOffset ?? city?.timezone ?? 5.5;
  const tzIdKey = tsForKey?.timezoneId ?? city?.timezoneId ?? '';
  const latKey = city ? city.latitude.toFixed(4) : '0';
  const lonKey = city ? city.longitude.toFixed(4) : '0';
  const festCacheKey = `${selectedDate}|${latKey}|${lonKey}|${tzOffKey}|${tzIdKey}|${panchang.tithi.number}|${panchang.tithi.kshayaTithiNumber ?? 0}|${panchang.samvat.masaPurnimanta}`;

  const cachedFestivals = dailyFestivalsCache.get(festCacheKey);
  if (cachedFestivals) {
    dailyFestivalsCache.delete(festCacheKey);
    dailyFestivalsCache.set(festCacheKey, cachedFestivals);
    return cloneFestivalList(cachedFestivals);
  }

  const festivals: CalculatedFestival[] = [];
  const tithiNum = panchang.tithi.number; // 1 to 30 at Sunrise (Udaya Tithi)
  const isShukla = panchang.tithi.paksha === 'Shukla';
  const monthHindi = panchang.samvat.masaPurnimanta;
  const monthAmantaHindi = panchang.samvat.masaAmavasyanta;
  const isAdhikaMasa = Boolean(panchang.samvat.isAdhikaMasa);
  const purnimantaIdx = resolveLunarMonthIndex(monthHindi, panchang.samvat.purnimantaMonthIndex);
  const amantaIdx = resolveLunarMonthIndex(monthAmantaHindi, panchang.samvat.amantaMonthIndex);
  const varaIdx = panchang.vara.dayNumber; // 0=Sun to 6=Sat

  // Resolve exact astronomical timestamps for Kala-Vibhaga (Sunrise, Sunset, Madhyahna, Aparahna, Pradosha, Nishita)
  const ts = panchang.astronomicalTimestamps;
  const effectiveTzOffset = ts?.effectiveTzOffset ?? city?.timezone ?? 5.5;
  const effectiveTzId = ts?.timezoneId ?? city?.timezoneId;
  const localMidnightMs = ts?.localMidnightUtcMs ?? Date.parse(`${selectedDate}T00:00:00Z`) - effectiveTzOffset * 3600000;

  const sunriseMs = ts?.sunriseMs ?? (localMidnightMs + 6 * 3600000);
  const sunsetMs = ts?.sunsetMs ?? (localMidnightMs + 18 * 3600000);
  const nextSunriseMs = ts?.nextSunriseMs ?? (sunriseMs + 24 * 3600000);
  const prevSunriseMs = ts?.prevSunriseMs ?? (sunriseMs - 24 * 3600000);
  const arunodayaMs = ts?.arunodayaMs ?? (sunriseMs - 96 * 60000);
  const dayMs = Math.max(3600000, sunsetMs - sunriseMs);
  const nightMs = Math.max(3600000, nextSunriseMs - sunsetMs);

  const madhyahnaStartMs = ts?.madhyahnaStartMs ?? (sunriseMs + 0.4 * dayMs);
  const madhyahnaMidMs = ts?.madhyahnaMidMs ?? (sunriseMs + 0.5 * dayMs);
  const madhyahnaEndMs = ts?.madhyahnaEndMs ?? (sunriseMs + 0.6 * dayMs);

  const aparahnaStartMs = ts?.aparahnaStartMs ?? (sunriseMs + 0.6 * dayMs);
  const aparahnaMidMs = ts?.aparahnaMidMs ?? (sunriseMs + 0.7 * dayMs);
  const aparahnaEndMs = ts?.aparahnaEndMs ?? (sunriseMs + 0.8 * dayMs);

  const pradoshaStartMs = ts?.pradoshaStartMs ?? sunsetMs;
  const pradoshaMidMs = ts?.pradoshaMidMs ?? (sunsetMs + 0.08 * nightMs);
  const pradoshaEndMs = ts?.pradoshaEndMs ?? (sunsetMs + 0.2 * nightMs);

  const nishitaStartMs = ts?.nishitaStartMs ?? (sunsetMs + (7 / 15) * nightMs);
  const nishitaMidMs = ts?.nishitaMidMs ?? (sunsetMs + 0.5 * nightMs);
  const nishitaEndMs = ts?.nishitaEndMs ?? (sunsetMs + (8 / 15) * nightMs);

  const eveningMoonriseMs = ts?.eveningMoonriseMs ?? ts?.moonriseMs ?? (sunsetMs + 2 * 3600000);

  const fmtLocal = (ms: number) =>
    formatLocalTimeWithDayOffset(new Date(ms), localMidnightMs, effectiveTzOffset, effectiveTzId);

  const madhyahnaRangeStr = `${fmtLocal(madhyahnaStartMs)} से ${fmtLocal(madhyahnaEndMs)}`;
  const aparahnaRangeStr = `${fmtLocal(aparahnaStartMs)} से ${fmtLocal(aparahnaEndMs)}`;
  const pradoshaRangeStr = `${fmtLocal(pradoshaStartMs)} से ${fmtLocal(pradoshaEndMs)}`;
  const nishitaRangeStr = `${fmtLocal(nishitaStartMs)} से ${fmtLocal(nishitaEndMs)}`;
  const abhijitStartMs = sunriseMs + (7 / 15) * dayMs;
  const abhijitEndMs = sunriseMs + (8 / 15) * dayMs;
  const abhijitRangeStr = `${fmtLocal(abhijitStartMs)} से ${fmtLocal(abhijitEndMs)}`;
  const vijayaStartMs = sunriseMs + (10 / 15) * dayMs;
  const vijayaEndMs = sunriseMs + (11 / 15) * dayMs;
  const vijayaRangeStr = `${fmtLocal(vijayaStartMs)} से ${fmtLocal(vijayaEndMs)}`;

  // Evaluate active Tithis at key Dharmashastra Kala-Vibhagas
  const tithiAtArunodaya = getTithiNumberAtMs(arunodayaMs);
  const tithiAtMadhyahna = getTithiNumberAtMs(madhyahnaMidMs);
  const tithiAtAparahna = getTithiNumberAtMs(aparahnaMidMs);
  const tithiAtSunset = getTithiNumberAtMs(sunsetMs);
  const tithiAtPradosha = getTithiNumberAtMs(pradoshaMidMs);
  const tithiAtNishita = getTithiNumberAtMs(nishitaMidMs);
  const tithiAtMoonrise = getTithiNumberAtMs(eveningMoonriseMs);
  const tithiAtNextSunrise = getTithiNumberAtMs(nextSunriseMs);
  const tithiAtPrevSunrise = getTithiNumberAtMs(prevSunriseMs);
  const kshayaTithiNum = panchang.tithi.kshayaTithiNumber;

  // A tithi present at today's sunrise may already have had its principal
  // festival the PREVIOUS evening. Sunrise-only fallback must not duplicate
  // a Pradosha/Nishita observance on two consecutive civil dates.
  const prevSunsetMs = ts?.prevSunsetMs ?? (sunsetMs - 86400000);
  const tithiAtPrevPradosha = getTithiNumberAtMs(prevSunsetMs + 30 * 60000);
  const tithiAtPrevNishita = getTithiNumberAtMs((prevSunsetMs + sunriseMs) / 2);

  const regionalMonthNote = (isShukla || isAdhikaMasa)
    ? `पूर्णिमान्त एवं अमावस्यान्त दोनों परम्पराओं में: ${monthHindi} मास`
    : `उत्तर भारतीय पूर्णिमान्त परम्परा: ${monthHindi} कृष्ण पक्ष • पश्चिम/दक्षिण भारतीय अमावस्यान्त परम्परा: ${monthAmantaHindi} कृष्ण पक्ष`;

  // 1. Check for Solar Sankranti (सूर्य संक्रान्ति एवं क्षेत्रीय सौर पर्व)
  if (panchang.samvat.sankranti?.hasSankranti) {
    const rashiHindi = panchang.samvat.sankranti.rashiNameHindi || 'सूर्य संक्रान्ति';
    const enteredSignIdx = panchang.samvat.sankranti.enteredSignIndex ?? panchang.sunSign.index;

    let specialSankrantiTitle = `${rashiHindi} व पुण्यकाल`;
    let regionalSankrantiNote = 'समस्त भारतवर्ष में सौर मास संक्रमण पर तीर्थ स्नान, अर्घ्य एवं दान की शास्त्रीय परम्परा।';
    if (enteredSignIdx === 9) {
      // Makara Sankranti
      specialSankrantiTitle = 'मकर संक्रान्ति (उत्तरायण / पोंगल / माघ बिहू)';
      regionalSankrantiNote = 'उत्तर भारत: मकर संक्रान्ति व खिचड़ी पर्व • तमिलनाडु: ताइ पोंगल • गुजरात: उत्तरायण • असम: माघ (भोगाली) बिहू • पंजाब: माघी।';
    } else if (enteredSignIdx === 0) {
      // Mesha Sankranti
      specialSankrantiTitle = 'मेष संक्रान्ति (बैसाखी / विषु / पुथांडु / पोहेला बोइशाख / सत्तू संक्रान्ति)';
      regionalSankrantiNote = 'पंजाब: बैसाखी • केरल: विषु • तमिलनाडु: पुथांडु • बंगाल: पोहेला बोइशाख • असम: बोहाग बिहू • ओडिशा: पणा संक्रान्ति • मिथिला/बिहार: सत्तू संक्रान्ति • उत्तराखण्ड: बिखोती।';
    } else if (enteredSignIdx === 3) {
      // Karka Sankranti
      specialSankrantiTitle = 'कर्क संक्रान्ति (दक्षिणायन आरम्भ / हरेला पर्व)';
      regionalSankrantiNote = 'उत्तराखण्ड (कुमाऊँ-गढ़वाल): हरियाली एवं लोककल्याण का पावन हरेला महापर्व तथा दक्षिणायन पुण्यकाल।';
    }

    festivals.push({
      id: `sankranti_${enteredSignIdx}`,
      name: `${panchang.sunSign.name} Sankranti`,
      hindiName: specialSankrantiTitle,
      sanskritName: 'सूर्यसंक्रान्तिः महापुण्यकालः',
      category: 'Sankranti',
      categoryHindi: 'खगोलीय संक्रान्ति',
      hinduMonthHindi: monthHindi,
      pakshaHindi: panchang.tithi.pakshaHindi,
      tithiHindi: panchang.tithi.hindiName,
      isToday: true,
      muhuratDescriptionHindi: `संक्रान्ति प्रवेश समय: ${panchang.samvat.sankranti.timeFormatted || 'दिनमान'}`,
      pujaTimeRangeHindi: panchang.samvat.sankranti.punyaKalaFormatted || 'संक्रान्ति से 16 घटी तक पुण्यकाल',
      fastingRulesHindi: 'पवित्र नदी या तीर्थ में स्नान, भगवान सूर्यनारायण को अर्घ्य, तिल-गुड़ एवं वस्त्र का दान शास्त्रसम्मत है।',
      significanceHindi: 'सूर्य देव का नवीन राशि में संक्रमण। इस समय किया गया जप, तप और दान अक्षय फलदायी होता है।',
      pujaVidhiHindi: [
        'तांबे के लोटे में जल, रोली, अक्षत, लाल पुष्प और काले तिल डालकर सूर्य देव को अर्घ्य दें।',
        'सूर्य गायत्री अथवा "ॐ सूर्याय नमः" मन्त्र का कम से कम 108 बार जप करें।',
        'सुपात्र ब्राह्मण को तिल, कम्बल अथवा अन्न का दान करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ सूर्याय नमः। ॐ घृणिः सूर्याय नमः॥', meaningHindi: 'समस्त ब्रह्माण्ड के प्रकाशक भगवान सूर्यनारायण को सादर नमन।' }
      ],
      decisionRuleKey: 'solar_ingress_punyakala',
      decisionRuleDescriptionHindi: 'धर्मसिन्धु अनुसार संक्रान्ति काल से 16 घटी तक पुण्यकाल तथा यदि सूर्यास्त पश्चात् संक्रान्ति हो तो अगले दिन प्रातः पुण्यकाल मान्य होता है।',
      regionalTraditionHindi: regionalSankrantiNote
    });
  }

  // 2. Check for Ekadashi (एकादशी व्रत — उदयव्यापिनी, अरुणोदय वेध, वृद्धि एवं क्षय एकादशी निर्णय)
  const isUdayaEkadashi = (tithiNum === 11 || tithiNum === 26);
  const isKshayaEkadashiOnDwadashi =
    (tithiNum === 12 && tithiAtPrevSunrise === 10) ||
    (tithiNum === 27 && tithiAtPrevSunrise === 25);
  const isKshayaEkadashiStartingToday = (kshayaTithiNum === 11 || kshayaTithiNum === 26);

  if (isUdayaEkadashi || isKshayaEkadashiOnDwadashi || isKshayaEkadashiStartingToday) {
    const effectiveEkaTithi = isUdayaEkadashi
      ? tithiNum
      : isKshayaEkadashiOnDwadashi
      ? (tithiNum - 1)
      : kshayaTithiNum!;
    const ekaIsShukla = effectiveEkaTithi === 11;

    const ekaInfo = isAdhikaMasa
      ? (ekaIsShukla ? ADHIKA_EKADASHI_DIRECTORY.shukla : ADHIKA_EKADASHI_DIRECTORY.krishna)
      : ((EKADASHI_DIRECTORY[purnimantaIdx] || EKADASHI_DIRECTORY[0])[ekaIsShukla ? 'shukla' : 'krishna']);

    const hasArunodayaDashamiVedha = isUdayaEkadashi && (tithiAtArunodaya === 10 || tithiAtArunodaya === 25);
    const isVriddhiFirstDay = isUdayaEkadashi && (tithiAtNextSunrise === tithiNum);
    const isVriddhiSecondDay = isUdayaEkadashi && (tithiAtPrevSunrise === tithiNum);

    // Compute exact Parana details for this Ekadashi
    const paranaDetails = calculateEkadashiParana(panchang, new Date(sunriseMs));

    let vedhaTraditionNote = `${regionalMonthNote} • स्मार्त एवं वैष्णव दोनों सम्प्रदायों हेतु शुद्ध एकादशी व्रत।`;
    if (hasArunodayaDashamiVedha) {
      vedhaTraditionNote = `${regionalMonthNote} • अरुणोदय काल (${fmtLocal(arunodayaMs)}) में दशमी वेध होने से स्मार्त/वैष्णव भेद संभव; द्वादशी-युता महाद्वादशी वैष्णव जनों हेतु विशेष ग्राह्य।`;
    } else if (isVriddhiFirstDay) {
      vedhaTraditionNote = `${regionalMonthNote} • एकादशी दो सूर्योदयों में व्याप्त (वृद्धि एकादशी - प्रथम दिन: स्मार्त/गृहस्थ विचार, द्वितीय दिन: वैष्णव/उत्तरा एकादशी)।`;
    } else if (isVriddhiSecondDay) {
      vedhaTraditionNote = `${regionalMonthNote} • वृद्धि एकादशी का द्वितीय (उत्तरा) दिवस — स्मार्त एवं वैष्णव सर्वसम्मत व्रत।`;
    } else if (isKshayaEkadashiOnDwadashi || isKshayaEkadashiStartingToday) {
      vedhaTraditionNote = `${regionalMonthNote} • एकादशी तिथि क्षय (दो सूर्योदयों के मध्य पूर्ण) होने से द्वादशी-युता एकादशी व्रत धर्मसिन्धु अनुसार शास्त्रसम्मत।`;
    }

    festivals.push({
      id: `ekadashi_${effectiveEkaTithi}_${purnimantaIdx}`,
      name: ekaInfo.name,
      hindiName: ekaInfo.hindi,
      sanskritName: `${ekaInfo.hindi} व्रतम्`,
      category: 'Ekadashi',
      categoryHindi: 'महाव्रत (एकादशी)',
      hinduMonthHindi: monthHindi,
      pakshaHindi: ekaIsShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      tithiHindi: isUdayaEkadashi ? panchang.tithi.hindiName : (ekaIsShukla ? 'एकादशी (क्षय/द्वादशी-युता)' : 'एकादशी (क्षय/द्वादशी-युता)'),
      isToday: true,
      muhuratDescriptionHindi: isKshayaEkadashiStartingToday
        ? `क्षय एकादशी काल: ${panchang.tithi.kshayaTithiStartTime} से ${panchang.tithi.kshayaTithiEndTime}`
        : `एकादशी तिथि समाप्ति: ${panchang.tithi.endTime}`,
      pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} से श्रीहरि विष्णु पूजन एवं रात्रि जागरण`,
      paranaTimingHindi: paranaDetails.paranaDescriptionHindi,
      fastingRulesHindi: 'एकादशी को चावल एवं अन्न का सर्वथा त्याग करें। निराहार अथवा फलाहारी उपवास रखें और द्वादशी को हरिवासर समाप्त होने के पश्चात् शुभ मुहूर्त में पारण करें।',
      significanceHindi: ekaInfo.meaning,
      pujaVidhiHindi: [
        'प्रातः स्नान कर पीले वस्त्र धारण करें और भगवान लक्ष्मीनारायण के सम्मुख व्रत का संकल्प लें।',
        'तुलसी दल, पीले पुष्प, पंचामृत, केला व ऋतुफल भगवान को अर्पित करें।',
        'विष्णु सहस्रनाम अथवा "ॐ नमो भगवते वासुदेवाय" का पाठ व जप करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ नमो भगवते वासुदेवाय॥', meaningHindi: 'सर्वव्यापी, आनन्दस्वरूप भगवान श्री वासुदेव को हमारा नमन।' }
      ],
      decisionRuleKey: 'ekadashi_arunodaya_vyapini',
      decisionRuleDescriptionHindi: 'निर्णय सिन्धु व धर्म सिन्धु: यदि दशमी अरुणोदय (सूर्योदय से 96 मिनट पूर्व) को स्पर्श न करे तो वह शुद्ध एकादशी ग्राह्य है; एकादशी क्षय होने पर द्वादशी में व्रत किया जाता है।',
      regionalTraditionHindi: vedhaTraditionNote
    });
  }

  // 3. Check for Ekadashi Parana (एकादशी पारण on Dwadashi or post-Kshaya Trayodashi)
  const isDwadashiParanaDay = (tithiNum === 12 || tithiNum === 27);
  const isSkippedDwadashiParanaOnTrayodashi =
    (tithiNum === 13 && tithiAtPrevSunrise === 11) ||
    (tithiNum === 28 && tithiAtPrevSunrise === 26);

  if (isDwadashiParanaDay || isSkippedDwadashiParanaOnTrayodashi) {
    const paranaInfo = calculateEkadashiParana(panchang, new Date(sunriseMs));
    festivals.push({
      id: `parana_${tithiNum}`,
      name: 'Ekadashi Vrat Parana',
      hindiName: 'एकादशी व्रत पारण',
      sanskritName: 'एकादशीव्रत-पारणम्',
      category: 'Vrat',
      categoryHindi: 'पारण काल',
      hinduMonthHindi: monthHindi,
      pakshaHindi: panchang.tithi.pakshaHindi,
      tithiHindi: panchang.tithi.hindiName,
      isToday: true,
      muhuratDescriptionHindi: `पारण मुहूर्त: ${paranaInfo.paranaStartTime} से ${paranaInfo.paranaEndTime}`,
      pujaTimeRangeHindi: `${paranaInfo.paranaStartTime} से ${paranaInfo.paranaEndTime} (हरिवासर वर्जित कर)`,
      paranaTimingHindi: paranaInfo.paranaDescriptionHindi,
      fastingRulesHindi: 'प्रातः भगवान विष्णु की पूजा कर ब्राह्मण या गौ को भोजन कराने के पश्चात् सात्विक अन्न व तुलसी-चरणामृत से व्रत खोलें।',
      significanceHindi: 'एकादशी व्रत का पूर्ण फल पारण को शास्त्रोक्त समय पर हरिवासर त्याग कर विधिपूर्वक संपन्न करने से ही प्राप्त होता है।',
      pujaVidhiHindi: [
        'प्रातः स्नान कर भगवान विष्णु का पंचोपचार पूजन करें।',
        'तुलसी दल चरणामृत के साथ ग्रहण कर अन्न का भोग लगाएं।',
        'ब्राह्मण को दान-दक्षिणा देकर व्रत का पारण करें।'
      ],
      mantras: [
        { sanskrit: 'एकादश्यामुपवसन् द्वादश्यां परतोऽहरेत्। विष्णुप्रीत्यर्थमेवेह कुरु पारणमुत्तमम्॥', meaningHindi: 'भगवान विष्णु की प्रसन्नता हेतु एकादशी उपवास के उपरांत द्वादशी को पारण करें।' }
      ],
      decisionRuleKey: 'parana_hari_vasara_exclusion',
      decisionRuleDescriptionHindi: 'धर्म सिन्धु: द्वादशी के प्रथम चतुर्थांश (हरिवासर — प्रथम 3° अंश) में पारण सर्वथा वर्जित है। हरिवासर समाप्त होने के बाद एवं द्वादशी समाप्ति/मध्याह्न से पूर्व ही पारण करें।',
      regionalTraditionHindi: regionalMonthNote
    });
  }

  // 4. Check for Pradosh Vrat (प्रदोष व्रत — प्रदोषव्यापिनी त्रयोदशी अथवा उदया त्रयोदशी)
  const isPradoshaTrayodashi =
    tithiAtSunset === 13 || tithiAtPradosha === 13 ||
    tithiAtSunset === 28 || tithiAtPradosha === 28;
  const isUdayaTrayodashi = (tithiNum === 13 || tithiNum === 28);

  if (isPradoshaTrayodashi || (isUdayaTrayodashi &&
    tithiAtPrevPradosha !== tithiNum)) {
    const PRADOSH_TYPES: Record<number, { name: string; benefit: string }> = {
      0: { name: 'रवि प्रदोष व्रत', benefit: 'दीर्घायु, उत्तम आरोग्य एवं मान-सम्मान की प्राप्ति' },
      1: { name: 'सोम प्रदोष व्रत', benefit: 'मनोवांछित फल, मानसिक शांति एवं शिव-कृपा' },
      2: { name: 'भौम (मंगल) प्रदोष व्रत', benefit: 'ऋण मुक्ति, भूमि-भवन लाभ एवं पराक्रम वृद्धि' },
      3: { name: 'बुध प्रदोष व्रत', benefit: 'ज्ञान, बुद्धि, विद्या एवं समस्त कामनाओं की पूर्ति' },
      4: { name: 'गुरु प्रदोष व्रत', benefit: 'शत्रु नाश, आध्यात्मिक उन्नति एवं पितृ दोष निवारण' },
      5: { name: 'शुक्र प्रदोष व्रत', benefit: 'दांपत्य सुख, ऐश्वर्य, सौंदर्य एवं सौभाग्य वृद्धि' },
      6: { name: 'शनि प्रदोष व्रत', benefit: 'संतान सुख, पदोन्नति एवं शनि की साढ़ेसाती-ढैय्या शांति' }
    };
    const pType = PRADOSH_TYPES[varaIdx];
    const pradoshPakshaShukla = (tithiAtPradosha === 13 || tithiAtSunset === 13 || tithiNum === 13);

    festivals.push({
      id: `pradosh_${pradoshPakshaShukla ? 13 : 28}`,
      name: pType.name,
      hindiName: pType.name,
      sanskritName: 'प्रदोषव्रतम् (शिवपूजा)',
      category: 'Vrat',
      categoryHindi: 'शिव महाव्रत',
      hinduMonthHindi: monthHindi,
      pakshaHindi: pradoshPakshaShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      tithiHindi: 'त्रयोदशी',
      isToday: true,
      muhuratDescriptionHindi: `प्रदोष काल: ${pradoshaRangeStr}`,
      pujaTimeRangeHindi: `सायं ${pradoshaRangeStr} (प्रदोष वेला)`,
      fastingRulesHindi: 'दिन भर निराहार अथवा फलाहारी उपवास रखें। सायं प्रदोष काल में भगवान शिव व माता पार्वती का अभिषेक कर प्रसाद ग्रहण करें।',
      significanceHindi: pType.benefit,
      pujaVidhiHindi: [
        'प्रदोष वेला में शुद्ध होकर सफेद अथवा स्वच्छ वस्त्र धारण करें।',
        'शिवलिंग पर कच्चा दूध, गंगाजल, बेलपत्र, भांग, धतूरा और भस्म अर्पित करें।',
        'महामृत्युंजय मन्त्र अथवा ॐ नमः शिवाय का 108 बार जप करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ नमः शिवाय॥ ॐ तत्पुरुषाय विद्महे महादेवाय धीमहि तन्नो रुद्रः प्रचोदयात्॥', meaningHindi: 'देवाधिदेव महादेव शिव को हमारा कोटिशः नमन।' }
      ],
      decisionRuleKey: 'trayodashi_pradosha_vyapini',
      decisionRuleDescriptionHindi: isPradoshaTrayodashi
        ? `निर्णय सिन्धु: आज सूर्यास्त (${panchang.sunset}) पश्चात् प्रदोष काल (${pradoshaRangeStr}) में त्रयोदशी तिथि व्याप्त होने से आज मुख्य प्रदोष व्रत शास्त्रसम्मत है।`
        : `उदयातिथि त्रयोदशी (${panchang.tithi.endTime} तक); प्रदोष काल पूजन समय: ${pradoshaRangeStr}।`,
      regionalTraditionHindi: regionalMonthNote
    });
  }

  // 5. Check for Shivaratri (मासिक शिवरात्रि व महाशिवरात्रि — निशीथव्यापिनी कृष्ण चतुर्दशी अथवा उदया कृष्ण चतुर्दशी)
  const isNishitaChaturdashi = (tithiAtNishita === 29);
  const isUdayaKrishnaChaturdashi = (tithiNum === 29);
  const isKshayaKrishnaChaturdashi = (kshayaTithiNum === 29);

  if (isNishitaChaturdashi ||
      (isUdayaKrishnaChaturdashi && tithiAtPrevNishita !== 29) ||
      (isKshayaKrishnaChaturdashi && tithiAtPrevNishita !== 29)) {
    const isMahaShivaratri = (purnimantaIdx === 11 || amantaIdx === 10) && !isAdhikaMasa;
    const festName = isMahaShivaratri ? 'महाशिवरात्रि' : 'मासिक शिवरात्रि व्रत';

    festivals.push({
      id: isMahaShivaratri ? 'maha_shivaratri' : 'masik_shivaratri',
      name: festName,
      hindiName: festName,
      sanskritName: isMahaShivaratri ? 'महाशिवरात्रिः महापर्व' : 'मासिक-शिवरात्रि-व्रतम्',
      category: isMahaShivaratri ? 'Major Festival' : 'Vrat',
      categoryHindi: isMahaShivaratri ? 'प्रमुख महापर्व' : 'मासिक व्रत',
      hinduMonthHindi: monthHindi,
      pakshaHindi: 'कृष्ण पक्ष',
      tithiHindi: 'चतुर्दशी',
      isToday: true,
      muhuratDescriptionHindi: `निशीथ काल (मध्यरात्रि का अष्टम मुहूर्त): ${nishitaRangeStr}`,
      pujaTimeRangeHindi: `निशीथ काल (${nishitaRangeStr}) एवं रात्रि के चारों प्रहर (${panchang.sunset} से ${fmtLocal(nextSunriseMs)} तक)`,
      paranaTimingHindi: `अगले दिन प्रातः सूर्योदय (${fmtLocal(nextSunriseMs)}) पश्चात् चतुर्दशी समाप्ति से पूर्व पारण करें।`,
      fastingRulesHindi: 'चतुर्दशी को पूर्ण उपवास रखें। रात्रि में जागरण करते हुए चारों प्रहर में शिवलिंग का दुग्ध, दही, घृत, मधु व गंगाजल से अभिषेक करें।',
      significanceHindi: isMahaShivaratri
        ? 'भगवान शिव का ज्योतिर्लिंग रूप में प्राकट्य एवं माता पार्वती संग पावन परिणयोत्सव।'
        : 'प्रत्येक मास की कृष्ण चतुर्दशी को शिव कृपा एवं आत्म-शुद्धि हेतु मासिक शिवरात्रि का विधान है।',
      pujaVidhiHindi: [
        'प्रातः संकल्प लेकर निराहार अथवा फलाहारी रहें।',
        'संध्या एवं निशीथ काल में पंचामृत से शिवलिंग का अभिषेक करें।',
        'अखण्डित बिल्वपत्र, शमीपत्र, सफेद चन्दन, भस्म एवं मदार के पुष्प अर्पित करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥', meaningHindi: 'त्रिनेत्रधारी महादेव शिव हमें मृत्यु भय से मुक्त कर अमृत पद प्रदान करें।' }
      ],
      decisionRuleKey: 'chaturdashi_nishita_vyapini',
      decisionRuleDescriptionHindi: isNishitaChaturdashi
        ? `धर्म सिन्धु: आज मध्यरात्रि निशीथ काल (${nishitaRangeStr}) में कृष्ण चतुर्दशी व्यापिनी होने से आज मुख्य शिवरात्रि व्रत एवं निशीथ पूजन ग्राह्य है।`
        : `उदयाव्यापिनी कृष्ण चतुर्दशी (${panchang.tithi.endTime} तक); निशीथ काल समय: ${nishitaRangeStr}।`,
      regionalTraditionHindi: isMahaShivaratri
        ? 'उत्तर भारत (पूर्णिमान्त): फाल्गुन कृष्ण चतुर्दशी • महाराष्ट्र, गुजरात, कर्नाटक, आन्ध्र (अमावस्यान्त): माघ कृष्ण चतुर्दशी • कश्मीर: हेरथ (हर-रात्रि) महोत्सव।'
        : regionalMonthNote
    });
  }

  // 5b. Check for Monthly Sankashti Chaturthi (संकष्टी चतुर्थी — चन्द्रोदयव्यापिनी कृष्ण चतुर्थी) & Vinayaka Chaturthi
  const isMoonriseKrishnaChaturthi = (tithiAtMoonrise === 19 || (tithiNum === 19 && tithiAtSunset === 19));
  if (isMoonriseKrishnaChaturthi || tithiNum === 19) {
    const isAngaraki = (varaIdx === 2);
    const isMaghiGaneshJayanti = (!isAdhikaMasa && (purnimantaIdx === 10 || amantaIdx === 9));
    const sankashtiName = isAngaraki
      ? 'अंगारकी संकष्टी गणेश चतुर्थी व्रत'
      : isMaghiGaneshJayanti
      ? 'सकट चौथ (तिलकुटा चौथ / माघी संकष्टी चतुर्थी)'
      : 'संकष्टी गणेश चतुर्थी व्रत';

    festivals.push({
      id: `sankashti_${purnimantaIdx}`,
      name: isAngaraki ? 'Angaraki Sankashti Chaturthi' : 'Sankashti Chaturthi Vrat',
      hindiName: sankashtiName,
      sanskritName: 'संकष्टीचतुर्थीव्रतम् (चन्द्रार्घ्यम्)',
      category: 'Vrat',
      categoryHindi: 'गणेश महाव्रत',
      hinduMonthHindi: monthHindi,
      pakshaHindi: 'कृष्ण पक्ष',
      tithiHindi: 'चतुर्थी',
      isToday: true,
      muhuratDescriptionHindi: `चन्द्रोदय अर्घ्य काल: ${panchang.moonrise}`,
      pujaTimeRangeHindi: `सायं प्रदोष वेला एवं रात्रि चन्द्रोदय (${panchang.moonrise}) पर श्री गणेश पूजन व चन्द्र अर्घ्य`,
      paranaTimingHindi: `रात्रि में चन्द्रोदय (${panchang.moonrise}) के समय चन्द्र दर्शन व अर्घ्य देने के पश्चात् पारण करें।`,
      fastingRulesHindi: 'दिन भर उपवास रखकर रात्रि में चन्द्रोदय होने पर श्री गणेश का दूर्वा व मोदक से पूजन और चन्द्रमा को अर्घ्य देकर व्रत खोलें।',
      significanceHindi: isAngaraki
        ? 'मंगलवार युक्त संकष्टी चतुर्थी (अंगारकी योग) के एक व्रत से वर्ष भर की समस्त चतुर्थियों का पुण्य प्राप्त होता है।'
        : 'समस्त संकटों, विघ्नों एवं संतान के कष्टों के निवारण हेतु चन्द्रोदयव्यापिनी चतुर्थी का पावन व्रत।',
      pujaVidhiHindi: [
        'सायं स्नान कर भगवान श्री गणेश को 21 दूर्वा की गांठें, लाल पुष्प, सिन्दूर और तिल-गुड़ के लड्डू (मोदक) अर्पित करें।',
        'संकटनाशन गणेश स्तोत्र का पाठ करें एवं रात्रि में चन्द्रमा को दूध-जल-रोली से अर्घ्य दें।'
      ],
      mantras: [
        { sanskrit: 'ॐ गं गणपतये नमः॥ प्रणम्य शिरसा देवं गौरीपुत्रं विनायकम्॥', meaningHindi: 'माँ गौरी के पुत्र भगवान श्री विनायक को शीश नवाकर प्रणाम।' }
      ],
      decisionRuleKey: 'chaturthi_moonrise_vyapini',
      decisionRuleDescriptionHindi: isMoonriseKrishnaChaturthi
        ? `धर्म सिन्धु एवं निर्णय सिन्धु: कृष्ण पक्ष की चतुर्थी आज रात्रि चन्द्रोदय (${panchang.moonrise}) में व्याप्त होने से आज मुख्य संकष्टी चतुर्थी व्रत शास्त्रसम्मत है।`
        : `उदयातिथि कृष्ण चतुर्थी (${panchang.tithi.endTime} तक); चन्द्रोदय (${panchang.moonrise}) में पंचमी होने से चन्द्रोदय-व्याप्ति पूर्व रात्रि में विचारणीय।`,
      regionalTraditionHindi: regionalMonthNote
    });
  }

  // 5c. Check for Monthly Vinayaka Chaturthi (विनायक चतुर्थी — मध्याह्नव्यापिनी शुक्ल चतुर्थी)
  const isMadhyahnaShuklaChaturthi = (tithiAtMadhyahna === 4);
  const isUdayaShuklaChaturthi = (tithiNum === 4 || kshayaTithiNum === 4);
  if ((isMadhyahnaShuklaChaturthi || isUdayaShuklaChaturthi) && (isShukla || tithiAtMadhyahna === 4)) {
    const isAngarakiVinayaka = (varaIdx === 2);
    const isMaghiGaneshJayantiShukla = (!isAdhikaMasa && purnimantaIdx === 10);
    const vinayakaName = isMaghiGaneshJayantiShukla
      ? 'माघी गणेश जयन्ती (तिलकुण्ड विनायक चतुर्थी व्रत)'
      : isAngarakiVinayaka
      ? 'अंगारकी विनायक गणेश चतुर्थी व्रत'
      : 'विनायक श्री गणेश चतुर्थी व्रत';

    festivals.push({
      id: `vinayaka_chaturthi_${purnimantaIdx}`,
      name: isMaghiGaneshJayantiShukla ? 'Maghi Ganesh Jayanti (Vinayaka Chaturthi)' : 'Vinayaka Chaturthi Vrat',
      hindiName: vinayakaName,
      sanskritName: 'वैनायकीचतुर्थीव्रतम् (मध्याह्नपूजनम्)',
      category: 'Vrat',
      categoryHindi: 'गणेश महाव्रत',
      hinduMonthHindi: monthHindi,
      pakshaHindi: 'शुक्ल पक्ष',
      tithiHindi: 'चतुर्थी',
      isToday: true,
      muhuratDescriptionHindi: `मध्याह्न गणेश पूजन मुहूर्त: ${madhyahnaRangeStr}`,
      pujaTimeRangeHindi: `मध्याह्न काल (${madhyahnaRangeStr}) में भगवान सिद्धिविनायक पूजन`,
      paranaTimingHindi: `मध्याह्न पूजन एवं मोदक भोग के उपरांत फलाहार; अगले दिन प्रातः पंचमी में व्रत पारण (सायं चन्द्र दर्शन वर्जित)।`,
      fastingRulesHindi: 'शुक्ल पक्ष की चतुर्थी को मध्याह्न काल में भगवान श्री गणेश का पूजन करें। विनायक चतुर्थी में चन्द्र दर्शन निषिद्ध माना जाता है।',
      significanceHindi: 'बुद्धि, विद्या, ऋद्धि-सिद्धि एवं कार्य-सिद्धि हेतु प्रत्येक मास के शुक्ल पक्ष की चतुर्थी को विनायक चतुर्थी व्रत का शास्त्रीय विधान है।',
      pujaVidhiHindi: [
        'मध्याह्न काल में स्नान कर लाल या पीले वस्त्र धारण करें और श्री गणेश का आवाहन करें।',
        'सिन्दूर, 21 दूर्वा दल, लाल गुड़हल पुष्प एवं मोदक/लड्डू का भोग अर्पित करें।',
        'गणेश अथर्वशीर्ष एवं "ॐ गं गणपतये नमः" मन्त्र का 108 बार जप करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ गं गणपतये नमः॥ वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ। निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥', meaningHindi: 'विघ्नहर्ता भगवान श्री सिद्धिविनायक हमारे समस्त कार्यों को निर्विघ्न सिद्ध करें।' }
      ],
      decisionRuleKey: 'vinayaka_chaturthi_madhyahna_vyapini',
      decisionRuleDescriptionHindi: isMadhyahnaShuklaChaturthi
        ? `धर्म सिन्धु एवं निर्णय सिन्धु: शुक्ल पक्ष की चतुर्थी आज मध्याह्न काल (${madhyahnaRangeStr}) में व्याप्त होने से आज विनायक चतुर्थी व्रत सर्वसम्मत है।`
        : `उदयातिथि शुक्ल चतुर्थी (${panchang.tithi.endTime} तक); मध्याह्न काल (${madhyahnaRangeStr}) में तिथि-द्वय विचारणीय।`,
      regionalTraditionHindi: `${regionalMonthNote} • महाराष्ट्र व कोंकण में माघ शुक्ल चतुर्थी को श्री गणेश जयन्ती महोत्सव।`
    });
  }

  // 6. Check for Purnima (पूर्णिमा व्रत, स्नान-दान एवं पूर्णिमा के महापर्व)
  const isUdayaPurnima = (tithiNum === 15);
  const isPradoshaPurnima = (tithiAtSunset === 15 || tithiAtPradosha === 15);
  const isKshayaPurnima = (kshayaTithiNum === 15);

  if (isUdayaPurnima || isPradoshaPurnima || isKshayaPurnima) {
    let purnimaSpecialName = 'पूर्णिमा व्रत व सत्यनारायण पूजन';
    let purnimaSignificance = 'सत्यनारायण भगवान की कथा, दीपदान एवं चन्द्र अर्घ्य से सुख-समृद्धि की प्राप्ति।';
    let purnimaRegional = regionalMonthNote;

    // Exact Bhadra (Vishti Karana = first half of Purnima, 168° to 174°) end time calculation
    const bhadraEndOnPurnima = findKaranaCrossing(new Date(sunriseMs), 174, tithiNum < 15);
    const bhadraEndStr = fmtLocal(bhadraEndOnPurnima.getTime());

    if (!isAdhikaMasa) {
      if (purnimantaIdx === 6) {
        purnimaSpecialName = 'शरद पूर्णिमा (कोजागरी लक्ष्मी पूजा व अमृत वर्षा)';
        purnimaSignificance = 'भगवान श्री कृष्ण की महारास रात्रि एवं सोलह कलाओं से युक्त चन्द्रमा द्वारा अमृत वर्षा। रात्रि में खीर खुले आकाश में रखने का विधान।';
        purnimaRegional = 'उत्तर व पश्चिम भारत: शरद पूर्णिमा / रास पूर्णिमा • बंगाल, ओडिशा व मिथिला: कोजागरी लक्खी पूजा • गुजरात: शरद पूनम।';
      } else if (purnimantaIdx === 7) {
        purnimaSpecialName = 'कार्तिक पूर्णिमा (देव दीपावली, त्रिपुरारी पूर्णिमा व गुरु नानक प्रकाश पर्व)';
        purnimaSignificance = 'भगवान शिव द्वारा त्रिपुरासुर का वध एवं देवताओं द्वारा काशी में गंगा तट पर दीपदान। तीर्थ स्नान व दीपदान का महापर्व।';
        purnimaRegional = 'काशी व उत्तर भारत: देव दीपावली एवं गंगा स्नान • ओडिशा: बोइता बन्दना (कार्तिक पूर्णिमा) • सिख परम्परा: गुरु नानक देव जी प्रकाश पर्व।';
      } else if (purnimantaIdx === 4) {
        purnimaSpecialName = 'रक्षा बन्धन एवं श्रावणी उपाकर्म';
        purnimaSignificance = 'भाई-बहन के पावन स्नेह का पर्व एवं द्विज-जनों का रक्षा-सूत्र बन्धन व वेदारम्भ उपाकर्म संस्कार।';
        purnimaRegional = `उत्तर व मध्य भारत: रक्षाबन्धन • महाराष्ट्र व कोंकण: नारली पूर्णिमा • दक्षिण भारत: अवनी अवित्तम (उपाकर्म) • भद्रा समाप्ति: ${bhadraEndStr}।`;
      } else if (purnimantaIdx === 3) {
        purnimaSpecialName = 'गुरु पूर्णिमा (व्यास पूर्णिमा)';
        purnimaSignificance = 'महर्षि कृष्णद्वैपायन वेदव्यास जी का प्राकट्य दिवस एवं सद्गुरु पूजन व वन्दन का महापर्व।';
      } else if (purnimantaIdx === 1) {
        purnimaSpecialName = 'बुद्ध पूर्णिमा (वैशाखी पूर्णिमा एवं कूर्म जयन्ती)';
        purnimaSignificance = 'भगवान गौतम बुद्ध का प्राकट्य, बोधज्ञान व महापरिनिर्वाण दिवस तथा भगवान विष्णु के कूर्म अवतार की जयन्ती।';
      } else if (purnimantaIdx === 11) {
        purnimaSpecialName = 'होलिका दहन (फाल्गुनी पूर्णिमा)';
        purnimaSignificance = 'भक्त प्रह्लाद की रक्षा, होलिका दहन एवं असत्य पर सत्य की विजय का वसन्तोत्सव।';
        purnimaRegional = `उत्तर व पश्चिम भारत: होलिका दहन (भद्रा समाप्ति: ${bhadraEndStr}) • बंगाल व ओडिशा: दोल पूर्णिमा / दोलयात्रा • दक्षिण भारत: कामदहनम्।`;
      } else if (purnimantaIdx === 0) {
        purnimaSpecialName = 'हनुमान जयन्ती (चैत्र पूर्णिमा)';
        purnimaSignificance = 'भगवान शिव के एकादश रुद्रावतार संकटमोचन श्री हनुमान जी का पावन अवतरण दिवस।';
      } else if (purnimantaIdx === 10) {
        purnimaSpecialName = 'माघी पूर्णिमा (प्रयाग कल्पवास समापन व रविदास जयन्ती)';
        purnimaSignificance = 'प्रयागराज संगम स्नान, कल्पवास समापन, सत्यनारायण कथा एवं संत शिरोमणि गुरु रविदास जयन्ती।';
      }
    }

    festivals.push({
      id: `purnima_${purnimantaIdx}`,
      name: purnimaSpecialName,
      hindiName: purnimaSpecialName,
      sanskritName: 'पूर्णिमाव्रतं सत्यनारायणपूजनम्',
      category: 'Purnima',
      categoryHindi: 'पूर्णिमा महापर्व',
      hinduMonthHindi: monthHindi,
      pakshaHindi: 'शुक्ल पक्ष',
      tithiHindi: 'पूर्णिमा',
      isToday: true,
      muhuratDescriptionHindi: isUdayaPurnima
        ? `पूर्णिमा तिथि समाप्ति: ${panchang.tithi.endTime}`
        : `प्रदोषव्यापिनी पूर्णिमा आरम्भ: ${panchang.tithi.endTime}`,
      pujaTimeRangeHindi: `सायं चन्द्रोदय काल: ${panchang.moonrise} अथवा प्रदोष काल (${pradoshaRangeStr})`,
      paranaTimingHindi: 'संध्या पूजन एवं चन्द्रमा को अर्घ्य देने के पश्चात् पारण करें।',
      fastingRulesHindi: 'प्रातः पवित्र नदी में स्नान, श्री सत्यनारायण भगवान की कथा, सायं चन्द्रमा को कच्चे दूध का अर्घ्य एवं दीपदान।',
      significanceHindi: purnimaSignificance,
      pujaVidhiHindi: [
        'प्रातः स्नान कर श्रीहरि विष्णु व महालक्ष्मी की स्थापना करें।',
        'गेहूं के आटे की पंजीरी (प्रसाद), पंचामृत, केले व तुलसी पत्र अर्पित करें।',
        'सायं चन्द्रमा को अर्घ्य देकर दीप प्रज्वलित करें।'
      ],
      mantras: [
        { sanskrit: 'ॐ सोमाय नमः॥ ॐ नमो नारायणाय॥', meaningHindi: 'चन्द्र देव एवं भगवान लक्ष्मीनारायण को हमारा सादर प्रणाम।' }
      ],
      decisionRuleKey: 'purnima_pradosha_moonrise',
      decisionRuleDescriptionHindi: isUdayaPurnima && isPradoshaPurnima
        ? 'निर्णय सिन्धु: आज पूर्णिमा उदयव्यापिनी एवं प्रदोषव्यापिनी दोनों होने से व्रत एवं स्नान-दान दोनों आज ही शास्त्रसम्मत हैं।'
        : isPradoshaPurnima
        ? `निर्णय सिन्धु: आज सायं प्रदोष काल (${pradoshaRangeStr}) व चन्द्रोदय में पूर्णिमा व्याप्त होने से व्रत पूर्णिमा आज ग्राह्य है।`
        : 'निर्णय सिन्धु: उदयाव्यापिनी पूर्णिमा होने से आज स्नान-दान पूर्णिमा एवं प्रातः सत्यनारायण पूजन मान्य है।',
      regionalTraditionHindi: purnimaRegional
    });
  }

  // 7. Check for Amavasya & Diwali (अमावस्या — अपराह्नव्यापिनी दर्श/श्राद्ध, उदया स्नान-दान एवं प्रदोषव्यापिनी दीपावली)
  const isUdayaAmavasya = (tithiNum === 30);
  const isAparahnaAmavasya = (tithiAtAparahna === 30);
  const isPradoshaAmavasya = (tithiAtSunset === 30 || tithiAtPradosha === 30 || tithiAtNishita === 30);
  const isKshayaAmavasya = (kshayaTithiNum === 30);

  if (isUdayaAmavasya || isAparahnaAmavasya || isPradoshaAmavasya || isKshayaAmavasya) {
    const isKartikaPurnimanta = (purnimantaIdx === 7 || amantaIdx === 6) && !isAdhikaMasa;

    // Dedicated Diwali Major Festival card when Kartika Amavasya prevails at Pradosha/Nishita (or Udaya when no evening touches)
    if (isKartikaPurnimanta && (isPradoshaAmavasya ||
      (isUdayaAmavasya && tithiAtPrevPradosha !== 30 && tithiAtPrevNishita !== 30))) {
      festivals.push({
        id: 'diwali_mahalakshmi_puja',
        name: 'Diwali (Deepavali & Mahalakshmi Puja)',
        hindiName: 'दीपावली (महालक्ष्मी पूजन एवं सुखरात्रि)',
        sanskritName: 'दीपावली महालक्ष्मीपूजनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'अमावस्या',
        isToday: true,
        muhuratDescriptionHindi: `प्रदोष काल: ${pradoshaRangeStr} • निशीथ काल: ${nishitaRangeStr}`,
        pujaTimeRangeHindi: `प्रदोष काल (${pradoshaRangeStr}) एवं स्थिर वृषभ/सिंह लग्न में महालक्ष्मी-गणेश-कुबेर पूजन`,
        paranaTimingHindi: 'रात्रि में महालक्ष्मी पूजन व दीपदान के उपरांत प्रसाद ग्रहण करें।',
        fastingRulesHindi: 'प्रदोष काल में महालक्ष्मी, श्रीगणेश, कुबेर, सरस्वती एवं बही-खाता पूजन तथा घर-आंगन में दीपमाला प्रज्वलन।',
        significanceHindi: 'समुद्र मंथन से भगवती महालक्ष्मी का प्राकट्य एवं भगवान श्री राम का लंका विजय उपरांत अयोध्या आगमन।',
        pujaVidhiHindi: [
          'ईशान या उत्तर दिशा में लाल वस्त्र बिछाकर अष्टदल कमल पर महालक्ष्मी व श्रीगणेश को स्थापित करें।',
          'कमल पुष्प, कमलगट्टा, कौड़ी, धनिया, खील-बताशे, मिष्ठान्न एवं स्वर्ण-रजत आभूषण अर्पित करें।',
          'श्रीसूक्त एवं महालक्ष्मी अष्टकम् का पाठ कर देवालय, तुलसी चौरा व द्वार पर घृत व तिल तेल के दीप जलाएं।'
        ],
        mantras: [
          { sanskrit: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद श्रीं ह्रीं श्रीं ॐ महालक्ष्म्यै नमः॥', meaningHindi: 'कमलवासिनी भगवती महालक्ष्मी हम पर प्रसन्न होकर सुख-ऐश्वर्य प्रदान करें।' }
        ],
        decisionRuleKey: 'diwali_pradosha_amavasya',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु व निर्णय सिन्धु: कार्तिक कृष्ण अमावस्या जिस दिन प्रदोष काल एवं निशीथ काल में व्याप्त हो, उसी दिन दीपावली लक्ष्मी पूजन शास्त्रसम्मत है।',
        regionalTraditionHindi: 'उत्तर भारत (पूर्णिमान्त): कार्तिक अमावस्या • महाराष्ट्र व गुजरात (अमावस्यान्त): आश्विन अमावस्या (चोपड़ा पूजन / शारदा पूजन) • बंगाल व असम: अन्विता काली पूजा।'
      });
    }

    if (isUdayaAmavasya || isAparahnaAmavasya || isKshayaAmavasya) {
      let amavasyaName = 'दर्श अमावस्या (पितृ तर्पण व दान)';
      if (varaIdx === 1) amavasyaName = 'सोमवती अमावस्या (अश्वत्थ प्रदक्षिणा महापर्व)';
      else if (varaIdx === 6) amavasyaName = 'शनिश्चरी अमावस्या (शनि दोष शांति)';
      else if (!isAdhikaMasa && (purnimantaIdx === 6 || amantaIdx === 5)) amavasyaName = 'सर्वपितृ अमावस्या (महालया श्राद्ध समापन)';
      else if (!isAdhikaMasa && (purnimantaIdx === 10 || amantaIdx === 9)) amavasyaName = 'मौनी अमावस्या (माघी/कुम्भ स्नान महापर्व)';
      else if (!isAdhikaMasa && (purnimantaIdx === 2 || amantaIdx === 1)) amavasyaName = 'वट सावित्री अमावस्या एवं शनि जयन्ती';
      else if (!isAdhikaMasa && (purnimantaIdx === 4 || amantaIdx === 3)) amavasyaName = 'हरियाली (चितलगी) अमावस्या';
      else if (!isAdhikaMasa && (purnimantaIdx === 5 || amantaIdx === 4)) amavasyaName = 'कुशग्रहणी (पिठोरी) अमावस्या';

      festivals.push({
        id: `amavasya_${purnimantaIdx}`,
        name: amavasyaName,
        hindiName: amavasyaName,
        sanskritName: 'अमावस्या पितृतर्पणम्',
        category: 'Amavasya',
        categoryHindi: 'अमावस्या पर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'अमावस्या',
        isToday: true,
        muhuratDescriptionHindi: isUdayaAmavasya
          ? `अमावस्या तिथि समाप्ति: ${panchang.tithi.endTime}`
          : `अपराह्नव्यापिनी दर्श अमावस्या (${aparahnaRangeStr})`,
        pujaTimeRangeHindi: `अपराह्न काल (${aparahnaRangeStr}) पितृ तर्पण हेतु एवं प्रातः तीर्थ स्नान`,
        fastingRulesHindi: 'पितरों के निमित्त तर्पण, पिंडदान, ब्राह्मण भोजन, गौ-ग्रास एवं दीपदान का विशेष शास्त्रीय विधान है।',
        significanceHindi: 'समस्त पितरों की तृप्ति, कालसर्प व पितृदोष शांति तथा दरिद्रता निवारण हेतु पावन काल।',
        pujaVidhiHindi: [
          'तांबे के पात्र में जल, काले तिल, जौ, सफेद पुष्प व कुशा लेकर दक्षिण दिशा की ओर मुख कर तर्पण करें।',
          'पीपल के वृक्ष को जल दें एवं सात बार परिक्रमा करें।',
          'सायं मुख्य द्वार पर यम एवं पितरों के निमित्त दीप प्रज्वलित करें।'
        ],
        mantras: [
          { sanskrit: 'ॐ पितृभ्यः स्वधायिभ्यः स्वधा नमः। पितामहेभ्यः स्वधायिभ्यः स्वधा नमः॥', meaningHindi: 'समस्त ज्ञात-अज्ञात पितरों को हमारा सादर नमन।' }
        ],
        decisionRuleKey: 'amavasya_aparahna_vyapini',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: श्राद्ध व तर्पण हेतु अपराह्नव्यापिनी अमावस्या तथा स्नान-दान हेतु उदयाव्यापिनी अमावस्या ग्राह्य होती है।',
        regionalTraditionHindi: regionalMonthNote
      });
    }
  }

  // 8. Specific Classical Annual Festivals (Non-Adhika Nija Months)
  if (!isAdhikaMasa) {
    // 8a. Chaitra Shukla Pratipada (चैत्र नवरात्रि घटस्थापना, गुड़ी पड़वा, उगादि व हिन्दू नववर्ष)
    if ((tithiNum === 1 || kshayaTithiNum === 1) && isShukla && purnimantaIdx === 0) {
      festivals.push({
        id: 'chaitra_navratri_start',
        name: 'Chaitra Navratri Ghatasthapana, Gudi Padwa, Ugadi & Hindu New Year',
        hindiName: 'चैत्र नवरात्रि घटस्थापना, गुड़ी पड़वा, उगादि एवं हिन्दू नववर्ष',
        sanskritName: 'नवसंवत्सरारम्भः घटस्थापनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'चैत्र',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'प्रतिपदा',
        isToday: true,
        muhuratDescriptionHindi: `प्रातः घटस्थापना एवं अभिजित मुहूर्त (${abhijitRangeStr})`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} के पश्चात् अथवा अभिजित मुहूर्त (${abhijitRangeStr})`,
        fastingRulesHindi: 'प्रतिपदा से नवमी तक 9 दिनों का अखंड उपवास अथवा एकभुक्त फलाहार तथा नवसंवत्सर पंचांग श्रवण।',
        significanceHindi: `विक्रम संवत ${panchang.samvat.vikramSamvat} एवं शालिवाहन शक संवत ${panchang.samvat.shakaSamvat} का शुभारम्भ, ब्रह्मा जी द्वारा सृष्टि रचना का प्रथम दिवस एवं माँ दुर्गा की आराधना।`,
        pujaVidhiHindi: [
          'मिट्टी की वेदी बनाकर सप्तधान्य (जौ) बोएं और उस पर जल-कलश स्थापित करें।',
          'कलश पर पंचपल्लव, सुपारी, सिक्का रखकर लाल वस्त्र में लिपटा नारियल रखें।',
          'माँ शैलपुत्री का ध्यान करते हुए दुर्गा सप्तशती का पाठ एवं संवत्सर फल श्रवण करें।'
        ],
        mantras: [
          { sanskrit: 'वन्दे वाञ्छितलाभाय चन्द्रार्धकृतशेखराम्। वृषारूढां शूलधरां शैलपुत्रीं यशस्विनीम्॥', meaningHindi: 'माँ शैलपुत्री की कृपा से मनोवांछित फल की प्राप्ति हो।' }
        ],
        decisionRuleKey: 'pratipada_pratah_abhijit',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: चैत्र शुक्ल प्रतिपदा के प्रथम तृतीयांश (प्रातःकाल) अथवा अभिजित मुहूर्त में घटस्थापना शास्त्रसम्मत है; प्रतिपदा क्षय होने पर अमावस्या-युता प्रतिपदा के सूर्योदय पर नववर्ष माना जाता है।',
        regionalTraditionHindi: 'उत्तर भारत: चैत्र नवरात्रि व नवसंवत्सर • महाराष्ट्र व गोवा: गुड़ी पड़वा • आन्ध्र, तेलंगाना व कर्नाटक: उगादि • सिन्धु परम्परा: चेटी चण्ड (झूलेलाल जयन्ती) • कश्मीर: नवरेह • मणिपुर: साजिबू चेइराओबा।'
      });
    }

    // 8b. Sharad Navratri Ghatasthapana (आश्विन शुक्ल प्रतिपदा)
    if ((tithiNum === 1 || kshayaTithiNum === 1) && isShukla && purnimantaIdx === 6) {
      festivals.push({
        id: 'shardiya_navratri_start',
        name: 'Sharad Navratri Ghatasthapana',
        hindiName: 'शारदीय नवरात्रि घटस्थापना',
        sanskritName: 'शारदीयनवरात्रारम्भः',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'आश्विन',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'प्रतिपदा',
        isToday: true,
        muhuratDescriptionHindi: `प्रातःकाल अथवा अभिजित मुहूर्त (${abhijitRangeStr}) में कलश स्थापना`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} के पश्चात् अथवा अभिजित मुहूर्त (${abhijitRangeStr})`,
        fastingRulesHindi: '9 दिनों का उपवास, अखंड ज्योति प्रज्वलन एवं कन्या पूजन।',
        significanceHindi: 'महिषासुरमर्दिनी माँ दुर्गा की 9 रूपों में आराधना एवं असुरी शक्तियों पर विजय का अनुष्ठान।',
        pujaVidhiHindi: [
          'शुभ मुहूर्त में घट स्थापना कर अखण्ड ज्योति प्रज्वलित करें।',
          'दुर्गा सप्तशती का नवाह्न परायण आरम्भ करें।',
          'प्रतिदिन देवी के विशिष्ट स्वरूप का षोडशोपचार पूजन करें।'
        ],
        mantras: [
          { sanskrit: 'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥', meaningHindi: 'समस्त मंगलों का विधान करने वाली माँ नारायणी को हमारा नमन।' }
        ],
        decisionRuleKey: 'pratipada_shukla_ashvina',
        decisionRuleDescriptionHindi: 'आश्विन शुक्ल प्रतिपदा को प्रातःकाल अथवा अभिजित मुहूर्त में घटस्थापना का विधान है (चित्रा नक्षत्र व वैधृति योग के प्रथमार्ध का त्याग कर)।',
        regionalTraditionHindi: 'उत्तर व मध्य भारत: शारदीय नवरात्रि कलश स्थापना • गुजरात: नवरात्रि गरबा महोत्सव आरम्भ • बंगाल व पूर्वी भारत: देबी पक्ष आरम्भ।'
      });
    }

    // 8c. Sri Rama Navami (चैत्र शुक्ल नवमी — मध्याह्नव्यापिनी)
    if (((tithiNum === 9 || tithiAtMadhyahna === 9) && isShukla) && purnimantaIdx === 0) {
      festivals.push({
        id: 'ram_navami',
        name: 'Rama Navami',
        hindiName: 'श्री राम नवमी (मर्यादा पुरुषोत्तम प्राकट्य)',
        sanskritName: 'श्रीरामनवमी',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'चैत्र',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'नवमी',
        isToday: true,
        muhuratDescriptionHindi: `मध्याह्न जन्म मुहूर्त: ${madhyahnaRangeStr}`,
        pujaTimeRangeHindi: `मध्याह्न काल (${madhyahnaRangeStr}, अभिजित: ${abhijitRangeStr}) में श्री राम जन्मोत्सव`,
        fastingRulesHindi: 'दिन भर उपवास रखें। मध्याह्न में श्री रामलला का अभिषेक, धनिया की पंजीरी व चरणामृत का भोग लगाकर आरती करें।',
        significanceHindi: 'सूर्यवंशी भगवान विष्णु के सातवें अवतार मर्यादा पुरुषोत्तम श्री राम का अयोध्या में प्राकट्य दिवस एवं चैत्र नवरात्रि महानवमी।',
        pujaVidhiHindi: [
          'मध्याह्न काल में शंख, घंटा व नगाड़ा ध्वनि के साथ "भये प्रगट कृपाला" गाते हुए अभिषेक करें।',
          'पीताम्बर, तुलसी दल, कमल पुष्प एवं पंचामृत अर्पित करें।',
          'रामरक्षास्तोत्र अथवा रामचरितमानस के बालकाण्ड का पाठ करें।'
        ],
        mantras: [
          { sanskrit: 'श्री राम राम रमेति रमे रामे मनोरमे। सहस्रनाम तत्तुल्यं रामनाम वरानने॥', meaningHindi: 'श्री राम नाम सहस्र विष्णु नामों के तुल्य परम पावन है।' }
        ],
        decisionRuleKey: 'navami_madhyahna_vyapini',
        decisionRuleDescriptionHindi: `धर्म सिन्धु: चैत्र शुक्ल नवमी जिस दिन मध्याह्न काल (${madhyahnaRangeStr}) में व्याप्त हो, उसी दिन श्री राम नवमी मान्य होती है।`,
        regionalTraditionHindi: 'समस्त भारतवर्ष में मध्याह्नव्यापिनी राम नवमी; दक्षिण भारत में सीताराम कल्याणम् महोत्सव।'
      });
    }

    // 8d. Akshaya Tritiya (वैशाख शुक्ल तृतीया)
    if ((tithiNum === 3 || kshayaTithiNum === 3) && isShukla && purnimantaIdx === 1) {
      festivals.push({
        id: 'akshaya_tritiya',
        name: 'Akshaya Tritiya & Parashurama Jayanti',
        hindiName: 'अक्षय तृतीया (आखा तीज) एवं भगवान परशुराम जयन्ती',
        sanskritName: 'अक्षयतृतीया महापर्व',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व (अबूझ मुहूर्त)',
        hinduMonthHindi: 'वैशाख',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'तृतीया',
        isToday: true,
        muhuratDescriptionHindi: `पूर्वाह्न एवं मध्याह्न व्यापिनी स्वयं-सिद्ध मुहूर्त (${panchang.sunrise} से ${fmtLocal(madhyahnaEndMs)})`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} से ${fmtLocal(madhyahnaEndMs)} तक अक्षय पुण्यकाल`,
        fastingRulesHindi: 'तीर्थ स्नान, श्री लक्ष्मीनारायण पूजन, सत्तू, जलपूर्ण घट, पंखा एवं स्वर्ण-दान।',
        significanceHindi: 'त्रेता/सतयुग का आरम्भ, भगवान परशुराम का अवतरण, बद्रीनाथ धाम के कपाट खुलना एवं वृन्दावन में श्री बांकेबिहारी जी के चरण दर्शन।',
        pujaVidhiHindi: [
          'भगवान विष्णु एवं महालक्ष्मी का चन्दन व अक्षत से पूजन करें।',
          'जल से भरा कलश (कुम्भ), सत्तू, खरबूजा, पंखा और स्वर्ण/अन्न का दान करें।'
        ],
        mantras: [
          { sanskrit: 'ॐ नमो भगवते वासुदेवाय॥ ॐ श्रीं महालक्ष्म्यै नमः॥', meaningHindi: 'भगवान लक्ष्मीनारायण हमारे पुण्य व ऐश्वर्य को अक्षय बनाएं।' }
        ],
        decisionRuleKey: 'akshaya_tritiya_purvahna',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: वैशाख शुक्ल तृतीया पूर्वाह्न व्यापिनी ग्राह्य है। रोहिणी नक्षत्र व बुधवार के संयोग से यह महापुण्यकारी होती है।',
        regionalTraditionHindi: 'उत्तर व पश्चिम भारत: आखा तीज • ओडिशा: श्री जगन्नाथ रथ निर्माण आरम्भ व चन्दन यात्रा।'
      });
    }

    // 8e. Vasant Panchami / Saraswati Puja (माघ शुक्ल पंचमी)
    if (((tithiNum === 5 || tithiAtMadhyahna === 5) && isShukla) && purnimantaIdx === 10) {
      festivals.push({
        id: 'vasant_panchami',
        name: 'Vasant Panchami (Saraswati Puja)',
        hindiName: 'वसन्त पंचमी (श्री सरस्वती पूजा एवं वागीश्वरी जयन्ती)',
        sanskritName: 'वसन्तपञ्चमी श्रीसरस्वतीपूजनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'माघ',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'पंचमी',
        isToday: true,
        muhuratDescriptionHindi: `पूर्वाह्न व मध्याह्न सरस्वती पूजन काल (${panchang.sunrise} से ${fmtLocal(madhyahnaEndMs)})`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} से मध्याह्न ${fmtLocal(madhyahnaEndMs)} के मध्य`,
        fastingRulesHindi: 'पीले वस्त्र धारण कर विद्या की देवी माँ शारदा, पुस्तक, लेखनी व वाद्ययंत्रों का पूजन तथा केसरिया हलवे/पीले चावल का भोग।',
        significanceHindi: 'ब्रह्माण्ड में वाणी व ज्ञान की अधिष्ठात्री देवी माँ सरस्वती का प्राकट्य दिवस एवं वसन्तोत्सव का शुभारम्भ। विद्यारम्भ संस्कार हेतु अबूझ मुहूर्त।',
        pujaVidhiHindi: [
          'पीले आसन पर माँ सरस्वती की प्रतिमा या चित्र स्थापित करें।',
          'पीले पुष्प (गेंदा/सरसों), केसर, हल्दी, अक्षत और पीले मिष्ठान्न अर्पित करें।',
          'सरस्वती वन्दना एवं "ॐ ऐं सरस्वत्यै नमः" मन्त्र का जप करें।'
        ],
        mantras: [
          { sanskrit: 'या कुन्देन्दुतुषारहारधवला या शुभ्रवस्त्रावृता या वीणावरदण्डमण्डितकरा या श्वेतपद्मासना॥', meaningHindi: 'श्वेत कमलासना, वीणाधारिणी माँ सरस्वती हमारी बुद्धि का जड़त्व हरें।' }
        ],
        decisionRuleKey: 'panchami_purvahna_madhyahna',
        decisionRuleDescriptionHindi: 'निर्णय सिन्धु: माघ शुक्ल पंचमी जिस दिन पूर्वाह्न व मध्याह्न काल में व्याप्त हो, उसी दिन वसन्त पंचमी व सरस्वती पूजन शास्त्रसम्मत है।',
        regionalTraditionHindi: 'उत्तर भारत: बसन्त पंचमी • बंगाल, बिहार व ओडिशा: श्री श्री सरस्वती पूजा एवं हाथे-खड़ी (अक्षरारम्भ)।'
      });
    }

    // 8f. Sri Krishna Janmashtami (भाद्रपद पूर्णिमान्त / श्रावण अमावस्यान्त कृष्ण अष्टमी — निशीथव्यापिनी)
    const isBhadrapadaKrishna = (purnimantaIdx === 5 || amantaIdx === 4);
    if ((tithiAtNishita === 23 || tithiNum === 23) && isBhadrapadaKrishna) {
      const nakAtNishita = getNakshatraIndexAtMs(nishitaMidMs);
      const isRohiniAtNishita = (nakAtNishita === 3); // Rohini = index 3
      festivals.push({
        id: 'krishna_janmashtami',
        name: 'Krishna Janmashtami',
        hindiName: isRohiniAtNishita
          ? 'श्री कृष्ण जन्माष्टमी (रोहिणी-युक्त जयन्ती महायोग)'
          : 'श्री कृष्ण जन्माष्टमी (निशीथ पूजा)',
        sanskritName: 'श्रीकृष्णजन्माष्टमी महोत्सवः',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'अष्टमी',
        isToday: true,
        muhuratDescriptionHindi: `निशीथ काल (जन्मोत्सव मुहूर्त): ${nishitaRangeStr}`,
        pujaTimeRangeHindi: `मध्यरात्रि निशीथ काल (${nishitaRangeStr})${isRohiniAtNishita ? ' — रोहिणी नक्षत्र युक्त' : ''}`,
        paranaTimingHindi: `अगले दिन प्रातः सूर्योदय (${fmtLocal(nextSunriseMs)}) पश्चात् अष्टमी तिथि व रोहिणी नक्षत्र समाप्ति पर पारण।`,
        fastingRulesHindi: 'अष्टमी को पूर्ण निराहार अथवा फलाहारी व्रत। मध्यरात्रि निशीथ काल में शंख में दूध भरकर श्री बालकृष्ण का अभिषेक कर धनिया पंजीरी व पंचामृत ग्रहण करें।',
        significanceHindi: 'द्वापर युग में धर्म की संस्थापना हेतु मथुरा के कारागार में भगवान वासुदेव श्री कृष्ण का पूर्ण सोलह कला अवतरण।',
        pujaVidhiHindi: [
          'सुसज्जित झूले में लड्डू गोपाल जी को विराजमान करें।',
          'दूध, दही, घी, शहद, शर्करा (पंचामृत) एवं गंगाजल से अभिषेक कराएं।',
          'माखन, मिश्री, धनिया की पंजीरी, तुलसी पत्र व ऋतुफल अर्पित करें।'
        ],
        mantras: [
          { sanskrit: 'ॐ नमो भगवते वासुदेवाय॥ वसुदेवसुतं देवं कंसचाणूरमर्दनम्। देवकीपरमानन्दं कृष्णं वन्दे जगद्गुरुम्॥', meaningHindi: 'देवकीनन्दन जगद्गुरु भगवान श्री कृष्ण को हमारा बारम्बार नमन।' }
        ],
        decisionRuleKey: 'ashtami_nishita_rohini',
        decisionRuleDescriptionHindi: tithiAtNishita === 23
          ? `निर्णय सिन्धु: आज मध्यरात्रि निशीथ काल (${nishitaRangeStr}) में अष्टमी तिथि व्याप्त होने से स्मार्त एवं शास्त्रोक्त मुख्य जन्माष्टमी आज मान्य है।`
          : `उदयाव्यापिनी भाद्रपद कृष्ण अष्टमी (${panchang.tithi.endTime} तक) — वैष्णव एवं गोकुलाष्टमी परम्परा।`,
        regionalTraditionHindi: 'उत्तर भारत (पूर्णिमान्त): भाद्रपद कृष्ण अष्टमी • महाराष्ट्र व गुजरात (अमावस्यान्त): श्रावण कृष्ण अष्टमी (गोकुलाष्टमी / दही-हांडी) • स्मार्त निशीथव्यापिनी एवं वैष्णव उदया-रोहिणी परम्परा।'
      });
    }

    // 8g. Ganesh Chaturthi (भाद्रपद शुक्ल चतुर्थी — मध्याह्नव्यापिनी)
    if (((tithiNum === 4 || tithiAtMadhyahna === 4) && isShukla) && purnimantaIdx === 5) {
      festivals.push({
        id: 'ganesh_chaturthi',
        name: 'Ganesh Chaturthi',
        hindiName: 'श्री गणेश चतुर्थी (विनायक चतुर्थी)',
        sanskritName: 'विनायकचतुर्थी महोत्सवे प्राणप्रतिष्ठा',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'भाद्रपद',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'चतुर्थी',
        isToday: true,
        muhuratDescriptionHindi: `मध्याह्न गणेश स्थापना मुहूर्त: ${madhyahnaRangeStr}`,
        pujaTimeRangeHindi: `मध्याह्न काल (${madhyahnaRangeStr}) में श्री सिद्धिविनायक स्थापना व षोडशोपचार पूजन`,
        fastingRulesHindi: 'मध्याह्न में गणेश स्थापना के पश्चात् 21 मोदक का भोग लगाकर प्रसाद ग्रहण करें। सायं चन्द्र दर्शन सर्वथा वर्जित (मिथ्या कलंक योग)।',
        significanceHindi: 'विघ्नहर्ता, बुद्धि-विद्या के प्रदाता भगवान श्री गणेश जी का प्राकट्योत्सव एवं दस दिवसीय गणेशोत्सव का प्रारम्भ।',
        pujaVidhiHindi: [
          'मध्याह्न काल में मिट्टी से निर्मित श्री गणेश प्रतिमा की प्राण-प्रतिष्ठा करें।',
          'लाल सिन्दूर, दूर्वा के 21 अंकुर, मोदक (लड्डू), लाल जनेऊ और शमीपत्र अर्पित करें।',
          'गणेश अथर्वशीर्ष अथवा संकटनाशन गणेश स्तोत्र का पाठ करें।'
        ],
        mantras: [
          { sanskrit: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ। निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥', meaningHindi: 'करोड़ों सूर्यों के समान तेजस्वी महागणपति हमारे समस्त विघ्नों को हरें।' }
        ],
        decisionRuleKey: 'chaturthi_madhyahna_vyapini',
        decisionRuleDescriptionHindi: `धर्म सिन्धु: भाद्रपद शुक्ल चतुर्थी मध्याह्न काल (${madhyahnaRangeStr}) में व्यापिनी होनी चाहिए। आज सायं चन्द्र दर्शन वर्जित है।`,
        regionalTraditionHindi: 'महाराष्ट्र, कोंकण, गोवा, कर्नाटक, तेलंगाना व आन्ध्र प्रदेश में सार्वजनिक एवं गृह गणेशोत्सव का महापर्व।'
      });
    }

    // 8h. Hartalika Teej (भाद्रपद शुक्ल तृतीया)
    if ((tithiNum === 3 || kshayaTithiNum === 3) && isShukla && purnimantaIdx === 5) {
      festivals.push({
        id: 'hartalika_teej',
        name: 'Hartalika Teej',
        hindiName: 'हरतालिका तीज महाव्रत',
        sanskritName: 'हरतालिकातृतीयाव्रतम्',
        category: 'Vrat',
        categoryHindi: 'अखण्ड सौभाग्य महाव्रत',
        hinduMonthHindi: 'भाद्रपद',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'तृतीया',
        isToday: true,
        muhuratDescriptionHindi: `प्रातः पूजन एवं सायं प्रदोष काल (${pradoshaRangeStr})`,
        pujaTimeRangeHindi: `सायं प्रदोष वेला (${pradoshaRangeStr}) में पार्थिव शिव-पार्वती पूजन`,
        fastingRulesHindi: 'निर्जला उपवास रखकर रात्रि जागरण एवं प्रदोष काल में बालुका/मिट्टी के शिव-गौरी का पूजन।',
        significanceHindi: 'माता पार्वती द्वारा भगवान शिव को पति रूप में प्राप्त करने हेतु किया गया कठोर तपस्या व्रत।',
        pujaVidhiHindi: [
          'प्रदोष काल में शुद्ध मिट्टी से शिव-पार्वती व गणेश जी की पार्थिव प्रतिमा बनाएं।',
          'सुहाग की सामग्री (सिन्दूर, बिन्दी, मेहंदी, चूड़ी) माता पार्वती को और फुलेरा व बेलपत्र शिवजी को अर्पित करें।'
        ],
        mantras: [
          { sanskrit: 'ॐ उमायै नमः॥ ॐ शिवाय नमः॥', meaningHindi: 'भगवती उमा एवं महादेव शिव हमारे सौभाग्य की रक्षा करें।' }
        ],
        decisionRuleKey: 'tritiya_chaturthi_yuta',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: हस्त नक्षत्र एवं चतुर्थी-युता भाद्रपद शुक्ल तृतीया हरतालिका व्रत हेतु सर्वश्रेष्ठ मानी जाती है।',
        regionalTraditionHindi: 'उत्तर प्रदेश, बिहार, मध्य प्रदेश, राजस्थान, झारखण्ड व नेपाल में सुहागिनों का प्रमुख तीज पर्व; दक्षिण व पश्चिम भारत में स्वर्ण गौरी व्रत।'
      });
    }

    // 8i. Durga Ashtami & Maha Navami (आश्विन शुक्ल अष्टमी व नवमी)
    if ((tithiNum === 8 || kshayaTithiNum === 8) && isShukla && purnimantaIdx === 6) {
      festivals.push({
        id: 'durga_ashtami',
        name: 'Durga Maha Ashtami & Sandhi Puja',
        hindiName: 'दुर्गा महाष्टमी (महागौरी पूजन एवं संधि पूजा)',
        sanskritName: 'दुर्गामहाष्टमी सन्धिपूजा',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'आश्विन',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'अष्टमी',
        isToday: true,
        muhuratDescriptionHindi: `अष्टमी समाप्ति (${panchang.tithi.endTime}) के आस-पास 48 मिनट की संधि पूजा`,
        pujaTimeRangeHindi: `प्रातः महाष्टमी पूजन एवं अष्टमी-नवमी संधि काल (${panchang.tithi.endTime})`,
        fastingRulesHindi: 'माँ महागौरी की आराधना, कन्या पूजन, हवन एवं अष्टमी-नवमी संधि काल में 108 दीपदान।',
        significanceHindi: 'माँ चामुण्डा का प्राकट्य एवं महिषासुर के सेनापतियों का वध; शारदीय नवरात्रि की महाष्टमी।',
        pujaVidhiHindi: [
          'माँ महागौरी का षोडशोपचार पूजन करें और नारियल व चुनरी अर्पित करें।',
          'अष्टमी-नवमी संधि वेला में 108 दीपक प्रज्वलित कर आरती करें।'
        ],
        mantras: [
          { sanskrit: 'या देवी सर्वभूतेषु शक्तिरूपेण संस्थिता। नमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः॥', meaningHindi: 'शक्ति रूप में सर्वत्र विराजमान माँ जगदम्बा को बारम्बार नमन।' }
        ],
        decisionRuleKey: 'ashtami_saptami_vedha_free',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: सप्तमी-वेध रहित शुद्ध आश्विन शुक्ल अष्टमी महाष्टमी व्रत हेतु ग्राह्य है।',
        regionalTraditionHindi: 'बंगाल, असम व ओडिशा: दुर्गा पूजा महाष्टमी अञ्जलि व संधि पूजा • उत्तर भारत: दुर्गा अष्टमी कन्या पूजन • तेलंगाना: बथुकम्मा।'
      });
    }

    // 8j. Vijaya Dashami / Dussehra (आश्विन शुक्ल दशमी — अपराह्नव्यापिनी)
    if (((tithiNum === 10 || tithiAtAparahna === 10 || kshayaTithiNum === 10) && isShukla) && purnimantaIdx === 6) {
      festivals.push({
        id: 'dussehra',
        name: 'Vijaya Dashami (Dussehra)',
        hindiName: 'विजयादशमी (दशहरा, अपराजिता एवं शमी पूजन)',
        sanskritName: 'विजयादशमी अपराजितापूजनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'आश्विन',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'दशमी',
        isToday: true,
        muhuratDescriptionHindi: `विजय मुहूर्त: ${vijayaRangeStr} • अपराह्न काल: ${aparahnaRangeStr}`,
        pujaTimeRangeHindi: `अपराह्न काल (${aparahnaRangeStr}) एवं विजय मुहूर्त (${vijayaRangeStr})`,
        fastingRulesHindi: 'शमी वृक्ष का पूजन, अपराजिता स्तोत्र पाठ, शस्त्र/वाहन पूजन, सीमोल्लंघन एवं रावण दहन।',
        significanceHindi: 'भगवान श्री राम की रावण पर विजय तथा माँ दुर्गा द्वारा महिषासुर मर्दन का पावन विजय महापर्व।',
        pujaVidhiHindi: [
          'ईशान कोण में अष्टदल कमल बनाकर माँ अपराजिता की पूजा करें।',
          'शमी वृक्ष का पूजन कर "शमी शमयते पापम्" मन्त्र से प्रार्थना करें।',
          'अस्त्र-शस्त्र, पुस्तक एवं वाहन का पूजन कर विजय का संकल्प लें।'
        ],
        mantras: [
          { sanskrit: 'शमी शमयते पापं शमी लोहितकण्टका। धारिण्यर्जुनबाणानां रामस्य प्रियवादिनी॥', meaningHindi: 'शमी वृक्ष समस्त पापों का शमन कर विजय प्रदान करने वाला है।' }
        ],
        decisionRuleKey: 'dashami_aparahna_vyapini',
        decisionRuleDescriptionHindi: `निर्णय सिन्धु: आश्विन शुक्ल दशमी अपराह्न व्यापिनी (${aparahnaRangeStr}) एवं श्रवण नक्षत्र युक्त होने पर विजयादशमी कहलाती है।`,
        regionalTraditionHindi: 'उत्तर भारत: दशहरा व रावण दहन • मैसूर (कर्नाटक): मैसूर दसरा • बंगाल: सिन्दूर खेला व प्रतिमा विसर्जन • हिमालय (कुल्लू): कुल्लू दशहरा।'
      });
    }

    // 8k. Karwa Chauth (कार्तिक पूर्णिमान्त / आश्विन अमावस्यान्त कृष्ण चतुर्थी — चन्द्रोदयव्यापिनी)
    const isKartikaKrishna = (purnimantaIdx === 7 || amantaIdx === 6);
    if ((tithiAtMoonrise === 19 || tithiNum === 19) && isKartikaKrishna) {
      festivals.push({
        id: 'karwa_chauth',
        name: 'Karwa Chauth (Karak Chaturthi)',
        hindiName: 'करवा चौथ (करक चतुर्थी व्रत)',
        sanskritName: 'करकचतुर्थीव्रतम् (चन्द्रार्घ्यम्)',
        category: 'Vrat',
        categoryHindi: 'सौभाग्य महाव्रत',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'चतुर्थी',
        isToday: true,
        muhuratDescriptionHindi: `चन्द्रोदय काल: ${panchang.moonrise}`,
        pujaTimeRangeHindi: `सायं प्रदोष वेला (${pradoshaRangeStr}) में चौथ माता पूजन एवं रात्रि ${panchang.moonrise} पर चन्द्र अर्घ्य`,
        paranaTimingHindi: `चन्द्रोदय (${panchang.moonrise}) पर छलनी से चन्द्र दर्शन कर अर्घ्य देने के पश्चात् पति के हाथ से जल ग्रहण कर पारण।`,
        fastingRulesHindi: 'सूर्योदय से पूर्व सरगी ग्रहण कर दिन भर निर्जला उपवास रखें। रात्रि में चन्द्रमा को अर्घ्य देकर व्रत खोलें।',
        significanceHindi: 'पति की दीर्घायु, उत्तम आरोग्य, अखंड सौभाग्य एवं दांपत्य प्रेम की प्रगाढ़ता हेतु सुहागिनों का पावन व्रत।',
        pujaVidhiHindi: [
          'सायं दीवार अथवा चौकी पर करवा चौथ का चित्र बनाकर शिव-पार्वती, कार्तिकेय, गणेश व चौथ माता का पूजन करें।',
          'मिट्टी के करवे में गेहूं व ढक्कन में शक्कर भरकर बायना निकालें।',
          'चन्द्रमा को जल, कच्चा दूध, रोली व अक्षत का अर्घ्य देकर आरती उतारें।'
        ],
        mantras: [
          { sanskrit: 'नमः शिवायै शर्वाण्यै सौभाग्यं संततिं शुभाम्। प्रयच्छ कान्तिं कल्याणं दयितं देहि मे सदा॥', meaningHindi: 'माँ गौरी मुझे अखंड सौभाग्य, संतति और कल्याण प्रदान करें।' }
        ],
        decisionRuleKey: 'chaturthi_moonrise_vyapini',
        decisionRuleDescriptionHindi: `निर्णय सिन्धु: जिस दिन चन्द्रोदय (${panchang.moonrise}) के समय कार्तिक कृष्ण चतुर्थी उपस्थित हो, उसी दिन करवा चौथ का व्रत मान्य होता है।`,
        regionalTraditionHindi: regionalMonthNote
      });
    }

    // 8l. Dhanteras (कार्तिक पूर्णिमान्त / आश्विन अमावस्यान्त कृष्ण त्रयोदशी — प्रदोषव्यापिनी)
    if ((tithiAtSunset === 28 || tithiAtPradosha === 28 ||
      (tithiNum === 28 && tithiAtPrevPradosha !== 28)) && isKartikaKrishna) {
      festivals.push({
        id: 'dhanteras',
        name: 'Dhanteras (Dhanatrayodashi & Dhanvantari Jayanti)',
        hindiName: 'धनतेरस (धनत्रयोदशी व धन्वन्तरि जयन्ती)',
        sanskritName: 'धन्वन्तरिजन्मोत्सवः यमदीपदानम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'त्रयोदशी',
        isToday: true,
        muhuratDescriptionHindi: `प्रदोष काल: ${pradoshaRangeStr}`,
        pujaTimeRangeHindi: `सायं ${pradoshaRangeStr} (प्रदोष वेला एवं स्थिर वृषभ लग्न)`,
        fastingRulesHindi: 'आरोग्य के देवता भगवान धन्वन्तरि एवं धन के अधिपति कुबेर का पूजन। सायं यमराज के निमित्त दक्षिण मुखी दीपदान।',
        significanceHindi: 'समुद्र मंथन से अमृत कलश लेकर भगवान धन्वन्तरि का प्राकट्य। पंच-दिवसीय दीपोत्सव का शुभारम्भ एवं स्वर्ण-रजत-पात्र क्रय का महामुहूर्त।',
        pujaVidhiHindi: [
          'भगवान धन्वन्तरि, गणेश-लक्ष्मी एवं कुबेर देव का षोडशोपचार पूजन करें।',
          'नवीन बर्तन, सोने/चांदी के सिक्के, धनिया अथवा झाड़ू का शुभ क्रय करें।',
          'सायं दक्षिण दिशा की ओर मुख कर चार मुखी आटे का दीपक यमराज के निमित्त जलाएं (यमदीप)।'
        ],
        mantras: [
          { sanskrit: 'ॐ नमो भगवते महासुदर्शनाय वासुदेवाय धन्वन्तरये अमृतकलशहस्ताय सर्वभयविनाशाय सर्वरोगनिवारणाय त्रिलोकपतये नमः॥', meaningHindi: 'अमृत कलशधारी भगवान धन्वन्तरि हमारे समस्त रोगों व भयों का नाश करें।' }
        ],
        decisionRuleKey: 'trayodashi_pradosha_vyapini',
        decisionRuleDescriptionHindi: `धर्म सिन्धु: प्रदोष काल (${pradoshaRangeStr}) व्यापिनी कार्तिक कृष्ण त्रयोदशी को धनतेरस एवं यमदीपदान का शास्त्रीय विधान है।`,
        regionalTraditionHindi: regionalMonthNote
      });
    }

    // Kali Chaudas is a regional night-time observance distinct from the
    // following dawn's Naraka Chaturdashi abhyanga-snana. Do not merge their
    // dates merely because both belong to Krishna Chaturdashi.
    if (isKartikaKrishna && tithiAtNishita === 29 && tithiAtArunodaya !== 29) {
      festivals.push({
        id: 'kali_chaudas_nishita',
        name: 'Kali Chaudas (regional night observance)',
        hindiName: 'काली चौदस (रात्रिकालीन हनुमान पूजन परम्परा)',
        sanskritName: 'कृष्णचतुर्दशी रात्रिपूजनम्',
        category: 'Vrat',
        categoryHindi: 'क्षेत्रीय रात्रि पर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'चतुर्दशी',
        isToday: true,
        muhuratDescriptionHindi: `निशीथ काल: ${nishitaRangeStr}`,
        pujaTimeRangeHindi: `कृष्ण चतुर्दशी व्यापिनी रात्रि (${nishitaRangeStr})`,
        fastingRulesHindi: 'काली चौदस और हनुमान पूजन के विधान क्षेत्र तथा पारिवारिक परम्परा से भिन्न हो सकते हैं।',
        significanceHindi: 'कार्तिक कृष्ण चतुर्दशी की रात्रि से सम्बद्ध क्षेत्रीय काली-चौदस परम्परा।',
        pujaVidhiHindi: [
          'अपने सम्प्रदाय एवं स्थानीय पुरोहित से मान्य पूजन विधि और कर्मकाल की पुष्टि करें।'
        ],
        mantras: [],
        decisionRuleKey: 'kali_chaudas_nishita_regional',
        decisionRuleDescriptionHindi: 'स्थान-सापेक्ष कृष्ण चतुर्दशी की निशीथ व्याप्ति पर आधारित क्षेत्रीय संकेत; इसे सर्वदेशीय अनिवार्य नियम न मानें।',
        regionalTraditionHindi: 'गुजरात आदि क्षेत्रों में काली चौदस; कुछ उत्तर भारतीय परम्पराओं में इस रात्रि हनुमान पूजन।'
      });
    }

    // 8m. Naraka Chaturdashi / Chhoti Diwali (कार्तिक कृष्ण चतुर्दशी — अरुणोदय अभ्यंग स्नान)
    if ((tithiAtArunodaya === 29 || tithiNum === 29) && isKartikaKrishna) {
      festivals.push({
        id: 'naraka_chaturdashi',
        name: 'Naraka Chaturdashi (Chhoti Diwali / Roop Chaudas)',
        hindiName: 'नरक चतुर्दशी (छोटी दीपावली एवं रूप चौदस)',
        sanskritName: 'नरकचतुर्दशी अभ्यङ्गस्नानम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'चतुर्दशी',
        isToday: true,
        muhuratDescriptionHindi: `अरुणोदय अभ्यंग स्नान: ${fmtLocal(arunodayaMs)} से ${panchang.sunrise} • सायं प्रदोष दीपदान: ${pradoshaRangeStr}`,
        pujaTimeRangeHindi: `प्रातः अरुणोदय काल (${fmtLocal(arunodayaMs)} से ${panchang.sunrise}) एवं सायं दीपदान`,
        fastingRulesHindi: 'अरुणोदय काल में तिल के तेल व उबटन से अभ्यंग स्नान, अपामार्ग तुंबिका भ्रमण एवं सायं चौदह दीपों का दान।',
        significanceHindi: 'भगवान श्री कृष्ण द्वारा नरकासुर का वध कर 16,100 कन्याओं की मुक्ति एवं यम-भय निवारण।',
        pujaVidhiHindi: [
          'सूर्योदय से पूर्व तिल के तेल से मालिश कर अपामार्ग (चिचड़ा) सिर पर घुमाकर स्नान करें।',
          'सायं यमराज के निमित्त चौदह दीपक प्रज्वलित करें।'
        ],
        mantras: [
          { sanskrit: 'यमलोकदर्शनाभावकामोऽभ्यङ्गस्नानमहं करिष्ये॥', meaningHindi: 'अकाल मृत्यु व नरक भय के निवारण हेतु अरुणोदय अभ्यंग स्नान का संकल्प।' }
        ],
        decisionRuleKey: 'chaturdashi_arunodaya_abhyanga',
        decisionRuleDescriptionHindi: `धर्म सिन्धु: कार्तिक कृष्ण चतुर्दशी जिस दिन अरुणोदय काल (${fmtLocal(arunodayaMs)} से ${panchang.sunrise}) में व्याप्त हो, उसी दिन रूप चतुर्दशी अभ्यंग स्नान मान्य है।`,
        regionalTraditionHindi: 'उत्तर भारत: छोटी दीपावली एवं रूप चौदस • गुजरात: काली चौदस (रात्रि-व्याप्ति से अलग दिवस संभव) • दक्षिण भारत व गोवा: नरकासुर वध व प्रातः दीपावली स्नान।'
      });
    }

    // 8n. Govardhan Puja & Gujarati New Year (कार्तिक शुक्ल प्रतिपदा)
    if ((tithiNum === 1 || kshayaTithiNum === 1) && isShukla && purnimantaIdx === 7) {
      festivals.push({
        id: 'govardhan_puja',
        name: 'Govardhan Puja (Annakoot) & Bali Pratipada / Bestu Varas',
        hindiName: 'गोवर्धन पूजा (अन्नकूट), बलि प्रतिपदा एवं गुजराती नूतन वर्ष',
        sanskritName: 'गोवर्धनपूजा अन्नकूटमहोत्सवः',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'कार्तिक',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'प्रतिपदा',
        isToday: true,
        muhuratDescriptionHindi: `प्रातः गोवर्धन पूजन (${panchang.sunrise} से) एवं सायं प्रदोष काल (${pradoshaRangeStr})`,
        pujaTimeRangeHindi: `प्रातःकाल एवं सायं ${pradoshaRangeStr}`,
        fastingRulesHindi: 'गोबर से गोवर्धन पर्वत की आकृति बनाकर पूजन, गौ-पूजा एवं भगवान श्रीकृष्ण को छप्पन भोग (अन्नकूट) अर्पण।',
        significanceHindi: 'भगवान श्री कृष्ण द्वारा इन्द्र के मान-मर्दन हेतु कनिष्ठा अंगुली पर गोवर्धन पर्वत धारण कर ब्रजवासियों की रक्षा।',
        pujaVidhiHindi: [
          'आंगन में गाय के गोबर से गोवर्धन नाथ बनाकर रोली, खील-बताशे व दीप से पूजन करें।',
          'गौ-माता व वृषभ का श्रृंगार कर गुड़ व हरा चारा खिलाएं और गोवर्धन की 7 परिक्रमा करें।'
        ],
        mantras: [
          { sanskrit: 'गोवर्धन धराधार गोकुलत्राणकारक। विष्णुबाहुकृतोच्छ्राय गवां कोटिप्रदो भव॥', meaningHindi: 'गोकुल की रक्षा करने वाले गिरिराज गोवर्धन हमें सुख-समृद्धि प्रदान करें।' }
        ],
        decisionRuleKey: 'kartika_shukla_pratipada',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: कार्तिक शुक्ल प्रतिपदा को प्रातः अथवा सायं काल में गोवर्धन पूजन एवं अन्नकूट का विधान है।',
        regionalTraditionHindi: `उत्तर भारत व ब्रज: गोवर्धन पूजा व अन्नकूट • गुजरात: बेस्तु वरस (कार्तिकादि विक्रम संवत ${panchang.samvat.gujaratiVikramSamvat ?? panchang.samvat.vikramSamvat} आरम्भ) • महाराष्ट्र व दक्षिण भारत: बलि प्रतिपदा (पाड़वा)।`
      });
    }

    // 8o. Bhai Dooj / Yama Dwitiya (कार्तिक शुक्ल द्वितीया — अपराह्नव्यापिनी)
    if (((tithiNum === 2 || tithiAtAparahna === 2) && isShukla) && purnimantaIdx === 7) {
      festivals.push({
        id: 'bhai_dooj',
        name: 'Bhai Dooj (Yama Dwitiya & Chitragupta Puja)',
        hindiName: 'भाई दूज (यम द्वितीया एवं भगवान चित्रगुप्त पूजा)',
        sanskritName: 'भ्रातृद्वितीया यमद्वितीया',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'कार्तिक',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'द्वितीया',
        isToday: true,
        muhuratDescriptionHindi: `अपराह्न तिलक मुहूर्त: ${aparahnaRangeStr}`,
        pujaTimeRangeHindi: `अपराह्न काल (${aparahnaRangeStr}) में भ्रातृ तिलक एवं चित्रगुप्त पूजन`,
        fastingRulesHindi: 'बहन के घर भोजन, भाई के मस्तक पर रोली-अक्षत तिलक तथा यमुना स्नान व भगवान चित्रगुप्त की पूजा।',
        significanceHindi: 'सूर्यपुत्री यमुना जी द्वारा अपने भाई यमराज का सत्कार; भाई की दीर्घायु व अकाल मृत्यु निवारण का पर्व।',
        pujaVidhiHindi: [
          'बहनें भाई को चौकी पर बिठाकर रोली, केसर व अक्षत का तिलक लगाएं और नारियल (गोला) भेंट करें।',
          'भगवान चित्रगुप्त एवं कलम-दवात का पूजन कर "ॐ श्री चित्रगुप्ताय नमः" का जप करें।'
        ],
        mantras: [
          { sanskrit: 'भ्रातस्तवानुजाताहं भुङ्क्ष्व भक्तमिदं शुभम्। प्रीतये यमराजस्य यमुनाया विशेषतः॥', meaningHindi: 'यमराज एवं यमुना जी की प्रसन्नता तथा भाई के मंगल हेतु यह अन्न व तिलक स्वीकार करें।' }
        ],
        decisionRuleKey: 'dwitiya_aparahna_vyapini',
        decisionRuleDescriptionHindi: `निर्णय सिन्धु: कार्तिक शुक्ल द्वितीया अपराह्न काल (${aparahnaRangeStr}) में व्यापिनी होने पर भाई दूज हेतु सर्वोत्तम ग्राह्य है।`,
        regionalTraditionHindi: 'उत्तर भारत: भैया दूज व चित्रगुप्त पूजा • महाराष्ट्र व गोवा: भाऊबीज • बंगाल: भाई फोंटा • नेपाल: भाई टीका।'
      });
    }

    // 8p. Chhath Puja / Surya Shashthi (कार्तिक शुक्ल षष्ठी)
    if ((tithiNum === 6 || tithiAtSunset === 6) && isShukla && purnimantaIdx === 7) {
      festivals.push({
        id: 'chhath_puja',
        name: 'Chhath Puja (Surya Shashthi Sandhya Arghya)',
        hindiName: 'छठ महापर्व (डाला छठ एवं सूर्य षष्ठी संध्या अर्घ्य)',
        sanskritName: 'सूर्यषष्ठी महाव्रतम्',
        category: 'Major Festival',
        categoryHindi: 'सूर्योपासना महापर्व',
        hinduMonthHindi: 'कार्तिक',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'षष्ठी',
        isToday: true,
        muhuratDescriptionHindi: `संध्या अर्घ्य (सूर्यास्त: ${panchang.sunset}) • उषा अर्घ्य (अगला सूर्योदय: ${fmtLocal(nextSunriseMs)})`,
        pujaTimeRangeHindi: `सायं सूर्यास्त (${panchang.sunset}) पर अस्ताचलगामी सूर्य को अर्घ्य`,
        paranaTimingHindi: `सप्तमी प्रातः सूर्योदय (${fmtLocal(nextSunriseMs)}) पर उदीयमान सूर्य को अर्घ्य देने के पश्चात् पारण।`,
        fastingRulesHindi: '36 घंटे का कठोर निर्जला उपवास, ठेकुआ व ऋतुफल से सूप सजाकर जल में खड़े होकर भगवान भास्कर व छठी मैया को अर्घ्य।',
        significanceHindi: 'प्रत्यक्ष देवता भगवान सूर्यनारायण एवं उनकी शक्ति षष्ठी देवी (छठी मैया) की आराधना से संतान, आरोग्य व तेज की प्राप्ति।',
        pujaVidhiHindi: [
          'बांस के सूप व दउरा में ठेकुआ, गन्ना, केला, नारियल, हल्दी व अदरक का पौधा सजाएं।',
          'नदी या सरोवर के जल में खड़े होकर अस्ताचलगामी एवं अगले दिन उदीयमान सूर्य को अर्घ्य दें।'
        ],
        mantras: [
          { sanskrit: 'ॐ एहि सूर्य सहस्रांशो तेजोराशे जगत्पते। अनुकम्पय मां भक्त्या गृहाणार्घ्यं दिवाकर॥', meaningHindi: 'हे सहस्र किरणों वाले जगत्पति दिवाकर, भक्तिपूर्वक अर्पित हमारा यह अर्घ्य स्वीकार करें।' }
        ],
        decisionRuleKey: 'shashthi_sunset_arghya',
        decisionRuleDescriptionHindi: 'कार्तिक शुक्ल षष्ठी को सूर्यास्त काल में संध्या अर्घ्य तथा सप्तमी सूर्योदय पर उषा अर्घ्य का शास्त्रीय विधान है।',
        regionalTraditionHindi: 'बिहार, पूर्वांचल (उत्तर प्रदेश), झारखण्ड एवं नेपाल (मिथिला-भोजपुरी-मगध) का सर्वोच्च लोक-आस्था महापर्व।'
      });
    }

    // 8q. Durga Maha Navami (आश्विन शुक्ल नवमी — सिद्धिदात्री पूजन, हवन एवं कन्या पूजन)
    if ((tithiNum === 9 || kshayaTithiNum === 9) && isShukla && purnimantaIdx === 6) {
      festivals.push({
        id: 'durga_maha_navami',
        name: 'Durga Maha Navami (Navratri Havan & Kanya Pujan)',
        hindiName: 'दुर्गा महानवमी (माँ सिद्धिदात्री पूजन, नवरात्रि हवन एवं कन्या पूजन)',
        sanskritName: 'दुर्गामहानवमी कुमारिकापूजनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: 'आश्विन',
        pakshaHindi: 'शुक्ल पक्ष',
        tithiHindi: 'नवमी',
        isToday: true,
        muhuratDescriptionHindi: `पूर्वाह्न एवं मध्याह्न हवन-कन्या पूजन काल (${panchang.sunrise} से ${fmtLocal(madhyahnaEndMs)})`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} से ${fmtLocal(madhyahnaEndMs)} तक नवरात्रि पूर्णाहुति हवन व कन्या पूजन`,
        paranaTimingHindi: 'कन्या पूजन व पूर्णाहुति के पश्चात् अथवा दशमी प्रातः नवरात्रि व्रत पारण।',
        fastingRulesHindi: 'माँ सिद्धिदात्री की आराधना, दुर्गा सप्तशती हवन पूर्णाहुति एवं नौ कन्याओं व बटुक भैरव का पूजन।',
        significanceHindi: 'अष्ट सिद्धियों व नव निधियों की दात्री माँ सिद्धिदात्री की कृपा से शारदीय नवरात्रि अनुष्ठान की पूर्णता।',
        pujaVidhiHindi: [
          'माँ सिद्धिदात्री का षोडशोपचार पूजन कर तिल, जौ व घृत से हवन पूर्णाहुति करें।',
          'दो से दस वर्ष की नौ कन्याओं के चरण पखार कर हलवा, चना व पूरी का भोग लगाएं और दक्षिणा भेंट करें।'
        ],
        mantras: [
          { sanskrit: 'सिद्धगन्धर्वयक्षाद्यैरसुरैरमरैरपि। सेव्यमाना सदा भूयात् सिद्धिदा सिद्धिदायिनी॥', meaningHindi: 'देव, गन्धर्व व सिद्धों द्वारा सेवित माँ सिद्धिदात्री हमें समस्त सिद्धि प्रदान करें।' }
        ],
        decisionRuleKey: 'maha_navami_udaya_purvahna',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु: अष्टमी-वेध रहित अथवा पूर्वाह्न-व्यापिनी आश्विन शुक्ल नवमी महानवमी हवन व कन्या पूजन हेतु शास्त्रसम्मत है।',
        regionalTraditionHindi: 'उत्तर भारत: महानवमी कन्या पूजन • बंगाल व पूर्वी भारत: महानवमी दुर्गा पूजा अञ्जलि • दक्षिण भारत: आयुध पूजा व सरस्वती पूजा।'
      });
    }

    // 8r. Rangwali Holi / Dhulandi (चैत्र पूर्णिमान्त / फाल्गुन अमावस्यान्त कृष्ण प्रतिपदा — वसन्तोत्सव)
    if ((tithiNum === 16 || kshayaTithiNum === 16) && (purnimantaIdx === 0 || amantaIdx === 11)) {
      festivals.push({
        id: 'rangwali_holi_dhulandi',
        name: 'Rangwali Holi (Dhulandi / Vasantotsava)',
        hindiName: 'रंगवाली होली (धुलण्डी, वसन्तोत्सव एवं होलिका विभूति वन्दन)',
        sanskritName: 'वसन्तोत्सवः धूलिवन्दनम्',
        category: 'Major Festival',
        categoryHindi: 'प्रमुख महापर्व',
        hinduMonthHindi: monthHindi,
        pakshaHindi: 'कृष्ण पक्ष',
        tithiHindi: 'प्रतिपदा',
        isToday: true,
        muhuratDescriptionHindi: `प्रातः होलिका भस्म धारण एवं रंगोत्सव (${panchang.sunrise} से दिनमान पर्यन्त)`,
        pujaTimeRangeHindi: `प्रातः ${panchang.sunrise} से मध्याह्न ${fmtLocal(madhyahnaEndMs)} तक इष्टदेव को गुलाल अर्पण`,
        fastingRulesHindi: 'प्रातः होलिका दहन की पवित्र भस्म मस्तक पर धारण कर भगवान श्री राधा-कृष्ण व इष्टदेव को अबीर-गुलाल अर्पित करें।',
        significanceHindi: 'भक्त प्रह्लाद की नारायण-भक्ति की विजय, आपसी प्रेम, सौहार्द एवं वसन्त ऋतु के उल्लास का लोकपर्व।',
        pujaVidhiHindi: [
          'प्रातः स्नान कर होलिका की भस्म को "वन्दितसि सुरेन्द्रेण" मन्त्र से मस्तक पर लगाएं।',
          'श्री राधा-कृष्ण, श्री राम एवं कुलदेवता के चरणों में गुलाल व पुष्प अर्पित कर बड़ों का आशीर्वाद लें।'
        ],
        mantras: [
          { sanskrit: 'वन्दितसि सुरेन्द्रेण ब्रह्मणा शंकरेण च। अतस्त्वं पाहि मां देवि भूतिभूतिप्रदा भव॥', meaningHindi: 'इन्द्र, ब्रह्मा व शिव द्वारा वन्दित होलिका विभूति हमें ऐश्वर्य व आरोग्य प्रदान करे।' }
        ],
        decisionRuleKey: 'chaitra_krishna_pratipada_vasantotsava',
        decisionRuleDescriptionHindi: 'धर्म सिन्धु एवं निर्णय सिन्धु: फाल्गुन पूर्णिमा की रात्रि में भद्रा-रहित प्रदोष काल में होलिका दहन के अगले दिन चैत्र कृष्ण प्रतिपदा (उदयातिथि) में धुलण्डी व रंगोत्सव शास्त्रसम्मत है।',
        regionalTraditionHindi: 'उत्तर व मध्य भारत: धुलण्डी / रंगवाली होली • ब्रज मण्डल: नन्दगांव-बरसाना-वृन्दावन रंगोत्सव • पंजाब: होला मोहल्ला • महाराष्ट्र: रंगपंचमी परम्परा।'
      });
    }
  }

  // Enrich every calculated festival with Shastric Vyapti basis, Pramana Verification Level,
  // Sampradaya/Regional rules, and Tithi-Dwaya dispute warnings so no disputed date is declared single-day certain.
  const enrichedFestivals = festivals.map(fest => {
    let vyaptiTypeHindi = 'उदयातिथि एवं कर्मकाल एकमत';
    let pramanaLevel: FestivalPramanaLevel = 'VERIFIED_UNANIMOUS';
    let shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (तिथि-निर्णय प्रकरण)';
    let sampradayaBindingHindi = 'स्मार्त एवं वैष्णव (भागवत) तथा समस्त क्षेत्रीय परम्पराओं में सर्वसम्मत';
    let disputeWarningHindi: string | undefined = undefined;

    if (fest.category === 'Sankranti') {
      vyaptiTypeHindi = 'सूर्य संक्रान्ति (स्पष्ट निरयण राशि प्रवेश एवं 16 घटी पुण्यकाल)';
      shastricGranthRefHindi = 'सूर्यसिद्धान्त एवं धर्मसिन्धु (संक्रान्ति पुण्यकाल निर्णय)';
    } else if (fest.category === 'Ekadashi') {
      shastricGranthRefHindi = 'निर्णयसिन्धु, धर्मसिन्धु एवं हरिभक्तिविलास (एकादशी निर्णय)';
      const hasArunodayaVedha = tithiAtArunodaya === 10 || tithiAtArunodaya === 25;
      const isVriddhi1 = tithiAtNextSunrise === tithiNum;
      const isVriddhi2 = tithiAtPrevSunrise === tithiNum;
      const isKshayaEka = !isUdayaEkadashi;

      if (hasArunodayaVedha) {
        vyaptiTypeHindi = `अरुणोदय दशमी-वेध विचार (अरुणोदय ${fmtLocal(arunodayaMs)} पर दशमी स्पर्श)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'स्मार्त मत: आज एकादशी व्रत • वैष्णव/भागवत सम्प्रदाय: दशमी-वेध के कारण अगले दिन (द्वादशी-युता महाद्वादशी) व्रत ग्राह्य';
        disputeWarningHindi = 'सम्प्रदाय-भेद सूचना: आज अरुणोदय वेला में दशमी-वेध होने से स्मार्त एवं वैष्णव (भागवत) सम्प्रदाय में एकादशी व्रत दो पृथक दिनों में विचारणीय है। इसे बिना सम्प्रदाय सत्यापन के एकतरफा निश्चित न मानें।';
      } else if (isVriddhi1) {
        vyaptiTypeHindi = 'वृद्धि एकादशी (दो सूर्योदयों में व्याप्त — पूर्वा दिवस)';
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'स्मार्त/गृहस्थ विचार: पूर्वा एकादशी • वैष्णव/सन्यासी विचार: अगले दिन उत्तरा एकादशी';
        disputeWarningHindi = 'तिथि-द्वय (वृद्धि) सूचना: एकादशी तिथि दो सूर्योदयों में व्याप्त है। स्मार्त एवं वैष्णव मत के अनुसार व्रत दिन का सत्यापन करें।';
      } else if (isVriddhi2) {
        vyaptiTypeHindi = 'उदयातिथि एवं अरुणोदय शुद्ध (वृद्धि एकादशी — उत्तरा दिवस)';
      } else if (isKshayaEka) {
        vyaptiTypeHindi = 'क्षय एकादशी (द्वादशी-युता अरुणोदय व्यापिनी)';
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'एकादशी क्षय होने से द्वादशी-युता एकादशी व्रत शास्त्रसम्मत';
        disputeWarningHindi = 'क्षय-तिथि सूचना: एकादशी दो सूर्योदयों के मध्य पूर्ण होने से तिथि-द्वय की स्थिति है; स्थानीय पंचांग व सम्प्रदाय अनुसार समय सत्यापित करें।';
      } else {
        vyaptiTypeHindi = `अरुणोदय (${fmtLocal(arunodayaMs)}) एवं उदयातिथि शुद्ध (दशमी-वेध रहित)`;
      }
    } else if (fest.id.startsWith('parana_')) {
      vyaptiTypeHindi = 'द्वादशी प्रातः पारण (हरिवासर — प्रथम चतुर्थांश त्याग कर)';
      shastricGranthRefHindi = 'धर्मसिन्धु (एकादशी पारण निर्णय)';
    } else if (fest.id.startsWith('pradosh_') || fest.id === 'dhanteras') {
      shastricGranthRefHindi = 'निर्णयसिन्धु एवं धर्मसिन्धु (प्रदोष काल व्याप्ति निर्णय)';
      if (isPradoshaTrayodashi && isUdayaTrayodashi) {
        vyaptiTypeHindi = `उदयातिथि एवं प्रदोष काल (${pradoshaRangeStr}) दोनों में त्रयोदशी व्याप्त`;
      } else if (isPradoshaTrayodashi) {
        vyaptiTypeHindi = `प्रदोष काल व्याप्ति (${pradoshaRangeStr} — मुख्य कर्मकाल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'कर्मकाल (प्रदोष व्याप्ति) अनुसार आज मुख्य प्रदोष व्रत; उदयातिथि त्रयोदशी अगले दिन';
        disputeWarningHindi = 'तिथि-द्वय सूचना: आज सूर्यास्त पश्चात् प्रदोष काल में त्रयोदशी व्याप्त है जबकि उदयातिथि त्रयोदशी अगले दिन है। प्रदोष व्रत में प्रदोष-व्याप्ति प्रधान है, तथापि स्थानीय परम्परा अनुसार सत्यापित करें।';
      } else {
        vyaptiTypeHindi = `उदयातिथि त्रयोदशी मात्र (प्रदोष काल ${pradoshaRangeStr} में चतुर्दशी)`;
        pramanaLevel = 'DISPUTED_TITHI_DWAYA';
        sampradayaBindingHindi = 'उदयातिथि त्रयोदशी (प्रदोष काल व्याप्ति पूर्व संध्या में सम्पन्न)';
        disputeWarningHindi = 'विवादित/तिथि-द्वय चेतावनी: आज केवल उदयातिथि त्रयोदशी है, सायं प्रदोष काल में त्रयोदशी व्याप्त नहीं है (प्रदोष व्याप्ति पूर्व दिन थी)। बिना सत्यापन आज प्रदोष व्रत को एकतरफा निश्चित न मानें।';
      }
    } else if (fest.id === 'maha_shivaratri' || fest.id === 'masik_shivaratri') {
      shastricGranthRefHindi = 'धर्मसिन्धु, निर्णयसिन्धु एवं ईशानसंहिता (निशीथ व्याप्ति निर्णय)';
      if (isNishitaChaturdashi && isUdayaKrishnaChaturdashi) {
        vyaptiTypeHindi = `उदयातिथि एवं निशीथ काल (${nishitaRangeStr}) दोनों में चतुर्दशी व्याप्त`;
      } else if (isNishitaChaturdashi) {
        vyaptiTypeHindi = `निशीथ काल व्याप्ति (${nishitaRangeStr} — अर्धरात्रि मुख्य कर्मकाल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'निशीथ-व्यापिनी मुख्य शिवरात्रि आज; उदयातिथि चतुर्दशी अगले दिन';
        disputeWarningHindi = 'तिथि-द्वय सूचना: शिवरात्रि में निशीथ काल (मध्यरात्रि) की चतुर्दशी प्रधान है जो आज व्याप्त है, जबकि उदयातिथि चतुर्दशी अगले दिन है। प्रहर पूजन व उदयातिथि भेद सत्यापित करें।';
      } else {
        vyaptiTypeHindi = `उदयातिथि कृष्ण चतुर्दशी मात्र (निशीथ काल ${nishitaRangeStr} में अमावस्या)`;
        pramanaLevel = 'DISPUTED_TITHI_DWAYA';
        sampradayaBindingHindi = 'उदयातिथि चतुर्दशी (निशीथ व्याप्ति पूर्व रात्रि में सम्पन्न)';
        disputeWarningHindi = 'विवादित/तिथि-द्वय चेतावनी: आज केवल उदयातिथि चतुर्दशी है, मध्यरात्रि निशीथ काल में चतुर्दशी व्याप्त नहीं है (निशीथ व्याप्ति पूर्व रात्रि में थी)। बिना सत्यापन इसे मुख्य शिवरात्रि व्रत निश्चित न मानें।';
      }
    } else if (fest.id.startsWith('sankashti_') || fest.id === 'karwa_chauth') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (चन्द्रोदय व्यापिनी चतुर्थी निर्णय)';
      if (isMoonriseKrishnaChaturthi && tithiNum === 19) {
        vyaptiTypeHindi = `उदयातिथि एवं चन्द्रोदय काल (${panchang.moonrise}) दोनों में चतुर्थी व्याप्त`;
      } else if (isMoonriseKrishnaChaturthi) {
        vyaptiTypeHindi = `चन्द्रोदय व्याप्ति (${panchang.moonrise} — चन्द्रार्घ्य मुख्य कर्मकाल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'चन्द्रोदय-व्यापिनी मुख्य संकष्टी/करक चतुर्थी व्रत आज; उदयातिथि चतुर्थी अगले दिन';
        disputeWarningHindi = 'तिथि-द्वय सूचना: संकष्टी व करवा चौथ में चन्द्रोदय-व्यापिनी चतुर्थी प्रधान है जो आज रात्रि में व्याप्त है, जबकि उदयातिथि चतुर्थी अगले दिन है। स्थानीय चन्द्रोदय समय के अनुसार सत्यापित करें।';
      } else {
        vyaptiTypeHindi = `उदयातिथि कृष्ण चतुर्थी मात्र (चन्द्रोदय ${panchang.moonrise} पर पंचमी)`;
        pramanaLevel = 'DISPUTED_TITHI_DWAYA';
        sampradayaBindingHindi = 'उदयातिथि चतुर्थी (चन्द्रोदय व्याप्ति पूर्व रात्रि में सम्पन्न)';
        disputeWarningHindi = 'विवादित/तिथि-द्वय चेतावनी: आज रात्रि चन्द्रोदय के समय चतुर्थी व्याप्त नहीं है (चन्द्रोदय व्याप्ति पूर्व रात्रि में थी)। बिना चन्द्रोदय सत्यापन आज संकष्टी व्रत को एकतरफा निश्चित न मानें।';
      }
    } else if (fest.id.startsWith('vinayaka_chaturthi_') || fest.id === 'ganesh_chaturthi' || fest.id === 'ram_navami') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (मध्याह्न व्याप्ति निर्णय)';
      const targetTithi = fest.id === 'ram_navami' ? 9 : 4;
      const isBothUdayaAndMadhyahna = tithiNum === targetTithi && tithiAtMadhyahna === targetTithi;
      if (isBothUdayaAndMadhyahna) {
        vyaptiTypeHindi = `उदयातिथि एवं मध्याह्न काल (${madhyahnaRangeStr}) दोनों में तिथि व्याप्त`;
      } else if (tithiAtMadhyahna === targetTithi) {
        vyaptiTypeHindi = `मध्याह्न काल व्याप्ति (${madhyahnaRangeStr} — मुख्य कर्मकाल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'मध्याह्न-व्यापिनी तिथि के अनुसार आज मुख्य पर्व/व्रत; उदयातिथि अगले दिन';
        disputeWarningHindi = 'तिथि-द्वय सूचना: मध्याह्न कर्मकाल आज व्याप्त है जबकि उदयातिथि अगले दिन है। मध्याह्न एवं उदयातिथि परम्परा के अनुसार सत्यापित करें।';
      } else {
        vyaptiTypeHindi = `उदयातिथि मात्र (मध्याह्न काल ${madhyahnaRangeStr} में अगली तिथि)`;
        pramanaLevel = 'DISPUTED_TITHI_DWAYA';
        sampradayaBindingHindi = 'उदयातिथि परम्परा (मध्याह्न व्याप्ति पूर्व दिन सम्पन्न)';
        disputeWarningHindi = 'विवादित/तिथि-द्वय चेतावनी: आज केवल उदयातिथि है, मध्याह्न कर्मकाल पूर्व दिन व्याप्त था। दोनों तिथियों के शास्त्रीय आधार की तुलना कर ही निर्णय लें।';
      }
    } else if (fest.id === 'krishna_janmashtami') {
      shastricGranthRefHindi = 'निर्णयसिन्धु, धर्मसिन्धु एवं श्रीहरिभक्तिविलास (जन्माष्टमी निर्णय)';
      if (tithiAtNishita === 23 && tithiNum === 23) {
        vyaptiTypeHindi = `उदयातिथि एवं निशीथ काल (${nishitaRangeStr}) दोनों में अष्टमी व्याप्त`;
      } else if (tithiAtNishita === 23) {
        vyaptiTypeHindi = `निशीथ काल व्याप्ति (${nishitaRangeStr} — स्मार्त/मुख्य जन्मोत्सव काल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'स्मार्त सम्प्रदाय: आज निशीथ-व्यापिनी जन्माष्टमी • वैष्णव सम्प्रदाय: अगले दिन उदया/रोहिणी-युक्त गोकुलाष्टमी';
        disputeWarningHindi = 'सम्प्रदाय-भेद सूचना: निशीथ-व्यापिनी अष्टमी आज है तथा उदयातिथि अष्टमी अगले दिन है। स्मार्त एवं वैष्णव परम्परा में दो क्रमिक दिनों में जन्माष्टमी मनाई जाती है।';
      } else {
        vyaptiTypeHindi = `उदयातिथि भाद्रपद कृष्ण अष्टमी (वैष्णव एवं गोकुलाष्टमी परम्परा)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'वैष्णव (भागवत) सम्प्रदाय एवं ब्रज/दही-हांडी परम्परा: उदयातिथि जन्माष्टमी आज (निशीथ अष्टमी पूर्व रात्रि में)';
        disputeWarningHindi = 'सम्प्रदाय-भेद सूचना: आज उदयातिथि अष्टमी (वैष्णव मत) है जबकि निशीथ-व्यापिनी अष्टमी (स्मार्त मत) पूर्व रात्रि में थी। अपने सम्प्रदाय अनुसार सत्यापित करें।';
      }
    } else if (fest.category === 'Purnima') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (पूर्णिमा व्रत व स्नान-दान निर्णय)';
      if (isUdayaPurnima && isPradoshaPurnima) {
        vyaptiTypeHindi = `उदयातिथि एवं प्रदोष/चन्द्रोदय (${pradoshaRangeStr}) दोनों में पूर्णिमा व्याप्त`;
      } else if (isPradoshaPurnima) {
        vyaptiTypeHindi = `प्रदोष एवं चन्द्रोदय व्याप्ति (${pradoshaRangeStr} — व्रत एवं सत्यनारायण पूजन)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'आज: व्रत पूर्णिमा (प्रदोष/चन्द्रोदय व्यापिनी) • अगले दिन: स्नान-दान पूर्णिमा (उदयाव्यापिनी)';
        disputeWarningHindi = 'तिथि-द्वय सूचना: आज सायं प्रदोष व चन्द्रोदय में पूर्णिमा होने से "व्रत पूर्णिमा" आज है, जबकि प्रातः "स्नान-दान पूर्णिमा" अगले दिन उदयातिथि में होगी।';
      } else {
        vyaptiTypeHindi = 'उदयातिथि पूर्णिमा (प्रातः तीर्थ स्नान-दान एवं उदया पर्व)';
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'आज: स्नान-दान पूर्णिमा (उदयातिथि) • व्रत पूर्णिमा पूर्व संध्या में सम्पन्न';
        disputeWarningHindi = 'तिथि-द्वय सूचना: आज उदयातिथि होने से प्रातः स्नान-दान पूर्णिमा आज मान्य है; सायं प्रदोष/चन्द्रोदय व्याप्ति पूर्व दिन थी।';
      }
    } else if (fest.id === 'diwali_mahalakshmi_puja') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (दीपावली प्रदोष-निशीथ अमावस्या निर्णय)';
      if (isPradoshaAmavasya && isUdayaAmavasya) {
        vyaptiTypeHindi = `उदयातिथि, प्रदोष काल (${pradoshaRangeStr}) एवं निशीथ काल में अमावस्या व्याप्त`;
      } else if (isPradoshaAmavasya) {
        vyaptiTypeHindi = `प्रदोष काल (${pradoshaRangeStr}) एवं निशीथ काल व्याप्ति (लक्ष्मी पूजन मुख्य कर्मकाल)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'प्रदोष एवं निशीथ व्यापिनी अमावस्या के कारण आज दीपावली महालक्ष्मी पूजन शास्त्रसम्मत; उदया स्नान-दान अमावस्या अगले दिन';
        disputeWarningHindi = 'तिथि-द्वय सूचना: दीपावली में प्रदोष व निशीथ काल की अमावस्या प्रधान है जो आज व्याप्त है; उदयातिथि अमावस्या अगले दिन है।';
      } else {
        vyaptiTypeHindi = `उदयातिथि कार्तिक अमावस्या मात्र (प्रदोष काल पूर्व दिन सम्पन्न)`;
        pramanaLevel = 'DISPUTED_TITHI_DWAYA';
        sampradayaBindingHindi = 'उदयातिथि अमावस्या (प्रदोष-निशीथ लक्ष्मी पूजन काल पूर्व संध्या में विचारणीय)';
        disputeWarningHindi = 'विवादित/तिथि-द्वय चेतावनी: आज केवल उदयातिथि अमावस्या है जबकि प्रदोष व निशीथ व्याप्ति पूर्व संध्या में थी। पंचांग-भेद की स्थिति में प्रदोष व्याप्ति अवश्य सत्यापित करें।';
      }
    } else if (fest.category === 'Amavasya') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (दर्श एवं श्राद्ध अमावस्या निर्णय)';
      if (isUdayaAmavasya && isAparahnaAmavasya) {
        vyaptiTypeHindi = `उदयातिथि एवं अपराह्न काल (${aparahnaRangeStr}) दोनों में अमावस्या व्याप्त`;
      } else if (isAparahnaAmavasya) {
        vyaptiTypeHindi = `अपराह्न काल व्याप्ति (${aparahnaRangeStr} — पितृ श्राद्ध एवं दर्श अमावस्या)`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'आज: दर्श/पितृ तर्पण अमावस्या (अपराह्न व्यापिनी) • अगले दिन: स्नान-दान अमावस्या (उदयाव्यापिनी)';
        disputeWarningHindi = 'तिथि-द्वय सूचना: पितृ तर्पण व श्राद्ध हेतु अपराह्न-व्यापिनी अमावस्या आज ग्राह्य है, जबकि प्रातः तीर्थ स्नान-दान अमावस्या अगले दिन उदयातिथि में होगी।';
      } else {
        vyaptiTypeHindi = 'उदयातिथि अमावस्या (प्रातः तीर्थ स्नान एवं दान पुण्यकाल)';
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        sampradayaBindingHindi = 'आज: स्नान-दान अमावस्या (उदयातिथि) • अपराह्न श्राद्ध काल पूर्व दिन सम्पन्न';
        disputeWarningHindi = 'तिथि-द्वय सूचना: आज उदयातिथि स्नान-दान अमावस्या है; अपराह्न व्याप्ति पूर्व दिन थी।';
      }
    } else if (fest.id === 'dussehra' || fest.id === 'bhai_dooj') {
      shastricGranthRefHindi = 'धर्मसिन्धु एवं निर्णयसिन्धु (अपराह्न व्याप्ति निर्णय)';
      const targetT = fest.id === 'dussehra' ? 10 : 2;
      if (tithiNum === targetT && tithiAtAparahna === targetT) {
        vyaptiTypeHindi = `उदयातिथि एवं अपराह्न काल (${aparahnaRangeStr}) दोनों में तिथि व्याप्त`;
      } else {
        vyaptiTypeHindi = `अपराह्न/उदया व्याप्ति विचार (${aparahnaRangeStr})`;
        pramanaLevel = 'SAMPRADAYA_REGIONAL_VARIANCE';
        disputeWarningHindi = 'तिथि-द्वय सूचना: उदयातिथि एवं अपराह्न कर्मकाल की व्याप्ति अलग-अलग समय पर होने से स्थानीय मुहूर्त सत्यापित करें।';
      }
    }

    const pramanaBadgeHindi =
      pramanaLevel === 'VERIFIED_UNANIMOUS'
        ? 'प्रमाण स्तर: पूर्णतः सत्यापित (उदया एवं कर्मकाल एकमत)'
        : pramanaLevel === 'SAMPRADAYA_REGIONAL_VARIANCE'
          ? 'प्रमाण स्तर: सम्प्रदाय/कर्मकाल नियम सापेक्ष (स्मार्त-वैष्णव / तिथि-द्वय विवरण देखें)'
          : 'प्रमाण स्तर: तिथि-द्वय विचारणीय (बिना कर्मकाल सत्यापन एकतरफा निश्चित न मानें)';

    return {
      ...fest,
      vyaptiTypeHindi: fest.vyaptiTypeHindi || vyaptiTypeHindi,
      pramanaLevel: fest.pramanaLevel || pramanaLevel,
      pramanaBadgeHindi: fest.pramanaBadgeHindi || pramanaBadgeHindi,
      shastricGranthRefHindi: fest.shastricGranthRefHindi || shastricGranthRefHindi,
      sampradayaBindingHindi: fest.sampradayaBindingHindi || sampradayaBindingHindi,
      disputeWarningHindi: fest.disputeWarningHindi || disputeWarningHindi
    };
  });

  if (dailyFestivalsCache.size >= DAILY_FESTIVALS_CACHE_MAX) {
    const oldestKey = dailyFestivalsCache.keys().next().value;
    if (oldestKey !== undefined) {
      dailyFestivalsCache.delete(oldestKey);
    }
  }
  dailyFestivalsCache.set(festCacheKey, enrichedFestivals);
  return cloneFestivalList(enrichedFestivals);
}

/**
 * Calculates Ekadashi Parana window details.
 * Implements strict Nirnaya Sindhu rules:
 * - Parana must be after Sunrise
 * - Parana must NOT be during Hari Vasara (1st quarter of Dwadashi)
 * - Parana must be before Dwadashi ends (if Dwadashi ends before Pratah-Sangava/Madhyahna)
 */
export function calculateEkadashiParanaWindow(
  dwadashiSunriseLocal: string,
  dwadashiEndTimeLocal: string,
  hariVasaraEndTimeLocal?: string
): {
  paranaStart: string;
  paranaEnd: string;
  paranaTimingFormatted: string;
  notesHindi: string;
} {
  const pStart = hariVasaraEndTimeLocal || dwadashiSunriseLocal;
  const pEnd = dwadashiEndTimeLocal;

  return {
    paranaStart: pStart,
    paranaEnd: pEnd,
    paranaTimingFormatted: `प्रातः ${pStart} से ${pEnd} तक`,
    notesHindi: hariVasaraEndTimeLocal
      ? `हरिवासर समाप्ति (${hariVasaraEndTimeLocal}) के पश्चात् एवं द्वादशी समाप्त होने से पूर्व (${pStart} से ${pEnd} तक) पारण करें।`
      : `प्रातः सूर्योदय पश्चात् द्वादशी तिथि में (${pStart} से ${pEnd} तक) सात्विक अन्न से पारण करें।`
  };
}

/**
 * Calculates exact astronomical Ekadashi Parana details for a given Panchang and Date.
 * Uses real root-finding (`findTithiCrossing`) to locate Dwadashi start, Hari Vasara end
 * (first 3 degrees = first 1/4th of Dwadashi), Dwadashi end, and Parana morning Sunrise
 * in the selected city's IANA timezone.
 */
export function calculateEkadashiParana(
  panchang: PanchangInfo,
  date: Date
): {
  paranaStartTime: string;
  paranaEndTime: string;
  paranaDescriptionHindi: string;
  hariVasaraEndTime?: string;
} {
  const ts = panchang.astronomicalTimestamps;
  if (!ts) {
    const window = calculateEkadashiParanaWindow(panchang.sunrise, panchang.tithi.endTime);
    return {
      paranaStartTime: window.paranaStart,
      paranaEndTime: window.paranaEnd,
      paranaDescriptionHindi: window.notesHindi
    };
  }

  const isShukla = panchang.tithi.paksha === 'Shukla';
  const tithiNum = panchang.tithi.number;
  // Dwadashi spans 132°..144° in Shukla Paksha (Tithi 12) and 312°..324° in Krishna Paksha (Tithi 27)
  const dwadashiStartDeg = isShukla ? 132 : 312;
  const dwadashiMidDeg = isShukla ? 138 : 318;
  const dwadashiEndDeg = isShukla ? 144 : 324;

  // Determine whether `panchang` is on Ekadashi day (Parana is next morning) or already on Dwadashi day (Parana is this morning)
  const isAlreadyDwadashiOrLater = (tithiNum === 12 || tithiNum === 27 || tithiNum === 13 || tithiNum === 28);
  const paranaSunriseMs = isAlreadyDwadashiOrLater ? ts.sunriseMs : ts.nextSunriseMs;
  const paranaMidnightMs = isAlreadyDwadashiOrLater ? ts.localMidnightUtcMs : (ts.localMidnightUtcMs + 86400000);
  const dayMs = Math.max(3600000, ts.sunsetMs - ts.sunriseMs);
  // Classical Pratah + Sangava (first 2/5ths of daytime) preferred Parana upper bound
  const pratahSangavaEndMs = paranaSunriseMs + 0.4 * dayMs;

  // Locate exact Dwadashi midpoint within ±60 hours of paranaSunriseMs so root-finding never jumps by a month
  let bestDwaMidMs = paranaSunriseMs;
  let minAngDist = 999;
  for (let ms = paranaSunriseMs - 60 * 3600000; ms <= paranaSunriseMs + 60 * 3600000; ms += 3600000) {
    const diff = getMoonSunDifference(new Date(ms));
    const angDist = Math.abs(((diff - dwadashiMidDeg) % 360 + 540) % 360 - 180);
    if (angDist < minAngDist) {
      minAngDist = angDist;
      bestDwaMidMs = ms;
    }
  }

  const dwadashiStartDate = findTithiCrossing(new Date(bestDwaMidMs), dwadashiStartDeg, false);
  const dwadashiEndDate = findTithiCrossing(new Date(bestDwaMidMs), dwadashiEndDeg, true);

  const dwadashiStartMs = dwadashiStartDate.getTime();
  const dwadashiEndMs = dwadashiEndDate.getTime();
  const hariVasaraEndMs = dwadashiStartMs + Math.round(Math.max(3600000, dwadashiEndMs - dwadashiStartMs) / 4);

  // Parana starts after Sunrise AND after Hari Vasara ends (when Hari Vasara ends before Sunset)
  const paranaStartMs =
    hariVasaraEndMs > paranaSunriseMs && hariVasaraEndMs < paranaSunriseMs + 0.8 * dayMs
      ? hariVasaraEndMs
      : paranaSunriseMs;

  // Parana ends before Dwadashi ends AND ideally within Pratah-Sangava window
  let paranaEndMs: number;
  if (dwadashiEndMs > paranaStartMs) {
    if (pratahSangavaEndMs > paranaStartMs + 15 * 60000) {
      paranaEndMs = Math.min(dwadashiEndMs, pratahSangavaEndMs);
    } else {
      paranaEndMs = Math.min(dwadashiEndMs, paranaSunriseMs + 0.8 * dayMs);
    }
  } else {
    // Dwadashi ended before Parana start (e.g. Kshaya Dwadashi); Parana in Pratahkaal window
    paranaEndMs = pratahSangavaEndMs;
  }
  if (paranaEndMs <= paranaStartMs) {
    paranaEndMs = paranaStartMs + 2 * 3600000;
  }

  const fmtParanaDay = (ms: number) =>
    formatLocalTimeWithDayOffset(new Date(ms), paranaMidnightMs, ts.effectiveTzOffset, ts.timezoneId);

  const paranaStartStr = fmtParanaDay(paranaStartMs);
  const paranaEndStr = fmtParanaDay(paranaEndMs);
  const hariVasaraEndStr = fmtParanaDay(hariVasaraEndMs);
  const isHariVasaraAfterSunrise = hariVasaraEndMs > paranaSunriseMs;

  const window = calculateEkadashiParanaWindow(
    paranaStartStr,
    paranaEndStr,
    isHariVasaraAfterSunrise ? hariVasaraEndStr : undefined
  );

  return {
    paranaStartTime: window.paranaStart,
    paranaEndTime: window.paranaEnd,
    hariVasaraEndTime: hariVasaraEndStr,
    paranaDescriptionHindi: isHariVasaraAfterSunrise
      ? `पारण समय: ${paranaStartStr} से ${paranaEndStr} (हरिवासर समाप्ति: ${hariVasaraEndStr} के पश्चात्)`
      : `पारण समय: प्रातः ${paranaStartStr} से ${paranaEndStr} तक (हरिवासर सूर्योदय पूर्व समाप्त)`
  };
}
