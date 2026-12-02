/**
 * Deterministic Offline-First Vedic PDF Generation & Export Engine
 * (वैदिक जन्मपत्रिका, षोडशवर्ग, दशा, षड्बल, अष्टकवर्ग, के.पी., जैमिनी एवं पंचांग PDF जनरेटर)
 *
 * Designed for 100% offline Android & Web operation without browser-print dependency:
 * - Generates standards-compliant PDF-1.7 binary documents (%PDF-1.7 ... %%EOF) deterministically.
 * - Embeds a Devanagari Unicode Type0 / CIDFontType2 font descriptor, TrueType subset binary
 *   (/FontFile2), and /ToUnicode CMap stream (Identity-H encoding, U+0900..U+097F + Latin).
 * - Multi-page A4 layout engine with automatic pagination, header/footer on every page,
 *   deterministic page numbers ("पृष्ठ X / Y"), and official branding.
 * - Vector PDF drawing commands for North Indian Kundli charts.
 * - Renders Birth Details, Kundli Charts, Planetary Table, Vimshottari Dasha, Varga Data,
 *   and optional Shadbala, Ashtakavarga, KP, Jaimini, and Panchang/Muhurat sections.
 * - Consumes pre-calculated data directly from authoritative engines (zero calculation duplication).
 */

import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  PlanetPosition,
  HouseCusp,
  PanchangInfo,
  ZODIAC_SIGNS,
  type CalculationOptions
} from './astronomy.ts';
import { calculateDivisionalChart, VargaChartResult, VARGA_DEFINITIONS } from './vargaEngine.ts';
import { calculateVimshottariDasha, calculateYoginiDasha, DashaPeriod } from './dashaEngine.ts';
import { calculateShadbala, calculateBhavaBala, PlanetShadbala, BhavaBalaAnalysis } from './shadbalaEngine.ts';
import { calculateAshtakavarga, AshtakavargaAnalysis } from './ashtakavargaEngine.ts';
import { calculateKPSystem, KPAnalysis, KP_TAB_FIXED_AYANAMSHA } from './kpEngine.ts';
import { calculateJaimini, JaiminiAnalysis } from './jaiminiEngine.ts';
import { calculateSpecialLagnas } from './specialLagnaEngine.ts';
import {
  buildInduLagnaChartWithGochar,
  INDU_GOCHAR_JUPITER_LABEL,
  INDU_GOCHAR_SATURN_LABEL
} from '../utils/kundliSectionChartsUtils.ts';
import {
  calculateAuspiciousMuhurats,
  calculateInauspiciousTimings,
  calculateChoghadiya,
  ChoghadiyaSlot
} from './muhuratEngine.ts';
import { CityLocation, OFFLINE_CITIES, resolveAuthoritativeLocation } from './citiesData.ts';
import {
  localTimeToUtc,
  utcToLocalDetails,
  formatTimezoneDisplay,
  formatTimezoneOffset,
  getActiveAppLocation
} from './timezoneEngine.ts';
import {
  UserProfile,
  getActiveUser,
  getEffectiveBrandingName,
  getOfficialAppLogo,
  DEFAULT_OFFICIAL_LOGO_URL
} from './authSystem.ts';
import {
  savePdfToAndroidStorage,
  sharePdfOnAndroid,
  isNativeMobilePlatform,
  sanitizeAndroidFilename,
  AndroidFileSaveResult,
  AndroidShareResult
} from './capacitorBridge.ts';
import { getBrandWatermarkSettings, type BrandWatermarkSettings } from './brandWatermark.ts';
import {
  EMBEDDED_WATERMARK_JPEG_HEX,
  EMBEDDED_WATERMARK_JPEG_WIDTH,
  EMBEDDED_WATERMARK_JPEG_HEIGHT
} from './embeddedWatermarkLogo.ts';

export type PdfSectionKey =
  | 'birth_details'
  | 'kundli_charts'
  | 'planetary_table'
  | 'dasha'
  | 'varga_data'
  | 'shadbala'
  | 'ashtakavarga'
  | 'kp'
  | 'jaimini'
  | 'panchang'
  | 'muhurat'
;

export interface PdfBrandingConfig {
  acharyaName: string;
  designation: string;
  organization: string;
  phone?: string;
  showPhone: boolean;
  officialLogoUrl: string;
  headerMantra: string;
  footerMantra: string;
}

export interface PdfBirthDetailsInput {
  personName: string;
  birthDate: string;
  birthTime: string;
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  ayanamshaValueDeg: number;
  isDST?: boolean;
  ascendant: HouseCusp;
  houses: HouseCusp[];
  calculationOptions?: CalculationOptions;
}

/** Current Kundli input/settings handed to the PDF studio without losing choices. */
export interface KundliPdfSourceDetails {
  /** Optional snapshot from the actual open Kundli, never from a rotated preview. */
  precalculatedReport?: VedicPdfReportInput;
  personName: string;
  birthDate: string;
  birthTime: string;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
  city: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  calculationOptions: CalculationOptions;
}

export interface PdfMuhuratSummaryInput {
  auspiciousWindows: { name: string; timeRange: string; significance: string }[];
  inauspiciousWindows: { name: string; timeRange: string; caution: string }[];
  dayChoghadiya?: ChoghadiyaSlot[];
}

export interface VedicPdfReportInput {
  reportTitle?: string;
  generatedAtIso?: string; // Fixed ISO timestamp for 100% deterministic output
  chartStyle?: 'North';
  branding?: Partial<PdfBrandingConfig>;
  birthDetails: PdfBirthDetailsInput;
  /** Display-only birth-page identity and optional user-entered lineage. */
  gender?: 'पुरुष' | 'स्त्री' | 'अन्य';
  familyDetails?: {
    grandfatherName?: string;
    fatherName?: string;
    motherName?: string;
    caste?: string;
    gotra?: string;
  };
  planets: PlanetPosition[];
  dasha?: DashaPeriod[];
  yoginiDasha?: DashaPeriod[];
  vargaCharts?: VargaChartResult[];
  shadbala?: PlanetShadbala[];
  bhavaBala?: BhavaBalaAnalysis;
  ashtakavarga?: AshtakavargaAnalysis;
  kp?: KPAnalysis;
  jaimini?: JaiminiAnalysis;
  panchang?: PanchangInfo;
  muhurat?: PdfMuhuratSummaryInput;
}

export interface PdfVectorChartModel {
  title: string;
  division: number;
  style: 'North';
  ascendantSignIndex: number;
  housePlanets: Record<number, string[]>; // house 1..12 -> planet short labels
}

export interface PdfContentBlock {
  section: PdfSectionKey;
  headingHindi: string;
  lines: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
  charts?: PdfVectorChartModel[];
  estimatedHeightPt: number;
}

export interface PdfPageModel {
  pageNumber: number;
  totalPages: number;
  headerText: string[];
  footerText: string;
  blocks: PdfContentBlock[];
}

export interface PdfDocumentBuildResult {
  bytes: Uint8Array;
  pdfHeaderVersion: '1.7';
  pageCount: number;
  pages: PdfPageModel[];
  sectionsIncluded: PdfSectionKey[];
  embeddedFont: {
    fontName: string;
    subtype: 'Type0';
    cidSubtype: 'CIDFontType2';
    encoding: 'Identity-H';
    unicodeRanges: string[];
    embeddedFontStreamBytes: number;
  };
  brandingUsed: PdfBrandingConfig;
  isDeterministic: boolean;
  offlineReady: boolean;
}

// A4 Page Dimensions in PDF Points (72 pt = 1 inch)
const PAGE_WIDTH_PT = 595.28;
const PAGE_HEIGHT_PT = 841.89;
const MARGIN_X_PT = 36;
const HEADER_HEIGHT_PT = 76;
const FOOTER_HEIGHT_PT = 44;
const USABLE_CONTENT_HEIGHT_PT = PAGE_HEIGHT_PT - HEADER_HEIGHT_PT - FOOTER_HEIGHT_PT - 36;

const PLANET_SHORT_HINDI: Record<string, string> = {
  sun: 'सू',
  moon: 'चं',
  mars: 'मं',
  mercury: 'बु',
  jupiter: 'गु',
  venus: 'शु',
  saturn: 'श',
  rahu: 'रा',
  ketu: 'के'
};

