/**
 * Parashari Planetary Avasthas & Strengths Engine (ग्रह अवस्था एवं बल गणना)
 *
 * Implements classical Brihat Parashara Hora Shastra (BPHS Ch. 45 & related chapters):
 * 1. बालादि अवस्था (Baladi Avastha: बाल, कुमार, युवा, वृद्ध, मृत) based on odd/even signs & degrees
 * 2. जाग्रतादि अवस्था (Jagradadi Avastha: जाग्रत, स्वप्न, सुषुप्ति) based on own/friendly/enemy signs
 * 3. दीप्तादि अवस्था (Deeptadi Avastha: दीप्त, स्वस्थ, मुदित, शान्त, दीन, विकल, खल, कोप, भीत)
 * 4. लज्जितादि अवस्था (Lajjitadi Avastha: लज्जित, गर्वित, क्षुधित, तृषित, मुदित, क्षोभित)
 * 5. शयनादि अवस्था (Shayanadi Avastha: 12 states from Parashari mathematical formula)
 * 6. विंशोपक बल (Vimshopaka Bala: 20-point scale across Shadvarga, Saptavarga, Dashavarga & Shodashavarga)
 * 7. इष्ट-कष्ट फल (Ishta-Kashta Phala: Uchcha Bala & Cheshta Bala geometric mean out of 60)
 */

import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import {
  ZODIAC_SIGNS,
  NAKSHATRAS,
  NATURAL_FRIENDSHIPS,
  normalizeDeg,
  getVedicGrahaHindiName
} from './astronomy.ts';
import { DEEP_EXALTATION_DEG } from './shadbalaEngine.ts';
import { getVargaSignIndex, VERIFIED_SHODASHAVARGA_DIVISIONS } from './vargaEngine.ts';

export interface BaladiAvastha {
  key: 'bala' | 'kumara' | 'yuva' | 'vriddha' | 'mrita';
  nameHindi: string;
  resultPercentage: number;
  resultHindi: string;
  isOddSign: boolean;
  degreeInSign: number;
}

export interface JagradadiAvastha {
  key: 'jagrat' | 'swapna' | 'sushupti';
  nameHindi: string;
  meaningHindi: string;
  resultPercentage: number;
  resultHindi: string;
}

export interface DeeptadiAvastha {
  key: 'deepta' | 'swastha' | 'mudita' | 'shanta' | 'deena' | 'vikala' | 'khala' | 'kopa' | 'bheeta';
  nameHindi: string;
  meaningHindi: string;
  resultHindi: string;
}

export interface LajjitadiAvastha {
  key: 'lajjita' | 'garvita' | 'kshudhita' | 'trishita' | 'mudita' | 'kshobhita' | 'prashanta';
  nameHindi: string;
  meaningHindi: string;
  resultHindi: string;
}

export interface ShayanadiAvastha {
  number: number; // 1 to 12
  key: string;
  nameHindi: string;
  meaningHindi: string;
  resultHindi: string;
}

export interface VimshopakaBala {
  shadvarga: number;      // out of 20
  saptavarga: number;     // out of 20
  dashavarga: number;     // out of 20
  shodashavarga: number;  // out of 20
  gradeHindi: string;     // अति उत्तम, उत्तम, मध्यम, हीन
  percentage: number;     // % of 20
}

export interface IshtaKashtaPhala {
  uchchaBala: number;   // 0 to 60
  cheshtaBala: number; // 0 to 60
  ishtaPhala: number;  // 0 to 60
  kashtaPhala: number; // 0 to 60
  dominanceHindi: string; // इष्ट फल प्रधान / कष्ट फल प्रधान / समतुल्य
}

export interface PlanetAvasthaAndBalaResult {
  planetId: string;
  nameHindi: string;
  signHindi: string;
  house: number;
  degFormatted: string;
  baladi: BaladiAvastha;
  jagradadi: JagradadiAvastha;
  deeptadi: DeeptadiAvastha;
  lajjitadi: LajjitadiAvastha;
  shayanadi: ShayanadiAvastha;
  vimshopaka: VimshopakaBala;
  ishtaKashta: IshtaKashtaPhala;
}

