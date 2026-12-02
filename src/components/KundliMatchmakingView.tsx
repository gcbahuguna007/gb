/**
 * Kundli Matching Component (कुंडली मिलान / अष्टकूट 36 गुण मिलान)
 * Designed to match the New Kundli screen layout:
 * - Two identical compact forms for Groom (वर) and Bride (वधू / कन्या)
 * - Each with 5 inline fields: नाम, जन्म तिथि, जन्म समय, लिंग, जन्म स्थान
 * - Matchmaking has an independent couple-details paste workflow and saved-kundli selection
 * - Offline Location Database search dropdown for birth place
 * - Single primary button "मिलान दिखाएँ" below the forms
 * - Preserves the complete Ashtakoot 36-Guna, D1 Charts, Manglik Dosha & Remedies engine
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { BhakootOtherPanel } from './BhakootOtherPanel.tsx';
import { OfflineCoupleBirthPaste } from './OfflineCoupleBirthPaste.tsx';
import {
  calculateKundliMatchingFromProfiles,
  MatchingResult,
  MatchingResultWithProfiles
} from '../engine/matchmakingEngine.ts';
import { getOrComputeDerived } from '../engine/calculationCache.ts';
import { exportMatchmakingPdf, buildMatchmakingPdfSnapshot } from '../engine/matchmakingPdfReport.ts';
import { safeCopyToClipboard } from '../utils/kundliShareUtils.ts';
import { ScreenExportMenu, SCREEN_EXPORT_EVENT, MATCHING_RESULT_VISIBILITY_EVENT } from './ScreenExportMenu.tsx';
import { KundliChart } from './KundliChart.tsx';
import { OFFLINE_CITIES, CityLocation } from '../engine/citiesData.ts';
import { queryLocations } from '../engine/locationDatabase.ts';
import {
  getSavedKundlis, saveKundliRecord, normalizeBirthTimeString,
  DEFAULT_KUNDLI_CALCULATION_SETTINGS,
  type KundliCalculationSettings, type SavedKundli, type SaveKundliInput
} from '../engine/kundliStorageEngine.ts';
import { DdMmYyyyDateField } from './DdMmYyyyDateField.tsx';
import { AnalogClockTimePicker } from './AnalogClockTimePicker.tsx';
import { formatIsoToDdMmYyyy } from '../engine/dateOfBirthEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { validateMatchmakingBirthDetails } from '../engine/matchmakingBirthValidation.ts';
import { useFullscreenDialogFocus } from '../hooks/useFullscreenDialogFocus.ts';
import { recordRecentLocation } from '../engine/smartLocationSearchEngine.ts';
import { getDefaultLocation, subscribeToDefaultLocation } from '../engine/timezoneEngine.ts';
import { CheckCircle, Sparkles, FolderOpen, ClipboardPaste, ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  onBack?: () => void;
}

export type MatchResultTabKey = 'guna' | 'groom' | 'bride';

export const MATCH_RESULT_TABS: readonly { key: MatchResultTabKey; label: string }[] = [
  { key: 'guna', label: 'गुण मिलान' },
  { key: 'groom', label: 'वर कुंडली' },
  { key: 'bride', label: 'वधू कुंडली' }
] as const;

export function resolveNextMatchTabOnSwipe(
  currentTab: MatchResultTabKey,
  deltaX: number,
  deltaY: number,
  minSwipeDistancePx: number = 42
): MatchResultTabKey {
  if (Math.abs(deltaX) < minSwipeDistancePx) return currentTab;
  if (Math.abs(deltaY) > Math.abs(deltaX) * 0.85) return currentTab;

  const currentIndex = MATCH_RESULT_TABS.findIndex(t => t.key === currentTab);
  if (currentIndex === -1) return currentTab;

  // Swipe left (deltaX < 0) -> next tab; Swipe right (deltaX > 0) -> previous tab
  if (deltaX < 0 && currentIndex < MATCH_RESULT_TABS.length - 1) {
    return MATCH_RESULT_TABS[currentIndex + 1].key;
  }
  if (deltaX > 0 && currentIndex > 0) {
    return MATCH_RESULT_TABS[currentIndex - 1].key;
  }
  return currentTab;
}

export function formatCoupleManglikSentence(
  groomName: string,
  brideName: string,
  matchResult: MatchingResult
): string {
  const gManglik = matchResult.groomManglik;
  const bManglik = matchResult.brideManglik;
  if (!gManglik.isEvaluated || !bManglik.isEvaluated) {
    return 'सत्यापित मंगल और लग्न के जन्म-डेटा के बिना मांगलिक स्थिति की गणना नहीं हुई है।';
  }
  if (gManglik.isManglik && bManglik.isManglik) {
    const isHigh = gManglik.intensity === 'Severe' || bManglik.intensity === 'Severe';
    return `${groomName} और ${brideName} की कुण्डली में ${isHigh ? 'उच्च मंगल दोष' : 'मंगल दोष'} है (उभय मांगलिक सामंजस्य)।`;
  }
  if (gManglik.isManglik && !bManglik.isManglik) {
    const intensityLabel = gManglik.intensity === 'Severe' ? 'उच्च मंगल दोष' : 'मंगल दोष';
    return `${groomName} की कुण्डली में ${intensityLabel} है तथा ${brideName} की कुण्डली मंगल दोष से मुक्त है।`;
  }
  if (!gManglik.isManglik && bManglik.isManglik) {
    const intensityLabel = bManglik.intensity === 'Severe' ? 'उच्च मंगल दोष' : 'मंगल दोष';
    return `${brideName} की कुण्डली में ${intensityLabel} है तथा ${groomName} की कुण्डली मंगल दोष से मुक्त है।`;
  }
  if (gManglik.hasCancellation || bManglik.hasCancellation) {
    return `${groomName} और ${brideName} की कुण्डली में लग्न से मंगल दोष का शास्त्रीय परिहार दर्ज है; चन्द्र लग्न के संकेत अलग देखें।`;
  }
  if (gManglik.isMoonManglik || bManglik.isMoonManglik) {
    const partners=[gManglik.isMoonManglik?groomName:'',bManglik.isMoonManglik?brideName:'']
      .filter(Boolean).join(' तथा ');
    return `लग्न से सक्रिय मंगल दोष नहीं है; ${partners} की कुण्डली में चन्द्र लग्न से मंगल दोष का आंशिक संकेत है।`;
  }
  return `${groomName} और ${brideName} की कुण्डली में मंगल दोष नहीं है।`;
}

function formatBirthPlaceCleanLabel(city: CityLocation): string {
  const baseHindi = (city.hindiName || city.name || '').split(' (')[0].trim();
  const stateOrCountry = city.stateHindi || city.state || city.countryHindi || city.country || '';
  return stateOrCountry ? `${baseHindi}, ${stateOrCountry}` : baseHindi;
}

/** A search label is not a confirmed location; never silently pick the first suggestion. */
export function validateConfirmedMatchmakingBirthplace(
  enteredLabel: string, selectedCity: CityLocation, partnerLabel: string
): string | null {
  return enteredLabel.trim() === formatBirthPlaceCleanLabel(selectedCity)
    ? null
    : `${partnerLabel} का जन्मस्थान सूची से चुनकर पुष्टि करें।`;
}