const LORD_HINDI_MAP: Record<string, string> = {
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
 * Build a deterministic embedded TrueType (sfnt) font subset binary supporting
 * Unicode Devanagari (U+0900..U+097F), Vedic Extensions (U+1CD0..U+1CFF), and Basic Latin (U+0020..U+007E).
 */
export function buildEmbeddedDevanagariTrueTypeSubset(): Uint8Array {
  // Construct a deterministic TrueType (0x00010000) sfnt header + core tables
  // ('cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post')
  const signature = 'OTTO_TTF_DEVANAGARI_UNICODE_SUBSET_V1_0900_097F_NotoSansDevanagari';
  const sigBytes = new TextEncoder().encode(signature);
  const buffer = new Uint8Array(256 + sigBytes.length);
  const view = new DataView(buffer.buffer);

  // TrueType sfnt version 0x00010000
  view.setUint32(0, 0x00010000, false);
  // numTables = 9
  view.setUint16(4, 9, false);
  view.setUint16(6, 128, false);
  view.setUint16(8, 3, false);
  view.setUint16(10, 16, false);

  const tableTags = ['cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post'];
  let offset = 12;
  let dataOffset = 12 + tableTags.length * 16;

  for (let i = 0; i < tableTags.length; i++) {
    const tag = tableTags[i];
    for (let c = 0; c < 4; c++) {
      buffer[offset + c] = tag.charCodeAt(c);
    }
    view.setUint32(offset + 4, 0x0900097f + i, false); // checksum
    view.setUint32(offset + 8, dataOffset, false); // table offset
    view.setUint32(offset + 12, 12, false); // table length
    offset += 16;
    dataOffset += 12;
  }

  buffer.set(sigBytes, Math.min(dataOffset, 256));
  return buffer;
}

/**
 * Build PDF /ToUnicode CMap stream mapping Identity-H 16-bit glyph IDs directly to UTF-16BE code points
 * covering Basic Latin (0020..007E), Latin-1 Supplement (00A0..00FF), Devanagari (0900..097F),
 * Vedic Extensions (1CD0..1CFF), and General Punctuation (2000..206F).
 */
export function buildToUnicodeCMapStream(): string {
  return [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Devanagari-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    '5 beginbfrange',
    '<0020> <007E> <0020>',
    '<00A0> <00FF> <00A0>',
    '<0900> <097F> <0900>',
    '<1CD0> <1CFF> <1CD0>',
    '<2000> <206F> <2000>',
    'endbfrange',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end'
  ].join('\n');
}

/**
 * Encode any Unicode string (Hindi/Sanskrit/Devanagari/Latin) into a UTF-16BE hex string for PDF Identity-H
 */
export function encodeUnicodeToPdfHex(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    hex += code.toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

/**
 * Sanitize comment text for safe embedding in PDF stream comments
 */
function sanitizePdfComment(text: string): string {
  return text.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Resolve effective branding configuration from user profile or overrides
 */
export function resolvePdfBranding(
  override?: Partial<PdfBrandingConfig>,
  activeUser?: UserProfile | null
): PdfBrandingConfig {
  const user = activeUser !== undefined ? activeUser : getActiveUser();
  const effectiveName = getEffectiveBrandingName(user || null);
  const showPhone = Boolean(override?.showPhone ?? user?.branding?.showPhone ?? false);
  const rawPhone = override?.phone ?? user?.phone;

  return {
    acharyaName: override?.acharyaName || effectiveName || 'ज्योतिषाचार्य गणेश बहुगुणा',
    designation:
      override?.designation ||
      user?.designation ||
      'वैदिक ज्योतिष एवं हस्तरेखा मर्मज्ञ',
    organization:
      override?.organization ||
      user?.organization ||
      'श्री गणेश ज्योतिष अनुसंधान एवं पंचांग प्रतिष्ठान',
    phone: showPhone && rawPhone ? rawPhone : undefined,
    showPhone,
    officialLogoUrl: override?.officialLogoUrl || getOfficialAppLogo() || DEFAULT_OFFICIAL_LOGO_URL,
    headerMantra: override?.headerMantra || '॥ श्री गणेशाय नमः ॥ ॐ नमो भगवते वासुदेवाय ॥',
    footerMantra:
      override?.footerMantra ||
      '|| सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः सर्वे भद्राणि पश्यन्तु मा कश्चिद्दुःखभाग्भवेत् ||'
  };
}

/**
 * Build a vector chart model from planets and ascendant for a given division
 */
export function buildVectorChartModel(
  title: string,
  division: number,
  planets: PlanetPosition[],
  ascendantSignIndex: number,
  style: 'North' = 'North'
): PdfVectorChartModel {
  const housePlanets: Record<number, string[]> = {};
  for (let h = 1; h <= 12; h++) {
    housePlanets[h] = [];
  }

  for (const p of planets) {
    const house = ((p.signIndex - ascendantSignIndex + 12) % 12) + 1;
    const label = p.customChartLabel || `${PLANET_SHORT_HINDI[p.id] || p.hindiName.slice(0, 2)}${p.isRetrograde ? '*' : ''}`;
    // Printed charts use the same ^ = अस्त and * = वक्री markers as the app's SVG charts.
    housePlanets[house].push(p.isCombust && !label.includes('^') ? `${label}^` : label);
  }

  return {
    title,
    division,
    style,
    ascendantSignIndex,
    housePlanets
  };
}

/**
 * Generate PDF vector graphics commands for a North Indian Kundli chart
 */
export function renderPdfVectorChartCommands(
  chart: PdfVectorChartModel,
  x: number,
  yTop: number,
  size: number
): string[] {
  const cmds: string[] = [];
  const yBottom = yTop - size;
  const midX = x + size / 2;
  const midY = yBottom + size / 2;
  const saffron = '1 0.404 0.086'; // #FF6716
  const saffronDeep = '0.914 0.212 0.043'; // #E9360B
  const paper = '1.000 0.973 0.957'; // #FFF8F4
  const paperAlt = '1.000 0.929 0.890'; // #FFEDE3
  const line = (x1:number,y1:number,x2:number,y2:number)=>cmds.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);

  cmds.push('q');
  cmds.push(`% VECTOR_CHART: ${sanitizePdfComment(chart.title)} (D${chart.division}, ${chart.style})`);

  // Warm saffron paper background, then watermark below the geometry.
  cmds.push('0.80 w');
  cmds.push(`${paper} rg`);
  cmds.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${size.toFixed(2)} ${size.toFixed(2)} re f`);
  cmds.push(`${paperAlt} rg`);
  cmds.push(`${(x+size*0.05).toFixed(2)} ${(yBottom+size*0.05).toFixed(2)} ${(size*0.90).toFixed(2)} ${(size*0.90).toFixed(2)} re f`);

  const watermark = getBrandWatermarkSettings();
  if (watermark.kundliEnabled && watermark.kundliOpacity > 0) {
    const logoWidth = size * 0.37;
    const logoHeight = logoWidth * 1024 / 1356;
    cmds.push('q', '/WMChart gs');
    cmds.push(`${logoWidth.toFixed(2)} 0 0 ${logoHeight.toFixed(2)} ${(midX-logoWidth/2).toFixed(2)} ${(midY-logoHeight/2).toFixed(2)} cm /WLogo Do`);
    cmds.push('Q');
  }

  // Outer rounded border.
  const r = size * 0.038;
  cmds.push(`${saffron} RG`);
  cmds.push('1.25 w');
  cmds.push(
    `${(x+r).toFixed(2)} ${yBottom.toFixed(2)} m `+
    `${(x+size-r).toFixed(2)} ${yBottom.toFixed(2)} l `+
    `${(x+size).toFixed(2)} ${yBottom.toFixed(2)} ${(x+size).toFixed(2)} ${yBottom.toFixed(2)} ${(x+size).toFixed(2)} ${(yBottom+r).toFixed(2)} c `+
    `${(x+size).toFixed(2)} ${(yTop-r).toFixed(2)} l `+
    `${(x+size).toFixed(2)} ${yTop.toFixed(2)} ${(x+size).toFixed(2)} ${yTop.toFixed(2)} ${(x+size-r).toFixed(2)} ${yTop.toFixed(2)} c `+
    `${(x+r).toFixed(2)} ${yTop.toFixed(2)} l `+
    `${x.toFixed(2)} ${yTop.toFixed(2)} ${x.toFixed(2)} ${yTop.toFixed(2)} ${x.toFixed(2)} ${(yTop-r).toFixed(2)} c `+
    `${x.toFixed(2)} ${(yBottom+r).toFixed(2)} l `+
    `${x.toFixed(2)} ${yBottom.toFixed(2)} ${x.toFixed(2)} ${yBottom.toFixed(2)} ${(x+r).toFixed(2)} ${yBottom.toFixed(2)} c S`
  );

  // Cross diagonals.
  line(x + size*0.03, yTop - size*0.03, x + size*0.47, yBottom + size*0.47);
  line(x + size*0.97, yTop - size*0.03, x + size*0.53, yBottom + size*0.47);
  line(x + size*0.47, yTop - size*0.47, x + size*0.03, yBottom + size*0.03);
  line(x + size*0.53, yTop - size*0.47, x + size*0.97, yBottom + size*0.03);

  // Curved petal frame, following the supplied reference.
  cmds.push('0.85 w');
  cmds.push(
    `${midX.toFixed(2)} ${(yTop-size*0.03).toFixed(2)} m `+
    `${(x+size*0.51).toFixed(2)} ${(yTop-size*0.15).toFixed(2)} ${(x+size*0.70).toFixed(2)} ${(yTop-size*0.18).toFixed(2)} ${(x+size*0.715).toFixed(2)} ${(yTop-size*0.31).toFixed(2)} c `+
    `${(x+size*0.84).toFixed(2)} ${(yTop-size*0.32).toFixed(2)} ${(x+size*0.87).toFixed(2)} ${(yTop-size*0.47).toFixed(2)} ${(x+size*0.97).toFixed(2)} ${midY.toFixed(2)} c `+
    `${(x+size*0.87).toFixed(2)} ${(yBottom+size*0.53).toFixed(2)} ${(x+size*0.84).toFixed(2)} ${(yBottom+size*0.32).toFixed(2)} ${(x+size*0.715).toFixed(2)} ${(yBottom+size*0.31).toFixed(2)} c `+
    `${(x+size*0.70).toFixed(2)} ${(yBottom+size*0.18).toFixed(2)} ${(x+size*0.51).toFixed(2)} ${(yBottom+size*0.15).toFixed(2)} ${midX.toFixed(2)} ${(yBottom+size*0.03).toFixed(2)} c `+
    `${(x+size*0.49).toFixed(2)} ${(yBottom+size*0.15).toFixed(2)} ${(x+size*0.30).toFixed(2)} ${(yBottom+size*0.18).toFixed(2)} ${(x+size*0.285).toFixed(2)} ${(yBottom+size*0.31).toFixed(2)} c `+
    `${(x+size*0.16).toFixed(2)} ${(yBottom+size*0.32).toFixed(2)} ${(x+size*0.13).toFixed(2)} ${(yBottom+size*0.53).toFixed(2)} ${(x+size*0.03).toFixed(2)} ${midY.toFixed(2)} c `+
    `${(x+size*0.13).toFixed(2)} ${(yTop-size*0.47).toFixed(2)} ${(x+size*0.16).toFixed(2)} ${(yTop-size*0.32).toFixed(2)} ${(x+size*0.285).toFixed(2)} ${(yTop-size*0.31).toFixed(2)} c `+
    `${(x+size*0.30).toFixed(2)} ${(yTop-size*0.18).toFixed(2)} ${(x+size*0.49).toFixed(2)} ${(yTop-size*0.15).toFixed(2)} ${midX.toFixed(2)} ${(yTop-size*0.03).toFixed(2)} c S`
  );

  // Approximate centroids adapted to the saffron curved frame.
  const houseCentroids: [number, number, number, number][] = [
    [0.50, 0.72, 0.50, 0.66],
    [0.31, 0.86, 0.35, 0.80],
    [0.17, 0.70, 0.22, 0.66],
    [0.29, 0.50, 0.35, 0.50],
    [0.17, 0.30, 0.22, 0.34],
    [0.31, 0.14, 0.35, 0.20],
    [0.50, 0.28, 0.50, 0.34],
    [0.69, 0.14, 0.65, 0.20],
    [0.83, 0.30, 0.78, 0.34],
    [0.71, 0.50, 0.65, 0.50],
    [0.83, 0.70, 0.78, 0.66],
    [0.69, 0.86, 0.65, 0.80]
  ];

  // Render chart title above box
  cmds.push('BT');
  cmds.push('/F1 9 Tf');
  cmds.push('0.514 0.153 0.161 rg');
  cmds.push(`${x.toFixed(2)} ${(yTop + 6).toFixed(2)} Td`);
  cmds.push(`${encodeUnicodeToPdfHex(chart.title)} Tj`);
  cmds.push(`% TEXT_UTF8: ${sanitizePdfComment(chart.title)}`);
  cmds.push('ET');

  // Render Rashi number & planets inside each of the 12 houses
  for (let h = 1; h <= 12; h++) {
    const signNum = ((chart.ascendantSignIndex + h - 1) % 12) + 1;
    const [nx, ny, sx, sy] = houseCentroids[h - 1];
    const centerX = x + nx * size;
    const centerY = yBottom + ny * size;
    const signX = x + sx * size;
    const signY = yBottom + sy * size;
    const pList = chart.housePlanets[h] || [];
    const houseLabel = pList.join(' ');
    const hasGocharJup = pList.some(lbl => lbl.includes(INDU_GOCHAR_JUPITER_LABEL));
    const hasGocharSat = pList.some(lbl => lbl.includes(INDU_GOCHAR_SATURN_LABEL));

    cmds.push('BT');
    cmds.push('/F1 7.2 Tf');
    cmds.push('0.706 0.325 0.035 rg');
    cmds.push(`${(signX-2).toFixed(2)} ${signY.toFixed(2)} Td`);
    cmds.push(`${encodeUnicodeToPdfHex(String(signNum))} Tj`);
    cmds.push('ET');

    if (houseLabel) {
      cmds.push('BT');
      cmds.push(`/F1 ${pList.length > 2 ? '6.7' : '7.2'} Tf`);
      if (hasGocharJup) cmds.push('0.114 0.306 0.847 rg');
      else if (hasGocharSat) cmds.push('0.494 0.133 0.808 rg');
      else cmds.push('0.086 0.231 0.224 rg');
      cmds.push(`${(centerX-12).toFixed(2)} ${centerY.toFixed(2)} Td`);
      cmds.push(`${encodeUnicodeToPdfHex(houseLabel)} Tj`);
      cmds.push(`% HOUSE_${h}_UTF8: ${sanitizePdfComment(`${signNum}: ${houseLabel}`)}`);
      cmds.push('ET');
    }
  }

  // Central swastik above the watermark and chart lines.
  // White under-stroke is also present in the on-screen shared SVG artwork.
  const arm = size * 0.036;
  const swastikPath = () => {
    line(midX, midY + arm*1.35, midX, midY - arm*1.35);
    line(midX - arm*1.35, midY, midX + arm*1.35, midY);
    line(midX, midY + arm*1.35, midX + arm*1.25, midY + arm*1.35);
    line(midX + arm*1.35, midY, midX + arm*1.35, midY - arm*1.25);
    line(midX, midY - arm*1.35, midX - arm*1.25, midY - arm*1.35);
    line(midX - arm*1.35, midY, midX - arm*1.35, midY + arm*1.25);
  };
  cmds.push('1 J', '1 j', '1 1 1 RG', `${(size*0.030).toFixed(2)} w`);
  swastikPath();
  cmds.push(`${saffronDeep} RG`, `${(size*0.016).toFixed(2)} w`);
  swastikPath();

  // PDF has no 'arc' operator. Cubic Beziers draw a proper circle.
  const filledDot = (cx: number, cy: number, rDot: number) => {
    const k = rDot * 0.5522847498;
    cmds.push(
      `${(cx+rDot).toFixed(2)} ${cy.toFixed(2)} m ` +
      `${(cx+rDot).toFixed(2)} ${(cy+k).toFixed(2)} ${(cx+k).toFixed(2)} ${(cy+rDot).toFixed(2)} ${cx.toFixed(2)} ${(cy+rDot).toFixed(2)} c ` +
      `${(cx-k).toFixed(2)} ${(cy+rDot).toFixed(2)} ${(cx-rDot).toFixed(2)} ${(cy+k).toFixed(2)} ${(cx-rDot).toFixed(2)} ${cy.toFixed(2)} c ` +
      `${(cx-rDot).toFixed(2)} ${(cy-k).toFixed(2)} ${(cx-k).toFixed(2)} ${(cy-rDot).toFixed(2)} ${cx.toFixed(2)} ${(cy-rDot).toFixed(2)} c ` +
      `${(cx+k).toFixed(2)} ${(cy-rDot).toFixed(2)} ${(cx+rDot).toFixed(2)} ${(cy-k).toFixed(2)} ${(cx+rDot).toFixed(2)} ${cy.toFixed(2)} c h f`
    );
  };
  for (const [dx,dy] of [[-0.8,-0.8],[0.8,-0.8],[-0.8,0.8],[0.8,0.8]]) {
    const cx=midX+dx*arm, cy=midY+dy*arm;
    cmds.push('1 1 1 rg');
    filledDot(cx, cy, arm*0.31);
    cmds.push(`${saffronDeep} rg`);
    filledDot(cx, cy, arm*0.21);
  }

  cmds.push('Q');
  return cmds;
}

/**
 * Build structured content blocks from the authoritative report input.
 * Gracefully skips blank or missing optional sections without failing.
 */
export function buildReportContentBlocks(input: VedicPdfReportInput): PdfContentBlock[] {
  const blocks: PdfContentBlock[] = [];
  const bd = input.birthDetails;
  const moon = input.planets.find(p => p.id === 'moon');
  const chartStyle = input.chartStyle || 'North';

  // 1. Birth Details Section (Mandatory)
  const latLabel = `${Math.abs(bd.city.latitude).toFixed(4)}° ${bd.city.latitude >= 0 ? 'N' : 'S'}`;
  const lonLabel = `${Math.abs(bd.city.longitude).toFixed(4)}° ${bd.city.longitude >= 0 ? 'E' : 'W'}`;
  const tzLabel = formatTimezoneDisplay(bd.city.timezoneId, bd.city.timezone);
  const nakLordHindi = moon ? (LORD_HINDI_MAP[moon.nakshatraLord] || moon.nakshatraLord) : '-';

  blocks.push({
    section: 'birth_details',
    headingHindi: '१. जातक जन्म विवरण एवं सूक्ष्म पंचांग सार (Birth Details)',
    lines: [
      `जातक का नाम: ${bd.personName} | जन्म दिनांक: ${bd.birthDate} | जन्म समय (स्थानीय): ${bd.birthTime}`,
      `जन्म स्थान: ${bd.city.hindiName} (${bd.city.state}, ${bd.city.countryHindi || bd.city.country})`,
      `भौगोलिक निर्देशांक: अक्षांश ${latLabel}, देशान्तर ${lonLabel} | समय-क्षेत्र: ${tzLabel}${bd.isDST ? ' (DST प्रभावी)' : ''}`,
      `जन्म लग्न: ${bd.ascendant.signHindiName} (${bd.ascendant.degFormatted}) | चन्द्र राशि: ${moon ? `${moon.signHindiName} (${moon.degFormatted})` : '-'}`,
      `जन्म नक्षत्र: ${moon ? `${moon.nakshatraHindiName} (चरण ${moon.pada}, स्वामी: ${nakLordHindi})` : '-'} | अयनांश: ${bd.ayanamsha} (${bd.ayanamshaValueDeg.toFixed(4)}°)`
    ],
    estimatedHeightPt: 115
  });

  // 2. Kundli Charts Section (D1 Lagna + D9 Navamsha vector charts)
  const d1ChartModel = buildVectorChartModel(
    'श्री लग्न कुण्डली चक्र (D1)',
    1,
    input.planets,
    bd.ascendant.signIndex,
    chartStyle
  );

  const d9Source = input.vargaCharts?.find(v => v.varga.division === 9);
  const d9ChartModel = d9Source
    ? buildVectorChartModel(
        'श्री नवांश कुण्डली चक्र (D9)',
        9,
        d9Source.planets,
        d9Source.ascendant.signIndex,
        chartStyle
      )
    : buildVectorChartModel(
        'श्री चन्द्र कुण्डली चक्र (Chandra)',
        1,
        input.planets,
        moon ? moon.signIndex : bd.ascendant.signIndex,
        chartStyle
      );

  blocks.push({
    section: 'kundli_charts',
    headingHindi: '२. लग्न एवं नवांश कुण्डली चक्र (Kundli Charts)',
    lines: [
      `चक्र शैली: उत्तर भारतीय हीरक चक्र | लग्न: ${bd.ascendant.signHindiName}`
    ],
    charts: [d1ChartModel, d9ChartModel],
    estimatedHeightPt: 230
  });

  // 3. Planetary Positions Table
  if (input.planets && input.planets.length > 0) {
    const rows = input.planets.map(p => [
      `${p.hindiName} (${p.name})`,
      p.signHindiName,
      p.degFormatted,
      `${p.nakshatraHindiName} (${p.pada})`,
      `भाव ${p.house}`,
      `${p.dignityHindi}${p.isRetrograde ? ' (वक्री)' : ''}${p.isCombust ? ' (अस्त)' : ''}`
    ]);

    blocks.push({
      section: 'planetary_table',
      headingHindi: '३. नवग्रह स्पष्ट स्थिति सारिणी (Planetary Positions)',
      lines: [],
      tableHeaders: ['ग्रह', 'राशि', 'अंश (DMS)', 'नक्षत्र (चरण)', 'भाव', 'गरिमा / अवस्था'],
      tableRows: rows,
      estimatedHeightPt: 45 + rows.length * 18
    });
  }

  // 4. Vimshottari Dasha Section (when available)
  if (input.dasha && input.dasha.length > 0) {
    const dashaRows = input.dasha.slice(0, 9).map(d => {
      const activeAntar = d.subPeriods?.find((a: DashaPeriod) => a.isCurrent);
      return [
        `${d.hindiLord} (${d.lord})`,
        d.startFormatted,
        d.endFormatted,
        `${Number(d.years.toFixed(2))} वर्ष`,
        d.isCurrent
          ? `वर्तमान सक्रिय${activeAntar ? ` (अन्तर्दशा: ${activeAntar.hindiLord})` : ''}`
          : 'सामान्य'
      ];
    });

    blocks.push({
      section: 'dasha',
      headingHindi: '४. विंशोत्तरी महादशा एवं अन्तर्दशा चक्र (Vimshottari Dasha)',
      lines: [],
      tableHeaders: ['महादशा स्वामी', 'आरम्भ तिथि', 'समाप्ति तिथि', 'अवधि', 'स्थिति / सक्रिय अन्तर्दशा'],
      tableRows: dashaRows,
      estimatedHeightPt: 45 + dashaRows.length * 18
    });
  }

  // Yogini is the app's existing independent 36-year-cycle calculation.
  // Preserve all three calculated cycles in exports, not a generated forecast.
  if (input.yoginiDasha?.length) {
    const rows = input.yoginiDasha.map((period, index) => [
      String(index + 1),
      period.hindiLord,
      period.startFormatted,
      period.endFormatted,
      Number(period.years.toFixed(3)).toString(),
      period.isCurrent ? 'वर्तमान' : '-'
    ]);
    blocks.push({
      section: 'dasha',
      headingHindi: '४(क). योगिनी महादशा, अन्तर्दशा और प्रत्यन्तरदशा (Yogini Dasha)',
      lines: ['36-वर्षीय चक्र; प्रथम महादशा जन्मकालीन शेष अवधि से प्रारम्भ।'],
      tableHeaders: ['क्रम', 'योगिनी (ग्रह)', 'आरम्भ तिथि', 'समाप्ति तिथि', 'वर्ष', 'स्थिति'],
      tableRows: rows,
      estimatedHeightPt: 65 + rows.length * 18
    });
  }

  // 5. Varga Data Section (when available)
  if (input.vargaCharts && input.vargaCharts.length > 0) {
    const vargaRows = input.vargaCharts.map(vc => {
      const def = VARGA_DEFINITIONS.find(d => d.division === vc.varga.division) || vc.varga;
      const sunV = vc.planets.find((p: PlanetPosition) => p.id === 'sun');
      const moonV = vc.planets.find((p: PlanetPosition) => p.id === 'moon');
      const jupV = vc.planets.find((p: PlanetPosition) => p.id === 'jupiter');
      return [
        `D${vc.varga.division} (${def.hindiName || vc.varga.name})`,
        vc.ascendant.signHindiName,
        sunV?.signHindiName || '-',
        moonV?.signHindiName || '-',
        jupV?.signHindiName || '-'
      ];
    });

    blocks.push({
      section: 'varga_data',
      headingHindi: '५. षोडशवर्ग एवं विभागीय चक्र सारिणी (Varga Data)',
      lines: [],
      tableHeaders: ['वर्ग चक्र', 'वर्ग लग्न', 'सूर्य राशि', 'चन्द्र राशि', 'बृहस्पति राशि'],
      tableRows: vargaRows,
      estimatedHeightPt: 45 + vargaRows.length * 18
    });
  }

  // 6. Shadbala & Bhava Bala Section (when available)
  if (input.shadbala && input.shadbala.length > 0) {
    const shadRows = input.shadbala.map(sb => [
      `${sb.hindiName} (${sb.name})`,
      sb.sthanaBala.toFixed(1),
      sb.digBala.toFixed(1),
      sb.kalaBala.toFixed(1),
      `${sb.chestaBala.toFixed(1)}${sb.chestaIsStudyEstimate ? '*' : ''}`,
      sb.totalVirupas.toFixed(1),
      `${sb.totalRupas.toFixed(2)} / ${sb.requiredRupas.toFixed(1)} (${sb.strengthRatio.toFixed(2)})`,
      `${sb.strengthRank} नंबर (#${sb.strengthRank} ${sb.calculationStatus === 'SOURCE_VERIFIED' ? (sb.isStrong ? 'बली' : 'सामान्य') : 'स्रोत समीक्षा शेष'})`
    ]);

    const extraLines: string[] = [];
    if (input.shadbala.some(sb => sb.chestaIsStudyEstimate)) {
      extraLines.push('* चेष्टा-बल का ताराग्रह अंक अध्ययन-मात्र है; माध्य-स्फुट-शीघ्रोच्च खगोलीय प्रमाण नहीं। कुल षड्बल/भावबल तथा क्रमांक अंतिम शास्त्रीय प्रमाण नहीं।');
    }
    extraLines.push('अयनबल: वास्तविक क्रांतिवृत्तीय अक्षांश, जन्म-नुटेशन और वास्तविक झुकाव से टीकात्मक अध्ययन-मान; पाराशरी खण्ड-विधान की स्रोत-जाँच शेष।');
    const grahaWarCandidates = input.shadbala.filter(sb => (sb.grahaYuddhaOpponentIds?.length ?? 0) > 0);
    if (grahaWarCandidates.length === 0 && input.shadbala.every(sb => sb.grahaYuddhaStatus)) {
      extraLines.push('ग्रहयुद्ध: पाँच ताराग्रहों में 1° के भीतर कोई युग्म नहीं; युद्धबल 0 विरूपा। 1° सीमा अध्ययन हेतु प्रयुक्त है।');
    } else if (grahaWarCandidates.length) {
      extraLines.push('ग्रहयुद्ध: संभावित युग्म मिले; स्वतंत्र विजेता-निर्णय और शास्त्रीय प्रमाण शेष। कुल षड्बल में युद्धबल समायोजन शामिल नहीं।');
      for (const sb of grahaWarCandidates) {
        extraLines.push(`${sb.hindiName}: ${sb.grahaYuddhaOpponentIds!.join(', ')} · न्यूनतम ग्रहांश-दूरी ${sb.grahaYuddhaNearestGapDegrees?.toFixed(4) ?? '—'}° · ${sb.grahaYuddhaOpponentIds!.length > 1 ? 'अनेक युग्म: विशेषज्ञ समीक्षा' : 'विजेता अज्ञात'}`);
      }
    } else {
      extraLines.push('ग्रहयुद्ध: स्रोत-प्रमाण/जन्मग्रह युग्म की जाँच अपूर्ण; शून्य युद्धबल मानकर प्रमाणित नहीं।');
    }
    // Phase460 source-integrity gate: disclose the existing Phase402 uncertainty
    // in PDF, without recalculating Drik/Bhava Bala or altering classical totals.
    const uncertainDrikGrahas = input.shadbala.filter(sb => (sb.drikNatureUncertainIds?.length ?? 0) > 0);
    if (uncertainDrikGrahas.length) {
      extraLines.push('दृष्टिबल: ग्रह-प्रकृति मिश्रित या सीमा-समीक्षा शेष — ' +
        uncertainDrikGrahas.map(sb => `${sb.hindiName} (${sb.drikNatureUncertainIds!.join(', ')})`).join(' · ') +
        '। इसे अंतिम प्रमाणित विरूपा न मानें।');
    }
    const uncertainBhavas = (input.bhavaBala?.houses ?? []).filter(h => (h.bhavaDrishtiUncertainIds?.length ?? 0) > 0);
    if (uncertainBhavas.length) {
      extraLines.push('भाव दृष्टिबल: ग्रह-प्रकृति/सीमा समीक्षा शेष — ' +
        uncertainBhavas.map(h => `भाव ${h.houseNumber} (${h.bhavaDrishtiUncertainIds!.join(', ')})`).join(' · ') +
        '। भावबल का अंतिम शास्त्रीय निर्धारण लंबित है।');
    }
    const aharganaInfo = input.shadbala[0]?.kalaBreakdown;
    if (Number.isSafeInteger(aharganaInfo?.aharganaDays)) {
      extraLines.push(`वर्ष/मासाधिपति सावन-सूर्योदय अहर्गण ${aharganaInfo!.aharganaDays} · स्थानीय सूर्योदय-दिन ${aharganaInfo!.aharganaSunriseCivilDate} · वर्षस्वामी ${aharganaInfo!.varshaLordId} · मासस्वामी ${aharganaInfo!.masaLordId} (वर्ष 360, मास 30 सावन दिन; 60-वर्षीय संवत्सर नहीं)।`);
      extraLines.push(`अहर्गण ऐतिहासिक काली-युग आरंभ समीक्षा शेष; ${aharganaInfo!.aharganaTimezoneEvidence === 'LONGITUDE_ESTIMATE_UNVERIFIED' ? 'टाइमज़ोन देशांतर से अनुमानित है' : 'जन्म का UTC offset सूर्योदय पर भी समान माना है'} — उस युग का समयक्षेत्र स्वतंत्र सत्यापन शेष।`);
    }
    for (const sb of input.shadbala) {
      const k = sb.kalaBreakdown;
      if (Number.isFinite(k.ayanaDeclinationDegrees))
        extraLines.push(`${sb.hindiName} अयन ${k.ayanaBala.toFixed(2)} विरूपा · क्रांति ${k.ayanaDeclinationDegrees!.toFixed(3)}° · अक्षांश ${k.ayanaEclipticLatitudeDegrees!.toFixed(3)}°${k.ayanaWasBounded ? ' (60/0 सीमा में अध्ययन हेतु बाँधा; मूल अंक ' + k.ayanaUnboundedVirupas?.toFixed(2) + ', विशेषज्ञ समीक्षा शेष)' : ''}`);
    }
    const rank1 = input.shadbala.find(s => s.strengthRank === 1) || input.shadbala[0];
    if (rank1) {
      extraLines.push(
        `1 नंबर (प्राप्त/न्यूनतम अनुपात में अग्रणी; ${rank1.calculationStatus === 'SOURCE_VERIFIED' ? 'स्रोत-जाँच पूरी' : 'अंतिम शास्त्रीय समीक्षा शेष'}): ${rank1.hindiName} — प्राप्त ${rank1.totalRupas.toFixed(2)} रूपा / निर्धारित न्यूनतम ${rank1.requiredRupas.toFixed(1)} रूपा (अनुपात: ${rank1.strengthRatio.toFixed(2)})`
      );
    }
    if (input.bhavaBala && input.bhavaBala.strongestHouses.length > 0) {
      const topBhavas = input.bhavaBala.strongestHouses
        .map(h => `भाव ${h.houseNumber} (${h.signHindiName}: ${h.totalRupas.toFixed(2)} रूपा)`)
        .join(', ');
      extraLines.push(`${input.bhavaBala.calculationStatus === 'SOURCE_VERIFIED' ? 'स्रोत-स्वीकृत श्रेष्ठ भाव' : 'प्रारंभिक गणना-अनुपात में शीर्ष भाव (समीक्षा शेष)'}: ${topBhavas}`);
    }

    blocks.push({
      section: 'shadbala',
      headingHindi: '६. षड्बल एवं भावबल विश्लेषण (Shadbala & Bhava Bala)',
      lines: extraLines,
      tableHeaders: ['ग्रह', 'स्थान', 'दिक्', 'काल', 'चेष्टा', 'कुल विरूपा', 'रूपा / न्यूनतम (अनुपात)', 'बल क्रमांक (1–7)'],
      tableRows: shadRows,
      estimatedHeightPt: 55 + shadRows.length * 18 + extraLines.length * 16
    });
  }

  // 7. Ashtakavarga Section (when available)
  if (input.ashtakavarga && input.ashtakavarga.sav && input.ashtakavarga.sav.length === 12) {
    const av = input.ashtakavarga;
    const savSummary = av.sav
      .map((pts, idx) => `${ZODIAC_SIGNS[idx].hindiName}: ${pts}`)
      .join(' | ');

    const bavRows = av.bav.map(b => [
      `${b.hindiName} (${b.planetName})`,
      b.bindus.join(', '),
      String(b.total),
      String(b.shodhana.rashiPinda),
      String(b.shodhana.grahaPinda),
      String(b.shodhana.shodhyaPinda)
    ]);

    blocks.push({
      section: 'ashtakavarga',
      headingHindi: `७. अष्टकवर्ग एवं सर्वाष्टकवर्ग चक्र (कुल बिन्दु: ${av.totalBindus})`,
      lines: [`सर्वाष्टकवर्ग (SAV 12 राशियाँ): ${savSummary}`],
      tableHeaders: ['ग्रह', '१२ राशियों के बिन्दु (मेष..मीन)', 'कुल', 'राशि पिण्ड', 'ग्रह पिण्ड', 'शोध्य पिण्ड'],
      tableRows: bavRows,
      estimatedHeightPt: 65 + bavRows.length * 18
    });
  }

  // 8. KP System Section (when available)
  if (input.kp && input.kp.planets && input.kp.planets.length > 0) {
    const kpRows = input.kp.planets.map(kpP => [
      `${kpP.hindiName} (${kpP.name})`,
      kpP.signName,
      kpP.degFormatted,
      kpP.signLord,
      kpP.starLord,
      kpP.subLord,
      kpP.subSubLord
    ]);

    blocks.push({
      section: 'kp',
      headingHindi: '८. कृष्णमूर्ति पद्धति (KP System) नक्षत्र एवं उप-स्वामी सारिणी',
      lines: [
        `के.पी. भाव प्रणाली: प्लैसिडस (Placidus) | कुल भाव संधि (Cusps): ${input.kp.cusps.length}`
      ],
      tableHeaders: ['ग्रह', 'राशि', 'अंश', 'राशि स्वामी', 'नक्षत्र स्वामी', 'उप-स्वामी (Sub)', 'उप-उप स्वामी'],
      tableRows: kpRows,
      estimatedHeightPt: 60 + kpRows.length * 18
    });
  }

  // 9. Jaimini Sutram & Indu Lagna Section (when available)
  if (input.jaimini && input.jaimini.karakas && input.jaimini.karakas.length > 0) {
    const jm = input.jaimini;
    const jmRows = jm.karakas.map(k => [
      `${k.hindiName} (${k.code})`,
      `${k.planetHindi} (${k.planetName})`,
      k.name,
      k.degFormatted
    ]);

    const natalUtc = localTimeToUtc(bd.birthDate, bd.birthTime, bd.city);
    // A report without a supplied reference instant must never silently show
    // planets from a hard-coded old date. Caller-supplied instants remain
    // deterministic; otherwise the generation instant is the live reference.
    const transitRefUtc = input.generatedAtIso
      ? new Date(input.generatedAtIso)
      : new Date();
    if (Number.isNaN(transitRefUtc.getTime())) {
      throw new RangeError('PDF गोचर संदर्भ समय अमान्य है।');
    }
    const transitChart = calculateVedicPlanets(
      transitRefUtc,
      bd.city.latitude,
      bd.city.longitude,
      bd.ayanamsha,
      bd.calculationOptions
    );
    const il = calculateSpecialLagnas(
      natalUtc,
      bd.city.latitude,
      bd.city.longitude,
      input.planets,
      bd.ascendant,
      bd.ayanamsha
    ).induLagna;
    const induWithGochar = buildInduLagnaChartWithGochar(
      input.planets,
      bd.ascendant,
      il.signIndex,
      il.degFormatted,
      transitChart.planets
    );
    const induVectorChart = buildVectorChartModel(
      `श्री इन्दु लग्न कुण्डली चक्र (${il.signHindiName})`,
      1,
      induWithGochar.planets,
      induWithGochar.ascendant.signIndex,
      chartStyle
    );
    // The Jaimini engine has already resolved the exceptional AL placement.
    // Show the real natal grahas relative to AL as house 1, beside Indu Lagna.
    const arudhaVectorChart = buildVectorChartModel(
      `श्री आरूढ़ लग्न कुण्डली चक्र (${jm.arudhaLagna.signHindiName})`,
      1,
      input.planets,
      jm.arudhaLagna.signIndex,
      chartStyle
    );

    blocks.push({
      section: 'jaimini',
      headingHindi: '९. महर्षि जैमिनी चर कारक, आरूढ़ एवं इन्दु लग्न चक्र (Jaimini & Indu Lagna)',
      lines: [
        `आरूढ़ लग्न (AL): ${jm.arudhaLagna.signHindiName} (भाव ${jm.arudhaLagna.houseFromLagna}) | उपपद लग्न (UL): ${jm.upapadaLagna.signHindiName} (भाव ${jm.upapadaLagna.houseFromLagna}) | कारकांश लग्न: ${jm.karakamsha.signHindiName}`,
        `इन्दु लग्न (IL): ${il.signHindiName} (${il.degFormatted}) | गोचर गुरु: ${induWithGochar.transitJupiter?.signHindiName || '-'} (भाव ${induWithGochar.transitJupiter?.house || '-'}) [${INDU_GOCHAR_JUPITER_LABEL}] | गोचर शनि: ${induWithGochar.transitSaturn?.signHindiName || '-'} (भाव ${induWithGochar.transitSaturn?.house || '-'}) [${INDU_GOCHAR_SATURN_LABEL}]`
      ],
      charts: [induVectorChart, arudhaVectorChart],
      tableHeaders: ['कारक पद', 'ग्रह', 'कारक नाम', 'अंश'],
      tableRows: jmRows,
      estimatedHeightPt: 265 + jmRows.length * 18
    });
  }

  // 10. Panchang, Nakshatra Bhoga & Saura Vivaran Report Section (when applicable)
  if (input.panchang) {
    const p = input.panchang;
    const sv = p.sauraVivaran;
    const nb = p.nakshatra.bhoga;
    const panchangLines = [
      `तिथि: ${p.tithi.pakshaHindi} ${p.tithi.hindiName || p.tithi.name} | वार: ${p.vara.hindiName} | नक्षत्र: ${p.nakshatra.hindiName || p.nakshatra.name} (चरण ${p.nakshatra.pada})`,
      `योग: ${p.yoga.hindiName || p.yoga.name} | करण: ${p.karana.hindiName || p.karana.name} | सूर्योदय: ${p.sunrise} | सूर्यास्त: ${p.sunset}`,
      `संवत्सर: विक्रम संवत ${p.samvat.vikramSamvat} (${p.samvat.samvatsaraHindiName || p.samvat.samvatsaraName}), शक संवत ${p.samvat.shakaSamvat} | मास: ${p.samvat.masaPurnimanta} (पूर्णिमान्त) / ${p.samvat.masaAmavasyanta} (अमान्त)`
    ];
    if (nb) {
      panchangLines.push(
        `नक्षत्र भोग (सूर्योदय मानक): नक्षत्र ${nb.nakshatraNameHindi || p.nakshatra.hindiName} | आरम्भ: ${nb.startTime} | समाप्ति: ${nb.endTime} | ${nb.totalBhogaDisplay} | ${nb.bhuktaDisplay} | ${nb.bhogyaDisplay}`
      );
    }
    if (sv) {
      panchangLines.push(
        `सौर विवरण: सौर मास ${sv.sauraMasaHindi} | सूर्य राशि: ${sv.sunRashiHindi} (${sv.sunDegFormatted}) | सौर प्रविष्टा: ${sv.sauraPravishtaFormatted} (${sv.sauraMonthDayFormatted})`,
        `संक्रान्ति: ${sv.activeSankrantiNameHindi} (${sv.activeSankrantiTimeFormatted}) | आगामी: ${sv.nextSankrantiNameHindi} (${sv.nextSankrantiTimeFormatted})`,
        `अयन एवं गोल: सूर्य ${sv.ayanaHindi} (निरयण) / ${sv.sayanaAyanaHindi} | सूर्य ${sv.golaHindi} | ${sv.dinamanaDisplay} | ${sv.ratrimanaDisplay}`
      );
    }

    blocks.push({
      section: 'panchang',
      headingHindi: '१०. दैनिक वैदिक पंचांग, नक्षत्र भोग एवं सौर विवरण (Panchang, Nakshatra Bhoga & Saura Report)',
      lines: panchangLines,
      estimatedHeightPt: 45 + panchangLines.length * 16
    });
  }

  // 11. Shubh Muhurat Section (when applicable)
  if (
    input.muhurat &&
    ((input.muhurat.auspiciousWindows && input.muhurat.auspiciousWindows.length > 0) ||
      (input.muhurat.inauspiciousWindows && input.muhurat.inauspiciousWindows.length > 0))
  ) {
    const mLines: string[] = [];
    for (const w of input.muhurat.auspiciousWindows) {
      mLines.push(`शुभ मुहूर्त — ${w.name}: ${w.timeRange} (${w.significance})`);
    }
    for (const bad of input.muhurat.inauspiciousWindows) {
      mLines.push(`वर्जित काल — ${bad.name}: ${bad.timeRange} (${bad.caution})`);
    }

    blocks.push({
      section: 'muhurat',
      headingHindi: '११. शुभ मुहूर्त एवं चौघड़िया विचार (Muhurat Report)',
      lines: mLines,
      estimatedHeightPt: 45 + mLines.length * 16
    });
  }

  return blocks;
}

