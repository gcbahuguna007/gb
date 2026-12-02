/**
 * Parashari Shodashavarga (16 Classical Divisional Charts) & Reference Validation Engine
 *
 * Implements the 16 canonical Parashari Shodashavargas from Brihat Parashara Hora Shastra (BPHS Ch. 6):
 *   D1  (Rashi / Kshetra)          — 30°00'00" (1 part per sign)
 *   D2  (Hora)                     — 15°00'00" (2 parts: Odd -> Leo, Cancer; Even -> Cancer, Leo)
 *   D3  (Drekkana)                 — 10°00'00" (3 parts: 1st, 5th, 9th from sign)
 *   D4  (Chaturthamsha / Turyamsha)— 07°30'00" (4 parts: 1st, 4th, 7th, 10th Kendra from sign)
 *   D7  (Saptamsha)                — 04°17'08.57" (7 parts: Odd -> from sign; Even -> from 7th)
 *   D9  (Navamsha)                 — 03°20'00" (9 parts: Fire -> Aries, Earth -> Capricorn, Air -> Libra, Water -> Cancer)
 *   D10 (Dashamsha)                — 03°00'00" (10 parts: Odd -> from sign; Even -> from 9th)
 *   D12 (Dwadashamsha)             — 02°30'00" (12 parts: from same sign)
 *   D16 (Shodashamsha / Kalamsha)  — 01°52'30" (16 parts: Movable -> Aries, Fixed -> Leo, Dual -> Sagittarius)
 *   D20 (Vimshamsha)               — 01°30'00" (20 parts: Movable -> Aries, Fixed -> Sagittarius, Dual -> Leo)
 *   D24 (Chaturvimshamsha / Siddha)— 01°15'00" (24 parts: Odd -> from Leo; Even -> from Cancer)
 *   D27 (Saptavimshamsha / Bhamsa) — 01°06'40" (27 parts: Fire -> Aries, Earth -> Cancer, Air -> Libra, Water -> Capricorn)
 *   D30 (Trimshamsha)              — Unequal 5-Graha segments:
 *                                    Odd: Mars(0-5°)->Aries, Saturn(5-10°)->Aquarius, Jupiter(10-18°)->Sagittarius,
 *                                         Mercury(18-25°)->Gemini, Venus(25-30°)->Libra
 *                                    Even: Venus(0-5°)->Taurus, Mercury(5-12°)->Virgo, Jupiter(12-20°)->Pisces,
 *                                          Saturn(20-25°)->Capricorn, Mars(25-30°)->Scorpio
 *   D40 (Khavedamsha)              — 00°45'00" (40 parts: Odd -> from Aries; Even -> from Libra)
 *   D45 (Akshavedamsha)            — 00°40'00" (45 parts: Movable -> Aries, Fixed -> Leo, Dual -> Sagittarius)
 *   D60 (Shashtiamsha)             — 00°30'00" (60 parts: from same sign + 60 classical BPHS Amsha deities)
 *
 * Non-BPHS supplementary charts (D5, D6, D8, D11) are explicitly flagged as `isVerified: false`
 * and `isShodashavarga: false` with warnings so no unverified Varga is ever exposed as a fully
 * accurate canonical Parashari Shodashavarga.
 */

import type { PlanetPosition, HouseCusp } from './astronomy.ts';
import {
  ZODIAC_SIGNS,
  NAKSHATRAS,
  normalizeDeg,
  formatDMS,
  formatSpeedKalaVikala,
  evaluatePlanetaryDignity,
  calculateVedicPlanets
} from './astronomy.ts';
import { localTimeToUtc } from './timezoneEngine.ts';
import { normalizeCityAndTimezone, type SavedKundli } from './kundliStorageEngine.ts';

/**
 * The 16 canonical Parashari Shodashavarga divisions (BPHS Ch. 6)
 */
export const VERIFIED_SHODASHAVARGA_DIVISIONS = [
  1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60
] as const;

export type VerifiedShodashavargaDivision = (typeof VERIFIED_SHODASHAVARGA_DIVISIONS)[number];

export type VargaVerificationStatus =
  | 'verified_shodashavarga'
  | 'supplementary_non_bphs'
  | 'unverified_unsupported';

export interface VargaDefinition {
  division: number;
  code: string;
  name: string;
  hindiName: string;
  significanceHindi: string;
  isShodashavarga: boolean;
  isVerified: boolean;
  verificationStatus: VargaVerificationStatus;
  classicalSource: string;
  formulaSummary: string;
  warning?: string;
  warningHindi?: string;
}

export interface ShashtiamshaDeityInfo {
  amshaNumber: number; // 1 to 60
  name: string;
  hindiName: string;
  isAuspicious: boolean; // Shubha (true) vs Krura/Ashubha (false)
}

export interface VargaPlanetPosition extends PlanetPosition {
  isVargottama?: boolean;
  natalSignIndex?: number;
  natalLongitude?: number;
  natalDegreeInSign?: number;
  d1Longitude?: number;
  d1SignIndex?: number;
  d1SignName?: string;
  d1SignHindiName?: string;
  d1DegreeInSign?: number;
  d1DegFormatted?: string;
  vargaPartNumber?: number;
  shashtiamshaDeity?: ShashtiamshaDeityInfo;
}

export interface VargaAscendant extends HouseCusp {
  d1Longitude?: number;
  d1SignIndex?: number;
  d1SignName?: string;
  d1SignHindiName?: string;
  d1DegreeInSign?: number;
  d1DegFormatted?: string;
  vargaPartNumber?: number;
}

export interface VargaChartResult {
  varga: VargaDefinition;
  planets: VargaPlanetPosition[];
  ascendant: VargaAscendant;
  houses: HouseCusp[];
  isVerified: boolean;
  isShodashavarga: boolean;
  verificationStatus: VargaVerificationStatus;
  warnings: string[];
  warningsHindi: string[];
}

/**
 * Complete registry of 20 Varga definitions:
 * - 16 Canonical Verified Parashari Shodashavargas (`isVerified: true`, `isShodashavarga: true`)
 * - 4 Supplementary Non-BPHS Vargas (`D5, D6, D8, D11` -> `isVerified: false`, `isShodashavarga: false`)
 */
