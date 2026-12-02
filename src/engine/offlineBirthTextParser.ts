/**
 * Deterministic, offline-only birth details parser & location resolver.
 *
 * Capabilities:
 * 1. Order-independent parsing: Recognizes Name, Date, Time, and Place pasted in ANY order
 *    (both labeled and unlabeled lines).
 * 2. Multilingual & Hinglish disambiguation: Distinguishes person names vs locations across
 *    Hindi (Devanagari), English, and Hinglish without ever swapping Name and Place.
 * 3. Strict DD/MM/YYYY & 24-hour dot/colon time parsing:
 *    - "15/01/2006" -> 2006-01-15 (DD/MM/YYYY: 15 January 2006)
 *    - "14.00" -> 14:00 (2:00 PM)
 *    - Supports DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, word months, AM/PM, and Hindi time markers.
 * 4. State vs City differentiation:
 *    - Recognizes when an input is only a State/UT or Country (e.g., "उत्तराखंड", "Uttarakhand")
 *      and NEVER auto-selects Rishikesh or any random city. Instead, marks place resolution as
 *      `state_only` and returns all cities/districts of that state from the Offline Database
 *      for user selection.
 *    - Marks multi-state duplicate district names (e.g., "Hamirpur", "Pratapgarh", "Aurangabad",
 *      "Bilaspur") without state disambiguation as `ambiguous` so the user can choose the right city.
 */

import {
  queryLocations,
  getIndianStatesList,
  normalizeLocationSearchToken
} from './locationDatabase.ts';
import type { CityLocation } from './citiesData.ts';

export type OfflinePlaceResolutionStatus =
  | 'exact_city'
  | 'state_only'
  | 'ambiguous'
  | 'not_found';

export interface OfflinePlaceResolution {
  status: OfflinePlaceResolutionStatus;
  rawPlace: string;
  matchedCity?: CityLocation;
  candidateCities: CityLocation[];
  matchedState?: string;
  matchedStateHindi?: string;
  message?: string;
}

export interface ParsedBirthText {
  name?: string;
  date?: string; // ISO YYYY-MM-DD
  dateDisplay?: string; // DD/MM/YYYY
  time?: string; // HH:mm (or HH:mm:ss if non-zero seconds)
  place?: string;
  gender?: 'पुरुष' | 'स्त्री' | 'अन्य';
  /** Explicit text is authoritative; name associations are suggestions, never a confirmed identity. */
  genderSource?: 'explicit' | 'name_suggestion' | 'unknown';
  placeResolution?: OfflinePlaceResolution;
  isFullyVerified?: boolean;
  warnings: string[];
}

/** Preserve Hindi/English words, but normalize numeric fields to ASCII 0-9. */
export const toAsciiDigits = (s: string): string =>
  s.replace(/[०-९੦-੯٠-٩۰-۹０-９]/g, c => {
    const code = c.charCodeAt(0);
    const zero = code >= 0x0966 && code <= 0x096F ? 0x0966
      : code >= 0x0A66 && code <= 0x0A6F ? 0x0A66
      : code >= 0x0660 && code <= 0x0669 ? 0x0660
      : code >= 0x06F0 && code <= 0x06F9 ? 0x06F0 : 0xFF10;
    return String(code - zero);
  });

const MONTHS_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  जनवरी: 1,
  feb: 2,
  february: 2,
  फरवरी: 2,
  फ़रवरी: 2,
  mar: 3,
  march: 3,
  मार्च: 3,
  apr: 4,
  april: 4,
  अप्रैल: 4,
  may: 5,
  मई: 5,
  jun: 6,
  june: 6,
  जून: 6,
  jul: 7,
  july: 7,
  जुलाई: 7,
  aug: 8,
  august: 8,
  अगस्त: 8,
  sep: 9,
  sept: 9,
  september: 9,
  सितम्बर: 9,
  सितंबर: 9,
  oct: 10,
  october: 10,
  अक्टूबर: 10,
  अक्तूबर: 10,
  nov: 11,
  november: 11,
  नवम्बर: 11,
  नवंबर: 11,
  dec: 12,
  december: 12,
  दिसम्बर: 12,
  दिसंबर: 12
};

/**
 * State aliases (Hindi, English, Hinglish, and common abbreviations) mapped to canonical English state name.
 * Note: Single-city UTs like Delhi and Chandigarh are intentionally treated as cities so "Delhi" / "Chandigarh"
 * can resolve directly to their city coordinates, whereas multi-district states must never auto-pick a random city.
 */