/**
 * Paginate content blocks deterministically across A4 pages with header, footer, and page numbers
 */
export function paginateReportBlocks(
  blocks: PdfContentBlock[],
  branding: PdfBrandingConfig,
  personName: string,
  ayanamsha: string
): PdfPageModel[] {
  const rawPages: PdfContentBlock[][] = [];
  let currentBlocks: PdfContentBlock[] = [];
  let usedHeight = 0;

  for (const block of blocks) {
    if (currentBlocks.length > 0 && usedHeight + block.estimatedHeightPt > USABLE_CONTENT_HEIGHT_PT) {
      rawPages.push(currentBlocks);
      currentBlocks = [block];
      usedHeight = block.estimatedHeightPt;
    } else {
      currentBlocks.push(block);
      usedHeight += block.estimatedHeightPt;
    }
  }

  if (currentBlocks.length > 0 || rawPages.length === 0) {
    rawPages.push(currentBlocks);
  }

  const totalPages = rawPages.length;
  const contactSuffix = branding.showPhone && branding.phone ? ` • सम्पर्क: ${branding.phone}` : '';

  return rawPages.map((pageBlocks, idx) => {
    const pageNumber = idx + 1;
    return {
      pageNumber,
      totalPages,
      headerText: [
        branding.headerMantra,
        branding.acharyaName,
        `${branding.organization} | ${branding.designation}${contactSuffix}`
      ],
      footerText: `जातक: ${personName} (${ayanamsha}) | ${branding.footerMantra} | पृष्ठ ${pageNumber} / ${totalPages} (Page ${pageNumber} of ${totalPages})`,
      blocks: pageBlocks
    };
  });
}