export const VARGA_DEFINITIONS: VargaDefinition[] = [
  {
    division: 1,
    code: 'D1',
    name: 'Rashi',
    hindiName: 'राशि चक्र (लग्न)',
    significanceHindi: 'शारीरिक संरचना, समग्र जीवन, सामान्य फलादेश',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 2)',
    formulaSummary: '30° per Rashi (Mesha 0 to Meena 11)'
  },
  {
    division: 2,
    code: 'D2',
    name: 'Hora',
    hindiName: 'होरा चक्र',
    significanceHindi: 'धन, समृद्धि, पारिवारिक सम्पत्ति (सूर्य व चन्द्र होरा)',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 3)',
    formulaSummary: '15° halves: Odd signs -> 0-15° Leo (Sun), 15-30° Cancer (Moon); Even signs -> 0-15° Cancer (Moon), 15-30° Leo (Sun)'
  },
  {
    division: 3,
    code: 'D3',
    name: 'Drekkana',
    hindiName: 'द्रेष्काण चक्र',
    significanceHindi: 'भ्रातृ सुख, साहस, पराक्रम, ऊर्जा',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 4)',
    formulaSummary: '10° thirds: 0-10° same sign (1st), 10-20° 5th sign (+4), 20-30° 9th sign (+8)'
  },
  {
    division: 4,
    code: 'D4',
    name: 'Chaturthamsha',
    hindiName: 'चतुर्थांश चक्र',
    significanceHindi: 'भूमि, भवन, वाहन, माता, अचल सम्पत्ति',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 5)',
    formulaSummary: '7°30\' quarters: 1st (+0), 4th (+3), 7th (+6), and 10th (+9) signs from natal sign'
  },
  {
    division: 5,
    code: 'D5',
    name: 'Panchamsha',
    hindiName: 'पंचमांश चक्र (पूरक/असत्यापित)',
    significanceHindi: 'ख्याति, यश, बौद्धिक प्रतिभा (असत्यापित पूरक वर्ग — षोडशवर्ग से बाहर)',
    isShodashavarga: false,
    isVerified: false,
    verificationStatus: 'supplementary_non_bphs',
    classicalSource: 'Supplementary Non-BPHS (Tajika / Nadi — Multiple Conflicting Traditions)',
    formulaSummary: 'Non-Shodashavarga supplementary 6° division (not canonical BPHS Ch. 6)',
    warning: 'D5 (Panchamsha) is not part of the 16 canonical Parashari Shodashavargas in BPHS; multiple conflicting traditions exist.',
    warningHindi: 'पंचमांश (D5) बृहत्पराशरहोराशास्त्र के १६ प्रामाणिक षोडशवर्गों में सम्मिलित नहीं है; विभिन्न परम्पराओं में इसके सूत्रों में मतभेद है।'
  },
  {
    division: 6,
    code: 'D6',
    name: 'Shashthamsha',
    hindiName: 'षष्ठांश चक्र (पूरक/असत्यापित)',
    significanceHindi: 'रोग, ऋण, शत्रु विचार (असत्यापित पूरक वर्ग — षोडशवर्ग से बाहर)',
    isShodashavarga: false,
    isVerified: false,
    verificationStatus: 'supplementary_non_bphs',
    classicalSource: 'Supplementary Non-BPHS (Tajika / Nadi — Multiple Conflicting Traditions)',
    formulaSummary: 'Non-Shodashavarga supplementary 5° division (not canonical BPHS Ch. 6)',
    warning: 'D6 (Shashthamsha) is not part of the 16 canonical Parashari Shodashavargas in BPHS; multiple conflicting traditions exist.',
    warningHindi: 'षष्ठांश (D6) बृहत्पराशरहोराशास्त्र के १६ प्रामाणिक षोडशवर्गों में सम्मिलित नहीं है; विभिन्न परम्पराओं में इसके सूत्रों में मतभेद है।'
  },
  {
    division: 7,
    code: 'D7',
    name: 'Saptamsha',
    hindiName: 'सप्तांश चक्र',
    significanceHindi: 'संतान सुख, वंश वृद्धि, पौत्र-दौहित्र',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 6)',
    formulaSummary: '4°17\'08.57" sevenths: Odd signs count from same sign; Even signs count from 7th sign (+6)'
  },
  {
    division: 8,
    code: 'D8',
    name: 'Ashtamsha',
    hindiName: 'अष्टमांश चक्र (पूरक/असत्यापित)',
    significanceHindi: 'आयु व आकस्मिक विचार (असत्यापित पूरक वर्ग — षोडशवर्ग से बाहर)',
    isShodashavarga: false,
    isVerified: false,
    verificationStatus: 'supplementary_non_bphs',
    classicalSource: 'Supplementary Non-BPHS (Tajika / Nadi — Multiple Conflicting Traditions)',
    formulaSummary: 'Non-Shodashavarga supplementary 3°45\' division (not canonical BPHS Ch. 6)',
    warning: 'D8 (Ashtamsha) is not part of the 16 canonical Parashari Shodashavargas in BPHS; multiple conflicting traditions exist.',
    warningHindi: 'अष्टमांश (D8) बृहत्पराशरहोराशास्त्र के १६ प्रामाणिक षोडशवर्गों में सम्मिलित नहीं है; विभिन्न परम्पराओं में इसके सूत्रों में मतभेद है।'
  },
  {
    division: 9,
    code: 'D9',
    name: 'Navamsha',
    hindiName: 'नवांश चक्र',
    significanceHindi: 'धर्म, वैवाहिक जीवन, जीवनसाथी, भाग्य, सूक्ष्म क्षमता',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 7)',
    formulaSummary: '3°20\' ninths: Fire signs start Aries (0), Earth signs start Capricorn (9), Air signs start Libra (6), Water signs start Cancer (3)'
  },
  {
    division: 10,
    code: 'D10',
    name: 'Dashamsha',
    hindiName: 'दशांश चक्र',
    significanceHindi: 'व्यवसाय, आजीविका, पद, प्रतिष्ठा, राजयोग',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 8)',
    formulaSummary: '3° tenths: Odd signs count from same sign; Even signs count from 9th sign (+8)'
  },
  {
    division: 11,
    code: 'D11',
    name: 'Rudramsha',
    hindiName: 'रुद्रांश चक्र (पूरक/असत्यापित)',
    significanceHindi: 'अनिष्ट रक्षा व लाभ विचार (असत्यापित पूरक वर्ग — षोडशवर्ग से बाहर)',
    isShodashavarga: false,
    isVerified: false,
    verificationStatus: 'supplementary_non_bphs',
    classicalSource: 'Supplementary Non-BPHS (Tajika / Nadi — Multiple Conflicting Traditions)',
    formulaSummary: 'Non-Shodashavarga supplementary 2°43\'38.18" division (not canonical BPHS Ch. 6)',
    warning: 'D11 (Rudramsha/Ekadashamsha) is not part of the 16 canonical Parashari Shodashavargas in BPHS; multiple conflicting traditions exist.',
    warningHindi: 'रुद्रांश (D11) बृहत्पराशरहोराशास्त्र के १६ प्रामाणिक षोडशवर्गों में सम्मिलित नहीं है; विभिन्न परम्पराओं में इसके सूत्रों में मतभेद है।'
  },
  {
    division: 12,
    code: 'D12',
    name: 'Dwadashamsha',
    hindiName: 'द्वादशांश चक्र',
    significanceHindi: 'माता-पिता, पैतृक संस्कार, पूर्वजन्म पुण्य',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 9)',
    formulaSummary: '2°30\' twelfths: Count continuously from same sign for all signs'
  },
  {
    division: 16,
    code: 'D16',
    name: 'Shodashamsha',
    hindiName: 'षोडशांश चक्र',
    significanceHindi: 'वाहन सुख, यात्राएं, मानसिक शांति',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 10)',
    formulaSummary: '1°52\'30" sixteenths: Movable -> Aries (0), Fixed -> Leo (4), Dual -> Sagittarius (8)'
  },
  {
    division: 20,
    code: 'D20',
    name: 'Vimshamsha',
    hindiName: 'विंशांश चक्र',
    significanceHindi: 'आध्यात्मिक साधना, उपासना, मन्त्र सिद्धि',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 11)',
    formulaSummary: '1°30\' twentieths: Movable -> Aries (0), Fixed -> Sagittarius (8), Dual -> Leo (4)'
  },
  {
    division: 24,
    code: 'D24',
    name: 'Chaturvimshamsha',
    hindiName: 'चतुर्विंशांश (सिद्धांश)',
    significanceHindi: 'उच्च विद्या, ज्ञान, बुद्धि, अनुसंधान',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 12)',
    formulaSummary: '1°15\' twenty-fourths: Odd signs count from Leo (4); Even signs count from Cancer (3)'
  },
  {
    division: 27,
    code: 'D27',
    name: 'Saptavimshamsha',
    hindiName: 'सप्तविंशांश (भांश)',
    significanceHindi: 'शारीरिक व मानसिक बल, सामर्थ्य, दुर्बलता',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 13)',
    formulaSummary: '1°06\'40" twenty-sevenths: Fire -> Aries (0), Earth -> Cancer (3), Air -> Libra (6), Water -> Capricorn (9)'
  },
  {
    division: 30,
    code: 'D30',
    name: 'Trimshamsha',
    hindiName: 'त्रिंशांश चक्र',
    significanceHindi: 'अरिष्ट, व्याधि, संकट, विपत्ति निवारण',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Slokas 14-15)',
    formulaSummary: 'Unequal 5-Graha portions: Odd (5° Mars/Aries, 5° Sat/Aquarius, 8° Jup/Sag, 7° Mer/Gemini, 5° Ven/Libra); Even (5° Ven/Taurus, 7° Mer/Virgo, 8° Jup/Pisces, 5° Sat/Cap, 5° Mars/Scorpio)'
  },
  {
    division: 40,
    code: 'D40',
    name: 'Khavedamsha',
    hindiName: 'खवेदांश चक्र',
    significanceHindi: 'शुभ-अशुभ फल, सूक्ष्म शुभाशुभ विवेचन',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 16)',
    formulaSummary: '0°45\' fortieths: Odd signs count from Aries (0); Even signs count from Libra (6)'
  },
  {
    division: 45,
    code: 'D45',
    name: 'Akshavedamsha',
    hindiName: 'अक्षवेदांश चक्र',
    significanceHindi: 'समग्र चारित्रिक शुद्धि, नैतिक बल',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Sloka 17)',
    formulaSummary: '0°40\' forty-fifths: Movable -> Aries (0), Fixed -> Leo (4), Dual -> Sagittarius (8)'
  },
  {
    division: 60,
    code: 'D60',
    name: 'Shashtiamsha',
    hindiName: 'षष्ट्यंश चक्र',
    significanceHindi: 'सर्वविध सूक्ष्म कर्म, पूर्व संचित प्रारब्ध',
    isShodashavarga: true,
    isVerified: true,
    verificationStatus: 'verified_shodashavarga',
    classicalSource: 'Brihat Parashara Hora Shastra (BPHS Ch. 6, Slokas 18-24)',
    formulaSummary: '0°30\' sixtieths: Count continuously from same sign ((signIdx + part) % 12) with 60 classical BPHS Shashtiamsha deities'
  }
];

