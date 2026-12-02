/**
 * Comprehensive Offline Worldwide Cities & Locations Database
 * High-precision coordinates, Devanagari Hindi names, state/province, country,
 * standard decimal timezone offsets, and authoritative IANA timezone identifiers.
 * Designed for 100% offline accuracy in Panchang, Kundli, Matching, Muhurat, BTR, and PDF calculations.
 */

import {
  queryLocations,
  getLocationById,
  getLocationDatabaseMetadata,
  getIndianStatesList,
  upsertAdministrativeLocations,
  resolveAuthoritativeLocation,
  ingestCompactLocationShard,
  resetDynamicLocationShards
} from './locationDatabase.ts';
import type {
  LocationQueryOptions,
  CompactLocationShardRow,
  LocationDatabaseMetadata,
  IndianStateSummary
} from './locationDatabase.ts';

export {
  queryLocations,
  getLocationById,
  getLocationDatabaseMetadata,
  getIndianStatesList,
  upsertAdministrativeLocations,
  resolveAuthoritativeLocation,
  ingestCompactLocationShard,
  resetDynamicLocationShards
};
export type {
  LocationQueryOptions,
  CompactLocationShardRow,
  LocationDatabaseMetadata,
  IndianStateSummary
};

export interface CityLocation {
  locationId?: string;    // Unique stable location identifier (e.g. 'IN-UK-RUDRAPRAYAG', 'INTL-US-NYC')
  name: string;
  hindiName: string;
  district?: string;      // Administrative district / county (English)
  districtHindi?: string; // Administrative district / county (Hindi)
  state: string;
  stateHindi?: string;
  country: string;
  countryHindi?: string;
  latitude: number;
  longitude: number;
  timezone: number;       // Standard UTC offset in decimal hours (e.g. 5.5, -5.0, +1.0)
  timezoneId: string;     // Valid IANA identifier e.g. 'Asia/Kolkata', 'America/New_York'
  aliases?: string[];     // Alternative historical or vernacular names
  adminHierarchy?: string;// e.g. 'India > Uttarakhand > Rudraprayag District'
  importanceRank?: number;// Search ordering rank (1 = highest)
  dataSource?: string;    // Authoritative dataset source
  datasetVersion?: string;// Dataset version tag
  isCustom?: boolean;
}

export const CityLocation = {};