// 1. बालादि अवस्था (Baladi Avastha)
export function calculateBaladiAvastha(degInSign: number, signIndex: number): BaladiAvastha {
  const isOdd = signIndex % 2 === 0; // 0=Aries (odd), 1=Taurus (even), etc.
  const deg = Math.max(0, Math.min(30, degInSign));

  if (isOdd) {
    if (deg < 6) {
      return { key: 'bala', nameHindi: 'बाल', resultPercentage: 25, resultHindi: 'एक-चौथाई (25%) फल', isOddSign: true, degreeInSign: deg };
    } else if (deg < 12) {
      return { key: 'kumara', nameHindi: 'कुमार', resultPercentage: 50, resultHindi: 'आधा (50%) फल', isOddSign: true, degreeInSign: deg };
    } else if (deg < 18) {
      return { key: 'yuva', nameHindi: 'युवा', resultPercentage: 100, resultHindi: 'पूर्ण (100%) फल', isOddSign: true, degreeInSign: deg };
    } else if (deg < 24) {
      return { key: 'vriddha', nameHindi: 'वृद्ध', resultPercentage: 10, resultHindi: 'स्वल्प/अल्प (10%) फल', isOddSign: true, degreeInSign: deg };
    } else {
      return { key: 'mrita', nameHindi: 'मृत', resultPercentage: 0, resultHindi: 'शून्य (0%) फल', isOddSign: true, degreeInSign: deg };
    }
  } else {
    // Even Sign (सम राशि)
    if (deg < 6) {
      return { key: 'mrita', nameHindi: 'मृत', resultPercentage: 0, resultHindi: 'शून्य (0%) फल', isOddSign: false, degreeInSign: deg };
    } else if (deg < 12) {
      return { key: 'vriddha', nameHindi: 'वृद्ध', resultPercentage: 10, resultHindi: 'स्वल्प/अल्प (10%) फल', isOddSign: false, degreeInSign: deg };
    } else if (deg < 18) {
      return { key: 'yuva', nameHindi: 'युवा', resultPercentage: 100, resultHindi: 'पूर्ण (100%) फल', isOddSign: false, degreeInSign: deg };
    } else if (deg < 24) {
      return { key: 'kumara', nameHindi: 'कुमार', resultPercentage: 50, resultHindi: 'आधा (50%) फल', isOddSign: false, degreeInSign: deg };
    } else {
      return { key: 'bala', nameHindi: 'बाल', resultPercentage: 25, resultHindi: 'एक-चौथाई (25%) फल', isOddSign: false, degreeInSign: deg };
    }
  }
}

// 2. जाग्रतादि अवस्था (Jagradadi Avastha)
export function calculateJagradadiAvastha(dignity: PlanetPosition['dignity'] | string): JagradadiAvastha {
  if (dignity === 'Exalted' || dignity === 'Own' || dignity === 'Moolatrikona') {
    return {
      key: 'jagrat',
      nameHindi: 'जाग्रत',
      meaningHindi: 'चेतन / जाग्रतावस्था',
      resultPercentage: 100,
      resultHindi: 'पूर्ण शुभ फल (100%)'
    };
  } else if (dignity === 'Friend' || dignity === 'Friendly' || dignity === 'GreatFriend' || dignity === 'Neutral') {
    return {
      key: 'swapna',
      nameHindi: 'स्वप्न',
      meaningHindi: 'स्वप्नावस्था',
      resultPercentage: 50,
      resultHindi: 'मध्यम फल (50%)'
    };
  } else {
    return {
      key: 'sushupti',
      nameHindi: 'सुषुप्ति',
      meaningHindi: 'निद्रावस्था / सुषुप्ति',
      resultPercentage: 10,
      resultHindi: 'नगण्य/निष्फल (10%)'
    };
  }
}