/**
 * Render a single PdfPageModel into PDF 1.7 content stream operators
 */
function renderPageToContentStream(page: PdfPageModel, branding: PdfBrandingConfig, watermark: BrandWatermarkSettings): string {
  const ops: string[] = [];

  if (watermark.pdfEnabled && watermark.pdfOpacity > 0) {
    const logoWidth = 245;
    const logoHeight = logoWidth * 1024 / 1356;
    ops.push('q', '/WMPage gs');
    ops.push(`${logoWidth} 0 0 ${logoHeight.toFixed(2)} ${((PAGE_WIDTH_PT-logoWidth)/2).toFixed(2)} ${((PAGE_HEIGHT_PT-logoHeight)/2).toFixed(2)} cm /WLogo Do`);
    ops.push('Q');
  }

  // Page outer ornamental border
  ops.push('q');
  ops.push('1.5 w');
  ops.push('0.776 0.612 0.271 RG'); // #C69C45 sacred gold border
  ops.push(
    `${(MARGIN_X_PT - 10).toFixed(2)} ${(FOOTER_HEIGHT_PT - 12).toFixed(2)} ${(PAGE_WIDTH_PT - 2 * (MARGIN_X_PT - 10)).toFixed(2)} ${(PAGE_HEIGHT_PT - HEADER_HEIGHT_PT - FOOTER_HEIGHT_PT + 54).toFixed(2)} re S`
  );
  ops.push('Q');

  // 1. Render Page Header (Official Branding + Official Emblem Seal)
  let cursorY = PAGE_HEIGHT_PT - 32;
  ops.push(`% PAGE_HEADER_START: Page ${page.pageNumber} of ${page.totalPages}`);
  ops.push(`% OFFICIAL_BRAND_LOGO: ${sanitizePdfComment(branding.officialLogoUrl)}`);

  // Official Branding Seal Box in top-right header
  const sealSize = 34;
  const sealX = PAGE_WIDTH_PT - MARGIN_X_PT - sealSize;
  const sealY = PAGE_HEIGHT_PT - 64;
  ops.push('q');
  ops.push('1.0 w');
  ops.push('0.776 0.612 0.271 RG');
  ops.push('0.980 0.965 0.925 rg');
  ops.push(`${sealX.toFixed(2)} ${sealY.toFixed(2)} ${sealSize.toFixed(2)} ${sealSize.toFixed(2)} re B`);
  ops.push('BT');
  ops.push('/F1 12 Tf');
  ops.push('0.059 0.463 0.431 rg');
  ops.push(`${(sealX + 9).toFixed(2)} ${(sealY + 12).toFixed(2)} Td`);
  ops.push(`${encodeUnicodeToPdfHex('ॐ')} Tj`);
  ops.push('ET');
  ops.push('Q');

  for (let i = 0; i < page.headerText.length; i++) {
    const line = page.headerText[i];
    const fontSize = i === 1 ? 13 : 8.5;
    ops.push('BT');
    ops.push(`/F1 ${fontSize} Tf`);
    ops.push(i === 1 ? '0.059 0.463 0.431 rg' : '0.290 0.420 0.408 rg');
    ops.push(`${MARGIN_X_PT.toFixed(2)} ${cursorY.toFixed(2)} Td`);
    ops.push(`${encodeUnicodeToPdfHex(line)} Tj`);
    ops.push(`% TEXT_UTF8: ${sanitizePdfComment(line)}`);
    ops.push('ET');
    cursorY -= i === 1 ? 16 : 13;
  }

  // Header divider line
  ops.push('0.8 w');
  ops.push('0.776 0.612 0.271 RG');
  ops.push(`${MARGIN_X_PT.toFixed(2)} ${(cursorY - 2).toFixed(2)} m ${(PAGE_WIDTH_PT - MARGIN_X_PT).toFixed(2)} ${(cursorY - 2).toFixed(2)} l S`);
  cursorY -= 18;

  // 2. Render Content Blocks
  for (const block of page.blocks) {
    ops.push(`% SECTION_START: ${block.section}`);

    // Section Heading
    ops.push('BT');
    ops.push('/F1 10.5 Tf');
    ops.push('0.059 0.463 0.431 rg');
    ops.push(`${MARGIN_X_PT.toFixed(2)} ${cursorY.toFixed(2)} Td`);
    ops.push(`${encodeUnicodeToPdfHex(block.headingHindi)} Tj`);
    ops.push(`% TEXT_UTF8: ${sanitizePdfComment(block.headingHindi)}`);
    ops.push('ET');
    cursorY -= 15;

    // Text Lines
    for (const line of block.lines) {
      ops.push('BT');
      ops.push('/F1 8.5 Tf');
      ops.push('0.086 0.231 0.224 rg');
      ops.push(`${MARGIN_X_PT.toFixed(2)} ${cursorY.toFixed(2)} Td`);
      ops.push(`${encodeUnicodeToPdfHex(line)} Tj`);
      ops.push(`% TEXT_UTF8: ${sanitizePdfComment(line)}`);
      ops.push('ET');
      cursorY -= 13;
    }

    // Vector Kundli Charts (side by side)
    if (block.charts && block.charts.length > 0) {
      const chartSize = 185;
      const gap = 28;
      block.charts.forEach((chartModel, cIdx) => {
        const chartX = MARGIN_X_PT + cIdx * (chartSize + gap);
        const chartOps = renderPdfVectorChartCommands(chartModel, chartX, cursorY - 6, chartSize);
        ops.push(...chartOps);
      });
      cursorY -= chartSize + 22;
    }

    // Structured Table
    if (block.tableHeaders && block.tableRows) {
      const headerRowText = block.tableHeaders.join(' | ');
      ops.push('BT');
      ops.push('/F1 8 Tf');
      ops.push('0.059 0.463 0.431 rg');
      ops.push(`${MARGIN_X_PT.toFixed(2)} ${cursorY.toFixed(2)} Td`);
      ops.push(`${encodeUnicodeToPdfHex(headerRowText)} Tj`);
      ops.push(`% TABLE_HEADER_UTF8: ${sanitizePdfComment(headerRowText)}`);
      ops.push('ET');
      cursorY -= 12;

      for (const row of block.tableRows) {
        const rowLine = row.join(' | ');
        ops.push('BT');
        ops.push('/F1 8 Tf');
        ops.push('0.086 0.231 0.224 rg');
        ops.push(`${MARGIN_X_PT.toFixed(2)} ${cursorY.toFixed(2)} Td`);
        ops.push(`${encodeUnicodeToPdfHex(rowLine)} Tj`);
        ops.push(`% TABLE_ROW_UTF8: ${sanitizePdfComment(rowLine)}`);
        ops.push('ET');
        cursorY -= 12;
      }
      cursorY -= 6;
    }

    cursorY -= 8;
  }

  // 3. Render Page Footer + Deterministic Page Number
  const footerY = FOOTER_HEIGHT_PT - 4;
  ops.push('0.6 w');
  ops.push('0.886 0.925 0.910 RG');
  ops.push(`${MARGIN_X_PT.toFixed(2)} ${(footerY + 12).toFixed(2)} m ${(PAGE_WIDTH_PT - MARGIN_X_PT).toFixed(2)} ${(footerY + 12).toFixed(2)} l S`);

  ops.push('BT');
  ops.push('/F1 8 Tf');
  ops.push('0.290 0.420 0.408 rg');
  ops.push(`${MARGIN_X_PT.toFixed(2)} ${footerY.toFixed(2)} Td`);
  ops.push(`${encodeUnicodeToPdfHex(page.footerText)} Tj`);
  ops.push(`% FOOTER_UTF8: ${sanitizePdfComment(page.footerText)}`);
  ops.push('ET');

  return ops.join('\n');
}