/**
 * Only the 16 canonical, independently verified Parashari Shodashavargas (BPHS Ch. 6).
 * Used by primary UI selectors so unverified/supplementary Vargas are not exposed as verified Shodashavarga.
 */
export const SHODASHAVARGA_DEFINITIONS: VargaDefinition[] = VARGA_DEFINITIONS.filter(
  v => v.isVerified && v.isShodashavarga
);

/**
 * Returns true if and only if `division` is one of the 16 verified classical Parashari Shodashavargas:
 * D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, D60.
 */
export function isVerifiedVarga(division: number): division is VerifiedShodashavargaDivision {
  return (VERIFIED_SHODASHAVARGA_DIVISIONS as readonly number[]).includes(division);
}

/**
 * Classical 60 Shashtiamsha (D60) Amsha Deities per BPHS Ch. 6, Slokas 18-24.
 * In Odd signs, order is 1..60 directly; in Even signs, order is reversed (60..1).
 */
export const BPHS_SHASHTIAMSHA_DEITIES: { name: string; hindiName: string; isAuspicious: boolean }[] = [
  { name: 'Ghora', hindiName: 'घोर', isAuspicious: false },
  { name: 'Rakshasa', hindiName: 'राक्षस', isAuspicious: false },
  { name: 'Deva', hindiName: 'देव', isAuspicious: true },
  { name: 'Kubera', hindiName: 'कुबेर', isAuspicious: true },
  { name: 'Yaksha', hindiName: 'यक्ष', isAuspicious: true },
  { name: 'Kinnara', hindiName: 'किन्नर', isAuspicious: true },
  { name: 'Bhrashta', hindiName: 'भ्रष्ट', isAuspicious: false },
  { name: 'Kulaghna', hindiName: 'कुलघ्न', isAuspicious: false },
  { name: 'Garala', hindiName: 'गरल', isAuspicious: false },
  { name: 'Vahni', hindiName: 'वह्नि', isAuspicious: false },
  { name: 'Maya', hindiName: 'माया', isAuspicious: false },
  { name: 'Purishaka', hindiName: 'पुरीषक', isAuspicious: false },
  { name: 'Apampati', hindiName: 'अपाम्पति', isAuspicious: true },
  { name: 'Marutwan', hindiName: 'मरुत्वान्', isAuspicious: true },
  { name: 'Kaala', hindiName: 'काल', isAuspicious: false },
  { name: 'Sarpa', hindiName: 'सर्प', isAuspicious: false },
  { name: 'Amrita', hindiName: 'अमृत', isAuspicious: true },
  { name: 'Indu', hindiName: 'इन्दु', isAuspicious: true },
  { name: 'Mridu', hindiName: 'मृदु', isAuspicious: true },
  { name: 'Komala', hindiName: 'कोमल', isAuspicious: true },
  { name: 'Heramba', hindiName: 'हेरम्ब', isAuspicious: true },
  { name: 'Brahma', hindiName: 'ब्रह्मा', isAuspicious: true },
  { name: 'Vishnu', hindiName: 'विष्णु', isAuspicious: true },
  { name: 'Maheshwara', hindiName: 'महेश्वर', isAuspicious: true },
  { name: 'Deva', hindiName: 'देव', isAuspicious: true },
  { name: 'Ardra', hindiName: 'आर्द्र', isAuspicious: true },
  { name: 'Kalinasha', hindiName: 'कलिनाश', isAuspicious: true },
  { name: 'Kshiteesha', hindiName: 'क्षितीश', isAuspicious: true },
  { name: 'Kamalakara', hindiName: 'कमलाकर', isAuspicious: true },
  { name: 'Gulika', hindiName: 'गुलिक', isAuspicious: false },
  { name: 'Mrityu', hindiName: 'मृत्यु', isAuspicious: false },
  { name: 'Kaala', hindiName: 'काल', isAuspicious: false },
  { name: 'Davagni', hindiName: 'दावाग्नि', isAuspicious: false },
  { name: 'Ghora', hindiName: 'घोर', isAuspicious: false },
  { name: 'Yama', hindiName: 'यम', isAuspicious: false },
  { name: 'Kantaka', hindiName: 'कण्टक', isAuspicious: false },
  { name: 'Sudha', hindiName: 'सुधा', isAuspicious: true },
  { name: 'Amrita', hindiName: 'अमृत', isAuspicious: true },
  { name: 'Purnachandra', hindiName: 'पूर्णचन्द्र', isAuspicious: true },
  { name: 'Vishadagdha', hindiName: 'विषदग्ध', isAuspicious: false },
  { name: 'Kulanasha', hindiName: 'कुलनाश', isAuspicious: false },
  { name: 'Vamshakshaya', hindiName: 'वंशक्षय', isAuspicious: false },
  { name: 'Utpata', hindiName: 'उत्पात', isAuspicious: false },
  { name: 'Kaala', hindiName: 'काल', isAuspicious: false },
  { name: 'Saumya', hindiName: 'सौम्य', isAuspicious: true },
  { name: 'Komala', hindiName: 'कोमल', isAuspicious: true },
  { name: 'Sheetala', hindiName: 'शीतल', isAuspicious: true },
  { name: 'Karaladamshtra', hindiName: 'करालदंष्ट्र', isAuspicious: false },
  { name: 'Chandramukhi', hindiName: 'चन्द्रमुखी', isAuspicious: true },
  { name: 'Praveena', hindiName: 'प्रवीण', isAuspicious: true },
  { name: 'Kalapavaka', hindiName: 'कालपावक', isAuspicious: false },
  { name: 'Dandayudha', hindiName: 'दण्डायुध', isAuspicious: false },
  { name: 'Nirmala', hindiName: 'निर्मल', isAuspicious: true },
  { name: 'Saumya', hindiName: 'सौम्य', isAuspicious: true },
  { name: 'Krura', hindiName: 'क्रूर', isAuspicious: false },
  { name: 'Atisheetala', hindiName: 'अतिशीतल', isAuspicious: true },
  { name: 'Amrita', hindiName: 'अमृत', isAuspicious: true },
  { name: 'Payodhi', hindiName: 'पयोधि', isAuspicious: true },
  { name: 'Bhramana', hindiName: 'भ्रमण', isAuspicious: false },
  { name: 'Chandrarekha', hindiName: 'चन्द्ररेखा', isAuspicious: true }
];

