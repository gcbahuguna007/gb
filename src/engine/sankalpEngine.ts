/**
 * Authentic Vedic Sankalp Mantra Generator
 * Combines Vedic Cosmic Chronology, Panchang Coordinates, Geography,
 * Gotra, Name, and Ritual Intent into traditional Sanskrit prose with Hindi guide.
 */

import { type PanchangInfo } from './astronomy.ts';
import { calculateVedicCosmicTime } from './vedicCosmicTime.ts';

export interface SankalpInput {
  name: string;
  gotra: string;
  locationCity: string;
  locationStateOrCountry: string;
  /** Actual country from the selected birthplace, not inferred from UI language. */
  locationCountry?: string;
  ritualPurpose: 'Sarva Karya Siddhi' | 'Graha Shanti' | 'Dhan Lakshmi Prapti' | 'Swasthya Labh' | 'Vivah Badha Nivaran' | 'Santan Prapti' | 'Pitru Shanti / Tarpan' | 'Vrat Sankalp' | 'Custom';
  customPurposeText?: string;
  date: Date;
  latitude?: number;
  longitude?: number;
}

export interface PanchangSankalpSequenceItem {
  key: string;
  labelHindi: string;
  sanskritLine: string;
  valueDetailHindi: string;
}

export interface GeneratedSankalp {
  sanskritMantra: string;
  transliterationIast: string;
  hindiTranslation: string;
  stepByStepVidhi: string[];
  panchangSankalpSequence: PanchangSankalpSequenceItem[];
  cosmicBreakdown: {
    brahmaParardha: string;
    kalpa: string;
    manvantara: string;
    mahayuga: string;
    yuga: string;
    samvat: string;
    shakaSamvat: string;
    ayana: string;
    gola: string;
    ritu: string;
    masa: string;
    sauraMasa: string;
    sunRashi: string;
    moonRashi: string;
    jupiterRashi: string;
    dinamanaRatrimana: string;
    paksha: string;
    tithi: string;
    vara: string;
    nakshatra: string;
    nakshatraBhoga: string;
    yoga: string;
    karana: string;
  };
}

const VARA_SANSKRIT_VASARA: Record<string, string> = {
  'रविवार': 'भानुवासरे (रविवार)',
  'सोमवार': 'इन्दुवासरे (सोमवार)',
  'मंगलवार': 'भौमवासरे (मंगलवार)',
  'बुधवार': 'सौम्यवासरे (बुधवार)',
  'गुरुवार': 'बृहस्पतिवासरे (गुरुवार)',
  'शुक्रवार': 'भृगुवासरे (शुक्रवार)',
  'शनिवार': 'स्थिरवासरे (शनिवार)'
};

export const RITUAL_PURPOSES_HINDI: Record<string, string> = {
  'Sarva Karya Siddhi': 'सर्व कार्य सिद्धि एवं मनोकामना पूर्ति हेतु',
  'Graha Shanti': 'नवग्रह शान्ति, अनिष्ट निवारण एवं सुख-शांति हेतु',
  'Dhan Lakshmi Prapti': 'महालक्ष्मी कृपा, स्थिर धन-धान्य एवं व्यापार वृद्धि हेतु',
  'Swasthya Labh': 'दीर्घायु, उत्तम आरोग्य एवं रोग-दोष निवृत्ति हेतु',
  'Vivah Badha Nivaran': 'शीघ्र विवाह एवं सुयोग्य जीवनसाथी प्राप्ति हेतु',
  'Santan Prapti': 'संतान सुख, वंश वृद्धि एवं कुल कल्याण हेतु',
  'Pitru Shanti / Tarpan': 'पितरों के उद्धार, तृप्ति एवं पितृदोष शमनार्थ',
  'Vrat Sankalp': 'विधिपूर्वक व्रत धारण एवं ईश-प्रसन्नता हेतु',
  'Custom': 'विशिष्ट शास्त्रीय प्रयोजन हेतु'
};