// 3. दीप्तादि अवस्था (Deeptadi Avastha)
export function calculateDeeptadiAvastha(p: PlanetPosition): DeeptadiAvastha {
  if (p.isCombust && p.id !== 'sun' && p.id !== 'rahu' && p.id !== 'ketu') {
    return {
      key: 'vikala',
      nameHindi: 'विकल',
      meaningHindi: 'अस्त / व्यग्र',
      resultHindi: 'कष्ट व व्याकुलता, सामर्थ्य क्षीण'
    };
  }

  switch (p.dignity) {
    case 'Exalted':
      return {
        key: 'deepta',
        nameHindi: 'दीप्त',
        meaningHindi: 'परमोच्च / प्रदीप्त',
        resultHindi: 'सर्वोत्कृष्ट फल, यश, ऐश्वर्य व विजय'
      };
    case 'Moolatrikona':
    case 'Own':
      return {
        key: 'swastha',
        nameHindi: 'स्वस्थ',
        meaningHindi: 'स्वक्षेत्री / मूलत्रिकोण',
        resultHindi: 'सुख, स्वास्थ्य, स्थिरता व आत्मबल'
      };
    case 'Friend':
    case 'Friendly' as any:
    case 'GreatFriend' as any:
      return {
        key: 'mudita',
        nameHindi: 'मुदित',
        meaningHindi: 'हर्षित / मित्रक्षेत्री',
        resultHindi: 'संतुष्टि, मित्र-सुख, प्रसन्नता व समृद्धि'
      };
    case 'Neutral':
      return {
        key: 'deena',
        nameHindi: 'दीन',
        meaningHindi: 'समक्षेत्री / साधारण',
        resultHindi: 'सामान्य फल, परिश्रम साध्य'
      };
    case 'Enemy':
      return {
        key: 'khala',
        nameHindi: 'खल',
        meaningHindi: 'शत्रुक्षेत्री',
        resultHindi: 'विघ्न, अशांति, व्यर्थ भागदौड़'
      };
    case 'Debilitated':
      return {
        key: 'bheeta',
        nameHindi: 'भीत',
        meaningHindi: 'नीचस्थ / भयभीत',
        resultHindi: 'भय, मानसिक चिंता व कार्य हानि'
      };
    default:
      return {
        key: 'shanta',
        nameHindi: 'शान्त',
        meaningHindi: 'सौम्य / शुभ वर्ग',
        resultHindi: 'शांति व अनुकूल वातावरण'
      };
  }
}

// 4. लज्जितादि अवस्था (Lajjitadi Avastha - BPHS Ch. 45)
export function calculateLajjitadiAvastha(
  p: PlanetPosition,
  allPlanets: PlanetPosition[]
): LajjitadiAvastha {
  const sun = allPlanets.find(x => x.id === 'sun');
  const rahu = allPlanets.find(x => x.id === 'rahu');
  const ketu = allPlanets.find(x => x.id === 'ketu');
  const saturn = allPlanets.find(x => x.id === 'saturn');
  const mars = allPlanets.find(x => x.id === 'mars');
  const jupiter = allPlanets.find(x => x.id === 'jupiter');

  // Watery signs: Cancer (3), Scorpio (7), Pisces (11)
  const isWaterySign = p.signIndex === 3 || p.signIndex === 7 || p.signIndex === 11;

  // 1. लज्जित (Lajjita): 5th house and conjoined with Rahu/Ketu/Sun/Mars/Saturn
  if (p.house === 5) {
    const hasMaleficIn5th = allPlanets.some(
      o => o.house === 5 && (o.id === 'rahu' || o.id === 'ketu' || o.id === 'sun' || o.id === 'mars' || o.id === 'saturn') && o.id !== p.id
    );
    if (hasMaleficIn5th) {
      return {
        key: 'lajjita',
        nameHindi: 'लज्जित',
        meaningHindi: 'लज्जाशील / संकोची',
        resultHindi: 'संतान व विद्या सम्बन्धी चिंता, संकोच'
      };
    }
  }

  // 2. गर्वित (Garvita): Exalted or Moolatrikona
  if (p.dignity === 'Exalted' || p.dignity === 'Moolatrikona') {
    return {
      key: 'garvita',
      nameHindi: 'गर्वित',
      meaningHindi: 'तेजस्वी / अभिमानी',
      resultHindi: 'गौरव, प्रतिष्ठा, उच्च पद व प्रभाव'
    };
  }

  // 3. क्षोभित (Kshobhita): Conjoined with Sun and in enemy association
  if (sun && p.id !== 'sun' && p.house === sun.house && p.dignity === 'Enemy') {
    return {
      key: 'kshobhita',
      nameHindi: 'क्षोभित',
      meaningHindi: 'व्यथित / उद्विग्न',
      resultHindi: 'चित्त में अशांति, मानसिक द्वन्द्व'
    };
  }

  // 4. तृषित (Trishita): Watery sign & aspected/conjoined with enemy without Jupiter
  if (isWaterySign && p.dignity === 'Enemy') {
    const jupiterWith = jupiter && jupiter.house === p.house;
    if (!jupiterWith) {
      return {
        key: 'trishita',
        nameHindi: 'तृषित',
        meaningHindi: 'पिपासायुक्त / तृष्णावान',
        resultHindi: 'असंतोष, निरंतर अभिलाषा, मानसिक प्यास'
      };
    }
  }

  // 5. क्षुधित (Kshudhita): In enemy sign or with Saturn/Mars
  if (p.dignity === 'Enemy') {
    return {
      key: 'kshudhita',
      nameHindi: 'क्षुधित',
      meaningHindi: 'अतृप्त / क्षुधाग्रस्त',
      resultHindi: 'आर्थिक व व्यावहारिक संघर्ष, असंतोष'
    };
  }

  // 6. मुदित (Mudita): In friendly sign or with Jupiter
  if (p.dignity === 'Friend' || (jupiter && jupiter.house === p.house)) {
    return {
      key: 'mudita',
      nameHindi: 'मुदित',
      meaningHindi: 'हर्षित / प्रसन्न',
      resultHindi: 'सुख, सौभाग्य, प्रसन्नता व अनुकूलता'
    };
  }

  return {
    key: 'prashanta',
    nameHindi: 'प्रशान्त',
    meaningHindi: 'संतुलित / सामान्य',
    resultHindi: 'संतुलित एवं सहज फल'
  };
}