// ---------------------------------------------------------------------------
// EXACT BOUNDARY-SAFE RATIONAL ARITHMETIC HELPERS
// ---------------------------------------------------------------------------

/**
 * Extracts normalized sign index (0..11) and exact degree within sign [0, 30)
 * without IEEE-754 modulo drift at sign boundaries.
 */
export function decomposeSiderealLongitude(longitude: number): {
  norm: number;
  signIdx: number;
  degInSign: number;
  isOddSign: boolean;
} {
  if (!Number.isFinite(longitude)) {
    throw new Error('Divisional charts require a finite sidereal longitude.');
  }
  const norm = normalizeDeg(longitude);
  // Protect against floating-point values like 29.999999999999996 vs 30.000000000000004
  const signIdx = Math.min(Math.max(Math.floor(norm / 30 + 1e-12), 0), 11);
  const rawDeg = norm - signIdx * 30;
  const degInSign = Math.max(0, Math.min(rawDeg, 30 - 1e-9));
  // BPHS: Aries (0), Gemini (2), Leo (4), Libra (6), Sagittarius (8), Aquarius (10) are Odd (Oja)
  const isOddSign = signIdx % 2 === 0;
  return { norm, signIdx, degInSign, isOddSign };
}

/**
 * Computes the 0-indexed division part (0 .. division - 1) within a 30° sign
 * using exact rational multiplication `(degInSign * division) / 30` with a 1e-9
 * boundary epsilon so exact DMS boundaries (e.g. 3°20', 6°40', 10°00', 20°00',
 * 1°06'40", 0°40') never round down to the previous part due to IEEE-754 division.
 */