const STATE_ONLY_ALIASES: Record<string, { stateEn: string; stateHi: string }> = {
  uttarakhand: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  uttrakhand: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  uttaranchal: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  उत्तराखंड: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  उत्तराखण्ड: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  उत्तरांचल: { stateEn: 'Uttarakhand', stateHi: 'उत्तराखंड' },
  uttarpradesh: { stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  उत्तरप्रदेश: { stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  यूपी: { stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  up: { stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  madhyapradesh: { stateEn: 'Madhya Pradesh', stateHi: 'मध्य प्रदेश' },
  मध्यप्रदेश: { stateEn: 'Madhya Pradesh', stateHi: 'मध्य प्रदेश' },
  एमपी: { stateEn: 'Madhya Pradesh', stateHi: 'मध्य प्रदेश' },
  mp: { stateEn: 'Madhya Pradesh', stateHi: 'मध्य प्रदेश' },
  himachalpradesh: { stateEn: 'Himachal Pradesh', stateHi: 'हिमाचल प्रदेश' },
  himachal: { stateEn: 'Himachal Pradesh', stateHi: 'हिमाचल प्रदेश' },
  हिमाचलप्रदेश: { stateEn: 'Himachal Pradesh', stateHi: 'हिमाचल प्रदेश' },
  हिमाचल: { stateEn: 'Himachal Pradesh', stateHi: 'हिमाचल प्रदेश' },
  hp: { stateEn: 'Himachal Pradesh', stateHi: 'हिमाचल प्रदेश' },
  rajasthan: { stateEn: 'Rajasthan', stateHi: 'राजस्थान' },
  rajshthan: { stateEn: 'Rajasthan', stateHi: 'राजस्थान' },
  राजस्थान: { stateEn: 'Rajasthan', stateHi: 'राजस्थान' },
  rj: { stateEn: 'Rajasthan', stateHi: 'राजस्थान' },
  bihar: { stateEn: 'Bihar', stateHi: 'बिहार' },
  बिहार: { stateEn: 'Bihar', stateHi: 'बिहार' },
  haryana: { stateEn: 'Haryana', stateHi: 'हरियाणा' },
  hariyana: { stateEn: 'Haryana', stateHi: 'हरियाणा' },
  हरियाणा: { stateEn: 'Haryana', stateHi: 'हरियाणा' },
  hr: { stateEn: 'Haryana', stateHi: 'हरियाणा' },
  punjab: { stateEn: 'Punjab', stateHi: 'पंजाब' },
  panjab: { stateEn: 'Punjab', stateHi: 'पंजाब' },
  पंजाब: { stateEn: 'Punjab', stateHi: 'पंजाब' },
  pb: { stateEn: 'Punjab', stateHi: 'पंजाब' },
  gujarat: { stateEn: 'Gujarat', stateHi: 'गुजरात' },
  gujrat: { stateEn: 'Gujarat', stateHi: 'गुजरात' },
  गुजरात: { stateEn: 'Gujarat', stateHi: 'गुजरात' },
  gj: { stateEn: 'Gujarat', stateHi: 'गुजरात' },
  maharashtra: { stateEn: 'Maharashtra', stateHi: 'महाराष्ट्र' },
  महाराष्ट्र: { stateEn: 'Maharashtra', stateHi: 'महाराष्ट्र' },
  mh: { stateEn: 'Maharashtra', stateHi: 'महाराष्ट्र' },
  karnataka: { stateEn: 'Karnataka', stateHi: 'कर्नाटक' },
  कर्नाटक: { stateEn: 'Karnataka', stateHi: 'कर्नाटक' },
  tamilnadu: { stateEn: 'Tamil Nadu', stateHi: 'तमिलनाडु' },
  तमिलनाडु: { stateEn: 'Tamil Nadu', stateHi: 'तमिलनाडु' },
  kerala: { stateEn: 'Kerala', stateHi: 'केरल' },
  केरल: { stateEn: 'Kerala', stateHi: 'केरल' },
  westbengal: { stateEn: 'West Bengal', stateHi: 'पश्चिम बंगाल' },
  bengal: { stateEn: 'West Bengal', stateHi: 'पश्चिम बंगाल' },
  पश्चिमबंगाल: { stateEn: 'West Bengal', stateHi: 'पश्चिम बंगाल' },
  बंगाल: { stateEn: 'West Bengal', stateHi: 'पश्चिम बंगाल' },
  wb: { stateEn: 'West Bengal', stateHi: 'पश्चिम बंगाल' },
  assam: { stateEn: 'Assam', stateHi: 'असम' },
  असम: { stateEn: 'Assam', stateHi: 'असम' },
  आसाम: { stateEn: 'Assam', stateHi: 'असम' },
  odisha: { stateEn: 'Odisha', stateHi: 'ओडिशा' },
  orissa: { stateEn: 'Odisha', stateHi: 'ओडिशा' },
  ओडिशा: { stateEn: 'Odisha', stateHi: 'ओडिशा' },
  उड़ीसा: { stateEn: 'Odisha', stateHi: 'ओडिशा' },
  chhattisgarh: { stateEn: 'Chhattisgarh', stateHi: 'छत्तीसगढ़' },
  chhatisgarh: { stateEn: 'Chhattisgarh', stateHi: 'छत्तीसगढ़' },
  छत्तीसगढ़: { stateEn: 'Chhattisgarh', stateHi: 'छत्तीसगढ़' },
  cg: { stateEn: 'Chhattisgarh', stateHi: 'छत्तीसगढ़' },
  jharkhand: { stateEn: 'Jharkhand', stateHi: 'झारखंड' },
  झारखंड: { stateEn: 'Jharkhand', stateHi: 'झारखंड' },
  झारखण्ड: { stateEn: 'Jharkhand', stateHi: 'झारखंड' },
  jh: { stateEn: 'Jharkhand', stateHi: 'झारखंड' },
  telangana: { stateEn: 'Telangana', stateHi: 'तेलंगाना' },
  तेलंगाना: { stateEn: 'Telangana', stateHi: 'तेलंगाना' },
  andhrapradesh: { stateEn: 'Andhra Pradesh', stateHi: 'आंध्र प्रदेश' },
  आंध्रप्रदेश: { stateEn: 'Andhra Pradesh', stateHi: 'आंध्र प्रदेश' },
  jammuandkashmir: { stateEn: 'Jammu and Kashmir', stateHi: 'जम्मू और कश्मीर' },
  jammukashmir: { stateEn: 'Jammu and Kashmir', stateHi: 'जम्मू और कश्मीर' },
  जम्मूकश्मीर: { stateEn: 'Jammu and Kashmir', stateHi: 'जम्मू और कश्मीर' },
  जम्मूऔरकश्मीर: { stateEn: 'Jammu and Kashmir', stateHi: 'जम्मू और कश्मीर' },
  ladakh: { stateEn: 'Ladakh', stateHi: 'लद्दाख' },
  लद्दाख: { stateEn: 'Ladakh', stateHi: 'लद्दाख' },
  goa: { stateEn: 'Goa', stateHi: 'गोवा' },
  गोवा: { stateEn: 'Goa', stateHi: 'गोवा' },
  sikkim: { stateEn: 'Sikkim', stateHi: 'सिक्किम' },
  सिक्किम: { stateEn: 'Sikkim', stateHi: 'सिक्किम' },
  tripura: { stateEn: 'Tripura', stateHi: 'त्रिपुरा' },
  त्रिपुरा: { stateEn: 'Tripura', stateHi: 'त्रिपुरा' },
  meghalaya: { stateEn: 'Meghalaya', stateHi: 'मेघालय' },
  मेघालय: { stateEn: 'Meghalaya', stateHi: 'मेघालय' },
  manipur: { stateEn: 'Manipur', stateHi: 'मणिपुर' },
  मणिपुर: { stateEn: 'Manipur', stateHi: 'मणिपुर' },
  mizoram: { stateEn: 'Mizoram', stateHi: 'मिजोरम' },
  मिजोरम: { stateEn: 'Mizoram', stateHi: 'मिजोरम' },
  nagaland: { stateEn: 'Nagaland', stateHi: 'नागालैंड' },
  नागालैंड: { stateEn: 'Nagaland', stateHi: 'नागालैंड' },
  arunachalpradesh: { stateEn: 'Arunachal Pradesh', stateHi: 'अरुणाचल प्रदेश' },
  अरुणाचलप्रदेश: { stateEn: 'Arunachal Pradesh', stateHi: 'अरुणाचल प्रदेश' }
};

/**
 * Common Hinglish / alternate spellings of cities mapped to their canonical query name
 */
const HINGLISH_CITY_ALIASES: Record<string, string> = {
  utrkashi: 'Uttarkashi',
  uttarkasi: 'Uttarkashi',
  utarkashi: 'Uttarkashi',
  उत्तरकासी: 'उत्तरकाशी',
  hrishikesh: 'Rishikesh',
  risikesh: 'Rishikesh',
  rishikes: 'Rishikesh',
  ऋषीकेश: 'ऋषिकेश',
  रिषिकेश: 'ऋषिकेश',
  रीषिकेश: 'ऋषिकेश',
  dehradoon: 'Dehradun',
  dehradun: 'Dehradun',
  dheradun: 'Dehradun',
  दहरादून: 'देहरादून',
  hardwar: 'Haridwar',
  haridwaar: 'Haridwar',
  हरीद्वार: 'हरिद्वार',
  haldwani: 'Haldwani',
  haldvani: 'Haldwani',
  nanital: 'Nainital',
  nainitaal: 'Nainital',
  pauri: 'Pauri Garhwal',
  पौड़ी: 'पौड़ी गढ़वाल',
  पौडी: 'पौड़ी गढ़वाल',
  tehri: 'Tehri Garhwal',
  newtehri: 'Tehri Garhwal',
  टिहरी: 'टिहरी गढ़वाल',
  नईटिहरी: 'टिहरी गढ़वाल',
  rudrapryag: 'Rudraprayag',
  devpryag: 'Devprayag',
  karnpryag: 'Karnaprayag',
  vishnupryag: 'Vishnuprayag',
  nandpryag: 'Nandaprayag',
  pithoragad: 'Pithoragarh',
  almora: 'Almora',
  अल्मोडा: 'अल्मोड़ा',
  chamoli: 'Chamoli',
  gopeshwar: 'Chamoli',
  गोपेश्वर: 'चमोली',
  kotdwaar: 'Kotdwar',
  roorki: 'Roorkee',
  rurki: 'Roorkee',
  kashipur: 'Kashipur',
  rudrapur: 'Udham Singh Nagar',
  रुद्रपुर: 'उधम सिंह नगर',
  banaras: 'Varanasi',
  benaras: 'Varanasi',
  kashi: 'Varanasi',
  बनारस: 'वाराणसी',
  काशी: 'वाराणसी',
  allahabad: 'Prayagraj',
  prayag: 'Prayagraj',
  इलाहाबाद: 'प्रयागराज',
  प्रयाग: 'प्रयागराज',
  gurgaon: 'Gurugram',
  गुड़गांव: 'गुरुग्राम',
  गुड़गाँव: 'गुरुग्राम',
  dilli: 'New Delhi',
  newdelhi: 'New Delhi',
  delhi: 'New Delhi',
  दिल्ली: 'नई दिल्ली',
  नईदिल्ली: 'नई दिल्ली',
  bombay: 'Mumbai',
  bambai: 'Mumbai',
  बम्बई: 'मुंबई',
  मुम्बई: 'मुंबई',
  bangalore: 'Bengaluru',
  बैंगलोर: 'बेंगलुरु',
  बंगलौर: 'बेंगलुरु',
  calcutta: 'Kolkata',
  कलकत्ता: 'कोलकाता',
  madras: 'Chennai',
  मद्रास: 'चेन्नई',
  poona: 'Pune',
  पूना: 'पुणे',
  कानपूर: 'कानपुर',
  लखनउ: 'लखनऊ',
  अयोध्याधाम: 'अयोध्या',
  वृंदावन: 'वृन्दावन'
};

/**
 * Common human titles, surnames, and given names in Hindi, English, and Hinglish
 * used to ensure a Person Name is never mistaken for a Place (and vice versa).
 */
const HUMAN_TITLES_SET = new Set([
  'mr', 'mrs', 'ms', 'miss', 'shri', 'sri', 'smt', 'km', 'kumari', 'pt', 'pandit',
  'acharya', 'jyotishacharya', 'dr', 'prof', 'master', 'baby', 'chiranjeevi', 'sou',
  'श्री', 'श्रीमती', 'कुमारी', 'कु', 'पं', 'पंडित', 'आचार्य', 'ज्योतिषाचार्य', 'डॉ',
  'मास्टर', 'बेबी', 'चिरंजीवी', 'सौ', 'वर', 'वधू', 'जातक'
]);

const HUMAN_SURNAMES_SET = new Set([
  // Uttarakhand / Himalayan surnames
  'bahuguna', 'बहुगुणा', 'sharma', 'शर्मा', 'verma', 'varma', 'वर्मा', 'mishra', 'misra', 'मिश्रा', 'मिश्र',
  'tiwari', 'tewari', 'तिवारी', 'pandey', 'pande', 'पाण्डेय', 'पांडेय', 'पांडे', 'joshi', 'जोशी',
  'pant', 'पंत', 'bhatt', 'bhat', 'भट्ट', 'rawat', 'रावत', 'negi', 'नेगी', 'bisht', 'bist', 'बिष्ट',
  'bhandari', 'भण्डारी', 'भंडारी', 'nautiyal', 'नौटियाल', 'semwal', 'सेमवाल', 'uniyal', 'उनियाल',
  'dangwal', 'डंगवाल', 'kandwal', 'कंडवाल', 'thapliyal', 'थपलियाल', 'dimri', 'डिडवानिया', 'डिम्हरी', 'डिमरी',
  'chamoli', 'gairola', 'गैरोला', 'painuli', 'पैन्यूली', 'badoni', 'बडोनी', 'raturi', 'रतूड़ी',
  'ghildiyal', 'घिल्डियाल', 'kukreti', 'कुकरेती', 'mamgain', 'ममगाईं', 'dobhal', 'डोभाल',
  'pokhriyal', 'पोखरियाल', 'khanduri', 'खंडूड़ी', 'खंडूरी', 'aswal', 'असवाल', 'gusain', 'गुसाईं',
  'panwar', 'पंवार', 'पँवार', 'chauhan', 'चौहान', 'rana', 'राणा', 'thakur', 'ठाकुर', 'sajwan', 'सजवाण',
  'pundir', 'पुंडीर', 'khati', 'खाती', 'mehra', 'मेहरा', 'bora', 'बोरा', 'karki', 'कार्की',
  'upreti', 'उप्रेती', 'pande', 'पाण्डे', 'belwal', 'बेलवाल', 'chhimwal', 'छिमवाल',
  // Pan-Indian surnames & middle names
  'singh', 'सिंह', 'kumar', 'कुमार', 'kumari', 'कुमारी', 'rani', 'रानी', 'devi', 'देवी',
  'prasad', 'प्रसाद', 'lal', 'लाल', 'ram', 'राम', 'nath', 'नाथ', 'das', 'dass', 'दास',
  'gupta', 'गुप्ता', 'गुप्त', 'agarwal', 'agrawal', 'aggarwal', 'अग्रवाल', 'garg', 'गर्ग',
  'goyal', 'goel', 'गोयल', 'bansal', 'बंसल', 'mittal', 'मित्तल', 'jindal', 'जिंदल', 'kansal', 'कंसल',
  'singhal', 'सिंघल', 'jain', 'जैन', 'mehta', 'मेहता', 'shah', 'शाह', 'patel', 'पटेल',
  'desai', 'देसाई', 'modi', 'मोदी', 'parekh', 'पारेख', 'kothari', 'कोठारी',
  'yadav', 'यादव', 'maurya', 'मौर्य', 'kushwaha', 'कुशवाहा', 'saini', 'सैनी', 'pal', 'पाल',
  'patel', 'kurmi', 'कुर्मी', 'jatav', 'जाटव', 'paswan', 'पासवान', 'majhi', 'मांझी',
  'choudhary', 'chaudhary', 'चौधरी', 'jaat', 'jat', 'जाट', 'gurjar', 'gujjar', 'गुर्जर',
  'meena', 'मीणा', 'rajput', 'राजपूत', 'sisodia', 'सिसोदिया', 'rathore', 'राठौड़', 'राठौर',
  'shekhawat', 'शेखावत', 'bhati', 'भाटी', 'solanki', 'सोलंकी', 'parmar', 'परमार', 'tomar', 'तोमर',
  'chandel', 'चंदेल', 'bundela', 'बुंदेला', 'jadeja', 'जडेजा', 'gohil', 'गोहिल', 'vaghel', 'वाघेला',
  'trivedi', 'त्रिवेदी', 'dwivedi', 'द्विवेदी', 'chaturvedi', 'चतुर्वेदी', 'upadhyay', 'उपाध्याय',
  'shukla', 'शुक्ला', 'शुक्ल', 'dubey', 'dube', 'दुबे', 'chaubey', 'चौबे', 'pathak', 'पाठक',
  'ojha', 'ओझा', 'jha', 'झा', 'thakur', 'ठाकुर', 'sinha', 'सिन्हा', 'srivastava', 'shrivastava', 'श्रीवास्तव',
  'saxena', 'सक्सेना', 'mathur', 'माथुर', 'nigam', 'निगम', 'khare', 'खरे', 'kulshrestha', 'कुलश्रेष्ठ',
  'rastogi', 'रस्तोगी', 'tandon', 'टंडन', 'khatri', 'खत्री', 'kapoor', 'kapur', 'कपूर',
  'khanna', 'खन्ना', 'malhotra', 'मल्होत्रा', 'chopra', 'चोपड़ा', 'arora', 'अरोड़ा', 'अरोरा',
  'bhatia', 'भाटिया', 'sethi', 'सेठी', 'kohli', 'कोहली', 'anand', 'आनंद', 'ahuja', 'आहूजा',
  'grover', 'ग्रोवर', 'chawla', 'चावला', 'saluja', 'सलूजा', 'talwar', 'तलवार', 'bedi', 'बेदी',
  'sodhi', 'सोढ़ी', 'gill', 'गिल', 'dhillon', 'ढिल्लों', 'sandhu', 'संधू', 'sidhu', 'सिद्धू',
  'brar', 'बराड़', 'bajwa', 'बाजवा', 'kaur', 'कौर', 'mann', 'मान', 'grewal', 'ग्रेवाल',
  'mukherjee', 'मुखर्जी', 'chatterjee', 'चटर्जी', 'banerjee', 'बनर्जी', 'ganguly', 'गांगुली',
  'bose', 'बोस', 'sen', 'सेन', 'dutta', 'dutt', 'दत्त', 'दत्ता', 'roy', 'ray', 'रॉय', 'राय',
  'ghosh', 'घोष', 'mitra', 'मित्र', 'मित्रा', 'sengupta', 'सेनगुप्ता', 'dasgupta', 'दासगुप्ता',
  'chakraborty', 'चक्रवर्ती', 'bhattacharya', 'भट्टाचार्य', 'goswami', 'गोस्वामी', 'mandal', 'mondal', 'मंडल',
  'deshmukh', 'देशमुख', 'kulkarni', 'कुलकर्णी', 'joshi', 'patil', 'पाटिल', 'pawar', 'पवार',
  'shinde', 'शिंदे', 'jadhav', 'जाधव', 'chavan', 'चव्हाण', 'sawant', 'सावंत', 'kadam', 'कदम',
  'gaikwad', 'गायकवाड़', 'bhosale', 'भोसले', 'thackeray', 'ठाकरे', 'apte', 'आपटे', 'bapat', 'बापट',
  'reddy', 'रेड्डी', 'rao', 'राव', 'naidu', 'नायडू', 'goud', 'गौड़', 'sharma', 'iyer', 'अय्यर',
  'iyengar', 'अयंगर', 'nair', 'नायर', 'menon', 'मेनन', 'pillai', 'पिल्लई', 'kurup', 'कुरुप',
  'namboothiri', 'नंबूदिरी', 'hegde', 'हेगड़े', 'shetty', 'शेट्टी', 'kamath', 'कामथ', 'pai', 'पई',
  'gowda', 'गौड़ा', 'khan', 'खान', 'ali', 'अली', 'ahmed', 'अहमद', 'ansari', 'अंसारी', 'qureshi', 'कुरैशी',
  'siddiqui', 'सिद्दीकी', 'syed', 'सैयद', 'mirza', 'मिर्जा', 'pathan', 'पठान', 'sheikh', 'शेख',
  'arya', 'आर्य', 'kashyap', 'कश्यप', 'bhardwaj', 'भारद्वाज', 'vashistha', 'वशिष्ठ', 'gautam', 'गौतम',
  'atri', 'अत्रि', 'agnihotri', 'अग्निहोत्री', 'awasthi', 'अवस्थी', 'bajpai', 'वाजपेयी', 'बाजपेयी',
  'dikshit', 'dixit', 'दीक्षित', 'tripathi', 'त्रिपाठी'
]);

const HUMAN_GIVEN_NAMES_SET = new Set([
  'ganesh', 'गणेश', 'preeti', 'priti', 'प्रीति', 'priya', 'प्रिया', 'ayush', 'आयुष', 'rahul', 'राहुल',
  'rohit', 'रोहित', 'mohit', 'मोहित', 'amit', 'अमित', 'sumit', 'सुमित', 'ankit', 'अंकित',
  'deepak', 'दीपक', 'sandeep', 'संदीप', 'pradeep', 'प्रदीप', 'kuldeep', 'कुलदीप', 'manoj', 'मनोज',
  'vinod', 'विनोद', 'pramod', 'प्रमोद', 'ashok', 'अशोक', 'alok', 'आलोक', 'vikas', 'विकास',
  'vishal', 'विशाल', 'vivek', 'विवेक', 'abhishek', 'अभिषेक', 'aditya', 'आदित्य', 'aryan', 'आर्यन',
  'arjun', 'अर्जुन', 'karan', 'करण', 'varun', 'वरुण', 'tarun', 'तरुण', 'arun', 'अरुण',
  'nikhil', 'निखिल', 'akhil', 'अखिल', 'sahil', 'साहिल', 'kapil', 'कपिल', 'sunil', 'सुनील',
  'anil', 'अनिल', 'sushil', 'सुशील', 'sanjay', 'संजय', 'ajay', 'अजय', 'vijay', 'विजय',
  'rajesh', 'राजेश', 'rakesh', 'राकेश', 'mukesh', 'मुकेश', 'ramesh', 'रमेश', 'suresh', 'सुरेश',
  'mahesh', 'महेश', 'dinesh', 'दिनेश', 'naresh', 'नरेश', 'umesh', 'उमेश', 'yogesh', 'योगेश',
  'hitesh', 'हितेश', 'nitesh', 'नितेश', 'kamlesh', 'कमलेश', 'brijesh', 'बृजेश', 'akhilesh', 'अखिलेश',
  'gaurav', 'गौरव', 'saurabh', 'saurav', 'सौरभ', 'सौरव', 'vaibhav', 'वैभव', 'abhinav', 'अभिनव',
  'pranav', 'प्रणव', 'keshav', 'केशव', 'madhav', 'माधव', 'raghav', 'राघव', 'anubhav', 'अनुभव',
  'shubham', 'शुभम', 'shivam', 'शिवम', 'satyam', 'सत्यम', 'mayank', 'मयंक', 'shashank', 'शशांक',
  'pawan', 'पवन', 'aman', 'अमन', 'naman', 'नमन', 'raman', 'रमन', 'gagan', 'गगन',
  'chetan', 'चेतन', 'ketan', 'केतन', 'kundan', 'कुंदन', 'chandan', 'चंदन', 'govind', 'गोविंद',
  'arvind', 'अरविंद', 'sachin', 'सचिन', 'nitin', 'नितिन', 'vipin', 'विपिन', 'jatin', 'जतिन',
  'naveen', 'नवीन', 'praveen', 'प्रवीण', 'harish', 'हरीश', 'girish', 'गिरीश', 'satish', 'सतीश',
  'manish', 'मनीष', 'ashish', 'आशीष', 'rajnish', 'रजनीश', 'avinash', 'अविनाश', 'kailash', 'कैलाश',
  'subhash', 'सुभाष', 'prakash', 'प्रकाश', 'vikram', 'विक्रम', 'sangram', 'संग्राम', 'suraj', 'सूरज',
  'neeraj', 'नीरज', 'pankaj', 'पंकज', 'dheeraj', 'धीरज', 'manoj', 'सरोज', 'hemant', 'हेमंत',
  'basant', 'बसंत', 'prashant', 'प्रशांत', 'nishant', 'निशांत', 'sushant', 'सुशांत', 'vedant', 'वेदांत',
  'sidharth', 'siddharth', 'सिद्धार्थ', 'yash', 'यश', 'harsh', 'हर्ष', 'utkarsh', 'उत्कर्ष', 'adarsh', 'आदर्श',
  'devendra', 'देवेंद्र', 'राजेंद्र', 'rajendra', 'सुरेंद्र', 'surendra', 'महेंद्र', 'mahendra', 'जितेंद्र', 'jitendra',
  'धर्मेंद्र', 'dharmendra', 'वीरेंद्र', 'virendra', 'नरेंद्र', 'narendra', 'रवींद्र', 'ravindra', 'गजेंद्र', 'gajendra',
  'योगेंद्र', 'yogendra', 'उपेंद्र', 'upendra', 'शैलेंद्र', 'shailendra', 'पुष्पेंद्र', 'pushpendra', 'भूपेंद्र', 'bhupendra',
  'pooja', 'puja', 'पूजा', 'neha', 'नेहा', 'sneha', 'स्नेहा', 'rekha', 'रेखा', 'shikha', 'शिखा',
  'ankita', 'अंकिता', 'nikita', 'निकिता', 'sunita', 'सुनीता', 'anita', 'अनीता', 'kavita', 'कविता',
  'savita', 'सविता', 'mamta', 'ममता', 'namrata', 'नम्रता', 'amrita', 'अमृता', 'shweta', 'श्वेता',
  'geeta', 'गीता', 'seeta', 'sita', 'सीता', 'reeta', 'रीता', 'neeta', 'नीता', 'sangeeta', 'संगीता',
  'asha', 'आशा', 'nisha', 'निशा', 'disha', 'दिशा', 'usha', 'उषा', 'manisha', 'मनीषा',
  'varsha', 'वर्षा', 'radha', 'राधा', 'sudha', 'सुधा', 'shraddha', 'श्रद्धा', 'anuradha', 'अनुराधा',
  'vandana', 'वंदना', 'archana', 'अर्चना', 'sadhana', 'साधना', 'kalpana', 'कल्पना', 'rachna', 'रचना',
  'bhavna', 'भावना', 'sapna', 'सपना', 'chetna', 'चेतना', 'prerna', 'प्रेरणा', 'kiran', 'किरण',
  'suman', 'सुमन', 'kusum', 'कुसुम', 'poonam', 'पूनम', 'sonam', 'सोनम', 'neelam', 'नीलम',
  'kanchan', 'कंचन', 'anju', 'अंजू', 'manju', 'मंजू', 'ritu', 'रितु', 'ऋतु', 'neetu', 'नीतू',
  'meenu', 'मीनू', 'renu', 'रेणू', 'रेणु', 'tanu', 'तनु', 'anu', 'अनु', 'madhu', 'मधु',
  'indu', 'इंदु', 'bindu', 'बिंदु', 'roshni', 'रोशनी', 'nandini', 'नंदिनी', 'shalini', 'शालिनी',
  'komal', 'कोमल', 'payal', 'पायल', 'kajal', 'काजल', 'aanchal', 'आंचल', 'sheetal', 'शीतल',
  'parul', 'पारुल', 'gayatri', 'गायत्री', 'savitri', 'सावित्री', 'laxmi', 'lakshmi', 'लक्ष्मी',
  'saraswati', 'सरस्वती', 'parvati', 'पार्वती', 'aarti', 'arti', 'आरती', 'swati', 'स्वाति',
  'smriti', 'स्मृति', 'kriti', 'कृति', 'shruti', 'श्रुति', 'jyoti', 'ज्योति', 'kirti', 'कीर्ति',
  'bharti', 'भारती', 'shanti', 'शांति', 'deepti', 'दीप्ति', 'aditi', 'अदिति', 'nidhi', 'निधि',
  'siddhi', 'सिद्धि', 'rashi', 'राशि', 'sakshi', 'साक्षी', 'meenakshi', 'मीनाक्षी', 'sonakshi', 'सोनाक्षी',
  'divya', 'दिव्या', 'kavya', 'काव्या', 'navya', 'नव्या', 'saumya', 'soumya', 'सौम्या', 'sandhya', 'संध्या',
  'vidya', 'विद्या', 'pragya', 'प्रज्ञा', 'riya', 'रिया', 'jiya', 'जिया', 'siya', 'सिया'
]);

const PLACE_INDICATOR_WORDS = new Set([
  'जिला', 'जनपद', 'तहसील', 'ग्राम', 'गाँव', 'गांव', 'नगर', 'शहर', 'राज्य', 'प्रदेश', 'प्रांत',
  'धाम', 'तीर्थ', 'घाट', 'प्रयाग', 'काशी', 'गढ़वाल', 'कुमाऊँ', 'कुमाऊं', 'भारत', 'उत्तराखंड',
  'उत्तराखण्ड', 'उत्तरांचल', 'उत्तरप्रदेश', 'मध्यप्रदेश', 'हिमाचल', 'राजस्थान', 'बिहार', 'हरियाणा',
  'पंजाब', 'गुजरात', 'महाराष्ट्र', 'कर्नाटक', 'तमिलनाडु', 'केरल', 'बंगाल', 'असम', 'ओडिशा',
  'छत्तीसगढ़', 'झारखंड', 'दिल्ली', 'चंडीगढ़',
  'dist', 'district', 'tehsil', 'taluka', 'village', 'gram', 'city', 'town', 'state', 'pradesh',
  'garhwal', 'kumaon', 'india', 'uttarakhand', 'uttaranchal', 'himachal', 'rajasthan', 'bihar',
  'haryana', 'punjab', 'gujarat', 'maharashtra', 'karnataka', 'kerala', 'bengal', 'assam', 'odisha'
]);

export function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1800 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const toIsoDate = (y: number, m: number, d: number): string =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const toDdMmYyyy = (isoDate: string): string => {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
};

interface DateExtractionResult {
  dates: string[];
  ambiguous: boolean;
  strippedText: string;
}

function extractDatesFromText(text: string): DateExtractionResult {
  const candidates = new Set<string>();
  let ambiguous = false;
  let strippedText = text;

  // 1. Numeric dates: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, YYYY/MM/DD
  const numericDateRe = /(?<![\d])(\d{1,4})\s*[./\-]\s*(\d{1,2})\s*[./\-]\s*(\d{2,4})(?![\d])/g;
  let m: RegExpExecArray | null;
  while ((m = numericDateRe.exec(text)) !== null) {
    const rawA = m[1];
    const rawB = m[2];
    const rawC = m[3];
    const a = Number(rawA);
    const b = Number(rawB);
    const c = Number(rawC);

    if (rawA.length === 4) {
      // YYYY-MM-DD or YYYY/MM/DD
      if (isValidCalendarDate(a, b, c)) {
        candidates.add(toIsoDate(a, b, c));
        strippedText = strippedText.replace(m[0], ' ');
      }
    } else if (rawC.length === 4) {
      // Standard Indian format DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
      if (isValidCalendarDate(c, b, a)) {
        candidates.add(toIsoDate(c, b, a));
        strippedText = strippedText.replace(m[0], ' ');
      } else if (a <= 12 && b > 12 && isValidCalendarDate(c, a, b)) {
        // Unambiguous MM/DD/YYYY (e.g. 12/25/1997)
        candidates.add(toIsoDate(c, a, b));
        strippedText = strippedText.replace(m[0], ' ');
      } else {
        ambiguous = true;
      }
    } else {
      // 2-digit year (e.g. 15/12/97)
      const fullYear = c >= 0 && c <= 99 ? (c > 35 ? 1900 + c : 2000 + c) : c;
      if (isValidCalendarDate(fullYear, b, a)) {
        candidates.add(toIsoDate(fullYear, b, a));
        strippedText = strippedText.replace(m[0], ' ');
      } else {
        ambiguous = true;
      }
    }
  }

  // 2. Word-month dates: "15 Dec 1997", "15 January, 2006", "15 जनवरी 2006"
  const wordDateRe1 = /(?<![\d])(\d{1,2})\s*[,.\-]?\s*([A-Za-z\u0900-\u097F]+)\s*[,.\-]?\s*(\d{4})(?![\d])/gi;
  while ((m = wordDateRe1.exec(strippedText)) !== null) {
    const day = Number(m[1]);
    const monthName = m[2].toLowerCase();
    const year = Number(m[3]);
    const mo = MONTHS_MAP[monthName];
    if (mo && isValidCalendarDate(year, mo, day)) {
      candidates.add(toIsoDate(year, mo, day));
      strippedText = strippedText.replace(m[0], ' ');
    }
  }

  // 3. Month-first word dates: "January 15, 2006", "जनवरी 15, 2006"
  const wordDateRe2 = /([A-Za-z\u0900-\u097F]+)\s+(\d{1,2})\s*[,.\-]?\s*(\d{4})(?![\d])/gi;
  while ((m = wordDateRe2.exec(strippedText)) !== null) {
    const monthName = m[1].toLowerCase();
    const day = Number(m[2]);
    const year = Number(m[3]);
    const mo = MONTHS_MAP[monthName];
    if (mo && isValidCalendarDate(year, mo, day)) {
      candidates.add(toIsoDate(year, mo, day));
      strippedText = strippedText.replace(m[0], ' ');
    }
  }

  return {
    dates: [...candidates],
    ambiguous: candidates.size === 0 && ambiguous,
    strippedText
  };
}

function extractTimesFromText(text: string): { times: string[]; strippedText: string } {
  const found = new Set<string>();
  let strippedText = text;

  // Match HH:MM(:SS)? or HH.MM(.SS)? with optional AM/PM or Hindi period markers
  // Supports "14.00" -> "14:00", "02.00 pm" -> "14:00", "7:30 सुबह" -> "07:30", etc.
  const timeRe =
    /(?<![\d./\-])(?:(सुबह|प्रातः|भोर|शाम|सायं|रात|रात्रि|दोपहर|अपराह्न)\s*)?(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*[:.]\s*(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|सुबह|प्रातः|भोर|शाम|सायं|रात|रात्रि|दोपहर|अपराह्न)?(?:\s*(?:बजे|घंटे|hrs|hours))?(?![\d./\-])/gi;

  let m: RegExpExecArray | null;
  while ((m = timeRe.exec(text)) !== null) {
    let h = Number(m[2]);
    const min = Number(m[3]);
    const sec = m[4] ? Number(m[4]) : 0;
    const prefix = (m[1] || '').toLowerCase().trim();
    const suffix = (m[5] || '').toLowerCase().replace(/\./g, '').trim();
    // Conflicting time-of-day markers are ambiguous; do not guess a birth moment.
    if (prefix && suffix && prefix !== suffix) continue;
    const rawMarker = suffix || prefix;

    if (min > 59 || sec > 59 || h > 23) continue;

    if (rawMarker) {
      const isPm = ['pm', 'शाम', 'सायं', 'रात', 'रात्रि', 'दोपहर', 'अपराह्न'].includes(rawMarker);
      const isAm = ['am', 'सुबह', 'प्रातः', 'भोर'].includes(rawMarker);
      if (isPm) {
        if (h >= 1 && h <= 11) {
          h += 12;
        }
        // If h is already 12..23 (e.g. "12.00 pm" or "14.00 pm"), keep h as-is
      } else if (isAm) {
        if (h === 12) {
          h = 0;
        } else if (h > 12) {
          continue;
        }
      }
    }

    const hh = String(h).padStart(2, '0');
    const mm = String(min).padStart(2, '0');
    const formatted =
      m[4] && sec > 0
        ? `${hh}:${mm}:${String(sec).padStart(2, '0')}`
        : `${hh}:${mm}`;

    found.add(formatted);
    strippedText = strippedText.replace(m[0], ' ');
  }

  // Fallback for hour-only with explicit AM/PM or बजे (e.g. "2 pm", "7 AM", "दोपहर 2 बजे") if no HH:MM was found
  if (found.size === 0) {
    const hourOnlyRe = /(?<![\d:])\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)\b/gi;
    while ((m = hourOnlyRe.exec(text)) !== null) {
      let h = Number(m[1]);
      if (h < 1 || h > 23) continue;
      const marker = m[2].toLowerCase().replace(/\./g, '');
      if (marker === 'pm' && h >= 1 && h <= 11) h += 12;
      if (marker === 'am' && h === 12) h = 0;
      found.add(`${String(h).padStart(2, '0')}:00`);
      strippedText = strippedText.replace(m[0], ' ');
    }
  }

  return { times: [...found], strippedText };
}

/**
 * Strips generic administrative suffixes/prefixes from a place token so core city/state names can be matched.
 */
function cleanPlaceToken(token: string): string {
  return token
    .replace(
      /^(?:जिला|जनपद|तहसील|ग्राम|गाँव|गांव|शहर|नगर|राज्य|प्रांत|स्थान|district|dist\.?|tehsil|city|town|state|village)\s*[:\-–]?\s*/i,
      ''
    )
    .replace(
      /\s+(?:जिला|जनपद|राज्य|प्रांत|district|dist\.?|state)$/i,
      ''
    )
    .trim();
}

/**
 * Checks whether a single token matches a State/UT name (and NOT a specific city).
 */
function matchStateOnlyToken(token: string): { stateEn: string; stateHi: string } | null {
  const cleaned = cleanPlaceToken(token);
  const norm = normalizeLocationSearchToken(cleaned);
  if (!norm) return null;

  if (STATE_ONLY_ALIASES[norm]) {
    return STATE_ONLY_ALIASES[norm];
  }
  if (STATE_ONLY_ALIASES[cleaned.toLowerCase()]) {
    return STATE_ONLY_ALIASES[cleaned.toLowerCase()];
  }

  // Also check against getIndianStatesList() excluding single-city UTs (Delhi, Chandigarh, Puducherry)
  const SINGLE_CITY_UTS = new Set(['DL', 'CH', 'PY']);
  for (const st of getIndianStatesList()) {
    if (SINGLE_CITY_UTS.has(st.stateCode)) continue;
    if (
      normalizeLocationSearchToken(st.stateEn) === norm ||
      normalizeLocationSearchToken(st.stateHi) === norm
    ) {
      return { stateEn: st.stateEn, stateHi: st.stateHi };
    }
  }
  return null;
}

/**
 * Checks whether a CityLocation record is an exact city/district/tirtha match for a normalized city query token.
 */
function isCityRecordExactMatch(city: CityLocation, targetNorm: string): boolean {
  if (!targetNorm || targetNorm.length < 2) return false;

  const nameNorm = normalizeLocationSearchToken(city.name);
  const hindiNorm = normalizeLocationSearchToken(city.hindiName);
  const distNorm = city.district ? normalizeLocationSearchToken(city.district) : '';
  const distHiNorm = city.districtHindi ? normalizeLocationSearchToken(city.districtHindi) : '';

  if (
    nameNorm === targetNorm ||
    hindiNorm === targetNorm ||
    distNorm === targetNorm ||
    distHiNorm === targetNorm
  ) {
    return true;
  }

  // Check primary Hindi/English name before parenthetical or "धाम"/"तीर्थ"/"ज्योतिर्लिंग" suffix
  // e.g., "जोशीमठ (ज्योतिर्मठ)" -> "जोशीमठ", "ऋषिकेश" -> "ऋषिकेश", "बद्रीनाथ धाम" -> "बद्रीनाथ"
  const stripSacredSuffix = (s: string) =>
    normalizeLocationSearchToken(
      s
        .split(/[(\/]/)[0]
        .replace(/\s+(?:धाम|तीर्थ|ज्योतिर्लिंग|शक्तिपीठ|सिद्धपीठ|जी|dham|tirtha|jyotirlinga)$/i, '')
        .trim()
    );

  if (
    stripSacredSuffix(city.name) === targetNorm ||
    stripSacredSuffix(city.hindiName) === targetNorm
  ) {
    return true;
  }

  if (city.aliases && city.aliases.length > 0) {
    for (const al of city.aliases) {
      const alNorm = normalizeLocationSearchToken(al);
      if (alNorm === targetNorm || stripSacredSuffix(al) === targetNorm) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Resolves a raw place string against the Offline Location Database with strict
 * differentiation between State-only inputs, Exact City/District matches, Ambiguous multi-state
 * places, and Unknown places.
 *
 * CRITICAL GUARANTEE:
 * - If `rawPlace` is only a State name (e.g. "उत्तराखंड", "Uttarakhand", "उत्तर प्रदेश"),
 *   `status` is `'state_only'` and `matchedCity` is `undefined` (NEVER auto-selects Rishikesh or any city).
 */
export function resolveOfflineBirthPlace(rawPlace: string): OfflinePlaceResolution {
  const trimmed = (rawPlace || '').trim();
  if (!trimmed) {
    return {
      status: 'not_found',
      rawPlace: '',
      candidateCities: [],
      message: 'जन्मस्थान नहीं मिला।'
    };
  }

  // Split by comma, slash, or parentheses to separate e.g. "उत्तरकाशी, उत्तराखंड" or "Uttarkashi (Uttarakhand)"
  const rawParts = trimmed
    .split(/[,/()]+/)
    .map(p => cleanPlaceToken(p))
    .filter(Boolean);

  const countryOnlyTokens = new Set(['india', 'bharat', 'hindustan', 'भारत', 'हिन्दुस्तान', 'इंडिया']);
  const meaningfulParts = rawParts.filter(
    p => !countryOnlyTokens.has(normalizeLocationSearchToken(p))
  );

  if (meaningfulParts.length === 0) {
    // Only country ("भारत" / "India") was provided
    const indiaCities = queryLocations({ countryFilter: 'INDIA', limit: 40 });
    return {
      status: 'state_only',
      rawPlace: trimmed,
      candidateCities: indiaCities,
      matchedState: 'India',
      matchedStateHindi: 'भारत',
      message: 'केवल देश ("भारत") मिला है — कृपया ऑफलाइन डेटाबेस से शहर/जनपद चुनें।'
    };
  }

  // Check if ALL meaningful parts are State names (e.g., "उत्तराखंड" or "Uttarakhand")
  const stateMatches = meaningfulParts.map(p => matchStateOnlyToken(p));
  if (stateMatches.every(m => m !== null)) {
    const st = stateMatches[0]!;
    const stateCities = queryLocations({
      query: '',
      stateFilter: st.stateEn,
      limit: 50
    });
    // Sort state cities so District HQs and major cities appear cleanly
    return {
      status: 'state_only',
      rawPlace: trimmed,
      matchedCity: undefined,
      candidateCities: stateCities,
      matchedState: st.stateEn,
      matchedStateHindi: st.stateHi,
      message: `केवल राज्य ("${st.stateHi}") मिला है — कृपया ऑफलाइन सूची से सही शहर/जनपद चुनें।`
    };
  }

  // Extract optional state filter if one of the parts is a state (e.g. "उत्तरकाशी, उत्तराखंड" or "उत्तराखंड, उत्तरकाशी")
  let explicitState: { stateEn: string; stateHi: string } | null = null;
  const cityParts: string[] = [];
  for (let i = 0; i < meaningfulParts.length; i++) {
    const stMatch = stateMatches[i];
    if (stMatch && meaningfulParts.length > 1) {
      explicitState = stMatch;
    } else {
      cityParts.push(meaningfulParts[i]);
    }
  }

  const primaryCityRaw = cityParts[0] || meaningfulParts[0];
  const normPrimaryCity = normalizeLocationSearchToken(primaryCityRaw);
  const canonicalCityQuery =
    HINGLISH_CITY_ALIASES[normPrimaryCity] ||
    HINGLISH_CITY_ALIASES[primaryCityRaw.toLowerCase()] ||
    primaryCityRaw;
  const normCanonicalCity = normalizeLocationSearchToken(canonicalCityQuery);

  // Query offline database
  const searchResults = queryLocations({
    query: explicitState ? `${canonicalCityQuery} ${explicitState.stateEn}` : canonicalCityQuery,
    stateFilter: explicitState?.stateEn,
    limit: 25
  });

  // Filter for exact city/district/alias matches
  const exactMatches = searchResults.filter(
    c =>
      isCityRecordExactMatch(c, normCanonicalCity) ||
      isCityRecordExactMatch(c, normPrimaryCity)
  );

  if (exactMatches.length > 0) {
    // Check if exact matches span multiple distinct states when no explicitState was given
    // (e.g. "Hamirpur" in HP & UP, "Pratapgarh" in RJ & UP, "Aurangabad" in BR & MH, "Bilaspur" in HP & CG)
    const distinctStates = new Set(exactMatches.map(c => c.state));
    if (distinctStates.size === 1 || explicitState) {
      const bestCity = exactMatches[0];
      return {
        status: 'exact_city',
        rawPlace: trimmed,
        matchedCity: bestCity,
        candidateCities: searchResults,
        matchedState: bestCity.state,
        matchedStateHindi: bestCity.stateHindi
      };
    } else {
      // Check if one of the matches is a primary tier-1 city while the other is minor, or if both are district HQs
      return {
        status: 'ambiguous',
        rawPlace: trimmed,
        matchedCity: undefined,
        candidateCities: exactMatches,
        message: `"${primaryCityRaw}" नाम के शहर/जनपद एक से अधिक राज्यों (${[...distinctStates].join(', ')}) में हैं — कृपया सूची से सही स्थान चुनें।`
      };
    }
  }

  // If no exact match on full phrase, check if primaryCityRaw has multiple words where one word is state and another is city
  // (e.g. "उत्तरकाशी उत्तराखंड" without comma)
  const words = primaryCityRaw.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    let detectedState: { stateEn: string; stateHi: string } | null = null;
    const remainingWords: string[] = [];
    for (const w of words) {
      const st = matchStateOnlyToken(w);
      if (st && !detectedState) {
        detectedState = st;
      } else {
        remainingWords.push(w);
      }
    }
    if (detectedState && remainingWords.length > 0) {
      const subCityRaw = remainingWords.join(' ');
      const subResolution = resolveOfflineBirthPlace(`${subCityRaw}, ${detectedState.stateEn}`);
      if (subResolution.status === 'exact_city') {
        return { ...subResolution, rawPlace: trimmed };
      }
    }
  }

  if (searchResults.length > 0) {
    return {
      status: 'ambiguous',
      rawPlace: trimmed,
      matchedCity: undefined,
      candidateCities: searchResults,
      message: `स्थान "${trimmed}" अस्पष्ट है — कृपया ऑफलाइन डेटाबेस सूची से सही शहर चुनें।`
    };
  }

  return {
    status: 'not_found',
    rawPlace: trimmed,
    matchedCity: undefined,
    candidateCities: [],
    message: `"${trimmed}" के लिए ऑफलाइन डेटाबेस में कोई स्थान नहीं मिला — कृपया सही शहर खोजें।`
  };
}

/**
 * Computes a likelihood score for whether an unlabeled text line is a Place vs a Person Name.
 * Ensures person names and birth places are NEVER swapped regardless of line order.
 */
function scoreCandidateLine(line: string): {
  placeScore: number;
  nameScore: number;
  resolution: OfflinePlaceResolution;
} {
  let placeScore = 0;
  let nameScore = 0;

  const trimmed = line.trim();
  const words = trimmed
    .split(/[\s,.\-()/]+/)
    .map(w => w.trim())
    .filter(Boolean);
  const lowerWords = words.map(w => w.toLowerCase());
  const normWords = words.map(w => normalizeLocationSearchToken(w));

  // 1. Check for Human Titles (e.g. श्री, श्रीमती, कुमारी, पं., Mr, Mrs, Pt, Dr)
  for (const lw of lowerWords) {
    if (HUMAN_TITLES_SET.has(lw)) {
      nameScore += 95;
      placeScore -= 60;
    }
  }

  // 2. Check for Human Surnames / Family Names (e.g. बहुगुणा, शर्मा, रावत, नेगी, सिंह, कुमार, Bahuguna, Sharma, etc.)
  let hasHumanSurname = false;
  for (const lw of lowerWords) {
    if (HUMAN_SURNAMES_SET.has(lw)) {
      hasHumanSurname = true;
      nameScore += 90;
      placeScore -= 50;
    }
  }

  // 3. Check for Human Given Names (e.g. गणेश, प्रीति, आयुष, राहुल, Ganesh, Preeti, Ayush, Rahul, etc.)
  let hasHumanGivenName = false;
  for (const lw of lowerWords) {
    if (HUMAN_GIVEN_NAMES_SET.has(lw)) {
      hasHumanGivenName = true;
      nameScore += 65;
    }
  }

  // If it's a multi-word name with both given name and surname (or any surname), strongly boost nameScore
  if (words.length >= 2 && (hasHumanSurname || hasHumanGivenName)) {
    nameScore += 45;
  }

  // 4. Check Place Indicators (e.g. जिला, जनपद, उत्तराखंड, प्रदेश, धाम, dist, state, etc.)
  let hasPlaceIndicator = false;
  for (let i = 0; i < words.length; i++) {
    if (
      PLACE_INDICATOR_WORDS.has(lowerWords[i]) ||
      PLACE_INDICATOR_WORDS.has(normWords[i])
    ) {
      hasPlaceIndicator = true;
      placeScore += 75;
      nameScore -= 50;
    }
  }

  // 5. Check Offline Location Database resolution
  const resolution = resolveOfflineBirthPlace(trimmed);
  if (resolution.status === 'state_only') {
    // Pure state/country name like "उत्तराखंड" or "Uttarakhand" — 100% a place, NEVER a person name
    placeScore += 140;
    nameScore -= 120;
  } else if (resolution.status === 'exact_city') {
    // Exact city/district in offline database (e.g. "Uttarkashi", "उत्तरकाशी", "Rishikesh", "ऋषिकेश", "Dehradun")
    // Guard against rare single-word overlap where a district name is also a given name (e.g. "कृष्णा" / "Krishna")
    if (words.length === 1 && hasHumanGivenName && !hasPlaceIndicator) {
      placeScore += 45;
    } else if (!hasHumanSurname) {
      placeScore += 125;
      nameScore -= 80;
    }
  } else if (resolution.status === 'ambiguous' && resolution.candidateCities.length > 0) {
    // Check if it's a multi-state exact district name (like "Hamirpur", "Pratapgarh", "Aurangabad", "Bilaspur")
    const normTrimmed = normalizeLocationSearchToken(trimmed);
    const hasExactNameInCandidates = resolution.candidateCities.some(c =>
      isCityRecordExactMatch(c, normTrimmed)
    );
    if (hasExactNameInCandidates && !hasHumanSurname && !hasHumanGivenName) {
      placeScore += 105;
      nameScore -= 60;
    } else if (hasPlaceIndicator) {
      placeScore += 50;
    }
  }

  // 6. Morphological place suffixes (-पुर, -गढ़, -काशी, -प्रयाग, -बाद, -गंज, -कोट, -ताल, -द्वार)
  if (
    /(?:पुर|गढ़|गढ़|काशी|प्रयाग|बाद|गंज|कोट|ताल|द्वार|मठ|घाट|नगर|विहार|पुरम|ग्राम|गाँव|गांव|pur|garh|kashi|prayag|abad|ganj|kot|tal|dwar|math|ghat|nagar|vihar|puram)$/i.test(
      trimmed
    ) &&
    !hasHumanSurname
  ) {
    placeScore += 45;
  }

  // Comma-separated two-part text without human titles (e.g. "उत्तरकाशी, उत्तराखंड") is strongly a place
  if (trimmed.includes(',') && !hasHumanSurname) {
    placeScore += 35;
  }

  return { placeScore, nameScore, resolution };
}

/**
 * WhatsApp/SMS often sends all four fields on one line.  Split only at
 * explicit birth-detail labels, leaving "London, UK" and ordinary names
 * intact.  The regular label parser below remains the single source of
 * truth for which field each value belongs to.
 */
function splitInlineBirthLabels(line: string): string[] {
  const labels = [
    'full\\s*name', 'person\\s*name', 'name', 'नाम', 'जातक(?:\\s*का\\s*नाम)?',
    'वर(?:\\s*का\\s*नाम)?', 'वधू(?:\\s*का\\s*नाम)?',
    'date\\s*of\\s*birth', 'birth\\s*date', 'dob', 'd\\.o\\.b\\.?', 'date',
    'जन्म\\s*तिथि', 'जन्मतिथि', 'जन्म\\s*दिनांक', 'जन्म\\s*तारीख',
    'तारीख', 'दिनांक', 'janam\\s*(?:tithi|tarikh)', 'janm\\s*(?:tithi|date)',
    'time\\s*of\\s*birth', 'birth\\s*time', 'tob', 't\\.o\\.b\\.?', 'time',
    'जन्म\\s*समय', 'जन्मसमय', 'समय', 'janam\\s*samay', 'janm\\s*time',
    'place\\s*of\\s*birth', 'birth\\s*place', 'pob', 'p\\.o\\.b\\.?',
    'place', 'city', 'location', 'state', 'जन्म\\s*स्थान', 'जन्मस्थान',
    'स्थान', 'शहर', 'जिला', 'जनपद', 'राज्य',
    'janam\\s*(?:sthan|place)', 'janm\\s*(?:sthan|place)',
    'gender', 'sex', 'लिंग', 'लैंगिकता', 'जातक\\s*लिंग'
  ].join('|');
  // First label may be at start; later labels must have a word/CSV boundary.
  const marker = new RegExp(`(?:^|[,;|]\\s*|\\s+)(${labels})\\s*[:：=]\\s*`, 'gi');
  const matches = [...line.matchAll(marker)];
  if (matches.length < 2 || matches[0].index !== 0) return [line];
  const parts: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index!;
    const end = i + 1 < matches.length ? matches[i + 1].index! : line.length;
    const segment = `${matches[i][1]}: ${line.slice(start + matches[i][0].length, end)}`
      .replace(/[,;|\s]+$/, '').trim();
    if (segment) parts.push(segment);
  }
  return parts.length > 1 ? parts : [line];
}

export function parseOfflineBirthText(input: string): ParsedBirthText {
  const result: ParsedBirthText = { warnings: [] };
  const raw = toAsciiDigits(input || '').replace(/\r/g, '');
  // Allow any order, numbered/bulleted rows, and a label on one line with its
  // value on the next. Do not merge two different labels or guess missing data.
  const rawLines = raw
    .split(/\n|[;|]/)
    .map(x => x.replace(/^\s*(?:(?:[•*]\s*)|(?:\d+[.)]\s+))/, '').trim())
    .filter(Boolean);
  const valueOnNextLine = /^(?:name|full\s*name|person\s*name|नाम|जातक(?:\s*का\s*नाम)?|dob|d\.?o\.?b\.?|date(?:\s*of\s*birth)?|birth\s*date|जन्म\s*(?:तिथि|दिनांक|तारीख)|जन्मतिथि|तारीख|दिनांक|tob|t\.?o\.?b\.?|time(?:\s*of\s*birth)?|birth\s*time|जन्म\s*समय|जन्मसमय|समय|pob|p\.?o\.?b\.?|place(?:\s*of\s*birth)?|birth\s*place|location|city|state|जन्म\s*स्थान|जन्मस्थान|स्थान|शहर|gender|sex|लिंग)\s*[:：=\-]\s*$/i;
  const joined: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    if (valueOnNextLine.test(rawLines[i]) && i + 1 < rawLines.length &&
      !/^[^:：=]{1,32}[:：=]/.test(rawLines[i + 1])) {
      joined.push(`${rawLines[i]} ${rawLines[++i]}`);
    } else {
      joined.push(rawLines[i]);
    }
  }
  const lines = joined.flatMap(splitInlineBirthLabels).map(x => x.trim()).filter(Boolean);

  if (lines.length === 0) {
    result.warnings.push('नाम नहीं मिला।');
    result.warnings.push('जन्मतिथि नहीं मिली या एक से अधिक मिली।');
    result.warnings.push('जन्मसमय स्पष्ट नहीं है।');
    result.warnings.push('जन्मस्थान नहीं मिला।');
    result.isFullyVerified = false;
    return result;
  }

  const nameRe =
    /^(?:name|full\s*name|person\s*name|नाम|जातक(?:\s*का\s*नाम)?|वर(?:\s*का\s*नाम)?|वधू(?:\s*का\s*नाम)?)(?:\s*[:：=\-]\s*|\s+)(.+)$/i;
  const dateRe =
    /^(?:dob|d\.o\.b\.?|date\s*of\s*birth|birth\s*date|date|जन्म\s*तिथि|जन्मतिथि|जन्म\s*दिनांक|जन्म\s*तारीख|तारीख|दिनांक|janam\s*(?:tithi|tarikh)|janm\s*(?:tithi|date))(?:\s*[:：=\-]\s*|\s+)(.+)$/i;
  const timeRe =
    /^(?:tob|t\.o\.b\.?|time\s*of\s*birth|birth\s*time|time|जन्म\s*समय|जन्मसमय|समय|janam\s*samay|janm\s*time)(?:\s*[:：=\-]\s*|\s+)(.+)$/i;
  const genderRe = /^(?:gender|sex|लिंग|लैंगिकता|जातक\s*लिंग)(?:\s*[:：=\-]\s*|\s+)(.+)$/i;
  const placeRe =
    /^(?:pob|p\.o\.b\.?|place\s*of\s*birth|birth\s*place|place|city|location|state|जन्म\s*स्थान|जन्मस्थान|स्थान|शहर|जिला|जनपद|राज्य|janam\s*(?:sthan|place)|janm\s*(?:sthan|place))(?:\s*[:：=\-]\s*|\s+)(.+)$/i;

  const labeled: {
    name: string[];
    date: string[];
    time: string[];
    place: string[];
    gender: string[];
  } = { name: [], date: [], time: [], place: [], gender: [] };

  const unlabeledLines: string[] = [];

  for (const line of lines) {
    let matchedLabel = false;
    for (const [key, re] of [
      ['name', nameRe],
      ['date', dateRe],
      ['time', timeRe],
      ['place', placeRe],
      ['gender', genderRe]
    ] as const) {
      const m = line.match(re);
      if (m && m[1].trim()) {
        labeled[key].push(m[1].trim());
        matchedLabel = true;
        break;
      }
    }
    if (!matchedLabel) {
      unlabeledLines.push(line);
    }
  }

  // 1. Process Labeled Name & Place if provided
  if (labeled.name.length === 1) {
    result.name = labeled.name[0];
  } else if (labeled.name.length > 1) {
    result.warnings.push('नाम एक से अधिक मिले।');
  }

  if (labeled.place.length === 1) {
    result.place = labeled.place[0];
  } else if (labeled.place.length > 1) {
    result.warnings.push('जन्मस्थान एक से अधिक मिले।');
  }

  // Explicit gender is read only from a gender/sex field, never from unrelated
  // family details. Multiple conflicting fields require manual confirmation.
  const genderValues = new Set(labeled.gender.map(parseExplicitBirthGender).filter((g): g is NonNullable<ParsedBirthText['gender']> => Boolean(g)));
  if (genderValues.size === 1 && labeled.gender.length === 1) {
    result.gender = [...genderValues][0];
    result.genderSource = 'explicit';
  } else if (labeled.gender.length > 0) {
    result.warnings.push('लिंग का विवरण स्पष्ट नहीं है; कृपया स्वयं चुनें।');
  }

  // 2. Process Dates (from labeled date lines first)
  const foundDates = new Set<string>();
  let dateAmbiguous = false;

  if (labeled.date.length > 0) {
    for (const dLine of labeled.date) {
      const ext = extractDatesFromText(dLine);
      ext.dates.forEach(d => foundDates.add(d));
      if (ext.ambiguous) dateAmbiguous = true;
    }
  }

  // 3. Process Times (from labeled time lines first)
  const foundTimes = new Set<string>();
  if (labeled.time.length > 0) {
    for (const tLine of labeled.time) {
      const { strippedText } = extractDatesFromText(tLine);
      const tExt = extractTimesFromText(strippedText);
      tExt.times.forEach(t => foundTimes.add(t));
    }
  }

  // 4. Process Unlabeled Lines in ANY order (extracts Date & Time first, then classifies remaining text lines into Name vs Place)
  const remainingTextLines: string[] = [];

  for (const line of unlabeledLines) {
    let workingLine = line;
    let hadDateOrTime = false;

    if (labeled.date.length === 0) {
      const dExt = extractDatesFromText(workingLine);
      if (dExt.dates.length > 0) {
        dExt.dates.forEach(d => foundDates.add(d));
        workingLine = dExt.strippedText.trim();
        hadDateOrTime = true;
      } else if (dExt.ambiguous) {
        dateAmbiguous = true;
      }
    }

    if (labeled.time.length === 0 && workingLine.length > 0) {
      const tExt = extractTimesFromText(workingLine);
      if (tExt.times.length > 0) {
        tExt.times.forEach(t => foundTimes.add(t));
        workingLine = tExt.strippedText.trim();
        hadDateOrTime = true;
      }
    }

    const cleanedRemaining = workingLine
      .replace(/^[,;:\-–—*•\s]+|[,;:\-–—*•\s]+$/g, '')
      .trim();
    if (cleanedRemaining.length > 0) {
      if (hadDateOrTime && cleanedRemaining.includes(',')) {
        const parts = cleanedRemaining
          .split(',')
          .map(p => p.replace(/^[,;:\-–—*•\s]+|[,;:\-–—*•\s]+$/g, '').trim())
          .filter(Boolean);
        remainingTextLines.push(...parts);
      } else {
        remainingTextLines.push(cleanedRemaining);
      }
    } else if (!hadDateOrTime && line.trim().length > 0) {
      remainingTextLines.push(line.trim());
    }
  }

  // 5. Intelligent Order-Independent Name vs Place Disambiguation
  if (!result.name && !result.place) {
    if (remainingTextLines.length === 1) {
      // Only 1 text line provided — check whether it is strongly a Place or a Name
      const single = remainingTextLines[0];
      const sc = scoreCandidateLine(single);
      if (sc.placeScore > sc.nameScore + 25) {
        result.place = single;
      } else {
        result.name = single;
      }
    } else if (remainingTextLines.length >= 2) {
      // Score all candidate lines
      const scoredLines = remainingTextLines.map((text, idx) => ({
        text,
        idx,
        ...scoreCandidateLine(text)
      }));

      if (scoredLines.length === 2) {
        const [a, b] = scoredLines;
        // Compare Assignment 1 (A = Name, B = Place) vs Assignment 2 (B = Name, A = Place)
        // Slight tie-breaker (+5) for standard order (A = Name, B = Place) ONLY when scores are completely tied
        const scoreANameBPlace = a.nameScore + b.placeScore + 5;
        const scoreBNameAPlace = b.nameScore + a.placeScore;

        if (scoreBNameAPlace > scoreANameBPlace) {
          result.name = b.text;
          result.place = a.text;
        } else {
          result.name = a.text;
          result.place = b.text;
        }
      } else {
        // More than 2 text lines (e.g. City and State on separate lines, plus Name on another line)
        // Find the line with the highest net name preference (nameScore - placeScore)
        let bestNameIdx = 0;
        let bestNetNameScore = -Infinity;
        for (let i = 0; i < scoredLines.length; i++) {
          const net = scoredLines[i].nameScore - scoredLines[i].placeScore;
          if (net > bestNetNameScore) {
            bestNetNameScore = net;
            bestNameIdx = i;
          }
        }
        result.name = scoredLines[bestNameIdx].text;
        const placeParts = scoredLines
          .filter((_, idx) => idx !== bestNameIdx)
          .map(s => s.text);
        result.place = placeParts.join(', ');
      }
    }
  } else if (!result.name && remainingTextLines.length > 0) {
    // Place was already labeled; pick the best remaining line for Name
    const candidate = remainingTextLines.find(l => {
      const sc = scoreCandidateLine(l);
      return sc.placeScore <= sc.nameScore + 40;
    });
    result.name = candidate || remainingTextLines[0];
  } else if (!result.place && remainingTextLines.length > 0) {
    // Name was already labeled; pick the best remaining line for Place
    result.place = remainingTextLines.join(', ');
  }

  // 6. Final Safeguard: Verify that result.name and result.place were not accidentally inverted
  if (result.name && result.place && labeled.name.length === 0 && labeled.place.length === 0) {
    const scName = scoreCandidateLine(result.name);
    const scPlace = scoreCandidateLine(result.place);
    if (scName.placeScore + scPlace.nameScore > scName.nameScore + scPlace.placeScore + 10) {
      const tmp = result.name;
      result.name = result.place;
      result.place = tmp;
    }
  }

  // 7. Assign Date & DateDisplay
  if (foundDates.size === 1) {
    const isoDate = [...foundDates][0];
    result.date = isoDate;
    result.dateDisplay = toDdMmYyyy(isoDate);
  } else if (dateAmbiguous) {
    result.warnings.push('दिनांक DD/MM या MM/DD अस्पष्ट है; पुष्टि करें।');
  } else {
    result.warnings.push('जन्मतिथि नहीं मिली या एक से अधिक मिली।');
  }

  // 8. Assign Time
  if (foundTimes.size === 1) {
    result.time = [...foundTimes][0];
  } else {
    result.warnings.push('जन्मसमय स्पष्ट नहीं है।');
  }

  // Name-only classification is a convenience SUGGESTION, not knowledge of a
  // person's identity. An explicit label always takes priority. Ambiguous or
  // unfamiliar names must leave the gender unselected.
  if (!result.gender && labeled.gender.length === 0) {
    const suggestion = suggestGenderFromName(result.name || '');
    result.gender = suggestion.gender;
    result.genderSource = suggestion.gender ? 'name_suggestion' : 'unknown';
  } else if (!result.gender) {
    result.genderSource = 'unknown';
  }

  // 9. Resolve Place against Offline Database & Check State vs City
  if (!result.name) {
    result.warnings.push('नाम नहीं मिला।');
  }
  if (!result.place) {
    result.warnings.push('जन्मस्थान नहीं मिला।');
  } else {
    const resolution = resolveOfflineBirthPlace(result.place);
    result.placeResolution = resolution;
    if (resolution.status !== 'exact_city' && resolution.message) {
      result.warnings.push(resolution.message);
    }
  }

  result.isFullyVerified = Boolean(
    result.name &&
      result.date &&
      result.time &&
      result.place &&
      result.placeResolution?.status === 'exact_city' &&
      result.placeResolution?.matchedCity &&
      result.warnings.length === 0
  );

  return result;
}

export interface ParsedCoupleBirthText {
  groom: ParsedBirthText;
  bride: ParsedBirthText;
  groomRoleConfidence: 'explicit' | 'inferred_gender' | 'positional_unconfirmed';
  requiresConfirmation: boolean;
  requiresRoleConfirmation: boolean;
  isBothFullyVerified: boolean;
  warnings: string[];
}

const MALE_GIVEN_NAMES_SET = new Set([
  'गणेश', 'रोहित', 'राहुल', 'आयुष', 'अमित', 'सुमित', 'अंकित', 'विकास', 'सौरभ', 'गौरव',
  'दीपक', 'संदीप', 'प्रदीप', 'नवीन', 'पंकज', 'मनीष', 'दिनेश', 'रमेश', 'सुरेश', 'महेश',
  'राजेश', 'मुकेश', 'राकेश', 'आशीष', 'अभिषेक', 'विवेक', 'मयंक', 'शुभम', 'शिवम', 'सत्यम',
  'आदित्य', 'अर्जुन', 'करण', 'वरुण', 'तरुण', 'अरुण', 'निखिल', 'अखिल', 'कपिल', 'सचिन',
  'विपिन', 'नितिन', 'जतिन', 'मोहित', 'शोभित', 'अर्पित', 'हर्षित', 'पुलकित', 'हिमांशु', 'प्रियांशु',
  'सुधांशु', 'दीपांशु', 'आकाश', 'प्रकाश', 'विशाल', 'कुणाल', 'गोपाल', 'किशन', 'कृष्ण', 'राम',
  'श्याम', 'मोहन', 'सोहन', 'रोहन', 'पवन', 'चंदन', 'कुंदन', 'नंदन', 'यश', 'हर्ष',
  'उत्कर्ष', 'आदर्श', 'पीयूष', 'प्रतीक', 'कार्तिक', 'ऋतिक', 'सार्थक', 'रौशन', 'रोशन', 'गौतम',
  'सिद्धार्थ', 'यथार्थ', 'प्रणव', 'वैभव', 'अनुभव', 'राघव', 'माधव', 'केशव', 'अभिनव', 'नीरज',
  'धीरज', 'सूरज', 'मनोज', 'विनोद', 'प्रमोद', 'आनंद', 'गोविंद', 'अरविंद', 'मुकुंद', 'देवेंद्र',
  'महेंद्र', 'सुरेंद्र', 'नरेंद्र', 'गजेंद्र', 'जितेंद्र', 'धर्मेंद्र', 'वीरेंद्र', 'रविंद्र', 'रवीन्द्र', 'शिव',
  'शंकर', 'कैलाश', 'जगदीश', 'गिरीश', 'हरीश', 'सतीश', 'अवनीश', 'रजनीश', 'अंकुर', 'मयूर',
  'तुषार', 'सागर', 'शेखर', 'चंद्रशेखर', 'कुलदीप', 'जगदीप', 'अमन', 'चमन', 'नमन', 'गगन',
  'ललित', 'रचित', 'उदित', 'विनीत', 'पुनीत', 'नवनीत', 'अजीत', 'रंजीत', 'संजीत', 'हेमंत',
  'वसंत', 'प्रशांत', 'निशांत', 'सुशांत', 'विक्रांत', 'सिद्धांत', 'वेदांत', 'देवांश', 'शिवांश', 'अयांश',
  'रेयांश', 'विहान', 'ईशान', 'अरमान', 'भुवन', 'नारायण', 'लोकेश', 'योगेश', 'हितेश', 'रितेश',
  'नितेश', 'दीपेश', 'भूपेश', 'उमेश', 'कमलेश', 'अखिलेश', 'अवधेश', 'कौशल', 'निर्मल', 'कमल',
  'विमल', 'उज्ज्वल', 'प्रज्ज्वल',
  'ganesh', 'rohit', 'rahul', 'ayush', 'aayush', 'amit', 'sumit', 'ankit', 'vikas', 'saurabh',
  'gaurav', 'deepak', 'sandeep', 'pradeep', 'naveen', 'pankaj', 'manish', 'dinesh', 'ramesh', 'suresh',
  'mahesh', 'rajesh', 'mukesh', 'rakesh', 'ashish', 'abhishek', 'vivek', 'mayank', 'shubham', 'shivam',
  'satyam', 'aditya', 'arjun', 'karan', 'varun', 'tarun', 'arun', 'nikhil', 'akhil', 'kapil',
  'sachin', 'vipin', 'nitin', 'jatin', 'mohit', 'shobhit', 'arpit', 'harshit', 'pulkit', 'himanshu',
  'priyanshu', 'sudhanshu', 'deepanshu', 'akash', 'aakash', 'prakash', 'vishal', 'kunal', 'gopal', 'kishan',
  'krishna', 'ram', 'shyam', 'mohan', 'sohan', 'rohan', 'pawan', 'chandan', 'kundan', 'nandan',
  'yash', 'harsh', 'utkarsh', 'aadarsh', 'adarsh', 'piyush', 'prateek', 'pratik', 'kartik', 'hrithik',
  'ritik', 'sarthak', 'roshan', 'raushan', 'gautam', 'siddharth', 'yatharth', 'pranav', 'vaibhav', 'anubhav',
  'raghav', 'madhav', 'keshav', 'abhinav', 'neeraj', 'dheeraj', 'suraj', 'manoj', 'vinod', 'pramod',
  'anand', 'govind', 'arvind', 'mukund', 'devendra', 'mahendra', 'surendra', 'narendra', 'jitendra', 'dharmendra',
  'virendra', 'ravindra', 'shiv', 'shankar', 'kailash', 'jagdish', 'girish', 'harish', 'satish', 'avnish',
  'rajnish', 'ankur', 'mayur', 'tushar', 'sagar', 'shekhar', 'kuldeep', 'aman', 'naman', 'gagan',
  'lalit', 'rachit', 'udit', 'vineet', 'puneet', 'navneet', 'ajeet', 'ajit', 'ranjeet', 'hemant',
  'vasant', 'prashant', 'nishant', 'sushant', 'vikrant', 'siddhant', 'vedant', 'devansh', 'shivansh', 'ayansh',
  'reyansh', 'vihaan', 'ishaan', 'ishan', 'lokesh', 'yogesh', 'hitesh', 'ritesh', 'nitesh', 'deepesh',
  'bhupesh', 'umesh', 'kamlesh', 'akhilesh', 'avdhesh', 'kaushal', 'kamal', 'vimal', 'ujjwal'
]);

const FEMALE_GIVEN_NAMES_SET = new Set([
  'प्रीति', 'प्रिया', 'अंकिता', 'नेहा', 'पूजा', 'आरती', 'स्वाति', 'ज्योति', 'कीर्ति', 'स्मृति',
  'कृति', 'श्रुति', 'स्तुति', 'प्रगति', 'अदिति', 'दीप्ति', 'तृप्ति', 'सृष्टि', 'दृष्टि', 'मीनाक्षी',
  'सोनाक्षी', 'साक्षी', 'राखी', 'पल्लवी', 'मानवी', 'जान्हवी', 'जानकी', 'वैष्णवी', 'शांभवी', 'माधवी',
  'राधिका', 'मोनिका', 'सोनिका', 'कनिका', 'अनामिका', 'भूमिका', 'निहारिका', 'नीतिका', 'रीतिका', 'गीतिका',
  'वर्तिका', 'अवंतिका', 'काजल', 'पायल', 'कोमल', 'शीतल', 'आँचल', 'आंचल', 'सोनल', 'कविता',
  'सविता', 'बबीता', 'सुनीता', 'अनीता', 'वनीता', 'विनीता', 'संगीता', 'गीता', 'सीता', 'रीता',
  'ममता', 'नम्रता', 'अमृता', 'सुजाता', 'लता', 'हेमलता', 'आशा', 'निशा', 'दिशा', 'उषा',
  'मनीषा', 'तनिषा', 'अमीषा', 'त्रिशा', 'ईशा', 'रेखा', 'शिखा', 'राधा', 'सुधा', 'वसुधा',
  'मेधा', 'श्रद्धा', 'आस्था', 'निष्ठा', 'ऋचा', 'वर्षा', 'दीक्षा', 'प्रतीक्षा', 'समीक्षा', 'अंजू',
  'मंजू', 'मधु', 'इंदु', 'बिंदु', 'रीना', 'मीना', 'टीना', 'हीना', 'लीना', 'सीमा',
  'गरिमा', 'महिमा', 'पूर्णिमा', 'नीलिमा', 'अरुणिमा', 'प्रतिमा', 'सुषमा', 'करिश्मा', 'कल्पना', 'वंदना',
  'अर्चना', 'साधना', 'आराधना', 'उपासना', 'भावना', 'कामना', 'रचना', 'चेतना', 'प्रेरणा', 'करुणा',
  'अरुणा', 'सपना', 'सुमन', 'किरण', 'सिमरन', 'कंचन', 'नूतन', 'पूनम', 'नीलम', 'कुसुम',
  'रश्मि', 'लक्ष्मी', 'सरस्वती', 'पार्वती', 'दुर्गा', 'गौरी', 'गंगा', 'शालिनी', 'मालिनी', 'कामिनी',
  'दामिनी', 'यामिनी', 'रोहिणी', 'मोहिनी', 'नंदिनी', 'चाँदनी', 'चांदनी', 'रागिनी', 'सरोजिनी', 'पद्मिनी',
  'रुक्मिणी', 'शिवानी', 'भवानी', 'हिमानी', 'सुहानी', 'रानी', 'कल्याणी', 'गायत्री', 'सावित्री', 'अनुष्का',
  'तनिष्का', 'कनिष्का', 'वंशिका', 'अंशिका', 'यशिका', 'इशिका', 'ऋषिका', 'दीपिका', 'मल्लिका', 'अंबिका',
  'शेफाली', 'वैशाली', 'मिताली', 'सोनाली', 'रूपाली', 'दीपाली', 'प्रणाली', 'अंजलि', 'गीतांजलि', 'दिव्या',
  'भव्या', 'नव्या', 'काव्या', 'सौम्या', 'रम्या', 'प्रज्ञा', 'संध्या', 'विद्या', 'आद्या', 'सानिया',
  'तान्या', 'मान्या', 'अनन्या', 'लावण्या', 'सुकन्या', 'सुप्रिया', 'श्रेया', 'रिया', 'जिया', 'दिया',
  'सिया', 'माया', 'छाया', 'जया', 'तनुजा', 'शैलजा', 'गिरिजा', 'नीरजा', 'ऋतु', 'नीतू',
  'रेनू', 'तनु', 'खुशबू', 'पारुल', 'सोनम', 'उर्मिला', 'शर्मिला', 'कमला', 'विमला', 'निर्मला',
  'सरला', 'शकुंतला', 'शीला', 'सुशीला', 'आकांक्षा', 'अभिलाषा',
  'preeti', 'priti', 'priya', 'ankita', 'neha', 'pooja', 'puja', 'aarti', 'arti', 'swati',
  'jyoti', 'kirti', 'smriti', 'kriti', 'shruti', 'stuti', 'pragati', 'aditi', 'deepti', 'dipti',
  'tripti', 'srishti', 'drishti', 'meenakshi', 'sonakshi', 'sakshi', 'rakhi', 'pallavi', 'manvi', 'janhvi',
  'vaishnavi', 'shambhavi', 'madhavi', 'radhika', 'monika', 'monica', 'sonika', 'kanika', 'anamika', 'bhumika',
  'niharika', 'neetika', 'ritika', 'geetika', 'vartika', 'avantika', 'kajal', 'payal', 'komal', 'sheetal',
  'shital', 'aanchal', 'anchal', 'sonal', 'kavita', 'savita', 'babita', 'sunita', 'anita', 'vanita',
  'vinita', 'sangeeta', 'geeta', 'gita', 'sita', 'seeta', 'rita', 'mamta', 'namrata', 'amrita',
  'sujata', 'lata', 'hemlata', 'asha', 'nisha', 'disha', 'usha', 'manisha', 'tanisha', 'amisha',
  'trisha', 'isha', 'rekha', 'shikha', 'radha', 'sudha', 'vasudha', 'medha', 'shraddha', 'aastha',
  'astha', 'nishtha', 'richa', 'varsha', 'deeksha', 'diksha', 'pratiksha', 'samiksha', 'anju', 'manju',
  'madhu', 'indu', 'bindu', 'reena', 'meena', 'tina', 'heena', 'leena', 'seema', 'garima',
  'mahima', 'purnima', 'neelima', 'arunima', 'pratima', 'sushma', 'karishma', 'kalpana', 'vandana', 'archana',
  'sadhana', 'aradhana', 'upasana', 'bhavna', 'bhawna', 'kamna', 'rachna', 'chetna', 'prerana', 'karuna',
  'aruna', 'sapna', 'suman', 'kiran', 'simran', 'kanchan', 'nutan', 'poonam', 'punam', 'neelam',
  'kusum', 'rashmi', 'lakshmi', 'laxmi', 'saraswati', 'parvati', 'durga', 'gauri', 'ganga', 'shalini',
  'malini', 'kamini', 'damini', 'yamini', 'rohini', 'mohini', 'nandini', 'chandni', 'ragini', 'sarojini',
  'padmini', 'rukmini', 'shivani', 'bhavani', 'himani', 'suhani', 'rani', 'kalyani', 'gayatri', 'savitri',
  'anushka', 'tanishka', 'kanishka', 'vanshika', 'anshika', 'yashika', 'ishika', 'rishika', 'deepika', 'dipika',
  'mallika', 'ambika', 'shefali', 'vaishali', 'mitali', 'sonali', 'rupali', 'deepali', 'dipali', 'anjali',
  'geetanjali', 'divya', 'bhavya', 'navya', 'kavya', 'saumya', 'soumya', 'ramya', 'pragya', 'sandhya',
  'vidya', 'aadya', 'saniya', 'tanya', 'manya', 'ananya', 'lavanya', 'sukanya', 'supriya', 'shreya',
  'riya', 'jiya', 'diya', 'siya', 'maya', 'chhaya', 'jaya', 'tanuja', 'shailja', 'girija',
  'neerja', 'ritu', 'neetu', 'renu', 'tanu', 'khushboo', 'khushbu', 'parul', 'sonam', 'urmila',
  'sharmila', 'kamla', 'vimla', 'nirmala', 'sarla', 'shakuntala', 'sheela', 'sushila', 'akanksha', 'abhilasha'
]);

/** Only an explicit gender/sex field can provide a definitive value. */
function parseExplicitBirthGender(value: string): ParsedBirthText['gender'] | undefined {
  const normalized = toAsciiDigits(value).trim().toLowerCase().replace(/[.()]/g, ' ').trim();
  if (/^(?:male|m|man|boy|पुरुष|पुत्र|लड़का|लडका|आदमी|नर)$/.test(normalized)) return 'पुरुष';
  if (/^(?:female|f|woman|girl|स्त्री|महिला|नारी|पुत्री|लड़की|लडकी)$/.test(normalized)) return 'स्त्री';
  if (/^(?:other|nonbinary|non-binary|अन्य|दूसरा|तृतीय)$/.test(normalized)) return 'अन्य';
  return undefined;
}

/** Common first-name associations for preview; NEVER a guaranteed identity. */
export function suggestGenderFromName(name: string): {
  gender?: 'पुरुष' | 'स्त्री';
  source: 'name_suggestion' | 'unknown';
} {
  const tokens = (name || '').toLowerCase().replace(/[.()]/g, ' ')
    .split(/[\s,\-/]+/).map(t => t.trim()).filter(Boolean);
  if (!tokens.length) return { source: 'unknown' };
  const ambiguous = new Set([
    'suman', 'सुमन', 'kiran', 'किरण', 'aman', 'अमन', 'simran', 'सिमरन',
    'kamal', 'कमल', 'komal', 'कोमल', 'madhu', 'मधु', 'indu', 'इंदु',
    'neelam', 'नीलम', 'kanchan', 'कंचन', 'soumya', 'saumya', 'सौम्या',
    'shashi', 'शशि', 'krishna', 'कृष्णा', 'alex', 'sam', 'jaspreet', 'हरप्रीत'
  ]);
  const titles = new Set(['mr', 'mrs', 'ms', 'miss', 'श्री', 'श्रीमती', 'सुश्री', 'कुमारी', 'smt', 'kumari', 'shri', 'sri']);
  const firstName = tokens.find(t => !titles.has(t));
  if (!firstName || ambiguous.has(firstName)) return { source: 'unknown' };
  const male = MALE_GIVEN_NAMES_SET.has(firstName);
  const female = FEMALE_GIVEN_NAMES_SET.has(firstName);
  if (male === female) return { source: 'unknown' };
  return { gender: male ? 'पुरुष' : 'स्त्री', source: 'name_suggestion' };
}

const GROOM_SECTION_HEADER_RE =
  /^(?:\d+[.)\s-]*)?(?:वर(?:\s*का)?(?:\s*विवरण|\s*पक्ष|\s*कुंडली|\s*कुण्डली)?|लड़का(?:\s*विवरण)?|लडका(?:\s*विवरण)?|लड़के\s*का\s*विवरण|चिरंजीवी|चि\.|चि०|दूल्हा|पुरुष\s*विवरण|groom(?:\s*details|\s*info|\s*profile)?|boy(?:\s*details|\s*info|\s*profile)?|male(?:\s*details|\s*profile)?|ladka(?:\s*details)?|var(?:\s*vivaran|\s*details)?|dulha)\s*[:：=\-–—]*$/i;

const BRIDE_SECTION_HEADER_RE =
  /^(?:\d+[.)\s-]*)?(?:वधू(?:\s*का)?(?:\s*विवरण|\s*पक्ष|\s*कुंडली|\s*कुण्डली)?|वधु(?:\s*का)?(?:\s*विवरण|\s*पक्ष)?|कन्या(?:\s*का)?(?:\s*विवरण|\s*पक्ष|\s*कुंडली|\s*कुण्डली)?|लड़की(?:\s*विवरण)?|लडकी(?:\s*विवरण)?|लड़की\s*का\s*विवरण|सौभाग्यकांक्षिणी|सौ\.|सौ०|दुल्हन|स्त्री\s*विवरण|bride(?:\s*details|\s*info|\s*profile)?|girl(?:\s*details|\s*info|\s*profile)?|female(?:\s*details|\s*profile)?|ladki(?:\s*details)?|vadhu(?:\s*vivaran|\s*details)?|kanya(?:\s*vivaran|\s*details)?|dulhan)\s*[:：=\-–—]*$/i;

const GROOM_INLINE_PREFIX_RE =
  /^(?:\d+[.)\s-]*)?(?:वर|लड़का|लडका|लड़के|दूल्हा|चिरंजीवी|चि\.|चि०|groom|boy|ladka|var|dulha)(?:\s*(?:का|की|के|विवरण|details|info))?(?:\s+(name|dob|date\s*of\s*birth|birth\s*date|date|tob|time\s*of\s*birth|birth\s*time|time|pob|place\s*of\s*birth|birth\s*place|place|city|नाम|जन्म\s*तिथि|जन्मतिथि|तारीख|दिनांक|जन्म\s*समय|जन्मसमय|समय|जन्म\s*स्थान|जन्मस्थान|स्थान|शहर|janam\s*tithi|janam\s*samay|janam\s*sthan))?\s*[:：=\-–—]\s*(.+)$/i;

const BRIDE_INLINE_PREFIX_RE =
  /^(?:\d+[.)\s-]*)?(?:वधू|वधु|कन्या|लड़की|लडकी|दुल्हन|सौभाग्यकांक्षिणी|सौ\.|सौ०|bride|girl|ladki|vadhu|kanya|dulhan)(?:\s*(?:का|की|के|विवरण|details|info))?(?:\s+(name|dob|date\s*of\s*birth|birth\s*date|date|tob|time\s*of\s*birth|birth\s*time|time|pob|place\s*of\s*birth|birth\s*place|place|city|नाम|जन्म\s*तिथि|जन्मतिथि|तारीख|दिनांक|जन्म\s*समय|जन्मसमय|समय|जन्म\s*स्थान|जन्मस्थान|स्थान|शहर|janam\s*tithi|janam\s*samay|janam\s*sthan))?\s*[:：=\-–—]\s*(.+)$/i;