// 5. शयनादि अवस्था (Shayanadi 12 Avasthas - Classical Parashara formula)
const SHAYANADI_LIST = [
  { key: 'shayana', nameHindi: 'शयन', meaningHindi: 'विश्राम / शयनावस्था', resultHindi: 'आलस्य, विश्रामप्रियता, मंद गति' },
  { key: 'upaveshana', nameHindi: 'उपवेशन', meaningHindi: 'आसीन / प्रतिष्ठित', resultHindi: 'सम्मान, अधिकार, स्थिर बुद्धि' },
  { key: 'netrapani', nameHindi: 'नेत्रपाणि', meaningHindi: 'चिन्तनशील / दृष्टिवान', resultHindi: 'गहन विचार, सावधानी, दूरदर्शिता' },
  { key: 'prakashana', nameHindi: 'प्रकाशन', meaningHindi: 'प्रकाशमान / तेजस्वी', resultHindi: 'सर्वत्र यश, प्रसिद्धि, प्रभाव वृद्धि' },
  { key: 'gamaneccha', nameHindi: 'गमनेच्छा', meaningHindi: 'भ्रमणोत्सुक', resultHindi: 'परिवर्तनशीलता, यात्रा की अभिलाषा' },
  { key: 'gamana', nameHindi: 'गमन', meaningHindi: 'गतिशील / यात्रारत', resultHindi: 'प्रवास, गतिशीलता, कर्मण्यता' },
  { key: 'sabha', nameHindi: 'सभा', meaningHindi: 'सभा-विभूषण / वक्ता', resultHindi: 'विद्वत्ता, सभा में आदर, नेतृत्व' },
  { key: 'aagama', nameHindi: 'आगम', meaningHindi: 'आगमन / प्राप्ति', resultHindi: 'धन लाभ, मित्रों का आगमन, सुख' },
  { key: 'bhojana', nameHindi: 'भोजन', meaningHindi: 'भोगवान / तृप्त', resultHindi: 'उत्तम भोजन, सुख-साधन, पारिवारिक आनंद' },
  { key: 'nrityalipsa', nameHindi: 'नृत्यलिप्सा', meaningHindi: 'कलाप्रिय / उत्साही', resultHindi: 'कला, संगीत, आमोद-प्रमोद में रुचि' },
  { key: 'kautuka', nameHindi: 'कौतुक', meaningHindi: 'जिज्ञासु / कौतुकी', resultHindi: 'कौतूहल, उत्साह, नवीन कार्य प्रवृत्ति' },
  { key: 'nidra', nameHindi: 'निद्रा', meaningHindi: 'प्रमत्त / निद्रामग्न', resultHindi: 'प्रमाद, असावधानी, अवसर गँवाना' }
] as const;