export function getEqualVargaPart(degInSign: number, division: number): number {
  if (!Number.isFinite(degInSign) || degInSign < 0 || degInSign >= 30 ||
      !Number.isInteger(division) || division < 1 || division > 60) {
    throw new Error('Varga segment requires degrees in [0,30) and a valid integer division 1..60.');
  }
  const clampedDeg = Math.max(0, Math.min(degInSign, 30 - 1e-9));
  const scaled = (clampedDeg * division) / 30;
  return Math.min(Math.max(Math.floor(scaled + 1e-9), 0), division - 1);
}

// ---------------------------------------------------------------------------
// DEDICATED CLASSICAL PARASHARI VARGA FORMULAS (BPHS CH. 6)
// Each of the 16 Shodashavargas has its own explicit classical rule.
// ---------------------------------------------------------------------------

/** D1: Rashi / Kshetra (BPHS 6.2) — 30° per sign */
export function calculateD1RashiSign(signIdx: number): number {
  return ((signIdx % 12) + 12) % 12;
}

/** D2: Parashari Hora (BPHS 6.3) — 15° halves: Odd -> Leo(4), Cancer(3); Even -> Cancer(3), Leo(4) */
export function calculateD2HoraSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const part = getEqualVargaPart(degInSign, 2); // 0 for [0°, 15°), 1 for [15°, 30°)
  if (isOddSign) {
    return part === 0 ? 4 : 3; // Leo (Sun), Cancer (Moon)
  }
  return part === 0 ? 3 : 4; // Cancer (Moon), Leo (Sun)
}

/** D3: Parashari Drekkana (BPHS 6.4) — 10° thirds: 1st (+0), 5th (+4), 9th (+8) from sign */
export function calculateD3DrekkanaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 3); // 0, 1, 2
  return (signIdx + part * 4) % 12;
}

/** D4: Chaturthamsha / Turyamsha (BPHS 6.5) — 7°30' quarters: 1st (+0), 4th (+3), 7th (+6), 10th (+9) from sign */
export function calculateD4ChaturthamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 4); // 0, 1, 2, 3
  return (signIdx + part * 3) % 12;
}

/** D7: Saptamsha (BPHS 6.6) — 4°17'08.57" sevenths: Odd -> from same sign; Even -> from 7th (+6) */
export function calculateD7SaptamshaSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const part = getEqualVargaPart(degInSign, 7); // 0..6
  const startSign = isOddSign ? signIdx : (signIdx + 6) % 12;
  return (startSign + part) % 12;
}

/**
 * D9: Navamsha (BPHS 6.7) — 3°20' ninths:
 * - Fire signs (Aries 0, Leo 4, Sagittarius 8) start from Aries (0)
 * - Earth signs (Taurus 1, Virgo 5, Capricorn 9) start from Capricorn (9)
 * - Air signs (Gemini 2, Libra 6, Aquarius 10) start from Libra (6)
 * - Water signs (Cancer 3, Scorpio 7, Pisces 11) start from Cancer (3)
 * (Equivalently: Movable starts from 1st, Fixed from 9th, Dual from 5th.)
 */
export function calculateD9NavamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 9); // 0..8
  const elementGroup = signIdx % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water
  const startSign = elementGroup === 0 ? 0 : elementGroup === 1 ? 9 : elementGroup === 2 ? 6 : 3;
  return (startSign + part) % 12;
}

/** D10: Dashamsha / Karmamsha (BPHS 6.8) — 3° tenths: Odd -> from same sign; Even -> from 9th (+8) */
export function calculateD10DashamshaSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const part = getEqualVargaPart(degInSign, 10); // 0..9
  const startSign = isOddSign ? signIdx : (signIdx + 8) % 12;
  return (startSign + part) % 12;
}

/** D12: Dwadashamsha / Suryamsha (BPHS 6.9) — 2°30' twelfths: Count from same sign */
export function calculateD12DwadashamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 12); // 0..11
  return (signIdx + part) % 12;
}

/**
 * D16: Shodashamsha / Kalamsha (BPHS 6.10) — 1°52'30" sixteenths:
 * Movable signs -> Aries (0, Brahma); Fixed signs -> Leo (4, Vishnu); Dual signs -> Sagittarius (8, महेश)
 */
export function calculateD16ShodashamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 16); // 0..15
  const modality = signIdx % 3; // 0=Movable, 1=Fixed, 2=Dual
  const startSign = modality === 0 ? 0 : modality === 1 ? 4 : 8;
  return (startSign + part) % 12;
}

/**
 * D20: Vimshamsha (BPHS 6.11) — 1°30' twentieths:
 * Movable signs -> Aries (0); Fixed signs -> Sagittarius (8); Dual signs -> Leo (4)
 */
export function calculateD20VimshamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 20); // 0..19
  const modality = signIdx % 3; // 0=Movable, 1=Fixed, 2=Dual
  const startSign = modality === 0 ? 0 : modality === 1 ? 8 : 4;
  return (startSign + part) % 12;
}

/**
 * D24: Chaturvimshamsha / Siddhamsha (BPHS 6.12) — 1°15' twenty-fourths:
 * Odd signs -> count from Leo (4); Even signs -> count from Cancer (3)
 */
export function calculateD24ChaturvimshamshaSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const part = getEqualVargaPart(degInSign, 24); // 0..23
  const startSign = isOddSign ? 4 : 3;
  return (startSign + part) % 12;
}

/**
 * D27: Saptavimshamsha / Bhamsa / Nakshatramsha (BPHS 6.13) — 1°06'40" twenty-sevenths:
 * Fire signs -> Aries (0); Earth signs -> Cancer (3); Air signs -> Libra (6); Water signs -> Capricorn (9)
 */
export function calculateD27SaptavimshamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 27); // 0..26
  const elementGroup = signIdx % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water
  const startSign = (elementGroup * 3) % 12; // 0, 3, 6, 9
  return (startSign + part) % 12;
}

