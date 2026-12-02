/**
 * Vedic Sankalp Generator Component (वैदिक संकल्प)
 * Three horizontally swipeable sections with compact top tabs:
 * 1. पंचांग विवरण (14-item dynamic Sanskrit-style Panchang & planetary sequence)
 * 2. संकल्प मंत्र (Multiline editable Sankalp Mantra with persistent user edits, regenerate & copy)
 * 3. ब्रह्माण्डीय एवं पंचांग निर्देशांक (Compact bordered two-column Cosmic & Panchang Coordinates table)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generateVedicSankalp, inspectSankalpPanchangCompleteness, GeneratedSankalp } from '../engine/sankalpEngine.ts';
import { calculateLiveSankalpPanchang } from '../engine/liveSankalpPanchang.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation,
  getActiveAppLocation,
  setActiveAppLocation,
  getTodayDateString,
  localTimeToUtc,
  utcToLocalDetails
} from '../engine/timezoneEngine.ts';
import { recordRecentLocation } from '../engine/smartLocationSearchEngine.ts';
import { getActiveUser } from '../engine/authSystem.ts';
import {
  getSankalpEditStorageKey,
  hasLegacySankalpEdit,
  loadLegacySankalpEdit,
  loadSankalpEdit,
  saveSankalpEdit
} from '../engine/sankalpEditStorage.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { BorderedTwoColumnTable } from './BorderedTwoColumnTable.tsx';
import { Copy, Check, Compass, RotateCcw } from 'lucide-react';
import { MapPin, Clock, CalendarDays, RefreshCcw, Sunrise, Sunset, AlertTriangle } from 'lucide-react';

interface Props {
  onBack?: () => void;
}

export type SankalpTabId = 'panchang' | 'mantra' | 'coordinates';

export interface SankalpTabDef {
  id: SankalpTabId;
  label: string;
}

export const SANKALP_TABS: readonly SankalpTabDef[] = [
  { id: 'panchang', label: 'पंचांग विवरण' },
  { id: 'mantra', label: 'संकल्प मंत्र' },
  { id: 'coordinates', label: 'ब्रह्माण्डीय एवं पंचांग निर्देशांक' }
];

export function resolveSwipeTabChange(
  currentIndex: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  totalTabs: number = SANKALP_TABS.length,
  minDistancePx: number = 40
): number {
  const deltaX = endX - startX;
  const deltaY = endY - startY;

  if (Math.abs(deltaX) < minDistancePx || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) {
    return currentIndex;
  }

  if (deltaX < 0) {
    return Math.min(totalTabs - 1, currentIndex + 1);
  }
  return Math.max(0, currentIndex - 1);
}

/** Unknown personal details remain placeholders, never an invented गोत्र. */
export function resolveSankalpIdentity(name: string, gotra: string): {
  name: string; gotra: string
} {
  const clean = (value: string) => value.trim().replace(/\s+/g, ' ').slice(0, 80);
  return { name: clean(name) || 'अमुक', gotra: clean(gotra) || 'अमुक' };
}