function detectPersonGenderSignal(
  parsed: ParsedBirthText,
  rawLines: string[]
): 'male' | 'female' | 'unknown' {
  let maleScore = 0;
  let femaleScore = 0;

  const fullRaw = rawLines.join(' ').toLowerCase();
  if (/(?:^|\s)(?:वर|लड़का|लडका|पुत्र|चिरंजीवी|चि\.|चि०|दूल्हा|पुरुष|groom|boy|male|ladka|dulha)(?:\s|:|,|$)/i.test(fullRaw)) {
    maleScore += 80;
  }
  if (/(?:^|\s)(?:वधू|वधु|कन्या|लड़की|लडकी|पुत्री|सौभाग्यकांक्षिणी|सौ\.|सौ०|कुमारी|सुश्री|श्रीमती|दुल्हन|स्त्री|महिला|bride|girl|female|ladki|vadhu|kanya|dulhan|miss|mrs|smt|kumari|sushri)(?:\s|:|,|$)/i.test(fullRaw)) {
    femaleScore += 80;
  }

  if (parsed.name) {
    const tokens = parsed.name
      .split(/[\s,.\-()/]+/)
      .map(t => t.trim().toLowerCase())
      .filter(Boolean);

    for (const tok of tokens) {
      if (['कुमारी', 'सुश्री', 'श्रीमती', 'सौ', 'सौ०', 'देवी', 'कौर', 'बेगम', 'miss', 'ms', 'mrs', 'smt', 'kumari', 'sushri', 'devi', 'kaur'].includes(tok)) {
        femaleScore += 65;
      }
      if (['श्री', 'श्रीमान', 'चिरंजीवी', 'चि', 'चि०', 'कुमार', 'सिंह', 'लाल', 'प्रसाद', 'दत्त', 'नाथ', 'mr', 'shri', 'sri', 'kumar', 'singh', 'prasad', 'dutt'].includes(tok)) {
        maleScore += 45;
      }
      if (FEMALE_GIVEN_NAMES_SET.has(tok)) {
        femaleScore += 60;
      }
      if (MALE_GIVEN_NAMES_SET.has(tok)) {
        maleScore += 60;
      }
    }
  }

  if (maleScore > femaleScore && maleScore >= 45) return 'male';
  if (femaleScore > maleScore && femaleScore >= 45) return 'female';
  return 'unknown';
}