/**
 * D30: Trimshamsha (BPHS 6.14-15) — Unequal planetary segments ruled by Mars, Saturn, Jupiter, Mercury, Venus:
 * - Odd signs:
 *   0°..5°   (5° Mars)    -> Aries (0)
 *   5°..10°  (5° Saturn)  -> Aquarius (10)
 *   10°..18° (8° Jupiter) -> Sagittarius (8)
 *   18°..25° (7° Mercury) -> Gemini (2)
 *   25°..30° (5° Venus)   -> Libra (6)
 * - Even signs:
 *   0°..5°   (5° Venus)   -> Taurus (1)
 *   5°..12°  (7° Mercury) -> Virgo (5)
 *   12°..20° (8° Jupiter) -> Pisces (11)
 *   20°..25° (5° Saturn)  -> Capricorn (9)
 *   25°..30° (5° Mars)    -> Scorpio (7)
 */
export function calculateD30TrimshamshaSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const d = degInSign + 1e-9;
  if (isOddSign) {
    if (d < 5) return 0;   // Aries (Mars)
    if (d < 10) return 10; // Aquarius (Saturn)
    if (d < 18) return 8;  // Sagittarius (Jupiter)
    if (d < 25) return 2;  // Gemini (Mercury)
    return 6;              // Libra (Venus)
  } else {
    if (d < 5) return 1;   // Taurus (Venus)
    if (d < 12) return 5;  // Virgo (Mercury)
    if (d < 20) return 11; // Pisces (Jupiter)
    if (d < 25) return 9;  // Capricorn (Saturn)
    return 7;              // Scorpio (Mars)
  }
}

/**
 * D40: Khavedamsha / Chatvarimshamsha (BPHS 6.16) — 0°45' fortieths:
 * Odd signs -> count from Aries (0); Even signs -> count from Libra (6)
 */
export function calculateD40KhavedamshaSign(signIdx: number, degInSign: number): number {
  const isOddSign = signIdx % 2 === 0;
  const part = getEqualVargaPart(degInSign, 40); // 0..39
  const startSign = isOddSign ? 0 : 6;
  return (startSign + part) % 12;
}

/**
 * D45: Akshavedamsha (BPHS 6.17) — 0°40' forty-fifths:
 * Movable signs -> Aries (0); Fixed signs -> Leo (4); Dual signs -> Sagittarius (8)
 */
export function calculateD45AkshavedamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 45); // 0..44
  const modality = signIdx % 3; // 0=Movable, 1=Fixed, 2=Dual
  const startSign = modality === 0 ? 0 : modality === 1 ? 4 : 8;
  return (startSign + part) % 12;
}

/**
 * D60: Shashtiamsha (BPHS 6.18-24) — 0°30' sixtieths:
 * Count continuously from the same sign: `(signIdx + part) % 12`
 */
export function calculateD60ShashtiamshaSign(signIdx: number, degInSign: number): number {
  const part = getEqualVargaPart(degInSign, 60); // 0..59
  return (signIdx + part) % 12;
}

/**
 * Returns the classical BPHS Shashtiamsha (D60) Amsha Deity and auspiciousness for a sidereal longitude.
 * In Odd signs, Amsha 1..60 follows BPHS order directly; in Even signs, the order is reversed (60..1).
 */
export function getD60ShashtiamshaDeity(longitude: number): ShashtiamshaDeityInfo {
  const { isOddSign, degInSign } = decomposeSiderealLongitude(longitude);
  const part = getEqualVargaPart(degInSign, 60); // 0..59
  const deityIdx = isOddSign ? part : 59 - part;
  const entry = BPHS_SHASHTIAMSHA_DEITIES[deityIdx];
  return {
    amshaNumber: part + 1,
    name: entry.name,
    hindiName: entry.hindiName,
    isAuspicious: entry.isAuspicious
  };
}

/**
 * Calculates the sign index (0..11) occupied by a planetary longitude in a divisional chart.
 * Dispatches each of the 16 canonical Shodashavargas to its own dedicated BPHS function.
 */
export function getVargaSignIndex(longitude: number, division: number): number {
  if (!Number.isInteger(division) || division < 1) {
    throw new Error('Varga division must be a positive integer.');
  }
  const { signIdx, degInSign, isOddSign } = decomposeSiderealLongitude(longitude);

  switch (division) {
    case 1:
      return calculateD1RashiSign(signIdx);
    case 2:
      return calculateD2HoraSign(signIdx, degInSign);
    case 3:
      return calculateD3DrekkanaSign(signIdx, degInSign);
    case 4:
      return calculateD4ChaturthamshaSign(signIdx, degInSign);
    case 7:
      return calculateD7SaptamshaSign(signIdx, degInSign);
    case 9:
      return calculateD9NavamshaSign(signIdx, degInSign);
    case 10:
      return calculateD10DashamshaSign(signIdx, degInSign);
    case 12:
      return calculateD12DwadashamshaSign(signIdx, degInSign);
    case 16:
      return calculateD16ShodashamshaSign(signIdx, degInSign);
    case 20:
      return calculateD20VimshamshaSign(signIdx, degInSign);
    case 24:
      return calculateD24ChaturvimshamshaSign(signIdx, degInSign);
    case 27:
      return calculateD27SaptavimshamshaSign(signIdx, degInSign);
    case 30:
      return calculateD30TrimshamshaSign(signIdx, degInSign);
    case 40:
      return calculateD40KhavedamshaSign(signIdx, degInSign);
    case 45:
      return calculateD45AkshavedamshaSign(signIdx, degInSign);
    case 60:
      return calculateD60ShashtiamshaSign(signIdx, degInSign);

    // Supplementary non-BPHS vargas (flagged as unverified in VargaChartResult & VARGA_DEFINITIONS)
    case 5: {
      const part = getEqualVargaPart(degInSign, 5);
      const oddMapping = [0, 10, 8, 2, 6];
      const evenMapping = [1, 5, 11, 9, 7];
      return isOddSign ? oddMapping[part] : evenMapping[part];
    }
    case 6: {
      const part = getEqualVargaPart(degInSign, 6);
      const startSign = isOddSign ? 0 : 6;
      return (startSign + part) % 12;
    }
    case 8: {
      const part = getEqualVargaPart(degInSign, 8);
      const modality = signIdx % 3;
      const startSign = modality === 0 ? 0 : modality === 1 ? 8 : 4;
      return (startSign + part) % 12;
    }
    case 11: {
      const part = getEqualVargaPart(degInSign, 11);
      const startSign = (12 - signIdx) % 12;
      return (startSign + part) % 12;
    }

    default:
      throw new Error(
        `Unsupported or unverified Varga division D${division}. Only the 16 canonical Parashari Shodashavargas (${VERIFIED_SHODASHAVARGA_DIVISIONS.map(d => `D${d}`).join(', ')}) are verified.`
      );
  }
}