/** A missing daily Panchang anga must not silently become a ritual assertion. */
export function inspectSankalpPanchangCompleteness(panchang: PanchangInfo): string[] {
  const available = (value: unknown): boolean =>
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.trim().length > 0 && value.trim() !== 'अनुपलब्ध');
  const required: Array<[string, unknown]> = [
    ['विक्रम संवत', panchang.samvat?.vikramSamvat],
    ['शक संवत', panchang.samvat?.shakaSamvat],
    ['संवत्सर', panchang.samvat?.samvatsaraHindiName],
    ['अयन', panchang.sauraVivaran?.ayanaHindi || panchang.samvat?.ayanaHindi],
    ['गोल', panchang.sauraVivaran?.golaHindi || panchang.sunSign?.golaHindi],
    ['ऋतु', panchang.samvat?.rituHindi],
    ['मास', panchang.samvat?.masaPurnimanta || panchang.samvat?.masa],
    ['पक्ष', panchang.tithi?.pakshaHindi || panchang.tithi?.paksha],
    ['तिथि', panchang.tithi?.hindiName || panchang.tithi?.name],
    ['वार', panchang.vara?.panchangVaraHindi || panchang.vara?.hindiName],
    ['नक्षत्र', panchang.nakshatra?.hindiName || panchang.nakshatra?.name],
    ['नक्षत्र चरण', typeof panchang.nakshatra?.pada === 'number' &&
      Number.isInteger(panchang.nakshatra.pada) && panchang.nakshatra.pada >= 1 && panchang.nakshatra.pada <= 4
      ? panchang.nakshatra.pada : undefined],
    ['योग', panchang.yoga?.hindiName || panchang.yoga?.name],
    ['करण', panchang.karana?.hindiName || panchang.karana?.name],
    ['सौर प्रविष्टे', panchang.sauraVivaran?.sauraPravishtaFormatted || panchang.sauraVivaran?.sauraPravishta],
    ['सूर्यराशि', panchang.sauraVivaran?.sunRashiHindi || panchang.sunSign?.hindiName],
    ['चन्द्रराशि', panchang.moonSign?.hindiName],
    ['बृहस्पतिराशि', panchang.jupiterSign?.hindiName]
  ];
  return required.filter(([, value]) => !available(value)).map(([label]) => label);
}