function classifySingleLineContentType(line: string): {
  hasDate: boolean;
  hasTime: boolean;
  isPlace: boolean;
  isName: boolean;
} {
  const dateRe =
    /^(?:dob|d\.o\.b\.?|date\s*of\s*birth|birth\s*date|date|जन्म\s*तिथि|जन्मतिथि|जन्म\s*दिनांक|जन्म\s*तारीख|तारीख|दिनांक|janam\s*(?:tithi|tarikh)|janm\s*(?:tithi|date))\s*[:：=\-]\s*(.+)$/i;
  const timeRe =
    /^(?:tob|t\.o\.b\.?|time\s*of\s*birth|birth\s*time|time|जन्म\s*समय|जन्मसमय|समय|janam\s*samay|janm\s*time)\s*[:：=\-]\s*(.+)$/i;
  const nameRe =
    /^(?:name|full\s*name|person\s*name|नाम|जातक(?:\s*का\s*नाम)?)\s*[:：=\-]\s*(.+)$/i;
  const placeRe =
    /^(?:pob|p\.o\.b\.?|place\s*of\s*birth|birth\s*place|place|city|location|state|जन्म\s*स्थान|जन्मस्थान|स्थान|शहर|जिला|जनपद|राज्य|janam\s*(?:sthan|place)|janm\s*(?:sthan|place))\s*[:：=\-]\s*(.+)$/i;

  if (nameRe.test(line)) return { hasDate: false, hasTime: false, isPlace: false, isName: true };
  if (placeRe.test(line)) return { hasDate: false, hasTime: false, isPlace: true, isName: false };
  if (dateRe.test(line)) return { hasDate: true, hasTime: false, isPlace: false, isName: false };
  if (timeRe.test(line)) return { hasDate: false, hasTime: true, isPlace: false, isName: false };

  const dExt = extractDatesFromText(line);
  const hasDate = dExt.dates.length > 0 || dExt.ambiguous;
  const tExt = extractTimesFromText(dExt.strippedText);
  const hasTime = tExt.times.length > 0;
  const rem = tExt.strippedText.replace(/^[,;:\-–—*•\s]+|[,;:\-–—*•\s]+$/g, '').trim();

  if (hasDate || hasTime) {
    if (!rem) {
      return { hasDate, hasTime, isPlace: false, isName: false };
    }
    const sc = scoreCandidateLine(rem);
    return {
      hasDate,
      hasTime,
      isPlace: sc.placeScore > sc.nameScore + 15,
      isName: sc.nameScore >= sc.placeScore - 15
    };
  }

  const sc = scoreCandidateLine(line);
  if (sc.placeScore > sc.nameScore + 15) {
    return { hasDate: false, hasTime: false, isPlace: true, isName: false };
  }
  return { hasDate: false, hasTime: false, isPlace: false, isName: true };
}