/**
 * Calculates the exact degree within the assigned divisional sign (0° to <30°).
 * Special handling for unequal Trimshamsha (D30), and exact rational scaling for equal-arc divisions.
 */
export function getVargaDegreeInSign(longitude: number, division: number): number {
  if (!VARGA_DEFINITIONS.some(v => v.division === division)) {
    throw new Error(`Varga D${division} has no verified degree-mapping formula.`);
  }
  const { signIdx, degInSign, isOddSign } = decomposeSiderealLongitude(longitude);

  if (division === 1) {
    return degInSign;
  }

  // D30 Trimshamsha: Unequal planetary portions (BPHS Ch. 6, slokas 14-15)
  if (division === 30) {
    const d = degInSign + 1e-9;
    let degInVarga = 0;
    if (isOddSign) {
      if (d < 5) degInVarga = (degInSign / 5) * 30; // Mars (0-5°)
      else if (d < 10) degInVarga = ((degInSign - 5) / 5) * 30; // Saturn (5-10°)
      else if (d < 18) degInVarga = ((degInSign - 10) / 8) * 30; // Jupiter (10-18°)
      else if (d < 25) degInVarga = ((degInSign - 18) / 7) * 30; // Mercury (18-25°)
      else degInVarga = ((degInSign - 25) / 5) * 30; // Venus (25-30°)
    } else {
      if (d < 5) degInVarga = (degInSign / 5) * 30; // Venus (0-5°)
      else if (d < 12) degInVarga = ((degInSign - 5) / 7) * 30; // Mercury (5-12°)
      else if (d < 20) degInVarga = ((degInSign - 12) / 8) * 30; // Jupiter (12-20°)
      else if (d < 25) degInVarga = ((degInSign - 20) / 5) * 30; // Saturn (20-25°)
      else degInVarga = ((degInSign - 25) / 5) * 30; // Mars (25-30°)
    }
    return Math.min(Math.max(degInVarga, 0), 30 - 1e-7);
  }

  // Equal-arc divisions: use exact rational scaling `(degInSign * division) / 30`
  const scaled = (degInSign * division) / 30;
  const part = getEqualVargaPart(degInSign, division);
  const fracInPart = Math.max(0, scaled - part);
  const degInVarga = fracInPart * 30;
  return Math.min(Math.max(degInVarga, 0), 30 - 1e-7);
}

/**
 * Returns the 1-based Varga segment number within the D1 sign (e.g., 1..9 for D9, 1..5 for D30, 1..60 for D60).
 */
export function getVargaPartNumber(longitude: number, division: number): number {
  if (!VARGA_DEFINITIONS.some(v => v.division === division)) {
    throw new Error(`Varga D${division} has no supported part-number formula.`);
  }
  const { degInSign, isOddSign } = decomposeSiderealLongitude(longitude);
  if (division <= 1) return 1;
  if (division === 30) {
    const d = degInSign + 1e-9;
    if (isOddSign) {
      if (d < 5) return 1;
      if (d < 10) return 2;
      if (d < 18) return 3;
      if (d < 25) return 4;
      return 5;
    } else {
      if (d < 5) return 1;
      if (d < 12) return 2;
      if (d < 20) return 3;
      if (d < 25) return 4;
      return 5;
    }
  }
  return getEqualVargaPart(degInSign, division) + 1;
}

/**
 * Calculates a complete divisional chart with fully synchronized planets, ascendant,
 * 12 Whole-Sign houses, retrograde preservation, Vargottama detection, and verification metadata.
 */