export function generateVedicSankalp(
  input: SankalpInput,
  panchang: PanchangInfo
): GeneratedSankalp {
  const cosmic = calculateVedicCosmicTime(input.date);

  // Single Source of Truth — Panchang Engine values directly from passed PanchangInfo
  const vikramSamvat = panchang.samvat?.vikramSamvat ? `${panchang.samvat.vikramSamvat}` : 'अनुपलब्ध';
  const samvatsaraName = panchang.samvat?.samvatsaraHindiName || 'अनुपलब्ध';
  const shakaSamvat = panchang.samvat?.shakaSamvat ? `${panchang.samvat.shakaSamvat}` : 'अनुपलब्ध';
  const shakaSamvatsaraName =
    panchang.samvat?.shalivahanaSamvatsara?.hindiName || panchang.samvat?.samvatsaraHindiName || 'अनुपलब्ध';

  const ayanaCode = panchang.sauraVivaran?.ayana || panchang.samvat?.ayana;
  const ayanaHindi = panchang.sauraVivaran?.ayanaHindi || panchang.samvat?.ayanaHindi || 'अनुपलब्ध';
  const ayanaSanskrit =
    ayanaCode === 'Uttarayana' || ayanaHindi.includes('उत्तरायण')
      ? 'उत्तरायणे'
      : (ayanaCode === 'Dakshinayana' || ayanaHindi.includes('दक्षिणायन') ? 'दक्षिणायने' : 'अनुपलब्ध अयने');

  const golaHindi = panchang.sauraVivaran?.golaHindi || panchang.sunSign?.golaHindi || 'उत्तर गोल';
  const rituHindi = panchang.samvat?.rituHindi || 'अनुपलब्ध';

  const masaPurnimanta = panchang.samvat?.masaPurnimanta || panchang.samvat?.masa || 'अनुपलब्ध';
  const masaAmavasyanta = panchang.samvat?.masaAmavasyanta;
  const masaDetailHindi =
    masaAmavasyanta && masaAmavasyanta !== masaPurnimanta
      ? `${masaPurnimanta} मास (पूर्णिमान्त) / ${masaAmavasyanta} (अमान्त)`
      : `${masaPurnimanta} मास`;

  const pakshaHindi =
    panchang.tithi?.pakshaHindi || (panchang.tithi?.paksha === 'Shukla' ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष') || 'अनुपलब्ध';
  const isShukla =
    panchang.tithi?.paksha === 'Shukla' || (panchang.tithi?.pakshaHindi && panchang.tithi.pakshaHindi.includes('शुक्ल'));
  const pakshaSanskrit = isShukla ? 'शुक्ल पक्षे' : (pakshaHindi !== 'अनुपलब्ध' ? 'कृष्ण पक्षे' : 'अनुपलब्ध पक्षे');

  const tithiFullHindi = panchang.tithi?.hindiName || panchang.tithi?.name || 'अनुपलब्ध';
  const tithiClean =
    tithiFullHindi !== 'अनुपलब्ध' ? tithiFullHindi.replace(/\s*\((?:शुक्ल|कृष्ण)\)\s*/g, '').trim() : 'अनुपलब्ध';

  const varaHindi = panchang.vara?.panchangVaraHindi || panchang.vara?.hindiName || 'अनुपलब्ध';
  const varaSanskrit =
    varaHindi !== 'अनुपलब्ध' ? (VARA_SANSKRIT_VASARA[varaHindi] || `${varaHindi} वासरे`) : 'अनुपलब्ध वासरे';

  const nakHindi = panchang.nakshatra?.hindiName || panchang.nakshatra?.name || 'अनुपलब्ध';
  const nakPada = panchang.nakshatra?.pada || 1;

  const yogaHindi = panchang.yoga?.hindiName || panchang.yoga?.name || 'अनुपलब्ध';
  const karanaHindi = panchang.karana?.hindiName || panchang.karana?.name || 'अनुपलब्ध';

  const moonRashiHindi = panchang.moonSign?.hindiName || panchang.moonSign?.name || 'अनुपलब्ध';
  const moonDeg =
    panchang.moonSign?.degFormatted ||
    (typeof panchang.moonSign?.degree === 'number' ? `${panchang.moonSign.degree.toFixed(2)}°` : 'अनुपलब्ध');

  const sunRashiHindi =
    panchang.sauraVivaran?.sunRashiHindi || panchang.sunSign?.hindiName || panchang.sunSign?.name || 'अनुपलब्ध';
  const sunDeg =
    panchang.sauraVivaran?.sunDegFormatted ||
    panchang.sunSign?.degFormatted ||
    (typeof panchang.sunSign?.degree === 'number' ? `${panchang.sunSign.degree.toFixed(2)}°` : 'अनुपलब्ध');
  const sauraPravishtaFormatted =
    panchang.sauraVivaran?.sauraPravishtaFormatted ||
    (panchang.sauraVivaran?.sauraPravishta ? `${panchang.sauraVivaran.sauraPravishta} प्रविष्टे (गते)` : 'अनुपलब्ध');

  const jupiterRashiHindi = panchang.jupiterSign?.hindiName || panchang.jupiterSign?.name || 'अनुपलब्ध';
  const jupiterDeg =
    panchang.jupiterSign?.degFormatted ||
    (typeof panchang.jupiterSign?.degree === 'number' ? `${panchang.jupiterSign.degree.toFixed(2)}°` : 'अनुपलब्ध');

  // 14-item Dynamic Panchang Sankalp Sequence in strict classical order
  const panchangSankalpSequence: PanchangSankalpSequenceItem[] = [
    {
      key: 'vikram_samvat',
      labelHindi: 'विक्रम संवत एवं संवत्सर',
      sanskritLine: `वीर विक्रमादित्यनृपते ${vikramSamvat} तमे • श्री ${samvatsaraName} नामे संवत्सरे`,
      valueDetailHindi: `विक्रम संवत ${vikramSamvat} (${samvatsaraName} संवत्सर)`
    },
    {
      key: 'shaka_samvat',
      labelHindi: 'शक सम्वत',
      sanskritLine: `शक सम्वत ${shakaSamvat} (${shakaSamvatsaraName} संवत्सरे)`,
      valueDetailHindi: `शक सम्वत ${shakaSamvat}`
    },
    {
      key: 'ayana',
      labelHindi: 'अयन',
      sanskritLine: `${ayanaSanskrit} (${ayanaHindi})`,
      valueDetailHindi: `${ayanaHindi} • ${golaHindi}`
    },
    {
      key: 'ritu',
      labelHindi: 'वर्तमान ऋतु',
      sanskritLine: `${rituHindi} ऋतौ`,
      valueDetailHindi: `${rituHindi} ऋतु`
    },
    {
      key: 'masa',
      labelHindi: 'वर्तमान मास',
      sanskritLine: `महामाङ्गल्यप्रदे मासोत्तमे ${masaPurnimanta} मासे`,
      valueDetailHindi: masaDetailHindi
    },
    {
      key: 'paksha',
      labelHindi: 'पक्ष',
      sanskritLine: `${pakshaSanskrit}`,
      valueDetailHindi: pakshaHindi
    },
    {
      key: 'tithi',
      labelHindi: 'वर्तमान तिथि',
      sanskritLine: `${tithiClean} तिथौ`,
      valueDetailHindi: tithiFullHindi
    },
    {
      key: 'vara',
      labelHindi: 'वर्तमान वार',
      sanskritLine: `${varaSanskrit}`,
      valueDetailHindi: varaHindi
    },
    {
      key: 'nakshatra',
      labelHindi: 'वर्तमान नक्षत्र',
      sanskritLine: `${nakHindi} नक्षत्रे (चरण ${nakPada})`,
      valueDetailHindi: `${nakHindi} (चरण ${nakPada})`
    },
    {
      key: 'yoga',
      labelHindi: 'वर्तमान योग',
      sanskritLine: `${yogaHindi} योगे`,
      valueDetailHindi: yogaHindi
    },
    {
      key: 'karana',
      labelHindi: 'वर्तमान करण',
      sanskritLine: `${karanaHindi} करणे`,
      valueDetailHindi: karanaHindi
    },
    {
      key: 'moon_rashi',
      labelHindi: 'चंद्रमा की वास्तविक राशि',
      sanskritLine: `${moonRashiHindi} राशिस्थे श्रीचन्द्रे (${moonDeg})`,
      valueDetailHindi: `${moonRashiHindi} (${moonDeg})`
    },
    {
      key: 'sun_rashi_pravishta',
      labelHindi: 'सूर्य की वास्तविक राशि, वर्तमान प्रविष्टा',
      sanskritLine: `${sunRashiHindi} राशिस्थे सवितरि, ${sauraPravishtaFormatted} (${sunDeg})`,
      valueDetailHindi: `${sunRashiHindi} (${sunDeg}) • ${sauraPravishtaFormatted}`
    },
    {
      key: 'jupiter_rashi',
      labelHindi: 'देवगुरु बृहस्पति की वास्तविक राशि',
      sanskritLine: `${jupiterRashiHindi} राशिस्थे देवगुरौ बृहस्पतौ (${jupiterDeg})`,
      valueDetailHindi: `${jupiterRashiHindi} (${jupiterDeg})`
    }
  ];

  const gotraText = input.gotra.trim() || 'अमुक';
  const nameText = input.name.trim() || 'अमुक';
  const cityText = input.locationCity.trim() || 'अमुक';
  const stateText = input.locationStateOrCountry.trim();
  const countryText = input.locationCountry?.trim() || '';
  const isIndia = /^(?:IN|IND|India|भारत|भारतवर्ष)$/i.test(countryText);
  const placeSanskrit = isIndia
    ? `जम्बूद्वीपे भारतवर्षे ${stateText ? `${stateText} प्रदेशे ` : ''}${cityText} नाम्नि स्थाने`
    : `पृथिव्यां ${countryText ? `${countryText} देशे ` : ''}${stateText ? `${stateText} प्रदेशे ` : ''}${cityText} नाम्नि स्थाने`;
  const placeHindi = isIndia
    ? `भारतवर्ष${stateText ? ` (${stateText})` : ''} में`
    : `${countryText || 'देश अनिर्दिष्ट'}${stateText ? ` (${stateText})` : ''} में`;

  const purposeSanskrit = getPurposeSanskrit(input.ritualPurpose, input.customPurposeText);

  // Traditional Vedic Sankalp Formula incorporating all 14 dynamic Panchang & planetary coordinates directly from Panchang Engine
  const sanskritMantra = `ॐ विष्णुर्विष्णुर्विष्णुः श्रीमद्भगवतो महापुरुषस्य विष्णोराज्ञया प्रवर्तमानस्य अद्य ब्रह्मणो द्वितीये परार्धे श्रीश्वेतवाराहकल्पे वैवस्वतमन्वन्तरे अष्टाविंशतितमे युगे कलियुगे कलिप्रथमचरणे भूर्लोके ${placeSanskrit}, वीर विक्रमादित्यनृपते विक्रम संवत्सरे ${vikramSamvat} तमे, श्री ${samvatsaraName} नाम संवत्सरे, शक सम्वत ${shakaSamvat}, ${ayanaSanskrit} (${ayanaHindi} अयने), ${golaHindi}े, ${rituHindi} ऋतौ, महामाङ्गल्यप्रदे मासोत्तमे ${masaPurnimanta} मासे, ${pakshaSanskrit}, ${tithiFullHindi} तिथौ, ${varaHindi} वासरे, ${nakHindi} नक्षत्रे (चरण ${nakPada}), ${yogaHindi} योगे, ${karanaHindi} करणे, ${moonRashiHindi} राशिस्थे श्रीचन्द्रे, ${sunRashiHindi} राशिस्थे सवितरि (${sauraPravishtaFormatted}), ${jupiterRashiHindi} राशिस्थे देवगुरौ बृहस्पतौ, एवं ग्रह-गुण-विशेषण-विशिष्टायां शुभपुण्यतिथौ ${gotraText} गोत्रे ${nameText} नाम्ना अहं, ममोपात्त-दुरितक्षयद्वारा श्री परमेश्वर-प्रीत्यर्थं ${purposeSanskrit} अहं करिष्ये। तत्सिद्धौ निर्विघ्नता-सिद्ध्यर्थं श्री महागणपतिपूजनपूर्वकं संकल्पमहं कुर्याम्।`;

  const transliterationIast = `Oṁ Viṣṇur Viṣṇur Viṣṇuḥ, Śrīmad-bhagavato mahāpuruṣasya Viṣṇor ājñayā pravartamānasya adya brahmaṇo dvitīye parārdhe śrī-śveta-vārāha-kalpe vaivasvata-manvantare aṣṭāviṁśatitame yuge kali-yuge kali-prathama-caraṇe...`;

  const hindiTranslation = `परमेश्वर भगवान विष्णु का स्मरण करते हुए: भगवान विष्णु की आज्ञा से प्रवर्तमान, ब्रह्मा जी के द्वितीय परार्ध (51वें वर्ष) में, श्वेतवाराह कल्प के अंतर्गत, सातवें वैवस्वत मन्वन्तर में, 28वें महायुग के प्रथम चरण कलियुग में, ${placeHindi}, ${cityText} स्थान में, वीर विक्रमादित्य विक्रम संवत ${vikramSamvat} (${samvatsaraName} संवत्सर), शक सम्वत ${shakaSamvat}, ${ayanaHindi}, ${golaHindi}, ${rituHindi} ऋतु, ${masaPurnimanta} मास, ${pakshaHindi}, ${tithiClean} तिथि, ${varaHindi}, ${nakHindi} नक्षत्र, ${yogaHindi} योग, ${karanaHindi} करण, ${moonRashiHindi} राशि के चन्द्रमा, ${sunRashiHindi} राशि के सूर्य (${sauraPravishtaFormatted}), तथा ${jupiterRashiHindi} राशि के देवगुरु बृहस्पति के पावन काल में, मैं (${gotraText} गोत्र में ${nameText}) अपने समस्त पापों के क्षय तथा परमेश्वर की प्रीति हेतु "${RITUAL_PURPOSES_HINDI[input.ritualPurpose] || input.ritualPurpose}" का यह पावन संकल्प करता/करती हूँ।`;

  const stepByStepVidhi = [
    'शुद्ध वस्त्र धारण कर पूर्वाभिमुख अथवा उत्तराभिमुख होकर कुश के आसन पर बैठें।',
    'तीन बार आचमन करें: "ॐ केशवाय नमः, ॐ माधवाय नमः, ॐ नारायणाय नमः" बोलकर जल पिएं और "ॐ हृषीकेशाय नमः" बोलकर हाथ धो लें।',
    'अपने दाहिने हाथ की हथेली में जल, थोड़ा अक्षत (चावल), रोली, पुष्प, दूर्वा, सुपारी और एक सिक्का (दक्षिणा) रखें।',
    'बाएं हाथ से दाहिने हाथ को नीचे से सहारा देकर श्रद्धापूर्वक संकल्प मन्त्र का पाठ करें अथवा मन में मन्त्र का श्रवण करें।',
    'मन्त्र की समाप्ति पर "अहं करिष्ये" कहते हुए हथेली की सामग्री को तांबे की थाली या गणेश जी की प्रतिमा के सम्मुख अर्पित कर दें।'
  ];

  const bhoga = panchang.nakshatra?.bhoga;
  const nakshatraBhogaText = bhoga
    ? `${bhoga.totalBhogaDisplay} | ${bhoga.bhuktaDisplay} | ${bhoga.bhogyaDisplay}`
    : `${panchang.nakshatra?.endTime || 'अनुपलब्ध'} तक`;

  return {
    sanskritMantra,
    transliterationIast,
    hindiTranslation,
    stepByStepVidhi,
    panchangSankalpSequence,
    cosmicBreakdown: {
      brahmaParardha: 'द्वितीय परार्ध (51वां ब्रह्म वर्ष)',
      kalpa: 'श्री श्वेतवाराह कल्प (प्रथम दिवस)',
      manvantara: 'वैवस्वत मन्वन्तर (सप्तम मनु)',
      mahayuga: '28वां महायुग / चतुर्युगी',
      yuga: `कलियुग प्रथम चरण (~${cosmic.kaliYugaElapsedYears.toLocaleString('hi-IN')} वर्ष व्यतीत)`,
      samvat: `विक्रम संवत ${vikramSamvat} (${samvatsaraName} संवत्सर)`,
      shakaSamvat: `शक सम्वत ${shakaSamvat} (${shakaSamvatsaraName} संवत्सर)`,
      ayana: ayanaHindi,
      gola: golaHindi,
      ritu: rituHindi,
      masa: masaDetailHindi,
      sauraMasa: `${panchang.sauraVivaran?.sauraMasaHindi || sunRashiHindi} (${sauraPravishtaFormatted})`,
      sunRashi: `${sunRashiHindi} (${sunDeg}), ${sauraPravishtaFormatted}`,
      moonRashi: `${moonRashiHindi} (${moonDeg})`,
      jupiterRashi: `${jupiterRashiHindi} (${jupiterDeg})`,
      dinamanaRatrimana: `${panchang.sauraVivaran?.dinamanaDisplay || panchang.dinamanaGhatiPala || 'अनुपलब्ध'} | ${panchang.sauraVivaran?.ratrimanaDisplay || panchang.ratrimanaGhatiPala || 'अनुपलब्ध'}`,
      paksha: pakshaHindi,
      tithi: tithiFullHindi,
      vara: varaHindi,
      nakshatra: `${nakHindi} (चरण ${nakPada})`,
      nakshatraBhoga: nakshatraBhogaText,
      yoga: yogaHindi,
      karana: karanaHindi
    }
  };
}

function getPurposeSanskrit(purpose: SankalpInput['ritualPurpose'], custom?: string): string {
  switch (purpose) {
    case 'Sarva Karya Siddhi':
      return 'धर्मार्थकाममोक्ष-चतुर्विध-पुरुषार्थ-सिद्ध्यर्थं सर्वमनोरथ-सिद्धये';
    case 'Graha Shanti':
      return 'आदित्यदि-नवग्रह-देवतानां प्रसाद-प्राप्त्यर्थं सकलारिष्ट-निवृत्तिपूर्वकं शान्ति-पुष्टि-तुष्टि-प्राप्तये';
    case 'Dhan Lakshmi Prapti':
      return 'अष्टलक्ष्मी-प्राप्तये स्थिर-धन-धान्य-समृद्धि-व्यापारोत्तरोत्तर-वृद्ध्यर्थं';
    case 'Swasthya Labh':
      return 'आयुरारोग्यैश्वर्याभिवृद्ध्यर्थं सर्वव्याधि-दोष-निवारणार्थं';
    case 'Vivah Badha Nivaran':
      return 'शीघ्र-विवाह-प्रतिबन्धक-दोष-निवारणार्थं गुणवत्-जीवनसाथी-प्राप्त्यर्थं';
    case 'Santan Prapti':
      return 'सत्संतान-प्राप्त्यर्थं वंश-परम्परा-संरक्षणार्थं';
    case 'Pitru Shanti / Tarpan':
      return 'अस्मत्कुल-पितृणां अक्षय-तृप्ति-मुक्ति-प्राप्त्यर्थं';
    case 'Vrat Sankalp':
      return 'यथाविधि-व्रत-नियम-पालन-पूर्वकं श्री भगवत्प्रीत्यर्थं';
    case 'Custom':
      return custom ? custom : 'सकल-शुभ-फल-प्राप्तये';
    default:
      return 'सर्व-मनोरथ-सिद्धये';
  }
}