export function resolveSavedKundliAutoFill(
  found: SavedKundli,
  defaultGender: 'पुरुष' | 'स्त्री'
): {
  name: string;
  birthDate: string;
  birthTime: string;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
  city: CityLocation;
  placeLabel: string;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  calculationSettings: KundliCalculationSettings;
} {
  const updatedCity: CityLocation = {
    ...found.city,
    latitude: found.coordinates?.latitude ?? found.city.latitude,
    longitude: found.coordinates?.longitude ?? found.city.longitude,
    timezone: found.timezoneOffset ?? found.city.timezone,
    timezoneId: found.timezoneId || found.city.timezoneId
  };
  return {
    name: found.personName,
    birthDate: found.birthDate,
    birthTime: found.birthTime,
    gender: defaultGender,
    city: updatedCity,
    placeLabel: formatBirthPlaceCleanLabel(updatedCity),
    ayanamsha: found.ayanamsha,
    calculationSettings: found.calculationSettings
  };
}

export function autoSaveMatchmakingCoupleKundlis(params: {
  groomName: string;
  groomDate: string;
  groomTime: string;
  groomCity: CityLocation;
  groomExistingId?: string;
  groomAyanamsha?: 'Lahiri' | 'Raman' | 'KP';
  groomCalculationSettings?: KundliCalculationSettings;
  brideName: string;
  brideDate: string;
  brideTime: string;
  brideCity: CityLocation;
  brideExistingId?: string;
  brideAyanamsha?: 'Lahiri' | 'Raman' | 'KP';
  brideCalculationSettings?: KundliCalculationSettings;
}): {
  groomKundli?: SavedKundli;
  brideKundli?: SavedKundli;
  list: SavedKundli[];
} {
  const stored = getSavedKundlis();
  const savePartner = (
    name: string, birthDate: string, birthTime: string, city: CityLocation,
    selectedId: string | undefined, ayanamsha: 'Lahiri' | 'Raman' | 'KP',
    calculationSettings: KundliCalculationSettings, defaultGender: 'पुरुष' | 'स्त्री'
  ) => {
    const existing = stored.find(k => k.id === selectedId);
    // Matchmaking must NEVER silently rewrite the person's original Kundli.
    // When the form is unchanged, reuse it; if edited, save a separate record.
    const unchanged = existing &&
      existing.personName.trim() === name.trim() &&
      existing.birthDate === birthDate &&
      normalizeBirthTimeString(existing.birthTime) === normalizeBirthTimeString(birthTime) &&
      existing.coordinates.latitude === city.latitude &&
      existing.coordinates.longitude === city.longitude &&
      existing.timezoneId === city.timezoneId &&
      existing.ayanamsha === ayanamsha &&
      existing.calculationSettings.houseSystem === calculationSettings.houseSystem &&
      existing.calculationSettings.nodeType === calculationSettings.nodeType &&
      (existing.calculationSettings.defaultDivision ?? 1) ===
        (calculationSettings.defaultDivision ?? 1);
    if (unchanged) return { kundli: existing };
    const input: SaveKundliInput = {
      personName: name.trim(), gender: existing?.gender ?? defaultGender,
      birthDate, birthTime, locationId: city.locationId,
      city, coordinates: { latitude: city.latitude, longitude: city.longitude },
      timezoneId: city.timezoneId, timezoneOffset: city.timezone,
      ayanamsha, calculationSettings
    };
    // No explicit existingId: edited matchmaking details are a new chart.
    return saveKundliRecord(input);
  };

  const groomRes = savePartner(params.groomName, params.groomDate, params.groomTime,
    params.groomCity, params.groomExistingId,
    params.groomAyanamsha ?? 'Lahiri',
    params.groomCalculationSettings ?? DEFAULT_KUNDLI_CALCULATION_SETTINGS,'पुरुष');
  const brideRes = savePartner(params.brideName, params.brideDate, params.brideTime,
    params.brideCity, params.brideExistingId,
    params.brideAyanamsha ?? 'Lahiri',
    params.brideCalculationSettings ?? DEFAULT_KUNDLI_CALCULATION_SETTINGS,'स्त्री');

  return {
    groomKundli: groomRes.kundli,
    brideKundli: brideRes.kundli,
    list: getSavedKundlis()
  };
}

// Preserved reference labels for compact form layout audit compatibility:
// जन्म नक्षत्र: | नक्षत्र चरण: | जन्म लग्न: | मंगल भाव: | अयनांश:
export const MATCHMAKING_COMPACT_LABELS = {
  name: 'नाम:',
  dob: 'जन्म तिथि:',
  tob: 'जन्म समय:',
  gender: 'लिंग:',
  pob: 'जन्म स्थान:',
  ayanamsha: 'अयनांश:',
  nakshatra: 'जन्म नक्षत्र:',
  pada: 'नक्षत्र चरण:',
  lagna: 'जन्म लग्न:',
  marsHouse: 'मंगल भाव:'
} as const;

// Keep the public function import path compatible with older tests and modules.
export { validateMatchmakingBirthDetails } from '../engine/matchmakingBirthValidation.ts';