export function calculateDivisionalChart(
  planets: PlanetPosition[],
  ascendant: HouseCusp,
  divisionInput: number | string
): VargaChartResult {
  const division = typeof divisionInput === 'number'
    ? divisionInput
    : Number(String(divisionInput).trim().replace(/^[dD]/, ''));
  if (!Number.isInteger(division) || division < 1) {
    throw new Error('A divisional chart requires a valid positive D-number (for example D9).');
  }
  const knownDef = VARGA_DEFINITIONS.find(v => v.division === division);
  const vargaDef: VargaDefinition = knownDef || {
    division,
    code: `D${division}`,
    name: `Unverified D${division}`,
    hindiName: `डी-${division} (असत्यापित वर्ग)`,
    significanceHindi: 'असत्यापित वर्ग चक्र — प्रामाणिक षोडशवर्ग में सम्मिलित नहीं',
    isShodashavarga: false,
    isVerified: false,
    verificationStatus: 'unverified_unsupported',
    classicalSource: 'Unsupported / Unverified Division',
    formulaSummary: 'Unverified division',
    warning: `D${division} is not a verified classical Parashari Varga division.`,
    warningHindi: `डी-${division} प्रामाणिक पराशरी षोडशवर्ग में सम्मिलित नहीं है।`
  };

  const warnings: string[] = [];
  const warningsHindi: string[] = [];
  if (!vargaDef.isVerified) {
    if (vargaDef.warning) warnings.push(vargaDef.warning);
    if (vargaDef.warningHindi) warningsHindi.push(vargaDef.warningHindi);
  }

  const isSupportedDivision = Boolean(knownDef);

  // 1. Calculate Divisional Ascendant
  const ascNatalDecomp = decomposeSiderealLongitude(ascendant.longitude);
  const ascNatalSign = ZODIAC_SIGNS[ascNatalDecomp.signIdx];
  const ascSignIndex = isSupportedDivision
    ? getVargaSignIndex(ascendant.longitude, division)
    : ascNatalDecomp.signIdx;
  const ascSign = ZODIAC_SIGNS[ascSignIndex];
  const ascDegInVarga = isSupportedDivision
    ? getVargaDegreeInSign(ascendant.longitude, division)
    : ascNatalDecomp.degInSign;
  const ascVargaLon = ascSignIndex * 30 + ascDegInVarga;
  const ascNakIdx = Math.min(Math.floor(ascVargaLon / (360 / 27)), 26);

  const vargaAscendant: VargaAscendant = {
    houseNumber: 1,
    longitude: ascVargaLon,
    signIndex: ascSignIndex,
    signName: ascSign.name,
    signHindiName: ascSign.hindiName,
    degreeInSign: ascDegInVarga,
    degFormatted: formatDMS(ascDegInVarga),
    nakshatraName: NAKSHATRAS[ascNakIdx]?.hindiName || ascendant.nakshatraName,
    signLord: ascSign.lord,
    d1Longitude: ascendant.longitude,
    d1SignIndex: ascNatalDecomp.signIdx,
    d1SignName: ascNatalSign.name,
    d1SignHindiName: ascNatalSign.hindiName,
    d1DegreeInSign: ascNatalDecomp.degInSign,
    d1DegFormatted: formatDMS(ascNatalDecomp.degInSign),
    vargaPartNumber: isSupportedDivision ? getVargaPartNumber(ascendant.longitude, division) : 1
  };

  // 2. Build all 12 Whole-Sign Varga Houses starting from vargaAscendant.signIndex
  const vargaHouses: HouseCusp[] = [];
  for (let h = 1; h <= 12; h++) {
    const hSignIdx = (ascSignIndex + (h - 1)) % 12;
    const hSign = ZODIAC_SIGNS[hSignIdx];
    const hLon = hSignIdx * 30 + ascDegInVarga;
    const hNakIdx = Math.min(Math.floor(hLon / (360 / 27)), 26);
    vargaHouses.push({
      houseNumber: h,
      longitude: hLon,
      signIndex: hSignIdx,
      signName: hSign.name,
      signHindiName: hSign.hindiName,
      degreeInSign: ascDegInVarga,
      degFormatted: formatDMS(ascDegInVarga),
      nakshatraName: NAKSHATRAS[hNakIdx]?.hindiName || ascendant.nakshatraName,
      signLord: hSign.lord
    });
  }

  // 3. Calculate Divisional Planets
  const vargaPlanets: VargaPlanetPosition[] = planets.map(p => {
    const natalDecomp = decomposeSiderealLongitude(p.longitude);
    const natalSign = ZODIAC_SIGNS[natalDecomp.signIdx];
    const pSignIndex = isSupportedDivision
      ? getVargaSignIndex(p.longitude, division)
      : natalDecomp.signIdx;
    const sign = ZODIAC_SIGNS[pSignIndex];
    const house = ((pSignIndex - ascSignIndex + 12) % 12) + 1;
    const degInVarga = isSupportedDivision
      ? getVargaDegreeInSign(p.longitude, division)
      : natalDecomp.degInSign;
    const vargaLon = pSignIndex * 30 + degInVarga;

    // Dignity in this Varga sign
    const vargaDignity = evaluatePlanetaryDignity(p.id, pSignIndex, degInVarga, sign.lord);

    const resultPlanet: VargaPlanetPosition = {
      ...p,
      signIndex: pSignIndex,
      signName: sign.name,
      signHindiName: sign.hindiName,
      house,
      degreeInSign: degInVarga,
      degFormatted: formatDMS(degInVarga),
      longitude: vargaLon,
      dignity: vargaDignity.dignity,
      dignityHindi: vargaDignity.dignityHindi,
      isRetrograde: p.isRetrograde,
      speed: p.speed,
      speedKalaVikala: p.speedKalaVikala || formatSpeedKalaVikala(p.speed),
      isVargottama: pSignIndex === natalDecomp.signIdx,
      natalSignIndex: natalDecomp.signIdx,
      natalLongitude: p.longitude,
      natalDegreeInSign: natalDecomp.degInSign,
      d1Longitude: p.longitude,
      d1SignIndex: natalDecomp.signIdx,
      d1SignName: natalSign.name,
      d1SignHindiName: natalSign.hindiName,
      d1DegreeInSign: natalDecomp.degInSign,
      d1DegFormatted: formatDMS(natalDecomp.degInSign),
      vargaPartNumber: isSupportedDivision ? getVargaPartNumber(p.longitude, division) : 1
    };

    if (division === 60) {
      resultPlanet.shashtiamshaDeity = getD60ShashtiamshaDeity(p.longitude);
    }

    return resultPlanet;
  });

  return {
    varga: vargaDef,
    planets: vargaPlanets,
    ascendant: vargaAscendant,
    houses: vargaHouses,
    isVerified: vargaDef.isVerified,
    isShodashavarga: vargaDef.isShodashavarga,
    verificationStatus: vargaDef.verificationStatus,
    warnings,
    warningsHindi
  };
}

/**
 * Computes all 16 verified classical Parashari Shodashavarga charts (D1..D60) for a given chart.
 */
export function calculateAllVerifiedVargas(
  planets: PlanetPosition[],
  ascendant: HouseCusp
): Record<VerifiedShodashavargaDivision, VargaChartResult> {
  const result = {} as Record<VerifiedShodashavargaDivision, VargaChartResult>;
  for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
    result[div] = calculateDivisionalChart(planets, ascendant, div);
  }
  return result;
}

/**
 * Reconstructs and calculates the exact Divisional Chart(s) from a SavedKundli record,
 * preserving exact birthDate, birthTime, coordinates, IANA timezoneId, ayanamsha, and nodeType.
 */
export function calculateSavedKundliDivisionalChart(
  saved: SavedKundli,
  division?: number
): VargaChartResult {
  const { city } = normalizeCityAndTimezone(
    saved.city,
    saved.coordinates,
    saved.timezoneId,
    saved.timezoneOffset
  );
  const utcDate = localTimeToUtc(saved.birthDate, saved.birthTime, city);
  const ayanamsha = saved.ayanamsha || 'Lahiri';
  const nodeMode = saved.calculationSettings?.nodeType || 'Mean';

  const d1 = calculateVedicPlanets(utcDate, city.latitude, city.longitude, ayanamsha, {
    nodeMode
  });
  const targetDivision = division ?? saved.calculationSettings?.defaultDivision ?? 1;
  return calculateDivisionalChart(d1.planets, d1.ascendant, targetDivision);
}