export function calculateShayanadiAvastha(
  p: PlanetPosition,
  allPlanets: PlanetPosition[],
  ascendant: HouseCusp,
  birthUtc: Date,
  sunriseUtc?: Date
): ShayanadiAvastha {
  const planetNumbers: Record<string, number> = {
    sun: 1, moon: 2, mars: 3, mercury: 4, jupiter: 5, venus: 6, saturn: 7, rahu: 8, ketu: 9
  };
  const P = planetNumbers[p.id.toLowerCase()] || 1;

  // Planet Nakshatra (1-27)
  const Np = Math.floor(p.longitude / (360 / 27)) + 1;

  // Navamsha (1-9)
  const degInSign = p.longitude % 30;
  const NavP = Math.floor(degInSign / (30 / 9)) + 1;

  // Janma Nakshatra (Moon's Nakshatra, 1-27)
  const moon = allPlanets.find(x => x.id === 'moon');
  const Nmoon = moon ? Math.floor(moon.longitude / (360 / 27)) + 1 : 1;

  // Ghati of birth from sunrise (1-60)
  let G = 15; // default mid-day
  if (sunriseUtc) {
    const diffMs = Math.max(0, birthUtc.getTime() - sunriseUtc.getTime());
    G = Math.floor((diffMs / (24 * 3600 * 1000)) * 60) + 1;
  } else {
    // estimate from UTC hours
    const localHour = (birthUtc.getUTCHours() + 5.5) % 24;
    G = Math.floor(((localHour >= 6 ? localHour - 6 : localHour + 18) / 24) * 60) + 1;
  }
  G = Math.max(1, Math.min(60, G));

  // Lagna sign number (1-12)
  const L = ascendant.signIndex + 1;

  // Classical formula: (P * Np * NavP + Nmoon + G + L) % 12
  const rawVal = (P * Np * NavP + Nmoon + G + L) % 12;
  const index = rawVal === 0 ? 12 : rawVal;

  const item = SHAYANADI_LIST[index - 1] || SHAYANADI_LIST[0];
  return {
    number: index,
    key: item.key,
    nameHindi: item.nameHindi,
    meaningHindi: item.meaningHindi,
    resultHindi: item.resultHindi
  };
}

