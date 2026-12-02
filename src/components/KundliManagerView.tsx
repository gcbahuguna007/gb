import { validateAstroInput } from '../engine/astroInputValidation.ts';
import { resolveBirthTimeUTC } from '../engine/astroTimeResolution.ts';
import { validateKundliBirthEntry } from '../engine/kundliBirthEntryValidation.ts';
import { auditKundliStructuralGeometry } from '../engine/kundliStructuralAuditPhase209.ts';
import {OfflineBirthPaste} from './OfflineBirthPaste.tsx';
import { AnalogClockTimePicker } from './AnalogClockTimePicker.tsx';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { recordRecentLocation } from '../engine/smartLocationSearchEngine.ts';
/**
 * Full Comprehensive Kundli Module (जन्मपत्रिका एवं सम्पूर्ण ज्योतिष चक्र)
 * Supports D1 to D60 Divisional Charts, Planetary Details (ग्रह स्थिति),
 * Vimshottari & Yogini Dasha (दशा), Gochar Transit (गोचर), Shadbala (षड्बल),
 * Ashtakavarga (अष्टकवर्ग),
 * Jaimini, KP System, and Special Lagnas.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getBirthDashaPlanetChain } from '../engine/dashaBirthChainLabel.mjs';
import { createPortal } from 'react-dom';
import { calculateLagnaExtras } from '../engine/lagnaExtrasEngine.ts';
import { loadLagnaExtras, subscribeToLagnaExtras } from '../engine/lagnaExtrasPreferences.ts';
import { filterVisibleExtraBodies } from '../engine/extraBodyVisibility.ts';
import { calculateVedicPlanets, formatSpeedKalaVikala, getVedicGrahaHindiName, PlanetPosition, HouseCusp, ZODIAC_SIGNS } from '../engine/astronomy.ts';
import { assembleAuthoritativePdfPayload, type KundliPdfSourceDetails } from '../engine/pdfGeneratorEngine.ts';
import {
  calculateDivisionalChart,
  VARGA_DEFINITIONS,
  SHODASHAVARGA_DEFINITIONS,
  getVargaSignIndex,
  isVerifiedVarga
} from '../engine/vargaEngine.ts';
import { calculateSpecialLagnas } from '../engine/specialLagnaEngine.ts';
import {
  calculateVimshottariDasha,
  calculateYoginiDasha,
  computeYoginiSubPeriods,
  DASHA_LORDS,
  TOTAL_DASHA_YEARS,
  DASHA_YEAR_CONVENTION,
  formatDashaDateAtBirthplace,
  DashaPeriod
} from '../engine/dashaEngine.ts';
import { calculateAshtakavarga, BAV_RULES_PROVENANCE } from '../engine/ashtakavargaEngine.ts';
import { calculateShadbala, calculateBhavaBala, PlanetShadbala } from '../engine/shadbalaEngine.ts';
import { CHESHTA_METHOD_HINDI } from '../engine/shadbalaCheshtaPhase398.mjs';
import {buildIntegratedStrengthEvidencePhase302} from '../engine/strengthIntegratedEvidencePhase302.mjs';
import {
  calculateAllPlanetaryAvasthasAndBala,
  PlanetAvasthaAndBalaResult
} from '../engine/planetAvasthaEngine.ts';
import { calculateJaimini, JaiminiAnalysis } from '../engine/jaiminiEngine.ts';
import type { GocharSubTabKey } from './GocharAdvancedTabsView.tsx';
import {
  calculateKPSystem,
  calculateKPActiveHouses,
  calculateKPTabFixedAnalysis,
  resolveActiveVimshottariDashaChain,
  KP_TAB_FIXED_AYANAMSHA,
  type KPAnalysis,
  type KPActiveHousesAnalysis,
  type KPActiveHouseItem,
  type KPTabCompleteAnalysis
} from '../engine/kpEngine.ts';
import { analyzeBhriguNandiNadi, type BNNRuleSet } from '../engine/bhriguNandiNadiEngine.ts';
import { analyzeBNNTransits, bnnKaraka, bnnTimingWindow } from '../engine/bnnAdvancedEngine.ts';
import {
  createBirthDataCacheKey,
  notifyBirthDataChanged,
  getOrComputeDerived,
  invalidateCalculationCache,
  clearPersistentCalculationCaches,
  hydrateCalculationCacheFromIndexedDb
} from '../engine/calculationCache.ts';
import { computeKundliDeepAnalysisAsync } from '../engine/workerClient.ts';
import {
  getKundliSessionState,
  saveKundliSessionState
} from '../engine/tabSessionStore.ts';
import { KundliChart } from './KundliChart.tsx';
import { TransitAnalysisUnavailableNotice } from './TransitAnalysisUnavailableNotice.tsx';
import { OFFLINE_CITIES, CityLocation } from '../engine/citiesData.ts';
import { queryLocations } from '../engine/locationDatabase.ts';
import {
  localTimeToUtc,
  utcToLocalDetails,
  formatTimezoneDisplay,
  formatTimezoneOffset,
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation,
  getActiveAppLocation,
  setActiveAppLocation
} from '../engine/timezoneEngine.ts';
import {
  SavedKundli,
  getSavedKundlis,
  inspectActiveKundliStorageSafety,
  countUnassignedLegacySavedKundlis,
  inspectLegacyKundliRecovery,
  recoverUnassignedLegacySavedKundlis,
  getSavedKundliById,
  saveKundliRecord,
  updateSavedKundliClientNotes,
  deleteKundliRecord,
  normalizeCityAndTimezone,
  normalizeBirthTimeString,
  filterSavedKundlisByName,
  recordKundliViewedInIndexedDb,
  syncSavedKundlisWithIndexedDb
} from '../engine/kundliStorageEngine.ts';
import {
  initIndexedDbCache,
  getIndexedDbCacheStatsSync,
  type IndexedDbCacheStats
} from '../engine/indexedDbCacheEngine.ts';

import { KundliPanchangVivaranPanel } from './KundliPanchangVivaranPanel.tsx';
import { getActiveUser } from '../engine/authSystem.ts';
import { findPotentialClientMatches } from '../engine/clientRecordReview.ts';
import { cleanRepeatedDisplayText } from './BorderedTwoColumnTable.tsx';
import { useCustomization } from '../context/CustomizationContext.tsx';
import {
  resolveLayoutContainerClasses,
  sortItemsByCustomOrder
} from '../engine/customizationEngine.ts';
import {
  formatIsoToDdMmYyyy,
  parseDdMmYyyyToIso,
  validateDateOfBirthDdMmYyyy,
  maskDateOfBirthInput,
  DOB_VALIDATION_ERROR_MESSAGE
} from '../engine/dateOfBirthEngine.ts';
import {
  Sparkles, Calendar, Clock, MapPin, User, ShieldCheck, ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  Layers, BarChart3, Star, Compass, Activity, Download, FileText, Check,
  Bookmark, Trash2, FolderOpen, Orbit, BookOpen, RefreshCw, Info, Search, X,
  Share2, Copy, Image as ImageIcon, Bot, Settings, SlidersHorizontal, HelpCircle
} from 'lucide-react';
import { SCREEN_EXPORT_EVENT } from './ScreenExportMenu.tsx';
import {
  formatKundliTextShare,
  formatKundliAiShare,
  triggerNativeKundliShare,
  safeCopyToClipboard,
  type KundliShareMode,
  type KundliSharePayload
} from '../utils/kundliShareUtils.ts';
import {
  recenterChartToSign,
  buildInduLagnaChartWithGochar,
  buildBavKundliAshtakavarga,
  buildBhavaBalaKundliAshtakavarga,
  computeBnnDirectionalTrines,
  buildKpChartData,
  calculateVarshaphalChart,
  calculatePanchadhaMaitriChakra,
  calculateBhavamadhyaDrishti,
  calculateLagnaShubhaAshubha,
  computeCurrentSadeSatiAndDhaiyaRashis,
  getActiveSadeSatiOrDhaiyaLabel
} from '../utils/kundliSectionChartsUtils.ts';

// Optional, high-cost tools are opened only when their Kundli tab is selected.
// The birth form, Lagna chart and calculation engines remain loaded normally.
const VarshphalView = React.lazy(() => import('./VarshphalView.tsx').then(m => ({ default: m.VarshphalView })));
const GocharAdvancedTabsView = React.lazy(() => import('./GocharAdvancedTabsView.tsx').then(m => ({ default: m.GocharAdvancedTabsView })));
const SpecialChakraView = React.lazy(() => import('./SpecialChakraView.tsx').then(m => ({ default: m.SpecialChakraView })));
const AdvancedNumerologyView = React.lazy(() => import('./AdvancedNumerologyView.tsx').then(m => ({ default: m.AdvancedNumerologyView })));
const PrashnaViewer = React.lazy(() => import('./PrashnaViewer.tsx').then(m => ({ default: m.PrashnaViewer })));

function DeferredKundliPanel({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense fallback={
      <div role="status" className="rounded-xl border border-[#E2ECE8] bg-white p-4 text-sm text-[#0F766E]">
        यह कुंडली अनुभाग तैयार हो रहा है…
      </div>
    }>
      {children}
    </React.Suspense>
  );
}

export type { SavedKundli };
export {
  formatIsoToDdMmYyyy,
  parseDdMmYyyyToIso,
  validateDateOfBirthDdMmYyyy,
  maskDateOfBirthInput,
  DOB_VALIDATION_ERROR_MESSAGE,
  filterSavedKundlisByName
};

export function formatBirthPlaceCleanLabel(city: CityLocation): string {
  const baseHindi = (city.hindiName || city.name || '').split(' (')[0].trim();
  const stateOrCountry = city.stateHindi || city.state || city.countryHindi || city.country || '';
  const rawLabel = stateOrCountry ? `${baseHindi}, ${stateOrCountry}` : baseHindi;
  return cleanRepeatedDisplayText(rawLabel);
}

export interface VimshottariHierarchyLevelMeta {
  level: 1 | 2 | 3 | 4 | 5;
  key: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sookshma' | 'Prana';
  shortKey: 'Dasha' | 'Antar' | 'Pratyantar' | 'Shukshma' | 'Pran';
  hindiTitle: string;
  displayLabel: string;
}

export const VIMSHOTTARI_HIERARCHY_LEVELS: readonly VimshottariHierarchyLevelMeta[] = [
  {
    level: 1,
    key: 'Mahadasha',
    shortKey: 'Dasha',
    hindiTitle: 'महादशा',
    displayLabel: 'महादशा — Mahadasha (Dasha)'
  },
  {
    level: 2,
    key: 'Antardasha',
    shortKey: 'Antar',
    hindiTitle: 'अन्तर्दशा',
    displayLabel: 'अन्तर्दशा — Antardasha (Antar)'
  },
  {
    level: 3,
    key: 'Pratyantardasha',
    shortKey: 'Pratyantar',
    hindiTitle: 'प्रत्यन्तर्दशा',
    displayLabel: 'प्रत्यन्तर्दशा — Pratyantardasha (Pratyantar)'
  },
  {
    level: 4,
    key: 'Sookshma',
    shortKey: 'Shukshma',
    hindiTitle: 'सूक्ष्म दशा',
    displayLabel: 'सूक्ष्म दशा — Sookshma Dasha (Shukshma)'
  },
  {
    level: 5,
    key: 'Prana',
    shortKey: 'Pran',
    hindiTitle: 'प्राण दशा',
    displayLabel: 'प्राण दशा — Prana Dasha (Pran)'
  }
];

function formatDashaDateAndTime(
  d: Date,
  zone?: { timezoneId?: string; utcOffset?: number }
): string {
  // Missing birthplace zone => stable UTC fallback (not device-local time).
  const resolvedZone = zone ?? { utcOffset: 0 };
  const local = utcToLocalDetails(d, resolvedZone.timezoneId, resolvedZone.utcOffset ?? 0);
  const hh = String(local.hour).padStart(2, '0');
  const mm = String(local.minute).padStart(2, '0');
  return `${formatDashaDateAtBirthplace(d, resolvedZone)}, ${hh}:${mm}`;
}

export function formatDashaDurationLabel(years: number, level: number): string {
  if (level === 1) {
    return `${years.toFixed(2)} वर्ष`;
  }
  if (level === 2) {
    return `${(years * 12).toFixed(1)} माह`;
  }
  if (level === 3) {
    return `${(years * DASHA_YEAR_CONVENTION.days).toFixed(1)} दिन`;
  }
  if (level === 4) {
    const days = years * DASHA_YEAR_CONVENTION.days;
    return days >= 1 ? `${days.toFixed(2)} दिन` : `${(days * 24).toFixed(1)} घंटे`;
  }
  const hours = years * DASHA_YEAR_CONVENTION.days * 24;
  return hours >= 1 ? `${hours.toFixed(1)} घंटे` : `${(hours * 60).toFixed(0)} मिनट`;
}

/**
 * Resolves exact sub-periods for any clicked Vimshottari Dasha period across all 5 levels:
 * 1: Mahadasha (Dasha) -> 2: Antardasha (Antar) -> 3: Pratyantardasha (Pratyantar) -> 4: Sookshma Dasha (Shukshma) -> 5: Prana Dasha (Pran)
 * Preserves precomputed subPeriods for Levels 2 & 3 from dashaEngine and derives Levels 4 & 5 using exact proportional Vimshottari durations.
 */
export function computeVimshottariSubPeriods(
  parentPeriod: DashaPeriod,
  ancestors: DashaPeriod[],
  birthDate: Date,
  birthplaceTimeZone?: { timezoneId?: string; utcOffset?: number }
): DashaPeriod[] {
  if (parentPeriod.subPeriods && parentPeriod.subPeriods.length > 0) {
    return parentPeriod.subPeriods;
  }

  const nextLevel = (parentPeriod.level ?? 1) + 1;
  if (nextLevel > 5) {
    return [];
  }

  const chain = [...ancestors, parentPeriod];
  const nominalParentYears = chain.reduce((acc, period, idx) => {
    const fullLordYears = DASHA_LORDS.find(d => d.lord === period.lord)?.years ?? period.years;
    return idx === 0 ? fullLordYears : (acc * fullLordYears) / TOTAL_DASHA_YEARS;
  }, 0);

  const SOLAR_YEAR_MS = DASHA_YEAR_CONVENTION.days * 24 * 3600 * 1000;
  const birthTimeMs = birthDate.getTime();
  const parentStartMs = parentPeriod.startDate.getTime();
  const parentEndMs = parentPeriod.endDate.getTime();
  const nominalStartMs =
    parentStartMs > birthTimeMs
      ? parentStartMs
      : parentEndMs - nominalParentYears * SOLAR_YEAR_MS;
  const startLordIndex = DASHA_LORDS.findIndex(d => d.lord === parentPeriod.lord);
  if (startLordIndex === -1) {
    return [];
  }

  const now = new Date();
  const subPeriods: DashaPeriod[] = [];
  let currentStartMs = nominalStartMs;
  for (let i = 0; i < 9; i++) {
    const lordObj = DASHA_LORDS[(startLordIndex + i) % 9];
    const subYears = (nominalParentYears * lordObj.years) / TOTAL_DASHA_YEARS;
    const endMs = i === 8 ? parentEndMs : currentStartMs + subYears * SOLAR_YEAR_MS;

    if (endMs > birthTimeMs) {
      const effStartMs = Math.max(birthTimeMs, currentStartMs);
      const effStart = new Date(effStartMs);
      const effEnd = new Date(endMs);
      const effYears = (endMs - effStartMs) / SOLAR_YEAR_MS;

      subPeriods.push({
        lord: lordObj.lord,
        hindiLord: lordObj.hindi,
        startDate: effStart,
        endDate: effEnd,
        startFormatted: nextLevel >= 4 ? formatDashaDateAndTime(effStart, birthplaceTimeZone)
          : birthplaceTimeZone ? formatDashaDateAtBirthplace(effStart,birthplaceTimeZone) : formatDashaDateAtBirthplace(effStart, { utcOffset: 0 }),
        endFormatted: nextLevel >= 4 ? formatDashaDateAndTime(effEnd, birthplaceTimeZone)
          : birthplaceTimeZone ? formatDashaDateAtBirthplace(effEnd,birthplaceTimeZone) : formatDashaDateAtBirthplace(effEnd, { utcOffset: 0 }),
        years: effYears,
        isCurrent: now >= effStart && now < effEnd,
        level: nextLevel
      });
    }

    currentStartMs = endMs;
  }

  return subPeriods;
}

interface Props {
  onBack?: () => void;
  onOpenPDF?: (details?: KundliPdfSourceDetails, pageCount?: 18 | 46) => void;
  onOpenBackup?: () => void;
}

export type ActiveKundliTab =
  | 'Charts'
  | 'Planets'
  | 'Dasha'
  | 'KP'
  | 'Shodashavarga'
  | 'PanchangVivaran'
  | 'Prashna'
  | 'Gochar'
  | 'BhriguNandiNadi'
  | 'Shadbala'
  | 'Ashtakavarga'
  | 'Jaimini'
  | 'Numerology'
  | 'SpecialLagna'
  | 'Setting';

export type KundliChartTabKey =
  | 'paramparik'
  | 'lagna'
  | 'chandra'
  | 'surya'
  | 'navamsha'
  | 'karakamsha'
  | 'swamsha'
  | 'chalit'
  | 'hora'
  | 'drekkana'
  | 'dashamsha'
  | 'arudha'
  | 'indu';

export interface D1QuickBoxItem {
  key: 'gochar' | 'd9' | 'shadbala' | 'varshaphal' | 'indu_lagna' | 'arudha_lagna';
  label: string;
}

export const D1_SIX_QUICK_BOXES: readonly D1QuickBoxItem[] = [
  { key: 'gochar', label: 'गोचर' },
  { key: 'd9', label: 'D9' },
  { key: 'shadbala', label: 'षड्बल' },
  { key: 'varshaphal', label: 'वर्षफल' },
  { key: 'indu_lagna', label: 'इंदु लग्न' },
  { key: 'arudha_lagna', label: 'आरूढ़' }
];

export interface KundliChartTabDefinition {
  key: KundliChartTabKey;
  label: string;
  shortBadge: string;
  subtitle: string;
}

export const LEVEL1_CHART_TABS: KundliChartTabDefinition[] = [
  {
    key: 'paramparik',
    label: 'पारम्परिक',
    shortBadge: 'D1 + D9',
    subtitle: 'पारम्परिक जन्मपत्रिका — लग्न कुंडली एवं नवमांश चक्र एक साथ'
  },
  {
    key: 'lagna',
    label: 'लग्न',
    shortBadge: 'D1',
    subtitle: 'लग्न कुंडली (राशि चक्र) — देह, व्यक्तित्व, स्वास्थ्य एवं समग्र जीवन'
  },
  {
    key: 'chandra',
    label: 'चन्द्र',
    shortBadge: 'चन्द्र',
    subtitle: 'चन्द्र कुंडली — जन्म राशि को प्रथम भाव मानकर निर्मित चक्र'
  },
  {
    key: 'surya',
    label: 'सूर्य',
    shortBadge: 'सूर्य',
    subtitle: 'सूर्य कुंडली — आत्मा, पिता, तेज एवं राजयोग विचार चक्र'
  },
  {
    key: 'navamsha',
    label: 'नवमांश',
    shortBadge: 'D9',
    subtitle: 'नवमांश कुंडली (D9) — भाग्य, धर्म, दाम्पत्य एवं ग्रहों का आंतरिक बल'
  },
  {
    key: 'karakamsha',
    label: 'कारकांश',
    shortBadge: 'AK-D1',
    subtitle: 'जैमिनी कारकांश कुंडली — आत्मकारक की नवमांश राशि से लग्न चक्र'
  },
  {
    key: 'swamsha',
    label: 'स्वांश',
    shortBadge: 'AK-D9',
    subtitle: 'जैमिनी स्वांश कुंडली — आत्मकारक की नवमांश राशि से नवमांश चक्र'
  },
  {
    key: 'chalit',
    label: 'चलित कुंडली',
    shortBadge: 'चलित',
    subtitle: 'चलित कुंडली — भाव मध्य एवं संधि के अनुसार ग्रहों का भाव फल'
  },
  {
    key: 'hora',
    label: 'होरा (D2)',
    shortBadge: 'D2',
    subtitle: 'होरा चक्र (D2) — धन, कोष, आर्थिक समृद्धि एवं कुटुम्ब विचार'
  },
  {
    key: 'drekkana',
    label: 'द्रेष्काण (D3)',
    shortBadge: 'D3',
    subtitle: 'द्रेष्काण चक्र (D3) — पराक्रम, सहोदर भ्राता-भगिनी एवं साहस विचार'
  },
  {
    key: 'dashamsha',
    label: 'दशमांश (D10)',
    shortBadge: 'D10',
    subtitle: 'दशमांश चक्र (D10) — कर्मक्षेत्र, आजीविका, पद-प्रतिष्ठा एवं राज्य'
  },
  {
    key: 'arudha',
    label: 'आरूढ़',
    shortBadge: 'AL',
    subtitle: 'आरूढ़ — लोक-प्रतीति एवं धन-ऐश्वर्य विचार एक साथ'
  }
];

export interface ParamparikMenuOption {
  index: number;
  key: string;
  label: string;
  isAvailable: boolean;
  targetTab?: ActiveKundliTab;
  targetChartTab?: KundliChartTabKey;
}

export const PARAMPARIK_22_OPTIONS: readonly ParamparikMenuOption[] = [
  { index: 1, key: 'lagna', label: 'लग्न', isAvailable: true, targetTab: 'Charts', targetChartTab: 'paramparik' },
  { index: 2, key: 'navamsha', label: 'नवमांश', isAvailable: true, targetTab: 'Charts', targetChartTab: 'navamsha' },
  { index: 3, key: 'chandra', label: 'चन्द्र', isAvailable: true, targetTab: 'Charts', targetChartTab: 'chandra' },
  { index: 4, key: 'chalit', label: 'चलित', isAvailable: true, targetTab: 'Charts', targetChartTab: 'chalit' },
  { index: 5, key: 'graha_sthiti', label: 'ग्रह स्थिति', isAvailable: true, targetTab: 'Planets' },
  { index: 6, key: 'graha_sthiti_sub', label: 'ग्रह स्थिति सब', isAvailable: true, targetTab: 'KP' },
  { index: 7, key: 'janma_vivaran', label: 'जन्म विवरण', isAvailable: true, targetTab: 'PanchangVivaran' },
  { index: 8, key: 'panchang', label: 'पंचांग', isAvailable: true, targetTab: 'PanchangVivaran' },
  { index: 9, key: 'shodashavarga', label: 'षोडशवर्ग', isAvailable: true, targetTab: 'Shodashavarga' },
  { index: 10, key: 'ashtakavarga', label: 'अष्टकवर्ग', isAvailable: true, targetTab: 'Ashtakavarga' },
  { index: 11, key: 'karakamsha', label: 'कारकांश', isAvailable: true, targetTab: 'Charts', targetChartTab: 'karakamsha' },
  { index: 12, key: 'swamsha', label: 'स्वांश', isAvailable: true, targetTab: 'Charts', targetChartTab: 'swamsha' },
  { index: 13, key: 'dasha', label: 'दशा', isAvailable: true, targetTab: 'Dasha' },
  { index: 15, key: 'varshaphal', label: 'वर्षफल', isAvailable: false },
  { index: 16, key: 'kp', label: 'केपी', isAvailable: true, targetTab: 'KP' },
  { index: 17, key: 'gochar', label: 'गोचर', isAvailable: true, targetTab: 'Gochar' },
  { index: 18, key: 'shadbala', label: 'षड्बल', isAvailable: true, targetTab: 'Shadbala' },
  { index: 19, key: 'prastar_ashtakavarga', label: 'प्रस्तार अष्टकवर्ग', isAvailable: false },
  { index: 20, key: 'bhavamadhya_drishti', label: 'भावमध्य पर दृष्टि', isAvailable: false },
  { index: 21, key: 'maitri_chakra', label: 'मैत्री चक्र', isAvailable: false },
  { index: 22, key: 'ashubha_shubha', label: 'अशुभ व शुभ', isAvailable: false }
];

export const LEVEL2_MAIN_CATEGORIES: Array<{
  key: ActiveKundliTab;
  label: string;
  subtitle: string;
}> = [
  { key: 'Charts', label: 'लग्न', subtitle: 'कुंडली चक्र एवं शुभ-अशुभ' },
  { key: 'Planets', label: 'ग्रह', subtitle: 'स्पष्ट ग्रह, अंश व गति' },
  { key: 'Dasha', label: 'दशा', subtitle: 'विंशोत्तरी एवं योगिनी' },
  { key: 'KP', label: 'KP', subtitle: 'कस्प एवं सब-लॉर्ड' },
  { key: 'Shodashavarga', label: 'षोडशवर्ग', subtitle: 'D1 से D60 वर्ग चक्र' },
  { key: 'PanchangVivaran', label: 'पंचांग विवरण', subtitle: 'जन्म पंचांग, अवाकहड़ा, घातचक्र व खगोलीय विवरण' },
  { key: 'Gochar', label: 'गोचर', subtitle: 'तत्कालीन ग्रह संचार' },
  { key: 'BhriguNandiNadi', label: 'भृगु नंदी नाड़ी', subtitle: 'भृगु नंदी नाड़ी ग्रह सम्बन्ध एवं गोचर प्रगति' },
  { key: 'Shadbala', label: 'षड्बल', subtitle: 'षड्बल एवं भावबल' },
  { key: 'Ashtakavarga', label: 'अष्टकवर्ग', subtitle: 'सर्वाष्टक एवं भिन्नाष्टक' },
  { key: 'Jaimini', label: 'जैमिनी', subtitle: 'चर कारक एवं चर दशा' },
  { key: 'Numerology', label: 'अंक ज्योतिष', subtitle: 'मूलांक, भाग्यांक, नामांक व लो शू ग्रिड' },
  { key: 'SpecialLagna', label: 'विशेष लग्न', subtitle: 'होरा, घटी व श्री लग्न' },
  { key: 'Setting', label: 'सेटिंग', subtitle: 'गणना मानक, अयनांश व डिस्प्ले' }
];

// Classical Gochar favorable houses from Natal Moon (BPHS / Phaladeepika)
const GOCHAR_SHUBHA_HOUSES: Record<string, number[]> = {
  sun: [3, 6, 10, 11],
  moon: [1, 3, 6, 7, 10, 11],
  mars: [3, 6, 11],
  mercury: [2, 4, 6, 8, 10, 11],
  jupiter: [2, 5, 7, 9, 11],
  venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  saturn: [3, 6, 11],
  rahu: [3, 6, 10, 11],
  ketu: [3, 6, 10, 11]
};