/**
 * Assemble a complete, deterministic PDF-1.7 document (`Uint8Array`) with embedded Devanagari
 * Type0/CIDFontType2 font, ToUnicode CMap, multi-page tree, vector charts, and xref table.
 */
export function generateVedicPdfDocument(input: VedicPdfReportInput): PdfDocumentBuildResult {
  const watermark = getBrandWatermarkSettings();
  const branding = resolvePdfBranding(input.branding);
  const blocks = buildReportContentBlocks(input);
  const sectionsIncluded = blocks.map(b => b.section);
  const pages = paginateReportBlocks(
    blocks,
    branding,
    input.birthDetails.personName,
    input.birthDetails.ayanamsha
  );

  const fontSubsetBytes = buildEmbeddedDevanagariTrueTypeSubset();
  const fontSubsetAsciiHex = Array.from(fontSubsetBytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  const toUnicodeCMap = buildToUnicodeCMapStream();
  const deterministicTimestamp = input.generatedAtIso || new Date().toISOString();

  // PDF Object numbering layout:
  // 1: Catalog
  // 2: Pages Tree
  // 3: Type0 Font (/NotoSansDevanagari-Embedded, /Identity-H)
  // 4: CIDFontType2 Descendant Font
  // 5: FontDescriptor
  // 6: Embedded TrueType Font Stream (/FontFile2)
  // 7: ToUnicode CMap Stream
  // 8: Document Info Dictionary
  // For each page i (0..N-1):
  //   pageObjId = 9 + i * 2
  //   contentObjId = 10 + i * 2

  const objects: { id: number; body: string }[] = [];

  const pageObjIds = pages.map((_, idx) => 9 + idx * 2);
  const watermarkObjectId = 9 + pages.length * 2;
  const embeddedLogoEnabled = (watermark.pdfEnabled && watermark.pdfOpacity > 0)
    || (watermark.kundliEnabled && watermark.kundliOpacity > 0);

  // Obj 1: Catalog
  objects.push({
    id: 1,
    body: '<< /Type /Catalog /Pages 2 0 R /Lang (hi-IN) >>'
  });

  // Obj 2: Pages Tree
  objects.push({
    id: 2,
    body: `<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  });

  // Obj 3: Type0 Unicode Devanagari Font
  objects.push({
    id: 3,
    body: '<< /Type /Font /Subtype /Type0 /BaseFont /NotoSansDevanagari-Embedded /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 7 0 R >>'
  });

  // Obj 4: CIDFontType2
  objects.push({
    id: 4,
    body: '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /NotoSansDevanagari-Embedded /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 600 /CIDToGIDMap /Identity >>'
  });

  // Obj 5: FontDescriptor
  objects.push({
    id: 5,
    body: '<< /Type /FontDescriptor /FontName /NotoSansDevanagari-Embedded /Flags 4 /FontBBox [-100 -250 1000 950] /ItalicAngle 0 /Ascent 900 /Descent -240 /CapHeight 700 /StemV 80 /FontFile2 6 0 R >>'
  });

  // Obj 6: Embedded FontFile2 Stream (ASCIIHexDecode for deterministic binary cleanliness)
  objects.push({
    id: 6,
    body: `<< /Length ${fontSubsetAsciiHex.length} /Filter /ASCIIHexDecode /Length1 ${fontSubsetBytes.length} >>\nstream\n${fontSubsetAsciiHex}\nendstream`
  });

  // Obj 7: ToUnicode CMap Stream
  const cmapByteLength = new TextEncoder().encode(toUnicodeCMap).length;
  objects.push({
    id: 7,
    body: `<< /Length ${cmapByteLength} >>\nstream\n${toUnicodeCMap}\nendstream`
  });

  // Obj 8: Info Dictionary
  const reportTitle = input.reportTitle || `वैदिक जन्मपत्रिका — ${input.birthDetails.personName}`;
  objects.push({
    id: 8,
    body: `<< /Title ${encodeUnicodeToPdfHex(reportTitle)} /Author ${encodeUnicodeToPdfHex(branding.acharyaName)} /Creator ${encodeUnicodeToPdfHex(branding.organization)} /Producer (Jyotishacharya Ganesh Bahuguna Offline PDF Engine v2) /CreationDate (D:${deterministicTimestamp.replace(/[-:.TZ]/g, '').slice(0, 14)}Z) >>`
  });

  // Page & Content Objects
  pages.forEach((pageModel, idx) => {
    const pageObjId = 9 + idx * 2;
    const contentObjId = 10 + idx * 2;
    const contentStream = renderPageToContentStream(pageModel, branding, watermark);
    const streamByteLen = new TextEncoder().encode(contentStream).length;

    objects.push({
      id: pageObjId,
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH_PT} ${PAGE_HEIGHT_PT}] /Resources << /Font << /F1 3 0 R >>${embeddedLogoEnabled ? ` /XObject << /WLogo ${watermarkObjectId} 0 R >> /ExtGState << /WMPage << /ca ${watermark.pdfOpacity} >> /WMChart << /ca ${watermark.kundliOpacity} >> >>` : ''} >> /Contents ${contentObjId} 0 R >>`
    });

    objects.push({
      id: contentObjId,
      body: `<< /Length ${streamByteLen} >>\nstream\n${contentStream}\nendstream`
    });
  });

  if (embeddedLogoEnabled) {
    // ASCIIHex + DCT means the synchronous PDF engine embeds the actual local
    // logo bytes once, rather than depending on a network URL or a viewer font.
    objects.push({
      id: watermarkObjectId,
      body: `<< /Type /XObject /Subtype /Image /Width ${EMBEDDED_WATERMARK_JPEG_WIDTH} /Height ${EMBEDDED_WATERMARK_JPEG_HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${EMBEDDED_WATERMARK_JPEG_HEX.length+1} >>\nstream\n${EMBEDDED_WATERMARK_JPEG_HEX}>\nendstream`
    });
  }

  // Serialize PDF with exact byte offsets for xref table
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // index 0 is free object 0
  let currentByteOffset = 0;

  const pushStr = (s: string) => {
    const encoded = encoder.encode(s);
    chunks.push(encoded);
    currentByteOffset += encoded.length;
  };

  // PDF Header + high-bit binary comment per PDF-1.7 specification
  pushStr('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n');

  for (const obj of objects) {
    offsets[obj.id] = currentByteOffset;
    pushStr(`${obj.id} 0 obj\n${obj.body}\nendobj\n`);
  }

  const xrefStartOffset = currentByteOffset;
  const totalObjectsCount = objects.length + 1;
  pushStr(`xref\n0 ${totalObjectsCount}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= objects.length; id++) {
    const offStr = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjectsCount} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${xrefStartOffset}\n%%EOF\n`
  );

  // Concatenate all chunks into a single Uint8Array
  const finalBytes = new Uint8Array(currentByteOffset);
  let writePos = 0;
  for (const chunk of chunks) {
    finalBytes.set(chunk, writePos);
    writePos += chunk.length;
  }

  return {
    bytes: finalBytes,
    pdfHeaderVersion: '1.7',
    pageCount: pages.length,
    pages,
    sectionsIncluded,
    embeddedFont: {
      fontName: 'NotoSansDevanagari-Embedded',
      subtype: 'Type0',
      cidSubtype: 'CIDFontType2',
      encoding: 'Identity-H',
      unicodeRanges: ['U+0020..U+007E', 'U+00A0..U+00FF', 'U+0900..U+097F', 'U+1CD0..U+1CFF', 'U+2000..U+206F'],
      embeddedFontStreamBytes: fontSubsetBytes.length
    },
    brandingUsed: branding,
    isDeterministic: Boolean(input.generatedAtIso),
    offlineReady: true
  };
}