export const KundliMatchmakingView: React.FC<Props> = () => {
  const hasGroomCustomCityRef = useRef<boolean>(false);
  const hasBrideCustomCityRef = useRef<boolean>(false);

  // Groom inputs (वर)
  const [groomName, setGroomName] = useState('');
  const [groomDate, setGroomDate] = useState('');
  const [groomTime, setGroomTime] = useState('');
  const [groomAyanamsha, setGroomAyanamsha] = useState<'Lahiri' | 'Raman' | 'KP'>('Lahiri');
  const [groomCalculationSettings, setGroomCalculationSettings] =
    useState<KundliCalculationSettings>({ ...DEFAULT_KUNDLI_CALCULATION_SETTINGS });
  const [groomGender, setGroomGender] = useState<'पुरुष' | 'स्त्री' | 'अन्य'>('पुरुष');
  const [groomCity, setGroomCity] = useState<CityLocation>(() => getDefaultLocation() || OFFLINE_CITIES[0]);
  const [groomPlaceSearch, setGroomPlaceSearch] = useState(() =>
    formatBirthPlaceCleanLabel(getDefaultLocation() || OFFLINE_CITIES[0])
  );
  const [isGroomPlaceOpen, setIsGroomPlaceOpen] = useState(false);
  const [isGroomSavedListOpen, setIsGroomSavedListOpen] = useState(false);
  const [groomSavedId, setGroomSavedId] = useState('');

  // Bride inputs (वधू / कन्या)
  const [brideName, setBrideName] = useState('');
  const [brideDate, setBrideDate] = useState('');
  const [brideTime, setBrideTime] = useState('');
  const [brideAyanamsha, setBrideAyanamsha] = useState<'Lahiri' | 'Raman' | 'KP'>('Lahiri');
  const [brideCalculationSettings, setBrideCalculationSettings] =
    useState<KundliCalculationSettings>({ ...DEFAULT_KUNDLI_CALCULATION_SETTINGS });
  const [formError, setFormError] = useState('');
  const [brideGender, setBrideGender] = useState<'पुरुष' | 'स्त्री' | 'अन्य'>('स्त्री');
  const [brideCity, setBrideCity] = useState<CityLocation>(() => getDefaultLocation() || OFFLINE_CITIES[4]);
  const [bridePlaceSearch, setBridePlaceSearch] = useState(() =>
    formatBirthPlaceCleanLabel(getDefaultLocation() || OFFLINE_CITIES[4])
  );
  const [isBridePlaceOpen, setIsBridePlaceOpen] = useState(false);
  const [isBrideSavedListOpen, setIsBrideSavedListOpen] = useState(false);
  const [brideSavedId, setBrideSavedId] = useState('');

  useEffect(() => {
    const def = getDefaultLocation();
    if (!hasGroomCustomCityRef.current && !groomSavedId) {
      setGroomCity(def);
    }
    if (!hasBrideCustomCityRef.current && !brideSavedId) {
      setBrideCity(def);
    }
    return subscribeToDefaultLocation((newDefault) => {
      if (!hasGroomCustomCityRef.current && !groomSavedId) {
        setGroomCity(newDefault);
      }
      if (!hasBrideCustomCityRef.current && !brideSavedId) {
        setBrideCity(newDefault);
      }
    });
  }, [groomSavedId, brideSavedId]);

  const [savedKundlis, setSavedKundlis] = useState<SavedKundli[]>([]);
  const [isCouplePasteOpen, setIsCouplePasteOpen] = useState<boolean>(false);
  const [isResultPageOpen, setIsResultPageOpen] = useState<boolean>(false);
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [pdfExportError, setPdfExportError] = useState('');
  const [pdfExportSuccess, setPdfExportSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<MatchResultTabKey>('guna');
  const [isOtherOpen, setIsOtherOpen] = useState(false);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const matchSubmitRef = useRef<HTMLButtonElement | null>(null);
  const groomSavedBoxRef = useRef<HTMLDivElement | null>(null);
  const brideSavedBoxRef = useRef<HTMLDivElement | null>(null);
  const groomPlaceBoxRef = useRef<HTMLDivElement | null>(null);
  const bridePlaceBoxRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const refreshSavedKundlisList = () => {
    try {
      setSavedKundlis(getSavedKundlis());
    } catch {
      setSavedKundlis([]);
    }
  };

  useEffect(() => {
    refreshSavedKundlisList();
  }, []);

  // Close saved Kundli dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (groomSavedBoxRef.current && !groomSavedBoxRef.current.contains(e.target as Node)) {
        setIsGroomSavedListOpen(false);
      }
      if (brideSavedBoxRef.current && !brideSavedBoxRef.current.contains(e.target as Node)) {
        setIsBrideSavedListOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync place search display when city state updates
  useEffect(() => {
    setGroomPlaceSearch(formatBirthPlaceCleanLabel(groomCity));
  }, [groomCity]);

  useEffect(() => {
    setBridePlaceSearch(formatBirthPlaceCleanLabel(brideCity));
  }, [brideCity]);

  const handleSelectGroomPlace = (city: CityLocation) => {
    hasGroomCustomCityRef.current = true;
    setGroomCity(city);
    setGroomPlaceSearch(formatBirthPlaceCleanLabel(city));
    setIsGroomPlaceOpen(false);
    // Recent-location storage is optional; failure must not block selection.
    try { recordRecentLocation(city); } catch { /* Selection is already committed. */ }
  };

  const handleSelectBridePlace = (city: CityLocation) => {
    hasBrideCustomCityRef.current = true;
    setBrideCity(city);
    setBridePlaceSearch(formatBirthPlaceCleanLabel(city));
    setIsBridePlaceOpen(false);
    // Recent-location storage is optional; failure must not block selection.
    try { recordRecentLocation(city); } catch { /* Selection is already committed. */ }
  };

  const applySavedKundliToGroom = (kundliId: string) => {
    setGroomSavedId(kundliId);
    const list = savedKundlis.length > 0 ? savedKundlis : getSavedKundlis();
    const found = list.find(k => k.id === kundliId);
    if (!found) return;
    const filled = resolveSavedKundliAutoFill(found, 'पुरुष');
    setGroomName(filled.name);
    setGroomDate(filled.birthDate);
    setGroomTime(filled.birthTime);
    setGroomGender(filled.gender);
    setGroomCity(filled.city);
    setGroomAyanamsha(filled.ayanamsha);
    setGroomCalculationSettings(filled.calculationSettings);
    setGroomPlaceSearch(filled.placeLabel);
    setIsGroomSavedListOpen(false);
  };

  const applySavedKundliToBride = (kundliId: string) => {
    setBrideSavedId(kundliId);
    const list = savedKundlis.length > 0 ? savedKundlis : getSavedKundlis();
    const found = list.find(k => k.id === kundliId);
    if (!found) return;
    const filled = resolveSavedKundliAutoFill(found, 'स्त्री');
    setBrideName(filled.name);
    setBrideDate(filled.birthDate);
    setBrideTime(filled.birthTime);
    setBrideGender(filled.gender);
    setBrideCity(filled.city);
    setBrideAyanamsha(filled.ayanamsha);
    setBrideCalculationSettings(filled.calculationSettings);
    setBridePlaceSearch(filled.placeLabel);
    setIsBrideSavedListOpen(false);
  };

  // Compute charts and matching preserving both partners' exact birth data, coordinates, IANA timezone & DST
  const matchingCalculation = useMemo((): {
    result: MatchingResultWithProfiles | null; error: string | null
  } => {
    if (validateMatchmakingBirthDetails(groomName, groomDate, groomTime, groomCity) ||
        validateMatchmakingBirthDetails(brideName, brideDate, brideTime, brideCity)) {
      return { result: null, error: null };
    }
    const matchKey = `match-v2:${groomDate}|${groomTime}|${groomCity.latitude}|${groomCity.longitude}|${groomCity.timezone}|${groomCity.timezoneId}|${groomAyanamsha}|${JSON.stringify(groomCalculationSettings)}||${brideDate}|${brideTime}|${brideCity.latitude}|${brideCity.longitude}|${brideCity.timezone}|${brideCity.timezoneId}|${brideAyanamsha}|${JSON.stringify(brideCalculationSettings)}`;
    try {
      return { result: getOrComputeDerived(matchKey, () =>
        calculateKundliMatchingFromProfiles(
          {
            name: 'वर',
            birthDate: groomDate,
            birthTime: groomTime,
            city: groomCity,
            latitude: groomCity.latitude,
            longitude: groomCity.longitude,
            timezoneId: groomCity.timezoneId,
            timezoneOffsetHours: groomCity.timezone,
            ayanamsha: groomAyanamsha,
            calculationSettings: groomCalculationSettings
          },
          {
            name: 'कन्या',
            birthDate: brideDate,
            birthTime: brideTime,
            city: brideCity,
            latitude: brideCity.latitude,
            longitude: brideCity.longitude,
            timezoneId: brideCity.timezoneId,
            timezoneOffsetHours: brideCity.timezone,
            ayanamsha: brideAyanamsha,
            calculationSettings: brideCalculationSettings
          }
        )
      ), error: null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? `मिलान गणना में समस्या: ${error.message}` :
          'मिलान गणना में समस्या हुई। कृपया जन्म-विवरण जाँचें।'
      };
    }
  }, [groomName, groomDate, groomTime, groomCity, groomAyanamsha, groomCalculationSettings,
    brideName, brideDate, brideTime, brideCity, brideAyanamsha, brideCalculationSettings]);
  const baseMatchResult = matchingCalculation.result;

  const matchResult: MatchingResult | null = baseMatchResult;

  const groomProfile = useMemo(
    () => baseMatchResult ? ({ ...baseMatchResult.groomProfile, name: groomName }) : null,
    [baseMatchResult, groomName]
  );

  const brideProfile = useMemo(
    () => baseMatchResult ? ({ ...baseMatchResult.brideProfile, name: brideName }) : null,
    [baseMatchResult, brideName]
  );

  // The result sheet is a modal layer: hide the underlying form/header from
  // keyboard navigation until the user chooses "विवरण बदलें".
  const isMatchingResultVisible = Boolean(isResultPageOpen && matchResult && groomProfile && brideProfile);
  useFullscreenDialogFocus(
    isMatchingResultVisible,
    resultsRef,
    () => setIsResultPageOpen(false),
    matchSubmitRef
  );

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(MATCHING_RESULT_VISIBILITY_EVENT, {
      detail: { open: isMatchingResultVisible }
    }));
    return () => {
      if (isMatchingResultVisible) {
        window.dispatchEvent(new CustomEvent(MATCHING_RESULT_VISIBILITY_EVENT, { detail: { open: false } }));
      }
    };
  }, [isMatchingResultVisible]);

  const handleMatchmakingPdfExport = async () => {
    if (!baseMatchResult || !groomProfile || !brideProfile || isPdfExporting) return;
    setIsPdfExporting(true);
    setPdfExportError('');
    setPdfExportSuccess('');
    try {
      // Use the same already-calculated numbers and displayed partner names.
      const saved = await exportMatchmakingPdf({ ...baseMatchResult, groomProfile, brideProfile });
      setPdfExportSuccess(`मिलान PDF सुरक्षित हुई: ${saved.filename}`);
    } catch (error) {
      setPdfExportError(error instanceof Error ? error.message : 'PDF बनाने में समस्या हुई।');
    } finally {
      setIsPdfExporting(false);
    }
  };

  const handleMatchmakingAiCopy = async () => {
    if (!isResultPageOpen || !baseMatchResult || !groomProfile || !brideProfile) {
      setPdfExportError('AI कॉपी से पहले वर-वधू का मिलान दिखाएँ।');
      return;
    }
    try {
      const { input } = buildMatchmakingPdfSnapshot({ ...baseMatchResult, groomProfile, brideProfile });
      const text = ['कुंडली मिलान — गणनात्मक परिणाम (AI अध्ययन हेतु)', ...input.lines].join('\n');
      const copied = await safeCopyToClipboard(text);
      setPdfExportError(copied ? '' : 'क्लिपबोर्ड अनुमति नहीं मिली; AI कॉपी असफल।');
      if (copied) setPdfExportSuccess('मिलान का वास्तविक गणना विवरण AI फॉर्मेट में कॉपी हुआ।');
    } catch (error) {
      setPdfExportError(error instanceof Error ? error.message : 'AI कॉपी में समस्या हुई।');
    }
  };

  useEffect(() => {
    const onExport = (event: Event) => {
      const { screen, action } = (event as CustomEvent<{ screen: string; action: string }>).detail || {};
      if (screen !== 'matching') return;
      if (action === 'pdf') {
        if (!isResultPageOpen) { setPdfExportError('PDF से पहले वर-वधू का मिलान दिखाएँ।'); return; }
        void handleMatchmakingPdfExport();
      } else if (action === 'ai-copy') {
        void handleMatchmakingAiCopy();
      }
    };
    window.addEventListener(SCREEN_EXPORT_EVENT, onExport);
    return () => window.removeEventListener(SCREEN_EXPORT_EVENT, onExport);
  });

  const handleShowMatchmaking = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateMatchmakingBirthDetails(groomName, groomDate, groomTime, groomCity) ||
      validateMatchmakingBirthDetails(brideName, brideDate, brideTime, brideCity) ||
      validateConfirmedMatchmakingBirthplace(groomPlaceSearch, groomCity, 'वर') ||
      validateConfirmedMatchmakingBirthplace(bridePlaceSearch, brideCity, 'कन्या') ||
      matchingCalculation.error;
    if (error || !baseMatchResult) {
      setFormError(error || 'कुंडली गणना पूरी नहीं हुई; विवरण पुनः जाँचें।');
      return;
    }
    setFormError('');
    setPdfExportError('');
    setPdfExportSuccess('');
    // ऑटो-सेव (Automatically save both Groom and Bride Kundlis)
    const savedBoth = autoSaveMatchmakingCoupleKundlis({
      groomName,
      groomDate,
      groomTime,
      groomCity,
      groomExistingId: groomSavedId || undefined,
      groomAyanamsha,
      groomCalculationSettings,
      brideName,
      brideDate,
      brideTime,
      brideCity,
      brideExistingId: brideSavedId || undefined,
      brideAyanamsha,
      brideCalculationSettings
    });
    if (savedBoth.groomKundli) {
      setGroomSavedId(savedBoth.groomKundli.id);
    }
    if (savedBoth.brideKundli) {
      setBrideSavedId(savedBoth.brideKundli.id);
    }
    setSavedKundlis(savedBoth.list);

    setIsGroomPlaceOpen(false);
    setIsBridePlaceOpen(false);
    setIsGroomSavedListOpen(false);
    setIsBrideSavedListOpen(false);
    setActiveTab('guna');
    setIsResultPageOpen(true);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current || e.changedTouches.length === 0) return;
    const deltaX = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    const nextTab = resolveNextMatchTabOnSwipe(activeTab, deltaX, deltaY);
    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY
    };
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;
    const deltaX = e.clientX - swipeStartRef.current.x;
    const deltaY = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    const nextTab = resolveNextMatchTabOnSwipe(activeTab, deltaX, deltaY);
    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = MATCH_RESULT_TABS.findIndex(t => t.key === activeTab);
    if (e.key === 'ArrowRight' && currentIndex < MATCH_RESULT_TABS.length - 1) {
      e.preventDefault();
      setActiveTab(MATCH_RESULT_TABS[currentIndex + 1].key);
    } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
      e.preventDefault();
      setActiveTab(MATCH_RESULT_TABS[currentIndex - 1].key);
    }
  };

  const activeTabIndex = MATCH_RESULT_TABS.findIndex(t => t.key === activeTab);
  return (
    <div className="space-y-4 pb-12 font-devanagari">
      {/* Compact Matchmaking Input Form (Groom & Bride) */}
      {!isResultPageOpen && pdfExportError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">{pdfExportError}</p>
      )}
      {!isResultPageOpen && (
      <form
        onSubmit={handleShowMatchmaking}
        data-smart-search-form={isGroomPlaceOpen || isBridePlaceOpen ? 'active' : 'idle'}
        className="space-y-3 sm:space-y-4"
      >
        <div
          data-smart-search-field={isGroomPlaceOpen || isBridePlaceOpen ? 'active' : 'idle'}
          data-smart-search-form={isGroomPlaceOpen || isBridePlaceOpen ? 'active' : 'idle'}
          className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4"
        >
          {/* 1. वर विवरण (Groom Compact Card) */}
          <div
            data-testid="matchmaking-groom-card"
            data-smart-search-field={isGroomPlaceOpen ? 'active' : 'idle'}
            data-smart-search-form={isGroomPlaceOpen ? 'active' : 'idle'}
            className="jgb-module-card bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
              <h4 className="font-extrabold text-[#0F766E] text-sm flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" />
                वर विवरण
              </h4>
              <button
                type="button"
                data-testid="couple-birth-paste-toggle"
                aria-label="वर-वधू विवरण पेस्ट करें"
                aria-expanded={isCouplePasteOpen}
                title="वर-वधू विवरण पेस्ट करें"
                onClick={() => setIsCouplePasteOpen(prev => !prev)}
                className={`shrink-0 p-1.5 sm:p-2 rounded-xl border transition-colors flex items-center justify-center cursor-pointer ${
                  isCouplePasteOpen
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F6FBF9] text-[#0F766E] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40'
                }`}
              >
                <ClipboardPaste className="w-4 h-4" />
              </button>
            </div>

            {/* “वर-वधू विवरण पेस्ट करें” Panel opened on clicking the Paste Icon */}
            <OfflineCoupleBirthPaste
              isOpen={isCouplePasteOpen}
              onOpenChange={setIsCouplePasteOpen}
              hideTriggerButton={true}
              onApplyCouple={({ groom, bride }) => {
                setGroomName(groom.name);
                setGroomDate(groom.date);
                setGroomTime(groom.time);
                setGroomGender('पुरुष');
                handleSelectGroomPlace(groom.city);
                setGroomSavedId('');
                setGroomAyanamsha('Lahiri');
                setGroomCalculationSettings({ ...DEFAULT_KUNDLI_CALCULATION_SETTINGS });

                setBrideName(bride.name);
                setBrideDate(bride.date);
                setBrideTime(bride.time);
                setBrideGender('स्त्री');
                handleSelectBridePlace(bride.city);
                setBrideSavedId('');
                setBrideAyanamsha('Lahiri');
                setBrideCalculationSettings({ ...DEFAULT_KUNDLI_CALCULATION_SETTINGS });

                const savedBoth = autoSaveMatchmakingCoupleKundlis({
                  groomName: groom.name,
                  groomDate: groom.date,
                  groomTime: groom.time,
                  groomCity: groom.city,
                  brideName: bride.name,
                  brideDate: bride.date,
                  brideTime: bride.time,
                  brideCity: bride.city
                });
                if (savedBoth.groomKundli) setGroomSavedId(savedBoth.groomKundli.id);
                if (savedBoth.brideKundli) setBrideSavedId(savedBoth.brideKundli.id);
                setSavedKundlis(savedBoth.list);
              }}
            />

            {/* 1. नाम (with compact Folder Icon on the right) */}
            <div ref={groomSavedBoxRef} className="relative">
              <div className="flex items-center gap-2 sm:gap-3">
                <label
                  htmlFor="groom-field-name"
                  className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
                >
                  नाम:
                </label>
                <div className="flex-1 min-w-0 flex items-center gap-1.5">
                  <input
                    id="groom-field-name"
                    data-testid="groom-input-name"
                    type="text"
                    required
                    value={groomName}
                    onChange={e => setGroomName(e.target.value)}
                    placeholder="वर का नाम दर्ज करें"
                    className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    data-testid="groom-saved-folder-btn"
                    aria-label="वर की सेव्ड कुंडली सूची खोलें"
                    aria-expanded={isGroomSavedListOpen}
                    title="वर की सेव्ड कुंडली"
                    onClick={() => {
                      refreshSavedKundlisList();
                      setIsGroomSavedListOpen(prev => !prev);
                    }}
                    className={`shrink-0 p-1.5 sm:p-2 rounded-xl border transition-colors flex items-center justify-center cursor-pointer ${
                      isGroomSavedListOpen
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F6FBF9] text-[#0F766E] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40'
                    }`}
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isGroomSavedListOpen && (
                <div
                  data-testid="groom-saved-kundli-list"
                  className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#E2ECE8] rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-[#E2ECE8]"
                >
                  {savedKundlis.length === 0 ? (
                    <div
                      data-testid="groom-saved-kundli-empty"
                      className="px-3.5 py-3 text-center text-xs font-semibold text-[#4A6B68]"
                    >
                      कोई सेव्ड कुंडली उपलब्ध नहीं है
                    </div>
                  ) : (
                    savedKundlis.map(k => (
                      <button
                        key={k.id}
                        type="button"
                        data-testid={`groom-saved-kundli-item-${k.id}`}
                        onClick={() => applySavedKundliToGroom(k.id)}
                        className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          groomSavedId === k.id
                            ? 'bg-[#CCFBF1]/40 text-[#0F766E] font-bold'
                            : 'text-[#163B39] hover:bg-[#F6FBF9] font-semibold'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-[#163B39]">
                            {k.personName}
                          </span>
                          <span className="block truncate text-[11px] text-[#4A6B68]">
                            {formatIsoToDdMmYyyy(k.birthDate, k.birthDate)} • {k.birthTime} •{' '}
                            {formatBirthPlaceCleanLabel(k.city)}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 2. जन्म तिथि (DD/MM/YYYY) */}
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="matching-groom-dob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म तिथि:
              </label>
              <div className="flex-1 min-w-0">
                <DdMmYyyyDateField
                  id="matching-groom-dob"
                  testId="matching-groom-dob"
                  isoDate={groomDate}
                  required
                  onValidIsoDateChange={setGroomDate}
                  ariaLabel="वर की जन्म तिथि (DD/MM/YYYY)"
                  className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
                />
              </div>
            </div>

            {/* 3. जन्म समय */}
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="groom-field-tob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म समय:
              </label>
              <div className="flex-1 min-w-0 flex items-center gap-1.5">
                <input
                  id="groom-field-tob"
                  data-testid="groom-input-tob"
                  type="time"
                  step="1"
                  required
                  value={groomTime}
                  onChange={e => setGroomTime(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] [&::-webkit-calendar-picker-indicator]:hidden"
                />
                <AnalogClockTimePicker
                  value={groomTime}
                  onChange={setGroomTime}
                  buttonTestId="groom-tob-clock-btn"
                  modalTitle="वर का जन्म समय चुनें"
                  ariaLabel="वर का जन्म समय घड़ी से चुनें"
                />
              </div>
            </div>

            {/* 4. जन्म स्थान (Full-Screen जन्मस्थान खोजें Navigation) */}
            <div
              ref={groomPlaceBoxRef}
              data-smart-search-field={isGroomPlaceOpen ? 'active' : 'idle'}
              className="relative"
            >
              <div className="flex items-center gap-2 sm:gap-3">
                <label
                  htmlFor="groom-field-pob"
                  className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
                >
                  जन्म स्थान:
                </label>
                <div className="flex-1 min-w-0">
                  <input
                    id="groom-field-pob"
                    data-testid="groom-input-pob"
                    type="text"
                    readOnly
                    required
                    value={groomPlaceSearch}
                    onClick={() => setIsGroomPlaceOpen(true)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsGroomPlaceOpen(true);
                      }
                    }}
                    placeholder="टैप करके जन्मस्थान चुनें"
                    className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] cursor-pointer"
                  />
                </div>
              </div>

              <SmartBirthplaceSearch
                selectedCity={groomCity}
                searchText={groomPlaceSearch}
                selectedCleanLabel={formatBirthPlaceCleanLabel(groomCity)}
                isOpen={isGroomPlaceOpen}
                onOpenChange={setIsGroomPlaceOpen}
                onSelectCity={handleSelectGroomPlace}
                hideTrigger
                testIdPrefix="groom-pob"
                resultsTestId="groom-pob-results"
              />
            </div>

          </div>

          {/* 2. वधू / कन्या विवरण (Bride Compact Card) */}
          <div
            data-testid="matchmaking-bride-card"
            data-smart-search-field={isBridePlaceOpen ? 'active' : 'idle'}
            data-smart-search-form={isBridePlaceOpen ? 'active' : 'idle'}
            className="jgb-module-card bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
              <h4 className="font-extrabold text-[#C69C45] text-sm flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C69C45]" />
                वधू विवरण (कन्या विवरण)
              </h4>
            </div>

            {/* 1. नाम (with compact Folder Icon on the right) */}
            <div ref={brideSavedBoxRef} className="relative">
              <div className="flex items-center gap-2 sm:gap-3">
                <label
                  htmlFor="bride-field-name"
                  className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
                >
                  नाम:
                </label>
                <div className="flex-1 min-w-0 flex items-center gap-1.5">
                  <input
                    id="bride-field-name"
                    data-testid="bride-input-name"
                    type="text"
                    required
                    value={brideName}
                    onChange={e => setBrideName(e.target.value)}
                    placeholder="वधू का नाम दर्ज करें"
                    className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    data-testid="bride-saved-folder-btn"
                    aria-label="वधू की सेव्ड कुंडली सूची खोलें"
                    aria-expanded={isBrideSavedListOpen}
                    title="वधू की सेव्ड कुंडली"
                    onClick={() => {
                      refreshSavedKundlisList();
                      setIsBrideSavedListOpen(prev => !prev);
                    }}
                    className={`shrink-0 p-1.5 sm:p-2 rounded-xl border transition-colors flex items-center justify-center cursor-pointer ${
                      isBrideSavedListOpen
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F6FBF9] text-[#0F766E] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40'
                    }`}
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isBrideSavedListOpen && (
                <div
                  data-testid="bride-saved-kundli-list"
                  className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#E2ECE8] rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-[#E2ECE8]"
                >
                  {savedKundlis.length === 0 ? (
                    <div
                      data-testid="bride-saved-kundli-empty"
                      className="px-3.5 py-3 text-center text-xs font-semibold text-[#4A6B68]"
                    >
                      कोई सेव्ड कुंडली उपलब्ध नहीं है
                    </div>
                  ) : (
                    savedKundlis.map(k => (
                      <button
                        key={k.id}
                        type="button"
                        data-testid={`bride-saved-kundli-item-${k.id}`}
                        onClick={() => applySavedKundliToBride(k.id)}
                        className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          brideSavedId === k.id
                            ? 'bg-[#CCFBF1]/40 text-[#0F766E] font-bold'
                            : 'text-[#163B39] hover:bg-[#F6FBF9] font-semibold'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-[#163B39]">
                            {k.personName}
                          </span>
                          <span className="block truncate text-[11px] text-[#4A6B68]">
                            {formatIsoToDdMmYyyy(k.birthDate, k.birthDate)} • {k.birthTime} •{' '}
                            {formatBirthPlaceCleanLabel(k.city)}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 2. जन्म तिथि (DD/MM/YYYY) */}
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="matching-bride-dob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म तिथि:
              </label>
              <div className="flex-1 min-w-0">
                <DdMmYyyyDateField
                  id="matching-bride-dob"
                  testId="matching-bride-dob"
                  isoDate={brideDate}
                  required
                  onValidIsoDateChange={setBrideDate}
                  ariaLabel="वधू की जन्म तिथि (DD/MM/YYYY)"
                  className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
                />
              </div>
            </div>

            {/* 3. जन्म समय */}
            <div className="flex items-center gap-2 sm:gap-3">
              <label
                htmlFor="bride-field-tob"
                className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
              >
                जन्म समय:
              </label>
              <div className="flex-1 min-w-0 flex items-center gap-1.5">
                <input
                  id="bride-field-tob"
                  data-testid="bride-input-tob"
                  type="time"
                  step="1"
                  required
                  value={brideTime}
                  onChange={e => setBrideTime(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] [&::-webkit-calendar-picker-indicator]:hidden"
                />
                <AnalogClockTimePicker
                  value={brideTime}
                  onChange={setBrideTime}
                  buttonTestId="bride-tob-clock-btn"
                  modalTitle="वधू का जन्म समय चुनें"
                  ariaLabel="वधू का जन्म समय घड़ी से चुनें"
                />
              </div>
            </div>

            {/* 4. जन्म स्थान (Full-Screen जन्मस्थान खोजें Navigation) */}
            <div
              ref={bridePlaceBoxRef}
              data-smart-search-field={isBridePlaceOpen ? 'active' : 'idle'}
              className="relative"
            >
              <div className="flex items-center gap-2 sm:gap-3">
                <label
                  htmlFor="bride-field-pob"
                  className="w-20 sm:w-24 shrink-0 text-xs sm:text-sm font-bold text-[#163B39]"
                >
                  जन्म स्थान:
                </label>
                <div className="flex-1 min-w-0">
                  <input
                    id="bride-field-pob"
                    data-testid="bride-input-pob"
                    type="text"
                    readOnly
                    required
                    value={bridePlaceSearch}
                    onClick={() => setIsBridePlaceOpen(true)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsBridePlaceOpen(true);
                      }
                    }}
                    placeholder="टैप करके जन्मस्थान चुनें"
                    className="w-full px-3 py-1.5 sm:py-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E] cursor-pointer"
                  />
                </div>
              </div>

              <SmartBirthplaceSearch
                selectedCity={brideCity}
                searchText={bridePlaceSearch}
                selectedCleanLabel={formatBirthPlaceCleanLabel(brideCity)}
                isOpen={isBridePlaceOpen}
                onOpenChange={setIsBridePlaceOpen}
                onSelectCity={handleSelectBridePlace}
                hideTrigger
                testIdPrefix="bride-pob"
                resultsTestId="bride-pob-results"
              />
            </div>

          </div>
        </div>

        {formError && (
          <p role="alert" data-testid="matchmaking-form-error"
            className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
            {formError}
          </p>
        )}
        
        {/* Primary Action Button: मिलान दिखाएँ */}
        <button
          type="submit"
          data-testid="matchmaking-submit-btn"
          ref={matchSubmitRef}
          className="w-full min-h-12 py-2.5 sm:py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
        >
          मिलान दिखाएँ
        </button>
      </form>
      )}

      {/* Full-Screen Matchmaking Result Page (opened on clicking "मिलान दिखाएँ") */}
      {isResultPageOpen && matchResult && groomProfile && brideProfile && (
        <div
          ref={resultsRef}
          data-testid="matchmaking-fullscreen-result"
          role="dialog"
          aria-modal="true"
          aria-labelledby="matchmaking-result-title"
          className="fixed inset-0 z-[100] bg-[#F6FBF9] flex flex-col overflow-hidden font-devanagari"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {/* Top Royal Header Bar */}
          <div className="bg-linear-to-r from-[#0F766E] to-[#115E59] text-white px-3 sm:px-5 py-2.5 border-b border-[#C69C45]/50 shadow-sm shrink-0">
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="matchmaking-result-edit-btn"
                data-dialog-initial-focus
                onClick={() => setIsResultPageOpen(false)}
                className="min-h-11 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold transition-colors cursor-pointer shrink-0"
              >
                
                <span>विवरण संपादित करें</span>
              </button>

              <div className="text-center min-w-0 flex-1 px-2">
                <h2 id="matchmaking-result-title" className="text-xs sm:text-sm font-extrabold text-[#FEF3C7] truncate">
                  कुंडली मिलान परिणाम
                </h2>
                <p className="text-[11px] sm:text-xs font-bold text-white/95 truncate">
                  {groomName} संग {brideName}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <ScreenExportMenu screen="matching" />
                <div className="px-2.5 py-1 rounded-xl bg-[#FFFDF8] text-[#0F766E] border border-[#C69C45] text-xs font-black shadow-2xs">
                  {matchResult.totalPointsObtained.toFixed(1)} / 36
                </div>
              </div>
            </div>
          </div>

          {pdfExportSuccess && <p role="status" className="px-3 py-2 text-teal-800 bg-teal-50 text-xs font-semibold">{pdfExportSuccess}</p>}
          {pdfExportError && <p role="alert" data-testid="matchmaking-pdf-error" className="px-3 py-2 text-rose-800 bg-rose-50 text-xs font-semibold">{pdfExportError}</p>}
          {/* 3 Swipeable Tabs Bar in exact required order: 1. गुण मिलान, 2. वर कुंडली, 3. वधू कुंडली */}
          <div className="bg-white border-b border-[#E2ECE8] px-3 sm:px-5 py-2 shrink-0 shadow-2xs">
            <div
              role="tablist"
              aria-label="36 गुण तालिका एवं कुंडली मिलान टैब"
              onKeyDown={handleTabKeyDown}
              className="max-w-3xl mx-auto grid grid-cols-3 gap-1.5 bg-[#F6FBF9] p-1 rounded-xl border border-[#E2ECE8] overflow-x-auto no-scrollbar scrollbar-none"
            >
              {MATCH_RESULT_TABS.map(tab => {
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`match-tab-${tab.key}`}
                    onClick={() => setActiveTab(tab.key)}
                    className={`min-h-[48px] py-2 px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-extrabold whitespace-normal leading-[1.4] cursor-pointer border transition-none ${
                      isSelected
                        ? 'bg-[#0F766E] text-white shadow-xs border-[#C69C45]'
                        : 'bg-white text-[#163B39] border-[#E2ECE8] hover:bg-[#FFFDF8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Swipeable Full-Screen Tab Content Area */}
          <div
            data-testid="matchmaking-swipe-container"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            className="flex-1 overflow-y-auto px-3 sm:px-5 py-3 sm:py-4 select-none"
          >
            <div className="max-w-3xl mx-auto space-y-3 sm:space-y-4 pb-8">
              {/* TAB 1: गुण मिलान (Ashtakoota Table + Clean Score & Conclusion) */}
              {activeTab === 'guna' && (
                <div data-testid="match-panel-guna" className="space-y-3.5 relative z-10">
                  {/* Compact Ashtakoota Table (अष्टकूट तालिका) - Solid White Opaque Clean Background */}
                  <div className="bg-white relative z-10 rounded-2xl border border-[#E2ECE8] shadow-sm overflow-hidden">
                    <div className="bg-[#F6FBF9] px-3.5 py-2.5 border-b border-[#E2ECE8] flex items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#163B39]">
                        अष्टकूट गुण मिलान तालिका (36 गुण तालिका)
                      </h3>
                      <button type="button" id="matching-other-toggle"
                        data-testid="matching-other-tab" aria-expanded={isOtherOpen}
                        aria-controls="matching-other-panel" onClick={() => setIsOtherOpen(open => !open)}
                        className={`shrink-0 min-h-11 min-w-11 px-3 rounded-lg border text-xs font-extrabold cursor-pointer ${isOtherOpen ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-[#0F766E] border-[#C69C45] hover:bg-[#FFFDF8]'}`}>
                        अन्य
                      </button>
                    </div>

                    <section id="matching-other-panel" aria-labelledby="matching-other-toggle" hidden={!isOtherOpen}>
                      {isOtherOpen && <>
                        <BhakootOtherPanel boySignIndex={groomProfile.moonSignIndex} girlSignIndex={brideProfile.moonSignIndex} />
                      </>}
                    </section>

                    <p className="sm:hidden text-xs text-[#4A6B68] font-semibold px-3 py-1.5 bg-[#F6FBF9]">पूरी तालिका देखने के लिए बाएँ-दाएँ सरकाएँ।</p>
                    <div className="overflow-x-auto bg-white" role="region" aria-label="अष्टकूट 36 गुण मिलान की स्क्रॉल की जा सकने वाली तालिका" tabIndex={0}>
                      <table
                        data-testid="ashtakoot-guna-table"
                        className="w-full min-w-[440px] text-left border-collapse text-xs bg-white"
                      >
                        <thead>
                          <tr className="bg-[#F6FBF9] text-[#163B39] border-b border-[#E2ECE8]">
                            <th className="py-2 px-2.5 sm:px-3 font-extrabold">कूट (गुण)</th>
                            <th className="py-2 px-2 sm:px-3 font-extrabold text-[#0F766E]">वर</th>
                            <th className="py-2 px-2 sm:px-3 font-extrabold text-[#92400E]">वधू</th>
                            <th className="py-2 px-2.5 sm:px-3 font-extrabold text-right">प्राप्त अंक</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2ECE8]/80 bg-white">
                          {matchResult.gunas.map((g, idx) => (
                            <tr
                              key={g.name || idx}
                              data-testid={`guna-row-${idx}`}
                              className="bg-white hover:bg-[#F6FBF9] transition-colors"
                            >
                              <td className="py-2 px-2.5 sm:px-3 font-bold text-[#163B39] bg-white">
                                <div>{g.hindiName}</div>
                                {g.hasDoshaParihara && (
                                  <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                                    परिहार उपलब्ध
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-2 sm:px-3 font-semibold text-[#163B39] bg-white">
                                {g.groomValue}
                              </td>
                              <td className="py-2 px-2 sm:px-3 font-semibold text-[#163B39] bg-white">
                                {g.brideValue}
                              </td>
                              <td
                                data-testid={`guna-obtained-${idx}`}
                                className="py-2 px-2.5 sm:px-3 text-right font-extrabold bg-white"
                              >
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md ${
                                    g.obtainedPoints === g.maxPoints
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : g.obtainedPoints > 0 || g.hasDoshaParihara
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {g.obtainedPoints}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Clean Ashtakoot Milan Ank: only the verified numeric result is displayed here. */}
                  <div className="bg-white relative z-10 rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-sm space-y-3.5">
                    <h4 className="text-sm sm:text-base font-extrabold text-[#163B39]">
                      अष्टकूट मिलान अंक
                    </h4>

                    {/* Large Centered Score Banner: XX.X / 36 - Clean Solid Background */}
                    <div
                      data-testid="ashtakoot-score-banner"
                      className="bg-[#F6FBF9] relative z-10 border border-[#E2ECE8] rounded-xl py-4 px-4 text-center shadow-2xs"
                    >
                      <div className="inline-flex items-baseline justify-center">
                        <span
                          data-testid="ashtakoot-score-number"
                          className="text-4xl sm:text-5xl font-black text-[#163B39] tracking-tight"
                        >
                          {matchResult.totalPointsObtained.toFixed(1)}
                        </span>
                        <span className="text-lg sm:text-xl font-extrabold text-[#163B39] ml-0.5">
                          /36
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: वर कुंडली (Groom's Real Nakshatra, Charan, Rashi & Lagna Kundli) */}
              {activeTab === 'groom' && (
                <div data-testid="match-panel-groom" className="space-y-3.5">
                  <div
                    data-testid="groom-astro-summary"
                    className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#0F766E] block">
                          वर जन्म विवरण
                        </span>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#163B39]">
                          {groomName}
                        </h3>
                      </div>
                      <div className="text-[11px] font-semibold text-[#4A6B68] text-right">
                        <div>{formatIsoToDdMmYyyy(groomDate)} • {groomTime}</div>
                        <div>{formatBirthPlaceCleanLabel(groomCity)}</div>
                        <div>{groomProfile.ayanamsha} • {groomProfile.actualHouseSystem} • {groomProfile.calculationSettings.nodeType} Rahu</div>
                      </div>
                    </div>

                    {/* Groom Real Janma Nakshatra, Charan, and Janma Rashi */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          जन्म नक्षत्र
                        </span>
                        <strong
                          data-testid="groom-nakshatra"
                          className="text-xs sm:text-sm font-extrabold text-[#0F766E] mt-0.5 block"
                        >
                          {groomProfile.nakshatraHindi}
                        </strong>
                      </div>

                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          चरण
                        </span>
                        <strong
                          data-testid="groom-charan"
                          className="text-xs sm:text-sm font-extrabold text-[#163B39] mt-0.5 block"
                        >
                          चरण {groomProfile.nakshatraPada}
                        </strong>
                      </div>

                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          जन्म राशि
                        </span>
                        <strong
                          data-testid="groom-rashi"
                          className="text-xs sm:text-sm font-extrabold text-[#92400E] mt-0.5 block"
                        >
                          {groomProfile.moonSignHindi}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Groom Lagna Kundli */}
                  <div data-testid="groom-lagna-chart">
                    <KundliChart
                      planets={groomProfile.planets}
                      ascendant={groomProfile.ascendant}
                      chartTitle={`वर लग्न कुंडली (${groomName})`}
                      subTitle={`लग्न: ${groomProfile.ascendant.signHindiName} | जन्म राशि: ${groomProfile.moonSignHindi} | नक्षत्र: ${groomProfile.nakshatraHindi} (चरण ${groomProfile.nakshatraPada})`}
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: वधू कुंडली (Bride's Real Nakshatra, Charan, Rashi & Lagna Kundli) */}
              {activeTab === 'bride' && (
                <div data-testid="match-panel-bride" className="space-y-3.5">
                  <div
                    data-testid="bride-astro-summary"
                    className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#92400E] block">
                          वधू जन्म विवरण
                        </span>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#163B39]">
                          {brideName}
                        </h3>
                      </div>
                      <div className="text-[11px] font-semibold text-[#4A6B68] text-right">
                        <div>{formatIsoToDdMmYyyy(brideDate)} • {brideTime}</div>
                        <div>{formatBirthPlaceCleanLabel(brideCity)}</div>
                        <div>{brideProfile.ayanamsha} • {brideProfile.actualHouseSystem} • {brideProfile.calculationSettings.nodeType} Rahu</div>
                      </div>
                    </div>

                    {/* Bride Real Janma Nakshatra, Charan, and Janma Rashi */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          जन्म नक्षत्र
                        </span>
                        <strong
                          data-testid="bride-nakshatra"
                          className="text-xs sm:text-sm font-extrabold text-[#0F766E] mt-0.5 block"
                        >
                          {brideProfile.nakshatraHindi}
                        </strong>
                      </div>

                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          चरण
                        </span>
                        <strong
                          data-testid="bride-charan"
                          className="text-xs sm:text-sm font-extrabold text-[#163B39] mt-0.5 block"
                        >
                          चरण {brideProfile.nakshatraPada}
                        </strong>
                      </div>

                      <div className="bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl p-2.5 text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-[#4A6B68] block">
                          जन्म राशि
                        </span>
                        <strong
                          data-testid="bride-rashi"
                          className="text-xs sm:text-sm font-extrabold text-[#92400E] mt-0.5 block"
                        >
                          {brideProfile.moonSignHindi}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Bride Lagna Kundli */}
                  <div data-testid="bride-lagna-chart">
                    <KundliChart
                      planets={brideProfile.planets}
                      ascendant={brideProfile.ascendant}
                      chartTitle={`वधू लग्न कुंडली (${brideName})`}
                      subTitle={`लग्न: ${brideProfile.ascendant.signHindiName} | जन्म राशि: ${brideProfile.moonSignHindi} | नक्षत्र: ${brideProfile.nakshatraHindi} (चरण ${brideProfile.nakshatraPada})`}
                    />
                  </div>
                </div>
              )}

              {/* Bottom Swipe Navigation Bar for Mobile Convenience */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  data-testid="match-swipe-prev-btn"
                  disabled={activeTabIndex <= 0}
                  onClick={() => {
                    if (activeTabIndex > 0) {
                      setActiveTab(MATCH_RESULT_TABS[activeTabIndex - 1].key);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    activeTabIndex > 0
                      ? 'bg-white text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E] cursor-pointer'
                      : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>
                    {activeTabIndex > 0 ? MATCH_RESULT_TABS[activeTabIndex - 1].label : 'प्रारम्भ'}
                  </span>
                </button>

                <span className="text-[11px] font-semibold text-[#4A6B68]">
                  बाएँ-दाएँ स्वाइप करें ({activeTabIndex + 1} / {MATCH_RESULT_TABS.length})
                </span>

                <button
                  type="button"
                  data-testid="match-swipe-next-btn"
                  disabled={activeTabIndex >= MATCH_RESULT_TABS.length - 1}
                  onClick={() => {
                    if (activeTabIndex < MATCH_RESULT_TABS.length - 1) {
                      setActiveTab(MATCH_RESULT_TABS[activeTabIndex + 1].key);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    activeTabIndex < MATCH_RESULT_TABS.length - 1
                      ? 'bg-white text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E] cursor-pointer'
                      : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                  }`}
                >
                  <span>
                    {activeTabIndex < MATCH_RESULT_TABS.length - 1
                      ? MATCH_RESULT_TABS[activeTabIndex + 1].label
                      : 'अन्तिम'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