// 6. विंशोपक बल (Vimshopaka Bala - Classical 20-Point System across Vargas)
export function calculateVimshopakaBala(p: PlanetPosition): VimshopakaBala {
  // Point values in BPHS for relationship in each varga
  const getDignityMultiplier = (vargaSign: number): number => {
    const signLord = ZODIAC_SIGNS[vargaSign].lord.toLowerCase();
    const planetId = p.id.toLowerCase();
    if (signLord === planetId) return 0.85; // Own sign
    if (vargaSign === p.signIndex && p.dignity === 'Exalted') return 1.0;
    if (vargaSign === p.signIndex && p.dignity === 'Moolatrikona') return 0.95;
    if (p.dignity === 'Debilitated') return 0.1;

    const rel = NATURAL_FRIENDSHIPS[planetId];
    if (!rel) return 0.5;
    if (rel.friends.map(f => f.toLowerCase()).includes(signLord)) return 0.75;
    if (rel.enemies.map(e => e.toLowerCase()).includes(signLord)) return 0.30;
    return 0.55; // Neutral
  };

  // 1. Shadvarga (D1=6, D2=2, D3=4, D9=5, D12=2, D30=1 -> Total 20)
  const d1Sign = p.signIndex;
  const d2Sign = getVargaSignIndex(p.longitude, 2);
  const d3Sign = getVargaSignIndex(p.longitude, 3);
  const d9Sign = getVargaSignIndex(p.longitude, 9);
  const d12Sign = getVargaSignIndex(p.longitude, 12);
  const d30Sign = getVargaSignIndex(p.longitude, 30);

  const shadvargaScore =
    6 * getDignityMultiplier(d1Sign) +
    2 * getDignityMultiplier(d2Sign) +
    4 * getDignityMultiplier(d3Sign) +
    5 * getDignityMultiplier(d9Sign) +
    2 * getDignityMultiplier(d12Sign) +
    1 * getDignityMultiplier(d30Sign);

  // 2. Saptavarga (D1=5, D2=2, D3=3, D7=2.5, D9=4.5, D12=2, D30=1 -> Total 20)
  const d7Sign = getVargaSignIndex(p.longitude, 7);
  const saptavargaScore =
    5 * getDignityMultiplier(d1Sign) +
    2 * getDignityMultiplier(d2Sign) +
    3 * getDignityMultiplier(d3Sign) +
    2.5 * getDignityMultiplier(d7Sign) +
    4.5 * getDignityMultiplier(d9Sign) +
    2 * getDignityMultiplier(d12Sign) +
    1 * getDignityMultiplier(d30Sign);

  // 3. Dashavarga (D1=3, D2=1.5, D3=1.5, D7=1.5, D9=1.5, D10=1.5, D12=1.5, D16=1.5, D30=1.5, D60=5 -> Total 20)
  const d10Sign = getVargaSignIndex(p.longitude, 10);
  const d16Sign = getVargaSignIndex(p.longitude, 16);
  const d60Sign = getVargaSignIndex(p.longitude, 60);

  const dashavargaScore =
    3 * getDignityMultiplier(d1Sign) +
    1.5 * getDignityMultiplier(d2Sign) +
    1.5 * getDignityMultiplier(d3Sign) +
    1.5 * getDignityMultiplier(d7Sign) +
    1.5 * getDignityMultiplier(d9Sign) +
    1.5 * getDignityMultiplier(d10Sign) +
    1.5 * getDignityMultiplier(d12Sign) +
    1.5 * getDignityMultiplier(d16Sign) +
    1.5 * getDignityMultiplier(d30Sign) +
    5 * getDignityMultiplier(d60Sign);

  // 4. Shodashavarga (BPHS Ch. 7, 16 vargas -> Total 20)
  const weights: Record<number, number> = {
    1: 3.5, 2: 1.0, 3: 1.0, 4: 0.5, 7: 0.5, 9: 3.0, 10: 0.5, 12: 0.5,
    16: 2.0, 20: 0.5, 24: 0.5, 27: 0.5, 30: 1.0, 40: 0.5, 45: 0.5, 60: 4.0
  };

  let shodashavargaScore = 0;
  for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
    const vSign = getVargaSignIndex(p.longitude, div);
    const w = weights[div] || 0.5;
    shodashavargaScore += w * getDignityMultiplier(vSign);
  }

  const roundedShodasha = Math.round(shodashavargaScore * 100) / 100;
  const gradeHindi =
    roundedShodasha >= 15 ? 'अति उत्तम' :
    roundedShodasha >= 10 ? 'उत्तम' :
    roundedShodasha >= 5 ? 'मध्यम' : 'हीन';

  return {
    shadvarga: Math.round(shadvargaScore * 100) / 100,
    saptavarga: Math.round(saptavargaScore * 100) / 100,
    dashavarga: Math.round(dashavargaScore * 100) / 100,
    shodashavarga: roundedShodasha,
    gradeHindi,
    percentage: Math.round((roundedShodasha / 20) * 100)
  };
}