const PLANET_HINDI_MAP: Record<string, string> = {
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

const HOUSE_SIGNIFICANCE_HINDI: Record<number, { title: string; domain: string }> = {
  1: { title: 'प्रथम भाव (तनु भाव)', domain: 'देह, स्वास्थ्य, व्यक्तित्व, आत्मबल एवं समग्र जीवन दिशा' },
  2: { title: 'द्वितीय भाव (धन एवं कुटुम्ब भाव)', domain: 'संचित धन, वाणी, कुटुम्ब, नेत्र एवं पारिवारिक संस्कार' },
  3: { title: 'तृतीय भाव (सहज एवं पराक्रम भाव)', domain: 'पराक्रम, साहस, अनुज/भ्राता-भगिनी, संवाद एवं पुरुषार्थ' },
  4: { title: 'चतुर्थ भाव (सुख एवं मातृ भाव)', domain: 'माता, भूमि, भवन, वाहन, मानसिक शांति एवं हृदयस्थ सुख' },
  5: { title: 'पंचम भाव (संतान एवं विद्या भाव)', domain: 'बुद्धि, शिक्षा, विवेक, संतान, पूर्वपुण्य एवं मंत्र उपासना' },
  6: { title: 'षष्ठ भाव (रोग, ऋण एवं शत्रु भाव)', domain: 'प्रतिस्पर्धा क्षमता, सेवा, स्वास्थ्य सावधानी एवं संघर्ष विजय' },
  7: { title: 'सप्तम भाव (जाया / दाम्पत्य भाव)', domain: 'विवाह, जीवनसाथी, साझेदारी, सामाजिक व्यवहार एवं व्यापार' },
  8: { title: 'अष्टम भाव (आयु एवं गुप्त विद्या भाव)', domain: 'आयुष्य, गूढ़ ज्ञान, अनुसंधान, आकस्मिक परिवर्तन एवं अध्यात्म' },
  9: { title: 'नवम भाव (धर्म एवं भाग्य भाव)', domain: 'भाग्य, धर्म, गुरु, पिता, उच्च शिक्षा एवं तीर्थाटन' },
  10: { title: 'दशम भाव (कर्म एवं राज्य भाव)', domain: 'आजीविका, पद-प्रतिष्ठा, कर्मक्षेत्र, यश एवं शासकीय सम्मान' },
  11: { title: 'एकादश भाव (लाभ एवं आय भाव)', domain: 'आय, मनोकामना पूर्ति, ज्येष्ठ भ्राता, मित्र वर्ग एवं उपलब्धि' },
  12: { title: 'द्वादश भाव (व्यय एवं मोक्ष भाव)', domain: 'सद्व्यय, दान, विदेश यात्रा, त्याग, शयन सुख एवं मोक्ष मार्ग' }
};

export const KundliManagerView: React.FC<Props> = React.memo(({ onBack, onOpenPDF, onOpenBackup }) => {
  const initialSession = useMemo(() => getKundliSessionState(), []);
  // First Screen vs Generated Kundli view state
  const [isKundliGenerated, setIsKundliGenerated] = useState<boolean>(
    () => initialSession?.isKundliGenerated ?? false
  );
  const [calculationRevision, setCalculationRevision] = useState(0);
  const refreshAllCalculations = useCallback(() => {
    invalidateCalculationCache('all');
    setCalculationRevision(previous => previous + 1);
  }, []);
  const returnToBirthDetails = useCallback(() => {
    setIsKundliGenerated(false);
    setFirstScreenMode('new');
    if (typeof window !== 'undefined' && window.history && window.history.state?.view === 'generated') {
      window.history.replaceState({ screen: 'kundli' }, '', '#kundli');
    }
  }, []);
  useEffect(() => {
    const onNavigationBack = (event: Event) => {
      if (isKundliGenerated === false) return;
      event.preventDefault();
      returnToBirthDetails();
    };
    window.addEventListener('jyotish_kundli_back', onNavigationBack);
    return () => window.removeEventListener('jyotish_kundli_back', onNavigationBack);
  }, [isKundliGenerated, returnToBirthDetails]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (isKundliGenerated) {
        if (!event.state || event.state.view !== 'generated') {
          setIsKundliGenerated(false);
          setFirstScreenMode('new');
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isKundliGenerated]);

  // Birth input state (internal birthDate stays YYYY-MM-DD for calculation engines)
  const [personName, setPersonName] = useState(() => initialSession?.personName ?? '');
  const [birthDate, setBirthDate] = useState(() => initialSession?.birthDate ?? '');
  const [birthDateDisplay, setBirthDateDisplay] = useState(
    () => initialSession?.birthDateDisplay ?? ''
  );
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [birthTime, setBirthTime] = useState(() => initialSession?.birthTime ?? '');
  const [birthTimeError, setBirthTimeError] = useState<string | null>(null);
  const [birthPlaceError, setBirthPlaceError] = useState<string | null>(null);
  const [gender, setGender] = useState<'पुरुष' | 'स्त्री' | 'अन्य'>(
    () => initialSession?.gender ?? 'पुरुष'
  );
  const hasUserOverriddenNewBirthplaceRef = useRef<boolean>(Boolean(initialSession?.birthPlaceConfirmed && !initialSession?.activeKundliId));
  const [birthPlaceConfirmed, setBirthPlaceConfirmed] = useState<boolean>(
    () => initialSession?.birthPlaceConfirmed ?? Boolean(initialSession?.activeKundliId || initialSession?.isKundliGenerated)
  );
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() => {
    if (initialSession?.activeKundliId || initialSession?.isKundliGenerated) {
      return initialSession.selectedCity;
    }
    return getDefaultLocation() || initialSession?.selectedCity || getActiveAppLocation();
  });
  const [placeSearchText, setPlaceSearchText] = useState<string>(() => {
    if (initialSession?.activeKundliId || initialSession?.isKundliGenerated) {
      return initialSession.placeSearchText;
    }
    const def = getDefaultLocation() || getActiveAppLocation();
    return formatBirthPlaceCleanLabel(def);
  });
  const [isPlaceDropdownOpen, setIsPlaceDropdownOpen] = useState<boolean>(false);
  const [ayanamsha, setAyanamsha] = useState<'Lahiri' | 'Raman' | 'KP'>(
    () => initialSession?.ayanamsha ?? 'Lahiri'
  );

  // Modals, First Screen Tab & Save State
  const [firstScreenMode, setFirstScreenMode] = useState<'new' | 'open' | 'prashna'>(
    () => initialSession?.firstScreenMode ?? 'new'
  );
  const [savedKundliSearchQuery, setSavedKundliSearchQuery] = useState<string>(
    () => initialSession?.savedKundliSearchQuery ?? ''
  );
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [kundliSaveError, setKundliSaveError] = useState('');
  const [activeKundliId, setActiveKundliId] = useState<string | null>(
    () => initialSession?.activeKundliId ?? null
  );

  // Keep New Kundli birthplace pre-filled with Default Location unless user manually changed it for this Kundli
  useEffect(() => {
    if (!activeKundliId && !isKundliGenerated && !hasUserOverriddenNewBirthplaceRef.current) {
      const defLoc = getDefaultLocation();
      setSelectedCity(defLoc);
      setPlaceSearchText(formatBirthPlaceCleanLabel(defLoc));
    }
    return subscribeToDefaultLocation((newDefaultCity) => {
      if (!activeKundliId && !isKundliGenerated && !hasUserOverriddenNewBirthplaceRef.current) {
        setSelectedCity(newDefaultCity);
        setPlaceSearchText(formatBirthPlaceCleanLabel(newDefaultCity));
        setBirthPlaceConfirmed(false);
      }
    });
  }, [activeKundliId, isKundliGenerated]);

  const [savedKundlis, setSavedKundlis] = useState<SavedKundli[]>(() => getSavedKundlis());
  const [scopedIntegrityWarning, setScopedIntegrityWarning] = useState<string>(() => inspectActiveKundliStorageSafety().error || '');
  useEffect(() => {
    const refreshStorageSafety = () => setScopedIntegrityWarning(inspectActiveKundliStorageSafety().error || '');
    window.addEventListener('jyotish_kundlis_updated', refreshStorageSafety);
    return () => window.removeEventListener('jyotish_kundlis_updated', refreshStorageSafety);
  }, []);
  const [unassignedLegacyKundliCount, setUnassignedLegacyKundliCount] = useState<number>(() => countUnassignedLegacySavedKundlis());
  const [legacyRecoveryInspection, setLegacyRecoveryInspection] = useState(() => inspectLegacyKundliRecovery());
  const [legacyRecoveryMessage, setLegacyRecoveryMessage] = useState('');
  const [idbCacheStats, setIdbCacheStats] = useState<IndexedDbCacheStats>(() => getIndexedDbCacheStatsSync());
  const [cacheClearStatus, setCacheClearStatus] = useState<'idle' | 'clearing' | 'done' | 'error'>('idle');
  const filteredSavedKundlis = useMemo(
    () => filterSavedKundlisByName(savedKundlis, savedKundliSearchQuery),
    [savedKundlis, savedKundliSearchQuery]
  );
  const [clientNotesEditingId, setClientNotesEditingId] = useState<string | null>(null);
  const [clientNotesDraft, setClientNotesDraft] = useState('');
  const [clientNotesExpectedRevision, setClientNotesExpectedRevision] = useState('');
  const [clientNoteFeedback, setClientNoteFeedback] = useState('');
  // No duplicate-summary or offline/cache banners on the compact Open Kundli page.
  const clientRecordsToShow = filteredSavedKundlis;

  // Active view tab & sub-states
  // Level 2: Core calculation categories only (no automatic Phalit layer).
  const [activeTab, setActiveTab] = useState<ActiveKundliTab>(() => {
    const savedTab = initialSession?.activeTab;
    return LEVEL2_MAIN_CATEGORIES.some(tab => tab.key === savedTab)
      ? (savedTab as ActiveKundliTab)
      : 'Charts';
  });
  // Level 1: Horizontal Swipeable Chart-Style Tab (defaults to Traditional Lagna Kundli 'paramparik')
  const [activeChartTab, setActiveChartTab] = useState<KundliChartTabKey>('paramparik');
  useEffect(() => {
    if (initialSession?.activeChartTab) {
      setActiveChartTab(initialSession.activeChartTab as KundliChartTabKey);
    }
  }, []);
  // Temporary Lagna sign state for interactive house rotation on Kundli chart (pure view state)
  const [temporaryLagnaSignIndex, setTemporaryLagnaSignIndex] = useState<number | null>(null);
  // KP Active House Engine states: show/hide % in Lagna Kundli, selected house for detail modal, and optional Dasha override
  const [showHouseActivationPercent, setShowHouseActivationPercent] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('jyotish_show_kp_house_activation_pct');
        if (saved !== null) return saved === 'true';
      } catch {
        // Ignore storage errors
      }
    }
    return true;
  });
  const [selectedKpHouseNumber, setSelectedKpHouseNumber] = useState<number | null>(null);
  const [kpDashaOverrideLords, setKpDashaOverrideLords] = useState<{
    mahadasha?: string;
    antardasha?: string;
    pratyantardasha?: string;
    sookshma?: string;
  } | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number>(
    () => initialSession?.selectedDivision ?? 1
  ); // Preserves the saved default division for other calculations and settings.
  // Phase370: the Shodashavarga preview is opt-in; a saved D1/default division
  // must not cause any divisional chart to open before a tab is clicked.
  const [visibleShodashavargaDivision, setVisibleShodashavargaDivision] = useState<number | null>(null);
  useEffect(() => {
    // Leaving and returning to this Kundli section always starts with all 16 charts closed.
    if (activeTab !== 'Shodashavarga') setVisibleShodashavargaDivision(null);
  }, [activeTab]);
  const [activeDashaSystem, setActiveDashaSystem] = useState<'Vimshottari' | 'Yogini'>(
    () => initialSession?.activeDashaSystem ?? 'Vimshottari'
  );
  const [houseSystemSetting, setHouseSystemSetting] = useState<'WholeSign' | 'Placidus' | 'Equal'>(
    () => initialSession?.houseSystem ?? 'WholeSign'
  );
  const [nodeTypeSetting, setNodeTypeSetting] = useState<'Mean' | 'True'>(
    () => initialSession?.nodeMode ?? 'Mean'
  );
  const [dashaSelectedPath, setDashaSelectedPath] = useState<DashaPeriod[]>([]);
  const [isParamparikMenuOpen, setIsParamparikMenuOpen] = useState<boolean>(false);
  const [unavailableOption, setUnavailableOption] = useState<ParamparikMenuOption | null>(null);

  // Preserve birth details and the current view for temporary exits (e.g. PDF).
  // An explicit Home/module Kundli click resets only view fields in App.tsx.
  useEffect(() => {
    saveKundliSessionState({
      isKundliGenerated,
      personName,
      birthDate,
      birthDateDisplay,
      birthTime,
      gender,
      selectedCity,
      placeSearchText,
      birthPlaceConfirmed,
      ayanamsha,
      houseSystem: houseSystemSetting,
      nodeMode: nodeTypeSetting,
      firstScreenMode,
      savedKundliSearchQuery,
      activeKundliId,
      activeTab,
      activeChartTab,
      selectedDivision,
      activeDashaSystem
    });
  }, [
    isKundliGenerated,
    personName,
    birthDate,
    birthDateDisplay,
    birthTime,
    gender,
    selectedCity,
    placeSearchText,
    birthPlaceConfirmed,
    ayanamsha,
    houseSystemSetting,
    nodeTypeSetting,
    firstScreenMode,
    savedKundliSearchQuery,
    activeKundliId,
    activeTab,
    activeChartTab,
    selectedDivision,
    activeDashaSystem
  ]);

  const handleToggleHouseActivationPercent = useCallback(() => {
    setShowHouseActivationPercent(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('jyotish_show_kp_house_activation_pct', String(next));
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }, []);

  // Automatically reset temporary Lagna rotation and Dasha overrides when birth details change
  useEffect(() => {
    setTemporaryLagnaSignIndex(null);
    setSelectedKpHouseNumber(null);
  }, [activeChartTab, activeTab, birthDate, birthTime, selectedCity]);

  useEffect(() => {
    setKpDashaOverrideLords(null);
  }, [birthDate, birthTime, selectedCity]);

  // Compact Sub-Tab states inside each Main Kundli Tab
  const [planetsSubTab, setPlanetsSubTab] = useState<'table' | 'avastha'>('table');
  const [selectedAvasthaPlanetId, setSelectedAvasthaPlanetId] = useState<string>('sun');
  const [gocharSubTab, setGocharSubTab] = useState<GocharSubTabKey>('all');
  const [ashtakavargaSubTab, setAshtakavargaSubTab] = useState<'all' | 'sav' | 'bav'>('all');
  const [shadbalaSubTab, setShadbalaSubTab] = useState<'graha' | 'bhava'>('graha');
  const [jaiminiSubTab, setJaiminiSubTab] = useState<'all' | 'karakas' | 'arudhas' | 'charadasha'>('all');
  const [kpSubTab, setKpSubTab] = useState<'planets' | 'cusps'>('planets');
  const [selectedSpecialLagnaKey, setSelectedSpecialLagnaKey] = useState<string>('hora_lagna');
  const [bnnSubTab, setBnnSubTab] = useState<'all' | 'relations' | 'transits'>('all');
  const [bnnRuleSet, setBnnRuleSet] = useState<BNNRuleSet>('rao-hierarchy');
  // Charts in either Dasha system are opt-in; never open automatically.
  const [dashaChartMode, setDashaChartMode] = useState<'dashanath' | 'lagna' | null>(null);
  useEffect(() => {
    // Returning to Dasha from another tab starts with its charts closed.
    setDashaChartMode(null);
  }, [activeTab]);
  const [gocharChartRef, setGocharChartRef] = useState<'moon' | 'lagna'>('moon');
  const [bnnChartMode, setBnnChartMode] = useState<'natal' | 'progression' | 'transit'>('natal');
  const [selectedBavPlanetId, setSelectedBavPlanetId] = useState<string>('sun');
  const [jaiminiChartMode, setJaiminiChartMode] = useState<'karakamsha' | 'swamsha' | 'arudha'>('karakamsha');
  const [kpChartMode, setKpChartMode] = useState<'chalit' | 'rashi'>('chalit');
  const [varshaphalYear, setVarshaphalYear] = useState<number>(() => new Date().getFullYear());
  const [settingSubTab, setSettingSubTab] = useState<'ayanamsha' | 'display' | 'dasha_standards' | 'record'>('ayanamsha');

  const handleAyanamshaSettingChange = (newAyanamsha: 'Lahiri' | 'Raman' | 'KP') => {
    setAyanamsha(newAyanamsha);
    if (activeKundliId) {
      const updateResult = saveKundliRecord(
        {
          id: activeKundliId,
          personName: personName.trim() || 'अनाम जातक',
          birthDate,
          birthTime: normalizeBirthTimeString(birthTime),
          locationId: selectedCity.locationId,
          city: selectedCity,
          coordinates: {
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude
          },
          timezoneId: selectedCity.timezoneId,
          timezoneOffset: selectedCity.timezone,
          ayanamsha: newAyanamsha,
          calculationSettings: {
            houseSystem: houseSystemSetting,
            nodeType: nodeTypeSetting,
            defaultDivision: selectedDivision
          }
        },
        { existingId: activeKundliId }
      );
      setKundliSaveError(updateResult.success ? '' : (updateResult.error || 'कुंडली परिवर्तन सुरक्षित नहीं हो सका।'));
    }
    refreshAllCalculations();
  };

  const handleSelectParamparikOption = useCallback((opt: ParamparikMenuOption) => {
    setIsParamparikMenuOpen(false);
    if (opt.isAvailable) {
      setUnavailableOption(null);
      if (opt.targetChartTab) {
        setActiveChartTab(opt.targetChartTab);
      }
      if (opt.targetTab) {
        setActiveTab(opt.targetTab);
      }
    } else {
      setUnavailableOption(opt);
    }
  }, []);

  const { activeConfig } = useCustomization();

  const orderedChartTabs = useMemo(
    () => sortItemsByCustomOrder(LEVEL1_CHART_TABS, t => t.key, activeConfig.kundliChartTabOrder),
    [activeConfig.kundliChartTabOrder]
  );

  const orderedMainCategories = useMemo(
    () =>
      sortItemsByCustomOrder(LEVEL2_MAIN_CATEGORIES, c => c.key, activeConfig.kundliCategoryOrder).filter(
        c => c.key !== 'Planets'
      ),
    [activeConfig.kundliCategoryOrder]
  );

  // Refs for auto-scrolling active tab into view in Level 1 & Level 2 horizontal strips
  const chartTabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const categoryTabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Touch / Pointer swipe tracking for Level 1 Chart ViewPager
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  useEffect(() => {
    if (isKundliGenerated === false || activeTab !== 'Charts') return;
    const btn = chartTabButtonRefs.current[activeChartTab];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeChartTab, activeTab, isKundliGenerated]);

  useEffect(() => {
    if (isKundliGenerated === false) return;
    const scrollActiveCategory = () => {
      const btn = categoryTabButtonRefs.current[activeTab];
      if (btn && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    };
    scrollActiveCategory();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', scrollActiveCategory);
      return () => window.removeEventListener('resize', scrollActiveCategory);
    }
  }, [activeTab, isKundliGenerated]);

  const activeChartTabIndex = useMemo(
    () => Math.max(0, orderedChartTabs.findIndex(t => t.key === activeChartTab)),
    [orderedChartTabs, activeChartTab]
  );

  const handleSelectChartTabByIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(orderedChartTabs.length - 1, nextIdx));
      const target = orderedChartTabs[clamped];
      if (target) {
        setActiveChartTab(target.key);
      }
    },
    [orderedChartTabs]
  );

  const handlePrevChartTab = useCallback(() => {
    handleSelectChartTabByIndex(activeChartTabIndex - 1);
  }, [activeChartTabIndex, handleSelectChartTabByIndex]);

  const handleNextChartTab = useCallback(() => {
    handleSelectChartTabByIndex(activeChartTabIndex + 1);
  }, [activeChartTabIndex, handleSelectChartTabByIndex]);

  const handleChartSwipeStart = useCallback((clientX: number, clientY: number) => {
    swipeStartRef.current = { x: clientX, y: clientY, time: Date.now() };
  }, []);

  const handleChartSwipeEnd = useCallback(
    (clientX: number, clientY: number) => {
      if (!swipeStartRef.current) return;
      const dx = clientX - swipeStartRef.current.x;
      const dy = clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;

      // Require clear horizontal swipe (|dx| >= 44px and horizontal dominance) so vertical scroll & taps are never hijacked
      if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0 && activeChartTabIndex < orderedChartTabs.length - 1) {
          handleSelectChartTabByIndex(activeChartTabIndex + 1);
        } else if (dx > 0 && activeChartTabIndex > 0) {
          handleSelectChartTabByIndex(activeChartTabIndex - 1);
        }
      }
    },
    [activeChartTabIndex, orderedChartTabs.length, handleSelectChartTabByIndex]
  );

  // Gochar (Transit) reference date/time state (defaults to current local date/time)
  const [gocharDate, setGocharDate] = useState<string>(() => {
    const now = utcToLocalDetails(new Date(), selectedCity.timezoneId, selectedCity.timezone);
    return `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}`;
  });
  const [gocharTime, setGocharTime] = useState<string>(() => {
    const now = utcToLocalDetails(new Date(), selectedCity.timezoneId, selectedCity.timezone);
    return `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')}`;
  });

  // Sync DD/MM/YYYY display whenever internal YYYY-MM-DD birthDate changes
  useEffect(() => {
    setBirthDateDisplay(formatIsoToDdMmYyyy(birthDate));
  }, [birthDate]);

  // Sync clean birth place label when selectedCity changes
  useEffect(() => {
    setPlaceSearchText(formatBirthPlaceCleanLabel(selectedCity));
  }, [selectedCity]);

  const dobInputRef = useRef<HTMLInputElement | null>(null);
  const dobNativePickerRef = useRef<HTMLInputElement | null>(null);

  const handleDateDisplayChange = (
    rawVal: string,
    selectionStart?: number | null
  ) => {
    const masked = maskDateOfBirthInput(rawVal, birthDateDisplay, selectionStart);
    setBirthDateDisplay(masked.value);

    // Restore accurate cursor position after React re-renders controlled value
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (dobInputRef.current && document.activeElement === dobInputRef.current) {
          try {
            dobInputRef.current.setSelectionRange(masked.cursor, masked.cursor);
          } catch {
            // Ignore selection errors on unsupported input types
          }
        }
      });
    }

    const validation = validateDateOfBirthDdMmYyyy(masked.value);
    if (validation.isValid && validation.isoDate) {
      setBirthDate(validation.isoDate);
      setBirthDateError(null);
    } else if (masked.value.length === 10) {
      // Immediate feedback when 10 characters are entered but the date is invalid (e.g. 32/01/1997 or 29/02/2023)
      setBirthDateError(validation.errorMessage || DOB_VALIDATION_ERROR_MESSAGE);
    } else if (birthDateError) {
      setBirthDateError(null);
    }
  };

  const handleDateDisplayBlur = () => {
    const validation = validateDateOfBirthDdMmYyyy(birthDateDisplay);
    if (!validation.isValid || !validation.isoDate) {
      setBirthDateError(validation.errorMessage || DOB_VALIDATION_ERROR_MESSAGE);
    } else {
      setBirthDate(validation.isoDate);
      setBirthDateDisplay(validation.formattedDdMmYyyy || formatIsoToDdMmYyyy(validation.isoDate));
      setBirthDateError(null);
    }
  };

  const handleNativeDatePickerChange = (isoValue: string) => {
    if (!isoValue) return;
    const formatted = formatIsoToDdMmYyyy(isoValue, '');
    const validation = validateDateOfBirthDdMmYyyy(formatted);
    if (validation.isValid && validation.isoDate && validation.formattedDdMmYyyy) {
      setBirthDate(validation.isoDate);
      setBirthDateDisplay(validation.formattedDdMmYyyy);
      setBirthDateError(null);
    }
  };

  const handleSelectBirthPlace = (city: CityLocation) => {
    hasUserOverriddenNewBirthplaceRef.current = true;
    recordRecentLocation(city);
    setSelectedCity(city);
    setPlaceSearchText(formatBirthPlaceCleanLabel(city));
    setBirthPlaceConfirmed(true);
    setBirthPlaceError(null);
    setIsPlaceDropdownOpen(false);
  };

  const handleFirstScreenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateKundliBirthEntry({
      displayedBirthDate: birthDateDisplay,
      birthTime,
      city: selectedCity,
      displayedBirthplace: placeSearchText,
      selectedBirthplaceLabel: formatBirthPlaceCleanLabel(selectedCity),
      birthplaceConfirmed: birthPlaceConfirmed
    });
    setBirthDateError(null);
    setBirthTimeError(null);
    setBirthPlaceError(null);
    if (validation.valid === false) {
      if (validation.field === 'date') setBirthDateError(validation.message);
      else if (validation.field === 'time') setBirthTimeError(validation.message);
      else setBirthPlaceError(validation.message);
      return;
    }
    setBirthDate(validation.birthDate);
    setBirthDateDisplay(formatIsoToDdMmYyyy(validation.birthDate));
    const effectiveCity = selectedCity;

    // ऑटो-सेव (Auto-save on “कुंडली देखें”):
    // यदि activeKundliId मौजूद है तो उसी रिकॉर्ड को इन-प्लेस अपडेट करेगा (डुप्लिकेट नहीं बनेगा),
    // अन्यथा नया रिकॉर्ड बनाएगा या फिंगरप्रिंट मिलान से डुप्लिकेट रोकेगा।
    const effectiveName = personName.trim() || 'अनाम जातक';
    const effectiveBirthDate = validation.birthDate;
    // Advisory duplicate warning, never silently merge charts with different birth facts.
    if (!activeKundliId) {
      const candidateMatches = findPotentialClientMatches(savedKundlis, {
        personName: effectiveName,
        birthDate: effectiveBirthDate,
        ownerId: savedKundlis[0]?.userId || getActiveUser()?.id || 'guest_local'
      });
      const differingFacts = candidateMatches.some(record =>
        record.birthTime !== validation.birthTime ||
        record.coordinates.latitude !== effectiveCity.latitude ||
        record.coordinates.longitude !== effectiveCity.longitude ||
        record.ayanamsha !== ayanamsha ||
        record.calculationSettings.houseSystem !== houseSystemSetting ||
        record.calculationSettings.nodeType !== nodeTypeSetting
      );
      if (differingFacts && !window.confirm(
        `इसी नाम और जन्मतिथि के ${candidateMatches.length} रिकॉर्ड पहले से हैं, लेकिन उनका जन्मसमय, स्थान या गणना सेटिंग अलग है। मूल रिकॉर्ड नहीं बदले जाएँगे। क्या अलग नई कुंडली बनाना चाहते हैं?`
      )) return;
    }
    const saveResult = saveKundliRecord(
      {
        id: activeKundliId || undefined,
        personName: effectiveName,
        gender,
        birthDate: effectiveBirthDate,
        birthTime: validation.birthTime,
        locationId: effectiveCity.locationId,
        city: effectiveCity,
        coordinates: {
          latitude: effectiveCity.latitude,
          longitude: effectiveCity.longitude
        },
        timezoneId: effectiveCity.timezoneId,
        timezoneOffset: effectiveCity.timezone,
        ayanamsha,
        calculationSettings: {
          houseSystem: houseSystemSetting,
          nodeType: nodeTypeSetting,
          defaultDivision: selectedDivision
        }
      },
      { existingId: activeKundliId || undefined }
    );

    if (saveResult.success && saveResult.kundli) {
      setKundliSaveError('');
      setActiveKundliId(saveResult.kundli.id);
      setSavedKundlis(saveResult.list);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } else {
      setKundliSaveError(saveResult.error || 'कुंडली सुरक्षित नहीं हो सकी। मूल डेटा नहीं हटाया गया है।');
    }

    refreshAllCalculations();
    setIsPlaceDropdownOpen(false);
    setActiveTab('Charts');
    setActiveChartTab('paramparik');
    setIsParamparikMenuOpen(false);
    setUnavailableOption(null);
    setIsKundliGenerated(true);

    if (typeof window !== 'undefined' && window.history) {
      window.history.pushState({ screen: 'kundli', view: 'generated' }, '', '#kundli');
    }
  };

  const refreshSavedKundlis = useCallback(() => {
    setSavedKundlis(getSavedKundlis());
    setLegacyRecoveryInspection(inspectLegacyKundliRecovery());
    setUnassignedLegacyKundliCount(countUnassignedLegacySavedKundlis());
    setIdbCacheStats(getIndexedDbCacheStatsSync());
  }, []);

  useEffect(() => {
    refreshSavedKundlis();
    let mounted = true;
    void (async () => {
      await initIndexedDbCache();
      await hydrateCalculationCacheFromIndexedDb();
      const synced = await syncSavedKundlisWithIndexedDb();
      if (mounted) {
        setSavedKundlis(synced);
        setIdbCacheStats(getIndexedDbCacheStatsSync());
      }
    })();

    if (typeof window !== 'undefined') {
      window.addEventListener('jyotish_kundlis_updated', refreshSavedKundlis);
      window.addEventListener('jyotish_indexeddb_cache_updated', refreshSavedKundlis);
      window.addEventListener('focus', refreshSavedKundlis);
      return () => {
        mounted = false;
        window.removeEventListener('jyotish_kundlis_updated', refreshSavedKundlis);
        window.removeEventListener('jyotish_indexeddb_cache_updated', refreshSavedKundlis);
        window.removeEventListener('focus', refreshSavedKundlis);
      };
    }
    return () => {
      mounted = false;
    };
  }, [refreshSavedKundlis]);

  useEffect(() => {
    if (isSavedModalOpen || firstScreenMode === 'open') {
      refreshSavedKundlis();
    }
  }, [isSavedModalOpen, firstScreenMode, refreshSavedKundlis]);

  // Canonical birth data cache key & automatic invalidation when birth data or calculation settings change
  const birthCacheKey = useMemo(
    () =>
      `${createBirthDataCacheKey({
        birthDate,
        birthTime,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        timezoneOffset: selectedCity.timezone,
        timezoneId: selectedCity.timezoneId,
        ayanamsha
      })}|hs:${houseSystemSetting}|node:${nodeTypeSetting}|refresh:${calculationRevision}`,
    [birthDate, birthTime, selectedCity, ayanamsha, houseSystemSetting, nodeTypeSetting, calculationRevision]
  );

  useEffect(() => {
    notifyBirthDataChanged(birthCacheKey);
    setDashaSelectedPath([]);
  }, [birthCacheKey]);

  // Non-destructive audit of legacy and newly entered birth coordinates/timezone.
  // Warnings are visible; existing saved chart data is never silently rewritten.
  const natalInputIssues = useMemo(() => validateAstroInput({
    date: birthDate,
    time: birthTime,
    latitude: selectedCity.latitude,
    longitude: selectedCity.longitude,
    timezoneId: selectedCity.timezoneId || undefined,
    utcOffset: selectedCity.timezone
  }), [birthDate, birthTime, selectedCity.latitude, selectedCity.longitude, selectedCity.timezoneId, selectedCity.timezone]);

  // Authoritative DST fold/gap resolution shared with every birth-time conversion.
  const natalTimeResolution = useMemo(() => resolveBirthTimeUTC({
    date: birthDate,
    time: birthTime,
    latitude: selectedCity.latitude,
    longitude: selectedCity.longitude,
    timezoneId: selectedCity.timezoneId || undefined,
    utcOffset: selectedCity.timezone
  }), [birthDate, birthTime, selectedCity.latitude, selectedCity.longitude, selectedCity.timezoneId, selectedCity.timezone]);

  // The placeholder supports hooks while editing; unresolved input can never
  // render a result or be saved. No invented date is shown as a birth chart.
  const parsedDate = useMemo(() => natalTimeResolution.status === 'RESOLVED'
    ? new Date(natalTimeResolution.utcISO)
    : new Date('2000-01-01T12:00:00Z'), [natalTimeResolution]);
  const localDetails = useMemo(
    () => utcToLocalDetails(parsedDate, selectedCity.timezoneId, selectedCity.timezone),
    [parsedDate, selectedCity.timezoneId, selectedCity.timezone]
  );

  // Core D1 Natal Planetary Calculations (memoized & backed by calculationCache)
  const chartData = useMemo(
    () => calculateVedicPlanets(parsedDate, selectedCity.latitude, selectedCity.longitude, ayanamsha, { houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting }),
    [parsedDate, selectedCity.latitude, selectedCity.longitude, ayanamsha, calculationRevision, houseSystemSetting, nodeTypeSetting]
  );
  // Integrity-only check; it never edits ephemeris values or Jyotish formulae.
  const chartGeometryWarnings = useMemo(
    () => natalTimeResolution.status === 'RESOLVED' ? auditKundliStructuralGeometry(chartData) : [],
    [chartData, natalTimeResolution.status]
  );

  const planetaryAvasthasAndBala = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|avasthasAndBala`, () =>
        calculateAllPlanetaryAvasthasAndBala(
          chartData.planets,
          chartData.houses,
          chartData.ascendant,
          parsedDate
        )
      ),
    [birthCacheKey, chartData.planets, chartData.houses, chartData.ascendant, parsedDate]
  );

  // Background Web Worker calculation for Ashtakavarga, Shadbala, Jaimini, and KP deep analysis
  useEffect(() => {
    if (!isKundliGenerated || !chartData || natalTimeResolution.status !== 'RESOLVED') return;
    const timer = setTimeout(() => {
      void computeKundliDeepAnalysisAsync({
        dateMs: parsedDate.getTime(),
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        timezoneOffsetHours: selectedCity.timezone,
        timezoneId: selectedCity.timezoneId,
        ayanamsha,
        houseSystem: houseSystemSetting,
        nodeMode: nodeTypeSetting
      }).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [isKundliGenerated, parsedDate, selectedCity, ayanamsha, calculationRevision, houseSystemSetting, nodeTypeSetting, natalTimeResolution.status]);

  const moon = useMemo(
    () => chartData.planets.find(p => p.id === 'moon')!,
    [chartData.planets]
  );
  const moonSignLord = useMemo(
    () => ZODIAC_SIGNS[moon.signIndex]?.lord || 'Moon',
    [moon.signIndex]
  );
  const ascendantPada = useMemo(
    () => Math.min(4, Math.max(1, Math.floor(((chartData.ascendant.longitude % (360 / 27)) / (360 / 108))) + 1)),
    [chartData.ascendant.longitude]
  );

  // Authoritative Vimshottari & Yogini Dasha Calculations & Birth Balances
  const dashaData = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|dasha`, () =>
        calculateVimshottariDasha(moon.longitude, parsedDate, 3, {
          timezoneId: selectedCity.timezoneId, utcOffset: selectedCity.timezone
        })
      ),
    [birthCacheKey, moon.longitude, parsedDate]
  );

  const yoginiDashaData = useMemo(() => {
    if (activeTab !== 'Dasha' && activeDashaSystem !== 'Yogini') return [];
    return getOrComputeDerived(`${birthCacheKey}|yoginiDasha`, () =>
      calculateYoginiDasha(moon.longitude, parsedDate, 3, 3, {
        timezoneId: selectedCity.timezoneId, utcOffset: selectedCity.timezone
      })
    );
  }, [activeTab, activeDashaSystem, birthCacheKey, moon.longitude, parsedDate]);

  // Cached D1 and D9 charts for Level 1 Swipeable Chart ViewPager
  const d1VargaChart = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|varga:1`, () =>
        calculateDivisionalChart(chartData.planets, chartData.ascendant, 1)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant]
  );

  const d9VargaChart = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|varga:9`, () =>
        calculateDivisionalChart(chartData.planets, chartData.ascendant, 9)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant]
  );

  const vargaChart = useMemo(() => {
    if (selectedDivision === 1 || activeTab !== 'Shodashavarga') return d1VargaChart;
    if (selectedDivision === 9) return d9VargaChart;
    return getOrComputeDerived(`${birthCacheKey}|varga:${selectedDivision}`, () =>
      calculateDivisionalChart(chartData.planets, chartData.ascendant, selectedDivision)
    );
  }, [activeTab, birthCacheKey, chartData.planets, chartData.ascendant, selectedDivision, d1VargaChart, d9VargaChart]);

  // Gochar (Transit) calculation using the same authoritative astronomy engine
  const gocharChartData = useMemo(() => {
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(gocharDate.trim()) || !/^\d{1,2}:\d{2}(?::\d{2})?$/.test(gocharTime.trim())) {
        return null;
      }
      const transitUtc = localTimeToUtc(gocharDate, normalizeBirthTimeString(gocharTime), selectedCity);
      return calculateVedicPlanets(transitUtc, selectedCity.latitude, selectedCity.longitude, ayanamsha,
        { houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting });
    } catch {
      // A DST gap/fold or invalid local date must never be displayed as an
      // unrelated hard-coded transit. Prompt the user to correct it.
      return null;
    }
  }, [gocharDate, gocharTime, selectedCity, ayanamsha, houseSystemSetting, nodeTypeSetting]);

  // Offline Gochar Shani status ("साढ़ेसाती" | "ढैय्या" | null) relative to natal Moon sign
  const activeShaniGocharStatusLabel = useMemo(() => {
    const transitSaturn = gocharChartData?.planets.find(p => p.id === 'saturn');
    if (!transitSaturn) return null;
    return getActiveSadeSatiOrDhaiyaLabel(moon.signIndex, transitSaturn.signIndex);
  }, [gocharChartData, moon.signIndex]);

  // Active Level 1 Swipeable Chart View computation (synchronizes with activeChartTab)
  const activeSwipeChart = useMemo(() => {
    const tabMeta = LEVEL1_CHART_TABS.find(t => t.key === activeChartTab) || LEVEL1_CHART_TABS[1];
    const recenterFromSign = (
      basePlanets: PlanetPosition[],
      baseAscendant: HouseCusp,
      targetSignIndex: number,
      degFormattedOverride?: string
    ): { planets: PlanetPosition[]; ascendant: HouseCusp } => {
      const normalizedSign = ((targetSignIndex % 12) + 12) % 12;
      const signMeta = ZODIAC_SIGNS[normalizedSign];
      const recenteredAsc: HouseCusp = {
        ...baseAscendant,
        signIndex: normalizedSign,
        signName: signMeta.name,
        signHindiName: signMeta.hindiName,
        signLord: signMeta.lord,
        degFormatted: degFormattedOverride || baseAscendant.degFormatted,
        lagnaSignIndex: baseAscendant.lagnaSignIndex ?? baseAscendant.signIndex,
        lagnaDegreeInSign: baseAscendant.lagnaDegreeInSign ?? baseAscendant.degreeInSign
      };
      const recenteredPlanets: PlanetPosition[] = basePlanets.map(p => ({
        ...p,
        house: ((p.signIndex - normalizedSign + 12) % 12) + 1
      }));
      return { planets: recenteredPlanets, ascendant: recenteredAsc };
    };

    if (activeChartTab === 'lagna' || activeChartTab === 'paramparik') {
      return {
        key: activeChartTab,
        label: activeChartTab === 'paramparik' ? 'पारंपरिक लग्न कुंडली' : tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: activeChartTab === 'paramparik' ? 'पारंपरिक लग्न कुंडली' : '',
        subtitle: tabMeta.subtitle,
        planets: d1VargaChart.planets,
        ascendant: d1VargaChart.ascendant,
        lagnaSummaryLabel: ''
      };
    }

    if (activeChartTab === 'chandra') {
      const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, moon.signIndex, moon.degFormatted);
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'चन्द्र कुंडली',
        subtitle: tabMeta.subtitle,
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        lagnaSummaryLabel: `चन्द्र लग्न: ${moon.signHindiName} (${moon.degFormatted})`
      };
    }

    if (activeChartTab === 'surya') {
      const sun = chartData.planets.find(p => p.id === 'sun') || chartData.planets[0];
      const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, sun.signIndex, sun.degFormatted);
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'सूर्य कुंडली',
        subtitle: tabMeta.subtitle,
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        lagnaSummaryLabel: `सूर्य लग्न: ${sun.signHindiName} (${sun.degFormatted})`
      };
    }

    if (activeChartTab === 'navamsha') {
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'नवांश (D9)',
        subtitle: tabMeta.subtitle,
        planets: d9VargaChart.planets,
        ascendant: d9VargaChart.ascendant,
        lagnaSummaryLabel: `नवांश लग्न: ${d9VargaChart.ascendant.signHindiName}`
      };
    }

    if (activeChartTab === 'karakamsha' || activeChartTab === 'swamsha' || activeChartTab === 'arudha') {
      const jaiminiChartData = getOrComputeDerived(`${birthCacheKey}|jaimini`, () =>
        calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
      );
      const ak = jaiminiChartData.atmakaraka || jaiminiChartData.karakas[0];
      if (activeChartTab === 'karakamsha') {
        const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: `कारकांश कुंडली — आत्मकारक ${ak.planetHindi}`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: `कारकांश लग्न: ${ak.navamshaSignHindiName} (आत्मकारक: ${ak.planetHindi})`
        };
      }
      if (activeChartTab === 'swamsha') {
        const recentered = recenterFromSign(d9VargaChart.planets, d9VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: `स्वांश कुंडली — आत्मकारक ${ak.planetHindi}`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: `स्वांश लग्न: ${ak.navamshaSignHindiName} (D9 आत्मकारक: ${ak.planetHindi})`
        };
      }
      const al = jaiminiChartData.arudhaLagna;
      const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, al.signIndex);
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'आरूढ़',
        subtitle: tabMeta.subtitle,
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        lagnaSummaryLabel: `आरूढ़ (AL): ${al.signHindiName} (लग्न से भाव ${al.houseFromLagna})`
      };
    }

    if (activeChartTab === 'indu') {
      const il = calculateSpecialLagnas(
        parsedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        chartData.planets,
        chartData.ascendant,
        ayanamsha
      ).induLagna;
      const transitSource = gocharChartData?.planets ?? [];
      const induWithGochar = buildInduLagnaChartWithGochar(
        d1VargaChart.planets,
        d1VargaChart.ascendant,
        il.signIndex,
        il.degFormatted,
        transitSource
      );
      return {
        key: activeChartTab,
        label: 'इंदु लग्न',
        shortBadge: 'IL',
        title: `इंदु लग्न (IL) — ${il.signHindiName}`,
        subtitle: 'इंदु लग्न चक्र — धन, ऐश्वर्य एवं समृद्धि विचार (गोचर गुरु एवं शनि सहित)',
        planets: induWithGochar.planets,
        ascendant: induWithGochar.ascendant,
        lagnaSummaryLabel: `इंदु लग्न (IL): ${il.signHindiName} (लग्न से भाव ${il.house})`
      };
    }

    if (activeChartTab === 'chalit') {
      const ascSignIdx = d1VargaChart.ascendant.signIndex;
      const chalitPlanets: PlanetPosition[] = d1VargaChart.planets.map(p => {
        const chalitHouse = p.house;
        const effectiveSignIndex = (ascSignIdx + chalitHouse - 1) % 12;
        const signMeta = ZODIAC_SIGNS[effectiveSignIndex];
        return {
          ...p,
          signIndex: effectiveSignIndex,
          signName: signMeta.name,
          signHindiName: signMeta.hindiName,
          house: chalitHouse
        };
      });
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'चलित कुंडली',
        subtitle: tabMeta.subtitle,
        planets: chalitPlanets,
        ascendant: d1VargaChart.ascendant,
        lagnaSummaryLabel: `चलित कुंडली लग्न: ${d1VargaChart.ascendant.signHindiName} (${d1VargaChart.ascendant.degFormatted})`
      };
    }

    const divNumber = activeChartTab === 'hora' ? 2 : activeChartTab === 'drekkana' ? 3 : 10;
    const divChart = getOrComputeDerived(`${birthCacheKey}|varga:${divNumber}`, () =>
      calculateDivisionalChart(chartData.planets, chartData.ascendant, divNumber)
    );
    return {
      key: activeChartTab,
      label: tabMeta.label,
      shortBadge: tabMeta.shortBadge,
      title: divChart.varga.hindiName,
      subtitle: tabMeta.subtitle,
      planets: divChart.planets,
      ascendant: divChart.ascendant,
      lagnaSummaryLabel: `${divChart.varga.code} लग्न: ${divChart.ascendant.signHindiName}`
    };
  }, [
    activeChartTab,
    birthCacheKey,
    chartData.planets,
    chartData.ascendant,
    d1VargaChart,
    d9VargaChart,
    moon,
    parsedDate,
    selectedCity,
    ayanamsha,
    gocharChartData,
    gocharDate,
    gocharTime
  ]);

  // Extra physical bodies and shadow points are presentation-only. They must never
  // enter the nine-graha chartData, Vargas, Dashas, Shadbala or phalit engines.
  const [lagnaExtrasSetting, setLagnaExtrasSetting] = useState(loadLagnaExtras);
  useEffect(() => subscribeToLagnaExtras(() => setLagnaExtrasSetting(loadLagnaExtras())), []);
  const lagnaExtras = useMemo(() => {
    if (!lagnaExtrasSetting.enabled || natalTimeResolution.status !== 'RESOLVED') return { points: [], warningsHindi: [] };
    return calculateLagnaExtras({
      birthUtc: parsedDate, latitude: selectedCity.latitude, longitude: selectedCity.longitude,
      ayanamsha, ascendant: d1VargaChart.ascendant, natalPlanets: chartData.planets,
      timezoneId: selectedCity.timezoneId, utcOffsetHours: selectedCity.timezone,
      preferences: lagnaExtrasSetting
    });
  }, [lagnaExtrasSetting, natalTimeResolution.status, parsedDate, selectedCity.latitude,
      selectedCity.longitude, selectedCity.timezoneId, selectedCity.timezone, ayanamsha,
      d1VargaChart.ascendant, chartData.planets]);

  // All chart legends and tabular overlays consume the same five-ID read-only visibility policy.
  const visibleLagnaExtras = useMemo(() => filterVisibleExtraBodies(lagnaExtras.points, {
    extraPlanetsVisible: lagnaExtrasSetting.outerPlanets,
    upagrahasVisible: lagnaExtrasSetting.upagrahas
  }), [lagnaExtras.points, lagnaExtrasSetting.outerPlanets, lagnaExtrasSetting.upagrahas]);
  const visibleExtrasForDivision = (division: number, ascSignIndex: number) => {
    if (division !== 1 && !isVerifiedVarga(division)) return [];
    try {
      return visibleLagnaExtras.map(point => {
        const signIndex = division === 1 ? point.signIndex : getVargaSignIndex(point.longitude, division);
        return { ...point, signIndex, house: ((signIndex - ascSignIndex + 12) % 12) + 1,
          signName: ZODIAC_SIGNS[signIndex].name, signHindiName: ZODIAC_SIGNS[signIndex].hindiName,
          degFormatted: division === 1 ? point.degFormatted : '' // do not mislabel D1 degrees as Varga degrees
        };
      });
    } catch { return []; } // Never guess unsupported varga positions.
  };

  // Displayed chart for ViewPager — applies temporary Lagna whole-sign rotation if user clicked a house
  const displayedChart = useMemo(() => {
    const visible = visibleLagnaExtras;
    const division = activeChartTab === 'navamsha' ? 9 : activeChartTab === 'hora' ? 2
      : activeChartTab === 'drekkana' ? 3 : activeChartTab === 'dashamsha' ? 10 : 1;
    const isD1 = activeChartTab === 'lagna' || activeChartTab === 'paramparik';
    const verifiedVarga = !isD1 && ['navamsha', 'hora', 'drekkana', 'dashamsha'].includes(activeChartTab)
      && isVerifiedVarga(division);
    const overlay = isD1 ? visible : verifiedVarga ? visible.map(point => {
      const signIndex = getVargaSignIndex(point.longitude, division);
      return { ...point, signIndex,
        signName: ZODIAC_SIGNS[signIndex].name, signHindiName: ZODIAC_SIGNS[signIndex].hindiName,
        degFormatted: '', // only verified divisional Rashi, not unverified Dn degree
        house: ((signIndex - activeSwipeChart.ascendant.signIndex + 12) % 12) + 1,
        customChartLabel: point.customChartLabel
      };
    }) : [];
    const planetsForDisplay = overlay.length ? [...activeSwipeChart.planets, ...overlay] : activeSwipeChart.planets;
    if (
      temporaryLagnaSignIndex !== null &&
      temporaryLagnaSignIndex !== activeSwipeChart.ascendant.signIndex
    ) {
      const recentered = recenterChartToSign(
        planetsForDisplay,
        activeSwipeChart.ascendant,
        temporaryLagnaSignIndex
      );
      return {
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        isRotated: true,
        rotatedSignHindi: ZODIAC_SIGNS[temporaryLagnaSignIndex]?.hindiName || ''
      };
    }
    return {
      planets: planetsForDisplay,
      ascendant: activeSwipeChart.ascendant,
      isRotated: false,
      rotatedSignHindi: ''
    };
  }, [activeSwipeChart, activeChartTab, visibleLagnaExtras, temporaryLagnaSignIndex]);

  const handleHouseClick = useCallback(
    (houseNumber: number, signIndex?: number) => {
      // In Traditional Lagna Kundli ('paramparik'), clicking any house rotates that house's sign into Lagna (1st house)
      // without adding or opening any house-related information modal.
      if (activeChartTab === 'paramparik') {
        setSelectedKpHouseNumber(null);
        if (typeof signIndex === 'number') {
          if (signIndex === activeSwipeChart.ascendant.signIndex) {
            setTemporaryLagnaSignIndex(null);
          } else {
            setTemporaryLagnaSignIndex(signIndex);
          }
        }
        return;
      }
      // Keep house-related information modal strictly on the second slide ('lagna')
      if (activeChartTab === 'lagna') {
        setSelectedKpHouseNumber(houseNumber);
      }
    },
    [activeChartTab, activeSwipeChart.ascendant.signIndex]
  );

  // Bhrigu Nandi Nadi (BNN) calculation using authoritative natal & transit positions
  const bnnData = useMemo(() => {
    if (activeTab !== 'BhriguNandiNadi' || !gocharChartData) return null;
    const natalBnn = chartData.planets.map(p => ({
      id: p.name,
      hindiName: p.hindiName,
      longitude: p.longitude,
      isRetrograde: p.isRetrograde
    }));
    const transitBnn = gocharChartData.planets.map(p => ({
      id: p.name,
      longitude: p.longitude,
      isRetrograde: p.isRetrograde
    }));
    const guru = chartData.planets.find(p => p.id === 'jupiter') || chartData.planets[0];
    const transitUtc = localTimeToUtc(gocharDate, gocharTime, selectedCity);
    const effectiveTargetUtc = transitUtc >= parsedDate ? transitUtc : parsedDate;
    return {
      birth: analyzeBhriguNandiNadi(natalBnn, bnnRuleSet),
      contacts: analyzeBNNTransits(natalBnn, transitBnn, bnnRuleSet),
      timing: bnnTimingWindow(parsedDate, effectiveTargetUtc, guru.longitude)
    };
  }, [activeTab, gocharChartData, chartData.planets, bnnRuleSet, gocharDate, gocharTime, selectedCity, parsedDate]);

  // Authoritative Ashtakavarga calculation (shared between D1 chart bindu display & Ashtakavarga tab)
  const d1Ashtakavarga = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|ashtakavarga`, () =>
        calculateAshtakavarga(chartData.planets, chartData.ascendant)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant]
  );

  // Tab-gated heavy secondary calculations (only computed when their tab is active)
  const ashtakavarga = useMemo(() => {
    if (activeTab !== 'Ashtakavarga') return null;
    return d1Ashtakavarga;
  }, [activeTab, d1Ashtakavarga]);

  const shadbala = useMemo(() => {
    if ((activeTab !== 'Shadbala' && activeTab !== 'Charts') ||
        natalTimeResolution.status !== 'RESOLVED') return null;
    return getOrComputeDerived(`${birthCacheKey}|shadbala:p402`, () =>
      calculateShadbala(
        chartData.planets,
        chartData.houses,
        parsedDate,
        undefined,
        undefined,
        chartData.ayanamsha,
        {
          latitude: selectedCity.latitude,
          longitude: selectedCity.longitude,
          timezoneOffsetHours: selectedCity.timezone
        }
      )
    );
  }, [activeTab, natalTimeResolution.status, birthCacheKey, chartData, parsedDate, selectedCity]);

  const bhavaBala = useMemo(() => {
    if ((activeTab !== 'Shadbala'&&activeTab !== 'Charts') || !shadbala) return null;
    return getOrComputeDerived(`${birthCacheKey}|bhavaBala:p402`, () =>
      calculateBhavaBala(chartData.houses, chartData.planets, shadbala)
    );
  }, [activeTab, birthCacheKey, chartData.houses, chartData.planets, shadbala]);

  // Phase302: a single immutable evidence snapshot for the 7 natal planets and
  // 12 D1 houses. This audits cross-links; it never certifies unresolved methods.
  const integratedStrengthEvidence = useMemo(() =>
    shadbala && bhavaBala
      ? buildIntegratedStrengthEvidencePhase302(shadbala, bhavaBala)
      : null,
    [shadbala, bhavaBala]
  );

  const jaimini = useMemo(() => {
    if (activeTab !== 'Jaimini') return null;
    return getOrComputeDerived(`${birthCacheKey}|jaimini`, () =>
      calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
    );
  }, [activeTab, birthCacheKey, chartData.planets, chartData.ascendant, parsedDate]);

  // Fixed cache key for KP Tab — permanently locked to KP_TAB_FIXED_AYANAMSHA ('KP_New')
  // Completely independent of the user's general `ayanamsha` setting
  const kpFixedBirthCacheKey = useMemo(
    () =>
      createBirthDataCacheKey({
        birthDate,
        birthTime,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        timezoneOffset: selectedCity.timezone,
        timezoneId: selectedCity.timezoneId,
        ayanamsha: KP_TAB_FIXED_AYANAMSHA
      }),
    [birthDate, birthTime, selectedCity]
  );

  const needsKpBundle =
    isKundliGenerated &&
    (activeTab === 'KP' ||
      selectedKpHouseNumber !== null ||
      ('Charts' === activeTab && activeChartTab === 'lagna'));

  // Master KP Tab Bundle — strictly & permanently computed with KP New Ayanamsha ('KP_New'):
  // Includes Lagna Kundli, Placidus Cusps, Planets, Nakshatras, Star/Sub/Sub-Sub Lords,
  // Vimshottari Dashas, KP structural calculations and Gochar.
  const kpTabBundle = useMemo<KPTabCompleteAnalysis | null>(() => {
    if (!needsKpBundle) return null;
    if (!gocharChartData) return null;
    const evalUtc = localTimeToUtc(gocharDate, gocharTime, selectedCity);
    return getOrComputeDerived(
      `${kpFixedBirthCacheKey}|kpTabBundle|${gocharDate}|${gocharTime}|${dashaSelectedPath.map(d => d.lord).join(',')}|${JSON.stringify(kpDashaOverrideLords || {})}`,
      () =>
        calculateKPTabFixedAnalysis(
          parsedDate,
          evalUtc,
          selectedCity.latitude,
          selectedCity.longitude,
          {
            timezoneOffsetHours: selectedCity.timezone,
            timezoneId: selectedCity.timezoneId,
            selectedDashaPath: dashaSelectedPath,
            dashaOverrideLords: kpDashaOverrideLords
          }
        )
    );
  }, [needsKpBundle, gocharChartData, kpFixedBirthCacheKey, parsedDate, gocharDate, gocharTime, selectedCity, dashaSelectedPath, kpDashaOverrideLords]);

  const kp = useMemo(() => {
    if (activeTab !== 'KP') return null;
    return kpTabBundle?.kp ?? null;
  }, [activeTab, kpTabBundle]);
  const kpActiveHouses = kpTabBundle?.kpActiveHouses ?? null;
  const kpDashas = kpTabBundle?.kpDashas ?? [];
  const kpGochar = kpTabBundle?.kpGochar ?? null;

  // Save Kundli with exact locationId, coordinates, IANA timezone, ayanamsha, and calculation settings
  const handleSaveKundli = () => {
    if (natalTimeResolution.status !== 'RESOLVED') return;
    const res = saveKundliRecord(
      {
        id: activeKundliId || undefined,
        personName: personName.trim() || 'अनाम जातक',
        gender,
        birthDate,
        birthTime,
        locationId: selectedCity.locationId,
        city: selectedCity,
        coordinates: {
          latitude: selectedCity.latitude,
          longitude: selectedCity.longitude
        },
        timezoneId: selectedCity.timezoneId,
        timezoneOffset: selectedCity.timezone,
        ayanamsha,
        calculationSettings: {
          houseSystem: houseSystemSetting,
          nodeType: nodeTypeSetting,
          defaultDivision: selectedDivision
        }
      },
      { existingId: activeKundliId || undefined }
    );

    if (res.success && res.kundli) {
      setKundliSaveError('');
      setActiveKundliId(res.kundli.id);
      setSavedKundlis(res.list);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } else {
      setKundliSaveError(res.error || 'कुंडली सुरक्षित नहीं हो सकी। मूल डेटा नहीं हटाया गया है।');
    }
  };

  const handleLoadKundli = (k: SavedKundli) => {
    const fresh = getSavedKundliById(k.id) || k;
    setActiveKundliId(fresh.id);
    setPersonName(fresh.personName);
    if (fresh.gender) setGender(fresh.gender);
    setBirthDate(fresh.birthDate);
    setBirthDateDisplay(formatIsoToDdMmYyyy(fresh.birthDate));
    setBirthTime(fresh.birthTime);
    setBirthDateError(null);
    setBirthTimeError(null);
    setBirthPlaceError(null);
    setBirthPlaceConfirmed(true);

    const { city: loadedCity } = normalizeCityAndTimezone(
      fresh.city,
      fresh.coordinates,
      fresh.timezoneId,
      fresh.timezoneOffset,
      fresh.locationId
    );
    setSelectedCity(loadedCity);
    setPlaceSearchText(formatBirthPlaceCleanLabel(loadedCity));
    setAyanamsha(fresh.ayanamsha || 'Lahiri');
    const restoredHouse = fresh.calculationSettings?.houseSystem;
    setHouseSystemSetting(restoredHouse === 'Equal' || restoredHouse === 'Placidus' ? restoredHouse : 'WholeSign');
    setNodeTypeSetting(fresh.calculationSettings?.nodeType === 'True' ? 'True' : 'Mean');
    const restoredDiv = fresh.calculationSettings?.defaultDivision;
    setSelectedDivision(restoredDiv && isVerifiedVarga(restoredDiv) ? restoredDiv : 1);
    setIsSavedModalOpen(false);
    refreshAllCalculations();
    setActiveTab('Charts');
    setActiveChartTab('paramparik');
    setIsParamparikMenuOpen(false);
    setUnavailableOption(null);
    setIsKundliGenerated(true);
  };

  const handleEditSavedClient = (record: SavedKundli) => {
    handleLoadKundli(record);
    setIsKundliGenerated(false);
    setFirstScreenMode('new');
    setKundliSaveError('');
  };

  const beginEditingClientNotes = (record: SavedKundli) => {
    setClientNotesEditingId(record.id);
    setClientNotesDraft(record.notes || '');
    setClientNotesExpectedRevision(record.updatedAt);
    setClientNoteFeedback('');
  };

  const commitClientNotes = (id: string) => {
    const result = updateSavedKundliClientNotes(id, clientNotesDraft, clientNotesExpectedRevision);
    if (result.success) {
      setSavedKundlis(result.list);
      setClientNotesEditingId(null);
      setClientNotesDraft('');
      setClientNoteFeedback('ग्राहक नोट सुरक्षित हुआ।');
    } else {
      setSavedKundlis(result.list);
      setClientNoteFeedback(result.error || 'नोट सुरक्षित नहीं हुआ।');
    }
  };

  const [pendingDeleteKundliId, setPendingDeleteKundliId] = useState<string | null>(null);

  const handleRequestDeleteKundli = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteKundliId(id);
  };

  const handleCancelDeleteKundli = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteKundliId(null);
  };

  const handleDeleteKundli = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = deleteKundliRecord(id);
    if (res.success) {
      setSavedKundlis(res.list);
      if (activeKundliId === id) {
        setActiveKundliId(null);
      }
    }
    setPendingDeleteKundliId(null);
  };

  // --- Kundli Share (Text Summary & AI Format) State & Handlers ---
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [shareMode, setShareMode] = useState<KundliShareMode>('text');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [directCopyToast, setDirectCopyToast] = useState<string | null>(null);

  const sharePayload = useMemo<KundliSharePayload>(
    () => ({
      personName: personName.trim() || 'जातक',
      gender,
      birthDateFormatted: formatIsoToDdMmYyyy(birthDate),
      birthTime,
      birthPlace: formatBirthPlaceCleanLabel(selectedCity),
      latitude: selectedCity.latitude,
      longitude: selectedCity.longitude,
      timezoneOffset: selectedCity.timezone,
      timezoneId: selectedCity.timezoneId,
      ayanamshaName: chartData.ayanamshaName,
      ayanamshaValueFormatted: `${chartData.ayanamsha.toFixed(2)}°`,
      chartLabel: displayedChart.isRotated
        ? `अस्थायी लग्न (${displayedChart.rotatedSignHindi})`
        : activeSwipeChart.label || 'लग्न कुंडली (D1)',
      ascendant: displayedChart.ascendant,
      d9Ascendant: d9VargaChart.ascendant,
      planets: displayedChart.planets,
      d9Planets: d9VargaChart.planets,
      houses: chartData.houses,
      dashaList: dashaData,
      ashtakavarga: d1Ashtakavarga,
      planetaryAvasthasAndBala,
      parsedBirthDate: parsedDate
    }),
    [
      personName,
      gender,
      birthDate,
      birthTime,
      selectedCity,
      chartData.ayanamshaName,
      chartData.ayanamsha,
      activeSwipeChart,
      displayedChart,
      d9VargaChart,
      chartData.houses,
      dashaData,
      d1Ashtakavarga,
      planetaryAvasthasAndBala,
      parsedDate
    ]
  );

  const computeShareText = useCallback(
    () =>
      getOrComputeDerived(
        `${birthCacheKey}|shareText|${sharePayload.personName}|${sharePayload.gender}|${sharePayload.chartLabel}`,
        () => formatKundliTextShare(sharePayload)
      ),
    [birthCacheKey, sharePayload]
  );

  const computeShareAi = useCallback(
    () =>
      getOrComputeDerived(
        `${birthCacheKey}|shareAi:natal-d1-v3|${sharePayload.personName}|${sharePayload.gender}`,
        () => formatKundliAiShare({
          ...sharePayload,
          chartLabel: 'मूल जन्मलग्न कुंडली (D1)',
          ascendant: chartData.ascendant,
          planets: chartData.planets,
          houses: chartData.houses
        })
      ),
    [birthCacheKey, sharePayload, chartData.ascendant, chartData.planets, chartData.houses]
  );

  const formattedShareText = useMemo(
    () => (isShareModalOpen && shareMode === 'text' ? computeShareText() : ''),
    [isShareModalOpen, shareMode, computeShareText]
  );

  // Only the top 3-dot menu may request PDF or AI copy. Preserve the
  // authoritative, unrotated D1 + verified companion report data.
  const handleKundliPdfMenuExport = (requestedPages: 18 | 46) => {
    if (!onOpenPDF) {
      setDirectCopyToast('PDF सुविधा अभी उपलब्ध नहीं है।');
      return;
    }
    if (natalTimeResolution.status !== 'RESOLVED') {
      setDirectCopyToast('PDF से पहले जन्म समय और समयक्षेत्र की पुष्टि करें।');
      return;
    }
                      const fullReport = assembleAuthoritativePdfPayload({
                        personName: personName.trim() || 'अनाम जातक',
                        birthDate, birthTime, city: selectedCity, ayanamsha,
                        calculationOptions: { houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting },
                        includeVargas: true,
                        includeShadbala: true,
                        includeAshtakavarga: true,
                        includeKP: true,
                        includeJaimini: true,
                        includePanchang: true,
                        includeMuhurat: true,
                        generatedAtIso: new Date().toISOString()
                      });
                      onOpenPDF?.({
                        personName: personName.trim() || 'अनाम जातक',
                        birthDate, birthTime, gender, city: selectedCity, ayanamsha,
                        calculationOptions: { houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting },
                        precalculatedReport: {
                          ...fullReport,
                          gender,
                          birthDetails: {
                            ...fullReport.birthDetails,
                            ascendant: chartData.ascendant,
                            houses: chartData.houses,
                            ayanamshaValueDeg: chartData.ayanamshaValue
                          },
                          planets: chartData.planets,
                          dasha: dashaData,
                          yoginiDasha: yoginiDashaData.length ? yoginiDashaData : fullReport.yoginiDasha,
                          vargaCharts: fullReport.vargaCharts?.map(chart =>
                            chart.varga.division === 1 ? d1VargaChart :
                            chart.varga.division === 9 ? d9VargaChart : chart),
                          ashtakavarga: d1Ashtakavarga,
                          shadbala: shadbala || fullReport.shadbala,
                          bhavaBala: bhavaBala || fullReport.bhavaBala,
                          jaimini: jaimini || fullReport.jaimini
                          // KP has its own fixed ayanamsha; never replace it
                          // with the displayed/rotated UI chart's house values.
                        }
                      }, requestedPages);
  };

  // Phase306: export the same chart-bound Phase305 verdict into the app's
  // independent Unicode PDF pipeline. This is not the fixed 18/46-page A4 print.
  useEffect(() => {
    const onExport = (event: Event) => {
      const detail = (event as CustomEvent<{ screen: string; action: string }>).detail;
      if (detail?.screen !== 'kundli') return;
      if (detail.action === 'ai-copy') void handleDirectAiCopy();
      if (detail.action === 'pdf-18') handleKundliPdfMenuExport(18);
      if (detail.action === 'pdf-46') handleKundliPdfMenuExport(46);
    };
    window.addEventListener(SCREEN_EXPORT_EVENT, onExport);
    return () => window.removeEventListener(SCREEN_EXPORT_EVENT, onExport);
  });

  const handleDirectAiCopy = async () => {
    setDirectCopyToast(null);
    if (natalTimeResolution.status !== 'RESOLVED') {
      setDirectCopyToast('AI कॉपी से पहले जन्म समय और समयक्षेत्र की पुष्टि करें।');
      return;
    }
    try {
      const aiText = computeShareAi();
      const success = await safeCopyToClipboard(aiText);
      setDirectCopyToast(success
        ? 'सम्पूर्ण जन्मकुण्डली AI फॉर्मेट में कॉपी हो गई; अब जहाँ चाहें पेस्ट करें।'
        : 'क्लिपबोर्ड में कॉपी नहीं हो सका; अनुमति जाँचें।');
    } catch (error) {
      setDirectCopyToast(error instanceof Error ? error.message : 'AI कॉपी में समस्या हुई।');
    }
    setTimeout(() => setDirectCopyToast(null), 4500);
  };

  const handleOpenShareModal = (initialMode: KundliShareMode = 'text') => {
    setShareFeedback(null);
    setShareMode('text');
    setIsShareModalOpen(true);
  };

  const handleTriggerNativeShare = async () => {
    setShareFeedback(null);
    const activeText = shareMode === 'ai' ? computeShareAi() : computeShareText();
    const result = await triggerNativeKundliShare({
      mode: shareMode === 'screenshot' ? 'text' : shareMode,
      title: `वैदिक जन्म कुंडली — ${sharePayload.personName}`,
      textContent: activeText
    });
    setShareFeedback(result.message);
  };

  const handleSecondaryCopyOrDownload = async () => {
    setShareFeedback(null);
    try {
      const contentToCopy = shareMode === 'ai' ? computeShareAi() : computeShareText();
      const success = await safeCopyToClipboard(contentToCopy);
      setShareFeedback(success
        ? shareMode === 'ai' ? 'सम्पूर्ण जन्मकुण्डली AI फॉर्मेट में कॉपी हो गई।' : 'कुंडली टेक्स्ट कॉपी हो गया।'
        : 'क्लिपबोर्ड में कॉपी नहीं हो सका; अनुमति जाँचें।');
    } catch (error) {
      setShareFeedback(error instanceof Error ? error.message : 'कॉपी उपलब्ध नहीं है।');
    }
  };

  // Authoritative Special Lagnas Calculation (cached via getOrComputeDerived)
  const specialLagnas = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|specialLagnas`, () =>
        calculateSpecialLagnas(
          parsedDate,
          selectedCity.latitude,
          selectedCity.longitude,
          chartData.planets,
          chartData.ascendant,
          ayanamsha
        )
      ),
    [birthCacheKey, parsedDate, selectedCity.latitude, selectedCity.longitude, chartData.planets, chartData.ascendant, ayanamsha]
  );

  // Authoritative Arudha Lagna (from Jaimini engine) for unified display alongside Indu Lagna
  const arudhaLagnaInfo = useMemo(
    () =>
      getOrComputeDerived(`${birthCacheKey}|jaimini`, () =>
        calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
      ).allArudhas[0],
    [birthCacheKey, chartData.planets, chartData.ascendant, parsedDate]
  );

  // Reusable 2-Column Compact Layout showing आरूढ़ लग्न and इंदु लग्न side-by-side
  const renderArudhaAndInduCombinedCard = () => {
    const alSignLord = ZODIAC_SIGNS[arudhaLagnaInfo.signIndex]?.lord || '';
    const alSignLordHindi = PLANET_HINDI_MAP[alSignLord] || alSignLord;
    const lagnaLordHindi = PLANET_HINDI_MAP[arudhaLagnaInfo.houseLordName] || arudhaLagnaInfo.houseLordName;
    const lagnaLordSignHindi = ZODIAC_SIGNS[arudhaLagnaInfo.lordSignIndex]?.hindiName || '';
    const il = specialLagnas.induLagna;
    const arudhaLayoutClasses = resolveLayoutContainerClasses(
      activeConfig.layouts.kundliArudhaLayout,
      'arudha'
    );
    const arudhaOrder = Math.max(0, activeConfig.kundliLagnaSectionsOrder.indexOf('lagna_arudha_indu_card'));

    return (
      <div
        data-testid="arudha-indu-combined-card"
        data-layout={activeConfig.layouts.kundliArudhaLayout}
        style={{ order: arudhaOrder }}
        className={`${arudhaLayoutClasses} text-xs`}
      >
        <div
          data-testid="arudha-lagna-card"
          style={{
            padding: `${activeConfig.componentStyles.panels.paddingPx}px`,
            borderRadius: `${activeConfig.componentStyles.panels.cornerRadiusPx}px`
          }}
          className="bg-white border border-[#E2ECE8] shadow-xs space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              data-testid="arudha-lagna-label"
              className="font-extrabold text-[#0F766E] text-xs sm:text-sm"
            >
              आरूढ़
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E]">
              लग्न से भाव {arudhaLagnaInfo.houseFromLagna} (AL)
            </span>
          </div>
          <strong
            data-testid="arudha-lagna-rashi"
            className="text-sm sm:text-base text-[#163B39] block"
          >
            {arudhaLagnaInfo.signHindiName} राशि • स्वामी: {alSignLordHindi} (लग्नेश: {lagnaLordHindi} - {lagnaLordSignHindi})
          </strong>
        </div>

        <div
          data-testid="indu-lagna-card"
          style={{
            padding: `${activeConfig.componentStyles.panels.paddingPx}px`,
            borderRadius: `${activeConfig.componentStyles.panels.cornerRadiusPx}px`
          }}
          className="bg-white border border-[#E2ECE8] shadow-xs space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              data-testid="indu-lagna-label"
              className="font-extrabold text-[#C69C45] text-xs sm:text-sm"
            >
              इंदु लग्न
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F6FBF9] border border-[#E2ECE8] text-[#C69C45]">
              लग्न से भाव {il.house} (IL)
            </span>
          </div>
          <strong
            data-testid="indu-lagna-rashi"
            className="text-sm sm:text-base text-[#163B39] block"
          >
            {il.signHindiName} राशि ({il.degFormatted}) • स्वामी: {il.signLordHindi} (कुल कला: {il.metadata?.totalKalas})
          </strong>
        </div>
      </div>
    );
  };

  // Structured Planetary Summary Grid below the main chart (ग्रह | राशि | भाव | अंश | नक्षत्र | गति)
  const renderCompactGrahaSummaryGrid = () => (
    <div
      data-testid="d1-graha-quick-grid"
      style={{
        order: Math.max(0, activeConfig.kundliLagnaSectionsOrder.indexOf('lagna_chart_viewpager'))
      }}
      className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-2"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
          <h4 className="font-extrabold text-[#163B39] text-xs sm:text-sm">
            ग्रह स्थिति सार
          </h4>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('Planets')}
          className="text-[11px] font-bold text-[#0F766E] hover:underline"
        >
          विस्तृत विवरण →
        </button>
      </div>

      <div className="text-[11px] sm:text-xs divide-y divide-[#E2ECE8]/80">
        {/* Header Row */}
        <div className="grid grid-cols-12 gap-1 py-1.5 px-1.5 sm:px-2 bg-[#F6FBF9] rounded-lg font-extrabold text-[#4A6B68] text-[10px] sm:text-[11px]">
          <div className="col-span-2">ग्रह</div>
          <div className="col-span-2">राशि</div>
          <div className="col-span-1 text-center">भाव</div>
          <div className="col-span-2">अंश</div>
          <div className="col-span-3">नक्षत्र</div>
          <div className="col-span-2 text-right">गति</div>
        </div>

        {/* 9 Graha Rows */}
        {chartData.planets.map(p => {
          const isNode = p.id === 'rahu' || p.id === 'ketu';
          const gatiLabel = isNode ? 'वक्री' : p.isRetrograde ? 'वक्री' : 'मार्गी';
          const degShort = `${String(Math.floor(p.degreeInSign)).padStart(2, '0')}°${String(
            Math.floor((p.degreeInSign % 1) * 60)
          ).padStart(2, '0')}'`;
          return (
            <div
              key={p.id}
              data-testid={`d1-graha-row-${p.id}`}
              className="grid grid-cols-12 gap-1 py-1.5 px-1.5 sm:px-2 items-center hover:bg-[#F6FBF9]/60 transition-colors"
            >
              <div className="col-span-2 font-bold text-[#163B39] flex items-center gap-0.5 truncate">
                <span>{p.hindiName}</span>
                {p.isCombust && (
                  <span className="text-[8px] text-amber-800 bg-amber-50 border border-amber-200 px-0.5 rounded font-bold shrink-0">
                    अस्त
                  </span>
                )}
              </div>
              <div className="col-span-2 font-semibold text-[#163B39] truncate">
                {p.signHindiName}
              </div>
              <div className="col-span-1 text-center font-bold text-[#0F766E]">
                {p.house}
              </div>
              <div className="col-span-2 font-mono text-[10px] sm:text-[11px] font-semibold text-[#0F766E] truncate">
                <span className="sm:hidden">{degShort}</span>
                <span className="hidden sm:inline">{p.degFormatted}</span>
              </div>
              <div className="col-span-3 text-[10px] sm:text-[11px] text-[#163B39] truncate">
                {p.nakshatraHindiName} ({p.pada})
              </div>
              <div className="col-span-2 text-right">
                <span
                  className={`inline-block px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold ${
                    p.isRetrograde || isNode
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {gatiLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {visibleLagnaExtras.length > 0 && <div data-testid="d1-extra-graha-quick-summary" className="mt-2 border-t border-[#E2ECE8] pt-2 text-xs">
        <p className="font-extrabold mb-1">अतिरिक्त ग्रह एवं उपग्रह — मुख्य सेटिंग के अनुसार</p>
        {visibleLagnaExtras.map(point => <div key={point.id} className="py-1 flex gap-2 justify-between">
          <span className="font-bold">{point.hindiName}</span><span>{point.signHindiName} · {point.degFormatted} · भाव {point.house}</span>
        </div>)}
      </div>}
    </div>
  );

  // Current active Mahadasha & Antardasha for quick display
  const currentVimshottariMaha = useMemo(
    () => dashaData.find(d => d.isCurrent) || dashaData[0],
    [dashaData]
  );
  const currentVimshottariAntar = useMemo(
    () => currentVimshottariMaha?.subPeriods?.find(a => a.isCurrent) || currentVimshottariMaha?.subPeriods?.[0],
    [currentVimshottariMaha]
  );
  const currentYoginiMaha = useMemo(
    () => yoginiDashaData.find(d => d.isCurrent) || yoginiDashaData[0],
    [yoginiDashaData]
  );
  const currentYoginiAntar = useMemo(
    () => currentYoginiMaha?.subPeriods?.find(a => a.isCurrent) || currentYoginiMaha?.subPeriods?.[0],
    [currentYoginiMaha]
  );

  // Compact Label-Only Navigation Boxes below D1 Chart
  const d1FeatureButtons: Array<{
    key: string;
    title: string;
    targetTab?: ActiveKundliTab;
    targetChartTab?: KundliChartTabKey;
  }> = [
    { key: 'Planets', title: 'ग्रह स्थिति', targetTab: 'Planets' },
    { key: 'Dasha', title: 'दशा', targetTab: 'Dasha' },
    { key: 'Shodashavarga', title: 'षोडशवर्ग', targetTab: 'Shodashavarga' },
    { key: 'PanchangVivaran', title: 'पंचांग विवरण', targetTab: 'PanchangVivaran' },
    { key: 'Chalit', title: 'चलित कुंडली', targetChartTab: 'chalit' },
    { key: 'Gochar', title: 'गोचर', targetTab: 'Gochar' },
    { key: 'BhriguNandiNadi', title: 'भृगु नंदी नाड़ी', targetTab: 'BhriguNandiNadi' },
    { key: 'Shadbala', title: 'षड्बल', targetTab: 'Shadbala' },
    { key: 'Ashtakavarga', title: 'अष्टकवर्ग', targetTab: 'Ashtakavarga' },
    { key: 'KP', title: 'KP', targetTab: 'KP' },
    { key: 'Jaimini', title: 'जैमिनी', targetTab: 'Jaimini' },
    { key: 'SpecialLagna', title: 'विशेष लग्न', targetTab: 'SpecialLagna' },
    { key: 'Setting', title: 'सेटिंग', targetTab: 'Setting' }
  ];

  const orderedD1FeatureButtons = useMemo(
    () => sortItemsByCustomOrder(d1FeatureButtons, b => b.key, activeConfig.kundliD1FeatureBoxesOrder),
    [activeConfig.kundliD1FeatureBoxesOrder]
  );

  // Automatically persist the active viewed Kundli & its computed snapshot into IndexedDB
  // so the user can reopen it offline with zero delay
  useEffect(() => {
    if (!isKundliGenerated || !activeKundliId) return;
    const activeRecord = getSavedKundliById(activeKundliId);
    if (!activeRecord) return;
    const moonPlanet = chartData.planets.find(p => p.id === 'moon');
    const summary = {
      lagnaHindi: chartData.ascendant.signHindiName,
      rashiHindi: moonPlanet?.signHindiName || '—',
      nakshatraHindi: moonPlanet?.nakshatraHindiName || '—',
      activeMahadashaHindi: currentVimshottariMaha?.hindiLord,
      activeAntardashaHindi: currentVimshottariAntar?.hindiLord
    };
    void recordKundliViewedInIndexedDb(activeRecord, {
      birthCacheKey,
      summary,
      planetsPayload: chartData,
      d9Payload: d9VargaChart,
      dashaPayload: dashaData,
      ashtakavargaPayload: d1Ashtakavarga
    });
  }, [
    isKundliGenerated,
    activeKundliId,
    birthCacheKey,
    chartData,
    d9VargaChart,
    dashaData,
    d1Ashtakavarga,
    currentVimshottariMaha,
    currentVimshottariAntar
  ]);

  // The Open Kundli page is intentionally limited to search + saved records.
  // IndexedDB/offline persistence and duplicate-safe storage continue underneath.
  const renderOpenKundliPanel = () => (
    <div data-testid="open-kundli-tab-panel" className="space-y-2 min-w-0">
      {/* Compact Search Bar */}
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-[#0F766E] absolute left-3 pointer-events-none" />
        <input
          type="text"
          role="searchbox"
          data-testid="saved-kundli-search-input"
          aria-label="कुंडली नाम से खोजें"
          value={savedKundliSearchQuery}
          onChange={(e) => setSavedKundliSearchQuery(e.target.value)}
          placeholder="नाम से कुंडली खोजें..."
          style={{ fontWeight: 700 }}
          className="w-full pl-8 pr-8 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] transition-colors"
        />
        {savedKundliSearchQuery.trim().length > 0 && (
          <button
            type="button"
            data-testid="saved-kundli-search-clear"
            aria-label="खोज साफ़ करें"
            onClick={() => setSavedKundliSearchQuery('')}
            className="absolute right-2 p-1 rounded-lg text-[#4A6B68] hover:text-[#163B39] hover:bg-[#E2ECE8]/60 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Compact Count & Status Bar */}
      <div
        className="flex items-center justify-between text-[11px] font-bold text-[#4A6B68] px-0.5 tabular-nums"
        style={{ fontWeight: 700 }}
      >
        <span>
          {savedKundliSearchQuery.trim()
            ? `खोज परिणाम: ${filteredSavedKundlis.length} / ${savedKundlis.length}`
            : `कुल सुरक्षित कुंडलियाँ: ${savedKundlis.length}`}
        </span>
        {savedKundliSearchQuery.trim() && (
          <button
            type="button"
            onClick={() => setSavedKundliSearchQuery('')}
            className="text-[#0F766E] hover:underline font-bold cursor-pointer"
            style={{ fontWeight: 700 }}
          >
            सभी देखें
          </button>
        )}
      </div>

      {/* Saved Kundlis Compact List (No Nested Scrolling) */}
      {scopedIntegrityWarning && (
        <p role="alert" data-testid="kundli-scoped-storage-safety-warning"
          className="rounded-lg border border-red-300 bg-red-50 text-red-900 px-3 py-2 text-xs font-bold">
          {scopedIntegrityWarning}
        </p>
      )}
      {(legacyRecoveryInspection.status === 'MALFORMED' || legacyRecoveryInspection.status === 'UNREADABLE') && (
        <p data-testid="kundli-legacy-damage-warning" role="alert"
          className="rounded-lg border border-red-300 bg-red-50 text-red-900 px-3 py-2 text-xs font-bold">
          पुराने साझा कुंडली-संग्रह का मूल डेटा पढ़ा नहीं जा सका। उसे हटाया या बदला नहीं गया है। रिकवरी से पहले सुरक्षित एन्क्रिप्टेड बैकअप और संग्रह की जाँच करें।
        </p>
      )}
      {unassignedLegacyKundliCount > 0 && (
        <div data-testid="kundli-legacy-recovery-panel" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 space-y-2">
          <p>
            पुराने संस्करण में {unassignedLegacyKundliCount} कुंडली बिना खाता-पहचान के मिली हैं।
            किसी अन्य उपयोगकर्ता की कुंडली आपके खाते में अपने आप नहीं जोड़ी जाएगी।
          </p>
          <p data-testid="kundli-legacy-recovery-preview">
            पूरी जानकारी वाली: {legacyRecoveryInspection.eligibleCount} • अधूरी/अमान्य: {legacyRecoveryInspection.incompleteCount}।
            पुष्टि से पहले ऐप का एन्क्रिप्टेड बैकअप सुरक्षित कर लें। अधूरी कुंडलियाँ अपने-आप नहीं बदलेंगी।
          </p>
          <button type="button" data-testid="kundli-legacy-recovery-button"
            className="rounded-md bg-amber-900 text-white px-3 py-1.5 font-bold"
            onClick={() => {
              if (!window.confirm('ये कुंडलियाँ पुराने साझा डेटा में हैं और इनके मालिक की पुष्टि ऐप नहीं कर सकती। यदि सभी कुंडलियाँ आपकी ही हैं, तभी इन्हें वर्तमान खाते में अपनाएँ। क्या आप निश्चित हैं?')) return;
              const result = recoverUnassignedLegacySavedKundlis();
              setSavedKundlis(getSavedKundlis());
              const remaining = inspectLegacyKundliRecovery();
              setLegacyRecoveryInspection(remaining);
              setUnassignedLegacyKundliCount(remaining.unassignedCount);
              setLegacyRecoveryMessage(result.migratedCount > 0
                ? `${result.migratedCount} पुरानी कुंडलियाँ जोड़ी गईं। ${remaining.unassignedCount} अभी बाकी हैं; उनका मूल डेटा सुरक्षित है।`
                : 'कोई कुंडली नहीं जोड़ी जा सकी। पुराना डेटा सुरक्षित है; जन्मतिथि, जन्मसमय, जन्मस्थान, डुप्लिकेट आईडी और संग्रह स्थान की जाँच करें।');
            }}>
            स्वामित्व की पुष्टि करके पुरानी कुंडलियाँ पुनः प्राप्त करें
          </button>
        </div>
      )}
      {legacyRecoveryInspection.malformedRows > 0 && (
        <p role="alert" data-testid="kundli-legacy-malformed-rows" className="rounded-lg border border-amber-300 bg-amber-50 text-amber-950 px-3 py-2 text-xs">
          पुराने संग्रह में {legacyRecoveryInspection.malformedRows} अपठनीय प्रविष्टियाँ हैं। उन्हें बिना हटाए सुरक्षित रखा गया है।
        </p>
      )}
      {legacyRecoveryMessage && <p data-testid="kundli-legacy-recovery-status" role="status" className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg p-2">{legacyRecoveryMessage}</p>}
      <div
        data-testid="saved-kundli-list"
        className="space-y-1.5"
      >
        {savedKundlis.length === 0 ? (
          <div
            data-testid="saved-kundli-empty"
            className="p-4 text-center text-xs font-bold text-[#4A6B68] bg-[#F6FBF9] rounded-xl border border-dashed border-[#E2ECE8]"
          >अभी कोई कुंडली सुरक्षित नहीं है।</div>
        ) : clientRecordsToShow.length === 0 ? (
          <div
            data-testid="saved-kundli-no-match"
            className="p-4 text-center text-xs font-bold text-[#4A6B68] bg-[#F6FBF9] rounded-xl border border-dashed border-[#E2ECE8]"
          >
            "{savedKundliSearchQuery}" नाम से कोई कुंडली नहीं मिली।
          </div>
        ) : (
          clientRecordsToShow.map((item) => {
            const isConfirmingDelete = pendingDeleteKundliId === item.id;
            return (
              <div
                key={item.id}
                data-testid="saved-kundli-item"
                onClick={() => {
                  if (!isConfirmingDelete) {
                    handleLoadKundli(item);
                  }
                }}
                className="px-2.5 py-2 bg-[#F6FBF9] hover:bg-[#CCFBF1]/35 border border-[#E2ECE8] hover:border-[#0F766E]/40 rounded-xl cursor-pointer transition-colors flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 h-auto min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong
                      className="text-xs sm:text-[13px] font-bold text-[#163B39] break-words leading-snug"
                      style={{ fontWeight: 700 }}
                    >
                      {cleanRepeatedDisplayText(item.personName)}
                    </strong>
                  </div>
                  <p
                    className="text-[11px] font-bold text-[#163B39] tabular-nums break-words leading-snug"
                    style={{ fontWeight: 700 }}
                  >
                    {formatIsoToDdMmYyyy(item.birthDate, item.birthDate)} • {item.birthTime} • {formatBirthPlaceCleanLabel(item.city)}
                  </p>
                  {item.notes && clientNotesEditingId !== item.id && (
                    <p data-testid="client-record-notes-preview" className="text-[10.5px] text-[#4A6B68] break-words line-clamp-2">नोट: {item.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  {isConfirmingDelete ? (
                    <div
                      data-testid="saved-kundli-delete-confirm"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200"
                    >
                      <span
                        className="text-[11px] font-bold text-rose-700 mr-0.5"
                        style={{ fontWeight: 700 }}
                      >
                        हटाएँ?
                      </span>
                      <button
                        type="button"
                        data-testid="saved-kundli-confirm-delete-btn"
                        aria-label={`${item.personName} हटाने की पुष्टि करें`}
                        onClick={(e) => handleDeleteKundli(item.id, e)}
                        style={{ fontWeight: 700 }}
                        className="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        हाँ
                      </button>
                      <button
                        type="button"
                        data-testid="saved-kundli-cancel-delete-btn"
                        aria-label="रद्द करें"
                        onClick={handleCancelDeleteKundli}
                        style={{ fontWeight: 700 }}
                        className="px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-[#163B39] border border-[#E2ECE8] text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        नहीं
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        data-testid="saved-kundli-open-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLoadKundli(item);
                        }}
                        style={{ fontWeight: 700 }}
                        className="px-2.5 py-1 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        खोलें
                      </button>
                      <button type="button" data-testid="client-edit-birth-details-btn"
                        onClick={e => { e.stopPropagation(); handleEditSavedClient(item); }}
                        className="px-2 py-1 rounded-lg border border-[#B7D2CB] text-[#0F766E] text-[11px] font-bold bg-white">
                        संपादित
                      </button>
                      <button type="button" data-testid="client-edit-notes-btn"
                        onClick={e => { e.stopPropagation(); beginEditingClientNotes(item); }}
                        className="px-2 py-1 rounded-lg border border-[#B7D2CB] text-[#0F766E] text-[11px] font-bold bg-white">
                        नोट
                      </button>
                      <button
                        type="button"
                        data-testid="saved-kundli-delete-btn"
                        aria-label={`${item.personName} हटाएं`}
                        onClick={(e) => handleRequestDeleteKundli(item.id, e)}
                        className="p-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-[#E2ECE8] hover:border-rose-300 rounded-lg transition-colors cursor-pointer"
                        title="हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
                {clientNotesEditingId === item.id && (
                  <div data-testid="client-notes-editor" className="w-full space-y-1 rounded-lg bg-white border border-[#B7D2CB] p-2"
                    onClick={e => e.stopPropagation()}>
                    <label htmlFor={`client-notes-${item.id}`} className="text-xs font-bold text-[#163B39]">ग्राहक निजी नोट (अधिकतम 4,000 अक्षर)</label>
                    <textarea id={`client-notes-${item.id}`} data-testid="client-notes-textarea"
                      maxLength={4000} rows={3} value={clientNotesDraft} onChange={e => setClientNotesDraft(e.target.value)}
                      className="block w-full text-xs rounded-lg border border-[#B7D2CB] p-2" />
                    {clientNotesDraft.length > 2000 && (
                      <p role="status" className="text-xs text-amber-900" data-testid="client-notes-cloud-length-warning">
                        नोट स्थानीय रूप से 4,000 अक्षरों तक सुरक्षित रहेंगे, लेकिन क्लाउड पर 2,000 से अधिक अक्षर सिंक नहीं हो सकते। नोट स्वतः काटे नहीं जाएँगे।
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button type="button" data-testid="client-notes-save" onClick={() => commitClientNotes(item.id)}
                        className="px-3 py-1 rounded-lg bg-[#0F766E] text-white text-xs font-bold">नोट सुरक्षित करें</button>
                      <button type="button" data-testid="client-notes-cancel" onClick={() => { setClientNotesEditingId(null); setClientNoteFeedback(''); }}
                        className="px-3 py-1 rounded-lg border border-[#B7D2CB] text-xs">रद्द करें</button>
                    </div>
                    {clientNoteFeedback && <p role="alert" className="text-xs text-rose-800">{clientNoteFeedback}</p>}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      {clientNoteFeedback && !clientNotesEditingId && <p role="status" className="text-xs text-[#0F766E]">{clientNoteFeedback}</p>}
    </div>
  );

  // PART 1 — KUNDLI FIRST SCREEN STRICT UI:
  // When user taps Home → कुंडली, show ONLY the 5 required birth-detail fields (or 'कुंडली खोलें' tab when selected).
  if (!isKundliGenerated || natalTimeResolution.status !== 'RESOLVED') {
    return (
      <div
        data-testid="kundli-first-screen"
        className="max-w-lg mx-auto py-2 sm:py-3 animate-fade-in font-devanagari space-y-2"
      >
        {firstScreenMode === 'open' ? (
          <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-2">
            <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2">
              <span className="jgb-visual-heading text-xs sm:text-sm font-bold text-[#163B39]" style={{ fontWeight: 700 }}>कुंडली खोलें</span>
              <button
                type="button"
                data-testid="kundli-tab-new"
                onClick={() => {
                  setPendingDeleteKundliId(null);
                  setFirstScreenMode('new');
                }}
                style={{ fontWeight: 700 }}
                className="px-2.5 py-1 rounded-lg bg-[#F6FBF9] hover:bg-[#E2ECE8] border border-[#E2ECE8] text-xs font-bold text-[#0F766E] transition-colors cursor-pointer"
              >
                नई कुंडली
              </button>
            </div>
            {renderOpenKundliPanel()}
          </div>
        ) : firstScreenMode === 'prashna' ? (
          <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2">
              <span className="jgb-visual-heading text-xs sm:text-sm font-extrabold text-[#163B39] flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-[#0F766E]" />
                <span>प्रश्न कुंडली (1–249 होरारी)</span>
              </span>
              <button
                type="button"
                data-testid="prashna-back-to-input-btn"
                onClick={() => setFirstScreenMode('new')}
                className="px-2.5 py-1 rounded-lg bg-[#F6FBF9] hover:bg-[#E2ECE8] border border-[#E2ECE8] text-xs font-bold text-[#0F766E] transition-colors cursor-pointer"
              >
                जन्म विवरण बदलें
              </button>
            </div>
            <DeferredKundliPanel>
              <PrashnaViewer
                onBack={() => setFirstScreenMode('new')}
                initialCity={selectedCity}
              />
            </DeferredKundliPanel>
          </div>
        ) : (
        <form
          onSubmit={handleFirstScreenSubmit}
          data-smart-search-form={isPlaceDropdownOpen ? 'active' : 'idle'}
          className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b border-[#E2ECE8] pb-2">
            <OfflineBirthPaste
              onApply={v => {
                setPersonName(v.name);
                setBirthDate(v.date);
                setBirthDateDisplay(formatIsoToDdMmYyyy(v.date));
                setBirthTime(v.time);
                setGender(v.gender);
                handleSelectBirthPlace(v.city);
                setBirthDateError(null);
                setBirthTimeError(null);
                setBirthPlaceError(null);
              }}
            />

            {/* विवरण पेस्ट करें और नया जातक के बीच में प्रश्नकुंडली टैब */}
            <button
              type="button"
              data-testid="kundli-prashna-tab-btn"
              onClick={() => setFirstScreenMode('prashna')}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 bg-[#F6FBF9] hover:bg-[#CCFBF1]/50 text-[#0F766E] border border-[#B7D2CB] transition-all cursor-pointer shadow-2xs"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
              <span>प्रश्नकुंडली</span>
            </button>

            <button
              type="button"
              data-testid="kundli-new-jatak-btn"
              onClick={() => {
                hasUserOverriddenNewBirthplaceRef.current = false;
                setActiveKundliId(null);
                setPersonName('');
                setBirthDate('');
                setBirthDateDisplay('');
                setBirthTime('');
                setGender('पुरुष');
                setBirthDateError(null);
                setBirthTimeError(null);
                setBirthPlaceError(null);
                setBirthPlaceConfirmed(false);
                setKundliSaveError('');
                const defLoc = getDefaultLocation();
                setSelectedCity(defLoc);
                setPlaceSearchText(formatBirthPlaceCleanLabel(defLoc));
              }}
              className="text-xs font-semibold text-[#0F766E] hover:bg-[#E2ECE8] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[#F6FBF9] border border-[#B7D2CB] shrink-0 transition-colors cursor-pointer"
            >
              + नया जातक
            </button>
          </div>
          {/* 1. नाम */}
          <div className="flex items-center gap-2 sm:gap-3">
            <label
              htmlFor="kundli-field-name"
              className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
            >
              नाम:
            </label>
            <div className="flex-1 min-w-0 flex items-center gap-1.5">
              <input
                id="kundli-field-name"
                data-testid="kundli-input-name"
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="जैसे: राहुल शर्मा (वैकल्पिक)"
                className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
              />
              <button
                type="button"
                data-testid="kundli-tab-open"
                aria-label="कुंडली खोलें"
                title="कुंडली खोलें"
                onClick={() => {
                  refreshSavedKundlis();
                  setFirstScreenMode('open');
                }}
                className="shrink-0 p-1.5 sm:p-2 rounded-xl border transition-colors flex items-center justify-center cursor-pointer bg-[#F6FBF9] text-[#0F766E] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40"
              >
                <FolderOpen className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. जन्म तारीख (DD/MM/YYYY) */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="kundli-field-dob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म तारीख:
              </label>
              <div className="flex-1 min-w-0 relative flex items-center">
                <input
                  ref={dobInputRef}
                  id="kundli-field-dob"
                  data-testid="kundli-input-dob"
                  type="text"
                  inputMode="numeric"
                  autoComplete="bday"
                  maxLength={10}
                  required
                  aria-invalid={Boolean(birthDateError)}
                  value={birthDateDisplay}
                  onChange={(e) => handleDateDisplayChange(e.target.value, e.target.selectionStart)}
                  onBlur={handleDateDisplayBlur}
                  placeholder="DD/MM/YYYY"
                  className={`w-full pl-3 pr-9 py-1.5 sm:py-2 bg-[#F6FBF9] border rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden transition-colors ${
                    birthDateError
                      ? 'border-rose-500 focus:border-rose-600 bg-rose-50/30'
                      : 'border-[#E2ECE8] focus:border-[#0F766E]'
                  }`}
                />
                <button
                  type="button"
                  data-testid="kundli-dob-picker-btn"
                  aria-label="कैलेंडर से जन्म तारीख चुनें"
                  onClick={() => {
                    const picker = dobNativePickerRef.current;
                    if (!picker) return;
                    if (typeof (picker as HTMLInputElement & { showPicker?: () => void }).showPicker === 'function') {
                      try {
                        (picker as HTMLInputElement & { showPicker: () => void }).showPicker();
                        return;
                      } catch {
                        // Fall back to focus/click
                      }
                    }
                    picker.focus();
                    picker.click();
                  }}
                  className="absolute right-2 p-1 rounded-lg text-[#0F766E] hover:bg-[#CCFBF1]/50 transition-colors cursor-pointer"
                  title="कैलेंडर चुनें (DD/MM/YYYY)"
                >
                  <Calendar className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={dobNativePickerRef}
                  data-testid="kundli-dob-native-picker"
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  min="1000-01-01"
                  max="2999-12-31"
                  value={birthDate}
                  onChange={(e) => handleNativeDatePickerChange(e.target.value)}
                  className="sr-only pointer-events-none"
                />
              </div>
            </div>
            {birthDateDisplay && birthTime && natalTimeResolution.status !== 'RESOLVED' && (
              <p role="alert" className="text-sm text-red-700">जन्म विवरण या समयक्षेत्र अमान्य/अस्पष्ट है। सही दिनांक, समय और UTC offset चुनें; पुष्टि के बिना कुंडली नहीं बनेगी।</p>
            )}
            {birthDateError && (
              <p
                data-testid="kundli-dob-error"
                role="alert"
                className="text-xs text-rose-600 font-semibold pl-22 sm:pl-27"
              >
                {birthDateError}
              </p>
            )}
          </div>

          {/* 3. जन्म समय */}
          <div className="flex items-center gap-2 sm:gap-3">
            <label
              htmlFor="kundli-field-tob"
              className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
            >
              जन्म समय:
            </label>
            <div className="flex-1 min-w-0 flex items-center gap-1.5">
              <input
                id="kundli-field-tob"
                data-testid="kundli-input-tob"
                type="time"
                required
                value={birthTime}
                onChange={(e) => { setBirthTime(e.target.value); setBirthTimeError(null); }}
                className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] [&::-webkit-calendar-picker-indicator]:hidden"
              />
              <AnalogClockTimePicker
                value={birthTime}
                onChange={(time) => { setBirthTime(time); setBirthTimeError(null); }}
                buttonTestId="kundli-tob-clock-btn"
                modalTitle="जन्म समय चुनें"
                ariaLabel="घड़ी से जन्म समय चुनें"
              />
            </div>
          </div>
          {birthTimeError && (
            <p role="alert" data-testid="kundli-time-error" className="text-xs text-rose-700 font-semibold pl-22 sm:pl-27">
              {birthTimeError}
            </p>
          )}

          {/* 4. लिंग */}
          <div className="flex items-center gap-2 sm:gap-3">
            <label
              htmlFor="kundli-field-gender"
              className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
            >
              लिंग:
            </label>
            <div className="flex-1 min-w-0">
              <select
                id="kundli-field-gender"
                data-testid="kundli-input-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'पुरुष' | 'स्त्री' | 'अन्य')}
                className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
              >
                <option value="पुरुष">पुरुष</option>
                <option value="स्त्री">स्त्री</option>
                <option value="अन्य">अन्य</option>
              </select>
            </div>
          </div>

          {/* 5. जन्म स्थान (Full-Screen जन्मस्थान खोजें Navigation) */}
          <div
            data-smart-search-field={isPlaceDropdownOpen ? 'active' : 'idle'}
            className="relative"
          >
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="kundli-field-pob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म स्थान:
              </label>
              <div className="flex-1 min-w-0">
                <input
                  id="kundli-field-pob"
                  data-testid="kundli-input-pob"
                  type="text"
                  readOnly
                  required
                  value={birthPlaceConfirmed ? placeSearchText : ''}
                  onClick={() => setIsPlaceDropdownOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsPlaceDropdownOpen(true);
                    }
                  }}
                  placeholder="जन्मस्थान खोजें और चुनें"
                  className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] cursor-pointer"
                />
              </div>
            </div>

            {/* The picker closes without overwriting a just-selected place with stale form state. */}
            <SmartBirthplaceSearch
              selectedCity={selectedCity}
              searchText={placeSearchText}
              selectedCleanLabel={formatBirthPlaceCleanLabel(selectedCity)}
              isOpen={isPlaceDropdownOpen}
              onOpenChange={setIsPlaceDropdownOpen}
              onSelectCity={handleSelectBirthPlace}
              testIdPrefix="kundli-pob"
              resultsTestId="kundli-pob-results"
              hideTrigger={true}
            />
            {/* Birthplace is confirmed by selecting a result in the search picker;
                no default-location banner or extra confirmation button is shown. */}
            {birthPlaceError && (
              <p role="alert" data-testid="kundli-place-error" className="text-xs text-rose-700 font-semibold pl-22 sm:pl-27">
                {birthPlaceError}
              </p>
            )}
          </div>

          <button
            type="submit"
            data-testid="kundli-submit-btn"
            className="w-full min-h-12 py-2.5 sm:py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
          >
            कुंडली देखें
          </button>
        </form>
        )}
      </div>
    );
  }

  const categoryNavSectionOrder = Math.max(0, activeConfig.kundliResultSectionsOrder.indexOf('kundli_category_nav'));
  const activeContentSectionOrder = Math.max(0, activeConfig.kundliResultSectionsOrder.indexOf('kundli_active_category_content'));

  return (
    <div
      data-testid="kundli-result-screen"
      style={{ gap: `${Math.min(8, Math.max(5, activeConfig.componentStyles.spacing.spacingPx - 2))}px` }}
      className="flex flex-col pb-3 animate-fade-in font-devanagari min-w-0"
    >
      {kundliSaveError && (
        <p role="alert" data-testid="kundli-save-protection-error"
          className="rounded-lg border border-red-300 bg-red-50 text-red-900 p-2.5 text-xs font-bold">
          {kundliSaveError}
        </p>
      )}
      {natalInputIssues.length > 0 && (
        <div role="alert" data-testid="natal-input-validation" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          <strong>जन्म विवरण जाँचें:</strong> {natalInputIssues.map(issue => `${issue.field}: ${issue.message}`).join(' • ')}
        </div>
      )}
      {chartData.calculationWarnings.map(warning => (
        <p key={warning} role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{warning}</p>
      ))}
      {isKundliGenerated && chartGeometryWarnings.length > 0 && (
        <p role="alert" data-testid="kundli-geometry-integrity-warning" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <strong>कुंडली की आंतरिक संगति जाँच:</strong> {chartGeometryWarnings.join(' • ')}। विवरण की पुष्टि होने तक इन मानों के आधार पर निर्णय न लें।
        </p>
      )}
      {/* Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocationModalOpen}
        onOpenChange={setIsLocationModalOpen}
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          hasUserOverriddenNewBirthplaceRef.current = true;
          recordRecentLocation(city);
          setSelectedCity(city);
          setPlaceSearchText(formatBirthPlaceCleanLabel(city));
          setBirthPlaceConfirmed(true);
          setBirthPlaceError(null);
        }}
        pageTitle="जन्मस्थान खोजें"
        hideTrigger
        testIdPrefix="kundli-secondary-birthplace"
      />

      {/* Saved Kundlis Modal ('कुंडली खोलें') */}
      {isSavedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in font-devanagari">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[86dvh] flex flex-col shadow-2xl border border-[#E2ECE8] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#E2ECE8] flex items-center justify-between bg-linear-to-r from-[#F6FBF9] to-white shrink-0">
              <div className="flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-[#0F766E]" />
                <h3 className="font-bold text-xs sm:text-sm text-[#163B39]" style={{ fontWeight: 700 }}>
                  कुंडली खोलें — सहेजी गई जन्म पत्रिकाएँ
                </h3>
              </div>
              <button
                type="button"
                aria-label="बन्द करें"
                onClick={() => {
                  setPendingDeleteKundliId(null);
                  setIsSavedModalOpen(false);
                }}
                className="w-7 h-7 rounded-lg bg-[#F6FBF9] hover:bg-[#E2ECE8] text-[#4A6B68] flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {renderOpenKundliPanel()}
            </div>

            <div className="px-3 py-2 bg-[#F6FBF9] border-t border-[#E2ECE8] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPendingDeleteKundliId(null);
                  setIsSavedModalOpen(false);
                }}
                style={{ fontWeight: 700 }}
                className="px-3.5 py-1 bg-white border border-[#E2ECE8] rounded-lg font-bold text-xs text-[#163B39] cursor-pointer"
              >
                बन्द करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kundli Share Modal (Text Summary & AI Format) */}
      {isShareModalOpen && (
        <div
          data-testid="kundli-share-modal"
          role="dialog"
          aria-modal="true"
          aria-label="कुंडली टेक्स्ट शेयर"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in font-devanagari"
        >
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col shadow-2xl border border-[#E2ECE8] overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-[#E2ECE8] flex items-center justify-between bg-linear-to-r from-[#F6FBF9] to-white">
              <div className="flex items-center gap-2">
                <Share2 className="w-5 h-5 text-[#0F766E]" />
                <h3 className="font-extrabold text-sm sm:text-base text-[#163B39]">
                  कुंडली शेयर करें
                </h3>
              </div>
              <button
                type="button"
                data-testid="kundli-share-close-btn"
                aria-label="शेयर विंडो बन्द करें"
                onClick={() => setIsShareModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#F6FBF9] hover:bg-[#E2ECE8] text-[#4A6B68] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* टेक्स्ट विवरण — AI कॉपी केवल ऊपर के तीन-डॉट मेनू में */}
            <div className="p-3 pb-0">
              <div
                data-testid="kundli-share-mode-grid"
                className="grid grid-cols-1 gap-1.5 sm:gap-2"
              >
                <button
                  type="button"
                  data-testid="kundli-share-mode-text"
                  onClick={() => {
                    setShareMode('text');
                    setShareFeedback(null);
                  }}
                  className={`px-1.5 py-2 rounded-xl border text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                    shareMode === 'text'
                      ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                      : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">टेक्स्ट विवरण</span>
                </button>

              </div>
            </div>

            {/* Active Share Mode Preview Area */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
              {shareMode === 'text' && (
                <div data-testid="kundli-share-text-panel" className="space-y-1.5">
                  <pre
                    data-testid="kundli-share-text-preview"
                    className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-3 text-xs text-[#163B39] font-devanagari font-semibold whitespace-pre-wrap leading-relaxed max-h-[320px] overflow-y-auto select-all"
                  >
                    {formattedShareText}
                  </pre>
                </div>
              )}



              {shareFeedback && (
                <div
                  data-testid="kundli-share-feedback"
                  role="status"
                  className="px-3 py-2 rounded-xl bg-[#CCFBF1]/60 border border-[#0F766E]/30 text-[#0F766E] text-xs font-extrabold flex items-center gap-2"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{shareFeedback}</span>
                </div>
              )}
            </div>

            {/* Action Buttons Footer */}
            {shareMode === 'text' && <div className="p-3 sm:p-3.5 bg-[#F6FBF9] border-t border-[#E2ECE8] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid="kundli-share-copy-btn"
                onClick={handleSecondaryCopyOrDownload}
                className="px-3.5 py-2 bg-white hover:bg-[#E2ECE8]/60 border border-[#E2ECE8] rounded-xl font-extrabold text-xs text-[#163B39] inline-flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>कॉपी</span>
              </button>

              <button
                type="button"
                data-testid="kundli-share-submit-btn"
                onClick={handleTriggerNativeShare}
                className="flex-1 sm:flex-initial px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>टेक्स्ट विवरण शेयर करें</span>
              </button>
            </div>}
          </div>
        </div>
      )}

      {/* KP house details: structural calculations only; predictive Bhava Siddhi engine removed. */}
      {selectedKpHouseNumber !== null &&
        (activeTab !== 'Charts' || activeChartTab === 'lagna') &&
        kpActiveHouses?.byHouseNumber[selectedKpHouseNumber] && (() => {
          const activeHouse: KPActiveHouseItem = kpActiveHouses.byHouseNumber[selectedKpHouseNumber];
          const lagnaHouseSignIdx = (chartData.ascendant.signIndex + activeHouse.houseNumber - 1) % 12;
          const lagnaHouseSignMeta = ZODIAC_SIGNS[lagnaHouseSignIdx];
          const modalElement = (
            <div
              data-testid="kp-house-activation-detail-modal"
              role="dialog"
              aria-modal="true"
              aria-label={`KP भाव ${activeHouse.houseNumber} की गणना`}
              onClick={() => setSelectedKpHouseNumber(null)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-2 bg-black/65 backdrop-blur-xs font-devanagari"
            >
              <div
                onClick={e => e.stopPropagation()}
                className="bg-white rounded-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
              >
                <div data-testid="kp-modal-header" className="shrink-0 px-3 py-3 border-b border-[#E2ECE8] bg-[#F6FBF9]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span data-testid="kp-modal-header-house-number" className="px-2 py-1 rounded-lg bg-[#0F766E] text-white text-xs font-bold">
                        भाव {activeHouse.houseNumber}
                      </span>
                      <h3 data-testid="kp-modal-house-title" className="font-extrabold text-[#163B39] text-sm">
                        {activeHouse.houseNameHindi}
                      </h3>
                      <span data-testid="kp-modal-header-activation-percent" className="font-bold text-[#0F766E] text-sm tabular-nums">
                        {activeHouse.activationPercent}%
                      </span>
                      <span data-testid="kp-modal-house-level-badge" className="text-xs font-semibold text-[#4A6B68]">
                        {activeHouse.levelLabelHindi}
                      </span>
                    </div>
                    <button type="button" onClick={() => setSelectedKpHouseNumber(null)} className="text-[#163B39] font-extrabold px-2 py-1" aria-label="बन्द करें">✕</button>
                  </div>
                  <p className="text-[11px] text-[#4A6B68] mt-1">गणनात्मक भार; भविष्यवाणी नहीं।</p>
                </div>

                <div className="overflow-y-auto px-3 py-3 space-y-3">
                  <div data-testid="kp-modal-12-houses-tabs" className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                    {kpActiveHouses.houses.map(item => (
                      <button
                        key={item.houseNumber}
                        type="button"
                        data-testid={`kp-modal-select-house-${item.houseNumber}`}
                        onClick={() => setSelectedKpHouseNumber(item.houseNumber)}
                        aria-pressed={item.houseNumber === activeHouse.houseNumber}
                        className={`rounded-md py-1.5 text-xs font-bold border ${item.houseNumber === activeHouse.houseNumber ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white border-[#E2ECE8] text-[#163B39]'}`}
                      >
                        {item.houseNumber}
                      </button>
                    ))}
                  </div>

                  <div data-testid="kp-modal-top-lords-strip" className="rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] p-3">
                    <div className="font-bold text-xs text-[#163B39]">KP Placidus कस्प — {activeHouse.cuspSignHindi} {activeHouse.cuspDegFormatted}</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2 text-xs">
                      <p data-testid="kp-modal-row-bhavesh">राशि स्वामी: <strong>{activeHouse.cuspSignLordHindi}</strong></p>
                      <p data-testid="kp-modal-row-karaka">नक्षत्र स्वामी: <strong>{activeHouse.cuspStarLordHindi}</strong></p>
                      <p data-testid="kp-modal-row-sublord">सब-लॉर्ड: <strong>{activeHouse.cuspSubLordHindi}</strong></p>
                      <p>सब-सब-लॉर्ड: <strong>{activeHouse.cuspSubSubLordHindi}</strong></p>
                      <p>लग्न राशि: <strong>{lagnaHouseSignMeta.hindiName}</strong></p>
                      <p>भाव-संकेत: <strong>{activeHouse.karakaHindi}</strong></p>
                    </div>
                  </div>

                  <div data-testid="kp-modal-top-scores-grid" className="rounded-xl border border-[#E2ECE8] p-3">
                    <p className="text-xs font-bold text-[#163B39]">KP भाव सक्रियता (स्वतंत्र गणनात्मक स्कोर)</p>
                    <strong data-testid="kp-modal-kp-activation-percent" className="text-lg text-[#0F766E] tabular-nums">{activeHouse.activationPercent}%</strong>
                    <div className="mt-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className="bg-[#0F766E] h-full" style={{ width: `${activeHouse.activationPercent}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] text-[#4A6B68]">{activeHouse.analyticalNoteHindi}</p>
                  </div>

                  <div data-testid="kp-modal-dasha-contributions" className="rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] p-3 space-y-2">
                    <h4 className="font-bold text-xs text-[#163B39]">दशा ग्रहों का संख्यात्मक योगदान</h4>
                    <p className="text-[11px] text-[#4A6B68]">{kpActiveHouses.dashaChain.summaryHindi}</p>
                    {activeHouse.dashaContributions.map(dc => (
                      <div key={dc.role} data-testid={`kp-modal-dasha-row-${dc.role}`} className="flex flex-wrap justify-between gap-2 bg-white rounded-lg border border-[#E2ECE8] p-2 text-xs">
                        <span>{dc.roleHindi}: <strong>{dc.planetHindi}</strong></span>
                        <span>नक्षत्र: {dc.starLordHindi} · सब: {dc.subLordHindi}</span>
                        <span className="font-bold tabular-nums">{dc.contributionPoints.toFixed(1)} अंक</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-[#E2ECE8] p-3 space-y-2">
                    <h4 className="font-bold text-xs text-[#163B39]">भाव के KP A / B / C / D कार्येश</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {(['A','B','C','D'] as const).map(level => (
                        <div key={level} className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-lg p-2">
                          <strong className="block text-[#0F766E]">श्रेणी {level}</strong>
                          <span>{activeHouse.abcdSignificators[`${level}_Hindi`].join(', ') || '—'}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div data-testid="kp-modal-full-reason" className="rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] p-3">
                    <h4 className="font-bold text-xs text-[#163B39]">गणना का आधार</h4>
                    <p className="text-xs text-[#4A6B68] mt-1 leading-relaxed">{activeHouse.fullReasonHindi}</p>
                  </div>
                </div>

                <div data-testid="kp-modal-sticky-footer" className="shrink-0 p-3 border-t border-[#E2ECE8] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="kp-modal-rotate-lagna-btn"
                    onClick={() => {
                      setTemporaryLagnaSignIndex(lagnaHouseSignIdx === activeSwipeChart.ascendant.signIndex ? null : lagnaHouseSignIdx);
                      setSelectedKpHouseNumber(null);
                    }}
                    className="px-2.5 py-1.5 bg-white border border-[#E2ECE8] rounded-xl font-semibold text-xs text-[#0F766E]"
                  >
                    इस भाव ({lagnaHouseSignMeta.hindiName}) को अस्थायी लग्न बनाएँ
                  </button>
                  <button
                    type="button"
                    data-testid="kp-modal-footer-close-btn"
                    onClick={() => setSelectedKpHouseNumber(null)}
                    className="px-3 py-1.5 bg-[#0F766E] text-white rounded-xl font-bold text-xs"
                  >बन्द करें</button>
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modalElement, document.body) : modalElement;
        })()}

      {/* LEVEL 2 — MAIN KUNDLI CATEGORIES BAR (44–48px height, compact spacing) */}
      <nav
        aria-label="मुख्य कुंडली श्रेणियाँ"
        data-testid="kundli-main-category-nav"
        style={{ order: categoryNavSectionOrder }}
        className="bg-white rounded-xl p-1 border border-[#E2ECE8] shadow-xs"
      >
        <div
          role="tablist"
          aria-label="कुंडली की श्रेणियाँ — बाएँ-दाएँ स्वाइप करें"
          style={{ gap: `${Math.min(10, Math.max(4, activeConfig.navigation.tabSpacingPx))}px` }}
          className="jgb-kundli-mobile-tabs flex items-center overflow-x-auto overflow-y-hidden whitespace-nowrap scroll-smooth w-full max-w-full min-w-0 pr-4 py-1"
        >
          {/* नया "पारंपरिक" टैब (लग्न टैब से पहले) */}
          {(() => {
            const ind = activeConfig.navigation.selectedIndicatorStyle;
            const mainTabH = Math.min(48, Math.max(44, activeConfig.navigation.tabHeightPx));
            const mainTabFont = Math.min(15, Math.max(12, activeConfig.navigation.tabFontSizePx));
            const isParamparikHighlighted =
              (activeChartTab === 'paramparik' && activeTab.startsWith('Chart')) ||
              isParamparikMenuOpen ||
              unavailableOption !== null;
            const activeClass =
              ind === 'underline'
                ? 'bg-[#F6FBF9] text-[#0F766E] border-b-3 border-b-[#0F766E]'
                : ind === 'gold-border'
                  ? 'bg-white text-[#163B39] border-2 border-[#C69C45] ring-2 ring-[#C69C45]/30'
                  : ind === 'solid-gold'
                    ? 'bg-[#C69C45] text-white border border-[#9A7728] shadow-xs'
                    : 'bg-[#0F766E] text-white border border-[#0F766E] shadow-xs';
            return (
              <button
                type="button"
                data-testid="kundli-category-paramparik"
                data-active={isParamparikHighlighted}
                aria-expanded={isParamparikMenuOpen}
                onClick={() => {
                  setUnavailableOption(null);
                  setActiveTab('Charts');
                  setActiveChartTab('paramparik');
                  setIsParamparikMenuOpen(prev => !prev);
                }}
                style={{
                  minHeight: `${mainTabH}px`,
                  height: `${mainTabH}px`,
                  minWidth: `${Math.min(92, Math.max(64, activeConfig.navigation.tabMinWidthPx))}px`,
                  fontSize: `${mainTabFont}px`,
                  paddingLeft: '10px',
                  paddingRight: '10px',
                  borderRadius:
                    ind === 'underline'
                      ? '6px 6px 0 0'
                      : `${activeConfig.componentStyles.tabs.cornerRadiusPx}px`
                }}
                className={`shrink-0 font-extrabold whitespace-nowrap flex items-center justify-center gap-1 transition-colors ${
                  isParamparikHighlighted
                    ? activeClass
                    : 'bg-[#F6FBF9] text-[#163B39] border border-[#C69C45]/60 hover:text-[#0F766E] hover:bg-[#E2ECE8]/50'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>पारंपरिक</span>
              </button>
            );
          })()}

          {orderedMainCategories.map(cat => {
            const isActive =
              activeTab === cat.key &&
              (cat.key !== 'Charts' || activeChartTab !== 'paramparik') &&
              !unavailableOption &&
              !isParamparikMenuOpen;
            const ind = activeConfig.navigation.selectedIndicatorStyle;
            const mainTabH = Math.min(48, Math.max(44, activeConfig.navigation.tabHeightPx));
            const mainTabFont = Math.min(15, Math.max(12, activeConfig.navigation.tabFontSizePx));
            const activeClass =
              ind === 'underline'
                ? 'bg-[#F6FBF9] text-[#0F766E] border-b-3 border-b-[#0F766E]'
                : ind === 'gold-border'
                  ? 'bg-white text-[#163B39] border-2 border-[#C69C45] ring-2 ring-[#C69C45]/30'
                  : ind === 'solid-gold'
                    ? 'bg-[#C69C45] text-white border border-[#9A7728] shadow-xs'
                    : 'bg-[#0F766E] text-white border border-[#0F766E] shadow-xs';
            return (
              <button
                key={cat.key}
                ref={el => {
                  categoryTabButtonRefs.current[cat.key] = el;
                }}
                type="button"
                data-testid={`kundli-category-${cat.key.toLowerCase()}`}
                data-active={isActive}
                onClick={() => {
                  setIsParamparikMenuOpen(false);
                  setUnavailableOption(null);
                  if (cat.key === 'Charts') {
                    setActiveChartTab('lagna');
                  }
                  setActiveTab(cat.key);
                }}
                style={{
                  minHeight: `${mainTabH}px`,
                  height: `${mainTabH}px`,
                  minWidth: `${Math.min(92, Math.max(64, activeConfig.navigation.tabMinWidthPx))}px`,
                  fontSize: `${mainTabFont}px`,
                  paddingLeft: '10px',
                  paddingRight: '10px',
                  borderRadius:
                    ind === 'underline'
                      ? '6px 6px 0 0'
                      : `${activeConfig.componentStyles.tabs.cornerRadiusPx}px`
                }}
                className={`shrink-0 font-extrabold whitespace-nowrap flex items-center justify-center gap-1 ${
                  isActive
                    ? activeClass
                    : 'bg-[#F6FBF9] text-[#4A6B68] border border-[#E2ECE8] hover:text-[#163B39] hover:bg-[#E2ECE8]/50'
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3-Column 22-Option Menu for "पारंपरिक" Tab */}
        {isParamparikMenuOpen && (
          <div
            data-testid="paramparik-menu-panel"
            className="pt-1.5 mt-1.5 border-t border-[#E2ECE8] space-y-1.5 animate-fade-in"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold text-[#163B39]">
                पारंपरिक
              </span>
              <button
                type="button"
                data-testid="paramparik-menu-close"
                onClick={() => setIsParamparikMenuOpen(false)}
                className="text-[11px] font-bold text-[#4A6B68] hover:text-[#163B39] px-2 py-0.5 rounded-lg bg-[#F6FBF9] border border-[#E2ECE8] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>बन्द करें</span>
              </button>
            </div>

            <div
              data-testid="paramparik-menu-grid"
              className="grid grid-cols-3 gap-1 sm:gap-[5px]"
            >
              {PARAMPARIK_22_OPTIONS.map(opt => {
                const isSelectedOption =
                  (unavailableOption?.key === opt.key) ||
                  (!unavailableOption &&
                    opt.isAvailable &&
                    opt.targetTab === activeTab &&
                    (!opt.targetChartTab || opt.targetChartTab === activeChartTab));
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-testid={`paramparik-option-${opt.index}`}
                    data-option-key={opt.key}
                    onClick={() => handleSelectParamparikOption(opt)}
                    className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                      isSelectedOption
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                        : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div
        data-testid="kundli-active-category-wrapper"
        style={{ order: activeContentSectionOrder }}
        className="min-w-0"
      >
      {unavailableOption ? (
        <div
          data-testid="paramparik-unavailable-notice"
          className="bg-white rounded-2xl p-1.5 sm:p-2.5 border border-[#E2ECE8] shadow-xs space-y-1.5 animate-fade-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#E2ECE8] pb-1 px-0.5">
            <h4 className="font-extrabold text-[#163B39] text-xs sm:text-sm flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>{unavailableOption.label}</span>
            </h4>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="paramparik-back-to-lagna-btn"
                onClick={() => setUnavailableOption(null)}
                className="px-2 py-0.5 rounded-lg bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#0F766E] border border-[#E2ECE8] text-[11px] font-bold transition-colors cursor-pointer"
              >
                ← लग्न कुंडली
              </button>
              <button
                type="button"
                onClick={() => setIsParamparikMenuOpen(true)}
                className="px-2 py-0.5 rounded-lg bg-[#F6FBF9] hover:bg-[#E2ECE8] text-[#163B39] border border-[#E2ECE8] text-[11px] font-bold transition-colors cursor-pointer"
              >
                पारंपरिक मेन्यू
              </button>
            </div>
          </div>

          {unavailableOption.key === 'varshaphal' && (() => {
            const vp = calculateVarshaphalChart(
              chartData.planets,
              chartData.ascendant,
              parsedDate,
              varshaphalYear,
              selectedCity.latitude,
              selectedCity.longitude,
              ayanamsha,
              selectedCity.timezoneId || 'Asia/Kolkata',
              selectedCity.timezone ?? 5.5
            );
            const minVpYear = parsedDate.getUTCFullYear();
            const maxVpYear = minVpYear + 110;
            return (
              <div data-testid="paramparik-varshaphal-panel">
                <DeferredKundliPanel>
                  <VarshphalView
                    vp={vp}
                    varshaphalYear={varshaphalYear}
                    minYear={minVpYear}
                    maxYear={maxVpYear}
                    onChangeYear={setVarshaphalYear}
                  />
                </DeferredKundliPanel>
              </div>
            );
          })()}

          {unavailableOption.key === 'prastar_ashtakavarga' && (() => {
            const activeBav =
              d1Ashtakavarga.bav.find(b => b.planetId === selectedBavPlanetId) || d1Ashtakavarga.bav[0];
            const contributorLabels: Record<string, string> = {
              sun: 'सूर्य',
              moon: 'चन्द्र',
              mars: 'मंगल',
              mercury: 'बुध',
              jupiter: 'गुरु',
              venus: 'शुक्र',
              saturn: 'शनि',
              lagna: 'लग्न'
            };
            return (
              <div data-testid="paramparik-prastar-panel" className="space-y-3 text-xs">
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {d1Ashtakavarga.bav.map(b => (
                    <button
                      key={b.planetId}
                      type="button"
                      onClick={() => setSelectedBavPlanetId(b.planetId)}
                      className={`px-2 py-1.5 rounded-xl border font-bold text-center transition-colors ${
                        selectedBavPlanetId === b.planetId
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                      }`}
                    >
                      {b.hindiName} ({b.total})
                    </button>
                  ))}
                </div>

                <div className="max-w-[540px] mx-auto w-full p-0.5 sm:p-2 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8]">
                  <KundliChart
                    planets={d1VargaChart.planets}
                    ascendant={d1VargaChart.ascendant}
                    overlayMode="ashtakavarga"
                    ashtakavarga={buildBavKundliAshtakavarga(d1Ashtakavarga, activeBav.planetId)}
                    hideHeaderTitle={true}
                  />
                </div>

                {activeBav.contributorMatrix && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-center text-xs min-w-[580px] border border-[#E2ECE8] rounded-xl overflow-hidden">
                      <thead>
                        <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                          <th className="py-2 px-2 text-left font-bold">प्रस्तारक दाता</th>
                          {ZODIAC_SIGNS.map((s, idx) => (
                            <th key={s.name} className="py-2 px-1.5 font-bold">{idx + 1}</th>
                          ))}
                          <th className="py-2 px-2 font-bold text-[#0F766E]">योग</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2ECE8]">
                        {Object.entries(activeBav.contributorMatrix).map(([cKey, row]) => {
                          const cells: number[] = Array.isArray(row) ? row : [];
                          return (<tr key={cKey} className="hover:bg-[#F6FBF9]">
                            <td className="py-1.5 px-2 text-left font-bold text-[#163B39]">
                              {contributorLabels[cKey] || cKey}
                            </td>
                            {cells.map((val, sIdx) => (
                              <td
                                key={sIdx}
                                className={`py-1.5 px-1.5 font-mono font-bold ${
                                  val === 1 ? 'text-[#0F766E] bg-[#CCFBF1]/30' : 'text-gray-400'
                                }`}
                              >
                                {val}
                              </td>
                            ))}
                            <td className="py-1.5 px-2 font-mono font-extrabold text-[#0F766E]">
                              {cells.reduce((a, b) => a + b, 0)}
                            </td>
                          </tr>);
                        })}
                        <tr className="bg-[#F6FBF9] font-extrabold text-[#163B39] border-t border-[#E2ECE8]">
                          <td className="py-2 px-2 text-left">कुल बिन्दु</td>
                          {activeBav.bindus.map((tot, idx) => (
                            <td key={idx} className="py-2 px-1.5 font-mono text-[#0F766E]">{tot}</td>
                          ))}
                          <td className="py-2 px-2 font-mono text-[#B45309]">{activeBav.total}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {unavailableOption.key === 'bhavamadhya_drishti' && (() => {
            const drishtiRows = calculateBhavamadhyaDrishti(chartData.planets, chartData.houses);
            return (
              <div data-testid="paramparik-drishti-panel" className="space-y-3 text-xs">
                <div className="max-w-[540px] mx-auto w-full p-0.5 sm:p-2 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8]">
                  <KundliChart
                    planets={d1VargaChart.planets}
                    ascendant={d1VargaChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[540px] border border-[#E2ECE8] rounded-xl overflow-hidden">
                    <thead>
                      <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                        <th className="py-2 px-3 font-bold">भाव</th>
                        <th className="py-2 px-3 font-bold">राशि एवं भावमध्य</th>
                        <th className="py-2 px-3 font-bold">स्थित ग्रह</th>
                        <th className="py-2 px-3 font-bold">पूर्ण एवं विशेष ग्रह दृष्टि</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2ECE8]">
                      {drishtiRows.map(r => (
                        <tr key={r.houseNumber} className="hover:bg-[#F6FBF9]">
                          <td className="py-2 px-3 font-extrabold text-[#0F766E]">भाव {r.houseNumber}</td>
                          <td className="py-2 px-3 font-semibold text-[#163B39]">
                            {r.signHindiName} ({r.bhavamadhyaDegFormatted})
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#163B39]">
                            {r.occupantsHindi.length > 0 ? r.occupantsHindi.join(', ') : '—'}
                          </td>
                          <td className="py-2 px-3 text-[#163B39]">
                            {r.fullAspectsHindi.length > 0
                              ? r.fullAspectsHindi.map(a => `${a.planetHindi} (${a.drishtiTypeHindi})`).join(' • ')
                              : 'कोई पूर्ण दृष्टि नहीं'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {unavailableOption.key === 'maitri_chakra' && (() => {
            const maitriRows = calculatePanchadhaMaitriChakra(chartData.planets);
            return (
              <div data-testid="paramparik-maitri-panel" className="space-y-3 text-xs">
                <div className="max-w-[540px] mx-auto w-full p-0.5 sm:p-2 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8]">
                  <KundliChart
                    planets={d1VargaChart.planets}
                    ascendant={d1VargaChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs min-w-[580px] border border-[#E2ECE8] rounded-xl overflow-hidden">
                    <thead>
                      <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                        <th className="py-2 px-2.5 text-left font-bold">पंचधा मैत्री</th>
                        {maitriRows.map(col => (
                          <th key={col.planetId} className="py-2 px-2 font-bold text-[#163B39]">
                            {col.planetHindi}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2ECE8]">
                      {maitriRows.map(row => (
                        <tr key={row.planetId} className="hover:bg-[#F6FBF9]">
                          <td className="py-2 px-2.5 text-left font-bold text-[#0F766E]">
                            {row.planetHindi} ({row.signHindi})
                          </td>
                          {maitriRows.map(col => {
                            if (col.planetId === row.planetId) {
                              return <td key={col.planetId} className="py-2 px-2 text-gray-400 font-bold">—</td>;
                            }
                            const rel = row.relations[col.planetId];
                            return (
                              <td
                                key={col.planetId}
                                className={`py-2 px-1.5 font-bold ${
                                  rel?.panchadha === 'अधिमित्र' || rel?.panchadha === 'मित्र'
                                    ? 'text-emerald-800'
                                    : rel?.panchadha === 'अधिशत्रु' || rel?.panchadha === 'शत्रु'
                                      ? 'text-red-700'
                                      : 'text-[#4A6B68]'
                                }`}
                              >
                                {rel?.panchadha || 'सम'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {unavailableOption.key === 'ashubha_shubha' && (() => {
            const sa = calculateLagnaShubhaAshubha(chartData.ascendant, chartData.planets);
            return (
              <div data-testid="paramparik-shubha-ashubha-panel" className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                    <span className="text-[10px] font-bold block opacity-80">योगकारक ग्रह</span>
                    <strong className="text-xs sm:text-sm block mt-0.5">{sa.yogakarakaHindi}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-[#163B39]">
                    <span className="text-[10px] font-bold text-[#0F766E] block">लग्न शुभ (कारक)</span>
                    <strong className="text-xs sm:text-sm block mt-0.5">
                      {sa.shubhaPlanetsHindi.join(', ') || sa.lagnaLordHindi}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                    <span className="text-[10px] font-bold block opacity-80">मारक एवं बाधकेश</span>
                    <strong className="text-xs sm:text-sm block mt-0.5">
                      मारक: {sa.marakaPlanetsHindi.join(', ')} • बाधकेश: {sa.badhakeshHindi}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
                    <span className="text-[10px] font-bold block opacity-80">अशुभ (पाप आधिपत्य)</span>
                    <strong className="text-xs sm:text-sm block mt-0.5">
                      {sa.ashubhaPlanetsHindi.join(', ') || '—'}
                    </strong>
                  </div>
                </div>

                <div className="max-w-[540px] mx-auto w-full p-0.5 sm:p-2 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8]">
                  <KundliChart
                    planets={d1VargaChart.planets}
                    ascendant={d1VargaChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {sa.planetClassifications.map(pc => (
                    <div
                      key={pc.planetId}
                      className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex items-center justify-between gap-2"
                    >
                      <div>
                        <strong className="text-[#163B39] block">
                          {pc.planetHindi} (स्वामित्व: भाव {pc.ownedHouses.join(', ')})
                        </strong>
                        <span className="text-[11px] text-[#4A6B68]">
                          स्थित: भाव {pc.placedHouse} ({pc.placedSignHindi})
                        </span>
                      </div>
                      <span className="font-bold text-[#0F766E]">{pc.functionalNatureHindi}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {!['varshaphal', 'prastar_ashtakavarga', 'bhavamadhya_drishti', 'maitri_chakra', 'ashubha_shubha'].includes(
            unavailableOption.key
          ) && (
            <p
              data-testid="paramparik-unavailable-message"
              className="text-sm sm:text-base font-bold text-[#0F766E] bg-[#F6FBF9] border border-[#CCFBF1] rounded-xl py-3 px-4 inline-block"
            >
              यह सुविधा जल्द उपलब्ध होगी
            </p>
          )}
        </div>
      ) : (
      <>
      {/* CATEGORY 1: लग्न (Focused Basic Kundli View + ViewPager) */}
      {activeTab === 'Charts' && (
        <div
          data-testid="kundli-category-panel-lagna"
          style={{ gap: `${Math.min(8, Math.max(5, activeConfig.componentStyles.spacing.spacingPx - 2))}px` }}
          className="flex flex-col min-w-0"
        >
          {/* SWIPEABLE CHART VIEWPAGER AREA (Nearly 100% width with 6–8px outer margin) */}
          <div
            data-testid="kundli-chart-viewpager"
            style={{
              order: Math.max(0, activeConfig.kundliLagnaSectionsOrder.indexOf('lagna_chart_viewpager')),
              borderRadius: `${activeConfig.componentStyles.charts.cornerRadiusPx}px`
            }}
            onTouchStart={e => {
              e.stopPropagation();
              const t = e.touches[0];
              if (t) handleChartSwipeStart(t.clientX, t.clientY);
            }}
            onTouchEnd={e => {
              e.stopPropagation();
              const t = e.changedTouches[0];
              if (t) handleChartSwipeEnd(t.clientX, t.clientY);
            }}
            onPointerDown={e => {
              if (e.pointerType === 'mouse') {
                handleChartSwipeStart(e.clientX, e.clientY);
              }
            }}
            onPointerUp={e => {
              if (e.pointerType === 'mouse') {
                handleChartSwipeEnd(e.clientX, e.clientY);
              }
            }}
            className="bg-white/80 backdrop-blur-xs border border-[#E2ECE8] shadow-xs px-[1px] py-1 sm:p-2.5 space-y-1 select-none"
          >
            {/* लग्न शीर्षक — चार्ट के ठीक ऊपर */}
            <div
              data-testid="kundli-chart-header"
              className="flex items-center justify-between gap-2 pb-0.5 border-b border-[#E2ECE8]/80 px-1.5 max-w-[540px] mx-auto w-full min-h-[24px]"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-xs sm:text-sm font-extrabold text-[#163B39] truncate flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0F766E] inline-block shrink-0" />
                  <span>
                    {displayedChart.isRotated
                      ? `अस्थायी लग्न (${displayedChart.rotatedSignHindi})`
                      : activeChartTab === 'paramparik'
                        ? 'पारंपरिक लग्न कुंडली'
                        : activeChartTab === 'lagna'
                          ? 'लग्न'
                          : sharePayload.chartLabel}
                  </span>
                </span>
                {displayedChart.isRotated && (
                  <button
                    type="button"
                    data-testid="kundli-reset-lagna-btn"
                    onClick={() => setTemporaryLagnaSignIndex(null)}
                    title="मूल कुंडली वापस लाएं"
                    aria-label="मूल कुंडली वापस लाएं"
                    className="px-2 py-0.5 sm:px-2.5 sm:py-0.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-black shadow-xs transition-all flex items-center justify-center cursor-pointer border border-[#0F766E]"
                  >
                    ִ ࣪𖤐
                  </button>
                )}
              </div>
              {(activeChartTab === 'paramparik' ||
                activeChartTab === 'lagna' ||
                activeChartTab === 'chandra') &&
                activeShaniGocharStatusLabel && (
                  <span
                    data-testid="kundli-chart-shani-status"
                    style={{ fontWeight: 800 }}
                    className="text-[10px] sm:text-[11px] leading-none font-extrabold text-[#163B39] shrink-0"
                  >
                    {activeShaniGocharStatusLabel}
                  </span>
                )}
            </div>
            {directCopyToast && (
              <div
                data-testid="kundli-direct-copy-toast"
                role="status"
                className="mx-auto my-1 max-w-lg px-3 py-1.5 rounded-xl bg-[#0F766E] text-white text-xs font-extrabold flex items-center justify-between gap-2 shadow-md animate-fade-in"
              >
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-[#FEF08A]" />
                  <span>{directCopyToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDirectCopyToast(null)}
                  className="p-1 hover:bg-white/20 rounded-lg text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Active Chart Content inside ViewPager — Full Width 1:1 on Screen */}
            <div
              style={{
                maxWidth: `${Math.round(540 * (activeConfig.componentStyles.charts.widthScale / 100))}px`
              }}
              className="mx-auto w-full"
            >
              <KundliChart
                planets={displayedChart.planets}
                ascendant={displayedChart.ascendant}
                chartTitle={activeSwipeChart.title}
                hideHeaderTitle={true}
                overlayMode={activeChartTab === 'lagna' && !displayedChart.isRotated ? 'natal-lagna' : 'standard'}
                ashtakavarga={activeChartTab === 'lagna' && !displayedChart.isRotated ? d1Ashtakavarga : undefined}
                houseActivations={
                  activeChartTab === 'lagna' && !displayedChart.isRotated && kpActiveHouses
                    ? kpActiveHouses.byHouseNumber
                    : undefined
                }
                showHouseActivation={activeChartTab === 'lagna' && showHouseActivationPercent}
                selectedHouseNumber={activeChartTab === 'lagna' ? selectedKpHouseNumber : null}
                onHouseClick={activeChartTab === 'paramparik' || activeChartTab === 'lagna' ? handleHouseClick : undefined}
              />
              {['navamsha', 'hora', 'drekkana', 'dashamsha'].includes(activeChartTab) && lagnaExtrasSetting.enabled && (
                <div data-testid="active-varga-extra-legend" className="mt-2 px-2 text-xs">
                  <p className="font-extrabold">अतिरिक्त बिंदु — वर्ग राशि का प्रदर्शन मात्र</p>
                  <p>{filterVisibleExtraBodies(displayedChart.planets, {
                    extraPlanetsVisible: lagnaExtrasSetting.outerPlanets,
                    upagrahasVisible: lagnaExtrasSetting.upagrahas
                  }).map(point => `${point.hindiName}: ${point.signHindiName}`).join(' · ')}</p>
                </div>
              )}
              {(activeChartTab === 'lagna' || activeChartTab === 'paramparik') && lagnaExtrasSetting.enabled && (
                <div data-testid="lagna-extras-legend" className="mt-1 text-[10px] leading-5 text-[#4A6B68] px-2">
                  <p>मुख्य सेटिंग से दृश्यता: {lagnaExtrasSetting.outerPlanets ? 'अरुण · वरुण · यम' : ''}{lagnaExtrasSetting.outerPlanets && lagnaExtrasSetting.upagrahas ? ' · ' : ''}{lagnaExtrasSetting.upagrahas ? 'गुलिक · मांदी' : ''}</p>
                  {lagnaExtras.warningsHindi.map(message => <p role="status" key={message}>{message}</p>)}
                  <details data-testid="lagna-extras-calculation-details" className="mt-2 rounded-lg border border-[#CBD5E1] p-2">
                    <summary className="cursor-pointer font-bold text-[#163B39]">अतिरिक्त ग्रह/उपग्रह के अंश एवं प्रयुक्त गणना-विधि देखें</summary>
                    <div className="mt-2 space-y-1" role="list">
                      {visibleLagnaExtras.map(point => (
                        <div role="listitem" key={point.id} className="rounded-md bg-white/80 px-2 py-1">
                          <span className="font-extrabold">{point.hindiName}: {point.signHindiName} {point.degFormatted}</span>
                          {' · '}भाव {point.house}
                          {point.extraGroup === 'outer' ? ` · ${point.outerMotionStatus === 'STATIONARY_UNCERTAIN' ? 'स्थिरगति — वक्री/मार्गी सीमा' : point.outerMotionStatus === 'RETROGRADE' ? 'वक्री' : 'मार्गी'}` : ''}
                          <div className="text-[#64748B]">{point.calculationBasisHindi}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              )}
            </div>

            {/* कुंडली के नीचे 5 कॉलम में 8 क्विक-टैब (Bottom Navigation शैली: 48–52px ऊँचाई, 5–6px गैप, 14–16px गोल कोने, 11–12px Semi-Bold) */}
            <div
              data-testid="d1-six-column-boxes"
              className="grid grid-cols-5 gap-[5px] sm:gap-[6px] max-w-[540px] mx-auto w-full px-1 pt-0.5 pb-0.5"
            >
              {D1_SIX_QUICK_BOXES.map(box => {
                const isBoxActive =
                  (box.key === 'd9' && activeChartTab === 'navamsha') ||
                  (box.key === 'indu_lagna' && activeChartTab === 'indu') ||
                  (box.key === 'arudha_lagna' && activeChartTab === 'arudha');
                return (
                  <button
                    key={box.key}
                    type="button"
                    data-testid={`d1-quick-box-${box.key}`}
                    onClick={() => {
                      setIsParamparikMenuOpen(false);
                      if (box.key === 'gochar') {
                        setUnavailableOption(null);
                        setActiveTab('Gochar');
                      } else if (box.key === 'd9') {
                        setUnavailableOption(null);
                        setActiveTab('Charts');
                        setActiveChartTab('navamsha');
                      } else if (box.key === 'shadbala') {
                        setUnavailableOption(null);
                        setActiveTab('Shadbala');
                      } else if (box.key === 'varshaphal') {
                        const varshaphalOpt = PARAMPARIK_22_OPTIONS.find(o => o.key === 'varshaphal');
                        if (varshaphalOpt) {
                          handleSelectParamparikOption(varshaphalOpt);
                        }
                      } else if (box.key === 'indu_lagna') {
                        setUnavailableOption(null);
                        setActiveTab('Charts');
                        setActiveChartTab('indu');
                      } else if (box.key === 'arudha_lagna') {
                        setUnavailableOption(null);
                        setActiveTab('Charts');
                        setActiveChartTab('arudha');
                      }
                    }}
                    className={`w-full h-[50px] min-h-[48px] max-h-[52px] px-1.5 py-1 !rounded-[15px] border text-[11.5px] sm:text-[12px] font-semibold text-center transition-all flex items-center justify-center leading-[1.15] shadow-2xs cursor-pointer ${
                      isBoxActive
                        ? 'bg-[#CCFBF1]/65 text-[#0F766E] border-[#0F766E]'
                        : 'bg-white hover:bg-[#F6FBF9] text-[#163B39] border-[#6B8A87] hover:border-[#0F766E]'
                    }`}
                  >
                    <span>{box.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="d1-quick-box-bhrigu_nandi_nadi"
                onClick={() => {
                  setIsParamparikMenuOpen(false);
                  setUnavailableOption(null);
                  setActiveTab('BhriguNandiNadi');
                }}
                className="w-full h-[50px] min-h-[48px] max-h-[52px] px-1.5 py-1 !rounded-[15px] border text-[11.5px] sm:text-[12px] font-semibold text-center transition-all flex items-center justify-center leading-[1.15] shadow-2xs cursor-pointer bg-white hover:bg-[#F6FBF9] text-[#163B39] border-[#6B8A87] hover:border-[#0F766E]"
              >
                <span>BNN</span>
              </button>
              <button
                type="button"
                data-testid="d1-quick-box-planets"
                onClick={() => {
                  setIsParamparikMenuOpen(false);
                  setUnavailableOption(null);
                  setActiveTab('Planets');
                }}
                className="w-full h-[50px] min-h-[48px] max-h-[52px] px-1.5 py-1 !rounded-[15px] border text-[11.5px] sm:text-[12px] font-semibold text-center transition-all flex items-center justify-center leading-[1.15] shadow-2xs cursor-pointer bg-white hover:bg-[#F6FBF9] text-[#163B39] border-[#6B8A87] hover:border-[#0F766E]"
              >
                <span>ग्रह</span>
              </button>
            </div>
          </div>
        </div>
      )}


      {/* TAB 2: ग्रह स्थिति (Detailed Planetary Status Screen) */}
      {activeTab === 'Planets' && (
        <div
          data-testid="d1-section-planets"
          className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs overflow-x-auto animate-fade-in space-y-2"
        >
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#0F766E]" />
                <span>ग्रह स्थिति एवं अवस्था-बल</span>
              </h4>
              {/* Sub-tab Navigation (40–44px height, 4–5px gap) */}
              <div className="flex items-center gap-1 p-0.5 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8]">
                <button
                  type="button"
                  data-testid="planets-subtab-table"
                  onClick={() => setPlanetsSubTab('table')}
                  className={`px-2.5 py-1.5 min-h-[40px] h-[40px] rounded-lg text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center ${
                    planetsSubTab === 'table'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'text-[#4A6B68] hover:text-[#163B39] hover:bg-white/60'
                  }`}
                >
                  स्पष्ट ग्रह तालिका
                </button>
                <button
                  type="button"
                  data-testid="planets-subtab-avastha"
                  onClick={() => setPlanetsSubTab('avastha')}
                  className={`px-2.5 py-1.5 min-h-[40px] h-[40px] rounded-lg text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                    planetsSubTab === 'avastha'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'text-[#4A6B68] hover:text-[#163B39] hover:bg-white/60'
                  }`}
                >
                  <Star className="w-3 h-3 text-[#C69C45] shrink-0" />
                  <span>ग्रह अवस्था व बल</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#0F766E]">
                लग्न: {chartData.ascendant.signHindiName} {chartData.ascendant.degFormatted}
              </span>
            </div>
          </div>

          {/* SUBTAB 1: स्पष्ट ग्रह तालिका (DMS Table) */}
          {planetsSubTab === 'table' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead>
                  <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                    <th className="py-2.5 px-3 font-bold">ग्रह</th>
                    <th className="py-2.5 px-3 font-bold">राशि</th>
                    <th className="py-2.5 px-3 font-bold">अंश-कला-विकला (DMS)</th>
                    <th className="py-2.5 px-3 font-bold">दैनिक गति (कला/विकला)</th>
                    <th className="py-2.5 px-3 font-bold">वक्री स्थिति</th>
                    <th className="py-2.5 px-3 font-bold">अस्त स्थिति</th>
                    <th className="py-2.5 px-3 font-bold">नक्षत्र (पद)</th>
                    <th className="py-2.5 px-3 font-bold">भाव / अवस्था</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2ECE8]">
                  {chartData.planets.map(p => {
                    const isLuminary = p.id === 'sun' || p.id === 'moon';
                    const isNode = p.id === 'rahu' || p.id === 'ketu';
                    return (
                      <tr key={p.id} className="hover:bg-[#F6FBF9]/80 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-[#163B39]">
                          <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-md bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
                              {p.id === 'saturn' ? 'श' : getVedicGrahaHindiName(p.id, p.hindiName).slice(0, 2)}
                            </span>
                            <span>{getVedicGrahaHindiName(p.id, p.hindiName)}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#163B39] font-bold">
                          {p.signHindiName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#0F766E] font-semibold">
                          {p.degFormatted}
                        </td>
                        <td className="py-2.5 px-3 text-[#163B39] font-semibold">
                          <span className="font-mono">{p.speedKalaVikala || formatSpeedKalaVikala(p.speed)}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          {isLuminary ? (
                            <span className="text-gray-500 text-[10px]">सदैव मार्गी</span>
                          ) : isNode ? (
                            <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded text-[10px] font-bold">
                              सदैव वक्री (छाया ग्रह)
                            </span>
                          ) : p.isRetrograde ? (
                            <span className="text-red-600 font-bold bg-red-50 px-1.5 py-0.5 rounded text-[10px]">
                              वक्री
                            </span>
                          ) : (
                            <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                              मार्गी
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {p.id === 'sun' ? (
                            <span className="text-gray-500 text-[10px]">तेजोमय (सूर्य)</span>
                          ) : isNode ? (
                            <span className="text-gray-500 text-[10px]">अस्त मुक्त</span>
                          ) : p.isCombust ? (
                            <span className="text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
                              अस्त ({p.angularDistanceToSun}° ≤ {p.combustionLimit}°)
                            </span>
                          ) : (
                            <span className="text-emerald-700 text-[10px] font-semibold">
                              उदित ({p.angularDistanceToSun !== undefined ? `${p.angularDistanceToSun}°` : 'मुक्त'})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#163B39]">
                          {p.nakshatraHindiName} (चरण {p.pada})
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#0F766E]">भाव {p.house}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              p.dignity === 'Exalted' ? 'bg-purple-100 text-purple-800' :
                              p.dignity === 'Own' || p.dignity === 'Moolatrikona' ? 'bg-emerald-100 text-emerald-800' :
                              p.dignity === 'Debilitated' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'
                            }`}>
                              {p.dignityHindi}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {visibleLagnaExtras.length > 0 && <section data-testid="planets-extra-visible-table" className="mt-3 border rounded-xl p-3">
                <h5 className="text-sm font-extrabold mb-2">अतिरिक्त ग्रह एवं उपग्रह (केवल प्रदर्शन)</h5>
                <div className="grid gap-2 text-xs">
                  {visibleLagnaExtras.map(point => <div key={point.id} className="flex flex-wrap gap-2 justify-between border-b pb-2">
                    <span className="font-extrabold">{point.hindiName}</span><span>{point.signHindiName} {point.degFormatted} · भाव {point.house}</span>
                    <span>{point.calculationBasisHindi}</span>
                  </div>)}
                </div>
              </section>}
            </div>
          )}

          {/* SUBTAB 2: ग्रह अवस्था व बल (Comprehensive Parashari Avasthas & Strengths) */}
          {planetsSubTab === 'avastha' && (() => {
            const activeResult: PlanetAvasthaAndBalaResult =
              planetaryAvasthasAndBala.find(r => r.planetId === selectedAvasthaPlanetId) ||
              planetaryAvasthasAndBala[0];

            return (
              <div data-testid="planets-avastha-dashboard" className="space-y-4">
                {/* 9-Planet Selection Strip */}
                <div>
                  <div className="text-[11px] font-bold text-[#4A6B68] mb-1.5 flex items-center justify-between">
                    <span>ग्रह चयन करें (नवग्रह):</span>
                    <span className="text-[#0F766E] font-semibold">
                      चयनित: {activeResult.nameHindi} ({activeResult.signHindi} · भाव {activeResult.house} · {activeResult.degFormatted})
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                    {planetaryAvasthasAndBala.map(item => {
                      const isSelected = item.planetId === selectedAvasthaPlanetId;
                      return (
                        <button
                          key={item.planetId}
                          type="button"
                          data-testid={`avastha-planet-select-${item.planetId}`}
                          onClick={() => setSelectedAvasthaPlanetId(item.planetId)}
                          className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                            isSelected
                              ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm ring-2 ring-[#0F766E]/20'
                              : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-emerald-50/50'
                          }`}
                        >
                          <span className="font-extrabold text-xs">{item.nameHindi}</span>
                          <span className={`text-[10px] truncate ${isSelected ? 'text-emerald-100' : 'text-[#4A6B68]'}`}>
                            {item.baladi.nameHindi} · {item.vimshopaka.shodashavarga.toFixed(1)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Planet Detailed Analysis Card */}
                <div className="bg-[#F6FBF9] rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] space-y-4">
                  {/* Title & Quick High-Level Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2.5">
                    <div>
                      <h5 className="font-extrabold text-[#163B39] text-base flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#0F766E] text-white text-xs font-black inline-flex items-center justify-center">
                          {activeResult.nameHindi.slice(0, 2)}
                        </span>
                        <span>{activeResult.nameHindi} ग्रह अवस्था एवं बल विश्लेषण</span>
                      </h5>
                      <span className="text-xs text-[#4A6B68]">
                        {activeResult.signHindi} राशि · {activeResult.degFormatted} · भाव {activeResult.house}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2ECE8] text-[11px] font-bold text-[#0F766E]">
                        विंशोपक: {activeResult.vimshopaka.shodashavarga}/20 ({activeResult.vimshopaka.gradeHindi})
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2ECE8] text-[11px] font-bold text-[#C69C45]">
                        इष्ट: {activeResult.ishtaKashta.ishtaPhala} | कष्ट: {activeResult.ishtaKashta.kashtaPhala}
                      </span>
                    </div>
                  </div>

                  {/* 1. पञ्चविध अवस्थाएं (5 Classical Avasthas Grid) */}
                  <div>
                    <h6 className="font-bold text-[#163B39] text-xs mb-2 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>पञ्चविध अवस्थाएं (बालादि, जाग्रतादि, दीप्तादि, लज्जितादि, शयनादि)</span>
                    </h6>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      {/* 1. बालादि अवस्था */}
                      <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] shadow-2xs space-y-1">
                        <span className="text-[10px] font-bold text-[#4A6B68] uppercase tracking-wider block">
                          1. बालादि अवस्था
                        </span>
                        <div className="flex items-center justify-between">
                          <strong className="text-sm font-black text-[#0F766E]">
                            {activeResult.baladi.nameHindi}
                          </strong>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                            {activeResult.baladi.resultPercentage}% फल
                          </span>
                        </div>
                        <p className="text-[11px] text-[#163B39] leading-tight">
                          {activeResult.baladi.resultHindi}
                        </p>
                        <span className="text-[10px] text-[#4A6B68] block pt-1 border-t border-gray-100">
                          {activeResult.baladi.isOddSign ? 'विषम राशि' : 'सम राशि'} ({activeResult.baladi.degreeInSign.toFixed(2)}°)
                        </span>
                      </div>

                      {/* 2. जाग्रतादि अवस्था */}
                      <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] shadow-2xs space-y-1">
                        <span className="text-[10px] font-bold text-[#4A6B68] uppercase tracking-wider block">
                          2. जाग्रतादि अवस्था
                        </span>
                        <div className="flex items-center justify-between">
                          <strong className="text-sm font-black text-[#0F766E]">
                            {activeResult.jagradadi.nameHindi}
                          </strong>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            activeResult.jagradadi.resultPercentage === 100
                              ? 'bg-emerald-50 text-emerald-800'
                              : activeResult.jagradadi.resultPercentage === 50
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-red-50 text-red-800'
                          }`}>
                            {activeResult.jagradadi.resultPercentage}%
                          </span>
                        </div>
                        <p className="text-[11px] text-[#163B39] leading-tight">
                          {activeResult.jagradadi.meaningHindi}
                        </p>
                        <span className="text-[10px] text-[#4A6B68] block pt-1 border-t border-gray-100">
                          {activeResult.jagradadi.resultHindi}
                        </span>
                      </div>

                      {/* 3. दीप्तादि अवस्था */}
                      <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] shadow-2xs space-y-1">
                        <span className="text-[10px] font-bold text-[#4A6B68] uppercase tracking-wider block">
                          3. दीप्तादि अवस्था
                        </span>
                        <div className="flex items-center justify-between">
                          <strong className="text-sm font-black text-[#0F766E]">
                            {activeResult.deeptadi.nameHindi}
                          </strong>
                          <span className="text-[10px] font-semibold text-[#4A6B68]">
                            {activeResult.deeptadi.meaningHindi}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#163B39] leading-tight">
                          {activeResult.deeptadi.resultHindi}
                        </p>
                        <span className="text-[10px] text-[#4A6B68] block pt-1 border-t border-gray-100">
                          दीप्तादि 9 पाराशरी स्थितियां
                        </span>
                      </div>

                      {/* 4. लज्जितादि अवस्था */}
                      <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] shadow-2xs space-y-1">
                        <span className="text-[10px] font-bold text-[#4A6B68] uppercase tracking-wider block">
                          4. लज्जितादि अवस्था
                        </span>
                        <div className="flex items-center justify-between">
                          <strong className="text-sm font-black text-[#0F766E]">
                            {activeResult.lajjitadi.nameHindi}
                          </strong>
                          <span className="text-[10px] font-semibold text-[#4A6B68]">
                            {activeResult.lajjitadi.meaningHindi}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#163B39] leading-tight">
                          {activeResult.lajjitadi.resultHindi}
                        </p>
                        <span className="text-[10px] text-[#4A6B68] block pt-1 border-t border-gray-100">
                          बी.पी.एच.एस. अध्याय 45 नियम
                        </span>
                      </div>

                      {/* 5. शयनादि अवस्था */}
                      <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] shadow-2xs space-y-1">
                        <span className="text-[10px] font-bold text-[#4A6B68] uppercase tracking-wider block">
                          5. शयनादि अवस्था
                        </span>
                        <div className="flex items-center justify-between">
                          <strong className="text-sm font-black text-[#0F766E]">
                            {activeResult.shayanadi.nameHindi}
                          </strong>
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 text-[10px] font-bold">
                            #{activeResult.shayanadi.number}/12
                          </span>
                        </div>
                        <p className="text-[11px] text-[#163B39] leading-tight">
                          {activeResult.shayanadi.meaningHindi}
                        </p>
                        <span className="text-[10px] text-[#4A6B68] block pt-1 border-t border-gray-100">
                          {activeResult.shayanadi.resultHindi}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. विंशोपक बल एवं इष्ट-कष्ट फल (Two side-by-side metric cards) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* विंशोपक बल कार्ड */}
                    <div className="bg-white rounded-xl p-3.5 border border-[#E2ECE8] shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2">
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                          <h6 className="font-extrabold text-[#163B39] text-xs sm:text-sm">
                            विंशोपक बल (Vimshopaka Bala - 20 अंक प्रणाली)
                          </h6>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          activeResult.vimshopaka.gradeHindi === 'अति उत्तम'
                            ? 'bg-purple-100 text-purple-900 border border-purple-200'
                            : activeResult.vimshopaka.gradeHindi === 'उत्तम'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            : activeResult.vimshopaka.gradeHindi === 'मध्यम'
                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                            : 'bg-red-100 text-red-900 border border-red-200'
                        }`}>
                          {activeResult.vimshopaka.gradeHindi} ({activeResult.vimshopaka.shodashavarga}/20)
                        </span>
                      </div>

                      <div className="space-y-2">
                        {/* Shadvarga */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#4A6B68] font-bold">षड्वर्ग (6 वर्ग):</span>
                            <span className="font-mono font-bold text-[#163B39]">{activeResult.vimshopaka.shadvarga} / 20</span>
                          </div>
                          <div className="w-full bg-[#E2ECE8] rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#0F766E] h-1.5 rounded-full"
                              style={{ width: `${Math.min(100, (activeResult.vimshopaka.shadvarga / 20) * 100)}%` }}
                            />
                          </div>
                        </div>

                        {/* Saptavarga */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#4A6B68] font-bold">सप्तवर्ग (7 वर्ग):</span>
                            <span className="font-mono font-bold text-[#163B39]">{activeResult.vimshopaka.saptavarga} / 20</span>
                          </div>
                          <div className="w-full bg-[#E2ECE8] rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#0F766E] h-1.5 rounded-full"
                              style={{ width: `${Math.min(100, (activeResult.vimshopaka.saptavarga / 20) * 100)}%` }}
                            />
                          </div>
                        </div>

                        {/* Dashavarga */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#4A6B68] font-bold">दशवर्ग (10 वर्ग):</span>
                            <span className="font-mono font-bold text-[#163B39]">{activeResult.vimshopaka.dashavarga} / 20</span>
                          </div>
                          <div className="w-full bg-[#E2ECE8] rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#0F766E] h-1.5 rounded-full"
                              style={{ width: `${Math.min(100, (activeResult.vimshopaka.dashavarga / 20) * 100)}%` }}
                            />
                          </div>
                        </div>

                        {/* Shodashavarga (Master) */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#0F766E] font-black">षोडशवर्ग (16 वर्ग - मुख्य मान):</span>
                            <span className="font-mono font-black text-[#0F766E]">{activeResult.vimshopaka.shodashavarga} / 20</span>
                          </div>
                          <div className="w-full bg-[#E2ECE8] rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-[#C69C45] h-2 rounded-full"
                              style={{ width: `${Math.min(100, (activeResult.vimshopaka.shodashavarga / 20) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      
                    </div>

                    {/* इष्ट फल एवं कष्ट फल कार्ड */}
                    <div className="bg-white rounded-xl p-3.5 border border-[#E2ECE8] shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2">
                        <div className="flex items-center gap-1.5">
                          <Activity className="w-4 h-4 text-[#C69C45]" />
                          <h6 className="font-extrabold text-[#163B39] text-xs sm:text-sm">
                            इष्ट फल एवं कष्ट फल (Ishta-Kashta Phala)
                          </h6>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          activeResult.ishtaKashta.dominanceHindi.includes('इष्ट फल प्रधान')
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            : activeResult.ishtaKashta.dominanceHindi.includes('कष्ट फल प्रधान')
                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                            : 'bg-blue-100 text-blue-900 border border-blue-200'
                        }`}>
                          {activeResult.ishtaKashta.dominanceHindi}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {/* Dual Progress Bars: Ishta vs Kashta */}
                        <div className="grid grid-cols-2 gap-2 text-center">
                          <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-200">
                            <span className="text-[10px] font-bold text-emerald-800 block">इष्ट फल (शुभ शक्ति)</span>
                            <strong className="text-base font-black text-emerald-900">
                              {activeResult.ishtaKashta.ishtaPhala} <span className="text-[11px] font-normal text-emerald-700">/ 60</span>
                            </strong>
                          </div>
                          <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200">
                            <span className="text-[10px] font-bold text-amber-800 block">कष्ट फल (प्रतिकूलता)</span>
                            <strong className="text-base font-black text-amber-900">
                              {activeResult.ishtaKashta.kashtaPhala} <span className="text-[11px] font-normal text-amber-700">/ 60</span>
                            </strong>
                          </div>
                        </div>

                        {/* Supporting Sub-balas: Uchcha Bala & Cheshta Bala */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between p-1.5 rounded-lg bg-[#F6FBF9] border border-[#E2ECE8]">
                            <span className="text-[#4A6B68]">उच्च बल:</span>
                            <span className="font-mono font-bold text-[#163B39]">{activeResult.ishtaKashta.uchchaBala} / 60</span>
                          </div>
                          <div className="flex justify-between p-1.5 rounded-lg bg-[#F6FBF9] border border-[#E2ECE8]">
                            <span className="text-[#4A6B68]">चेष्टा बल:</span>
                            <span className="font-mono font-bold text-[#163B39]">{activeResult.ishtaKashta.cheshtaBala} / 60</span>
                          </div>
                        </div>

                        <p className="text-[10px] text-[#4A6B68] pt-1">
                          बृहत्पाराशर होराशास्त्र अनुसार इष्ट फल = √(उच्चबल × चेष्टाबल) तथा कष्ट फल = √((60 - उच्चबल) × (60 - चेष्टाबल))।
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. सम्पूर्ण 9 ग्रहों की तुलनात्मक तालिका (Full 9-Planet Comparative Matrix) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h6 className="font-extrabold text-[#163B39] text-xs flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>नवग्रह सम्पूर्ण अवस्था व बल तुलनात्मक चक्र (सभी 9 ग्रह)</span>
                    </h6>
                    <span className="text-[11px] text-[#4A6B68]">किसी भी ग्रह पर क्लिक कर विस्तृत फल देखें</span>
                  </div>

                  <div className="overflow-x-auto border border-[#E2ECE8] rounded-xl bg-white shadow-2xs">
                    <table className="w-full text-left text-xs min-w-[820px]">
                      <thead>
                        <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                          <th className="py-2 px-2.5 font-bold">ग्रह</th>
                          <th className="py-2 px-2.5 font-bold">राशि व भाव</th>
                          <th className="py-2 px-2.5 font-bold">बालादि</th>
                          <th className="py-2 px-2.5 font-bold">जाग्रतादि</th>
                          <th className="py-2 px-2.5 font-bold">दीप्तादि</th>
                          <th className="py-2 px-2.5 font-bold">लज्जितादि</th>
                          <th className="py-2 px-2.5 font-bold">शयनादि</th>
                          <th className="py-2 px-2.5 font-bold">विंशोपक बल</th>
                          <th className="py-2 px-2.5 font-bold">इष्ट / कष्ट फल</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2ECE8]">
                        {planetaryAvasthasAndBala.map(item => {
                          const isRowSelected = item.planetId === selectedAvasthaPlanetId;
                          return (
                            <tr
                              key={item.planetId}
                              onClick={() => setSelectedAvasthaPlanetId(item.planetId)}
                              className={`cursor-pointer transition-colors ${
                                isRowSelected
                                  ? 'bg-emerald-50/70 font-semibold'
                                  : 'hover:bg-[#F6FBF9]'
                              }`}
                            >
                              <td className="py-2 px-2.5">
                                <div className="flex items-center gap-1.5">
                                  <span className={`w-5 h-5 rounded text-[10px] font-black inline-flex items-center justify-center ${
                                    isRowSelected ? 'bg-[#0F766E] text-white' : 'bg-[#E2ECE8] text-[#163B39]'
                                  }`}>
                                    {item.nameHindi.slice(0, 2)}
                                  </span>
                                  <span className="font-bold text-[#163B39]">{item.nameHindi}</span>
                                </div>
                              </td>
                              <td className="py-2 px-2.5 text-[#163B39]">
                                {item.signHindi} (भाव {item.house})
                              </td>
                              <td className="py-2 px-2.5">
                                <span className="font-bold text-[#0F766E]">{item.baladi.nameHindi}</span>
                                <span className="text-[10px] text-[#4A6B68] block">({item.baladi.resultPercentage}%)</span>
                              </td>
                              <td className="py-2 px-2.5">
                                <span className="font-bold text-[#163B39]">{item.jagradadi.nameHindi}</span>
                                <span className="text-[10px] text-[#4A6B68] block">({item.jagradadi.resultPercentage}%)</span>
                              </td>
                              <td className="py-2 px-2.5">
                                <span className="font-semibold text-[#C69C45]">{item.deeptadi.nameHindi}</span>
                              </td>
                              <td className="py-2 px-2.5 text-[#163B39]">
                                {item.lajjitadi.nameHindi}
                              </td>
                              <td className="py-2 px-2.5 text-[#163B39]">
                                <span className="font-medium">{item.shayanadi.nameHindi}</span>
                                <span className="text-[10px] text-[#4A6B68] block">(#{item.shayanadi.number})</span>
                              </td>
                              <td className="py-2 px-2.5">
                                <span className="font-mono font-bold text-[#0F766E]">
                                  {item.vimshopaka.shodashavarga.toFixed(2)}
                                </span>
                                <span className="text-[10px] text-[#4A6B68] block">
                                  {item.vimshopaka.gradeHindi}
                                </span>
                              </td>
                              <td className="py-2 px-2.5">
                                <span className="font-mono text-emerald-800 font-bold">{item.ishtaKashta.ishtaPhala}</span>
                                <span className="text-gray-400 mx-1">/</span>
                                <span className="font-mono text-amber-800 font-bold">{item.ishtaKashta.kashtaPhala}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 3: दशा (Hierarchical Vimshottari Dasha + Yogini Dasha) */}
      {activeTab === 'Dasha' && (() => {
        const currentDashaLevel = Math.min(5, dashaSelectedPath.length + 1) as 1 | 2 | 3 | 4 | 5;
        const currentLevelMeta = VIMSHOTTARI_HIERARCHY_LEVELS[currentDashaLevel - 1];
        const nextLevelMeta = currentDashaLevel < 5 ? VIMSHOTTARI_HIERARCHY_LEVELS[currentDashaLevel] : null;
        const maxSupportedLevel = activeDashaSystem === 'Vimshottari' ? 5 : 3;
        const birthDashaPlanetChain = getBirthDashaPlanetChain(
          activeDashaSystem === 'Vimshottari' ? dashaData : yoginiDashaData, parsedDate
        );

        const currentLevelPeriods: DashaPeriod[] =
          dashaSelectedPath.length === 0
            ? (activeDashaSystem === 'Vimshottari' ? dashaData : yoginiDashaData)
            : activeDashaSystem === 'Vimshottari'
              ? computeVimshottariSubPeriods(
                  dashaSelectedPath[dashaSelectedPath.length - 1],
                  dashaSelectedPath.slice(0, -1),
                  parsedDate,
                  { timezoneId: selectedCity.timezoneId, utcOffset: selectedCity.timezone }
                )
              : computeYoginiSubPeriods(
                  dashaSelectedPath[dashaSelectedPath.length - 1],
                  dashaSelectedPath.slice(0, -1),
                  parsedDate
                );

        const handleSelectDashaPeriod = (period: DashaPeriod) => {
          if (currentDashaLevel >= maxSupportedLevel) return;
          setDashaSelectedPath(prev => [...prev, period]);
        };

        const handleDashaStepBack = () => {
          setDashaSelectedPath(prev => prev.slice(0, -1));
        };

        const handleDashaJumpToLevel = (targetLevel: number) => {
          if (targetLevel <= 1) {
            setDashaSelectedPath([]);
          } else {
            setDashaSelectedPath(prev => prev.slice(0, targetLevel - 1));
          }
        };

        return (
          <div
            data-testid="d1-section-dasha"
            className="bg-white rounded-xl p-1 sm:p-1.5 border border-[#E2ECE8] space-y-1 animate-fade-in"
          >
            {/* Ultra-Compact Single-Row Top Bar: Title + Sub-Tab Selector (विंशोत्तरी / योगिनी) */}
            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#E2ECE8] pb-1">
              <h4
                data-testid="dasha-current-level-label"
                title="जन्मकालीन महादशा / अंतर्दशा / प्रत्यंतरदशा"
                aria-label={`जन्मकालीन दशा-ग्रह: ${birthDashaPlanetChain}`}
                className="font-extrabold text-[#163B39] text-xs sm:text-sm flex items-center gap-1 shrink-0 border border-[#A67C31] rounded-md px-2 py-1"
              >
                <Clock className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span data-testid="dasha-birth-planet-chain">{birthDashaPlanetChain}</span>
              </h4>

              {/* Compact Auto-Adjustable Dasha Sub-Tab Selector */}
              <div
                data-testid="dasha-subtab-grid"
                className="grid grid-cols-2 gap-1 flex-1 min-w-[182px] max-w-[236px]"
              >
                <button
                  type="button"
                  data-testid="dasha-switch-vimshottari"
                  onClick={() => {
                    setActiveDashaSystem('Vimshottari');
                    setDashaSelectedPath([]);
                    setDashaChartMode(null);
                  }}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold text-center transition-colors flex items-center justify-center min-h-[44px] h-auto leading-tight cursor-pointer ${
                    activeDashaSystem === 'Vimshottari'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                  }`}
                >
                  विंशोत्तरी दशा
                </button>
                <button
                  type="button"
                  data-testid="dasha-switch-yogini"
                  onClick={() => {
                    setActiveDashaSystem('Yogini');
                    setDashaSelectedPath([]);
                    setDashaChartMode(null);
                  }}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold text-center transition-colors flex items-center justify-center min-h-[44px] h-auto leading-tight cursor-pointer ${
                    activeDashaSystem === 'Yogini'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                  }`}
                >
                  योगिनी दशा
                </button>
              </div>
            </div>

            {/* Highlighted Active Dasha Summary Banner (Light Green BG + Thin Green Border + Bold Dates) */}
            {activeDashaSystem === 'Vimshottari' ? (
              <div
                data-testid="dasha-active-summary-banner"
                className="bg-[#ECFDF5] px-2 py-0.5 rounded-md border border-[#10B981] text-[11px] leading-snug flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 h-auto"
              >
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                  <span className="text-[#065F46] font-extrabold text-[10.5px]">सक्रिय दशा:</span>
                  <strong data-testid="dasha-active-mahadasha" className="jgb-dasha-maha-emphasis inline-flex items-center rounded-md border-2 px-2 py-1 text-[11px] font-extrabold">
                    {currentVimshottariMaha.hindiLord} <span className="ml-1 text-[9px]">महा</span>
                  </strong>
                  <strong data-testid="dasha-active-antardasha" className="jgb-dasha-antar-emphasis inline-flex items-center rounded-md border-2 px-2 py-1 text-[11px] font-extrabold">
                    {currentVimshottariAntar?.hindiLord || '—'} <span className="ml-1 text-[9px]">अंतर</span>
                  </strong>
                </div>
                <span
                  style={{ fontWeight: 800 }}
                  className="font-mono text-[10.5px] sm:text-[11px] font-extrabold text-[#065F46] tabular-nums"
                >
                  {currentVimshottariAntar?.startFormatted} – {currentVimshottariAntar?.endFormatted}
                </span>
              </div>
            ) : (
              <div
                data-testid="dasha-active-summary-banner"
                className="bg-[#ECFDF5] px-2 py-0.5 rounded-md border border-[#10B981] text-[11px] leading-snug flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 h-auto"
              >
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                  <span className="text-[#065F46] font-extrabold text-[10.5px]">सक्रिय योगिनी दशा:</span>
                  <strong data-testid="dasha-active-mahadasha" className="jgb-dasha-maha-emphasis inline-flex items-center rounded-md border-2 px-2 py-1 text-[11px] font-extrabold">
                    {currentYoginiMaha.hindiLord} <span className="ml-1 text-[9px]">महा</span>
                  </strong>
                  <strong data-testid="dasha-active-antardasha" className="jgb-dasha-antar-emphasis inline-flex items-center rounded-md border-2 px-2 py-1 text-[11px] font-extrabold">
                    {currentYoginiAntar?.hindiLord || '—'} <span className="ml-1 text-[9px]">अंतर</span>
                  </strong>
                </div>
                <span
                  style={{ fontWeight: 800 }}
                  className="font-mono text-[10.5px] sm:text-[11px] font-extrabold text-[#065F46] tabular-nums"
                >
                  {currentYoginiAntar?.startFormatted} – {currentYoginiAntar?.endFormatted}
                </span>
              </div>
            )}

            {/* Auto-Adjustable Responsive Grid: Full-Width 1:1 Kundli Chart + Ultra-Compact Dasha List */}
            <div
              data-testid="dasha-auto-adjustable-layout"
              className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-start"
            >
              {/* दशा और जन्म लग्न: chart is intentionally hidden until the user selects a mode. */}
              <div
                data-testid="dasha-kundli-chart-section"
                className={`${dashaChartMode === null ? 'md:col-span-12' : 'md:col-span-5'} p-0.5 sm:p-1 rounded-lg bg-[#F6FBF9] space-y-0.5 w-full`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1 px-1 py-0.5 text-[11px]">
                  {dashaChartMode !== null && (
                    <strong className="font-extrabold text-[#163B39]">
                      {dashaChartMode === 'dashanath'
                        ? 'दशा लग्न कुंडली'
                        : `जन्म लग्न (${chartData.ascendant.signHindiName})`}
                    </strong>
                  )}
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-md border border-[#E2ECE8] ml-auto">
                    <button
                      type="button"
                      data-testid="dasha-chart-mode-dashanath"
                      aria-pressed={dashaChartMode === 'dashanath'}
                      onClick={() => setDashaChartMode(prev => prev === 'dashanath' ? null : 'dashanath')}
                      className={`px-2 py-1 min-h-[44px] h-auto rounded-md border border-[#A67C31] text-[11px] font-extrabold transition-colors cursor-pointer ${
                        dashaChartMode === 'dashanath'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      दशा लग्न
                    </button>
                    <button
                      type="button"
                      data-testid="dasha-chart-mode-lagna"
                      aria-pressed={dashaChartMode === 'lagna'}
                      onClick={() => setDashaChartMode(prev => prev === 'lagna' ? null : 'lagna')}
                      className={`px-2 py-1 min-h-[44px] h-auto rounded-md border border-[#A67C31] text-[11px] font-extrabold transition-colors cursor-pointer ${
                        dashaChartMode === 'lagna'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      जन्म लग्न
                    </button>
                  </div>
                </div>
                {dashaChartMode !== null && (() => {
                  const focusPeriod = dashaSelectedPath.length > 0
                    ? dashaSelectedPath[dashaSelectedPath.length - 1]
                    : activeDashaSystem === 'Yogini' ? currentYoginiMaha : currentVimshottariMaha;
                  // Yogini periods name a Yogini (Mangala etc.), whose planetLord is the actual chart lord.
                  const focusPlanetLord = focusPeriod.planetLord || focusPeriod.lord;
                  const dashaLordPlanet = chartData.planets.find(
                    p => p.name.toLowerCase() === focusPlanetLord.toLowerCase()
                  ) || moon;
                  const activeDashaChart = dashaChartMode === 'dashanath'
                    ? recenterChartToSign(
                        chartData.planets,
                        chartData.ascendant,
                        dashaLordPlanet.signIndex,
                        dashaLordPlanet.degFormatted
                      )
                    : { planets: chartData.planets, ascendant: chartData.ascendant };

                  return (
                    <div
                      data-testid="dasha-kundli-chart-wrapper"
                      className="w-full aspect-square mx-auto"
                    >
                      <KundliChart
                        planets={activeDashaChart.planets}
                        ascendant={activeDashaChart.ascendant}
                        hideHeaderTitle={true}
                        svgClassName="!w-full !h-full !min-h-0 !max-h-none !max-w-none aspect-square"
                      />
                    </div>
                  );
                })()}
              </div>

              {/* Compact Horizontal Scrollable Breadcrumb + Auto-Adjustable Dasha List */}
              <div className={`${dashaChartMode === null ? 'md:col-span-12' : 'md:col-span-7'} space-y-1 w-full min-w-0`}>
                {/* Horizontal Scrollable Breadcrumb: महादशा → अंतर्दशा → प्रत्यंतरदशा → सूक्ष्मदशा */}
                <div
                  data-testid="dasha-hierarchy-nav"
                  className="flex items-center gap-1 px-1 py-1 rounded-md border border-[#E2ECE8] text-[11px] w-full min-w-0"
                >
                  <div
                    data-testid="dasha-breadcrumb-scroll"
                    className="jgb-dasha-swipe-tabs flex items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap min-w-0 flex-1 py-1 pr-4"
                  >
                    <button
                      type="button"
                      data-testid="dasha-breadcrumb-level-1"
                      aria-current={currentDashaLevel === 1 ? 'step' : undefined}
                      onClick={() => handleDashaJumpToLevel(1)}
                      className={`px-2 py-1 min-h-[44px] h-auto rounded-md border-2 font-extrabold text-[11px] shrink-0 cursor-pointer ${
                        currentDashaLevel === 1
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-white border border-[#E2ECE8] text-[#163B39] hover:border-[#0F766E]'
                      }`}
                    >
                      महादशा
                    </button>
                    {dashaSelectedPath.map((selectedPeriod, idx) => {
                      const lvl = idx + 2;
                      const meta = VIMSHOTTARI_HIERARCHY_LEVELS[lvl - 1];
                      const isActiveLevel = currentDashaLevel === lvl;
                      return (
                        <React.Fragment key={`${selectedPeriod.lord}-${lvl}`}>
                          <ChevronRight className="w-3 h-3 text-[#4A6B68] shrink-0" />
                          <button
                            type="button"
                            data-testid={`dasha-breadcrumb-level-${lvl}`}
                            aria-current={isActiveLevel ? 'step' : undefined}
                            onClick={() => handleDashaJumpToLevel(lvl)}
                            className={`px-2 py-1 min-h-[44px] h-auto rounded-md border-2 font-extrabold text-[11px] shrink-0 cursor-pointer ${
                              isActiveLevel
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-white border border-[#E2ECE8] text-[#163B39] hover:border-[#0F766E]'
                            }`}
                          >
                            {selectedPeriod.hindiLord.split(' ')[0]} • {meta.hindiTitle}
                          </button>
                        </React.Fragment>
                      );
                    })}
                    {/* Show remaining hierarchy steps in the horizontal breadcrumb so महादशा → अंतर्दशा → प्रत्यंतरदशा → सूक्ष्मदशा is always clear */}
                    {VIMSHOTTARI_HIERARCHY_LEVELS.slice(currentDashaLevel, Math.min(4, maxSupportedLevel)).map(meta => (
                      <React.Fragment key={`upcoming-${meta.level}`}>
                        <ChevronRight className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        <span className="px-2 py-1 min-h-[44px] inline-flex items-center rounded-md border border-[#94A3B8] text-[10px] font-bold text-[#64748B] shrink-0">
                          {meta.hindiTitle}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  {dashaSelectedPath.length > 0 && (
                    <button
                      type="button"
                      data-testid="dasha-level-back-btn"
                      onClick={handleDashaStepBack}
                      className="px-2 py-1 min-h-[44px] h-auto rounded-md border-2 border-[#0F766E] text-[#0F766E] font-extrabold text-[11px] transition-all shrink-0 cursor-pointer"
                    >
                      ऊपरी दशा स्तर
                    </button>
                  )}
                </div>

                {/* Auto-Adjustable Compact Dasha List (h-auto, 1-2 lines on small screens, Light Green Active Highlight) */}
                <div
                  data-testid="dasha-active-level-list"
                  data-level={currentDashaLevel}
                  data-level-key={currentLevelMeta.key}
                  className="space-y-1"
                >
                  {currentLevelPeriods.map((period, pIdx) => {
                    const isClickable = currentDashaLevel < maxSupportedLevel;
                    const lordChainHindi = [
                      ...dashaSelectedPath.map(p => p.hindiLord.split(' ')[0]),
                      period.hindiLord
                    ].join(' → ');

                    return (
                      <button
                        key={`${period.lord}-${pIdx}`}
                        type="button"
                        data-testid={`dasha-period-row-${pIdx}`}
                        data-level={currentDashaLevel}
                        data-lord={period.lord}
                        data-current={period.isCurrent ? 'true' : undefined}
                        data-current-type={period.isCurrent ? (currentDashaLevel === 1 ? 'mahadasha' : currentDashaLevel === 2 ? 'antardasha' : 'subperiod') : undefined}
                        aria-label={`${lordChainHindi}${period.isCurrent ? ' — सक्रिय ' + currentLevelMeta.hindiTitle : ''}: ${period.startFormatted} से ${period.endFormatted}`}
                        disabled={!isClickable}
                        onClick={() => handleSelectDashaPeriod(period)}
                        className={`w-full text-left px-2 py-1.5 h-auto min-h-[44px] rounded-md border transition-all flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0 ${
                          period.isCurrent
                            ? 'jgb-dasha-active-period border-2 font-extrabold'
                            : 'border-[#9B8870] hover:border-[#0F766E]'
                        } ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {period.isCurrent && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                          )}
                          <strong
                            style={{ fontWeight: 800 }}
                            className="text-[11.5px] sm:text-xs font-extrabold text-[#163B39] break-words"
                          >
                            {lordChainHindi}
                          </strong>
                          {period.isCurrent && (
                            <span
                              data-testid="dasha-active-period-badge"
                              className="px-1.5 py-0.2 rounded bg-[#10B981] text-white text-[9.5px] font-extrabold leading-tight shrink-0"
                            >
                              सक्रिय
                            </span>
                          )}
                          <span
                            data-testid={`dasha-period-duration-${pIdx}`}
                            style={{ fontWeight: 800 }}
                            className="px-1.5 py-0.2 rounded bg-white/90 border border-[#E2ECE8] text-[10px] sm:text-[10.5px] font-extrabold text-[#0F766E] tabular-nums shrink-0"
                          >
                            {formatDashaDurationLabel(period.years, currentDashaLevel)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] ml-auto shrink-0">
                          <span
                            data-testid={`dasha-period-dates-${pIdx}`}
                            style={{ fontWeight: 800 }}
                            className="font-mono font-extrabold text-[#163B39] tabular-nums"
                          >
                            {period.startFormatted} – {period.endFormatted}
                          </span>
                          {isClickable && nextLevelMeta && (
                            <span className="inline-flex min-w-[32px] min-h-[32px] items-center justify-center gap-0.5 px-1 py-0.5 rounded-md border border-[#9B8870] text-[10px] font-extrabold text-[#0F766E]">
                              <span className="hidden sm:inline">{nextLevelMeta.hindiTitle}</span>
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 4: गोचर (Authoritative Planetary Transit Engine View) */}
      {activeTab === 'Gochar' && !gocharChartData && (
        <div data-testid="gochar-invalid-time-warning" role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-950">
          <strong>गोचर समय अमान्य या अस्पष्ट है।</strong>
          <p>कृपया {selectedCity.timezoneId || 'चुने हुए समय-क्षेत्र'} के अनुसार तिथि और समय ठीक करें। अनुमानित 2026 का परिणाम नहीं दिखाया जा रहा है।</p>
          <div className="flex flex-wrap gap-2">
            <input type="date" aria-label="गोचर तिथि सुधारें" value={gocharDate} onChange={e => setGocharDate(e.target.value)} className="px-2 py-1 bg-white rounded-lg border border-amber-300" />
            <input type="time" aria-label="गोचर समय सुधारें" value={gocharTime} onChange={e => setGocharTime(e.target.value)} className="px-2 py-1 bg-white rounded-lg border border-amber-300" />
          </div>
        </div>
      )}
      {activeTab === 'Gochar' && gocharChartData && (
        <div
          data-testid="d1-section-gochar"
          className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <Orbit className="w-4 h-4 text-[#0F766E]" />
              <span>ग्रह गोचर</span>
            </h4>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <input
                type="date"
                aria-label="गोचर तिथि"
                value={gocharDate}
                onChange={e => setGocharDate(e.target.value)}
                className="px-2 py-1 bg-[#F6FBF9] border border-[#E2ECE8] rounded-lg font-semibold text-[#163B39]"
              />
              <input
                type="time"
                aria-label="गोचर समय"
                value={gocharTime}
                onChange={e => setGocharTime(e.target.value)}
                className="px-2 py-1 bg-[#F6FBF9] border border-[#E2ECE8] rounded-lg font-semibold text-[#163B39]"
              />
            </div>
          </div>

          {/* 8-Sub-Tab Selector (40–44px height, 4–5px gap, full Hindi labels) */}
          <div
            data-testid="gochar-subtab-grid"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-[5px]"
          >
            {([
              { key: 'all', label: 'गोचर तालिका' },
              { key: 'chart', label: 'गोचर कुंडली' },
              { key: 'sadesati', label: 'साढ़ेसाती व गुरु' },
              { key: 'sarvatobhadra', label: 'सर्वतोभद्र चक्र' },
              { key: 'nakshatra_vedha', label: 'नक्षत्र वेध विश्लेषण' },
              { key: 'shubha_ashubha_vedha', label: 'शुभ-अशुभ वेध' },
              { key: 'tarabala', label: 'ताराबल चक्र' },
              { key: 'special_chakra', label: 'विशेष ज्योतिषीय चक्र' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`gochar-subtab-${st.key}`}
                onClick={() => setGocharSubTab(st.key)}
                className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  gocharSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {gocharSubTab === 'special_chakra' && <DeferredKundliPanel><SpecialChakraView planets={chartData.planets} ascendantSign={chartData.ascendant.signIndex} /></DeferredKundliPanel>}

          {(gocharSubTab === 'sarvatobhadra' ||
            gocharSubTab === 'nakshatra_vedha' ||
            gocharSubTab === 'shubha_ashubha_vedha' ||
            gocharSubTab === 'tarabala') && (
            <DeferredKundliPanel>
              <GocharAdvancedTabsView
                activeSubTab={gocharSubTab}
                natalPlanets={chartData.planets}
                transitPlanets={gocharChartData.planets}
                natalMoonSignIndex={moon.signIndex}
                natalMoonNakshatraIndex={moon.nakshatraIndex}
                natalAscendantSignIndex={chartData.ascendant.signIndex}
                personName={personName}
              />
            </DeferredKundliPanel>
          )}

          {(gocharSubTab === 'all' || gocharSubTab === 'chart' || gocharSubTab === 'sadesati') && (() => {
            const gocharDisplayChart =
              gocharChartRef === 'moon'
                ? recenterChartToSign(
                    gocharChartData.planets,
                    chartData.ascendant,
                    moon.signIndex,
                    moon.degFormatted
                  )
                : recenterChartToSign(
                    gocharChartData.planets,
                    chartData.ascendant,
                    chartData.ascendant.signIndex,
                    chartData.ascendant.degFormatted
                  );
            return (
              <div
                data-testid="gochar-kundli-chart-section"
                className="px-1 py-1.5 sm:p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                  <strong className="font-bold text-[#163B39]">
                    {gocharChartRef === 'moon'
                      ? `चन्द्र लग्न से गोचर कुंडली (${moon.signHindiName} राशि)`
                      : `जन्म लग्न से गोचर कुंडली (${chartData.ascendant.signHindiName} लग्न)`}
                  </strong>
                  <div className="inline-flex items-center gap-1 bg-white p-1 rounded-lg border border-[#E2ECE8]">
                    <button
                      type="button"
                      data-testid="gochar-chart-ref-moon"
                      onClick={() => setGocharChartRef('moon')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        gocharChartRef === 'moon'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      चन्द्र लग्न से गोचर
                    </button>
                    <button
                      type="button"
                      data-testid="gochar-chart-ref-lagna"
                      onClick={() => setGocharChartRef('lagna')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        gocharChartRef === 'lagna'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      जन्म लग्न से गोचर
                    </button>
                  </div>
                </div>
                <div className="max-w-[540px] mx-auto w-full">
                  {activeShaniGocharStatusLabel && (
                    <div className="flex items-center justify-end px-1 pb-0.5">
                      <span
                        data-testid="gochar-chart-shani-status"
                        style={{ fontWeight: 800 }}
                        className="text-[10px] sm:text-[11px] leading-none font-extrabold text-[#163B39] shrink-0"
                      >
                        {activeShaniGocharStatusLabel}
                      </span>
                    </div>
                  )}
                  <KundliChart
                    planets={gocharDisplayChart.planets}
                    ascendant={gocharDisplayChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>
              </div>
            );
          })()}

          {/* Saturn Sade Sati & Jupiter Transit Highlight Cards */}
          {(gocharSubTab === 'all' || gocharSubTab === 'sadesati') && (() => {
            const transitSaturn = gocharChartData.planets.find(p => p.id === 'saturn')!;
            const transitJupiter = gocharChartData.planets.find(p => p.id === 'jupiter')!;
            const saturnFromMoon = ((transitSaturn.signIndex - moon.signIndex + 12) % 12) + 1;
            const jupiterFromMoon = ((transitJupiter.signIndex - moon.signIndex + 12) % 12) + 1;
            const isSadeSati = saturnFromMoon === 12 || saturnFromMoon === 1 || saturnFromMoon === 2;
            const isDhaiya = saturnFromMoon === 4 || saturnFromMoon === 8;
            const currentSadeSatiDhaiya = computeCurrentSadeSatiAndDhaiyaRashis(transitSaturn.signIndex);

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  data-testid="gochar-sadesati-dhaiya-card"
                  className={`p-3 rounded-xl border space-y-1.5 ${isSadeSati || isDhaiya ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-emerald-50 border-emerald-200 text-emerald-950'}`}
                >
                  <span className="text-[11px] font-bold block opacity-80">शनि गोचर एवं साढ़ेसाती / ढैय्या:</span>
                  <p className="text-[11px] font-semibold">
                    {isSadeSati
                      ? `शनि साढ़ेसाती प्रभावी (${saturnFromMoon === 12 ? 'प्रथम चरण - उदय' : saturnFromMoon === 1 ? 'द्वितीय चरण - शिखर' : 'तृतीय चरण - अस्त'})`
                      : isDhaiya
                      ? `शनि ढैय्या (चन्द्र से ${saturnFromMoon}वां भाव) प्रभावी`
                      : 'वर्तमान में जन्म राशि पर शनि साढ़ेसाती अथवा ढैय्या का प्रभाव नहीं है।'}
                  </p>
                  <div
                    data-testid="gochar-current-sadesati-dhaiya-rashis"
                    className="pt-1.5 border-t border-current/15 space-y-1 text-[11px]"
                  >
                    <div>
                      <span className="font-bold opacity-85">वर्तमान साढ़ेसाती राशियाँ: </span>
                      <strong className="font-extrabold">
                        {currentSadeSatiDhaiya.sadeSatiSummaryHindi}
                      </strong>
                    </div>
                    <div>
                      <span className="font-bold opacity-85">वर्तमान ढैय्या राशियाँ: </span>
                      <strong className="font-extrabold">
                        {currentSadeSatiDhaiya.dhaiyaSummaryHindi}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl border bg-[#F6FBF9] border-[#E2ECE8] text-[#163B39]">
                  <span className="text-[11px] font-bold text-[#4A6B68] block">बृहस्पति (गुरु) गोचर:</span>
                  <p className="text-[11px] text-[#4A6B68] mt-1 font-semibold">
                    {GOCHAR_SHUBHA_HOUSES.jupiter.includes(jupiterFromMoon)
                      ? `चन्द्र राशि से ${jupiterFromMoon}वें भाव में गुरु गोचर शुभ एवं बलप्रद है।`
                      : `चन्द्र राशि से ${jupiterFromMoon}वें भाव में गुरु गोचर मध्यम/सावधानी सूचक है।`}
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Full 9-Planet Gochar Table */}
          {(gocharSubTab === 'all' || gocharSubTab === 'chart') && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead>
                  <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                    <th className="py-2.5 px-3 font-bold">गोचर ग्रह</th>
                    <th className="py-2.5 px-3 font-bold">गोचर राशि एवं अंश</th>
                    <th className="py-2.5 px-3 font-bold">गोचर नक्षत्र</th>
                    <th className="py-2.5 px-3 font-bold">गति / वक्री</th>
                    <th className="py-2.5 px-3 font-bold">जन्म चन्द्र से भाव</th>
                    <th className="py-2.5 px-3 font-bold">जन्म लग्न से भाव</th>
                    <th className="py-2.5 px-3 font-bold">गोचर फल</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2ECE8]">
                  {gocharChartData.planets.map(tp => {
                    const houseFromMoon = ((tp.signIndex - moon.signIndex + 12) % 12) + 1;
                    const houseFromLagna = ((tp.signIndex - chartData.ascendant.signIndex + 12) % 12) + 1;
                    const isShubha = (GOCHAR_SHUBHA_HOUSES[tp.id] || []).includes(houseFromMoon);
                    return (
                      <tr key={tp.id} className="hover:bg-[#F6FBF9]/80">
                        <td className="py-2.5 px-3 font-bold text-[#163B39]">
                          <span className="w-5 h-5 rounded-md bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E] text-[10px] font-extrabold inline-flex items-center justify-center mr-1.5">
                            {tp.id === 'saturn' ? 'श' : getVedicGrahaHindiName(tp.id, tp.hindiName).slice(0, 2)}
                          </span>
                          {getVedicGrahaHindiName(tp.id, tp.hindiName)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#163B39]">
                          {tp.signHindiName} <span className="font-mono text-[#0F766E]">{tp.degFormatted}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[#163B39]">
                          {tp.nakshatraHindiName} (पद {tp.pada})
                        </td>
                        <td className="py-2.5 px-3">
                          {tp.isRetrograde ? (
                            <span className="text-red-600 font-bold bg-red-50 px-1.5 py-0.5 rounded text-[10px]">वक्री</span>
                          ) : (
                            <span className="text-emerald-700 text-[10px] font-semibold">मार्गी</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-[#C69C45]">
                          {houseFromMoon}वां भाव
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[#0F766E]">
                          {houseFromLagna}वां भाव
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isShubha
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}>
                            {isShubha ? 'शुभ' : 'मध्यम'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4B: भृगु नंदी नाड़ी (Bhrigu Nandi Nadi Sign-Based Relations, Jupiter Progression & Transit Contacts) */}
      {activeTab === 'BhriguNandiNadi' && !bnnData && (
        <TransitAnalysisUnavailableNotice
          testId="bnn-transit-unavailable"
          analysisName="भृगु नंदी नाड़ी"
          timezoneId={selectedCity.timezoneId}
          date={gocharDate}
          time={gocharTime}
          onDateChange={setGocharDate}
          onTimeChange={setGocharTime}
          onOpenGochar={() => setActiveTab('Gochar')}
          hasValidTransit={Boolean(gocharChartData)}
        />
      )}
      {activeTab === 'BhriguNandiNadi' && bnnData && (
        <div
          data-testid="d1-section-bnn"
          className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#0F766E]" />
              <span>भृगु नंदी नाड़ी</span>
            </h4>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <select
                aria-label="BNN नियम परम्परा"
                value={bnnRuleSet}
                onChange={e => setBnnRuleSet(e.target.value as BNNRuleSet)}
                className="px-2 py-1 bg-[#F6FBF9] border border-[#E2ECE8] rounded-lg font-bold text-[#163B39]"
              >
                <option value="rao-hierarchy">R. G. Rao सम्बन्ध भार</option>
                <option value="equal-trine">पूर्ण त्रिकोण सम्बन्ध</option>
              </select>
            </div>
          </div>

          {/* 3-Column Sub-Tab Selector (40–44px height, 4–5px gap, full Hindi labels) */}
          <div
            data-testid="bnn-subtab-grid"
            className="grid grid-cols-3 gap-1 sm:gap-[5px]"
          >
            {([
              { key: 'all', label: 'सम्पूर्ण नाड़ी फल' },
              { key: 'relations', label: 'जन्म ग्रह सम्बन्ध' },
              { key: 'transits', label: 'गोचर व गुरु प्रगति' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`bnn-subtab-${st.key}`}
                onClick={() => setBnnSubTab(st.key)}
                className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  bnnSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {/* भृगु नंदी नाड़ी कुंडली चार्ट एवं दिशात्मक त्रिकोण चक्र */}
          {(() => {
            const activeBnnChart =
              bnnChartMode === 'progression'
                ? recenterChartToSign(
                    chartData.planets,
                    chartData.ascendant,
                    bnnData.timing.progression.sign
                  )
                : bnnChartMode === 'transit' && gocharChartData
                  ? recenterChartToSign(
                      gocharChartData.planets,
                      chartData.ascendant,
                      chartData.ascendant.signIndex
                    )
                  : { planets: chartData.planets, ascendant: chartData.ascendant };
            const directionalTrines = computeBnnDirectionalTrines(chartData.planets);

            return (
              <div
                data-testid="bnn-kundli-chart-section"
                className="space-y-2"
              >
                <div className="px-1 py-1.5 sm:p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1.5">
                  <div
                    data-testid="bnn-chart-mode-grid"
                    className="grid grid-cols-3 gap-1 sm:gap-[5px] text-xs"
                  >
                    {([
                      { key: 'natal', label: 'जन्म नाड़ी कुंडली' },
                      { key: 'progression', label: 'गुरु प्रगति कुंडली' },
                      { key: 'transit', label: 'गोचर नाड़ी कुंडली' }
                    ] as const).map(cm => (
                      <button
                        key={cm.key}
                        type="button"
                        data-testid={`bnn-chart-mode-${cm.key}`}
                        onClick={() => setBnnChartMode(cm.key)}
                        className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[40px] h-[40px] leading-[1.15] ${
                          bnnChartMode === cm.key
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-white text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                        }`}
                      >
                        <span>{cm.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="max-w-[540px] mx-auto w-full">
                    <KundliChart
                      planets={activeBnnChart.planets}
                      ascendant={activeBnnChart.ascendant}
                      hideHeaderTitle={true}
                    />
                  </div>
                </div>

                <div
                  data-testid="bnn-directional-trine-chart"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
                >
                  {directionalTrines.map(tr => (
                    <div
                      key={tr.key}
                      className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <strong className="text-[#0F766E]">{tr.directionHindi} • {tr.elementHindi}</strong>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#E2ECE8] text-[#163B39]">
                          {tr.signsHindiLabel}
                        </span>
                      </div>
                      <div className="font-bold text-[#163B39]">
                        {tr.planets.length > 0
                          ? tr.planets.map(p => `${p.hindiName} (${p.signHindiName} ${p.degFormatted})`).join(' + ')
                          : 'कोई जन्म ग्रह स्थित नहीं'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Section 1: गुरु की 12-वर्षीय सांकेतिक राशि प्रगति एवं गोचर सम्पर्क */}
          {(bnnSubTab === 'all' || bnnSubTab === 'transits') && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <span className="text-[11px] font-bold text-[#4A6B68] block">गुरु १२-वर्षीय प्रगति चक्र:</span>
                  <strong className="text-sm text-[#0F766E] block mt-0.5">
                    चक्र {bnnData.timing.progression.cycle} • सक्रिय राशि: {bnnData.timing.progression.signHindi}
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[#4A6B68] block">सक्रिय आयु खण्ड:</span>
                  <strong className="text-sm text-[#163B39] block mt-0.5">
                    {bnnData.timing.progression.ageStart} – {bnnData.timing.progression.ageEnd} वर्ष (वर्तमान: {bnnData.timing.ageYears.toFixed(1)} वर्ष)
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[#4A6B68] block">गोचर सन्दर्भ तिथि:</span>
                  <strong className="text-sm text-[#C69C45] block mt-0.5">
                    {gocharDate} ({gocharTime})
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                  शनि, राहु और केतु के गोचर नाड़ी सम्पर्क ({bnnData.contacts.length})
                </h5>
                {bnnData.contacts.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[460px] border border-[#E2ECE8] rounded-xl overflow-hidden">
                      <thead>
                        <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                          <th className="py-2 px-3 font-bold">गोचर ग्रह</th>
                          <th className="py-2 px-3 font-bold">जन्मकालीन ग्रह</th>
                          <th className="py-2 px-3 font-bold">नाड़ी सम्बन्ध</th>
                          <th className="py-2 px-3 font-bold text-right">सम्बन्ध भार</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2ECE8]">
                        {bnnData.contacts.map((c, idx) => (
                          <tr key={`${c.moving}-${c.natal}-${idx}`} className="hover:bg-[#F6FBF9]/80">
                            <td className="py-2 px-3 font-bold text-[#163B39]">
                              {PLANET_HINDI_MAP[c.moving] || c.moving}{' '}
                              {c.movingRetrograde && (
                                <span className="text-[10px] text-red-600 bg-red-50 px-1.5 py-0.5 rounded font-bold">
                                  वक्री
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-semibold text-[#163B39]">
                              {PLANET_HINDI_MAP[c.natal] || c.natal}
                            </td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded-md bg-[#CCFBF1]/50 text-[#0F766E] font-bold text-[11px]">
                                {c.category}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0F766E]">
                              {c.weight}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-[#4A6B68] bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8]">
                    चयनित नियमों में प्रमुख गोचर नाड़ी सम्बन्ध नहीं मिला।
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Section 2: जन्मकालीन ग्रह कारक एवं भृगु नंदी नाड़ी ग्रह सम्बन्ध */}
          {(bnnSubTab === 'all' || bnnSubTab === 'relations') && (
            <div className="space-y-3">
              <div className="space-y-2">
                <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                  जन्मकालीन ग्रह एवं नाड़ी कारकत्व
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {bnnData.birth.positions.map(pos => {
                    const signMeta = ZODIAC_SIGNS[pos.sign];
                    return (
                      <div
                        key={pos.id}
                        className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <strong className="text-xs font-extrabold text-[#163B39]">
                            {pos.name} ({signMeta?.hindiName || `राशि ${pos.sign + 1}`})
                          </strong>
                          <span className="text-[10px] font-mono font-bold text-[#0F766E]">
                            {pos.degree.toFixed(2)}° {pos.retrograde ? '• वक्री' : ''}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#4A6B68] font-medium">
                          कारक: {bnnKaraka(pos.id)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                  जन्मकालीन नाड़ी ग्रह सम्बन्ध ({bnnData.birth.relations.length})
                </h5>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[460px] border border-[#E2ECE8] rounded-xl overflow-hidden">
                    <thead>
                      <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                        <th className="py-2 px-3 font-bold">ग्रह युग्म</th>
                        <th className="py-2 px-3 font-bold">राशि अन्तर</th>
                        <th className="py-2 px-3 font-bold">नाड़ी सम्बन्ध श्रेणी</th>
                        <th className="py-2 px-3 font-bold text-right">प्राथमिकता भार</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2ECE8]">
                      {bnnData.birth.relations.map((rel, idx) => (
                        <tr key={`${rel.first}-${rel.second}-${idx}`} className="hover:bg-[#F6FBF9]/80">
                          <td className="py-2 px-3 font-bold text-[#163B39]">
                            {PLANET_HINDI_MAP[rel.first] || rel.first} – {PLANET_HINDI_MAP[rel.second] || rel.second}
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#4A6B68]">
                            {rel.distance}वीं राशि
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-md bg-[#CCFBF1]/50 text-[#0F766E] font-bold text-[11px]">
                              {rel.category}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0F766E]">
                            {rel.weight}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: अष्टकवर्ग (Ashtakavarga SAV & BAV) */}
      {activeTab === 'Ashtakavarga' && ashtakavarga && (
        <div data-testid="d1-section-ashtakavarga" className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#0F766E]" />
              <span>अष्टकवर्ग ({ashtakavarga.totalBindus} बिन्दु)</span>
            </h4>
          </div>

          <div data-testid="ashtakavarga-certification-status" data-certification-status={BAV_RULES_PROVENANCE}
            role="status" className="text-[11px] leading-5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[#664D03]">
            <strong>शास्त्रीय पाठांतर का प्रमाणन लंबित:</strong> भिन्नाष्टकवर्ग की 4 दाता-पंक्तियाँ प्रचलित वराहमिहिर-शैली
            और कुछ पराशरी संस्करणों में भिन्न हैं। 337 कुल बिंदु का मिलान पर्याप्त प्रमाण नहीं है; चुने हुए ग्रंथ-संस्करण
            के बिना राशि-विशिष्ट निष्कर्ष प्रमाणित नहीं माने जाएँगे। वर्तमान गणना-पद्धति अपरिवर्तित है।
          </div>

          {/* 3-Column Sub-Tab Selector (40–44px height, 4–5px gap) */}
          <div
            data-testid="ashtakavarga-subtab-grid"
            className="grid grid-cols-3 gap-1 sm:gap-[5px]"
          >
            {([
              { key: 'all', label: 'दोनों चक्र' },
              { key: 'sav', label: 'सर्वाष्टकवर्ग' },
              { key: 'bav', label: 'भिन्नाष्टकवर्ग' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`ashtakavarga-subtab-${st.key}`}
                onClick={() => setAshtakavargaSubTab(st.key)}
                className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  ashtakavargaSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {/* Sarvashtakavarga Matrix (SAV) & Kundli Chart */}
          {(ashtakavargaSubTab === 'all' || ashtakavargaSubTab === 'sav') && (
            <div className="space-y-2.5">
              <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                सर्वाष्टकवर्ग चक्र (337 बिन्दु)
              </h5>
              <div
                data-testid="ashtakavarga-sav-kundli-chart"
                className="p-0.5 sm:p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] max-w-[540px] mx-auto w-full"
              >
                <KundliChart
                  planets={d1VargaChart.planets}
                  ascendant={d1VargaChart.ascendant}
                  overlayMode="ashtakavarga"
                  ashtakavarga={ashtakavarga}
                  hideHeaderTitle={true}
                />
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
                {ashtakavarga.houseBindus.map(hb => (
                  <div
                    key={hb.houseNumber}
                    className={`p-2.5 rounded-xl border text-center ${
                      hb.bindus >= 30 ? 'bg-emerald-50 border-emerald-200 text-emerald-950' :
                      hb.bindus >= 28 ? 'bg-teal-50 border-teal-200 text-teal-950' :
                      hb.bindus < 25 ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-[#F6FBF9] border-[#E2ECE8]'
                    }`}
                  >
                    <span className="text-[10px] text-gray-500 block">भाव {hb.houseNumber} ({hb.signName})</span>
                    <strong className="text-xl sm:text-2xl font-black block my-0.5">{hb.bindus}</strong>
                    <span className="text-[10px] block opacity-85 font-semibold">{hb.category.split(' ')[0]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7 Planets Bhinnashtakavarga Kundli Chart & Summary */}
          {(ashtakavargaSubTab === 'all' || ashtakavargaSubTab === 'bav') && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                  भिन्नाष्टकवर्ग कुंडली एवं बिन्दु सारिणी
                </h5>
              </div>

              <div
                data-testid="ashtakavarga-bav-planet-selector"
                className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-xs"
              >
                {ashtakavarga.bav.map(b => (
                  <button
                    key={b.planetId}
                    type="button"
                    data-testid={`bav-planet-btn-${b.planetId}`}
                    onClick={() => setSelectedBavPlanetId(b.planetId)}
                    className={`px-2 py-1.5 rounded-xl border font-bold text-center transition-colors ${
                      selectedBavPlanetId === b.planetId
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                    }`}
                  >
                    {b.hindiName} ({b.total})
                  </button>
                ))}
              </div>

              <div
                data-testid="ashtakavarga-bav-kundli-chart"
                className="p-0.5 sm:p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] max-w-[540px] mx-auto w-full"
              >
                <KundliChart
                  planets={d1VargaChart.planets}
                  ascendant={d1VargaChart.ascendant}
                  overlayMode="ashtakavarga"
                  ashtakavarga={buildBavKundliAshtakavarga(ashtakavarga, selectedBavPlanetId)}
                  hideHeaderTitle={true}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {ashtakavarga.bav.map(b => (
                  <div key={b.planetId} className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8]">
                    <div className="flex items-center justify-between mb-2">
                      <strong className="text-[#163B39] text-xs sm:text-sm">{b.hindiName} ({b.planetName})</strong>
                      <span className="font-bold text-[#0F766E]">{b.total} बिन्दु</span>
                    </div>
                    <div className="grid grid-cols-6 gap-1 text-[10px] text-center font-mono">
                      {b.bindus.map((pt, idx) => (
                        <span key={idx} className="bg-white p-1 rounded border border-gray-100">{pt}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: षड्बल (Authoritative Shadbala & Bhava Bala Strengths) */}
      {activeTab === 'Shadbala' && shadbala && (
        <div
          data-testid="d1-section-shadbala"
          className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#0F766E]" />
              <span>षड्बल</span>
            </h4>
          </div>

          <details
            data-testid="shadbala-method-review-note"
            className="rounded-lg border border-[#D7E6E1] bg-[#F6FBF9] px-2.5 py-2 text-[11px] leading-relaxed text-[#254B48]"
          >
            <summary className="cursor-pointer font-semibold">षड्बल की गणना-विधि एवं शेष शास्त्रीय सत्यापन</summary>
            <p className="mt-1.5">
              दृष्टिबल में पाराशरी अंशानुसार विशेष दृष्टि लागू है और गोचर ग्रह जन्मग्रह के बल में नहीं जोड़े जाते।
              भावदिग्बल में अब मूल अध्याय 27.26–28 के अनुसार वास्तविक चार भाव-मध्य
              और अंश-अंतर / 3 लिया जाता है; 30 विरूपा का अतिरिक्त आधार हटा दिया गया है।
              चेष्टाबल की मध्य/शीघ्रोच्च विधि, अयनबल का मूल खण्ड-विधान, ऐतिहासिक अहर्गण का आधार तथा
              ग्रहयुद्ध बल का पूर्ण संख्यात्मक मिलान अभी शेष है। इसलिए ग्रहबल की संख्या
              अभी अध्ययन हेतु है; जब तक शास्त्रीय स्रोतों की पुष्टि न हो, इसे अंतिम प्रमाणित परिणाम नहीं माना जाएगा।
            </p>
          </details>

          <details data-testid="phase399-ayana-source-review"
            className="rounded-lg border border-[#D7E6E1] bg-[#F6FBF9] px-2.5 py-2 text-[11px] leading-relaxed text-[#254B48]">
            <summary className="cursor-pointer font-semibold">अयनबल — वास्तविक क्रांति, अक्षांश और समीक्षा</summary>
            <p className="mt-1">अयनबल वास्तविक ग्रह-अक्षांश, जन्मकालीन नुटेशन और विषुवत्-झुकाव से निकला टीकात्मक अध्ययन-मान है; बृहत्पाराशर के मूल खण्ड-विधान का स्वतंत्र प्रमाणन शेष है।</p>
            {shadbala.map(sb => (
              <p key={sb.planetId} className="mt-1">
                {sb.hindiName}: अयन {sb.kalaBreakdown.ayanaBala.toFixed(2)} विरूपा ·
                क्रांति {sb.kalaBreakdown.ayanaDeclinationDegrees?.toFixed(3) ?? '—'}° ·
                अक्षांश {sb.kalaBreakdown.ayanaEclipticLatitudeDegrees?.toFixed(3) ?? '—'}°
                {sb.kalaBreakdown.ayanaWasBounded ? ' · सीमा से बाहर: समीक्षा आवश्यक' : ''}
                {sb.kalaBreakdown.ayanaAyanamshaSource === 'LAHIRI_DEFAULT_UNVERIFIED' ? ' · अयनांश स्वतः लिया गया, समीक्षा आवश्यक' : ''}
              </p>
            ))}
          </details>

          <details data-testid="phase400-ahargana-sunrise-review"
            className="rounded-lg border border-[#D7E6E1] bg-[#F6FBF9] px-2.5 py-2 text-[11px] leading-relaxed text-[#254B48]">
            <summary className="cursor-pointer font-semibold">अहर्गण — सूर्योदय आधारित वर्ष/मासाधिपति (समीक्षा सहित)</summary>
            <p className="mt-1">
              वर्षाधिपति और मासाधिपति की 360/30 सावन-दिन गणना स्थानीय पिछले सूर्योदय की तारीख से है,
              न कि जन्मक्षण की UTC तारीख से। 60-वर्षीय संवत्सर चक्र इससे अलग है।
              काली-युग युगारंभ का ऐतिहासिक पाठांतर तथा जन्मस्थान का उस काल का वास्तविक टाइमज़ोन अभी प्रमाणित नहीं है।
            </p>
            {shadbala[0]?.kalaBreakdown.aharganaDays !== undefined && (
              <p className="mt-1" data-testid="phase400-ahargana-provenance">
                अहर्गण {shadbala[0].kalaBreakdown.aharganaDays} ·
                सावन दिन {shadbala[0].kalaBreakdown.aharganaSunriseCivilDate} ·
                वर्षाधिपति {shadbala[0].kalaBreakdown.varshaLordId ?? '—'} ·
                मासाधिपति {shadbala[0].kalaBreakdown.masaLordId ?? '—'} ·
                {shadbala[0].kalaBreakdown.aharganaTimezoneEvidence === 'LONGITUDE_ESTIMATE_UNVERIFIED'
                  ? ' देशांतर-आधारित टाइमज़ोन अनुमान: सत्यापन जरूरी'
                  : ' जन्मसमय का टाइमज़ोन सूर्योदय पर भी समान माना गया: ऐतिहासिक सत्यापन बाकी'}
              </p>
            )}
          </details>

          <details data-testid="phase401-graha-yuddha-review"
            className="rounded-lg border border-[#D7E6E1] bg-[#F6FBF9] px-2.5 py-2 text-[11px] leading-relaxed text-[#254B48]">
            <summary className="cursor-pointer font-semibold">ग्रहयुद्ध — 1° के भीतर ग्रह-युग्म और बल-समीक्षा</summary>
            <p className="mt-1">
              केवल मंगल, बुध, गुरु, शुक्र और शनि के निरयन ग्रहांश में वृत्तीय दूरी 1° या कम होने पर
              संभावित ग्रहयुद्ध दर्ज किया जाता है। सूर्य और चन्द्र को शामिल नहीं किया जाता।
              ग्रहांश/अधिक बल से विजेता अपने-आप निर्धारित नहीं होता। BPHS 27.20 का विजेता-पराजित
              बल-अंतर नियम स्वतंत्र निर्णायक प्रमाण मिलने तक कुल षड्बल में नहीं जोड़ा जाता।
            </p>
            {shadbala.filter(sb => sb.grahaYuddhaOpponentIds?.length).length === 0 ? (
              <p className="mt-1" data-testid="phase401-graha-yuddha-no-pair">इन पाँच जन्मग्रहों में 1° के भीतर कोई युग्म नहीं मिला; ग्रहयुद्ध समायोजन 0 विरूपा।</p>
            ) : (
              <div className="mt-1 space-y-1" data-testid="phase401-graha-yuddha-pending">
                {shadbala.filter(sb => sb.grahaYuddhaOpponentIds?.length).map(sb => (
                  <p key={sb.planetId}>
                    {sb.hindiName}: संभावित युग्म {sb.grahaYuddhaOpponentIds?.join(', ')} ·
                    न्यूनतम ग्रहांश अंतर {sb.grahaYuddhaNearestGapDegrees?.toFixed(4)}° ·
                    {sb.grahaYuddhaOpponentIds!.length > 1 ? 'अनेक युद्ध-युग्म: विशेषज्ञ समीक्षा अनिवार्य' : 'विजेता एवं युद्धबल निर्धारण शेष'} ·
                    कुल षड्बल अभी युद्ध-समायोजन से पहले का है।
                  </p>
                ))}
              </div>
            )}
          </details>

          {/* Phase302: shared, auditable link between all seven Shadbala results
              and all twelve house-lord/Bhava Bala component totals. */}
          {integratedStrengthEvidence && (
            <section data-testid="phase302-integrated-strength-evidence"
              className="rounded-lg border border-[#D7E6E1] bg-[#F6FBF9] px-3 py-2 text-xs text-[#254B48] space-y-2">
              <h5 className="font-bold">संयुक्त ग्रहबल–भावबल गणना-पत्रक</h5>
              <p data-testid="phase302-strength-evidence-status" className="text-[11px] leading-relaxed">
                सात ग्रह: {integratedStrengthEvidence.grahaRows.length}/7 · बारह भाव: {integratedStrengthEvidence.bhavaRows.length}/12 ·
                गणना की आपसी संगति: {integratedStrengthEvidence.problems.length ? 'त्रुटि — दोबारा गणना आवश्यक' : 'मेल'} ·
                शास्त्रीय प्रमाण स्थिति: {integratedStrengthEvidence.calculationStatus === 'SOURCE_VERIFIED'
                  ? 'स्रोत-सत्यापित' : integratedStrengthEvidence.calculationStatus === 'INVALID'
                  ? 'अमान्य/अपूर्ण गणना' : 'उपगणनाओं की समीक्षा शेष'}।
              </p>
              {integratedStrengthEvidence.reviewChecks.length > 0 && (
                <p className="text-[11px] break-words" data-testid="phase302-pending-strength-checks">
                  शेष जाँच: {integratedStrengthEvidence.reviewChecks.join(' · ')}
                </p>
              )}
              {integratedStrengthEvidence.problems.length > 0 && (
                <p className="text-[11px] text-red-800" role="alert">
                  गणना-संगति त्रुटि: {integratedStrengthEvidence.problems.join(' · ')}
                </p>
              )}
              {integratedStrengthEvidence.problems.length === 0 && (
              <details data-testid="phase302-graha-bhava-lord-links">
                <summary className="cursor-pointer font-semibold">12 भावों के स्वामी, संबंधित ग्रहबल एवं तीन भावबल-अंग</summary>
                <p className="mt-1 text-[11px]">भावेश बल उसी D1 राशि-स्वामी ग्रह के षड्बल से लिया गया है। सभी अंक अध्ययन-मूलक विरूपा हैं; भावबल की शास्त्रीय समीक्षा शेष है।</p>
                <div className="mt-2 overflow-x-auto" role="region" aria-label="ग्रहबल भावबल संयुक्त गणना तालिका">
                  <table className="min-w-[680px] w-full text-[11px] tabular-nums text-left">
                    <thead><tr className="border-b border-[#D7E6E1]">
                      <th scope="col" className="p-1">भाव</th>
                      <th scope="col" className="p-1">भावेश ग्रह</th>
                      <th scope="col" className="p-1">भावेश षड्बल</th>
                      <th scope="col" className="p-1">भावेश बल</th>
                      <th scope="col" className="p-1">भावदिग्बल</th>
                      <th scope="col" className="p-1">भावदृष्टिबल</th>
                      <th scope="col" className="p-1">भावबल कुल</th>
                      <th scope="col" className="p-1">प्रमाण</th>
                    </tr></thead>
                    <tbody>{integratedStrengthEvidence.bhavaRows.map(h => (
                      <tr key={h.houseNumber} className="border-b border-[#EDF4F1]">
                        <th scope="row" className="p-1">{h.houseNumber}</th>
                        <td className="p-1">{h.lordHindi}</td>
                        <td className="p-1">{h.lordGrahaVirupas.toFixed(2)}</td>
                        <td className="p-1">{h.bhavaAdhipatiBala.toFixed(2)}</td>
                        <td className="p-1">{h.bhavaDigBala.toFixed(2)}</td>
                        <td className="p-1">{h.bhavaDrishtiBala.toFixed(2)}</td>
                        <td className="p-1 font-semibold">{h.totalVirupas.toFixed(2)}</td>
                        <td className="p-1">{h.sourceStatus === 'SOURCE_VERIFIED' ? 'सत्यापित' : 'समीक्षा शेष'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </details>
              )}
            </section>
          )}

          {/* 2-Column Sub-Tab Selector (40–44px height, 4–5px gap) */}
          <div
            data-testid="shadbala-subtab-grid"
            className="grid grid-cols-2 gap-1 sm:gap-[5px]"
          >
            {([
              { key: 'graha', label: 'सप्त ग्रह षड्बल' },
              { key: 'bhava', label: 'द्वादश भावबल' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`shadbala-subtab-${st.key}`}
                onClick={() => setShadbalaSubTab(st.key)}
                className={`px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  shadbalaSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {shadbalaSubTab === 'graha' && (
            <div
              data-testid="shadbala-visual-chart"
              className="p-3 sm:p-4 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-xs"
            >
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-end h-44 pt-3 pb-1 px-1">
                {shadbala.map(sb => {
                  const heightPct = Math.max(18, Math.min(100, Math.round((sb.strengthRatio / 1.5) * 100)));
                  return (
                    <div key={sb.planetId} className="flex flex-col items-center justify-end h-full gap-1">
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums ${
                          sb.strengthRank === 1
                            ? 'bg-[#0F766E] text-white shadow-2xs'
                            : 'bg-white border border-[#0F766E]/30 text-[#0F766E]'
                        }`}
                      >
                        {sb.strengthRank} नं.
                      </span>
                      <span className="tabular-nums text-[10px] sm:text-[11px] font-extrabold text-[#163B39]">
                        {sb.strengthRatio.toFixed(2)}
                      </span>
                      <div className="w-full max-w-[38px] bg-white border border-[#E2ECE8] rounded-t-lg h-24 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-md transition-all ${
                            sb.calculationStatus === 'SOURCE_VERIFIED' && sb.isStrong ? 'bg-[#0F766E]' : 'bg-[#C69C45]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="font-extrabold text-[11px] sm:text-xs text-[#163B39] truncate">
                        {sb.hindiName}
                      </span>
                      <span className="tabular-nums text-[9px] sm:text-[10px] font-semibold text-[#4A6B68]">
                        {sb.totalRupas.toFixed(1)}/{sb.requiredRupas.toFixed(1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {shadbalaSubTab === 'graha' && (
            <details data-testid="shadbala-six-components-evidence"
              className="rounded-lg border border-[#D7E6E1] bg-white px-2.5 py-2 text-xs text-[#254B48]">
              <summary className="cursor-pointer font-semibold">सात ग्रहों के छह बल (विरूपा) — गणना-विवरण</summary>
              <p className="mt-2 text-[11px]">ये गणनात्मक मान हैं; सभी शास्त्रीय उपविधियों की पुष्टि तक अंतिम बल प्रमाणित नहीं है। सूर्य और चन्द्र का चेष्टाबल BPHS 27.18 के आधार पर; अन्य पाँच ग्रहों के माध्य/शीघ्रोच्च नहीं मिलने पर चेष्टा-मान असत्यापित गणना है।</p>
              <div className="mt-2 overflow-x-auto" role="region" aria-label="षड्बल के छह अंगों की तालिका">
                <table className="min-w-[620px] w-full text-[11px] tabular-nums text-left">
                  <thead><tr className="border-b border-[#D7E6E1]">
                    <th scope="col" className="p-1">ग्रह</th><th scope="col" className="p-1">स्थान</th>
                    <th scope="col" className="p-1">दिग्</th><th scope="col" className="p-1">काल</th>
                    <th scope="col" className="p-1">चेष्टा</th><th scope="col" className="p-1">नैसर्गिक</th>
                    <th scope="col" className="p-1">दृष्टि</th><th scope="col" className="p-1">कुल</th>
                  </tr></thead>
                  <tbody>{shadbala.map(sb => (
                    <tr key={sb.planetId} className="border-b border-[#EDF4F1]">
                      <th scope="row" className="p-1">{sb.hindiName}</th>
                      <td className="p-1">{sb.sthanaBala.toFixed(2)}</td>
                      <td className="p-1">{sb.digBala.toFixed(2)}</td>
                      <td className="p-1">{sb.kalaBala.toFixed(2)}</td>
                      <td className="p-1" title={sb.chestaIsStudyEstimate ? `माध्य/शीघ्रोच्च अनुपलब्ध: अनुमानित चेष्टा, सूत्र प्रमाण नहीं — ${CHESHTA_METHOD_HINDI[sb.chestaMethod ?? 'UNVERIFIED_SPEED_ELONGATION_PROXY']}` : 'BPHS 27 गणित; स्वतंत्र स्रोत और खगोलीय पुष्टि शेष'}>{sb.chestaBala.toFixed(2)}{sb.chestaIsStudyEstimate ? '*' : ''}</td>
                      <td className="p-1">{sb.naisargikaBala.toFixed(2)}</td>
                      <td className="p-1" title={sb.drikNatureUncertainIds?.length ? `चन्द्र पक्ष / बुध युति की अनिश्चितता: संभावित दृष्टिबल ${sb.drikMinVirupas?.toFixed(2)} से ${sb.drikMaxVirupas?.toFixed(2)} विरूपा` : sb.drikEditionBoundaryReview?.length ? 'विशेष दृष्टि के 210°/270° सीमा-पाठ में समीक्षा शेष' : 'स्फुट दृष्टिबल; संस्करण-प्रमाणन शेष'}>{sb.drikBala.toFixed(2)}{sb.drikNatureUncertainIds?.length || sb.drikEditionBoundaryReview?.length ? '†' : ''}</td>
                      <td className="p-1 font-semibold">{sb.totalVirupas.toFixed(2)}</td>
                    </tr>
                  ))}</tbody>
                </table>
                <p data-testid="phase402-drishti-nature-source-review" className="mt-1 text-[10px]">† चन्द्रमा का शुक्ल/कृष्ण पक्ष जन्म-सूर्य से वास्तविक निरयन कोण पर तथा बुध की प्रकृति जन्मराशि में ग्रहयुति पर आधारित अध्ययन-विधि से जाँची गई है। पूर्णिमा/अमावस्या सीमा या मिश्रित युति पर दिखाया गया दृष्टिबल ± संभावित अंतराल का मध्य-अंक है, प्रमाणित परिणाम नहीं। मंगल 210° और गुरु 270° के स्फुट-दृष्टि खंडों में अलग पाठ-समीक्षा शेष है; अंकों को बिना प्रमाण चिकना नहीं किया गया।</p>
                <p className="mt-1 text-[10px]">* इस ग्रह का चेष्टाबल अध्ययन-आधारित है, शास्त्रीय प्रमाणित नहीं। वक्री और लगभग स्थिर ग्रहों के 60/15 अंक भी पूर्ण मध्य-स्फुट-शीघ्रोच्च गणना नहीं हैं। इसलिए कुल षड्बल और भावबल की रैंकिंग प्रारंभिक है; PDF में भी “बली” प्रमाणित नहीं दिखाया जाएगा।</p>
              </div>
            </details>
          )}

          {/* 12-House Bhava Bala Chart (Descending Order, Top to Bottom, No Extra Text) */}
          {bhavaBala && shadbalaSubTab === 'bhava' && (
            <div
              data-testid="shadbala-bhava-kundli-chart"
              className="p-3 sm:p-4 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-xs"
            >
              <div className="flex flex-col gap-2">
                {[...bhavaBala.houses]
                  .sort((a, b) => b.totalVirupas - a.totalVirupas)
                  .map(hb => {
                    const maxRupas = Math.max(...bhavaBala.houses.map(h => h.totalRupas), 10);
                    const widthPct = Math.max(18, Math.min(100, Math.round((hb.totalRupas / maxRupas) * 100)));
                    // No invented universal 7-rupa bhava threshold; only measured values and ranking.
                    return (
                      <div key={hb.houseNumber} className="flex items-center gap-2">
                        <span className="font-extrabold text-[11px] sm:text-xs text-[#163B39] w-11 shrink-0">
                          भाव {hb.houseNumber}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 w-9 text-center ${
                            hb.rank === 1
                              ? 'bg-[#0F766E] text-white shadow-2xs'
                              : 'bg-white border border-[#0F766E]/30 text-[#0F766E]'
                          }`}
                        >
                          {hb.rank} नं.
                        </span>
                        <div className="flex-1 bg-white border border-[#E2ECE8] rounded-r-lg h-5 flex items-center overflow-hidden">
                          <div
                            className={`h-full rounded-r-md transition-all ${
                              hb.calculationStatus === 'SOURCE_VERIFIED' ? 'bg-[#0F766E]' : 'bg-[#C69C45]'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-[10px] sm:text-[11px] font-extrabold text-[#163B39] w-10 text-right shrink-0">
                          {hb.totalRupas.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
          {bhavaBala && shadbalaSubTab === 'bhava' && (
            <details data-testid="bhavabala-source-evidence"
              className="rounded-lg border border-[#D7E6E1] bg-white px-2.5 py-2 text-xs text-[#254B48]">
              <summary className="cursor-pointer font-semibold">बारह भावों का बल, मूल भावदिग्बल और संदर्भ-स्थान</summary>
              <p className="mt-2 text-[11px]">भावदिग्बल: बृहत्पाराशरहोराशास्त्र 27.26–28; वास्तविक लग्न/चतुर्थ/सप्तम/दशम भाव-मध्य से अंश-अंतर ÷ 3। कुल भावबल में अभी समीक्षा-शेष षड्बल सम्मिलित है।</p>
              <div className="mt-2 overflow-x-auto" role="region" aria-label="भावबल और मूल भावदिग्बल की तालिका">
                <table className="min-w-[620px] w-full text-[11px] tabular-nums text-left">
                  <thead><tr className="border-b border-[#D7E6E1]">
                    <th scope="col" className="p-1">भाव</th><th scope="col" className="p-1">भावेश बल</th>
                    <th scope="col" className="p-1">भावदिग्बल</th><th scope="col" className="p-1">संदर्भ</th>
                    <th scope="col" className="p-1">संदर्भ अंश</th><th scope="col" className="p-1">दृष्टिबल</th>
                    <th scope="col" className="p-1">कुल विरूपा</th>
                  </tr></thead>
                  <tbody>{bhavaBala.houses.map(hb => (
                    <tr key={hb.houseNumber} className="border-b border-[#EDF4F1]">
                      <th scope="row" className="p-1">{hb.houseNumber}</th>
                      <td className="p-1">{hb.bhavaAdhipatiBala.toFixed(2)}</td>
                      <td className="p-1">{hb.bhavaDigBala.toFixed(2)}</td>
                      <td className="p-1">{{lagna:'लग्न',fourth:'चतुर्थ',seventh:'सप्तम',tenth:'दशम'}[hb.bhavaDigReference ?? 'lagna']}</td>
                      <td className="p-1">{hb.bhavaDigReferenceLongitude?.toFixed(3) ?? 'अज्ञात'}°</td>
                      <td className="p-1" title={hb.bhavaDrishtiUncertainIds?.length ? `शुभ–पाप वर्गीकरण की समीक्षा शेष: संभावित भावदृष्टिबल ${hb.bhavaDrishtiMinVirupas?.toFixed(2)} से ${hb.bhavaDrishtiMaxVirupas?.toFixed(2)} विरूपा` : hb.bhavaDrishtiEditionBoundaryReview?.length ? 'स्फुट दृष्टि की सीमा-पाठ समीक्षा शेष' : 'भावदृष्टि स्रोत-परीक्षण शेष'}>{hb.bhavaDrishtiBala.toFixed(2)}{hb.bhavaDrishtiUncertainIds?.length || hb.bhavaDrishtiEditionBoundaryReview?.length ? '†' : ''}</td>
                      <td className="p-1 font-semibold">{hb.totalVirupas.toFixed(2)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      )}

      {/* TAB 8: Jaimini Chara Karakas */}
            {activeTab === 'Jaimini' && jaimini && (
        <div data-testid="d1-section-jaimini" className="bg-[#F6FBF9] rounded-xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-3 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#0F766E]" />
              <span>जैमिनी पद्धति (Jaimini Astrology System)</span>
            </h4>
            <span className="text-[11px] font-bold text-[#0F766E] bg-white px-2 py-0.5 rounded-md border border-[#E2ECE8]">
              चर कारक • कारकांश • आरूढ़ • चर दशा
            </span>
          </div>

          {/* Compact Segmented Navigation (38-42px height, 11-12px font) */}
          <div
            data-testid="jaimini-subtab-grid"
            className="grid grid-cols-3 gap-1.5"
          >
            {([
              { key: 'all', label: 'सभी अनुभाग' },
              { key: 'karakas', label: 'सप्त चर कारक' },
              { key: 'arudhas', label: 'आरूढ़ व चर दशा' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`jaimini-subtab-${st.key}`}
                onClick={() => setJaiminiSubTab(st.key)}
                className={`px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[40px] h-[40px] leading-[1.15] shadow-2xs ${
                  jaiminiSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {/* जैमिनी कुंडली चार्ट (Karakamsha, Swamsha & Arudha Lagna Chart) */}
          {(() => {
            const ak = jaimini.atmakaraka || jaimini.karakas[0];
            const akSignIdx = ak?.navamshaSignIndex ?? 0;
            const alSignIdx = jaimini.arudhaLagna?.signIndex ?? 0;
            const activeJaiminiChart =
              jaiminiChartMode === 'swamsha'
                ? recenterChartToSign(d9VargaChart.planets, d9VargaChart.ascendant, akSignIdx)
                : jaiminiChartMode === 'arudha'
                  ? recenterChartToSign(chartData.planets, chartData.ascendant, alSignIdx)
                  : recenterChartToSign(chartData.planets, chartData.ascendant, akSignIdx);

            return (
              <div
                data-testid="jaimini-kundli-chart-section"
                className="p-3 rounded-xl bg-white border border-[#E2ECE8] space-y-2 shadow-2xs"
              >
                <div
                  data-testid="jaimini-chart-mode-grid"
                  className="grid grid-cols-3 gap-1.5 text-xs"
                >
                  {([
                    { key: 'karakamsha', label: 'कारकांश कुंडली' },
                    { key: 'swamsha', label: 'स्वांश कुंडली' },
                    { key: 'arudha', label: 'आरूढ़ कुंडली' }
                  ] as const).map(jm => (
                    <button
                      key={jm.key}
                      type="button"
                      data-testid={`jaimini-chart-mode-${jm.key}`}
                      onClick={() => setJaiminiChartMode(jm.key)}
                      className={`px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[38px] h-[38px] leading-[1.15] ${
                        jaiminiChartMode === jm.key
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                      }`}
                    >
                      <span>{jm.label}</span>
                    </button>
                  ))}
                </div>
                <div className="max-w-[540px] mx-auto w-full">
                  <KundliChart
                    planets={activeJaiminiChart.planets}
                    ascendant={activeJaiminiChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>
              </div>
            );
          })()}

          {/* Karakas Table */}
          {(jaiminiSubTab === 'all' || jaiminiSubTab === 'karakas') && (
            <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] space-y-2 shadow-2xs">
              <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-1.5">
                <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                  जैमिनी सप्त चर कारक तालिका (Sapt Chara Karakas)
                </h5>
                <span className="text-[10px] text-[#4A6B68]">उच्चतम से न्यूनतम अंश क्रम</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8] h-8">
                      <th className="px-2 py-1 font-bold">कारक</th>
                      <th className="px-2 py-1 font-bold">संक्षिप्त</th>
                      <th className="px-2 py-1 font-bold">ग्रह</th>
                      <th className="px-2 py-1 font-bold text-right">अंश / कला / विकला</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2ECE8]">
                    {jaimini.karakas.map((k, idx) => (
                      <tr key={k.code} className={`hover:bg-[#F6FBF9] transition-colors ${idx === 0 ? 'bg-[#CCFBF1]/35 font-bold' : ''}`}>
                        <td className="px-2 py-1.5 text-[#163B39]">{k.name}</td>
                        <td className="px-2 py-1.5 font-bold text-[#0F766E]">{k.code}</td>
                        <td className="px-2 py-1.5 text-[#C69C45]">{k.planetHindi} ({k.planetName})</td>
                        <td className="px-2 py-1.5 font-mono text-right text-gray-700">{k.degFormatted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(jaiminiSubTab === 'all' || jaiminiSubTab === 'arudhas') && (
            <>
              {/* आरूढ़ लग्न एवं इंदु लग्न एक साथ */}
              {renderArudhaAndInduCombinedCard()}

              {/* उपपद एवं कारकांश लग्न */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] text-xs flex items-center justify-between shadow-2xs">
                  <div>
                    <span className="text-[#4A6B68] block">उपपद लग्न (UL)</span>
                    <strong className="text-sm text-[#C69C45] block">{jaimini.upapadaLagna.signHindiName} राशि</strong>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 rounded bg-[#F6FBF9] border border-[#E2ECE8] text-[#163B39]">
                    भाव {jaimini.upapadaLagna.houseFromLagna}
                  </span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] text-xs flex items-center justify-between shadow-2xs">
                  <div>
                    <span className="text-[#4A6B68] block">कारकांश लग्न</span>
                    <strong className="text-sm text-[#163B39] block">{jaimini.karakamsha.signHindiName} राशि</strong>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 rounded bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E]">
                    AK: {jaimini.karakamsha.atmakarakaPlanet}
                  </span>
                </div>
              </div>

              {/* All 12 Arudha Padas & Jaimini Chara Dasha */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] space-y-2 shadow-2xs">
                  <h5 className="font-bold text-[#163B39] text-xs sm:text-sm border-b border-[#E2ECE8] pb-1.5 flex items-center justify-between">
                    <span>द्वादश आरूढ़ पद (A1–A12)</span>
                    <span className="text-[10px] font-normal text-[#4A6B68]">आरूढ़ संकेंद्रण</span>
                  </h5>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                    {jaimini.allArudhas.map(a => (
                      <div key={a.code} className="p-2 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] text-center flex flex-col justify-between">
                        <span className="font-extrabold text-[#0F766E] text-[11px]">{a.code}</span>
                        <span className="text-[#163B39] font-bold text-xs truncate">{a.signHindiName}</span>
                        <span className="text-[9px] text-[#4A6B68]">भाव {a.houseFromLagna}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-[#E2ECE8] space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-1.5">
                    <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                      जैमिनी चर दशा (Chara Dasha Timeline)
                    </h5>
                    <span className="text-[10px] text-[#0F766E] font-bold bg-[#F6FBF9] px-2 py-0.5 rounded border border-[#E2ECE8]">
                      कुल {jaimini.charaDasha.totalCycleYears} वर्ष
                    </span>
                  </div>
                  <div className="divide-y divide-[#E2ECE8] max-h-60 overflow-y-auto pr-1">
                    {jaimini.charaDasha.periods.map(p => (
                      <div
                        key={p.signIndex}
                        className={`py-2 px-2 rounded-lg flex items-center justify-between transition-colors ${
                          p.isCurrent ? 'bg-[#CCFBF1]/50 border border-[#0F766E]/40 font-bold' : 'hover:bg-[#F6FBF9]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <strong className="text-[#163B39] text-xs">{p.signHindiName}</strong>
                            {p.isCurrent && (
                              <span className="text-[9px] bg-[#0F766E] text-white px-1.5 py-0.5 rounded font-extrabold">
                                सक्रिय
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#4A6B68]">{p.years} वर्ष • स्वामी: {p.lordName}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#163B39] bg-[#F6FBF9] px-1.5 py-0.5 rounded border border-[#E2ECE8]">
                          {p.startFormatted} – {p.endFormatted}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 8B: अंक ज्योतिष (Numerology — Placed Immediately After Jaimini) */}
      {activeTab === 'Numerology' && (
        <div
          data-testid="d1-section-numerology"
          className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in overflow-x-auto"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0F766E]" />
              <span>अंक ज्योतिष (मूलांक, भाग्यांक, नामांक व लो शू ग्रिड)</span>
            </h4>
          </div>

          <DeferredKundliPanel>
            <AdvancedNumerologyView
              embeddedInKundli={true}
              initialDate={birthDate}
              initialName={personName}
              onBack={() => setActiveTab('Charts')}
            />
          </DeferredKundliPanel>
        </div>
      )}

      {/* TAB 9: KP System */}
      {activeTab === 'KP' && !kp && (
        <TransitAnalysisUnavailableNotice
          testId="kp-transit-unavailable"
          analysisName="के.पी. ज्योतिष"
          timezoneId={selectedCity.timezoneId}
          date={gocharDate}
          time={gocharTime}
          onDateChange={setGocharDate}
          onTimeChange={setGocharTime}
          onOpenGochar={() => setActiveTab('Gochar')}
          hasValidTransit={Boolean(gocharChartData)}
        />
      )}
      {activeTab === 'KP' && kp && (
        <div data-testid="d1-section-kp" className="bg-white rounded-xl p-1 sm:p-2.5 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in w-full overflow-hidden">
          {/* 2-Column Sub-Tab Selector (40–44px height, 4–5px gap) */}
          <div
            data-testid="kp-subtab-grid"
            className="grid grid-cols-2 gap-1 sm:gap-[5px]"
          >
            {([
              { key: 'planets', label: 'ग्रह उप-स्वामी' },
              { key: 'cusps', label: 'भाव कस्प' }
            ] as const).map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`kp-subtab-${st.key}`}
                onClick={() => setKpSubTab(st.key)}
                className={`px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  kpSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {/* के.पी. निरयण चलित कुंडली एवं राशि कुंडली चार्ट */}
          {(() => {
            const activeKpChart = buildKpChartData(
              kp,
              kp.rawAscendant || chartData.ascendant,
              kp.rawPlanets || chartData.planets,
              kpChartMode
            );
            return (
              <div
                data-testid="kp-kundli-chart-section"
                className="px-1 py-1.5 sm:p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-end gap-2 text-xs px-1">
                  <div
                    data-testid="kp-chart-mode-grid"
                    className="inline-flex items-center gap-1 bg-white p-1 rounded-lg border border-[#E2ECE8]"
                  >
                    <button
                      type="button"
                      data-testid="kp-chart-mode-chalit"
                      onClick={() => setKpChartMode('chalit')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        kpChartMode === 'chalit'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      के.पी. चलित कुंडली
                    </button>
                    <button
                      type="button"
                      data-testid="kp-chart-mode-rashi"
                      onClick={() => setKpChartMode('rashi')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        kpChartMode === 'rashi'
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#163B39] hover:text-[#0F766E]'
                      }`}
                    >
                      के.पी. राशि कुंडली
                    </button>
                  </div>
                </div>
                <div className="max-w-[540px] mx-auto w-full">
                  <KundliChart
                    planets={activeKpChart.planets}
                    ascendant={activeKpChart.ascendant}
                    hideHeaderTitle={true}
                  />
                </div>
              </div>
            );
          })()}

          {/* Ultra Compact Full-Screen KP Graha Sthiti Table */}
          {kpSubTab === 'planets' && (
            <div data-testid="kp-graha-sthiti-table-wrapper" className="w-full overflow-hidden rounded-xl border border-[#E2ECE8] bg-white shadow-2xs">
              <table className="w-full table-fixed border-collapse text-center">
                <colgroup>
                  <col className="w-[14%]" />
                  <col className="w-[13%]" />
                  <col className="w-[17%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8] h-[34px]">
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8]">
                      <div>ग्रह</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8]">
                      <div>राशि</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8]">
                      <div>अंश</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8] leading-[1.1]">
                      <div>राशि</div>
                      <div className="text-[9px] sm:text-[10px] font-medium">स्वामी</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8] leading-[1.1]">
                      <div>नक्षत्र</div>
                      <div className="text-[9px] sm:text-[10px] font-medium">स्वामी</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#0F766E] border-r border-[#E2ECE8] leading-[1.1]">
                      <div>उप-</div>
                      <div className="text-[9px] sm:text-[10px] font-bold">स्वामी</div>
                    </th>
                    <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#C69C45] leading-[1.1]">
                      <div>उप-उप</div>
                      <div className="text-[9px] sm:text-[10px] font-bold">स्वामी</div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2ECE8]">
                  {/* Row 1: लग्न (Lagna from Placidus Cusp 1) */}
                  {kp.cusps?.[0] && (
                    <tr className="bg-[#CCFBF1]/25 hover:bg-[#CCFBF1]/40 h-[30px] min-h-[28px] max-h-[32px] transition-colors">
                      <td className="px-0.5 sm:px-1 py-1 text-[10.5px] sm:text-xs font-black text-[#0F766E] border-r border-[#E2ECE8] truncate">
                        लग्न
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#163B39] border-r border-[#E2ECE8] truncate">
                        {kp.cusps[0].signName}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[9.5px] sm:text-[10.5px] font-mono text-gray-700 tracking-tighter border-r border-[#E2ECE8] truncate">
                        {kp.cusps[0].degFormatted}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(kp.cusps[0].signLord, kp.cusps[0].signLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] font-medium border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(kp.cusps[0].starLord, kp.cusps[0].starLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#0F766E] border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(kp.cusps[0].subLord, kp.cusps[0].subLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#B45309] truncate">
                        {getVedicGrahaHindiName(kp.cusps[0].subSubLord, kp.cusps[0].subSubLord)}
                      </td>
                    </tr>
                  )}
                  {/* Rows 2-10: 9 Grahas */}
                  {kp.planets.map((k, i) => (
                    <tr
                      key={i}
                      className={`h-[29px] min-h-[28px] max-h-[32px] transition-colors ${
                        i % 2 === 0 ? 'bg-white' : 'bg-[#F9FCFB]'
                      } hover:bg-[#E2ECE8]/50`}
                    >
                      <td className="px-0.5 sm:px-1 py-1 text-[10.5px] sm:text-xs font-bold text-[#163B39] border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(k.name, k.hindiName)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] border-r border-[#E2ECE8] truncate">
                        {k.signName}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[9.5px] sm:text-[10.5px] font-mono text-gray-700 tracking-tighter border-r border-[#E2ECE8] truncate">
                        {k.degFormatted}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(k.signLord, k.signLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] font-medium border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(k.starLord, k.starLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#0F766E] border-r border-[#E2ECE8] truncate">
                        {getVedicGrahaHindiName(k.subLord, k.subLord)}
                      </td>
                      <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#B45309] truncate">
                        {getVedicGrahaHindiName(k.subSubLord, k.subSubLord)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 12 Placidus Cusps Sub-Lord Table (Ultra Compact Full-Screen) */}
          {kpSubTab === 'cusps' && (
            <div className="pt-1.5 border-t border-[#E2ECE8] space-y-1.5">
              <h5 className="font-bold text-[#163B39] text-xs sm:text-sm">
                12 प्लैसिडस भाव कस्प उप-स्वामी
              </h5>
              <div data-testid="kp-cusps-table-wrapper" className="w-full overflow-hidden rounded-xl border border-[#E2ECE8] bg-white shadow-2xs">
                <table className="w-full table-fixed border-collapse text-center">
                  <colgroup>
                    <col className="w-[14%]" />
                    <col className="w-[13%]" />
                    <col className="w-[17%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8] h-[34px]">
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8] leading-[1.1]">
                        <div>भाव</div>
                        <div className="text-[9px] sm:text-[10px] font-medium">कस्प</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8]">
                        <div>राशि</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8]">
                        <div>अंश</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8] leading-[1.1]">
                        <div>राशि</div>
                        <div className="text-[9px] sm:text-[10px] font-medium">स्वामी</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold border-r border-[#E2ECE8] leading-[1.1]">
                        <div>नक्षत्र</div>
                        <div className="text-[9px] sm:text-[10px] font-medium">स्वामी</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#0F766E] border-r border-[#E2ECE8] leading-[1.1]">
                        <div>उप-</div>
                        <div className="text-[9px] sm:text-[10px] font-bold">स्वामी</div>
                      </th>
                      <th className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#C69C45] leading-[1.1]">
                        <div>उप-उप</div>
                        <div className="text-[9px] sm:text-[10px] font-bold">स्वामी</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2ECE8]">
                    {kp.cusps.map((c, i) => (
                      <tr
                        key={i}
                        className={`h-[29px] min-h-[28px] max-h-[32px] transition-colors ${
                          i % 2 === 0 ? 'bg-white' : 'bg-[#F9FCFB]'
                        } hover:bg-[#E2ECE8]/50`}
                      >
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#163B39] border-r border-[#E2ECE8] truncate">
                          {c.hindiName}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] border-r border-[#E2ECE8] truncate">
                          {c.signName}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[9.5px] sm:text-[10.5px] font-mono text-gray-700 tracking-tighter border-r border-[#E2ECE8] truncate">
                          {c.degFormatted}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] border-r border-[#E2ECE8] truncate">
                          {getVedicGrahaHindiName(c.signLord, c.signLord)}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] text-[#163B39] font-medium border-r border-[#E2ECE8] truncate">
                          {getVedicGrahaHindiName(c.starLord, c.starLord)}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#0F766E] border-r border-[#E2ECE8] truncate">
                          {getVedicGrahaHindiName(c.subLord, c.subLord)}
                        </td>
                        <td className="px-0.5 sm:px-1 py-1 text-[10px] sm:text-[11px] font-bold text-[#B45309] truncate">
                          {getVedicGrahaHindiName(c.subSubLord, c.subSubLord)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* KP Vimshottari Dasha Section */}
          {kpActiveHouses && (
          <div className="pt-2 border-t border-[#E2ECE8] space-y-3">
            {/* KP Vimshottari Mahadasha Timeline */}
            <div
              data-testid="kp-dasha-summary-section"
              className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="font-extrabold text-[#163B39] text-xs sm:text-sm">
                  के.पी. विंशोत्तरी दशा क्रम (चन्द्र नक्षत्र एवं सब-लॉर्ड आधारित)
                </strong>
                <span className="text-[11px] font-bold text-[#0F766E]">
                  सक्रिय दशा: {kpActiveHouses.dashaChain.summaryHindi}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
                {kpDashas.slice(0, 9).map((md, idx) => {
                  const isCurrentMd = md.lord === kpActiveHouses.dashaChain.mahadasha.lord;
                  return (
                    <div
                      key={`${md.lord}-${idx}`}
                      className={`p-2 rounded-lg border text-center ${
                        isCurrentMd
                          ? 'bg-[#0F766E] text-white border-[#0F766E] font-extrabold'
                          : 'bg-white text-[#163B39] border-[#E2ECE8]'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{md.hindiLord}</div>
                      <div className={`text-[10px] ${isCurrentMd ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                        {formatDashaDateAtBirthplace(md.endDate, {
                          timezoneId: selectedCity.timezoneId, utcOffset: selectedCity.timezone
                        })} तक
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* TAB 10: Special Lagnas */}
      {activeTab === 'SpecialLagna' && (() => {
        const specialLagnaItems = [
          specialLagnas.horaLagna,
          specialLagnas.ghatiLagna,
          specialLagnas.bhavaLagna,
          specialLagnas.sreeLagna,
          specialLagnas.induLagna,
          specialLagnas.pranapadaLagna,
          specialLagnas.varnadaLagna,
          specialLagnas.pakaLagna
        ];
        const activeSl =
          specialLagnaItems.find(item => (item.id || item.code) === selectedSpecialLagnaKey) ||
          specialLagnaItems[0];
        const isInduSelected = (activeSl.id || activeSl.code) === 'indu_lagna';
        const slSignIdx = ((activeSl.signIndex % 12) + 12) % 12;
        const slSignMeta = ZODIAC_SIGNS[slSignIdx];
        const baseSlAscendant: HouseCusp = {
          ...chartData.ascendant,
          signIndex: slSignIdx,
          signName: slSignMeta.name,
          signHindiName: slSignMeta.hindiName,
          signLord: slSignMeta.lord,
          degFormatted: activeSl.degFormatted || chartData.ascendant.degFormatted
        };
        const baseSlPlanets: PlanetPosition[] = chartData.planets.map(p => ({
          ...p,
          house: ((p.signIndex - slSignIdx + 12) % 12) + 1
        }));
        const induChartWithGochar = isInduSelected
          ? buildInduLagnaChartWithGochar(
              chartData.planets,
              chartData.ascendant,
              slSignIdx,
              activeSl.degFormatted,
              gocharChartData?.planets ?? []
            )
          : null;
        const slAscendant = induChartWithGochar ? induChartWithGochar.ascendant : baseSlAscendant;
        const slPlanets = induChartWithGochar ? induChartWithGochar.planets : baseSlPlanets;

        return (
          <div data-testid="d1-section-speciallagna" className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E2ECE8] shadow-xs space-y-2 animate-fade-in text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
              <h4 className="font-bold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#0F766E]" />
                <span>विशेष लग्न</span>
              </h4>
            </div>

            {/* 3-Column Option Grid (40–44px height, 4–5px gap) */}
            <div
              data-testid="special-lagna-grid"
              className="grid grid-cols-3 gap-1 sm:gap-[5px]"
            >
              {specialLagnaItems.map((sl, idx) => {
                const slKey = sl.id || sl.code || `sl-${idx}`;
                const isSelected = (activeSl.id || activeSl.code) === slKey;
                const cleanTitle = sl.hindiName.split(' (')[0].trim();
                return (
                  <button
                    key={slKey}
                    type="button"
                    data-testid={`special-lagna-btn-${slKey}`}
                    onClick={() => setSelectedSpecialLagnaKey(slKey)}
                    className={`px-1.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                      isSelected
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                        : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                    }`}
                  >
                    <span>{cleanTitle}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Special Lagna Chart & Result */}
            <div className="px-1 py-1.5 sm:p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <strong className="text-xs sm:text-sm font-extrabold text-[#163B39]">
                  {activeSl.hindiName}: <span className="text-[#0F766E]">{activeSl.signHindiName} ({activeSl.degFormatted})</span>
                </strong>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-[#E2ECE8] text-[#0F766E]">
                  जन्म लग्न से भाव {activeSl.houseFromNatalLagna} • स्वामी: {activeSl.signLordHindi}
                </span>
              </div>

              <div className="max-w-[540px] mx-auto w-full">
                <KundliChart
                  planets={slPlanets}
                  ascendant={slAscendant}
                  hideHeaderTitle={true}
                />
              </div>
            </div>

            {/* आरूढ़ लग्न एवं इंदु लग्न एक साथ */}
            {renderArudhaAndInduCombinedCard()}

            {/* Compact Summary Cards of All 8 Special Lagnas (No Introductory Paragraphs) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {specialLagnaItems.map((sl, idx) => (
                <div key={`${sl.id || sl.code}-${idx}`} className="bg-[#F6FBF9] p-2.5 rounded-xl border border-[#E2ECE8] space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[#C69C45] font-bold truncate">{sl.hindiName.split(' (')[0]}</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#E2ECE8] text-[#0F766E] shrink-0">
                      भाव {sl.houseFromNatalLagna}
                    </span>
                  </div>
                  <strong className="text-xs sm:text-sm text-[#163B39] block">
                    {sl.signHindiName} ({sl.degFormatted})
                  </strong>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* TAB 11: षोडशवर्ग (Dedicated Shodashavarga Divisional Charts View D1–D60) */}
      {activeTab === 'Shodashavarga' && (
        <div
          data-testid="d1-section-shodashavarga"
          className="space-y-2 animate-fade-in"
        >
          {/* Phase370: exactly four divisions per row, even on narrow Android screens. */}
          <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-[#E2ECE8] shadow-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-[#163B39] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#0F766E]" />
                <span>षोडशवर्ग</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#0F766E] font-extrabold">
                  {visibleShodashavargaDivision === null
                    ? 'कुंडली देखने के लिए वर्ग चुनें'
                    : `${vargaChart.varga.code} • ${vargaChart.varga.hindiName.split(' (')[0]}`}
                </span>
              </div>
            </div>

            <div
              data-testid="shodashavarga-division-strip"
              role="tablist"
              aria-label="षोडशवर्ग की सोलह कुंडलियाँ"
              className="grid grid-cols-4 gap-1 sm:gap-[5px]"
            >
              {SHODASHAVARGA_DEFINITIONS.map(v => {
                const shortHindi = v.hindiName.split(' (')[0].replace(' कुंडली', '').replace(' चक्र', '').trim();
                const isOpen = visibleShodashavargaDivision === v.division;
                return (
                  <button
                    key={v.division}
                    type="button"
                    role="tab"
                    aria-selected={isOpen}
                    aria-controls={isOpen ? 'shodashavarga-active-chart' : undefined}
                    data-testid={`shodashavarga-btn-d${v.division}`}
                    onClick={() => {
                      // Only the clicked tab owns the visible chart; a second click closes it.
                      setVisibleShodashavargaDivision(isOpen ? null : v.division);
                      if (!isOpen) setSelectedDivision(v.division);
                    }}
                    className={`min-w-0 px-0.5 sm:px-1.5 py-1 rounded-lg border text-[10px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[46px] h-auto leading-tight ${
                      isOpen
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                        : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40'
                    }`}
                  >
                    <span className="min-w-0 whitespace-normal break-words">{v.code} • {shortHindi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {visibleShodashavargaDivision !== null && (
            <div
              id="shodashavarga-active-chart"
              role="tabpanel"
              data-testid="shodashavarga-active-chart"
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
            >
              <div className="lg:col-span-7 bg-white p-1 sm:p-3 rounded-2xl border border-[#E2ECE8] shadow-xs">
                <div className="max-w-[540px] mx-auto w-full">
                  <KundliChart
                    planets={[...vargaChart.planets, ...visibleExtrasForDivision(vargaChart.varga.division, vargaChart.ascendant.signIndex)]}
                    ascendant={vargaChart.ascendant}
                    chartTitle={vargaChart.varga.hindiName}
                    hideHeaderTitle={true}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-white p-3.5 sm:p-4 rounded-2xl border border-[#E2ECE8] shadow-xs space-y-2.5">
                <h4 className="font-bold text-[#163B39] text-xs sm:text-sm border-b border-[#E2ECE8] pb-2 flex items-center justify-between">
                  <span>{vargaChart.varga.code} ग्रह एवं भाव स्थिति</span>
                  <span className="text-xs text-[#0F766E]">राशि • भाव</span>
                </h4>
                <div className="divide-y divide-gray-100 text-xs">
                  <div className="py-1.5 flex items-center justify-between bg-[#F6FBF9]/70 px-2 rounded-lg">
                    <span className="font-extrabold text-[#0F766E]">वर्ग लग्न</span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#0F766E] font-bold">{vargaChart.ascendant.signHindiName}</span>
                      <span className="w-6 text-center font-bold text-white bg-[#0F766E] py-0.5 rounded">
                        1
                      </span>
                    </div>
                  </div>
                  {vargaChart.planets.map(p => (
                    <div key={p.id} className="py-1.5 flex items-center justify-between">
                      <span className="font-bold text-[#163B39] flex items-center gap-1">
                        <span>{getVedicGrahaHindiName(p.id, p.hindiName)}</span>
                        {p.isVargottama && (
                          <span className="text-[9px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-1 rounded font-bold">
                            वर्गोत्तम
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-[#C69C45] font-semibold">{p.signHindiName}</span>
                        <span className="w-6 text-center font-bold text-[#0F766E] bg-[#F6FBF9] py-0.5 rounded">
                          {p.house}
                        </span>
                      </div>
                    </div>
                  ))}
                  {visibleExtrasForDivision(vargaChart.varga.division, vargaChart.ascendant.signIndex).map(point => <div key={point.id} data-testid={`varga-extra-${point.id}`} className="py-1.5 flex justify-between gap-2">
                    <span className="font-bold">{point.hindiName}</span><span>राशि {ZODIAC_SIGNS[point.signIndex]?.hindiName} · भाव {point.house}</span>
                  </div>)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 12: 📜 पंचांग विवरण */}
      {activeTab === 'PanchangVivaran' && (
        <KundliPanchangVivaranPanel
          birthCacheKey={birthCacheKey}
          personName={personName}
          gender={gender}
          birthDate={birthDate}
          birthTime={birthTime}
          selectedCity={selectedCity}
          ayanamsha={ayanamsha}
          parsedDate={parsedDate}
          chartData={chartData}
          onBackToLagna={() => setActiveTab('Charts')}
        />
      )}

      {/* TAB 12B: प्रश्न कुंडली */}
      {activeTab === 'Prashna' && (
        <div data-testid="d1-section-prashna" className="space-y-3 animate-fade-in">
          <DeferredKundliPanel>
            <PrashnaViewer
              onBack={() => setActiveTab('Charts')}
              initialCity={selectedCity}
            />
          </DeferredKundliPanel>
        </div>
      )}

      {/* TAB 15: सेटिंग (Advanced Kundli & Calculation Settings — Full Screen View) */}
      {activeTab === 'Setting' &&
        (typeof document !== 'undefined'
          ? createPortal(
              <div
                data-testid="d1-section-setting"
                className="fixed inset-0 z-[9990] bg-[#F6FBF9] overflow-y-auto flex flex-col text-xs font-devanagari"
              >
                {/* Full-Screen Top Sticky Header */}
                <header className="sticky top-0 z-20 bg-white border-b border-[#E2ECE8] shadow-2xs shrink-0">
                  <div className="max-w-4xl mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      
                      <h4 className="font-extrabold text-[#163B39] text-sm sm:text-base flex items-center gap-1.5 truncate">
                        <Settings className="w-4 h-4 text-[#0F766E] shrink-0" />
                        <span className="truncate">कुंडली गणना एवं प्रदर्शन सेटिंग्स</span>
                      </h4>
                    </div>
                    <button
                      type="button"
                      data-testid="kundli-setting-fullscreen-close-btn"
                      onClick={() => setActiveTab('Charts')}
                      className="flex items-center gap-1 text-xs font-bold text-[#0F766E] bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 border border-[#E2ECE8] px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors shrink-0"
                    >
                      <span>बंद करें</span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </header>

                <div className="flex-1 w-full max-w-4xl mx-auto p-3.5 sm:p-5 pb-12">
                  <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-3">

          {/* 4-Column Sub-Tab Selector (40–44px height, 4–5px gap) */}
          <div
            data-testid="kundli-setting-subtab-grid"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-[5px]"
          >
            {[
              { key: 'ayanamsha', label: 'अयनांश व पद्धति' },
              { key: 'display', label: 'चार्ट व दृश्य' },
              { key: 'dasha_standards', label: 'दशा व वर्षमान' },
              { key: 'record', label: 'जातक अभिलेख' }
            ].map(st => (
              <button
                key={st.key}
                type="button"
                data-testid={`kundli-setting-subtab-${st.key}`}
                onClick={() => setSettingSubTab(st.key as any)}
                className={`px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[42px] h-[42px] leading-[1.15] ${
                  settingSubTab === st.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          {/* Sub-Tab 1: अयनांश व भाव पद्धति */}
          {settingSubTab === 'ayanamsha' && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-extrabold text-[#163B39] text-xs sm:text-sm">
                    शास्त्रीय अयनांश चयन (Ayanamsha System)
                  </span>
                  <span className="text-[11px] font-bold text-[#0F766E] bg-white px-2 py-0.5 rounded border border-[#E2ECE8]">
                    वर्तमान अयनांश मान: {chartData.ayanamsha.toFixed(4)}° ({chartData.ayanamshaName})
                  </span>
                </div>
                <div data-testid="setting-ayanamsha-selector" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      key: 'Lahiri' as const,
                      name: 'लहिड़ी (Chitrapaksha / Lahiri)',
                      desc: 'NCPA शासकीय मानक, सर्वाधिक मान्य शास्त्रीय वैदिक अयनांश',
                      val: '24° 10\' 35"'
                    },
                    {
                      key: 'KP' as const,
                      name: 'के.पी. (Krishnamurti Padhdhati)',
                      desc: 'प्रो. के.एस. कृष्णमूर्ति पद्धति एवं उप-स्वामी प्रणाली',
                      val: '24° 04\' 12"'
                    },
                    {
                      key: 'Raman' as const,
                      name: 'बी.वी. रमण (B.V. Raman)',
                      desc: 'डॉ. बी.वी. रमण सम्मत पंचांग एवं फलादेश मानक',
                      val: '22° 47\' 10"'
                    }
                  ].map(item => (
                    <button
                      key={item.key}
                      type="button"
                      data-testid={`setting-ayanamsha-btn-${item.key.toLowerCase()}`}
                      onClick={() => handleAyanamshaSettingChange(item.key)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        ayanamsha === item.key
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-white hover:bg-[#CCFBF1]/30 text-[#163B39] border-[#E2ECE8]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-xs mb-1">
                        <span>{item.name}</span>
                        {ayanamsha === item.key && <Check className="w-3.5 h-3.5 text-white" />}
                      </div>
                      <div className={`text-[10px] leading-tight ${ayanamsha === item.key ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                        {item.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2">
                <span className="font-extrabold text-[#163B39] text-xs sm:text-sm block">
                  भाव स्पष्ट प्रणाली (House System)
                </span>
                <div data-testid="setting-housesystem-selector" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'WholeSign' as const, name: 'समस्त राशि = एक भाव (Whole Sign)', desc: 'क्लासिकल पाराशरी पद्धति — 1 राशि = 1 संपूर्ण भाव' },
                    { key: 'Placidus' as const, name: 'प्लासिडस (Placidus)', desc: 'के.पी. एवं चलित कुंडली संधि पद्धति' },
                    { key: 'Equal' as const, name: 'समान भाव (Equal Houses 30°)', desc: 'लग्न स्पष्ट बिंदु से प्रत्येक भाव 30 अंश' }
                  ].map(hs => (
                    <button
                      key={hs.key}
                      type="button"
                      data-testid={`setting-house-btn-${hs.key.toLowerCase()}`}
                      onClick={() => {
                        setHouseSystemSetting(hs.key);
                        refreshAllCalculations();
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        houseSystemSetting === hs.key
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-white hover:bg-[#CCFBF1]/30 text-[#163B39] border-[#E2ECE8]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-xs mb-0.5">
                        <span>{hs.name}</span>
                        {houseSystemSetting === hs.key && <Check className="w-3.5 h-3.5 text-white" />}
                      </div>
                      <div className={`text-[10px] ${houseSystemSetting === hs.key ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                        {hs.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2">
                <span className="font-extrabold text-[#163B39] text-xs sm:text-sm block">
                  राहु-केतु गणना मानक (Rahu-Ketu Nodes)
                </span>
                <div data-testid="setting-nodetype-selector" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { key: 'Mean' as const, name: 'माध्यम राहु-केतु (Mean Nodes)', desc: 'पारंपरिक पंचांग एवं शास्त्र सम्मत मानक' },
                    { key: 'True' as const, name: 'स्पष्ट राहु-केतु (True Nodes)', desc: 'सूक्ष्म खगोलीय वास्तविक गति' }
                  ].map(n => (
                    <button
                      key={n.key}
                      type="button"
                      data-testid={`setting-node-btn-${n.key.toLowerCase()}`}
                      onClick={() => {
                        setNodeTypeSetting(n.key);
                        refreshAllCalculations();
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        nodeTypeSetting === n.key
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-white hover:bg-[#CCFBF1]/30 text-[#163B39] border-[#E2ECE8]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-xs mb-0.5">
                        <span>{n.name}</span>
                        {nodeTypeSetting === n.key && <Check className="w-3.5 h-3.5 text-white" />}
                      </div>
                      <div className={`text-[10px] ${nodeTypeSetting === n.key ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                        {n.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 2: चार्ट व दृश्य सेटिंग्स */}
          {settingSubTab === 'display' && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      के.पी. भाव सक्रियता % ओवरले (KP House Activation)
                    </strong>
                    
                  </div>
                  <button
                    type="button"
                    data-testid="setting-toggle-house-activation"
                    onClick={handleToggleHouseActivationPercent}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      showHouseActivationPercent
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-[#163B39] border-[#E2ECE8]'
                    }`}
                  >
                    {showHouseActivationPercent ? 'सक्रिय (ON)' : 'निष्क्रिय (OFF)'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      कुंडली चक्र शैली (Kundli Chart Style)
                    </strong>
                    
                  </div>
                  <span className="text-[11px] font-bold text-[#0F766E] px-2 py-0.5 rounded bg-white border border-[#E2ECE8]">
                    उत्तर भारतीय (स्थायी)
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      ग्रह अंश एवं गति प्रदर्शन (Degrees & Speed Format)
                    </strong>
                    <span className="text-[11px] text-[#4A6B68]">
                      स्पष्ट अंश, कला-विकला (e.g. 15°24'12") एवं दैनिक गति (कला/दिन)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#0F766E] px-2 py-0.5 rounded bg-white border border-[#E2ECE8]">
                    कला-विकला सहित
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      वक्री (Retrograde) एवं अस्त (Combust) मार्कर
                    </strong>
                    <span className="text-[11px] text-[#4A6B68]">
                      चार्ट और स्पष्ट ग्रह सारणी में स्पष्ट संकेतक बैज
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#0F766E] px-2 py-0.5 rounded bg-white border border-[#E2ECE8]">
                    सदा सक्रिय
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 3: दशा व वर्षमान सेटिंग्स */}
          {settingSubTab === 'dasha_standards' && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      विंशोत्तरी दशा वर्षमान (Year Length)
                    </strong>
                    <span className="text-[11px] text-[#4A6B68]">
                      दशा तारीखों के लिए 1 वर्ष = {DASHA_YEAR_CONVENTION.days} दिन (औसत ग्रेगोरियन वर्ष; सूर्य संक्रांति-क्षण की गणना नहीं)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#0F766E] px-2 py-0.5 rounded bg-white border border-[#E2ECE8]">
                    {DASHA_YEAR_CONVENTION.days} दिन/वर्ष
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      दशा पदानुक्रम स्तर (Vimshottari Hierarchy)
                    </strong>
                    
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Dasha')}
                    className="text-[11px] font-bold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    दशा देखें →
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2ECE8]">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      योगिनी दशा प्रणाली (Yogini Dasha 36 Years)
                    </strong>
                    
                  </div>
                  <span className="text-[11px] font-bold text-[#0F766E] px-2 py-0.5 rounded bg-white border border-[#E2ECE8]">
                    सक्रिय
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-xs sm:text-sm text-[#163B39] block">
                      गोचर ग्रहस्थिति संदर्भ (Transit Reference)
                    </strong>
                    <span className="text-[11px] text-[#4A6B68]">
                      जन्मकालीन चन्द्र राशि से गोचर (बृहत्पाराशर एवं फलदीपिका मानक)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Gochar')}
                    className="text-[11px] font-bold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    गोचर देखें →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 4: जातक अभिलेख व बैकअप */}
          {settingSubTab === 'record' && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2">
                <span className="font-extrabold text-[#163B39] text-xs sm:text-sm block">
                  वर्तमान सक्रिय कुंडली विवरण (Active Kundli Metadata)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[11px] text-[#4A6B68] block">जातक का नाम:</span>
                    <strong className="text-[#163B39]">{personName || 'अनाम जातक'}</strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[11px] text-[#4A6B68] block">जन्म तिथि एवं समय:</span>
                    <strong className="text-[#163B39]">{birthDateDisplay} • {birthTime}</strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[11px] text-[#4A6B68] block">जन्म स्थान एवं निर्देशांक:</span>
                    <strong className="text-[#163B39]">
                      {formatBirthPlaceCleanLabel(selectedCity)} ({selectedCity.latitude.toFixed(2)}°, {selectedCity.longitude.toFixed(2)}°)
                    </strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[11px] text-[#4A6B68] block">समय-क्षेत्र एवं अयनांश:</span>
                    <strong className="text-[#163B39]">
                      {selectedCity.timezoneId} (UTC+{selectedCity.timezone}) • {ayanamsha}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                  <span className="text-[11px] text-[#4A6B68] font-mono">
                    ID: {activeKundliId || 'नवीन (Auto-Saved on View)'}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#0F766E] font-bold px-2 py-0.5 bg-[#CCFBF1]/40 rounded-lg border border-[#0F766E]/20">
                    <Check className="w-3.5 h-3.5" />
                    <span>लोकल स्टोरेज एवं IndexedDB में सुरक्षित</span>
                  </div>
                </div>
              </div>


              {/* IndexedDB Offline Local Cache Status & Controls */}
              <div
                data-testid="kundli-indexeddb-status-card"
                className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#163B39] text-xs sm:text-sm flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                    <span>IndexedDB ऑफ़लाइन लोकल कैश (कुंडली एवं पंचांग)</span>
                  </span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#CCFBF1]/70 text-[#0F766E]">
                    {idbCacheStats.backend === 'indexeddb' ? 'IndexedDB सक्रिय' : 'Memory कैश'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[10px] text-[#4A6B68] block">कैश्ड कुंडलियाँ:</span>
                    <strong className="text-[#0F766E] text-sm" style={{ fontWeight: 800 }}>
                      {Math.max(savedKundlis.length, idbCacheStats.kundliHistoryCount)}
                    </strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[10px] text-[#4A6B68] block">कुंडली स्नैपशॉट:</span>
                    <strong className="text-[#0F766E] text-sm" style={{ fontWeight: 800 }}>
                      {idbCacheStats.kundliSnapshotCount}
                    </strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[10px] text-[#4A6B68] block">कैश्ड पंचांग:</span>
                    <strong className="text-[#0F766E] text-sm" style={{ fontWeight: 800 }}>
                      {idbCacheStats.panchangCacheCount}
                    </strong>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#E2ECE8]">
                    <span className="text-[10px] text-[#4A6B68] block">L2 गणना कैश:</span>
                    <strong className="text-[#0F766E] text-sm" style={{ fontWeight: 800 }}>
                      {idbCacheStats.calculationL2Count}
                    </strong>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="kundli-indexeddb-sync-btn"
                      onClick={() => {
                        void (async () => {
                          await syncSavedKundlisWithIndexedDb();
                          refreshSavedKundlis();
                        })();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#CCFBF1]/50 border border-[#E2ECE8] text-[11px] font-bold text-[#0F766E] cursor-pointer"
                    >
                      कैश सिंक करें
                    </button>
                    <button
                      type="button"
                      data-testid="kundli-indexeddb-clear-btn"
                      disabled={cacheClearStatus === 'clearing'}
                      onClick={() => {
                        setCacheClearStatus('clearing');
                        void (async () => {
                          try {
                            await clearPersistentCalculationCaches();
                            setCacheClearStatus('done');
                          } catch {
                            setCacheClearStatus('error');
                          } finally {
                            refreshSavedKundlis();
                          }
                        })();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-[#E2ECE8] text-[11px] font-bold text-rose-700 cursor-pointer"
                    >
                      {cacheClearStatus === 'clearing' ? 'कैश साफ़ हो रहा है…' : 'गणना/पंचांग कैश साफ़ करें'}
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-[#4A6B68]">इससे RAM, IndexedDB गणना, पंचांग और अस्थायी कुंडली स्नैपशॉट हटेंगे; सहेजी गई कुंडली रिकॉर्ड नहीं मिटेंगे।</p>
                {cacheClearStatus === 'done' && <p role="status" className="text-xs text-green-800">गणना एवं पंचांग कैश साफ़ हुआ।</p>}
                {cacheClearStatus === 'error' && <p role="alert" className="text-xs text-red-700">कैश पूरी तरह साफ़ नहीं हो सका। कृपया पुनः प्रयास करें।</p>}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">

                <button
                  type="button"
                  data-testid="setting-share-kundli-btn"
                  onClick={() => handleOpenShareModal('text')}
                  className="px-3 py-2.5 rounded-xl bg-[#C69C45] hover:bg-[#B38B38] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>कुंडली शेयर / टेक्स्ट</span>
                </button>
              </div>
            </div>
          )}
            </div>
          </div>
        </div>,
        document.body
      )
    : null)}
      </>
      )}
      </div>
    </div>
  );
});