/**
 * Combined Groom + Bride Offline Birth Details Parser
 * Supports:
 * 1. Labeled sections (वर / वधू / कन्या / लड़का / लड़की / Groom / Bride / Boy / Girl) in ANY section order
 * 2. Inline role-prefixed lines (grouped or interleaved)
 * 3. Unlabeled two-person blocks (blank-line separated or 8 sequential lines in any internal field order)
 * 4. Strict offline database location verification for both Groom & Bride
 * 5. Never swaps Groom & Bride data; requires explicit user confirmation when role/place/field is ambiguous
 */
export function parseOfflineCoupleBirthText(input: string): ParsedCoupleBirthText {
  const raw = toAsciiDigits(input || '').replace(/\r/g, '').trim();
  if (!raw) {
    const emptyGroom = parseOfflineBirthText('');
    const emptyBride = parseOfflineBirthText('');
    return {
      groom: emptyGroom,
      bride: emptyBride,
      groomRoleConfidence: 'positional_unconfirmed',
      requiresConfirmation: true,
      requiresRoleConfirmation: true,
      isBothFullyVerified: false,
      warnings: ['कृपया वर और वधू का जन्म विवरण पेस्ट करें।']
    };
  }

  const allRawLines = raw.split('\n').map(l => l.trim());
  const groomLines: string[] = [];
  const brideLines: string[] = [];
  const unassignedBlocks: string[][] = [];
  let currentRole: 'groom' | 'bride' | null = null;
  let currentUnassignedBlock: string[] = [];
  let hasExplicitRoleMarker = false;

  for (const rawLine of allRawLines) {
    if (!rawLine || /^[-=_*~•]{2,}$/.test(rawLine)) {
      if (!currentRole && currentUnassignedBlock.length > 0) {
        unassignedBlocks.push(currentUnassignedBlock);
        currentUnassignedBlock = [];
      }
      continue;
    }

    // 1. Check standalone section headers (e.g. "वर विवरण:", "वधू विवरण:", "Boy Details", "Girl Details")
    if (GROOM_SECTION_HEADER_RE.test(rawLine)) {
      if (!currentRole && currentUnassignedBlock.length > 0) {
        unassignedBlocks.push(currentUnassignedBlock);
        currentUnassignedBlock = [];
      }
      currentRole = 'groom';
      hasExplicitRoleMarker = true;
      continue;
    }

    if (BRIDE_SECTION_HEADER_RE.test(rawLine)) {
      if (!currentRole && currentUnassignedBlock.length > 0) {
        unassignedBlocks.push(currentUnassignedBlock);
        currentUnassignedBlock = [];
      }
      currentRole = 'bride';
      hasExplicitRoleMarker = true;
      continue;
    }

    // 2. Check inline role-prefixed lines (e.g. "वर का नाम: ...", "वधू जन्मतिथि: ...", "वर: गणेश, 15/12/1997, ...")
    const groomInlineMatch = rawLine.match(GROOM_INLINE_PREFIX_RE);
    if (groomInlineMatch) {
      hasExplicitRoleMarker = true;
      currentRole = 'groom';
      const fieldLabel = groomInlineMatch[1]?.trim();
      const fieldVal = groomInlineMatch[2]?.trim();
      if (fieldLabel && fieldVal) {
        groomLines.push(`${fieldLabel}: ${fieldVal}`);
      } else if (fieldVal) {
        // Could be comma/semicolon separated full birth details on one line
        const parts = fieldVal.split(/[,;|]/).map(p => p.trim()).filter(Boolean);
        if (parts.length >= 3) {
          groomLines.push(...parts);
        } else {
          groomLines.push(fieldVal);
        }
      }
      continue;
    }

    const brideInlineMatch = rawLine.match(BRIDE_INLINE_PREFIX_RE);
    if (brideInlineMatch) {
      hasExplicitRoleMarker = true;
      currentRole = 'bride';
      const fieldLabel = brideInlineMatch[1]?.trim();
      const fieldVal = brideInlineMatch[2]?.trim();
      if (fieldLabel && fieldVal) {
        brideLines.push(`${fieldLabel}: ${fieldVal}`);
      } else if (fieldVal) {
        const parts = fieldVal.split(/[,;|]/).map(p => p.trim()).filter(Boolean);
        if (parts.length >= 3) {
          brideLines.push(...parts);
        } else {
          brideLines.push(fieldVal);
        }
      }
      continue;
    }

    // 3. Assign to active role section or collect into unassigned block
    if (currentRole === 'groom') {
      groomLines.push(rawLine);
    } else if (currentRole === 'bride') {
      brideLines.push(rawLine);
    } else {
      currentUnassignedBlock.push(rawLine);
    }
  }

  if (!currentRole && currentUnassignedBlock.length > 0) {
    unassignedBlocks.push(currentUnassignedBlock);
  }

  let groomParsed: ParsedBirthText;
  let brideParsed: ParsedBirthText;
  let groomRoleConfidence: 'explicit' | 'inferred_gender' | 'positional_unconfirmed' = 'explicit';
  let requiresRoleConfirmation = false;
  const coupleWarnings: string[] = [];

  if (hasExplicitRoleMarker) {
    // If one role was explicitly labeled and the other block was before the label, assign the unassigned block to the missing role
    if (groomLines.length > 0 && brideLines.length === 0 && unassignedBlocks.length > 0) {
      brideLines.push(...unassignedBlocks.flat());
      requiresRoleConfirmation = true;
      groomRoleConfidence = 'positional_unconfirmed';
    } else if (brideLines.length > 0 && groomLines.length === 0 && unassignedBlocks.length > 0) {
      groomLines.push(...unassignedBlocks.flat());
      requiresRoleConfirmation = true;
      groomRoleConfidence = 'positional_unconfirmed';
    }
    groomParsed = parseOfflineBirthText(groomLines.join('\n'));
    brideParsed = parseOfflineBirthText(brideLines.join('\n'));
  } else {
    // Unlabeled input: split into two person blocks
    let blockA: string[] = [];
    let blockB: string[] = [];

    if (unassignedBlocks.length >= 2) {
      blockA = unassignedBlocks[0];
      blockB = unassignedBlocks.slice(1).flat();
    } else {
      // Single contiguous block of lines — split using slot saturation (Name, Date, Time, Place)
      const flatLines = unassignedBlocks.flat();
      const expandedLines: string[] = [];
      for (const l of flatLines) {
        const commaParts = l.split(/[;|]/).map(x => x.trim()).filter(Boolean);
        expandedLines.push(...commaParts);
      }

      let seenDate = false;
      let seenTime = false;
      let seenPlace = false;
      let seenName = false;
      let splitIndex = -1;

      for (let i = 0; i < expandedLines.length; i++) {
        const cls = classifySingleLineContentType(expandedLines[i]);
        const duplicateDate = cls.hasDate && seenDate;
        const duplicateTime = cls.hasTime && seenTime;
        const duplicatePlace = cls.isPlace && seenPlace;
        const duplicateName = cls.isName && seenName;
        const filledCount =
          (seenDate ? 1 : 0) + (seenTime ? 1 : 0) + (seenPlace ? 1 : 0) + (seenName ? 1 : 0);

        if (
          i > 0 &&
          (filledCount === 4 ||
            ((duplicateDate || duplicateTime || duplicatePlace || duplicateName) && filledCount >= 2))
        ) {
          splitIndex = i;
          break;
        }

        if (cls.hasDate) seenDate = true;
        if (cls.hasTime) seenTime = true;
        if (cls.isPlace) seenPlace = true;
        if (cls.isName) seenName = true;
      }

      if (splitIndex !== -1) {
        blockA = expandedLines.slice(0, splitIndex);
        blockB = expandedLines.slice(splitIndex);
      } else if (expandedLines.length >= 6) {
        const half = Math.ceil(expandedLines.length / 2);
        blockA = expandedLines.slice(0, half);
        blockB = expandedLines.slice(half);
      } else {
        blockA = expandedLines;
        blockB = [];
      }
    }

    const parsedA = parseOfflineBirthText(blockA.join('\n'));
    const parsedB = parseOfflineBirthText(blockB.join('\n'));

    const genderA = detectPersonGenderSignal(parsedA, blockA);
    const genderB = detectPersonGenderSignal(parsedB, blockB);

    if (genderA === 'male' && genderB === 'female') {
      groomParsed = parsedA;
      brideParsed = parsedB;
      groomRoleConfidence = 'inferred_gender';
      requiresRoleConfirmation = false;
    } else if (genderA === 'female' && genderB === 'male') {
      // Prevent swapping: even if Bride was pasted first without section header, assign Female -> bride and Male -> groom
      groomParsed = parsedB;
      brideParsed = parsedA;
      groomRoleConfidence = 'inferred_gender';
      requiresRoleConfirmation = false;
    } else if (
      (genderA === 'female' && genderB !== 'female') ||
      (genderB === 'male' && genderA !== 'male')
    ) {
      groomParsed = parsedB;
      brideParsed = parsedA;
      groomRoleConfidence = 'positional_unconfirmed';
      requiresRoleConfirmation = true;
      coupleWarnings.push(
        'बिना लेबल वाले विवरण में वर और वधू की भूमिका पूर्णतः स्पष्ट नहीं है — कृपया प्रीव्यू में वर एवं वधू की पुष्टि करें।'
      );
    } else {
      groomParsed = parsedA;
      brideParsed = parsedB;
      groomRoleConfidence = 'positional_unconfirmed';
      requiresRoleConfirmation = true;
      coupleWarnings.push(
        'बिना लेबल वाले विवरण में वर और वधू की भूमिका स्पष्ट नहीं है — कृपया प्रीव्यू में वर एवं वधू के विवरण की पुष्टि करें।'
      );
    }
  }

  for (const w of groomParsed.warnings) {
    coupleWarnings.push(`वर: ${w}`);
  }
  for (const w of brideParsed.warnings) {
    coupleWarnings.push(`वधू: ${w}`);
  }

  const isBothFullyVerified = Boolean(
    groomParsed.isFullyVerified &&
      brideParsed.isFullyVerified &&
      !requiresRoleConfirmation
  );

  const requiresConfirmation =
    !groomParsed.isFullyVerified ||
    !brideParsed.isFullyVerified ||
    requiresRoleConfirmation;

  return {
    groom: groomParsed,
    bride: brideParsed,
    groomRoleConfidence,
    requiresConfirmation,
    requiresRoleConfirmation,
    isBothFullyVerified,
    warnings: coupleWarnings
  };
}