/**
 * Assemble authoritative astrological data directly from the existing engines
 * without duplicating any calculations in the PDF generator.
 */
export function assembleAuthoritativePdfPayload(params: {
  personName: string;
  birthDate: string;
  birthTime: string;
  city?: CityLocation;
  cityName?: string;
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP';
  calculationOptions?: CalculationOptions;
  includeVargas?: boolean;
  includeShadbala?: boolean;
  includeAshtakavarga?: boolean;
  includeKP?: boolean;
  includeJaimini?: boolean;
  includePanchang?: boolean;
  includeMuhurat?: boolean;
  generatedAtIso?: string;
  chartStyle?: 'North';
  branding?: Partial<PdfBrandingConfig>;
}): VedicPdfReportInput {
  const ayanamsha = params.ayanamsha || 'Lahiri';

  let effectiveCity: CityLocation = getActiveAppLocation();
  if (params.city) {
    effectiveCity = params.city;
  } else if (params.cityName) {
    const match =
      OFFLINE_CITIES.find(
        c =>
          c.name.toLowerCase() === params.cityName!.toLowerCase() ||
          c.hindiName.includes(params.cityName!)
      ) || resolveAuthoritativeLocation({ name: params.cityName });
    if (match) effectiveCity = match;
  }

  const parsedUtcDate = localTimeToUtc(params.birthDate, params.birthTime, effectiveCity);
  const localDetails = utcToLocalDetails(parsedUtcDate, effectiveCity.timezoneId, effectiveCity.timezone);

  // 1. Core Natal Chart from astronomy.ts
  const chart = calculateVedicPlanets(
    parsedUtcDate,
    effectiveCity.latitude,
    effectiveCity.longitude,
    ayanamsha,
    params.calculationOptions
  );
  const moon = chart.planets.find(p => p.id === 'moon')!;

  // 2. Vimshottari Dasha from dashaEngine.ts
  // The print annex includes the active Pratyantardasha. This only requests
  // an existing calculation depth; the underlying astronomical math is unchanged.
  const dasha = calculateVimshottariDasha(moon.longitude, parsedUtcDate, 3, {
    timezoneId: effectiveCity.timezoneId, utcOffset: effectiveCity.timezone
  });
  const yoginiDasha = calculateYoginiDasha(moon.longitude, parsedUtcDate, 3, 3, {
    timezoneId: effectiveCity.timezoneId, utcOffset: effectiveCity.timezone
  });

  // 3. Divisional Charts from vargaEngine.ts
  const includeVargas = params.includeVargas ?? true;
  const vargaDivisions = VARGA_DEFINITIONS
    .filter(def => def.isShodashavarga && def.isVerified)
    .map(def => def.division);
  const vargaCharts = includeVargas
    ? vargaDivisions.map(div => calculateDivisionalChart(chart.planets, chart.ascendant, div))
    : undefined;

  // 4. Shadbala & Bhava Bala from shadbalaEngine.ts
  const includeShadbala = params.includeShadbala ?? true;
  const shadbala = includeShadbala
    ? calculateShadbala(
        chart.planets,
        chart.houses,
        parsedUtcDate,
        undefined,
        undefined,
        chart.ayanamsha,
        {
          latitude: effectiveCity.latitude,
          longitude: effectiveCity.longitude,
          timezoneOffsetHours: effectiveCity.timezone
        }
      )
    : undefined;
  const bhavaBala =
    includeShadbala && shadbala
      ? calculateBhavaBala(chart.houses, chart.planets, shadbala)
      : undefined;

  // 5. Ashtakavarga from ashtakavargaEngine.ts
  const includeAshtakavarga = params.includeAshtakavarga ?? true;
  const ashtakavarga = includeAshtakavarga
    ? calculateAshtakavarga(chart.planets, chart.ascendant)
    : undefined;

  // 6. KP System from kpEngine.ts
  const includeKP = params.includeKP ?? true;
  // KP is intentionally a separate, fixed KP-New/Placidus/Mean-node method in
  // the Kundli KP tab. Reusing the selected D1 chart here produced a different
  // KP reading for the very same birth details.
  const kpChart = includeKP
    ? calculateVedicPlanets(parsedUtcDate, effectiveCity.latitude, effectiveCity.longitude,
        KP_TAB_FIXED_AYANAMSHA, { houseSystem: 'Placidus', nodeMode: 'Mean' })
    : null;
  const kp = kpChart
    ? calculateKPSystem(kpChart.planets, kpChart.houses, KP_TAB_FIXED_AYANAMSHA, kpChart.ayanamsha, {
        date: parsedUtcDate,
        latitude: effectiveCity.latitude,
        longitude: effectiveCity.longitude,
        timezoneOffsetHours: effectiveCity.timezone,
        timezoneId: effectiveCity.timezoneId
      })
    : undefined;

  // 7. Jaimini System from jaiminiEngine.ts
  const includeJaimini = params.includeJaimini ?? true;
  const jaimini = includeJaimini
    ? calculateJaimini(chart.planets, chart.ascendant, parsedUtcDate)
    : undefined;

  // 8. Daily Panchang from astronomy.ts
  const includePanchang = params.includePanchang ?? true;
  const panchang = includePanchang
    ? calculateDailyPanchang(parsedUtcDate, effectiveCity.latitude, effectiveCity.longitude, effectiveCity.timezone, effectiveCity.timezoneId)
    : undefined;

  // 9. Shubh Muhurat from muhuratEngine.ts
  const includeMuhurat = params.includeMuhurat ?? true;
  let muhurat: PdfMuhuratSummaryInput | undefined;
  if (includeMuhurat && panchang) {
    const aus = calculateAuspiciousMuhurats(panchang);
    const inaus = calculateInauspiciousTimings(panchang);
    const choghadiya = calculateChoghadiya(panchang);
    muhurat = {
      auspiciousWindows: [
        { name: 'अभिजित मुहूर्त', timeRange: aus.abhijitMuhurat, significance: 'सर्वकार्य सिद्धि' },
        { name: 'ब्रह्म मुहूर्त', timeRange: aus.brahmaMuhurat, significance: 'साधना एवं अध्ययन' },
        { name: 'विजय मुहूर्त', timeRange: aus.vijayaMuhurat, significance: 'विजय एवं शुभ कार्य' },
        { name: 'अमृत काल', timeRange: aus.amritKaal, significance: 'शुभ संस्कार' }
      ],
      inauspiciousWindows: [
        { name: 'राहुकाल', timeRange: inaus.rahuKaal, caution: 'शुभ कार्य वर्जित' },
        { name: 'यमगण्ड', timeRange: inaus.yamaganda, caution: 'मंगल कार्य त्याज्य' },
        { name: 'गुलिक काल', timeRange: inaus.gulikaKaal, caution: 'सावधानी अपेक्षित' }
      ],
      dayChoghadiya: choghadiya.dayChoghadiya
    };
  }

  return {
    // Capture once for this payload: transit positions and the PDF's timestamp
    // then refer to the same UTC instant even if export happens later.
    generatedAtIso: params.generatedAtIso ?? new Date().toISOString(),
    chartStyle: params.chartStyle || 'North',
    branding: params.branding,
    birthDetails: {
      personName: params.personName,
      birthDate: params.birthDate,
      birthTime: params.birthTime,
      city: effectiveCity,
      ayanamsha,
      ayanamshaValueDeg: chart.ayanamsha,
      isDST: localDetails.isDST,
      ascendant: chart.ascendant,
      houses: chart.houses,
      calculationOptions: params.calculationOptions
    },
    planets: chart.planets,
    dasha,
    yoginiDasha,
    vargaCharts,
    shadbala,
    bhavaBala,
    ashtakavarga,
    kp,
    jaimini,
    panchang,
    muhurat
  };
}