const RAW_OFFLINE_CITIES: CityLocation[] = [
  // ==========================================
  // 1. Vedic Shrines, 12 Jyotirlingas & Himalayan Centers
  // ==========================================
  { name: 'Ujjain', hindiName: 'उज्जैन (अवन्तिका - महाकाल ज्योतिर्लिंग)', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 23.1765, longitude: 75.7885, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Ujjayini', 'Avanti', 'Mahakaleshwar'] },
  { name: 'Varanasi', hindiName: 'वाराणसी (काशी विश्वनाथ)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 25.3176, longitude: 82.9739, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Kashi', 'Banaras', 'Benares'] },
  { name: 'Haridwar', hindiName: 'हरिद्वार (मायापुरी - हर की पौड़ी)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.9457, longitude: 78.1642, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Hardwar', 'Mayapuri'] },
  { name: 'Rishikesh', hindiName: 'ऋषिकेश (तपोभूमि)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.0869, longitude: 78.2676, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Hrishikesh'] },
  { name: 'Dehradun', hindiName: 'देहरादून (द्रोणनगरी)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.3165, longitude: 78.0322, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Dehra Doon'] },
  { name: 'Badrinath', hindiName: 'बद्रीनाथ धाम (विशाल बद्री)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.7433, longitude: 79.4938, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Badri', 'Badrinath Dham'] },
  { name: 'Kedarnath', hindiName: 'केदारनाथ धाम (द्वादश ज्योतिर्लिंग)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.7352, longitude: 79.0669, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Kedar', 'Kedarnath Dham'] },
  { name: 'Gangotri', hindiName: 'गंगोत्री धाम (भागीरथी उद्गम)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.9947, longitude: 78.9398, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Gangotri Dham'] },
  { name: 'Yamunotri', hindiName: 'यमुनोत्री धाम (कालिन्दी उद्गम)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 31.0140, longitude: 78.4600, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Yamunotri Dham'] },
  { name: 'Srinagar Garhwal', hindiName: 'श्रीनगर गढ़वाल (कमलेश्वर महादेव)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.2223, longitude: 78.7845, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Srinagar UK', 'Garhwal'] },
  { name: 'Pauri', hindiName: 'पौड़ी गढ़वाल', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.1472, longitude: 78.7816, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Pauri Garhwal'] },
  { name: 'Tehri', hindiName: 'नई टिहरी', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.3923, longitude: 78.4808, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['New Tehri', 'Tehri Garhwal'] },
  { name: 'Rudraprayag', hindiName: 'रुद्रप्रयाग संगम', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.2858, longitude: 78.9806, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Rudra Prayag'] },
  { name: 'Chamoli', hindiName: 'चमोली (गोपेश्वर)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.4079, longitude: 79.3248, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Gopeshwar', 'Chamoli Garhwal'] },
  { name: 'Uttarkashi', hindiName: 'उत्तरकाशी (सौम्य काशी)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.7268, longitude: 78.4354, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Uttar Kashi'] },
  { name: 'Joshimath', hindiName: 'जोशीमठ (ज्योतिर्मठ शंकराचार्य पीठ)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 30.5564, longitude: 79.5663, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Jyotirmath'] },
  { name: 'Kotdwar', hindiName: 'कोटद्वार (कण्वाश्रम)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.7465, longitude: 78.5298, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Kotdwara'] },
  { name: 'Nainital', hindiName: 'नैनीताल (नैना देवी)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.3919, longitude: 79.4542, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Naini Tal'] },
  { name: 'Almora', hindiName: 'अल्मोड़ा (जागेश्वर धाम)', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.5971, longitude: 79.6591, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Jageshwar'] },
  { name: 'Haldwani', hindiName: 'हल्द्वानी-काठगोदाम', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.2183, longitude: 79.5130, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Kathgodam'] },
  { name: 'Pithoragarh', hindiName: 'पिथौरागढ़', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.5829, longitude: 80.2182, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Roorkee', hindiName: 'रुड़की', state: 'Uttarakhand', country: 'India', countryHindi: 'भारत', latitude: 29.8543, longitude: 77.8880, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Ayodhya', hindiName: 'अयोध्या धाम (श्रीराम जन्मभूमि)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 26.7922, longitude: 82.1998, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Faizabad', 'Saket'] },
  { name: 'Mathura', hindiName: 'मथुरा (श्रीकृष्ण जन्मस्थान)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 27.4924, longitude: 77.6737, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Braj'] },
  { name: 'Vrindavan', hindiName: 'वृन्दावन धाम', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 27.5822, longitude: 77.7006, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Brindavan'] },
  { name: 'Prayagraj', hindiName: 'प्रयागराज (तीर्थराज त्रिवेणी)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 25.4358, longitude: 81.8463, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Allahabad', 'Prayag', 'Ilahabad'] },
  { name: 'Puri', hindiName: 'पुरी (जगन्नाथ धाम)', state: 'Odisha', country: 'India', countryHindi: 'भारत', latitude: 19.8135, longitude: 85.8312, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Jagannath Puri', 'Purushottam Kshetra'] },
  { name: 'Rameswaram', hindiName: 'रामेश्वरम धाम (ज्योतिर्लिंग)', state: 'Tamil Nadu', country: 'India', countryHindi: 'भारत', latitude: 9.2876, longitude: 79.3129, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Rameshwaram'] },
  { name: 'Dwarka', hindiName: 'द्वारका धाम (द्वारकाधीश)', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 22.2442, longitude: 68.9685, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Dwaraka', 'Dwarkadhish'] },
  { name: 'Somnath', hindiName: 'सोमनाथ पाटन (प्रथम ज्योतिर्लिंग)', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 20.8880, longitude: 70.4010, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Prabhas Patan', 'Veraval'] },
  { name: 'Mallikarjuna', hindiName: 'मल्लिकार्जुन (श्रीशैलम ज्योतिर्लिंग)', state: 'Andhra Pradesh', country: 'India', countryHindi: 'भारत', latitude: 16.0747, longitude: 78.8682, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Srisailam'] },
  { name: 'Bhimashankar', hindiName: 'भीमाशंकर (ज्योतिर्लिंग)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.0722, longitude: 73.5358, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Trimbakeshwar', hindiName: 'त्र्यम्बकेश्वर (ज्योतिर्लिंग)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.9328, longitude: 73.5308, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Nashik', 'Trimbak'] },
  { name: 'Baidyanath', hindiName: 'बैद्यनाथ धाम (देवघर ज्योतिर्लिंग)', state: 'Jharkhand', country: 'India', countryHindi: 'भारत', latitude: 24.4927, longitude: 86.7001, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Deoghar', 'Vaidyanath'] },
  { name: 'Grishneshwar', hindiName: 'घृष्णेश्वर (एलोरा ज्योतिर्लिंग)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 20.0238, longitude: 75.1793, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Ghrishneshwar', 'Ellora'] },
  { name: 'Nageshwar', hindiName: 'नागेश्वर (दारुकावन ज्योतिर्लिंग)', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 22.3347, longitude: 69.0558, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Tirupati', hindiName: 'तिरुपति (श्री वेंकटेश्वर बालाजी)', state: 'Andhra Pradesh', country: 'India', countryHindi: 'भारत', latitude: 13.6288, longitude: 79.4192, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Tirumala', 'Balaji'] },
  { name: 'Gaya', hindiName: 'बोधगया / गया (विष्णुपद पितृतीर्थ)', state: 'Bihar', country: 'India', countryHindi: 'भारत', latitude: 24.7955, longitude: 85.0002, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Bodh Gaya', 'Vishnupad'] },
  { name: 'Nashik', hindiName: 'नासिक (गोदावरी तट)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.9975, longitude: 73.7898, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Nasik', 'Panchavati'] },
  { name: 'Shirdi', hindiName: 'शिरडी (साईं धाम)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.7668, longitude: 74.4762, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Omkareshwar', hindiName: 'ओंकारेश्वर (नर्मदा ज्योतिर्लिंग)', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 22.2464, longitude: 76.1517, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Mandhata'] },
  { name: 'Pushkar', hindiName: 'पुष्कर (ब्रह्मा मन्दिर तीर्थ)', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 26.4897, longitude: 74.5511, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Kurukshetra', hindiName: 'कुरुक्षेत्र (गीता स्थली धर्मक्षेत्र)', state: 'Haryana', country: 'India', countryHindi: 'भारत', latitude: 29.9695, longitude: 76.8783, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Jyotisar', 'Thanesar'] },
  { name: 'Madurai', hindiName: 'मदुरै (मीनाक्षी सुन्दरेश्वर)', state: 'Tamil Nadu', country: 'India', countryHindi: 'भारत', latitude: 9.9252, longitude: 78.1198, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Kanchipuram', hindiName: 'कांचीपुरम (मोक्षदायिनी कांची)', state: 'Tamil Nadu', country: 'India', countryHindi: 'भारत', latitude: 12.8342, longitude: 79.7036, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Conjeevaram'] },
  { name: 'Udupi', hindiName: 'उडुपी (श्रीकृष्ण मन्दिर)', state: 'Karnataka', country: 'India', countryHindi: 'भारत', latitude: 13.3409, longitude: 74.7421, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Kamakhya', hindiName: 'कामाख्या धाम (गुवाहाटी शक्तिपीठ)', state: 'Assam', country: 'India', countryHindi: 'भारत', latitude: 26.1664, longitude: 91.7052, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Guwahati', 'Nilachal'] },

  // ==========================================
  // 2. Indian Metros, State Capitals & Major Hubs
  // ==========================================
  { name: 'New Delhi', hindiName: 'नई दिल्ली (राजधानी)', state: 'Delhi', country: 'India', countryHindi: 'भारत', latitude: 28.6139, longitude: 77.2090, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Delhi', 'Dilli', 'NCR'] },
  { name: 'Mumbai', hindiName: 'मुम्बई', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.0760, longitude: 72.8777, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Bombay', 'बम्बई'] },
  { name: 'Bengaluru', hindiName: 'बेंगलुरु', state: 'Karnataka', country: 'India', countryHindi: 'भारत', latitude: 12.9716, longitude: 77.5946, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Bangalore'] },
  { name: 'Kolkata', hindiName: 'कोलकाता', state: 'West Bengal', country: 'India', countryHindi: 'भारत', latitude: 22.5726, longitude: 88.3639, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Calcutta', 'कलकत्ता'] },
  { name: 'Chennai', hindiName: 'चेन्नई', state: 'Tamil Nadu', country: 'India', countryHindi: 'भारत', latitude: 13.0827, longitude: 80.2707, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Madras', 'मद्रास'] },
  { name: 'Hyderabad', hindiName: 'हैदराबाद', state: 'Telangana', country: 'India', countryHindi: 'भारत', latitude: 17.3850, longitude: 78.4867, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Secunderabad', 'Bhagyanagar'] },
  { name: 'Ahmedabad', hindiName: 'अहमदाबाद (कर्णावती)', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 23.0225, longitude: 72.5714, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Karnavati', 'Amdavad'] },
  { name: 'Pune', hindiName: 'पुणे', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 18.5204, longitude: 73.8567, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Poona', 'पूना'] },
  { name: 'Surat', hindiName: 'सूरत', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 21.1702, longitude: 72.8311, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Jaipur', hindiName: 'जयपुर (गुलाबी नगरी)', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 26.9124, longitude: 75.7873, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Pink City'] },
  { name: 'Lucknow', hindiName: 'लखनऊ (लक्ष्मणपुरी)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 26.8467, longitude: 80.9462, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Laxmanpuri'] },
  { name: 'Kanpur', hindiName: 'कानपुर', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 26.4499, longitude: 80.3319, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Cawnpore'] },
  { name: 'Nagpur', hindiName: 'नागपुर', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 21.1458, longitude: 79.0882, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Indore', hindiName: 'इन्दौर (अहिल्या नगरी)', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 22.7196, longitude: 75.8577, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Bhopal', hindiName: 'भोपाल (भोजपाल)', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 23.2599, longitude: 77.4126, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Bhojpal'] },
  { name: 'Patna', hindiName: 'पटना (पाटलिपुत्र)', state: 'Bihar', country: 'India', countryHindi: 'भारत', latitude: 25.5941, longitude: 85.1376, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Pataliputra'] },
  { name: 'Vadodara', hindiName: 'वडोदरा', state: 'Gujarat', country: 'India', countryHindi: 'भारत', latitude: 22.3072, longitude: 73.1812, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Baroda', 'बड़ौदा'] },
  { name: 'Chandigarh', hindiName: 'चण्डीगढ़', state: 'Chandigarh', country: 'India', countryHindi: 'भारत', latitude: 30.7333, longitude: 76.7794, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Ludhiana', hindiName: 'लुधियाना', state: 'Punjab', country: 'India', countryHindi: 'भारत', latitude: 30.9010, longitude: 75.8573, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Amritsar', hindiName: 'अमृतसर (स्वर्ण मन्दिर)', state: 'Punjab', country: 'India', countryHindi: 'भारत', latitude: 31.6340, longitude: 74.8723, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Agra', hindiName: 'आगरा', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 27.1767, longitude: 78.0081, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Meerut', hindiName: 'मेरठ', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 28.9845, longitude: 77.7064, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Noida', hindiName: 'नोएडा', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 28.5355, longitude: 77.3910, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Greater Noida'] },
  { name: 'Gurugram', hindiName: 'गुरुग्राम', state: 'Haryana', country: 'India', countryHindi: 'भारत', latitude: 28.4595, longitude: 77.0266, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Gurgaon', 'गुडगांव'] },
  { name: 'Faridabad', hindiName: 'फरीदाबाद', state: 'Haryana', country: 'India', countryHindi: 'भारत', latitude: 28.4089, longitude: 77.3178, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Gorakhpur', hindiName: 'गोरखपुर (गोरखनाथ धाम)', state: 'Uttar Pradesh', country: 'India', countryHindi: 'भारत', latitude: 26.7606, longitude: 83.3732, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Gorakhnath'] },
  { name: 'Shimla', hindiName: 'शिमला', state: 'Himachal Pradesh', country: 'India', countryHindi: 'भारत', latitude: 31.1048, longitude: 77.1734, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Simla'] },
  { name: 'Dharamshala', hindiName: 'धर्मशाला', state: 'Himachal Pradesh', country: 'India', countryHindi: 'भारत', latitude: 32.2190, longitude: 76.3234, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Srinagar', hindiName: 'श्रीनगर (कश्मीर)', state: 'Jammu & Kashmir', country: 'India', countryHindi: 'भारत', latitude: 34.0837, longitude: 74.7973, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Kashmir'] },
  { name: 'Jammu', hindiName: 'जम्मू (वैष्णो देवी आधार)', state: 'Jammu & Kashmir', country: 'India', countryHindi: 'भारत', latitude: 32.7266, longitude: 74.8570, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Katra', 'Vaishno Devi'] },
  { name: 'Leh', hindiName: 'लेह (लद्दाख)', state: 'Ladakh', country: 'India', countryHindi: 'भारत', latitude: 34.1526, longitude: 77.5771, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Ladakh'] },
  { name: 'Ranchi', hindiName: 'राँची', state: 'Jharkhand', country: 'India', countryHindi: 'भारत', latitude: 23.3441, longitude: 85.3096, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Jamshedpur', hindiName: 'जमशेदपुर (टाटानगर)', state: 'Jharkhand', country: 'India', countryHindi: 'भारत', latitude: 22.8046, longitude: 86.2029, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Tatanagar'] },
  { name: 'Raipur', hindiName: 'रायपुर', state: 'Chhattisgarh', country: 'India', countryHindi: 'भारत', latitude: 21.2514, longitude: 81.6296, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Bilaspur', hindiName: 'बिलासपुर', state: 'Chhattisgarh', country: 'India', countryHindi: 'भारत', latitude: 22.0797, longitude: 82.1409, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Bhubaneswar', hindiName: 'भुवनेश्वर (एकाम्र क्षेत्र)', state: 'Odisha', country: 'India', countryHindi: 'भारत', latitude: 20.2961, longitude: 85.8245, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Cuttack', hindiName: 'कटक', state: 'Odisha', country: 'India', countryHindi: 'भारत', latitude: 20.4625, longitude: 85.8828, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Guwahati', hindiName: 'गुवाहाटी (प्रागज्योतिषपुर)', state: 'Assam', country: 'India', countryHindi: 'भारत', latitude: 26.1445, longitude: 91.7362, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Gauhati'] },
  { name: 'Shillong', hindiName: 'शिलांग', state: 'Meghalaya', country: 'India', countryHindi: 'भारत', latitude: 25.5788, longitude: 91.8933, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Panaji', hindiName: 'पणजी (गोवा)', state: 'Goa', country: 'India', countryHindi: 'भारत', latitude: 15.4909, longitude: 73.8278, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Goa'] },
  { name: 'Mangalore', hindiName: 'मंगलुरु', state: 'Karnataka', country: 'India', countryHindi: 'भारत', latitude: 12.9141, longitude: 74.8560, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Mangaluru'] },
  { name: 'Mysuru', hindiName: 'मैसूरु', state: 'Karnataka', country: 'India', countryHindi: 'भारत', latitude: 12.2958, longitude: 76.6394, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Mysore'] },
  { name: 'Coimbatore', hindiName: 'कोयम्बटूर', state: 'Tamil Nadu', country: 'India', countryHindi: 'भारत', latitude: 11.0168, longitude: 76.9558, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Thiruvananthapuram', hindiName: 'तिरुवनन्तपुरम (पद्मनाभस्वामी)', state: 'Kerala', country: 'India', countryHindi: 'भारत', latitude: 8.5241, longitude: 76.9366, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Trivandrum'] },
  { name: 'Kochi', hindiName: 'कोच्चि', state: 'Kerala', country: 'India', countryHindi: 'भारत', latitude: 9.9312, longitude: 76.2673, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Cochin'] },
  { name: 'Jodhpur', hindiName: 'जोधपुर (सूर्य नगरी)', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 26.2389, longitude: 73.0243, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Udaipur', hindiName: 'उदयपुर (झील नगरी)', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 24.5854, longitude: 73.7125, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Kota', hindiName: 'कोटा', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 25.2138, longitude: 75.8648, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Bikaner', hindiName: 'बीकानेर', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 28.0229, longitude: 73.3119, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Ajmer', hindiName: 'अजमेर', state: 'Rajasthan', country: 'India', countryHindi: 'भारत', latitude: 26.4499, longitude: 74.6399, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Gwalior', hindiName: 'ग्वालियर', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 26.2183, longitude: 78.1828, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Jabalpur', hindiName: 'जबलपुर (भेड़ाघाट नर्मदा)', state: 'Madhya Pradesh', country: 'India', countryHindi: 'भारत', latitude: 23.1815, longitude: 79.9864, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Visakhapatnam', hindiName: 'विशाखापट्टनम', state: 'Andhra Pradesh', country: 'India', countryHindi: 'भारत', latitude: 17.6868, longitude: 83.2185, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Vizag'] },
  { name: 'Vijayawada', hindiName: 'विजयवाड़ा', state: 'Andhra Pradesh', country: 'India', countryHindi: 'भारत', latitude: 16.5062, longitude: 80.6480, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Bezawada'] },
  { name: 'Warangal', hindiName: 'वारंगल', state: 'Telangana', country: 'India', countryHindi: 'भारत', latitude: 17.9689, longitude: 79.5941, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Kolhapur', hindiName: 'कोल्हापुर (महालक्ष्मी पीठ)', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 16.7050, longitude: 74.2433, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Chhatrapati Sambhajinagar', hindiName: 'छत्रपति सम्भाजीनगर', state: 'Maharashtra', country: 'India', countryHindi: 'भारत', latitude: 19.8762, longitude: 75.3433, timezone: 5.5, timezoneId: 'Asia/Kolkata', aliases: ['Aurangabad'] },
  { name: 'Port Blair', hindiName: 'पोर्ट ब्लेयर (अण्डमान)', state: 'Andaman and Nicobar', country: 'India', countryHindi: 'भारत', latitude: 11.6234, longitude: 92.7265, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Gangtok', hindiName: 'गंगटोक', state: 'Sikkim', country: 'India', countryHindi: 'भारत', latitude: 27.3389, longitude: 88.6065, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Agartala', hindiName: 'अगरतला', state: 'Tripura', country: 'India', countryHindi: 'भारत', latitude: 23.8315, longitude: 91.2868, timezone: 5.5, timezoneId: 'Asia/Kolkata' },
  { name: 'Imphal', hindiName: 'इम्फाल', state: 'Manipur', country: 'India', countryHindi: 'भारत', latitude: 24.8170, longitude: 93.9368, timezone: 5.5, timezoneId: 'Asia/Kolkata' },

  // ==========================================
  // 3. South Asian Countries & Neighbors
  // ==========================================
  { name: 'Kathmandu', hindiName: 'काठमांडू (पशुपतिनाथ)', state: 'Bagmati', country: 'Nepal', countryHindi: 'नेपाल', latitude: 27.7172, longitude: 85.3240, timezone: 5.75, timezoneId: 'Asia/Kathmandu', aliases: ['Pashupatinath'] },
  { name: 'Janakpur', hindiName: 'जनकपुर धाम (माता सीता जन्मभूमि)', state: 'Madhesh', country: 'Nepal', countryHindi: 'नेपाल', latitude: 26.7288, longitude: 85.9244, timezone: 5.75, timezoneId: 'Asia/Kathmandu', aliases: ['Mithila', 'Janakpurdham'] },
  { name: 'Pokhara', hindiName: 'पोखरा', state: 'Gandaki', country: 'Nepal', countryHindi: 'नेपाल', latitude: 28.2096, longitude: 83.9856, timezone: 5.75, timezoneId: 'Asia/Kathmandu' },
  { name: 'Biratnagar', hindiName: 'विराटनगर', state: 'Koshi', country: 'Nepal', countryHindi: 'नेपाल', latitude: 26.4525, longitude: 87.2718, timezone: 5.75, timezoneId: 'Asia/Kathmandu' },
  { name: 'Colombo', hindiName: 'कोलंबो', state: 'Western Province', country: 'Sri Lanka', countryHindi: 'श्रीलंका', latitude: 6.9271, longitude: 79.8612, timezone: 5.5, timezoneId: 'Asia/Colombo' },
  { name: 'Kandy', hindiName: 'कैंडी', state: 'Central Province', country: 'Sri Lanka', countryHindi: 'श्रीलंका', latitude: 7.2906, longitude: 80.6337, timezone: 5.5, timezoneId: 'Asia/Colombo' },
  { name: 'Jaffna', hindiName: 'जाफना', state: 'Northern Province', country: 'Sri Lanka', countryHindi: 'श्रीलंका', latitude: 9.6615, longitude: 80.0255, timezone: 5.5, timezoneId: 'Asia/Colombo' },
  { name: 'Dhaka', hindiName: 'ढाका (ढाकेश्वरी शक्तिपीठ)', state: 'Dhaka', country: 'Bangladesh', countryHindi: 'बांग्लादेश', latitude: 23.8103, longitude: 90.4125, timezone: 6.0, timezoneId: 'Asia/Dhaka', aliases: ['Dacca'] },
  { name: 'Chittagong', hindiName: 'चटगांव (चट्टल शक्तिपीठ)', state: 'Chittagong', country: 'Bangladesh', countryHindi: 'बांग्लादेश', latitude: 22.3569, longitude: 91.7832, timezone: 6.0, timezoneId: 'Asia/Dhaka', aliases: ['Chattogram'] },
  { name: 'Sylhet', hindiName: 'सिलहट (श्रीहट्ट शक्तिपीठ)', state: 'Sylhet', country: 'Bangladesh', countryHindi: 'बांग्लादेश', latitude: 24.8949, longitude: 91.8687, timezone: 6.0, timezoneId: 'Asia/Dhaka', aliases: ['Srihatta'] },
  { name: 'Thimphu', hindiName: 'थिम्पू', state: 'Thimphu', country: 'Bhutan', countryHindi: 'भूटान', latitude: 27.4728, longitude: 89.6393, timezone: 6.0, timezoneId: 'Asia/Thimphu' },
  { name: 'Yangon', hindiName: 'यांगून', state: 'Yangon', country: 'Myanmar', countryHindi: 'म्यांमार', latitude: 16.8661, longitude: 96.1951, timezone: 6.5, timezoneId: 'Asia/Yangon', aliases: ['Rangoon'] },
  { name: 'Lahore', hindiName: 'लाहौर (लवपुर)', state: 'Punjab', country: 'Pakistan', countryHindi: 'पाकिस्तान', latitude: 31.5204, longitude: 74.3587, timezone: 5.0, timezoneId: 'Asia/Karachi' },
  { name: 'Karachi', hindiName: 'कराची', state: 'Sindh', country: 'Pakistan', countryHindi: 'पाकिस्तान', latitude: 24.8607, longitude: 67.0011, timezone: 5.0, timezoneId: 'Asia/Karachi' },
  { name: 'Islamabad', hindiName: 'इस्लामाबाद', state: 'Federal Territory', country: 'Pakistan', countryHindi: 'पाकिस्तान', latitude: 33.6844, longitude: 73.0479, timezone: 5.0, timezoneId: 'Asia/Karachi' },

  // ==========================================
  // 4. North America (USA & Canada)
  // ==========================================
  { name: 'New York', hindiName: 'न्यूयॉर्क', state: 'New York', country: 'USA', countryHindi: 'अमेरिका', latitude: 40.7128, longitude: -74.0060, timezone: -5.0, timezoneId: 'America/New_York', aliases: ['NYC', 'Manhattan'] },
  { name: 'Jersey City', hindiName: 'जर्सी सिटी', state: 'New Jersey', country: 'USA', countryHindi: 'अमेरिका', latitude: 40.7178, longitude: -74.0431, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Edison', hindiName: 'एडिसन', state: 'New Jersey', country: 'USA', countryHindi: 'अमेरिका', latitude: 40.5187, longitude: -74.4121, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Washington DC', hindiName: 'वाशिंगटन डी.सी.', state: 'District of Columbia', country: 'USA', countryHindi: 'अमेरिका', latitude: 38.9072, longitude: -77.0369, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Boston', hindiName: 'बोस्टन', state: 'Massachusetts', country: 'USA', countryHindi: 'अमेरिका', latitude: 42.3601, longitude: -71.0589, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Philadelphia', hindiName: 'फिलाडेल्फिया', state: 'Pennsylvania', country: 'USA', countryHindi: 'अमेरिका', latitude: 39.9526, longitude: -75.1652, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Atlanta', hindiName: 'अटलांटा', state: 'Georgia', country: 'USA', countryHindi: 'अमेरिका', latitude: 33.7490, longitude: -84.3880, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Miami', hindiName: 'मियामी', state: 'Florida', country: 'USA', countryHindi: 'अमेरिका', latitude: 25.7617, longitude: -80.1918, timezone: -5.0, timezoneId: 'America/New_York' },
  { name: 'Chicago', hindiName: 'शिकागो', state: 'Illinois', country: 'USA', countryHindi: 'अमेरिका', latitude: 41.8781, longitude: -87.6298, timezone: -6.0, timezoneId: 'America/Chicago' },
  { name: 'Houston', hindiName: 'ह्यूस्टन', state: 'Texas', country: 'USA', countryHindi: 'अमेरिका', latitude: 29.7604, longitude: -95.3698, timezone: -6.0, timezoneId: 'America/Chicago' },
  { name: 'Dallas', hindiName: 'डलास', state: 'Texas', country: 'USA', countryHindi: 'अमेरिका', latitude: 32.7767, longitude: -96.7970, timezone: -6.0, timezoneId: 'America/Chicago', aliases: ['DFW', 'Fort Worth'] },
  { name: 'Austin', hindiName: 'ऑस्टिन', state: 'Texas', country: 'USA', countryHindi: 'अमेरिका', latitude: 30.2672, longitude: -97.7431, timezone: -6.0, timezoneId: 'America/Chicago' },
  { name: 'Denver', hindiName: 'डेनवर', state: 'Colorado', country: 'USA', countryHindi: 'अमेरिका', latitude: 39.7392, longitude: -104.9903, timezone: -7.0, timezoneId: 'America/Denver' },
  { name: 'Phoenix', hindiName: 'फीनिक्स', state: 'Arizona', country: 'USA', countryHindi: 'अमेरिका', latitude: 33.4484, longitude: -112.0740, timezone: -7.0, timezoneId: 'America/Phoenix' },
  { name: 'Los Angeles', hindiName: 'लॉस एंजिल्स', state: 'California', country: 'USA', countryHindi: 'अमेरिका', latitude: 34.0522, longitude: -118.2437, timezone: -8.0, timezoneId: 'America/Los_Angeles', aliases: ['LA'] },
  { name: 'San Francisco', hindiName: 'सैन फ्रांसिस्को (बे एरिया)', state: 'California', country: 'USA', countryHindi: 'अमेरिका', latitude: 37.7749, longitude: -122.4194, timezone: -8.0, timezoneId: 'America/Los_Angeles', aliases: ['SF', 'Bay Area'] },
  { name: 'San Jose', hindiName: 'सैन जोस (सिलिकॉन वैली)', state: 'California', country: 'USA', countryHindi: 'अमेरिका', latitude: 37.3382, longitude: -121.8863, timezone: -8.0, timezoneId: 'America/Los_Angeles', aliases: ['Silicon Valley'] },
  { name: 'Fremont', hindiName: 'फ्रेमोंट', state: 'California', country: 'USA', countryHindi: 'अमेरिका', latitude: 37.5485, longitude: -121.9886, timezone: -8.0, timezoneId: 'America/Los_Angeles' },
  { name: 'Seattle', hindiName: 'सिएटल', state: 'Washington', country: 'USA', countryHindi: 'अमेरिका', latitude: 47.6062, longitude: -122.3321, timezone: -8.0, timezoneId: 'America/Los_Angeles' },
  { name: 'San Diego', hindiName: 'सैन डिएगो', state: 'California', country: 'USA', countryHindi: 'अमेरिका', latitude: 32.7157, longitude: -117.1611, timezone: -8.0, timezoneId: 'America/Los_Angeles' },
  { name: 'Detroit', hindiName: 'डेट्रायट', state: 'Michigan', country: 'USA', countryHindi: 'अमेरिका', latitude: 42.3314, longitude: -83.0458, timezone: -5.0, timezoneId: 'America/Detroit' },
  { name: 'Toronto', hindiName: 'टोरंटो', state: 'Ontario', country: 'Canada', countryHindi: 'कनाडा', latitude: 43.6532, longitude: -79.3832, timezone: -5.0, timezoneId: 'America/Toronto', aliases: ['GTA'] },
  { name: 'Brampton', hindiName: 'ब्रैम्पटन', state: 'Ontario', country: 'Canada', countryHindi: 'कनाडा', latitude: 43.7315, longitude: -79.7624, timezone: -5.0, timezoneId: 'America/Toronto' },
  { name: 'Mississauga', hindiName: 'मिसिसागा', state: 'Ontario', country: 'Canada', countryHindi: 'कनाडा', latitude: 43.5890, longitude: -79.6441, timezone: -5.0, timezoneId: 'America/Toronto' },
  { name: 'Vancouver', hindiName: 'वैंकूवर', state: 'British Columbia', country: 'Canada', countryHindi: 'कनाडा', latitude: 49.2827, longitude: -123.1207, timezone: -8.0, timezoneId: 'America/Vancouver' },
  { name: 'Calgary', hindiName: 'कैलगरी', state: 'Alberta', country: 'Canada', countryHindi: 'कनाडा', latitude: 51.0447, longitude: -114.0719, timezone: -7.0, timezoneId: 'America/Edmonton' },
  { name: 'Edmonton', hindiName: 'एडमोंटन', state: 'Alberta', country: 'Canada', countryHindi: 'कनाडा', latitude: 53.5461, longitude: -113.4938, timezone: -7.0, timezoneId: 'America/Edmonton' },
  { name: 'Montreal', hindiName: 'मॉन्ट्रियल', state: 'Quebec', country: 'Canada', countryHindi: 'कनाडा', latitude: 45.5017, longitude: -73.5673, timezone: -5.0, timezoneId: 'America/Toronto' },
  { name: 'Ottawa', hindiName: 'ओटावा (कनाडा राजधानी)', state: 'Ontario', country: 'Canada', countryHindi: 'कनाडा', latitude: 45.4215, longitude: -75.6972, timezone: -5.0, timezoneId: 'America/Toronto' },

  // ==========================================
  // 5. United Kingdom & Europe
  // ==========================================
  { name: 'London', hindiName: 'लंदन', state: 'England', country: 'UK', countryHindi: 'ब्रिटेन', latitude: 51.5074, longitude: -0.1278, timezone: 0.0, timezoneId: 'Europe/London', aliases: ['Greater London'] },
  { name: 'Leicester', hindiName: 'लीसेस्टर', state: 'England', country: 'UK', countryHindi: 'ब्रिटेन', latitude: 52.6369, longitude: -1.1398, timezone: 0.0, timezoneId: 'Europe/London' },
  { name: 'Birmingham', hindiName: 'बर्मिंघम', state: 'England', country: 'UK', countryHindi: 'ब्रिटेन', latitude: 52.4862, longitude: -1.8904, timezone: 0.0, timezoneId: 'Europe/London' },
  { name: 'Manchester', hindiName: 'मैनचेस्टर', state: 'England', country: 'UK', countryHindi: 'ब्रिटेन', latitude: 53.4808, longitude: -2.2426, timezone: 0.0, timezoneId: 'Europe/London' },
  { name: 'Edinburgh', hindiName: 'एडिनबर्ग', state: 'Scotland', country: 'UK', countryHindi: 'ब्रिटेन', latitude: 55.9533, longitude: -3.1883, timezone: 0.0, timezoneId: 'Europe/London' },
  { name: 'Dublin', hindiName: 'डबलिन', state: 'Leinster', country: 'Ireland', countryHindi: 'आयरलैंड', latitude: 53.3498, longitude: -6.2603, timezone: 0.0, timezoneId: 'Europe/Dublin' },
  { name: 'Paris', hindiName: 'पेरिस', state: 'Île-de-France', country: 'France', countryHindi: 'फ्रांस', latitude: 48.8566, longitude: 2.3522, timezone: 1.0, timezoneId: 'Europe/Paris' },
  { name: 'Berlin', hindiName: 'बर्लिन', state: 'Berlin', country: 'Germany', countryHindi: 'जर्मनी', latitude: 52.5200, longitude: 13.4050, timezone: 1.0, timezoneId: 'Europe/Berlin' },
  { name: 'Frankfurt', hindiName: 'फ्रैंकफर्ट', state: 'Hesse', country: 'Germany', countryHindi: 'जर्मनी', latitude: 50.1109, longitude: 8.6821, timezone: 1.0, timezoneId: 'Europe/Berlin' },
  { name: 'Munich', hindiName: 'म्यूनिख', state: 'Bavaria', country: 'Germany', countryHindi: 'जर्मनी', latitude: 48.1351, longitude: 11.5820, timezone: 1.0, timezoneId: 'Europe/Berlin' },
  { name: 'Amsterdam', hindiName: 'एम्स्टर्डम', state: 'North Holland', country: 'Netherlands', countryHindi: 'नीदरलैंड', latitude: 52.3676, longitude: 4.9041, timezone: 1.0, timezoneId: 'Europe/Amsterdam' },
  { name: 'Zurich', hindiName: 'ज्यूरिख', state: 'Zurich', country: 'Switzerland', countryHindi: 'स्विट्जरलैंड', latitude: 47.3769, longitude: 8.5417, timezone: 1.0, timezoneId: 'Europe/Zurich' },
  { name: 'Geneva', hindiName: 'जिनेवा', state: 'Geneva', country: 'Switzerland', countryHindi: 'स्विट्जरलैंड', latitude: 46.2044, longitude: 6.1432, timezone: 1.0, timezoneId: 'Europe/Zurich' },
  { name: 'Rome', hindiName: 'रोम', state: 'Lazio', country: 'Italy', countryHindi: 'इटली', latitude: 41.9028, longitude: 12.4964, timezone: 1.0, timezoneId: 'Europe/Rome' },
  { name: 'Milan', hindiName: 'मिलान', state: 'Lombardy', country: 'Italy', countryHindi: 'इटली', latitude: 45.4642, longitude: 9.1900, timezone: 1.0, timezoneId: 'Europe/Rome' },
  { name: 'Madrid', hindiName: 'मैड्रिड', state: 'Madrid', country: 'Spain', countryHindi: 'स्पेन', latitude: 40.4168, longitude: -3.7038, timezone: 1.0, timezoneId: 'Europe/Madrid' },
  { name: 'Vienna', hindiName: 'विएना', state: 'Vienna', country: 'Austria', countryHindi: 'ऑस्ट्रिया', latitude: 48.2082, longitude: 16.3738, timezone: 1.0, timezoneId: 'Europe/Vienna' },
  { name: 'Stockholm', hindiName: 'स्टॉकहोम', state: 'Stockholm', country: 'Sweden', countryHindi: 'स्वीडन', latitude: 59.3293, longitude: 18.0686, timezone: 1.0, timezoneId: 'Europe/Stockholm' },
  { name: 'Oslo', hindiName: 'ओस्लो', state: 'Oslo', country: 'Norway', countryHindi: 'नॉर्वे', latitude: 59.9139, longitude: 10.7522, timezone: 1.0, timezoneId: 'Europe/Oslo' },
  { name: 'Copenhagen', hindiName: 'कोपेनहेगन', state: 'Hovedstaden', country: 'Denmark', countryHindi: 'डेनमार्क', latitude: 55.6761, longitude: 12.5683, timezone: 1.0, timezoneId: 'Europe/Copenhagen' },
  { name: 'Warsaw', hindiName: 'वारसॉ', state: 'Masovian', country: 'Poland', countryHindi: 'पोलैंड', latitude: 52.2297, longitude: 21.0122, timezone: 1.0, timezoneId: 'Europe/Warsaw' },
  { name: 'Reykjavik', hindiName: 'रेक्जाविक (उच्च अक्षांश)', state: 'Capital Region', country: 'Iceland', countryHindi: 'आइसलैंड', latitude: 64.1466, longitude: -21.9426, timezone: 0.0, timezoneId: 'Atlantic/Reykjavik' },

  // ==========================================
  // 6. Middle East & Gulf (खाड़ी देश)
  // ==========================================
  { name: 'Dubai', hindiName: 'दुबई', state: 'Dubai', country: 'UAE', countryHindi: 'संयुक्त अरब अमीरात', latitude: 25.2048, longitude: 55.2708, timezone: 4.0, timezoneId: 'Asia/Dubai' },
  { name: 'Abu Dhabi', hindiName: 'अबू धाबी', state: 'Abu Dhabi', country: 'UAE', countryHindi: 'संयुक्त अरब अमीरात', latitude: 24.4539, longitude: 54.3773, timezone: 4.0, timezoneId: 'Asia/Dubai' },
  { name: 'Sharjah', hindiName: 'शारजाह', state: 'Sharjah', country: 'UAE', countryHindi: 'संयुक्त अरब अमीरात', latitude: 25.3463, longitude: 55.4209, timezone: 4.0, timezoneId: 'Asia/Dubai' },
  { name: 'Doha', hindiName: 'दोहा', state: 'Ad-Dawhah', country: 'Qatar', countryHindi: 'क़तर', latitude: 25.2854, longitude: 51.5310, timezone: 3.0, timezoneId: 'Asia/Qatar' },
  { name: 'Muscat', hindiName: 'मस्कट', state: 'Muscat', country: 'Oman', countryHindi: 'ओमान', latitude: 23.5880, longitude: 58.3829, timezone: 4.0, timezoneId: 'Asia/Muscat' },
  { name: 'Riyadh', hindiName: 'रियाद', state: 'Riyadh', country: 'Saudi Arabia', countryHindi: 'सऊदी अरब', latitude: 24.7136, longitude: 46.6753, timezone: 3.0, timezoneId: 'Asia/Riyadh' },
  { name: 'Jeddah', hindiName: 'जेद्दा', state: 'Makkah', country: 'Saudi Arabia', countryHindi: 'सऊदी अरब', latitude: 21.4858, longitude: 39.1925, timezone: 3.0, timezoneId: 'Asia/Riyadh' },
  { name: 'Kuwait City', hindiName: 'कुवैत सिटी', state: 'Al Asimah', country: 'Kuwait', countryHindi: 'कुवैत', latitude: 29.3759, longitude: 47.9774, timezone: 3.0, timezoneId: 'Asia/Kuwait' },
  { name: 'Manama', hindiName: 'मनामा', state: 'Capital', country: 'Bahrain', countryHindi: 'बहरीन', latitude: 26.2285, longitude: 50.5860, timezone: 3.0, timezoneId: 'Asia/Bahrain' },
  { name: 'Tel Aviv', hindiName: 'तेल अवीव', state: 'Tel Aviv', country: 'Israel', countryHindi: 'इजराइल', latitude: 32.0853, longitude: 34.7818, timezone: 2.0, timezoneId: 'Asia/Jerusalem' },

  // ==========================================
  // 7. Asia-Pacific & East Asia
  // ==========================================
  { name: 'Singapore', hindiName: 'सिंगापुर', state: 'Singapore', country: 'Singapore', countryHindi: 'सिंगापुर', latitude: 1.3521, longitude: 103.8198, timezone: 8.0, timezoneId: 'Asia/Singapore' },
  { name: 'Kuala Lumpur', hindiName: 'क्वालालंपुर', state: 'Federal Territory', country: 'Malaysia', countryHindi: 'मलेशिया', latitude: 3.1390, longitude: 101.6869, timezone: 8.0, timezoneId: 'Asia/Kuala_Lumpur', aliases: ['KL'] },
  { name: 'Bangkok', hindiName: 'बैंकॉक', state: 'Bangkok', country: 'Thailand', countryHindi: 'थाईलैंड', latitude: 13.7563, longitude: 100.5018, timezone: 7.0, timezoneId: 'Asia/Bangkok' },
  { name: 'Jakarta', hindiName: 'जकार्ता', state: 'Java', country: 'Indonesia', countryHindi: 'इंडोनेशिया', latitude: -6.2088, longitude: 106.8456, timezone: 7.0, timezoneId: 'Asia/Jakarta' },
  { name: 'Bali', hindiName: 'बाली (देनपसार)', state: 'Bali', country: 'Indonesia', countryHindi: 'इंडोनेशिया', latitude: -8.6705, longitude: 115.2126, timezone: 8.0, timezoneId: 'Asia/Makassar', aliases: ['Denpasar'] },
  { name: 'Hong Kong', hindiName: 'हांगकांग', state: 'Hong Kong', country: 'Hong Kong', countryHindi: 'हांगकांग', latitude: 22.3193, longitude: 114.1694, timezone: 8.0, timezoneId: 'Asia/Hong_Kong', aliases: ['HK'] },
  { name: 'Tokyo', hindiName: 'टोक्यो', state: 'Tokyo', country: 'Japan', countryHindi: 'जापान', latitude: 35.6762, longitude: 139.6503, timezone: 9.0, timezoneId: 'Asia/Tokyo' },
  { name: 'Seoul', hindiName: 'सियोल', state: 'Seoul', country: 'South Korea', countryHindi: 'दक्षिण कोरिया', latitude: 37.5665, longitude: 126.9780, timezone: 9.0, timezoneId: 'Asia/Seoul' },
  { name: 'Taipei', hindiName: 'ताइपे', state: 'Taipei', country: 'Taiwan', countryHindi: 'ताइवान', latitude: 25.0330, longitude: 121.5654, timezone: 8.0, timezoneId: 'Asia/Taipei' },
  { name: 'Manila', hindiName: 'मनीला', state: 'Metro Manila', country: 'Philippines', countryHindi: 'फिलीपींस', latitude: 14.5995, longitude: 120.9842, timezone: 8.0, timezoneId: 'Asia/Manila' },

  // ==========================================
  // 8. Australia & New Zealand & Oceania
  // ==========================================
  { name: 'Sydney', hindiName: 'सिडनी', state: 'NSW', country: 'Australia', countryHindi: 'ऑस्ट्रेलिया', latitude: -33.8688, longitude: 151.2093, timezone: 10.0, timezoneId: 'Australia/Sydney' },
  { name: 'Melbourne', hindiName: 'मेलबर्न', state: 'Victoria', country: 'Australia', countryHindi: 'ऑस्ट्रेलिया', latitude: -37.8136, longitude: 144.9631, timezone: 10.0, timezoneId: 'Australia/Melbourne' },
  { name: 'Brisbane', hindiName: 'ब्रिस्बेन', state: 'Queensland', country: 'Australia', countryHindi: 'ऑस्ट्रेलिया', latitude: -27.4698, longitude: 153.0251, timezone: 10.0, timezoneId: 'Australia/Brisbane' },
  { name: 'Perth', hindiName: 'पर्थ', state: 'Western Australia', country: 'Australia', countryHindi: 'ऑस्ट्रेलिया', latitude: -31.9505, longitude: 115.8605, timezone: 8.0, timezoneId: 'Australia/Perth' },
  { name: 'Adelaide', hindiName: 'एडिलेड', state: 'South Australia', country: 'Australia', countryHindi: 'ऑस्ट्रेलिया', latitude: -34.9285, longitude: 138.6007, timezone: 9.5, timezoneId: 'Australia/Adelaide' },
  { name: 'Auckland', hindiName: 'ऑकलैंड', state: 'Auckland', country: 'New Zealand', countryHindi: 'न्यूजीलैंड', latitude: -36.8485, longitude: 174.7633, timezone: 12.0, timezoneId: 'Pacific/Auckland' },
  { name: 'Wellington', hindiName: 'वेलिंगटन', state: 'Wellington', country: 'New Zealand', countryHindi: 'न्यूजीलैंड', latitude: -41.2865, longitude: 174.7762, timezone: 12.0, timezoneId: 'Pacific/Auckland' },
  { name: 'Suva', hindiName: 'सुवा', state: 'Central', country: 'Fiji', countryHindi: 'फ़िजी', latitude: -18.1248, longitude: 178.4501, timezone: 12.0, timezoneId: 'Pacific/Fiji' },

  // ==========================================
  // 9. Africa, Indian Ocean & Caribbean Diaspora
  // ==========================================
  { name: 'Port Louis', hindiName: 'पोर्ट लुईस', state: 'Port Louis', country: 'Mauritius', countryHindi: 'मॉरीशस', latitude: -20.1609, longitude: 57.5012, timezone: 4.0, timezoneId: 'Indian/Mauritius' },
  { name: 'Johannesburg', hindiName: 'जोहान्सबर्ग', state: 'Gauteng', country: 'South Africa', countryHindi: 'दक्षिण अफ्रीका', latitude: -26.2041, longitude: 28.0473, timezone: 2.0, timezoneId: 'Africa/Johannesburg' },
  { name: 'Durban', hindiName: 'डरबन', state: 'KwaZulu-Natal', country: 'South Africa', countryHindi: 'दक्षिण अफ्रीका', latitude: -29.8587, longitude: 31.0218, timezone: 2.0, timezoneId: 'Africa/Johannesburg' },
  { name: 'Nairobi', hindiName: 'नैरोबी', state: 'Nairobi', country: 'Kenya', countryHindi: 'केन्या', latitude: -1.2921, longitude: 36.8219, timezone: 3.0, timezoneId: 'Africa/Nairobi' },
  { name: 'Port of Spain', hindiName: 'पोर्ट ऑफ स्पेन', state: 'Port of Spain', country: 'Trinidad and Tobago', countryHindi: 'त्रिनिदाद एवं टोबैगो', latitude: 10.6549, longitude: -61.5019, timezone: -4.0, timezoneId: 'America/Port_of_Spain' },
  { name: 'Georgetown', hindiName: 'जॉर्जटाउन', state: 'Demerara-Mahaica', country: 'Guyana', countryHindi: 'गुयाना', latitude: 6.8013, longitude: -58.1551, timezone: -4.0, timezoneId: 'America/Guyana' },
  { name: 'Paramaribo', hindiName: 'पारामारिबो', state: 'Paramaribo', country: 'Suriname', countryHindi: 'सूरीनाम', latitude: 5.8520, longitude: -55.2038, timezone: -3.0, timezoneId: 'America/Paramaribo' }
];

/**
 * Enriched reference cities list with authoritative `locationId`, `district`, `aliases`,
 * `dataSource`, and `datasetVersion` from the indexed database.
 */
export const OFFLINE_CITIES: CityLocation[] = RAW_OFFLINE_CITIES.map(raw => {
  const indexed = resolveAuthoritativeLocation({
    name: raw.name,
    state: raw.state,
    latitude: raw.latitude,
    longitude: raw.longitude,
    timezoneId: raw.timezoneId,
    timezoneOffset: raw.timezone
  });
  return {
    ...indexed,
    ...raw,
    locationId: raw.locationId || indexed.locationId,
    district: raw.district || indexed.district || raw.name,
    districtHindi: raw.districtHindi || indexed.districtHindi || raw.hindiName,
    stateHindi: raw.stateHindi || indexed.stateHindi || raw.state,
    countryHindi: raw.countryHindi || indexed.countryHindi || raw.country,
    aliases: raw.aliases || indexed.aliases || [raw.name, raw.hindiName],
    adminHierarchy: raw.adminHierarchy || indexed.adminHierarchy || `${raw.country} > ${raw.state} > ${raw.name}`,
    dataSource: raw.dataSource || indexed.dataSource || 'Offline Indexed Location Database',
    datasetVersion: raw.datasetVersion || indexed.datasetVersion || 'LGD-2026.1-IN796'
  };
});

/**
 * Fast, worldwide multilingual location search backed by the Offline Indexed Location Database
 * (`src/engine/locationDatabase.ts`).
 *
 * Queries all 796 Indian districts across all 36 States/UTs, sacred Tirthas, and international
 * populated places via the inverted prefix/token index and hydrates ONLY the top `maxResults`
 * matching records — never loading the full database into React component memory.
 */
export function searchCities(
  query: string,
  maxResults: number = 35,
  options?: LocationQueryOptions
): CityLocation[] {
  return queryLocations(query, {
    ...options,
    limit: maxResults
  });
}