// 7. इष्ट फल एवं कष्ट फल (Ishta-Kashta Phala - BPHS)
export function calculateIshtaKashtaPhala(p: PlanetPosition, allPlanets: PlanetPosition[]): IshtaKashtaPhala {
  const planetId = p.id.toLowerCase();

  // 1. Uchcha Bala (0 to 60)
  // Deep Exaltation point (DEEP_EXALTATION_DEG)
  const deepExaltDeg = DEEP_EXALTATION_DEG[planetId] ?? 0;
  const deepDebilDeg = normalizeDeg(deepExaltDeg + 180);

  // Distance from Deep Debilitation point
  let diff = normalizeDeg(p.longitude - deepDebilDeg);
  if (diff > 180) diff = 360 - diff;
  const uchchaBala = Math.max(0, Math.min(60, diff / 3));

  // 2. Cheshta Bala (0 to 60)
  let cheshtaBala = 30; // default for luminaries
  if (planetId === 'sun') {
    // Sun Cheshta Bala is Ayana Bala (from 0 Aries to 180 Libra)
    cheshtaBala = Math.max(10, Math.min(55, 30 + Math.sin((p.longitude * Math.PI) / 180) * 25));
  } else if (planetId === 'moon') {
    // Moon Cheshta Bala is Paksha Bala
    const sun = allPlanets.find(x => x.id === 'sun');
    if (sun) {
      const moonElong = normalizeDeg(p.longitude - sun.longitude);
      const pakshaFrac = moonElong <= 180 ? moonElong / 180 : (360 - moonElong) / 180;
      cheshtaBala = Math.max(5, Math.min(60, pakshaFrac * 60));
    }
  } else if (p.isRetrograde) {
    cheshtaBala = 60; // Classical rule: retrograde planet has full 60 Cheshta Bala
  } else if (p.speed !== undefined) {
    // Direct planet: based on speed vs average speed
    const avgSpeeds: Record<string, number> = {
      mars: 0.524, mercury: 1.383, jupiter: 0.083, venus: 1.200, saturn: 0.033
    };
    const avg = avgSpeeds[planetId] || 1.0;
    const speedRatio = Math.max(0.1, Math.min(2.0, Math.abs(p.speed) / avg));
    cheshtaBala = Math.max(10, Math.min(50, speedRatio * 30));
  }

  // 3. Classical BPHS formulas:
  // Ishta Phala = sqrt(Uchcha Bala * Cheshta Bala)
  // Kashta Phala = sqrt((60 - Uchcha Bala) * (60 - Cheshta Bala))
  const ishta = Math.sqrt(uchchaBala * cheshtaBala);
  const kashta = Math.sqrt((60 - uchchaBala) * (60 - cheshtaBala));

  const ishtaRounded = Math.round(ishta * 10) / 10;
  const kashtaRounded = Math.round(kashta * 10) / 10;

  const dominanceHindi =
    ishtaRounded > kashtaRounded + 5 ? 'इष्ट फल प्रधान (शुभकारी)' :
    kashtaRounded > ishtaRounded + 5 ? 'कष्ट फल प्रधान (सावधानी)' :
    'समतुल्य (मिश्रित फल)';

  return {
    uchchaBala: Math.round(uchchaBala * 10) / 10,
    cheshtaBala: Math.round(cheshtaBala * 10) / 10,
    ishtaPhala: ishtaRounded,
    kashtaPhala: kashtaRounded,
    dominanceHindi
  };
}

// Master calculation function for all 9 planets
export function calculateAllPlanetaryAvasthasAndBala(
  planets: PlanetPosition[],
  houses: HouseCusp[],
  ascendant: HouseCusp,
  birthUtc: Date,
  sunriseUtc?: Date
): PlanetAvasthaAndBalaResult[] {
  return planets.map(p => {
    const degInSign = p.longitude % 30;

    const baladi = calculateBaladiAvastha(degInSign, p.signIndex);
    const jagradadi = calculateJagradadiAvastha(p.dignity);
    const deeptadi = calculateDeeptadiAvastha(p);
    const lajjitadi = calculateLajjitadiAvastha(p, planets);
    const shayanadi = calculateShayanadiAvastha(p, planets, ascendant, birthUtc, sunriseUtc);
    const vimshopaka = calculateVimshopakaBala(p);
    const ishtaKashta = calculateIshtaKashtaPhala(p, planets);

    return {
      planetId: p.id,
      nameHindi: getVedicGrahaHindiName(p.id, p.hindiName),
      signHindi: p.signHindiName,
      house: p.house,
      degFormatted: p.degFormatted,
      baladi,
      jagradadi,
      deeptadi,
      lajjitadi,
      shayanadi,
      vimshopaka,
      ishtaKashta
    };
  });
}