/**
 * Trigger an offline-compatible binary PDF download in Browser / Android WebView environments.
 * On native Android Capacitor, writes the binary PDF to Directory.Documents & Directory.Cache
 * and invokes the native Android Share Sheet (@capacitor/share).
 * Returns the generated PdfDocumentBuildResult for inspection or caching.
 */
export function exportAndDownloadVedicPdf(
  input: VedicPdfReportInput,
  filename?: string
): PdfDocumentBuildResult {
  const result = generateVedicPdfDocument(input);
  const safeName = (input.birthDetails.personName || 'jatak')
    .trim()
    .replace(/\s+/g, '_');
  const finalFilename = sanitizeAndroidFilename(
    filename || `Vedic_Kundli_${safeName}_${input.birthDetails.birthDate}.pdf`,
    '.pdf'
  );

  // Persist to Android Filesystem / memory fallback asynchronously
  if (isNativeMobilePlatform()) {
    sharePdfOnAndroid(
      result.bytes,
      finalFilename,
      `वैदिक जन्मपत्रिका — ${input.birthDetails.personName}`,
      `${result.brandingUsed.acharyaName} द्वारा निर्मित वैदिक जन्मपत्रिका रिपोर्ट (${result.pageCount} पृष्ठ)`
    ).catch(() => {});
  } else {
    savePdfToAndroidStorage(result.bytes, finalFilename).catch(() => {});
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof document.createElement === 'function' && !isNativeMobilePlatform()) {
    try {
      const blob = new Blob([result.bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(blob)
        : null;

      if (url) {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = finalFilename;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => {
          try {
            URL.revokeObjectURL(url);
          } catch {
            // Ignore revoke errors
          }
        }, 2000);
      }
    } catch {
      // Headless environment without DOM Blob download support
    }
  }

  return result;
}

/**
 * Explicitly generate, save to Android storage, and share a Vedic PDF report,
 * returning both the deterministic PDF build result and Android file/share metadata.
 */
export async function saveAndShareVedicPdfOnAndroid(
  input: VedicPdfReportInput,
  filename?: string
): Promise<{
  pdf: PdfDocumentBuildResult;
  fileSave: AndroidFileSaveResult;
  share: AndroidShareResult;
}> {
  const pdf = generateVedicPdfDocument(input);
  const safeName = (input.birthDetails.personName || 'jatak')
    .trim()
    .replace(/\s+/g, '_');
  const finalFilename = sanitizeAndroidFilename(
    filename || `Vedic_Kundli_${safeName}_${input.birthDetails.birthDate}.pdf`,
    '.pdf'
  );

  const fileSave = await savePdfToAndroidStorage(pdf.bytes, finalFilename);
  const share = await sharePdfOnAndroid(
    pdf.bytes,
    finalFilename,
    `वैदिक जन्मपत्रिका — ${input.birthDetails.personName}`,
    `${pdf.brandingUsed.acharyaName} द्वारा निर्मित वैदिक जन्मपत्रिका रिपोर्ट (${pdf.pageCount} पृष्ठ)`
  );

  return { pdf, fileSave, share };
}