function getCurrentLocalTimeString(city: CityLocation): string {
  const details = utcToLocalDetails(new Date(), city.timezoneId, city.timezone);
  const hh = String(details.hour).padStart(2, '0');
  const mm = String(details.minute).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getLocalSankalpStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const SankalpViewer: React.FC<Props> = () => {
  // The validated user ID, never a display name or unverified account field,
  // selects a private saved edit. Invalid IDs fail closed (no saving).
  const currentEditKey = getSankalpEditStorageKey(getActiveUser()?.id ?? null);
  const [loadedEditKey, setLoadedEditKey] = useState<string | null>(currentEditKey);
  const [hasOldSharedEdit] = useState(() => hasLegacySankalpEdit(getLocalSankalpStorage()));
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() => getDefaultLocation());
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  // Personal identity belongs to this open Sankalp, never to a shared
  // multi-user localStorage key. The existing manually edited mantra persists.
  const [personName, setPersonName] = useState<string>('');
  const [personGotra, setPersonGotra] = useState<string>('');

  useEffect(() => {
    setSelectedCity(getDefaultLocation());
    return subscribeToDefaultLocation((updatedCity) => {
      setSelectedCity(updatedCity);
    });
  }, []);

  // Live Auto-Refresh Mode state (default true when opening)
  const [isLiveMode, setIsLiveMode] = useState<boolean>(true);
  const [liveUtcMs, setLiveUtcMs] = useState<number>(() => Date.now());

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateString(selectedCity.timezoneId, selectedCity.timezone)
  );

  const [selectedTime, setSelectedTime] = useState<string>(() =>
    getCurrentLocalTimeString(selectedCity)
  );

  // Sync current live date & time for active location
  const syncLiveDateTime = useCallback(() => {
    const now = new Date();
    const local = utcToLocalDetails(now, selectedCity.timezoneId, selectedCity.timezone);
    setLiveUtcMs(now.getTime());
    setSelectedDate(`${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`);
    setSelectedTime(`${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`);
  }, [selectedCity]);

  // Sync live time on mount or location update when Live Mode is active
  useEffect(() => {
    if (isLiveMode) {
      syncLiveDateTime();
    }
  }, [isLiveMode, selectedCity, syncLiveDateTime]);

  // Listen to App Resume (visibilitychange & window focus) + 15s periodic tick in Live Mode
  useEffect(() => {
    const handleAppResumeOrFocus = () => {
      if (document.visibilityState === 'visible' && isLiveMode) {
        syncLiveDateTime();
      }
    };

    // visibilitychange is dispatched on Document, not Window. Listening on
    // Window silently misses resume events in many Android WebViews.
    document.addEventListener('visibilitychange', handleAppResumeOrFocus);
    window.addEventListener('focus', handleAppResumeOrFocus);
    window.addEventListener('pageshow', handleAppResumeOrFocus);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible' && isLiveMode) {
        syncLiveDateTime();
      }
    }, 15000);

    return () => {
      document.removeEventListener('visibilitychange', handleAppResumeOrFocus);
      window.removeEventListener('focus', handleAppResumeOrFocus);
      window.removeEventListener('pageshow', handleAppResumeOrFocus);
      clearInterval(intervalId);
    };
  }, [isLiveMode, syncLiveDateTime]);

  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const [copied, setCopied] = useState(false);

  // Live mode uses the actual UTC instant, not an ambiguous local clock string
  // (fall-back DST hours repeat in Canada/US/Australia).
  let selectedTimeError = '';
  let dObj = new Date(liveUtcMs);
  if (!isLiveMode) {
    if (!selectedTime.trim()) {
      selectedTimeError = 'कृपया संकल्प का वास्तविक स्थानीय समय चुनें।';
    } else {
      try {
        dObj = localTimeToUtc(selectedDate, selectedTime, selectedCity);
      } catch (error) {
        selectedTimeError = error instanceof Error ? error.message : 'यह समय अमान्य है।';
      }
    }
  }

  // Compute daily Panchang and instantaneous planetary positions for the exact moment & location
  const livePanchang = calculateLiveSankalpPanchang(dObj, selectedCity);
  const panchang = livePanchang.atMoment;
  const missingPanchangAngas = inspectSankalpPanchangCompleteness(panchang);
  const calculationError = selectedTimeError || (livePanchang.sunriseUnavailable
    ? 'इस दिन/स्थान में खगोलीय सूर्योदय नहीं है (ध्रुवीय स्थिति)। स्थानीय सूर्योदय-आधारित मास/संवत की पुष्टि के बिना संकल्प नहीं दिया जाएगा।'
    : missingPanchangAngas.length > 0
      ? `पंचांग में ${missingPanchangAngas.join(', ')} की प्रमाणित जानकारी उपलब्ध नहीं है`
      : '');
  const sankalpIdentity = resolveSankalpIdentity(personName, personGotra);

  const sankalpData: GeneratedSankalp = generateVedicSankalp(
    {
      name: sankalpIdentity.name,
      gotra: sankalpIdentity.gotra,
      // Preserve multiword birthplaces (e.g. "नई दिल्ली", "श्रीनगर गढ़वाल").
      locationCity: (selectedCity.hindiName || selectedCity.name).split('(')[0].trim(),
      locationStateOrCountry: selectedCity.stateHindi || selectedCity.state,
      locationCountry: selectedCity.country,
      ritualPurpose: 'Sarva Karya Siddhi',
      date: dObj,
      latitude: selectedCity.latitude,
      longitude: selectedCity.longitude
    },
    panchang
  );

  // Editable Mantra State — preserves user edits across re-renders & navigation unless regenerated
  const [isUserEdited, setIsUserEdited] = useState<boolean>(() => {
    const stored = loadSankalpEdit(getLocalSankalpStorage(), currentEditKey);
    return Boolean(stored?.isEdited && stored.editedMantra.trim().length > 0);
  });

  const [mantraText, setMantraText] = useState<string>(() => {
    const stored = loadSankalpEdit(getLocalSankalpStorage(), currentEditKey);
    if (stored?.isEdited && stored.editedMantra.trim().length > 0) {
      return stored.editedMantra;
    }
    return sankalpData.sanskritMantra;
  });

  // Accounts can change while the screen is mounted (e.g. login modal).
  // Never render or persist another account's previous in-memory mantra.
  useEffect(() => {
    if (loadedEditKey === currentEditKey) return;
    const stored = loadSankalpEdit(getLocalSankalpStorage(), currentEditKey);
    const hasEdit = Boolean(stored?.isEdited && stored.editedMantra.trim());
    setMantraText(hasEdit ? stored!.editedMantra : sankalpData.sanskritMantra);
    setIsUserEdited(hasEdit);
    setPersonName('');
    setPersonGotra('');
    setLoadedEditKey(currentEditKey);
  }, [currentEditKey, loadedEditKey, sankalpData.sanskritMantra]);

  // When not user-edited, keep mantraText synced with dynamically calculated sankalpData.sanskritMantra
  useEffect(() => {
    if (loadedEditKey === currentEditKey && !isUserEdited) {
      setMantraText(sankalpData.sanskritMantra);
    }
  }, [sankalpData.sanskritMantra, isUserEdited, loadedEditKey, currentEditKey]);

  // Persist only to the CURRENT account; the old shared v1 key is read-only.
  useEffect(() => {
    if (loadedEditKey !== currentEditKey) return;
    saveSankalpEdit(getLocalSankalpStorage(), currentEditKey, {
      isEdited: isUserEdited,
      editedMantra: isUserEdited ? mantraText : '',
      selectedDate,
      selectedTime
    });
  }, [isUserEdited, mantraText, selectedDate, selectedTime, currentEditKey, loadedEditKey]);

  const handleSelectTab = (index: number) => {
    const clamped = Math.max(0, Math.min(SANKALP_TABS.length - 1, index));
    setActiveTabIndex(clamped);
    const btn = tabButtonRefs.current[clamped];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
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
    const { x: startX, y: startY } = swipeStartRef.current;
    swipeStartRef.current = null;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const nextIndex = resolveSwipeTabChange(activeTabIndex, startX, startY, endX, endY);
    if (nextIndex !== activeTabIndex) {
      handleSelectTab(nextIndex);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY
    };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !swipeStartRef.current) return;
    const { x: startX, y: startY } = swipeStartRef.current;
    swipeStartRef.current = null;
    const nextIndex = resolveSwipeTabChange(activeTabIndex, startX, startY, e.clientX, e.clientY);
    if (nextIndex !== activeTabIndex) {
      handleSelectTab(nextIndex);
    }
  };

  const handleMantraChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value;
    setMantraText(nextValue);
    setIsUserEdited(true);
  };

  const handleRegenerateMantra = () => {
    setIsUserEdited(false);
    setMantraText(sankalpData.sanskritMantra);
  };

  const handleRecoverLegacyEdit = () => {
    const confirmed = window.confirm(
      'पुराना संकल्प-संपादन इस डिवाइस पर सभी खातों के बीच साझा था। यह आपका ही मंत्र है, इसकी पुष्टि करने के बाद ही अपने वर्तमान खाते में अपनाएँ। पुराने साझा बैकअप को हटाया नहीं जाएगा। क्या आप निश्चित हैं?'
    );
    if (!confirmed) return;
    const legacy = loadLegacySankalpEdit(getLocalSankalpStorage());
    if (!legacy?.isEdited || !legacy.editedMantra.trim()) {
      window.alert('पुराना वैध संपादित मंत्र उपलब्ध नहीं है।');
      return;
    }
    setMantraText(legacy.editedMantra);
    setIsUserEdited(true);
  };

  const handleSetNow = () => {
    setIsLiveMode(true);
    syncLiveDateTime();
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedDate(e.target.value);
    setIsLiveMode(false); // Switch to Selected Date Mode
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedTime(e.target.value);
    setIsLiveMode(false); // Switch to Selected Date Mode
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mantraText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const activeTab = SANKALP_TABS[activeTabIndex] || SANKALP_TABS[0];

  if (loadedEditKey !== currentEditKey) return null;

  return (
    <div className="space-y-2 pb-10 animate-fade-in font-devanagari" data-testid="vaidik-sankalp-screen">
      <details data-testid="sankalp-simple-guide" className="rounded-xl border border-[#D5E7E2] bg-[#F7FCFA] px-3 py-2 text-[#163B39]">
        <summary className="min-h-10 flex cursor-pointer items-center text-xs sm:text-sm font-bold text-[#0F766E]">
          संकल्प कैसे बनाएं? — आसान मार्गदर्शन
        </summary>
        <p className="pb-2 text-xs leading-6 text-[#526B67]">सही स्थान और यजमान का नाम/गोत्र भरें। मंत्र देखकर कॉपी करें।</p>
      </details>
      {/* The live date, exact time and birthplace must remain visible on opening. */}
      <section data-testid="sankalp-live-context" className="jgb-module-card bg-white border border-[#99D5CB] rounded-xl p-3 space-y-2 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold text-sm text-[#163B39]">वर्तमान संकल्प एवं स्थानीय पंचांग</h2>
          <span data-testid="sankalp-mode-status" className={`text-[11px] rounded-full px-2 py-1 font-bold ${isLiveMode ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
            {isLiveMode ? '● लाइव — 15 सेकंड में अपडेट' : 'चयनित समय — लाइव बंद'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-bold text-[#4A6B68] flex flex-col gap-1">
            <span className="inline-flex gap-1 items-center"><CalendarDays className="w-3.5 h-3.5" /> स्थानीय तारीख</span>
            <input data-testid="sankalp-date-input" aria-label="संकल्प की तारीख" type="date" value={selectedDate} onChange={handleDateChange}
              className="min-h-11 rounded-xl border border-[#CBDAD5] bg-[#F6FBF9] p-2 text-sm text-[#163B39] font-bold" />
          </label>
          <label className="text-[11px] font-bold text-[#4A6B68] flex flex-col gap-1">
            <span className="inline-flex gap-1 items-center"><Clock className="w-3.5 h-3.5" /> स्थानीय समय</span>
            <input data-testid="sankalp-time-input" aria-label="संकल्प का स्थानीय समय" type="time" value={selectedTime} onChange={handleTimeChange}
              className="min-h-11 rounded-xl border border-[#CBDAD5] bg-[#F6FBF9] p-2 text-sm text-[#163B39] font-bold" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="text-[11px] font-bold text-[#4A6B68] flex flex-col gap-1">
            <span>संकल्पकर्ता / यजमान का नाम</span>
            <input data-testid="sankalp-person-name" aria-label="संकल्पकर्ता का वास्तविक नाम"
              type="text" maxLength={80} value={personName}
              onChange={e => setPersonName(e.target.value)}
              placeholder="नाम ज्ञात हो तो लिखें"
              className="min-h-11 rounded-xl border border-[#CBDAD5] bg-[#F6FBF9] p-2 text-sm text-[#163B39] font-bold" />
          </label>
          <label className="text-[11px] font-bold text-[#4A6B68] flex flex-col gap-1">
            <span>यजमान का सत्यापित गोत्र</span>
            <input data-testid="sankalp-person-gotra" aria-label="यजमान का सत्यापित गोत्र"
              type="text" maxLength={80} value={personGotra}
              onChange={e => setPersonGotra(e.target.value)}
              placeholder="गोत्र ज्ञात हो तो लिखें"
              className="min-h-11 rounded-xl border border-[#CBDAD5] bg-[#F6FBF9] p-2 text-sm text-[#163B39] font-bold" />
          </label>
        </div>
        <p className="text-[11px] text-amber-800">नाम या गोत्र अज्ञात हो तो ‘अमुक’ आएगा; किसी गोत्र का अनुमान नहीं लगाया जाएगा।</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" data-testid="sankalp-location-trigger" onClick={() => setIsLocationModalOpen(true)}
            className="min-h-11 flex-1 text-left inline-flex items-center gap-1.5 rounded-lg border border-[#CBDAD5] bg-[#F6FBF9] px-2.5 py-2 text-xs font-bold text-[#163B39] min-w-0">
            <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
            <span className="truncate">{selectedCity.hindiName || selectedCity.name} · {selectedCity.stateHindi || selectedCity.state} · {selectedCity.timezoneId || 'UTC ऑफ़सेट'}</span>
          </button>
          <button type="button" data-testid="sankalp-live-now" onClick={handleSetNow}
            className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] text-white px-3 py-2 text-xs font-bold">
            <RefreshCcw className="w-3.5 h-3.5" /> अभी
          </button>
        </div>
        {calculationError && <p role="alert" className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded-lg">
          <AlertTriangle className="inline w-4 h-4" /> {calculationError}। अभी संकल्प-पाठ नहीं दिखाया जा रहा; स्थान/समय की पुष्टि करें।
        </p>}
        <p className="text-[11px] text-[#4A6B68] flex flex-wrap gap-2 items-center" data-testid="sankalp-local-sunrise-sunset">
          <span className="inline-flex items-center gap-1"><Sunrise className="w-3.5 h-3.5" /> आज का सूर्योदय: <strong>{livePanchang.civilDay.sunrise}</strong></span>
          <span className="inline-flex items-center gap-1"><Sunset className="w-3.5 h-3.5" /> सूर्यास्त: <strong>{livePanchang.civilDay.sunset}</strong></span>
          <span>दैनिक मास/संवत सूर्योदय-आधारित हैं।</span>
        </p>
        {livePanchang.beforeTodaySunrise && <p className="text-[11px] font-bold text-amber-900">
          अभी आज का सूर्योदय नहीं हुआ है। संकल्प का मास/संवत पिछले सूर्योदय से चल रहे धार्मिक दिवस अनुसार लिया गया है।
        </p>}
      </section>
      {/* Compact Three-Section Tab Strip */}
      <div
        role="tablist"
        aria-label="वैदिक संकल्प अनुभाग"
        data-testid="sankalp-tabs"
        className="bg-white rounded-xl border border-[#CBDAD5] shadow-2xs overflow-x-auto no-scrollbar"
      >
        <div className="flex items-stretch min-w-full">
          {SANKALP_TABS.map((tab, index) => {
            const isActive = activeTabIndex === index;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`sankalp-tab-${tab.id}`}
                onClick={() => handleSelectTab(index)}
                className={`flex-1 min-h-11 shrink-0 px-2 sm:px-3.5 py-2 text-[11.5px] sm:text-xs font-extrabold whitespace-nowrap text-center transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#0F766E] border-[#0F766E] bg-[#F0FAF7]'
                    : 'text-[#4A6B68] border-transparent hover:text-[#163B39] hover:bg-[#F6FBF9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontally Swipeable Active Section Container */}
      <div
        data-testid="sankalp-swipe-container"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="touch-pan-y select-text"
      >
        {/* Section 1: पंचांग विवरण */}
        {activeTab.id === 'panchang' && !calculationError && (
          <div
            className="jgb-module-card bg-white rounded-xl p-2.5 sm:p-3.5 border border-[#E2ECE8] shadow-2xs space-y-2"
            data-testid="dynamic-panchang-sankalp-section"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-xs sm:text-sm text-[#0F766E] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
                <span>पंचांग विवरण</span>
              </h3>
            </div>

            <p className="text-[11px] text-[#4A6B68]">तिथि, नक्षत्र, चरण, योग और करण चयनित क्षण पर लागू हैं; मास, संवत एवं धार्मिक वार स्थानीय सूर्योदय के संदर्भ में हैं।</p>

            <BorderedTwoColumnTable
              col1Header="विवरण"
              col2Header="मान"
              tableTestId="sankalp-panchang-sequence-table"
              rows={sankalpData.panchangSankalpSequence.map((item) => ({
                key: item.key,
                label: item.labelHindi,
                value: item.sanskritLine
              }))}
            />
          </div>
        )}

        {/* Section 2: संकल्प मंत्र */}
        {activeTab.id === 'mantra' && !calculationError && (
          <div
            className="w-full bg-white rounded-lg p-2 border border-[#0F766E] shadow-2xs flex flex-col min-h-[calc(100dvh-175px)]"
            data-testid="editable-sankalp-mantra-section"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E2ECE8] pb-1.5 mb-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
                <h3 className="font-extrabold text-xs sm:text-sm text-[#163B39]">
                  संकल्प मंत्र
                </h3>
                {isUserEdited && (
                  <span
                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] font-bold"
                    data-testid="sankalp-edited-badge"
                  >
                    संपादित
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRegenerateMantra}
                  data-testid="regenerate-mantra-btn"
                  className="min-h-11 flex items-center gap-1 px-2 py-1 bg-[#F6FBF9] hover:bg-[#CCFBF1] text-[#0F766E] border border-[#0F766E]/40 rounded-md text-[11px] font-bold transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>मंत्र पुनः तैयार करें</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  data-testid="copy-mantra-btn"
                  className="min-h-11 flex items-center gap-1 px-2 py-1 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-md text-[11px] font-bold transition-colors shadow-2xs"
                >
                  {copied ? <Check className="w-3 h-3 text-[#FEF3C7]" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'कॉपी हो गया' : 'मंत्र कॉपी करें'}</span>
                </button>
              </div>
            </div>

            {isUserEdited && (
              <p data-testid="sankalp-manual-edit-notice" className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5">
                आपका संपादित मंत्र सुरक्षित है। नया नाम, गोत्र या बदली हुई पंचांग-वेला लागू करने के लिए
                “मंत्र पुनः तैयार करें” दबाएँ; इससे आपका पिछला संपादन बदलेगा।
              </p>
            )}
            {hasOldSharedEdit && !isUserEdited && (
              <button type="button" onClick={handleRecoverLegacyEdit}
                data-testid="sankalp-recover-legacy-edit"
                className="text-left text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5">
                पुराने संस्करण का साझा मंत्र-संपादन मिला है। यदि यह आपका ही है, तो पुष्टि करके इस खाते में पुनः प्राप्त करें।
              </button>
            )}
            

            <textarea
              aria-label="संकल्प मंत्र"
              data-testid="sankalp-mantra-textarea"
              value={mantraText}
              onChange={handleMantraChange}
              className="flex-1 w-full min-h-[calc(100dvh-225px)] bg-[#F6FBF9] p-2.5 sm:p-3 rounded-md border border-[#CBD5E1] focus:border-[#0F766E] text-[#163B39] text-[15px] sm:text-base leading-relaxed font-bold font-devanagari break-words whitespace-pre-wrap overflow-y-auto outline-hidden resize-none"
            />
          </div>
        )}

        {/* Section 3: ब्रह्माण्डीय एवं पंचांग निर्देशांक */}
        {activeTab.id === 'coordinates' && !calculationError && (
          <div
            className="jgb-module-card bg-white rounded-xl p-2.5 sm:p-3.5 border border-[#E2ECE8] shadow-2xs space-y-2"
            data-testid="cosmic-panchang-coordinates-section"
          >
            <h3 className="font-extrabold text-[#163B39] text-xs sm:text-sm flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>ब्रह्माण्डीय एवं पंचांग निर्देशांक</span>
            </h3>

            <BorderedTwoColumnTable
              col1Header="विवरण"
              col2Header="मान"
              tableTestId="sankalp-cosmic-coordinates-table"
              rows={[
                { key: 'parardha', label: 'परार्ध', value: sankalpData.cosmicBreakdown.brahmaParardha },
                { key: 'kalpa', label: 'कल्प', value: sankalpData.cosmicBreakdown.kalpa },
                { key: 'manvantara', label: 'मन्वन्तर', value: sankalpData.cosmicBreakdown.manvantara },
                { key: 'mahayuga', label: 'महायुग', value: sankalpData.cosmicBreakdown.mahayuga },
                { key: 'yuga', label: 'युग', value: sankalpData.cosmicBreakdown.yuga },
                { key: 'samvat', label: 'विक्रम संवत एवं संवत्सर', value: sankalpData.cosmicBreakdown.samvat },
                { key: 'shaka-samvat', label: 'शक सम्वत', value: sankalpData.cosmicBreakdown.shakaSamvat },
                {
                  key: 'ayana-gola-ritu',
                  label: 'अयन, गोल व ऋतु',
                  value: `${sankalpData.cosmicBreakdown.ayana} • ${sankalpData.cosmicBreakdown.gola} • ${sankalpData.cosmicBreakdown.ritu}`
                },
                {
                  key: 'masa-paksha',
                  label: 'चान्द्र मास व पक्ष',
                  value: `${sankalpData.cosmicBreakdown.masa}, ${sankalpData.cosmicBreakdown.paksha}`
                },
                { key: 'saura-masa', label: 'सौर मास व प्रविष्टे', value: sankalpData.cosmicBreakdown.sauraMasa },
                {
                  key: 'tithi-vara',
                  label: 'तिथि व वार',
                  value: `${sankalpData.cosmicBreakdown.tithi} • ${sankalpData.cosmicBreakdown.vara}`
                },
                { key: 'nakshatra', label: 'नक्षत्र', value: sankalpData.cosmicBreakdown.nakshatra },
                { key: 'nakshatra-bhoga', label: 'नक्षत्र भोग (घटी-पल)', value: sankalpData.cosmicBreakdown.nakshatraBhoga },
                {
                  key: 'yoga-karana',
                  label: 'योग व करण',
                  value: `${sankalpData.cosmicBreakdown.yoga} योग • ${sankalpData.cosmicBreakdown.karana} करण`
                },
                { key: 'moon-rashi', label: 'चंद्रमा की वास्तविक राशि', value: sankalpData.cosmicBreakdown.moonRashi },
                { key: 'sun-rashi', label: 'सूर्य की वास्तविक राशि व प्रविष्टा', value: sankalpData.cosmicBreakdown.sunRashi },
                { key: 'jupiter-rashi', label: 'देवगुरु बृहस्पति की वास्तविक राशि', value: sankalpData.cosmicBreakdown.jupiterRashi },
                {
                  key: 'dinamana-ratrimana',
                  label: 'अहोरात्र मान (दिनमान / रात्रिमान)',
                  value: sankalpData.cosmicBreakdown.dinamanaRatrimana
                }
              ]}
            />
          </div>
        )}
      </div>

      {/* Worldwide Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocationModalOpen}
        onOpenChange={setIsLocationModalOpen}
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          recordRecentLocation(city);
          const updated = setDefaultLocation(city);
          setSelectedCity(updated);
        }}
        pageTitle="संकल्प का स्थान"
        hideTrigger
        testIdPrefix="sankalp-birthplace"
      />
    </div>
  );
};

