import { readPanchangTask } from '../engine/panchangTaskResource.ts';
/**
 * Complete Hindu Monthly Calendar & Comprehensive Daily Panchang Module
 * (संपूर्ण दैनिक पंचांग एवं हिंदू मासिक कैलेंडर — ज्योतिषाचार्य गणेश बहुगुणा)
 *
 * Flow:
 * 1. Home Tab -> दैनिक पंचांग -> Opens directly into the 7-Column Hindu Monthly Calendar
 *    with Lunar Month/Paksha/Samvat header banner, Purnimanta/Amanta toggle, Month-Year picker,
 *    Today button, Location selector, Tithi/Festival cell markers, and Monthly Vrat & Tyohar list.
 * 2. Clicking ANY date cell (or any festival row) opens the Full Daily Panchang Detail screen
 *    with all Sections A–F (Panchang 5 Angas with multi-transitions & 24h visual timeline,
 *    Chandra Masa & Samvat, Vikram Samvat 10-Member Mantri Mandal, Rashi & 4-Pada Nakshatra transitions,
 *    Ritu & Ayana, Shubh & Ashubh Samay, Anandadi & Tamil Yoga, Nivasa & Shool, Dharmik Vrat/Parana rules,
 *    Other Calendars/Epochs, Spashta Graha table, Chandrabalam, Tarabalam, Choghadiya & Daily Lagna).
 * 3. Back button returns to the Monthly Calendar preserving the exact month, year, and selected date.
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  shiftIsoDateString,
  resolveCalendarMonthStep,
  resolveDailyPanchangStep,
  classifySwipeAxis,
  evaluateSwipeRelease,
  resolveSwipeAnimationClass,
  SWIPE_ANIMATION_DURATION_MS,
  type SwipeAxis,
  type SwipeAnimationPhase
} from '../engine/panchangSwipeNavigation.ts';
import {
  calculateDailyPanchang,
  calculateTraditionalSamvatsara,
  getSauraMonthDayForConvention,
  PanchangInfo,
  SamvatsaraConvention,
  SauraDayConvention
} from '../engine/astronomy.ts';
import {
  calculateChoghadiya,
  calculateInauspiciousTimings,
  calculateAuspiciousMuhurats
} from '../engine/muhuratEngine.ts';
import { searchFestivals } from '../engine/festivalsData.ts';
import { calculateDailyFestivals, CalculatedFestival } from '../engine/festivalsEngine.ts';
import {
  calculateMonthlyHinduCalendar,
  calculateCompleteDailyPanchangDetail,
  HINDI_GREGORIAN_MONTHS,
  HINDI_WEEKDAYS_SHORT,
  type LunarMonthSystem,
  type PanchangTimeFormat,
  type SpiritualCellIconInfo
} from '../engine/hinduCalendarPanchangEngine.ts';
import {
  calculateFestivalMuhuratScreenData,
  type FestivalMuhuratScreenData
} from '../engine/festivalMuhuratScreenEngine.ts';
import {
  resolveFestivalDetailHero,
  shouldShowFestivalPradoshCard
} from '../engine/festivalDetailPresentationEngine.ts';
import { safeCopyToClipboard } from '../utils/kundliShareUtils.ts';
import {
  getOrComputeDerived,
  hydrateCalculationCacheFromIndexedDb
} from '../engine/calculationCache.ts';
import {
  getPanchangSessionState,
  savePanchangSessionState
} from '../engine/tabSessionStore.ts';
import {
  initIndexedDbCache,
  cachePanchangToIndexedDb,
  getRecentPanchangEntriesSync,
  type IndexedDbPanchangEntry
} from '../engine/indexedDbCacheEngine.ts';
import { OFFLINE_CITIES, CityLocation } from '../engine/citiesData.ts';
import {
  formatTimezoneOffset,
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation,
  getActiveAppLocation,
  setActiveAppLocation,
  getTodayDateString
} from '../engine/timezoneEngine.ts';
import { recordRecentLocation } from '../engine/smartLocationSearchEngine.ts';
import { shareNativeText } from '../engine/capacitorBridge.ts';
import { renderPersonalityCanvasPdf } from '../engine/personalityCanvasPdf.ts';
import { saveVedicUnicodePdf, shareVedicUnicodePdf } from '../engine/vedicUnicodePdfEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { PanchangDateFinder } from './PanchangDateFinder.tsx';
import type { PanchangDateSearchResult } from '../engine/panchangDateSearchEngine.ts';
import { underlyingSolarConvention, FINDER_REGIONAL_RULE_HINDI } from '../engine/finderSolarTraditions.ts';
import {
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Calendar,
  Clock,
  MapPin,
  Search,
  Compass,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Info,
  ShieldCheck,
  Flame,
  Printer,
  Share2,
  Download,
  BookOpen,
  Settings2
} from 'lucide-react';
import {
  ShankhaIcon,
  ShivlingIcon,
  ModakIcon,
  TrishulIcon,
  SuryaChakraIcon,
  DiyaIcon,
  PurnimaIcon,
  AmavasyaIcon,
  PanchangPdfActionIcon,
  PanchangHorizontalActionIcon,
  PanchangPurnimantaActionIcon,
  PanchangTodayActionIcon,
  PanchangDetailActionIcon
} from './SacredPanchangIcons.tsx';

interface Props {
  onOpenCosmicTime?: () => void;
  onBack?: () => void;
}


/**
 * Realistic Moon Phase SVG Disc (सटीक चन्द्र कला चित्रण)
 */
const MoonPhaseDiscSvg: React.FC<{ tithiNumber: number; size?: number }> = ({
  tithiNumber,
  size = 44
}) => {
  const isPurnima = tithiNumber === 15;
  const isAmavasya = tithiNumber === 30;
  const isShukla = tithiNumber <= 15;
  const phaseRatio = isShukla ? tithiNumber / 15 : (30 - tithiNumber) / 15; // 0 (new) .. 1 (full)

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="rounded-full shrink-0 shadow-md border-2 border-[#D4A856]/80 bg-[#12161B] overflow-hidden"
      aria-label={`चन्द्र कला तिथि ${tithiNumber}`}
    >
      <defs>
        <radialGradient id="moonLitGrad" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#EDE8D5" />
          <stop offset="100%" stopColor="#C8C0A6" />
        </radialGradient>
        <radialGradient id="moonDarkGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2A3038" />
          <stop offset="100%" stopColor="#0F1318" />
        </radialGradient>
      </defs>
      {/* Dark background sphere */}
      <circle cx="32" cy="32" r="29" fill="url(#moonDarkGrad)" />
      {/* Lit Moon Surface */}
      {isPurnima && <circle cx="32" cy="32" r="29" fill="url(#moonLitGrad)" />}
      {!isPurnima && !isAmavasya && (
        <path
          d={(() => {
            const r = 29;
            const rx = Math.max(0.5, Math.abs(1 - 2 * phaseRatio) * r);
            const sweepOuter = isShukla ? 1 : 0;
            const sweepInner = phaseRatio > 0.5 ? sweepOuter : 1 - sweepOuter;
            return `M 32 ${32 - r} A ${r} ${r} 0 0 ${sweepOuter} 32 ${32 + r} A ${rx} ${r} 0 0 ${sweepInner} 32 ${32 - r} Z`;
          })()}
          fill="url(#moonLitGrad)"
        />
      )}
      {/* Subtle Lunar Seas / Mare Textures */}
      <circle cx="26" cy="24" r="5" fill="#4B5563" opacity="0.16" />
      <circle cx="38" cy="36" r="6" fill="#4B5563" opacity="0.14" />
      <circle cx="35" cy="20" r="3.5" fill="#4B5563" opacity="0.14" />
      <circle cx="23" cy="37" r="4" fill="#4B5563" opacity="0.12" />
      <circle
        cx="32"
        cy="32"
        r="29"
        fill="none"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="1.2"
      />
    </svg>
  );
};

/**
 * Render sacred festival micro-icon (12–16px) for calendar date cell
 * - एकादशी — शंख
 * - प्रदोष व्रत — शिवलिंग
 * - चतुर्थी व्रत — मोदक / गणेश
 * - अष्टमी / नवमी के प्रमुख व्रत — त्रिशूल
 * - पूर्णिमा — पूर्ण चन्द्र
 * - अमावस्या — कृष्ण चन्द्र
 * - अन्य त्योहार — संबंधित धार्मिक प्रतीक (दीपावली -> दीया, संक्रान्ति -> सूर्य चक्र)
 */
const renderSacredMicroIcon = (icon: SpiritualCellIconInfo, size: number = 14) => {
  switch (icon.type) {
    case 'shankha':
      return <ShankhaIcon size={size} />;
    case 'shivling':
      return <ShivlingIcon size={size} />;
    case 'modak':
      return <ModakIcon size={size} />;
    case 'trishul':
      return <TrishulIcon size={size} />;
    case 'purnima':
      return <PurnimaIcon size={size} />;
    case 'amavasya':
      return <AmavasyaIcon size={size} />;
    case 'diya':
      return <DiyaIcon size={size} />;
    case 'surya':
      return <SuryaChakraIcon size={size} />;
    default:
      return null;
  }
};

export const DailyPanchangView: React.FC<Props> = React.memo(({ onBack, onOpenCosmicTime }) => {
  const initialSession = useMemo(() => getPanchangSessionState(), []);
  const [selectedCity, setSelectedCity] = useState<CityLocation>(
    () => getDefaultLocation() || initialSession?.selectedCity || getActiveAppLocation()
  );

  // Automatically apply Settings Default Location changes to Panchang, Festivals & Puja Timings
  useEffect(() => {
    setSelectedCity(getDefaultLocation());
    return subscribeToDefaultLocation((updatedDefaultCity) => {
      setSelectedCity(updatedDefaultCity);
    });
  }, []);

  // The selected city's civil day is the only live datum needed for this
  // calendar. Re-rendering this large view every 30 seconds (even when the
  // date has not changed) causes avoidable work on low-end Android devices.
  const [todayDateStr, setTodayDateStr] = useState<string>(
    () => getTodayDateString(selectedCity.timezoneId, selectedCity.timezone)
  );

  useEffect(() => {
    const handleSyncLiveDate = () => {
      if (document.visibilityState === 'visible') {
        const nextDate = getTodayDateString(selectedCity.timezoneId, selectedCity.timezone);
        setTodayDateStr(previousDate => previousDate === nextDate ? previousDate : nextDate);
      }
    };

    // Android WebView dispatches visibilitychange on document, not window.
    // Recheck immediately when the location changes or the screen resumes.
    handleSyncLiveDate();
    document.addEventListener('visibilitychange', handleSyncLiveDate);
    window.addEventListener('focus', handleSyncLiveDate);
    window.addEventListener('pageshow', handleSyncLiveDate);

    const intervalId = setInterval(handleSyncLiveDate, 30000);

    return () => {
      document.removeEventListener('visibilitychange', handleSyncLiveDate);
      window.removeEventListener('focus', handleSyncLiveDate);
      window.removeEventListener('pageshow', handleSyncLiveDate);
      clearInterval(intervalId);
    };
  }, [selectedCity.timezoneId, selectedCity.timezone]);

  const [followToday, setFollowToday] = useState<boolean>(
    () => initialSession?.followToday ?? (!initialSession?.selectedDate || initialSession.selectedDate === todayDateStr)
  );

  const [selectedDate, setSelectedDate] = useState<string>(
    () => (initialSession?.followToday ? todayDateStr : initialSession?.selectedDate ?? todayDateStr)
  );
  const [calendarYear, setCalendarYear] = useState<number>(() => {
    if (initialSession?.calendarYear && Number.isFinite(initialSession.calendarYear)) {
      return initialSession.calendarYear;
    }
    const y = Number(todayDateStr.split('-')[0]);
    return Number.isFinite(y) ? y : 2026;
  });
  const [calendarMonth, setCalendarMonth] = useState<number>(() => {
    if (initialSession?.calendarMonth && Number.isFinite(initialSession.calendarMonth)) {
      return initialSession.calendarMonth;
    }
    const m = Number(todayDateStr.split('-')[1]);
    return Number.isFinite(m) ? m : 11;
  });

  // Advance an explicitly live Panchang at midnight in the chosen city's IANA
  // timezone. A manually selected past/future date is intentionally preserved.
  useEffect(() => {
    if (!followToday) return;
    const [year, month] = todayDateStr.split('-').map(Number);
    setSelectedDate(todayDateStr);
    setCalendarYear(year);
    setCalendarMonth(month);
  }, [followToday, todayDateStr]);

  // Primary View Mode: 'calendar' opens first when clicking दैनिक पंचांग on Home Tab;
  // clicking any date opens 'detail' (संपूर्ण दैनिक पंचांग विवरण)
  const [viewMode, setViewMode] = useState<'calendar' | 'detail'>('calendar');
  useEffect(() => {
    if (initialSession?.viewMode && initialSession.viewMode !== 'calendar') {
      setViewMode(initialSession.viewMode);
    }
  }, [initialSession]);
  const [lunarMonthSystem, setLunarMonthSystem] = useState<LunarMonthSystem>(
    () => initialSession?.lunarMonthSystem ?? 'Purnimanta'
  );
  const [timeFormat, setTimeFormat] = useState<PanchangTimeFormat>(
    () => initialSession?.timeFormat ?? '12h'
  );
  const [showDailyTimeSettings, setShowDailyTimeSettings] = useState(false);
  const [samvatsaraConvention, setSamvatsaraConvention] =
    useState<SamvatsaraConvention>(
      () => initialSession?.samvatsaraConvention ?? 'NorthIndianBrihaspatya'
    );
  const [sauraDayConvention, setSauraDayConvention] = useState<SauraDayConvention>('NorthIndiaPravishte');
  const [finderMatchedDay, setFinderMatchedDay] = useState<PanchangDateSearchResult | null>(null);

  useEffect(() => {
    savePanchangSessionState({
      selectedCity,
      selectedDate,
      followToday,
      calendarYear,
      calendarMonth,
      viewMode,
      lunarMonthSystem,
      timeFormat,
      samvatsaraConvention
    });
  }, [
    selectedCity,
    selectedDate,
    followToday,
    calendarYear,
    calendarMonth,
    viewMode,
    lunarMonthSystem,
    timeFormat,
    samvatsaraConvention
  ]);

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isMonthYearModalOpen, setIsMonthYearModalOpen] = useState(false);
  const [isFinderOpen, setIsFinderOpen] = useState(false);

  const [isCalendarBannerExpanded, setIsCalendarBannerExpanded] = useState(true);
  const [isCalendarSearchOpen, setIsCalendarSearchOpen] = useState(false);
  const [calendarFestivalSearch, setCalendarFestivalSearch] = useState('');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [ekadashiTradition, setEkadashiTradition] = useState<'Smartha' | 'Vaishnava'>('Smartha');
  const [ekadashiTimeSettingsOpen, setEkadashiTimeSettingsOpen] = useState(false);
  const [showBhogaRuleNote, setShowBhogaRuleNote] = useState(false);
  const [showSauraRuleNote, setShowSauraRuleNote] = useState(false);
  const [expandedTodayFestIds, setExpandedTodayFestIds] = useState<Record<string, boolean>>({});
  const [expandedFestivalIds, setExpandedFestivalIds] = useState<Record<string, boolean>>({});
  const [expandedHoraIndex, setExpandedHoraIndex] = useState<string | null>(null);
  const [festivalQuery, setFestivalQuery] = useState('');
  const [festivalCategory] = useState('All');
  const [focusFestivalOnOpen, setFocusFestivalOnOpen] = useState(false);
  const [activeFestivalTarget, setActiveFestivalTarget] = useState<{
    dateStr: string;
    festival?: CalculatedFestival | null;
    festivalNameHindi: string;
  } | null>(null);

  const openFestivalMuhuratScreen = useCallback(
    (dateStr: string, festivals: CalculatedFestival[], clickedNameHindi?: string) => {
      const [y, m] = dateStr.split('-').map(Number);
      setFollowToday(false);
      setSelectedDate(dateStr);
      if (Number.isFinite(y) && Number.isFinite(m)) {
        setCalendarYear(y);
        setCalendarMonth(m);
      }
      const cleanClicked = (clickedNameHindi || '').trim();
      let matchedFest: CalculatedFestival | undefined = cleanClicked ? undefined : festivals[0];
      if (cleanClicked && festivals.length > 0) {
        const exactOrPartial = festivals.find(
          f =>
            f.hindiName === cleanClicked ||
            f.hindiName.includes(cleanClicked) ||
            cleanClicked.includes(f.hindiName.replace(/\s*\(.*?\)/g, '').trim()) ||
            (cleanClicked.includes('लक्ष्मी') && f.id.includes('diwali')) ||
            (cleanClicked.includes('दीपावली') && f.id.includes('diwali')) ||
            (cleanClicked.includes('दीवाली') && f.id.includes('diwali'))
        );
        if (exactOrPartial) {
          matchedFest = exactOrPartial;
        }
      }
      setEkadashiTradition('Smartha');
      setEkadashiTimeSettingsOpen(false);
      setActiveFestivalTarget({
        dateStr,
        festival: matchedFest || null,
        festivalNameHindi: cleanClicked || matchedFest?.hindiName || ''
      });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  // Collapsible sections in Detail View (All open by default for full scanability)
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [horaTab, setHoraTab] = useState<'day' | 'night'>('day');
  const [activeDailyMuhuratDrawer, setActiveDailyMuhuratDrawer] = useState<
    'none' | 'chandrabala' | 'tarabala' | 'choghadiya' | 'lagna' | 'directory'
  >('none');
  const [festivalCopyToast, setFestivalCopyToast] = useState<string | null>(null);
  const [dailyPdfBusy, setDailyPdfBusy] = useState(false);
  const [dailyPdfFeedback, setDailyPdfFeedback] = useState('');

  const handleCopyFestivalInfo = async (isPostReady: boolean = false) => {
    if (!festivalScreenData) return;
    let text = '';
    const cityName = selectedCity.hindiName;
    if (festivalScreenData.isEkadashi && festivalScreenData.ekadashiSection) {
      const ek = festivalScreenData.ekadashiSection;
      const tradition = ekadashiTradition === 'Vaishnava' ? ek.vaishnavaParana : ek.smarthaParana;
      const validParana = !!tradition && Number.isFinite(tradition.paranaStartMs)
        && Number.isFinite(tradition.paranaEndMs) && tradition.paranaEndMs > tradition.paranaStartMs;
      const paranaTime = validParana ? tradition.paranaTimeRangeFormatted : 'पारण समय की गणना उपलब्ध नहीं';
      const duration = validParana ? tradition.paranaDurationFormatted : '';
      const traditionHindi = ekadashiTradition === 'Vaishnava' ? 'वैष्णव' : 'स्मार्त';
      const vratDate = tradition?.vratDateFormattedHindi || ek.weekdayAndDateHindi;
      const paranaDate = tradition?.paranaDateFormattedHindi || 'गणना उपलब्ध नहीं';
      if (isPostReady) {
        text = `🙏 ${ek.festivalTitleHindi} (${traditionHindi}) 🙏\n📍 स्थान: ${cityName}\n🗓️ व्रत: ${vratDate}\n🗓️ पारण: ${paranaDate}\n⏰ शुभ पारण समय: ${paranaTime}\n⏱️ ${duration}\n— ज्योतिषाचार्य गणेश बहुगुणा`;
      } else {
        text = `🔱 श्री ज्योतिष संस्थान — ज्योतिषाचार्य गणेश बहुगुणा 🔱\n📅 ${ek.festivalTitleHindi} (${traditionHindi})\n📍 स्थान: ${cityName}\n🗓️ व्रत दिनांक: ${vratDate}\n🗓️ पारण दिनांक: ${paranaDate}\n⏰ शुभ पारण मुहूर्त: ${paranaTime}\n⏱️ ${duration}\nएकादशी प्रारंभ: ${ek.tithiStartTimeHindi}\nएकादशी समाप्त: ${ek.tithiEndTimeHindi}\n🌅 सूर्योदय: ${tradition?.sunriseTimeFormatted || ek.sunriseTimeHindi || '—'}\n🐚 हरिवासर समाप्ति: ${tradition?.hariVasaraEndTimeFormatted || ek.hariVasaraEndHindi}\n— ज्योतिषाचार्य गणेश बहुगुणा`;
      }
    } else {
      const title = festivalScreenData.festivalNameHindi;
      const timeLine = festivalHero?.timeHindi
        ? `⏰ ${festivalHero.labelHindi}: ${festivalHero.timeHindi}`
        : 'ℹ️ इस पर्व का विशिष्ट पूजा मुहूर्त अभी उपलब्ध नहीं है।';
      if (isPostReady) {
        text = `🙏 ${title} (${festivalScreenData.formattedDateHindi}) 🙏\n📍 स्थान: ${cityName}\n${timeLine}\n— ज्योतिषाचार्य गणेश बहुगुणा`;
      } else {
        text = `🔱 श्री ज्योतिष संस्थान — ज्योतिषाचार्य गणेश बहुगुणा 🔱\n📅 ${title}\n📍 स्थान: ${cityName}\n🗓️ दिनांक: ${festivalScreenData.formattedDateHindi}\n${timeLine}\n${festivalHero?.methodHindi || ''}\n— ज्योतिषाचार्य गणेश बहुगुणा`;
      }
    }

    const ok = await safeCopyToClipboard(text);
    if (ok) {
      setFestivalCopyToast(isPostReady ? 'पोस्ट के लिए जानकारी कॉपी हो गई!' : 'सम्पूर्ण जानकारी कॉपी हो गई!');
      setTimeout(() => setFestivalCopyToast(null), 3000);
    }
  };

  const toggleSectionCollapse = (sectionKey: string) => {
    setCollapsedSections(prev => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  };

  const expandOrCollapseAll = () => {
    const keys = [
      'panchang5',
      'samvat',
      'mantri',
      'rashiNak',
      'rituAyana',
      'shubh',
      'ashubh',
      'anandadi',
      'nivasa',
      'drikMuhurat',
      'horaChakra',
      'dharmik',
      'epoch',
      'graha',
      'muhuratSub'
    ];
    const anyCollapsed = keys.some(k => collapsedSections[k]);
    if (anyCollapsed) {
      setCollapsedSections({});
    } else {
      const next: Record<string, boolean> = {};
      keys.forEach(k => {
        next[k] = true;
      });
      setCollapsedSections(next);
    }
  };

  // Intercept Hardware & App Header Back Button when inside Festival Screen or Detail View
  // so Back returns to the previous view preserving the exact month, year, and selected date!
  useEffect(() => {
    const handlePanchangBack = (e: Event) => {
      if (activeFestivalTarget) {
        e.preventDefault();
        setActiveFestivalTarget(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (isFinderOpen) {
        e.preventDefault();
        setIsFinderOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (viewMode === 'detail') {
        e.preventDefault();
        setViewMode('calendar');
        setFocusFestivalOnOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('jyotish_panchang_back', handlePanchangBack);
    return () => window.removeEventListener('jyotish_panchang_back', handlePanchangBack);
  }, [viewMode, activeFestivalTarget, isFinderOpen]);

  // Synchronous state ref so rapid swipes always read the latest date/month/viewMode
  const navStateRef = useRef({
    selectedDate,
    calendarYear,
    calendarMonth,
    viewMode,
    todayDateStr
  });
  navStateRef.current = {
    selectedDate,
    calendarYear,
    calendarMonth,
    viewMode,
    todayDateStr
  };

  // Swipe animation & gesture tracking state (240ms smooth slide, axis lock, rapid-swipe guard)
  const [swipeAnimPhase, setSwipeAnimPhase] = useState<SwipeAnimationPhase>('idle');
  const swipeCooldownRef = useRef<boolean>(false);
  const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeRafRef = useRef<number | null>(null);
  const lastSwipeCompletedAtRef = useRef<number>(0);
  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    axis: SwipeAxis;
    pointerId: number | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    axis: null,
    pointerId: null
  });

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      if (swipeRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(swipeRafRef.current);
      }
    };
  }, []);

  const triggerSlideTransition = useCallback((direction: 'left' | 'right') => {
    swipeCooldownRef.current = true;
    if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    if (swipeRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(swipeRafRef.current);
    }

    // Left swipe (←) brings new page in from right; Right swipe (→) brings new page in from left
    setSwipeAnimPhase(direction === 'left' ? 'enter-from-right' : 'enter-from-left');

    if (typeof requestAnimationFrame === 'function') {
      swipeRafRef.current = requestAnimationFrame(() => {
        swipeRafRef.current = requestAnimationFrame(() => {
          setSwipeAnimPhase('idle');
        });
      });
    } else {
      setSwipeAnimPhase('idle');
    }

    swipeTimerRef.current = setTimeout(() => {
      swipeCooldownRef.current = false;
    }, SWIPE_ANIMATION_DURATION_MS);
  }, []);

  // Keep calendarYear & calendarMonth synced when selectedDate changes inside Detail View
  const selectDateAndSyncCalendar = useCallback(
    (isoDate: string, openDetail: boolean, fromFestivalClick: boolean = false) => {
      const [y, m] = isoDate.split('-').map(Number);
      setFollowToday(false);
      setSelectedDate(isoDate);
      if (Number.isFinite(y) && Number.isFinite(m)) {
        setCalendarYear(y);
        setCalendarMonth(m);
        navStateRef.current.calendarYear = y;
        navStateRef.current.calendarMonth = m;
      }
      navStateRef.current.selectedDate = isoDate;
      setFocusFestivalOnOpen(fromFestivalClick);
      if (openDetail) {
        setViewMode('detail');
        navStateRef.current.viewMode = 'detail';
        if (typeof window !== 'undefined' && !fromFestivalClick) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    []
  );

  // Scroll to Dharmik Vivaran if user clicked a festival row in the Monthly Calendar
  useEffect(() => {
    if (viewMode === 'detail' && focusFestivalOnOpen && typeof document !== 'undefined') {
      const timer = setTimeout(() => {
        const el = document.querySelector('[data-testid="detail-section-dharmik-vivaran"]');
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [viewMode, focusFestivalOnOpen, selectedDate]);

  const stepCalendarMonth = useCallback(
    (deltaMonths: number, withSlideAnim: boolean = true) => {
      if (deltaMonths !== 0) setFollowToday(false);
      const cur = navStateRef.current;
      const next = resolveCalendarMonthStep({
        calendarYear: cur.calendarYear,
        calendarMonth: cur.calendarMonth,
        selectedDate: cur.selectedDate,
        deltaMonths,
        todayDateStr: cur.todayDateStr
      });
      navStateRef.current.calendarYear = next.calendarYear;
      navStateRef.current.calendarMonth = next.calendarMonth;
      navStateRef.current.selectedDate = next.selectedDate;
      setCalendarYear(next.calendarYear);
      setCalendarMonth(next.calendarMonth);
      setSelectedDate(next.selectedDate);
      if (withSlideAnim && deltaMonths !== 0) {
        triggerSlideTransition(deltaMonths > 0 ? 'left' : 'right');
      }
    },
    [triggerSlideTransition]
  );

  const stepSelectedDay = useCallback(
    (deltaDays: number, withSlideAnim: boolean = true) => {
      const cur = navStateRef.current;
      const next = resolveDailyPanchangStep({
        selectedDate: cur.selectedDate,
        deltaDays
      });
      selectDateAndSyncCalendar(next.selectedDate, false, false);
      if (withSlideAnim && deltaDays !== 0) {
        triggerSlideTransition(deltaDays > 0 ? 'left' : 'right');
      }
    },
    [selectDateAndSyncCalendar, triggerSlideTransition]
  );

  // Touch & Pointer Swipe Gesture Handlers (Android Touch + Mobile + Pointer)
  const shouldIgnoreSwipeStart = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest('input, select, textarea, [data-no-swipe="true"], [data-testid="panchang-recent-cached-strip"]')
    );
  };

  const beginSwipeGesture = (clientX: number, clientY: number, pointerId: number | null = null) => {
    if (swipeCooldownRef.current) return;
    gestureRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      lastX: clientX,
      lastY: clientY,
      startTime: Date.now(),
      axis: null,
      pointerId
    };
  };

  const updateSwipeGesture = (clientX: number, clientY: number) => {
    const g = gestureRef.current;
    if (!g.active || swipeCooldownRef.current) return;

    g.lastX = clientX;
    g.lastY = clientY;
    const dx = clientX - g.startX;
    const dy = clientY - g.startY;
    const nextAxis = classifySwipeAxis(dx, dy, g.axis);
    g.axis = nextAxis;

    if (nextAxis === 'y') {
      // Vertical scroll detected: cancel horizontal swipe tracking immediately so scroll has zero conflict
      g.active = false;
      if (swipeAnimPhase !== 'idle') {
        setSwipeAnimPhase('idle');
      }
      return;
    }

    if (nextAxis === 'x') {
      // Follow finger direction smoothly
      if (dx < -44) {
        if (swipeAnimPhase !== 'drag-left-md') setSwipeAnimPhase('drag-left-md');
      } else if (dx < -14) {
        if (swipeAnimPhase !== 'drag-left-sm') setSwipeAnimPhase('drag-left-sm');
      } else if (dx > 44) {
        if (swipeAnimPhase !== 'drag-right-md') setSwipeAnimPhase('drag-right-md');
      } else if (dx > 14) {
        if (swipeAnimPhase !== 'drag-right-sm') setSwipeAnimPhase('drag-right-sm');
      } else if (swipeAnimPhase !== 'idle') {
        setSwipeAnimPhase('idle');
      }
    }
  };

  const completeSwipeGesture = (clientX: number, clientY: number, mode: 'calendar' | 'detail') => {
    const g = gestureRef.current;
    if (!g.active) {
      if (!swipeCooldownRef.current && swipeAnimPhase !== 'idle') {
        setSwipeAnimPhase('idle');
      }
      return;
    }
    g.active = false;

    const result = evaluateSwipeRelease({
      startX: g.startX,
      startY: g.startY,
      endX: clientX,
      endY: clientY,
      durationMs: Math.max(1, Date.now() - g.startTime),
      lockedAxis: g.axis,
      isCooldownActive: swipeCooldownRef.current
    });

    if (!result.triggered || result.stepDelta === 0 || !result.direction) {
      setSwipeAnimPhase('idle');
      return;
    }

    lastSwipeCompletedAtRef.current = Date.now();
    if (mode === 'calendar') {
      stepCalendarMonth(result.stepDelta, true);
    } else {
      stepSelectedDay(result.stepDelta, true);
    }
  };

  const cancelSwipeGesture = () => {
    gestureRef.current.active = false;
    gestureRef.current.axis = null;
    if (!swipeCooldownRef.current) {
      setSwipeAnimPhase('idle');
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || shouldIgnoreSwipeStart(e.target)) return;
    const t = e.touches[0];
    beginSwipeGesture(t.clientX, t.clientY, null);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!gestureRef.current.active || e.touches.length !== 1) return;
    const t = e.touches[0];
    updateSwipeGesture(t.clientX, t.clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>, mode: 'calendar' | 'detail') => {
    if (!gestureRef.current.active) return;
    const t = e.changedTouches[0];
    completeSwipeGesture(
      t ? t.clientX : gestureRef.current.lastX,
      t ? t.clientY : gestureRef.current.lastY,
      mode
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0 || shouldIgnoreSwipeStart(e.target)) return;
    beginSwipeGesture(e.clientX, e.clientY, e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !gestureRef.current.active) return;
    updateSwipeGesture(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>, mode: 'calendar' | 'detail') => {
    if (e.pointerType === 'touch' || !gestureRef.current.active) return;
    completeSwipeGesture(e.clientX, e.clientY, mode);
  };

  const handleClickCaptureAfterSwipe = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() - lastSwipeCompletedAtRef.current < 140) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const jumpToToday = () => {
    const today = getTodayDateString(selectedCity.timezoneId, selectedCity.timezone);
    const [y, m] = today.split('-').map(Number);
    setFollowToday(true);
    setCalendarYear(y);
    setCalendarMonth(m);
    setSelectedDate(today);
  };

  const monthlyCalendar = readPanchangTask<ReturnType<typeof calculateMonthlyHinduCalendar>>(
    'PANCHANG_MONTH', [calendarYear, calendarMonth, selectedCity, lunarMonthSystem, todayDateStr]
  );
  const detailData = readPanchangTask<ReturnType<typeof calculateCompleteDailyPanchangDetail>>(
    'PANCHANG_DETAIL', [selectedDate, selectedCity, lunarMonthSystem, timeFormat]
  );

  const panchang: PanchangInfo = detailData.panchang;
  const panchangDateCityKey = useMemo(
    () =>
      `panchangView:${selectedDate}|${selectedCity.latitude.toFixed(4)}|${selectedCity.longitude.toFixed(4)}|${selectedCity.timezone}|${selectedCity.timezoneId || ''}`,
    [selectedDate, selectedCity]
  );

  const activeSamvatsara = useMemo(
    () =>
      calculateTraditionalSamvatsara(
        panchang.samvat.shakaSamvat,
        panchang.samvat.vikramSamvat,
        samvatsaraConvention
      ),
    [panchang.samvat.shakaSamvat, panchang.samvat.vikramSamvat, samvatsaraConvention]
  );

  const activeSauraConvention = useMemo(
    () => getSauraMonthDayForConvention(panchang, sauraDayConvention),
    [panchang, sauraDayConvention]
  );
  const civilSauraConvention = useMemo(
    () => getSauraMonthDayForConvention(panchang, 'BengalMidnight'),
    [panchang]
  );
  const choghadiya = useMemo(
    () => getOrComputeDerived(`${panchangDateCityKey}|choghadiya`, () => calculateChoghadiya(panchang)),
    [panchangDateCityKey, panchang]
  );
  const inauspicious = useMemo(
    () => getOrComputeDerived(`${panchangDateCityKey}|inauspicious`, () => calculateInauspiciousTimings(panchang)),
    [panchangDateCityKey, panchang]
  );
  const auspicious = useMemo(
    () => getOrComputeDerived(`${panchangDateCityKey}|auspicious`, () => calculateAuspiciousMuhurats(panchang)),
    [panchangDateCityKey, panchang]
  );
  const todayFestivals: CalculatedFestival[] = detailData.festivals;
  const filteredFestivals = useMemo(
    () =>
      activeDailyMuhuratDrawer === 'directory'
        ? searchFestivals(festivalQuery, festivalCategory)
        : [],
    [activeDailyMuhuratDrawer, festivalQuery, festivalCategory]
  );

  // Offline IndexedDB Cache Synchronization
  const [recentCachedPanchangs, setRecentCachedPanchangs] = useState<IndexedDbPanchangEntry[]>(() =>
    getRecentPanchangEntriesSync(8)
  );

  const refreshCachedPanchangs = useCallback(() => {
    setRecentCachedPanchangs(getRecentPanchangEntriesSync(8));
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      await initIndexedDbCache();
      await hydrateCalculationCacheFromIndexedDb();
      if (mounted) {
        setRecentCachedPanchangs(getRecentPanchangEntriesSync(8));
      }
    })();

    if (typeof window !== 'undefined') {
      window.addEventListener('jyotish_indexeddb_cache_updated', refreshCachedPanchangs);
      return () => {
        mounted = false;
        window.removeEventListener('jyotish_indexeddb_cache_updated', refreshCachedPanchangs);
      };
    }
    return () => {
      mounted = false;
    };
  }, [refreshCachedPanchangs]);

  useEffect(() => {
    void cachePanchangToIndexedDb({
      cacheKey: panchangDateCityKey,
      dateStr: selectedDate,
      locationName: selectedCity.name,
      hindiLocationName: selectedCity.hindiName,
      latitude: selectedCity.latitude,
      longitude: selectedCity.longitude,
      timezone: selectedCity.timezone,
      timezoneId: selectedCity.timezoneId,
      panchangPayload: panchang,
      choghadiyaPayload: choghadiya,
      inauspiciousPayload: inauspicious,
      auspiciousPayload: auspicious,
      festivalsPayload: todayFestivals
    });
  }, [
    panchangDateCityKey,
    selectedDate,
    selectedCity,
    panchang,
    choghadiya,
    inauspicious,
    auspicious,
    todayFestivals
  ]);

  const toggleTodayFestExpand = (id: string) => {
    setExpandedTodayFestIds(prev => ({ ...prev, [id]: prev[id] === false ? true : false }));
  };

  const toggleFestivalExpand = (id: string) => {
    setExpandedFestivalIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSharePanchang = async () => {
    const summaryText = [
      `📜 ज्योतिषाचार्य गणेश बहुगुणा — दैनिक पञ्चाङ्ग`,
      `📅 दिनाङ्क: ${detailData.day} ${detailData.gregorianMonthHindi} ${detailData.year} (${detailData.weekdayFullHindi})`,
      `📍 स्थान: ${selectedCity.hindiName} (UTC${formatTimezoneOffset(selectedCity.timezone)})`,
      `🕉️ संवत्: विक्रम सम्वत् ${panchang.samvat.vikramSamvat} (${activeSamvatsara.hindiName}) | शक सम्वत् ${panchang.samvat.shakaSamvat}`,
      `🌙 मास एवं तिथि: ${detailData.headerSummary.lunarMonthHindi} (${panchang.tithi.pakshaHindi}) — ${detailData.fiveAngas.tithiTransitions.map(t => `${t.nameHindi} ${t.endTimeFormatted || ''}`).join(', ')}`,
      `✨ नक्षत्र: ${detailData.fiveAngas.nakshatraTransitions.map(n => `${n.nameHindi} ${n.endTimeFormatted || ''}`).join(', ')}`,
      `🧘 योग: ${detailData.fiveAngas.yogaTransitions.map(y => `${y.nameHindi} ${y.endTimeFormatted || ''}`).join(', ')}`,
      `🌅 सूर्योदय: ${panchang.sunrise} | 🌇 सूर्यास्त: ${panchang.sunset}`,
      `✅ अभिजित मुहूर्त: ${detailData.shubhSamayList[0]?.timeRangeHindi || ''}`,
      `⚠️ राहु काल: ${detailData.ashubhSamayList[0]?.timeRangeHindi || ''}`,
      detailData.headerSummary.festivalBannerLine
        ? `🎉 पर्व/व्रत: ${detailData.headerSummary.festivalBannerLine}`
        : ''
    ]
      .filter(Boolean)
      .join('\n');

    const shared = await shareNativeText('दैनिक पञ्चाङ्ग — ज्योतिषाचार्य गणेश बहुगुणा', summaryText);
    if (!shared && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(summaryText).catch(() => {});
    }
  };

  const handlePrintPanchang = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  // A real, offline PDF file for the selected day and location, with browser-
  // shaped Devanagari glyphs. This is distinct from the monthly print preview.
  const makeDailyPanchangPdf = async () => {
    const transitionLines = (items: { nameHindi: string; endTimeFormatted?: string | null }[]) =>
      items.map(item => `${item.nameHindi} — समाप्ति ${item.endTimeFormatted || 'समय उपलब्ध नहीं'}`);
    return renderPersonalityCanvasPdf({
      title: `दैनिक पंचांग — ${selectedDate}`,
      format: 'professional',
      lines: [
        `## जन्मस्थान/गणना स्थान`,
        `स्थान: ${selectedCity.hindiName} (${selectedCity.name})`,
        `अक्षांश: ${selectedCity.latitude.toFixed(5)}°, देशांतर: ${selectedCity.longitude.toFixed(5)}°`,
        `समय-क्षेत्र: ${selectedCity.timezoneId} • दिनांक: ${selectedDate} (${detailData.weekdayFullHindi})`,
        `## पंचांग के पाँच अंग`,
        `पक्ष: ${panchang.tithi.pakshaHindi} • तिथि: ${panchang.tithi.hindiName}`,
        `नक्षत्र: ${panchang.nakshatra.hindiName} • योग: ${panchang.yoga.hindiName} • करण: ${panchang.karana.hindiName}`,
        `सूर्योदय: ${panchang.sunrise} • सूर्यास्त: ${panchang.sunset}`,
        `## मास और संवत`,
        `${detailData.headerSummary.lunarMonthHindi} • विक्रम संवत ${panchang.samvat.vikramSamvat} • शक संवत ${panchang.samvat.shakaSamvat}`,
        `## तिथि संक्रमण`, ...transitionLines(detailData.fiveAngas.tithiTransitions),
        `## नक्षत्र संक्रमण`, ...transitionLines(detailData.fiveAngas.nakshatraTransitions),
        `## योग संक्रमण`, ...transitionLines(detailData.fiveAngas.yogaTransitions),
        `## करण संक्रमण`, ...transitionLines(detailData.fiveAngas.karanaTransitions),
        `## शुभ एवं अशुभ समय`,
        ...detailData.shubhSamayList.map(item => `${item.labelHindi}: ${item.timeRangeHindi}`),
        ...detailData.ashubhSamayList.map(item => `${item.labelHindi}: ${item.timeRangeHindi}`),
        `स्थानीय सूर्योदय पर आधारित गणना; उपयुक्त मुहूर्त हेतु व्यक्तिगत कुंडली एवं नियमों की जाँच आवश्यक।`
      ]
    });
  };

  const handleDailyPdfAction = async (share: boolean) => {
    if (dailyPdfBusy) return;
    setDailyPdfBusy(true);
    setDailyPdfFeedback('');
    try {
      const bytes = await makeDailyPanchangPdf();
      const filename = `Dainik_Panchang_${selectedDate}.pdf`;
      if (share) await shareVedicUnicodePdf(bytes, filename, `दैनिक पंचांग ${selectedDate}`);
      else await saveVedicUnicodePdf(bytes, filename);
      setDailyPdfFeedback(share ? 'PDF शेयर सुविधा खोली गई' : 'दैनिक पंचांग PDF डाउनलोड प्रारंभ हुआ');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') {
        setDailyPdfFeedback(error instanceof Error ? error.message : 'PDF उपलब्ध नहीं है');
      }
    } finally {
      setDailyPdfBusy(false);
    }
  };

  const festivalScreenData: FestivalMuhuratScreenData | null = useMemo(() => {
    if (!activeFestivalTarget) return null;
    const key = `festMuhuratScreen:v62:${activeFestivalTarget.dateStr}|${activeFestivalTarget.festival?.id || ''}|${activeFestivalTarget.festivalNameHindi}|${selectedCity.latitude.toFixed(4)}|${selectedCity.longitude.toFixed(4)}|${selectedCity.timezone}|${selectedCity.timezoneId || ''}|${timeFormat}`;
    return getOrComputeDerived(key, () =>
      calculateFestivalMuhuratScreenData(
        activeFestivalTarget.dateStr,
        selectedCity,
        activeFestivalTarget.festival,
        activeFestivalTarget.festivalNameHindi,
        timeFormat
      )
    );
  }, [activeFestivalTarget, selectedCity, timeFormat]);

  const festivalHero = useMemo(() =>
    festivalScreenData
      ? resolveFestivalDetailHero(festivalScreenData, activeFestivalTarget?.festival)
      : null,
    [festivalScreenData, activeFestivalTarget]
  );

  return (
    <div
      data-testid="daily-panchang-dashboard"
      className="dp-shell w-full min-w-0 max-w-full overflow-x-hidden space-y-3 pb-16 animate-fade-in font-devanagari text-vedic-primary"
    >
      {/* =====================================================================
          DEDICATED SCREEN: त्योहार पूजा मुहूर्त स्क्रीन (OPENS WHEN ANY FESTIVAL IS CLICKED)
          Shows ONLY:
          1. प्रदोष काल मुहूर्त
          2. निशीथ काल मुहूर्त
          3. चौघड़िया पूजा मुहूर्त
         ===================================================================== */}
      {activeFestivalTarget && festivalScreenData && (
        <div
          data-testid="festival-muhurat-screen"
          className={`dp-festival-screen space-y-3 min-w-0 animate-fade-in ${festivalScreenData.isEkadashi ? 'dp-ekadashi-screen' : ''}`}
        >
          {/* A dedicated Calendar action replaces the generic Back control. */}
          {!festivalScreenData.isEkadashi && (<div
            data-testid="festival-screen-top-bar"
            className="dp-festival-topbar text-white rounded-xl px-2.5 py-2.5 shadow-sm border flex items-center justify-between gap-2"
          >
            

            <button type="button" data-testid="festival-open-calendar-btn"
              aria-label="कैलेंडर खोलें" onClick={() => setActiveFestivalTarget(null)}
              className="min-h-10 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 text-white text-xs font-extrabold">
              <Calendar className="h-4 w-4" /> <span>कैलेंडर</span>
            </button>

            <h2
              data-testid="festival-screen-title"
              title={festivalScreenData.festivalNameHindi}
              className="text-[14px] sm:text-[16px] font-extrabold text-[#FDE047] truncate text-center"
            >
              पर्व विवरण
            </h2>

            <button
              type="button"
              data-testid="festival-screen-city-btn"
              onClick={() => setIsLocationModalOpen(true)}
              className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-[12px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <MapPin className="w-3 h-3 text-[#FDE047] shrink-0" />
              <span className="truncate max-w-[76px] sm:max-w-[110px]">
                {selectedCity.hindiName.split(' ')[0]}
              </span>
            </button>
          </div>)}

          {/* Festival-specific overview; all times come from the existing offline engine.
              This is not a blanket Pradosha recommendation for unrelated festivals. */}
          {!festivalScreenData.isEkadashi && festivalHero && (
            <section
              data-testid="festival-detail-overview"
              aria-label="चयनित त्योहार का पूजा मुहूर्त और स्थान"
              className="dp-festival-hero rounded-2xl overflow-hidden border shadow-sm"
            >
              <div className="dp-festival-heading px-3.5 sm:px-5 pt-4 pb-3 border-b border-[#DDC896] space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] tracking-wide font-extrabold text-[#6C551B] uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-[#B7791F]" /> पर्व-व्रत विशेष • स्थानीय मुहूर्त
                </div>
                <h3 className="text-[19px] sm:text-[23px] leading-snug font-black text-[#5C3219]">
                  {festivalScreenData.festivalNameHindi}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] sm:text-[13px] font-bold text-[#634B38]">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{festivalScreenData.formattedDateHindi}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{selectedCity.hindiName} (UTC{formatTimezoneOffset(festivalScreenData.effectiveTimezoneOffsetHours)})</span>
                </div>
              </div>

              <div className="p-3 sm:p-4 space-y-3">
                <div className="dp-festival-primary-card rounded-xl p-3.5 sm:p-4 bg-[#145C50] text-white shadow-sm border border-[#2C786A]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[12px] sm:text-[13px] font-bold text-[#D4F3D9]">
                      {festivalHero.labelHindi}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-[#F3E5C8] font-bold">
                      {festivalHero.isCalculatedMuhurat ? 'स्थानानुसार गणना' : 'पर्व-नियम / समय-सूचना'}
                    </span>
                  </div>
                  <div
                    data-testid="festival-primary-muhurat"
                    className="text-[18px] sm:text-[23px] font-black leading-snug mt-2 tabular-nums text-[#FFF9E9] break-words"
                  >
                    {festivalHero.timeHindi || 'समय अभी उपलब्ध नहीं'}
                  </div>
                  {festivalHero.durationHindi && (
                    <div className="text-[12px] font-bold text-[#F8DFA6] mt-1">{festivalHero.durationHindi}</div>
                  )}
                </div>

                <div data-testid="festival-main-tithi-times" className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#172C29]">
                  <div className="border-b border-[#E3EBE7] py-2 px-1">
                    <div className="text-[12px] font-extrabold text-[#50635C]">{festivalScreenData.tithiNameHindi} प्रारंभ</div>
                    <div className="text-[15px] sm:text-[17px] font-black tabular-nums">{festivalScreenData.pradoshSection.tithiStartTimeHindi || 'समय उपलब्ध नहीं'}</div>
                  </div>
                  <div className="border-b border-[#E3EBE7] py-2 px-1">
                    <div className="text-[12px] font-extrabold text-[#50635C]">{festivalScreenData.tithiNameHindi} समाप्ति</div>
                    <div className="text-[15px] sm:text-[17px] font-black tabular-nums">{festivalScreenData.pradoshSection.tithiEndTimeHindi || 'समय उपलब्ध नहीं'}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleCopyFestivalInfo(false)}
                    data-testid="festival-copy-details-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 bg-[#EDF7F2] border border-[#B6D9C8] text-[#175444] text-[13px] font-extrabold"
                  >
                    <Share2 className="w-4 h-4" /> विवरण कॉपी करें
                  </button>
                  <details data-testid="festival-time-settings" className="dp-compact-settings relative rounded-lg border border-[#E1E9E5] bg-white px-2.5 py-1.5">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-[12px] font-extrabold text-[#285147]">
                      <Settings2 className="h-4 w-4" /> सेटिंग
                    </summary>
                    <div data-testid="festival-clock-format-controls" role="group" className="mt-2 flex flex-wrap gap-1.5" aria-label="मुहूर्त समय-प्रारूप">
                      {([['12h', '12 घंटे'], ['24h', '24 घंटे'], ['24plus', '24+']] as const).map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={timeFormat === id}
                          onClick={() => setTimeFormat(id)}
                          className={`min-h-11 rounded-lg border px-2.5 py-1.5 text-[12px] font-extrabold ${timeFormat === id ? 'bg-[#DFF2E8] border-[#74B49E] text-[#153D31]' : 'bg-white border-[#D5E5DD] text-[#345148]'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </details>
                </div>
                {festivalCopyToast && (
                  <p role="status" className="text-[11px] font-bold text-[#12643E]">{festivalCopyToast}</p>
                )}
              </div>
            </section>
          )}

          {/* Phase438: single compact Ekadashi detail; existing astronomical results are the only time source. */}
          {festivalScreenData.isEkadashi && festivalScreenData.ekadashiSection ? (
            <section className="dp-ekadashi-content space-y-3 rounded-3xl bg-white px-3 py-4 sm:px-5 sm:py-5 text-[#171717]" aria-label="एकादशी व्रत विवरण">
              <header className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  
                  <h2 data-testid="ekadashi-compact-title" className="min-w-0 flex-1 text-[20px] sm:text-[25px] font-black leading-snug text-[#111111]">
                    🙏 {festivalScreenData.festivalNameHindi}
                  </h2>
                  <button type="button" aria-label="पंचांग कैलेंडर देखें"
                    data-testid="ekadashi-calendar-button"
                    onClick={() => { setActiveFestivalTarget(null); setViewMode('calendar'); }}
                    className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-white border border-[#DEE2E0] text-[#333333]">
                    <Calendar className="h-6 w-6" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 pl-1">
                  <button type="button" onClick={() => setIsLocationModalOpen(true)}
                    className="inline-flex min-h-11 min-w-0 items-center gap-1.5 text-left font-bold text-[14px] text-[#626262]">
                    <MapPin className="h-5 w-5 shrink-0" /> <span className="break-words">{selectedCity.hindiName}</span>
                  </button>
                  <button type="button" aria-expanded={ekadashiTimeSettingsOpen}
                    aria-label="सेटिंग: समय प्रारूप" onClick={() => setEkadashiTimeSettingsOpen(v => !v)}
                    className="shrink-0 min-h-11 rounded-xl px-2 text-[13px] font-extrabold text-[#195F4F] border border-[#D8E0DC]">
                    सेटिंग
                  </button>
                </div>
                {ekadashiTimeSettingsOpen && (
                  <div data-testid="ekadashi-time-settings" className="rounded-xl border border-[#D6DED8] bg-[#F7FAF8] p-3 space-y-2">
                    <h3 className="font-extrabold text-[14px] text-[#173C36]">सेटिंग → समय प्रारूप</h3>
                    <div role="group" aria-label="एकादशी समय प्रारूप" className="flex flex-wrap gap-2">
                      {([['12h', '12 घंटे'], ['24h', '24 घंटे'], ['24plus', '24+']] as const).map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={timeFormat === id}
                          onClick={() => setTimeFormat(id)}
                          className={`min-h-11 rounded-lg border px-3 py-2 text-[13px] font-extrabold ${timeFormat === id ? 'bg-[#DDF3E2] text-[#102D25] border-[#68A580]' : 'bg-white text-[#4B4B4B] border-[#D6DED8]'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </header>

              <div role="group" aria-label="एकादशी व्रत प्रकार" data-testid="ekadashi-tradition-selector"
                className="grid grid-cols-2 gap-1 rounded-full border border-[#DDE4E0] p-1 bg-white">
                {([['Smartha', 'स्मार्त'], ['Vaishnava', 'वैष्णव']] as const).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={ekadashiTradition === id}
                    onClick={() => setEkadashiTradition(id)}
                    className={`min-h-12 rounded-full text-[16px] font-black transition-colors ${ekadashiTradition === id ? 'bg-[#D9F0DD] text-[#111111]' : 'bg-white text-[#4B4B4B]'}`}>
                    {label}
                  </button>
                ))}
              </div>

              {(() => {
                const ek = festivalScreenData.ekadashiSection;
                const tradition = ekadashiTradition === 'Vaishnava' ? ek.vaishnavaParana : ek.smarthaParana;
                const validParana = !!tradition && Number.isFinite(tradition.paranaStartMs) && Number.isFinite(tradition.paranaEndMs)
                  && tradition.paranaEndMs > tradition.paranaStartMs
                  && !!tradition.paranaDateStr && !!tradition.vratDateStr;
                const validEkadashiTithi = Number.isFinite(ek.ekadashiStartMs)
                  && Number.isFinite(ek.ekadashiEndMs) && ek.ekadashiEndMs > ek.ekadashiStartMs;
                const readableBoundary = (value: string) => value.replace(
                  /^(\S+)\s+(\d{1,2}),\s+(\d{4})\s+को\s+/,
                  (_match, month: string, day: string, year: string) => `${Number(day)} ${month} ${year}, `
                );
                const readableDate = (dateString?: string) => {
                  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return 'तिथि उपलब्ध नहीं';
                  const [year, month, day] = dateString.split('-').map(Number);
                  const utc = new Date(Date.UTC(year, month - 1, day));
                  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return 'तिथि उपलब्ध नहीं';
                  return new Intl.DateTimeFormat('hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc);
                };
                return (
                  <div className="space-y-3">
                    <div className="border-t border-[#E6E6E6] pt-3 space-y-3">
                      <div>
                        <div className="text-[13px] font-extrabold text-[#626262]">व्रत की तारीख</div>
                        <div data-testid="ekadashi-vrat-date" className="mt-1 text-[17px] sm:text-[20px] font-black leading-relaxed text-[#111111]">
                          {readableDate(tradition?.vratDateStr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[13px] font-extrabold text-[#626262]">पारण की तारीख</div>
                        <div data-testid="ekadashi-parana-date" className="mt-1 text-[17px] sm:text-[20px] font-black leading-relaxed text-[#111111]">
                          {validParana ? readableDate(tradition?.paranaDateStr) : 'पारण तिथि की गणना उपलब्ध नहीं'}
                        </div>
                      </div>
                    </div>
                    <div data-testid="festival-section-ekadashi-tithi" className="space-y-3">
                      <div>
                        <div className="text-[13px] font-extrabold text-[#626262]">एकादशी प्रारंभ</div>
                        <div data-testid="ekadashi-tithi-start" className="mt-1 text-[16px] sm:text-[18px] font-black leading-relaxed text-[#111111]">
                          {validEkadashiTithi ? readableBoundary(ek.tithiStartTimeHindi) : 'गणना उपलब्ध नहीं'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[13px] font-extrabold text-[#626262]">एकादशी समाप्त</div>
                        <div data-testid="ekadashi-tithi-end" className="mt-1 text-[16px] sm:text-[18px] font-black leading-relaxed text-[#111111]">
                          {validEkadashiTithi ? readableBoundary(ek.tithiEndTimeHindi) : 'गणना उपलब्ध नहीं'}
                        </div>
                      </div>
                    </div>

                    <div data-testid="festival-section-ekadashi-parana" className="rounded-2xl bg-[#E6F4EE] px-3 py-4 text-center border border-[#D6EAE0] space-y-1">
                      <div className="text-[17px] font-black text-[#006B49]">शुभ पारण समय</div>
                      <div data-testid="ekadashi-parana-time" className="text-[20px] sm:text-[26px] font-black leading-snug break-words tabular-nums text-[#00583D]">
                        {validParana ? tradition?.paranaTimeRangeFormatted : 'पारण समय की गणना उपलब्ध नहीं'}
                      </div>
                      {validParana && (
                        <div className="text-[14px] font-extrabold text-[#146648]">{tradition?.paranaDurationFormatted}</div>
                      )}
                    </div>

                    <details data-testid="ekadashi-more-information" className="rounded-xl border border-[#DBE0DD] bg-white text-[#171717]">
                      <summary className="min-h-12 flex cursor-pointer select-none items-center justify-between px-3 py-2 text-[16px] font-black marker:hidden">
                        अधिक जानकारी <ChevronDown className="h-5 w-5 shrink-0" />
                      </summary>
                      <div className="border-t border-[#E5E8E6] px-3 py-3 space-y-2.5 text-[13px] sm:text-[14px] leading-relaxed font-bold">
                        <div>सूर्योदय: <strong>{tradition?.sunriseTimeFormatted || ek.sunriseTimeHindi || '—'}</strong></div>
                        <div>द्वादशी प्रारंभ: <strong>{tradition?.dwadashiStartTimeFormatted || ek.dwadashiStartHindi || '—'}</strong></div>
                        <div>द्वादशी समाप्ति: <strong>{tradition?.dwadashiEndTimeFormatted || ek.dwadashiEndHindi || '—'}</strong></div>
                        <div>हरिवासर समाप्ति: <strong>{tradition?.hariVasaraEndTimeFormatted || ek.hariVasaraEndHindi || '—'}</strong></div>
                        <div>प्रातःकाल समाप्ति: <strong>{tradition?.pratahkaalEndTimeFormatted || '—'}</strong></div>
                        <div>व्रत मत: <strong>{ekadashiTradition === 'Smartha' ? 'स्मार्त' : 'वैष्णव'}</strong></div>
                        {!ek.areDatesSame && <p>स्मार्त और वैष्णव व्रत की तिथियाँ भिन्न हैं; ऊपर विकल्प चुनकर संबंधित तिथि तथा पारण देखें।</p>}
                        {tradition?.ruleExplanationHindi && <p>{tradition.ruleExplanationHindi}</p>}
                        {tradition?.shastricReferenceHindi && <p>{tradition.shastricReferenceHindi}</p>}
                        {ek.paranaRulesHindi.length > 0 && (
                          <ul className="list-disc list-inside space-y-1.5">
                            {ek.paranaRulesHindi.map((rule, idx) => <li key={idx}>{rule}</li>)}
                          </ul>
                        )}
                        <button type="button" onClick={() => handleCopyFestivalInfo(false)}
                          className="min-h-11 rounded-lg border border-[#D8E1DB] px-3 py-2 text-[13px] font-extrabold text-[#105943]">
                          <Share2 className="inline-block h-4 w-4 mr-1" /> विवरण कॉपी करें
                        </button>
                        {festivalCopyToast && <p role="status">{festivalCopyToast}</p>}
                      </div>
                    </details>
                  </div>
                );
              })()}
            </section>
          ) : (
            <details data-testid="festival-more-information" className="dp-advanced-disclosure rounded-xl border border-[#DCE7E2] bg-white">
              <summary className="cursor-pointer px-4 py-3 text-[16px] font-black text-[#1A4439]">अधिक जानकारी</summary>
              <div className="px-2 pb-3 space-y-2">
                {festivalHero?.methodHindi && (
                  <p className="px-2 py-2 text-[13px] font-bold leading-relaxed text-[#38564C]">
                    {festivalHero.methodHindi}
                  </p>
                )}
                {festivalScreenData.isGaneshChaturthi || festivalScreenData.isRamNavami ? (
            /* GANESH CHATURTHI / RAM NAVAMI: Show Madhyahna Puja Muhurat */
            <div className="space-y-2.5">
              <div
                data-testid="festival-section-madhyahna-muhurat"
                className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
              >
                <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                  <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                    {festivalScreenData.madhyahnaSection?.sectionTitleHindi || 'मध्याह्न पूजा मुहूर्त'}
                  </div>
                  <div className="text-[13px] sm:text-[14px] font-extrabold text-white mt-0.5">
                    {festivalScreenData.festivalNameHindi} — {festivalScreenData.formattedDateHindi}
                  </div>
                </div>

                <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                  <div className="rounded-lg bg-[#F8E59A] border border-[#D4B872] px-3 py-2.5 space-y-1">
                    <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#991B1B] tabular-nums">
                      {festivalScreenData.madhyahnaSection?.mainPujaLabelHindi} -{' '}
                      <span className="text-[#111827]">
                        {festivalScreenData.madhyahnaSection?.mainPujaTimeRangeHindi}
                      </span>
                    </div>
                    <div className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#78350F] tabular-nums">
                      {festivalScreenData.madhyahnaSection?.mainPujaDurationHindi}
                    </div>
                  </div>

                  {festivalScreenData.madhyahnaSection?.notesHindi && (
                    <div className="text-[12px] font-bold text-[#065F46] py-1">
                      {festivalScreenData.madhyahnaSection.notesHindi}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                    <div className="font-extrabold tabular-nums text-[#1C1917]">
                      <span className="text-[#78350F]">
                        {festivalScreenData.madhyahnaSection?.tithiStartLabelHindi} -{' '}
                      </span>
                      <span>{festivalScreenData.madhyahnaSection?.tithiStartTimeHindi}</span>
                    </div>
                    <div className="font-extrabold tabular-nums text-[#1C1917]">
                      <span className="text-[#78350F]">
                        {festivalScreenData.madhyahnaSection?.tithiEndLabelHindi} -{' '}
                      </span>
                      <span>{festivalScreenData.madhyahnaSection?.tithiEndTimeHindi}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : festivalScreenData.isSankashtiOrKarwa ? (
            /* SANKASHTI / KARWA CHAUTH: Show Chandrodaya & Evening Puja */
            <div className="space-y-2.5">
              <div
                data-testid="festival-section-chandrodaya-muhurat"
                className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
              >
                <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                  <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                    {festivalScreenData.chandrodayaSection?.sectionTitleHindi || 'सायंकाल पूजन एवं चन्द्र दर्शन'}
                  </div>
                  <div className="text-[13px] sm:text-[14px] font-extrabold text-white mt-0.5">
                    {festivalScreenData.festivalNameHindi} — {festivalScreenData.formattedDateHindi}
                  </div>
                </div>

                <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                  <div className="rounded-lg bg-[#FEF3C7] border-2 border-[#F59E0B] px-3 py-2.5 space-y-1">
                    <div className="text-[12px] font-extrabold text-[#78350F]">चन्द्रोदय (अर्घ्य) समय</div>
                    <div className="text-[18px] sm:text-[20px] font-black text-[#9A3412] tabular-nums">
                      {festivalScreenData.chandrodayaSection?.moonriseTimeHindi}
                    </div>
                  </div>

                  <div className="space-y-1 text-[13px] sm:text-[14px]">
                    <div className="font-extrabold tabular-nums text-[#1C1917]">
                      <span className="text-[#991B1B]">सायंकाल पूजा मुहूर्त - </span>
                      <span>{festivalScreenData.chandrodayaSection?.pujaTimeRangeHindi}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                    <div className="font-extrabold tabular-nums text-[#1C1917]">
                      <span className="text-[#78350F]">
                        {festivalScreenData.chandrodayaSection?.tithiStartLabelHindi} -{' '}
                      </span>
                      <span>{festivalScreenData.chandrodayaSection?.tithiStartTimeHindi}</span>
                    </div>
                    <div className="font-extrabold tabular-nums text-[#1C1917]">
                      <span className="text-[#78350F]">
                        {festivalScreenData.chandrodayaSection?.tithiEndLabelHindi} -{' '}
                      </span>
                      <span>{festivalScreenData.chandrodayaSection?.tithiEndTimeHindi}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* DHANTERAS, CHHATH, PRADOSH, SHIVARATRI, JANMASHTAMI, DIWALI & GENERAL FESTIVALS */
            <div className="space-y-2">
              {/* Unclassified festivals: show their own rule and tithi, without
                  incorrectly declaring Pradosha/Vrishabha their Puja Muhurat. */}
              {(['general', 'holika_dahan', 'raksha_bandhan'] as const).some(
                kind => kind === festivalScreenData.festivalType
              ) && (
                <div
                  data-testid="festival-section-specific-rule"
                  className="rounded-xl border border-[#D1B57D] bg-[#FFFDF5] shadow-sm overflow-hidden"
                >
                  <div className="px-3 py-2 bg-[#6C5F2B] text-[#FFF9DF] text-[13px] sm:text-[14px] font-extrabold">
                    पर्व का विशेष कर्मकाल एवं तिथि
                  </div>
                  <div className="p-3 space-y-2 text-[12px] sm:text-[13px] font-semibold text-[#533D2C]">
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#E8D5A7] pb-2">
                      <span>तिथि प्रारम्भ</span>
                      <span className="font-extrabold tabular-nums">{festivalScreenData.pradoshSection.tithiStartTimeHindi}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#E8D5A7] pb-2">
                      <span>तिथि समाप्ति</span>
                      <span className="font-extrabold tabular-nums">{festivalScreenData.pradoshSection.tithiEndTimeHindi}</span>
                    </div>
                    {activeFestivalTarget?.festival?.decisionRuleDescriptionHindi && (
                      <p className="leading-relaxed text-[#655233]">
                        <span className="font-extrabold">पर्व-निर्णय आधार: </span>
                        {activeFestivalTarget.festival.decisionRuleDescriptionHindi}
                      </p>
                    )}
                    <p className="text-[11px] text-[#8C5C26] leading-relaxed">
                      प्रत्येक त्योहार के लिए सायं प्रदोष काल अनिवार्य पूजा-समय नहीं है। ऊपर उपलब्ध पर्व-विशेष सूचना और स्थानीय कर्मकाल को प्राथमिकता दें।
                    </p>
                  </div>
                </div>
              )}
              {/* DHANTERAS SPECIAL SECTION (धन्वंतरि पूजा, कुबेर पूजा, यम दीपदान, प्रदोष काल, वृषभ काल, धनत्रयोदशी तिथि) */}
              {festivalScreenData.isDhanteras && festivalScreenData.dhanterasSection ? (
                <div
                  data-testid="festival-section-dhanteras-muhurat"
                  className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
                >
                  <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                    <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                      {festivalScreenData.dhanterasSection.sectionTitleHindi}
                    </div>
                    <div
                      data-testid="festival-dhanteras-name-date"
                      className="text-[13px] sm:text-[14px] font-extrabold text-white mt-0.5"
                    >
                      {festivalScreenData.dhanterasSection.festivalTitleHindi} —{' '}
                      {festivalScreenData.dhanterasSection.weekdayAndDateHindi}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                    {/* 1. भगवान धन्वंतरि पूजा मुहूर्त */}
                    <div
                      data-testid="festival-dhanvantari-muhurat"
                      className="rounded-lg bg-[#F8E59A] border border-[#D4B872] px-3 py-2.5 space-y-1"
                    >
                      <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#991B1B] tabular-nums">
                        {festivalScreenData.dhanterasSection.dhanvantariPujaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.dhanterasSection.dhanvantariPujaTimeRangeHindi}
                        </span>
                      </div>
                      <div
                        data-testid="festival-dhanvantari-duration"
                        className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#78350F] tabular-nums"
                      >
                        {festivalScreenData.dhanterasSection.dhanvantariPujaDurationHindi}
                      </div>
                    </div>

                    {/* 2. भगवान कुबेर पूजा मुहूर्त */}
                    <div
                      data-testid="festival-kuber-muhurat"
                      className="rounded-lg bg-[#FEF3C7] border border-[#F59E0B] px-3 py-2 space-y-1"
                    >
                      <div className="text-[13px] sm:text-[14.5px] font-extrabold text-[#92400E] tabular-nums">
                        {festivalScreenData.dhanterasSection.kuberPujaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.dhanterasSection.kuberPujaTimeRangeHindi}
                        </span>
                      </div>
                      <div className="text-[12px] sm:text-[13px] font-extrabold text-[#78350F] tabular-nums">
                        {festivalScreenData.dhanterasSection.kuberPujaDurationHindi}
                      </div>
                    </div>

                    {/* 3. यम दीपदान, प्रदोष काल एवं वृषभ लग्न */}
                    <div className="space-y-1.5 py-1 text-[13px] sm:text-[14px]">
                      <div
                        data-testid="festival-yama-deepdan-row"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#991B1B]">
                          {festivalScreenData.dhanterasSection.yamaDeepdanLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.dhanterasSection.yamaDeepdanTimeRangeHindi}</span>
                      </div>
                      <div
                        data-testid="festival-dhanteras-pradosh-row"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#991B1B]">
                          {festivalScreenData.dhanterasSection.pradoshKaalLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.dhanterasSection.pradoshKaalTimeRangeHindi}</span>
                      </div>
                      <div
                        data-testid="festival-dhanteras-vrishabha-row"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#991B1B]">
                          {festivalScreenData.dhanterasSection.vrishabhaKaalLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.dhanterasSection.vrishabhaKaalTimeRangeHindi}</span>
                      </div>
                    </div>

                    {/* 4. धनत्रयोदशी तिथि प्रारम्भ एवं समाप्ति */}
                    <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                      <div
                        data-testid="festival-dhanteras-tithi-start"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.dhanterasSection.tithiStartLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.dhanterasSection.tithiStartTimeHindi}</span>
                      </div>
                      <div
                        data-testid="festival-dhanteras-tithi-end"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.dhanterasSection.tithiEndLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.dhanterasSection.tithiEndTimeHindi}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : festivalScreenData.isChhath && festivalScreenData.chhathSection ? (
                /* CHHATH PUJA SPECIAL SECTION */
                <div
                  data-testid="festival-section-chhath-muhurat"
                  className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
                >
                  <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                    <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                      {festivalScreenData.chhathSection.sectionTitleHindi}
                    </div>
                    <div className="text-[13px] sm:text-[14px] font-extrabold text-white mt-0.5">
                      {festivalScreenData.chhathSection.festivalTitleHindi}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                    <div className="rounded-lg bg-[#F8E59A] border border-[#D4B872] px-3 py-2.5 space-y-1">
                      <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#991B1B] tabular-nums">
                        {festivalScreenData.chhathSection.sandhyaArghyaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.chhathSection.sandhyaArghyaTimeHindi}
                        </span>
                      </div>
                      <div className="text-[12px] sm:text-[13px] font-extrabold text-[#78350F]">
                        {festivalScreenData.chhathSection.sandhyaArghyaSunsetHindi}
                      </div>
                    </div>

                    <div className="rounded-lg bg-[#FEF3C7] border border-[#F59E0B] px-3 py-2.5 space-y-1">
                      <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#92400E] tabular-nums">
                        {festivalScreenData.chhathSection.ushaArghyaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.chhathSection.ushaArghyaTimeHindi}
                        </span>
                      </div>
                      <div className="text-[12px] sm:text-[13px] font-extrabold text-[#78350F]">
                        {festivalScreenData.chhathSection.ushaArghyaSunriseHindi}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                      <div className="font-extrabold tabular-nums text-[#1C1917]">
                        <span className="text-[#78350F]">
                          {festivalScreenData.chhathSection.tithiStartLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.chhathSection.tithiStartTimeHindi}</span>
                      </div>
                      <div className="font-extrabold tabular-nums text-[#1C1917]">
                        <span className="text-[#78350F]">
                          {festivalScreenData.chhathSection.tithiEndLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.chhathSection.tithiEndTimeHindi}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* PRADOSH, SHIVARATRI, JANMASHTAMI, DIWALI & GENERAL FESTIVALS */
                shouldShowFestivalPradoshCard(festivalScreenData) && (
                <div
                  data-testid="festival-section-pradosh-muhurat"
                  className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
                >
                  <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                    <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                      {festivalScreenData.pradoshSection.sectionTitleHindi}
                    </div>
                    <div
                      data-testid="festival-pradosh-name-date"
                      className="text-[13px] sm:text-[14px] font-extrabold text-white mt-0.5"
                    >
                      {festivalScreenData.pradoshSection.festivalTitleHindi} —{' '}
                      {festivalScreenData.pradoshSection.weekdayAndDateHindi}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                    <div
                      data-testid="festival-pradosh-main-muhurat"
                      className="rounded-lg bg-[#F8E59A] border border-[#D4B872] px-3 py-2.5 space-y-1"
                    >
                      <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#991B1B] tabular-nums">
                        {festivalScreenData.pradoshSection.mainPujaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.pradoshSection.mainPujaTimeRangeHindi}
                        </span>
                      </div>
                      <div
                        data-testid="festival-pradosh-duration"
                        className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#78350F] tabular-nums"
                      >
                        {festivalScreenData.pradoshSection.mainPujaDurationHindi}
                      </div>
                    </div>

                    <div className="space-y-1.5 py-1 text-[13px] sm:text-[14px]">
                      <div
                        data-testid="festival-pradosh-kaal-row"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#991B1B]">
                          {festivalScreenData.pradoshSection.pradoshKaalLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.pradoshSection.pradoshKaalTimeRangeHindi}</span>
                      </div>
                      {/* Vrishabha Kaal (only for Diwali / Lakshmi Puja) */}
                      {festivalScreenData.isDiwali && (
                        <div
                          data-testid="festival-vrishabha-kaal-row"
                          className="font-extrabold tabular-nums text-[#1C1917]"
                        >
                          <span className="text-[#991B1B]">
                            {festivalScreenData.pradoshSection.vrishabhaKaalLabelHindi} -{' '}
                          </span>
                          <span>{festivalScreenData.pradoshSection.vrishabhaKaalTimeRangeHindi}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                      <div
                        data-testid="festival-pradosh-tithi-start"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.pradoshSection.tithiStartLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.pradoshSection.tithiStartTimeHindi}</span>
                      </div>
                      <div
                        data-testid="festival-pradosh-tithi-end"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.pradoshSection.tithiEndLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.pradoshSection.tithiEndTimeHindi}</span>
                      </div>
                    </div>
                  </div>
                </div>
                )
              )}

              {/* निशीथ काल मुहूर्त: Show for Shivaratri, Janmashtami, Diwali (NOT for Pradosh or General) */}
              {(festivalScreenData.isShivaratri ||
                festivalScreenData.isJanmashtami ||
                festivalScreenData.isDiwali) && (
                <div
                  data-testid="festival-section-nishita-muhurat"
                  className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
                >
                  <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                    <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                      {festivalScreenData.isShivaratri
                        ? 'महाशिवरात्रि महानिशीथ पूजा काल'
                        : festivalScreenData.isJanmashtami
                          ? 'श्रीकृष्ण जन्माष्टमी निशीथ पूजा मुहूर्त'
                          : festivalScreenData.nishitaSection.sectionTitleHindi}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 space-y-2.5 text-center text-[#1C1917]">
                    <div
                      data-testid="festival-nishita-main-muhurat"
                      className="rounded-lg bg-[#F8E59A] border border-[#D4B872] px-3 py-2.5 space-y-1"
                    >
                      <div className="text-[13.5px] sm:text-[15px] font-extrabold text-[#991B1B] tabular-nums">
                        {festivalScreenData.nishitaSection.mainPujaLabelHindi} -{' '}
                        <span className="text-[#111827]">
                          {festivalScreenData.nishitaSection.mainPujaTimeRangeHindi}
                        </span>
                      </div>
                      <div
                        data-testid="festival-nishita-duration"
                        className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#78350F] tabular-nums"
                      >
                        {festivalScreenData.nishitaSection.mainPujaDurationHindi}
                      </div>
                    </div>

                    <div className="space-y-1.5 py-1 text-[13px] sm:text-[14px]">
                      <div
                        data-testid="festival-nishita-kaal-row"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#991B1B]">
                          {festivalScreenData.nishitaSection.nishitaKaalLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.nishitaSection.nishitaKaalTimeRangeHindi}</span>
                      </div>
                      {festivalScreenData.isDiwali && (
                        <div
                          data-testid="festival-simha-lagna-row"
                          className="font-extrabold tabular-nums text-[#1C1917]"
                        >
                          <span className="text-[#991B1B]">
                            {festivalScreenData.nishitaSection.simhaLagnaLabelHindi} -{' '}
                          </span>
                          <span>{festivalScreenData.nishitaSection.simhaLagnaTimeRangeHindi}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#D4B872]/70 space-y-1 text-[12.5px] sm:text-[13.5px]">
                      <div
                        data-testid="festival-nishita-tithi-start"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.nishitaSection.tithiStartLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.nishitaSection.tithiStartTimeHindi}</span>
                      </div>
                      <div
                        data-testid="festival-nishita-tithi-end"
                        className="font-extrabold tabular-nums text-[#1C1917]"
                      >
                        <span className="text-[#78350F]">
                          {festivalScreenData.nishitaSection.tithiEndLabelHindi} -{' '}
                        </span>
                        <span>{festivalScreenData.nishitaSection.tithiEndTimeHindi}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* General Chaughadiya reference: not itself the prescribed Puja window. */}
              {(festivalScreenData.isDiwali ||
                (!festivalScreenData.isPradosh &&
                  !festivalScreenData.isShivaratri &&
                  !festivalScreenData.isJanmashtami)) && (
                <div
                  data-testid="festival-section-chaughadiya-muhurat"
                  className="rounded-xl overflow-hidden border border-[#C69C45] bg-[#FDF6E2] shadow-2xs"
                >
                  <div className="bg-[#5A6318] text-white px-3 py-2 text-center border-b border-[#C69C45]">
                    <div className="text-[15px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                      {festivalScreenData.chaughadiyaSection.sectionTitleHindi}
                    </div>
                    <div
                      data-testid="festival-chaughadiya-subheading"
                      className="text-[12.5px] sm:text-[13.5px] font-extrabold text-white mt-0.5"
                    >
                      {festivalScreenData.chaughadiyaSection.subHeadingHindi}
                    </div>
                  </div>

                  <p className="px-3 py-2 bg-[#FFF7DF] text-[11px] font-semibold text-[#76572C] border-b border-[#D4B872] leading-relaxed">
                    चौघड़िया सामान्य शुभ-अशुभ समय का संदर्भ है। दीपावली आदि के विशेष पूजा-मुहूर्त का निर्णय ऊपर दिए गए पर्व-विशेष कर्मकाल से ही करें।
                  </p>

                  <div className="divide-y divide-[#D4B872]/70 text-[12.5px] sm:text-[13.5px]">
                    {festivalScreenData.chaughadiyaSection.rows.map((row, idx) => (
                      <div
                        key={row.periodKey}
                        data-testid={`festival-chaughadiya-row-${row.periodKey}`}
                        className={`px-3 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 ${
                          idx % 2 === 0 ? 'bg-[#F8E59A]/65' : 'bg-[#FDF6E2]'
                        }`}
                      >
                        <span className="font-extrabold text-[#991B1B]">
                          {row.periodLabelHindi} -
                        </span>
                        <span className="font-extrabold tabular-nums text-[#111827]">
                          {row.timeRangeHindi}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}

      {/* =====================================================================
          SCREEN 1: मासिक हिन्दू कैलेंडर (DEFAULT SCREEN ON OPENING दैनिक पंचांग)
         ===================================================================== */}
      {!activeFestivalTarget && !isFinderOpen && viewMode === 'calendar' && (() => {
        const selectedCellObj =
          monthlyCalendar.cells.find(c => c.dateStr === selectedDate) ||
          monthlyCalendar.cells.find(c => c.isToday) ||
          monthlyCalendar.cells.find(c => c.isCurrentMonth) ||
          monthlyCalendar.cells[0];

        const selectedFestivalsList =
          selectedCellObj && selectedCellObj.festivalNamesHindi.length > 0
            ? selectedCellObj.festivalNamesHindi
            : detailData.headerSummary.festivalBannerLine
              ? detailData.headerSummary.festivalBannerLine.split(',').map(s => s.trim()).filter(Boolean)
              : [];

        const selectedBannerFestivalLine =
          selectedFestivalsList.length > 0
            ? selectedFestivalsList.join(', ')
            : `${detailData.headerSummary.pakshaShortHindi} ${detailData.headerSummary.tithiShortHindi} • ${panchang.nakshatra.hindiName} नक्षत्र`;

        const todayMonthIdx = Math.max(0, Math.min(11, (Number(todayDateStr.split('-')[1]) || 11) - 1));
        const todayMonthHindi = HINDI_GREGORIAN_MONTHS[todayMonthIdx];
        const todayDayNum = Number(todayDateStr.split('-')[2]) || 4;
        const pdfYearLabel =
          calendarYear;

        const visibleMonthFestivals = calendarFestivalSearch.trim()
          ? monthlyCalendar.monthFestivals.filter(
              r =>
                r.festivalSummaryHindi.toLowerCase().includes(calendarFestivalSearch.trim().toLowerCase()) ||
                r.leftDateLabelHindi.includes(calendarFestivalSearch.trim())
            )
          : monthlyCalendar.monthFestivals;

        return (
          <div
            data-testid="hindu-monthly-calendar-screen"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={e => handleTouchEnd(e, 'calendar')}
            onTouchCancel={cancelSwipeGesture}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={e => handlePointerUp(e, 'calendar')}
            onPointerCancel={cancelSwipeGesture}
            onClickCapture={handleClickCaptureAfterSwipe}
            className={`dp-calendar min-w-0 touch-pan-y will-change-transform rounded-2xl overflow-hidden shadow-sm ${resolveSwipeAnimationClass(swipeAnimPhase)}`}
          >
            {/* 1. TOP ROYAL THEME BRAND HEADER BAR */}
            <div
              data-testid="hindu-calendar-royal-header"
              className="dp-brand-header border-b h-auto min-h-[64px] px-2.5 sm:px-4 py-2 flex items-center justify-between gap-1.5 select-none"
            >
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsMonthYearModalOpen(prev => !prev)}
                  aria-label="मास एवं वर्ष मेनू"
                  className="dp-icon-action inline-flex items-center justify-center rounded-xl transition-colors shrink-0"
                >
                  <svg width="22" height="16" viewBox="0 0 22 16" fill="none" aria-hidden="true">
                    <path d="M1 2H21M1 8H21M1 14H21" stroke="#163B39" strokeWidth="2.3" strokeLinecap="round" />
                  </svg>
                </button>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-white border border-[#D4A856] shadow-2xs flex items-center justify-center p-0.5 shrink-0">
                    <img
                      src="/assets/official_logo.png"
                      alt="लोगो"
                      className="w-full h-full object-contain"
                      onError={e => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <span className="text-[15px] sm:text-[17px] font-extrabold tracking-tight text-[#163B39] truncate">
                    ज्योतिषाचार्य गणेश बहुगुणा
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 pr-0.5 text-[#163B39]">
                {/* Accessible Prev / Next Month Steppers kept in DOM for keyboard/automated tests */}
                <button
                  type="button"
                  data-testid="calendar-prev-month-btn"
                  aria-label="पिछला महीना"
                  onClick={() => stepCalendarMonth(-1)}
                  className="sr-only"
                  title="पिछला महीना"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="calendar-next-month-btn"
                  aria-label="अगला महीना"
                  onClick={() => stepCalendarMonth(1)}
                  className="sr-only"
                  title="अगला महीना"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Search Icon */}
                <button
                  type="button"
                  onClick={() => setIsCalendarSearchOpen(prev => !prev)}
                  aria-label="त्यौहार खोजें"
                  className="dp-icon-action inline-flex items-center justify-center rounded-xl transition-colors shrink-0"
                >
                  <Search className="w-[20px] h-[20px] stroke-[2.4]" />
                </button>

                {/* Collapse/Expand Banner Chevron */}
                <button
                  type="button"
                  onClick={() => setIsCalendarBannerExpanded(prev => !prev)}
                  aria-label="पंचांग सारांश बैनर टॉगल करें"
                  className="dp-icon-action inline-flex items-center justify-center rounded-xl transition-colors shrink-0"
                >
                  {isCalendarBannerExpanded ? (
                    <ChevronUp className="w-[21px] h-[21px] stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-[21px] h-[21px] stroke-[2.5]" />
                  )}
                </button>

                {/* 3-Dots Menu (Location & Settings) */}
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  aria-label="स्थान एवं विकल्प"
                  className="dp-icon-action inline-flex items-center justify-center rounded-xl transition-colors shrink-0"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="5" r="2.2" />
                    <circle cx="12" cy="12" r="2.2" />
                    <circle cx="12" cy="19" r="2.2" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Optional Search Bar when magnifying glass is clicked */}
            {isCalendarSearchOpen && (
              <div className="dp-calendar-search flex items-center gap-2 px-3 py-2 border-b">
                <Search className="w-4 h-4 text-[#5B1E00] shrink-0" />
                <input
                  type="text"
                  value={calendarFestivalSearch}
                  onChange={e => setCalendarFestivalSearch(e.target.value)}
                  placeholder={`${monthlyCalendar.gregorianMonthHindi} माह के त्यौहार खोजें...`}
                  className="flex-1 bg-white/90 px-2.5 py-1 rounded border border-[#CEA761] text-[12.5px] font-bold text-[#2B180A] outline-hidden"
                />
                {calendarFestivalSearch && (
                  <button
                    type="button"
                    onClick={() => setCalendarFestivalSearch('')}
                    className="text-[11px] font-bold text-[#C9000E] px-1.5 py-0.5 cursor-pointer"
                  >
                    हटाएँ
                  </button>
                )}
              </div>
            )}

            {/* 2. CREAM-GOLD 5-ICON ACTION STRIP (अगला मास | मास पद्धति | खोजक | आज का दिन | दिन विवरण) */}
            <div
              data-testid="hindu-calendar-toolbar"
              className="dp-calendar-toolbar border-y grid grid-cols-5 gap-1 sm:gap-2 px-1.5 py-2 sm:px-3 select-none"
            >
              {/* Icon 1: 2027 पीडीएफ */}
              

              {/* Icon 2: हॉरिजॉन्टल */}
              <button
                type="button"
                data-testid="panchang-horizontal-btn"
                onClick={() => stepCalendarMonth(1)}
                title="अगले महीने पर जाएँ"
                className="dp-toolbar-action flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <PanchangHorizontalActionIcon size={28} />
                <span className="dp-toolbar-label font-bold leading-snug text-center whitespace-normal break-words w-full min-w-0">
                  अगला मास
                </span>
              </button>

              {/* Icon 3: पूर्णिमान्त / अमान्त */}
              <button
                type="button"
                data-testid="panchang-lunar-system-toggle"
                aria-label={`मास पद्धति: ${lunarMonthSystem === 'Purnimanta' ? 'पूर्णिमान्त' : 'अमान्त'}. बदलने के लिए दबाएँ`}
                onClick={() =>
                  setLunarMonthSystem(prev => (prev === 'Purnimanta' ? 'Amanta' : 'Purnimanta'))
                }
                className="dp-toolbar-action flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <PanchangPurnimantaActionIcon size={28} />
                <span className="dp-toolbar-label font-bold leading-snug text-center whitespace-normal break-words w-full min-w-0">
                  {lunarMonthSystem === 'Purnimanta' ? 'पूर्णिमान्त' : 'अमान्त'}
                </span>
              </button>

              {/* पंचांग तारीख खोजक: opens an independent nested screen. */}
              <button
                type="button"
                data-testid="panchang-finder-btn"
                onClick={() => setIsFinderOpen(true)}
                className="dp-toolbar-action flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <Search size={27} aria-hidden="true" />
                <span className="dp-toolbar-label font-bold leading-snug text-center whitespace-normal break-words w-full min-w-0">
                  खोजक
                </span>
              </button>

              {/* Icon 5: आज का दिन */}
              <button
                type="button"
                data-testid="panchang-today-btn"
                onClick={jumpToToday}
                className="dp-toolbar-action flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <PanchangTodayActionIcon size={28} />
                <span className="dp-toolbar-label font-bold leading-snug text-center whitespace-normal break-words w-full min-w-0">
                  आज का दिन
                </span>
              </button>

              {/* Icon 6: कैलेण्डर (Opens Full Daily Panchang Detail) */}
              <button
                type="button"
                data-testid="open-selected-date-detail-btn"
                onClick={() => setViewMode('detail')}
                className="dp-toolbar-action flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <PanchangDetailActionIcon size={28} />
                <span className="dp-toolbar-label font-bold leading-snug text-center whitespace-normal break-words w-full min-w-0">
                  दिन विवरण
                </span>
              </button>
            </div>

            {/* 3. OLIVE-GREEN SUMMARY BANNER ABOVE CALENDAR (Screenshot-Exact #837400 Layout) */}
            {isCalendarBannerExpanded && (
              <div className="dp-banner-frame p-2 sm:p-2.5">
                <div
                  data-testid="hindu-calendar-header-banner"
                  className="dp-calendar-summary text-white rounded-xl px-3 sm:px-4 py-3 select-none"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    {/* Left: Moon Phase Sphere + City Below + Lunar Day/Masa, Paksha/Tithi, Vikram Samvat */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        data-testid="panchang-city-selector-btn"
                        onClick={() => setIsLocationModalOpen(true)}
                        title={`स्थान बदलें (${selectedCity.hindiName})`}
                        className="flex flex-col items-center shrink-0 cursor-pointer"
                      >
                        <div className="w-[54px] h-[54px] rounded-full overflow-hidden shrink-0 flex items-center justify-center">
                          <MoonPhaseDiscSvg
                            tithiNumber={panchang.tithi.number}
                            size={54}
                          />
                        </div>
                        <span className="dp-summary-city text-[11px] font-semibold mt-1 leading-normal max-w-[94px] break-words text-center">
                          {selectedCity.hindiName}
                        </span>
                      </button>

                      <div
                        onClick={() => setViewMode('detail')}
                        className="min-w-0 pt-0.5 space-y-0.5 cursor-pointer"
                      >
                        <div className="text-[18px] font-bold text-[#FFCC58] leading-snug truncate">
                          {selectedCellObj?.displayTithiNum || detailData.headerSummary.pravishteNumber}, {detailData.headerSummary.lunarMonthHindi}
                        </div>
                        <div className="text-[13.5px] font-semibold text-[#FFF8DC] leading-normal">
                          {detailData.headerSummary.pakshaShortHindi}, {detailData.headerSummary.tithiShortHindi}
                        </div>
                        <div className="text-[13.5px] font-semibold text-[#FFF8DC] font-numeric tabular-nums leading-normal">
                          {panchang.samvat.vikramSamvat} विक्रम सम्वत्
                        </div>
                      </div>
                    </div>

                    {/* Right: Selected Date Number (Gold), Month Year (White), Weekday (White) */}
                    <div
                      onClick={() => setViewMode('detail')}
                      className="dp-summary-date text-right shrink-0 pt-0.5 cursor-pointer"
                    >
                      <div className="text-[28px] font-bold text-[#FFCC58] font-numeric leading-none tabular-nums">
                        {detailData.day}
                      </div>
                      <div className="text-[14px] font-semibold text-[#FFF8DC] font-numeric leading-normal tabular-nums mt-1">
                        {detailData.gregorianMonthHindi} {detailData.year}
                      </div>
                      <div className="text-[13.5px] font-semibold text-[#FFF8DC] leading-normal">
                        {detailData.weekdayFullHindi}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Centered Festival Line inside Olive Banner */}
                  <div
                    onClick={() => setViewMode('detail')}
                    className="mt-1.5 text-center text-[12px] font-semibold text-[#FFF8DC] leading-tight truncate cursor-pointer"
                  >
                    {selectedBannerFestivalLine}
                  </div>
                </div>
              </div>
            )}

            {/* 4. 7-COLUMN HINDU MONTHLY CALENDAR GRID (रवि से शनि) — EXACT SCREENSHOT REPLICA */}
            <div
              data-testid="hindu-monthly-calendar-grid"
              className="dp-calendar-grid border-t"
            >
              {/* 7-Weekday Header Row (रवि in Red #F12106, सोम–शनि in Saffron-Orange #F97100) */}
              <div className="dp-weekday-row grid grid-cols-7 border-b">
                {HINDI_WEEKDAYS_SHORT.map((dayLabel, idx) => (
                  <div
                    key={dayLabel}
                    className={`dp-weekday py-2 text-center text-[12px] sm:text-[14px] font-bold text-white ${
                      idx === 0 ? 'bg-[#F12106]' : 'bg-[#F97100]'
                    } ${idx < 6 ? 'border-r border-[#CEA761]' : ''}`}
                  >
                    {dayLabel}
                  </div>
                ))}
              </div>

              {/* 35 / 42 Date Cells Grid */}
              <div className="dp-day-grid grid grid-cols-7">
                {monthlyCalendar.cells.map(cell => {
                  const isSelected = cell.dateStr === selectedDate;
                  const isSunday = cell.weekdayIndex === 0;

                  let cellBgClass = 'bg-[#FFD580]';
                  if (!cell.isCurrentMonth) {
                    cellBgClass = 'bg-[#FFD580]';
                  } else if (isSelected) {
                    cellBgClass = 'bg-[#837400] text-white';
                  } else if (cell.isToday) {
                    cellBgClass = 'bg-[#F97100] text-white';
                  } else if (isSunday) {
                    cellBgClass = 'bg-[#F7CB83]';
                  }

                  const isDarkActiveCell = (isSelected || cell.isToday) && cell.isCurrentMonth;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      data-testid={`calendar-day-cell-${cell.dateStr}`}
                      data-selected={isSelected}
                      data-today={cell.isToday}
                      data-current-month={cell.isCurrentMonth}
                      aria-pressed={isSelected}
                      aria-current={cell.isToday ? 'date' : undefined}
                      onClick={() => {
                        if (cell.dateStr === selectedDate) {
                          selectDateAndSyncCalendar(cell.dateStr, true, false);
                        } else {
                          selectDateAndSyncCalendar(cell.dateStr, false, false);
                        }
                      }}
                      aria-label={`${cell.day} ${HINDI_GREGORIAN_MONTHS[cell.month - 1]} ${cell.year}, ${cell.pakshaHindi} ${cell.tithiNameHindi}${cell.ekadashiTithiOverlapsDate ? ', इस तारीख में एकादशी तिथि 11 भी है' : ''}`}
                      className={`dp-day-cell relative min-h-[58px] sm:min-h-[68px] px-0.5 py-1 border-b border-r flex flex-col justify-between text-left cursor-pointer select-none overflow-hidden ${cellBgClass}`}
                    >
                      {/* Top-Right Corner Triangle (Dark Maroon #4A0404 for Krishna Paksha, Crimson #C9000E for Shukla Paksha) */}
                      {cell.isCurrentMonth && (
                        <span
                          aria-hidden="true"
                          className={`w-0 h-0 border-t-[8px] ${
                            cell.paksha === 'Krishna' ? 'border-t-[#4A0404]' : 'border-t-[#C9000E]'
                          } border-l-[8px] border-l-transparent absolute top-0 right-0 z-10 pointer-events-none`}
                        />
                      )}

                      {/* Top Row: Clean spacer below Paksha corner */}
                      <div className="relative z-10 w-full h-[4px] shrink-0" />

                      {/* Center Row: तारीख के साथ पावन व्रत/त्योहार चिह्न (Micro Icons + Date Number, 11–13px, Max 2 Icons) */}
                      <div className="relative z-10 flex items-center justify-center gap-0.5 w-full my-auto px-0.5 overflow-visible">
                        {(() => {
                          const icons =
                            cell.spiritualIcons && cell.spiritualIcons.length > 0
                              ? cell.spiritualIcons.slice(0, 2)
                              : cell.spiritualIcon
                                ? [cell.spiritualIcon]
                                : [];
                          const iconSize = icons.length > 1 ? 11 : 12;

                          return (
                            <div className="flex items-center justify-center gap-0.5 min-w-0">
                              {icons.map((ic, iIdx) => (
                                <span
                                  key={iIdx}
                                  title={ic.labelHindi}
                                  className="inline-flex items-center justify-center shrink-0"
                                >
                                  {renderSacredMicroIcon(ic, iconSize)}
                                </span>
                              ))}
                              <span
                                className={`text-[14px] sm:text-[15.5px] font-bold font-numeric tabular-nums leading-tight my-auto shrink-0 ${
                                  !cell.isCurrentMonth
                                    ? 'text-[#9A855C]'
                                    : isDarkActiveCell
                                      ? cell.isToday
                                        ? 'text-white underline decoration-white decoration-2 underline-offset-2'
                                        : 'text-white'
                                      : isSunday
                                        ? 'text-[#D91B11]'
                                        : 'text-[#4A1E05]'
                                }`}
                              >
                                {cell.day}
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Bottom Row: Right Tithi Number */}
                      <div className="relative z-10 flex items-end justify-end w-full min-h-[14px]">
                        <span
                          data-testid={`calendar-tithi-numbers-${cell.dateStr}`}
                          className={`text-[10px] sm:text-[11px] ${cell.ekadashiTithiOverlapsDate ? 'font-extrabold' : 'font-medium'} font-numeric tabular-nums leading-tight shrink-0 pr-0.5 ${
                            !cell.isCurrentMonth
                              ? 'text-[#9A855C]'
                              : isDarkActiveCell
                                ? 'text-white'
                                : 'text-[#4A1E05]'
                          }`}
                          title={`${cell.pakshaHindi} ${cell.tithiNameHindi}${cell.ekadashiTithiOverlapsDate ? ' • एकादशी तिथि (11) भी इस दिन आती है' : ''}`}
                        >
                          {cell.tithiNumbersLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. SELECTED DATE FESTIVAL BANNER STRIP — text only, without screenshots or photos */}
            <div
              data-testid="selected-date-festival-strip"
              className="dp-feature-strip border-t bg-white"
            >
              <details className="w-full">
                <summary className="cursor-pointer px-3 py-2.5 text-[13px] font-extrabold text-[#1D493E]">चयनित तारीख के पर्व व विवरण</summary>
              {/* Three stacked horizontal festival bands, full width without an image */}
              <div className="dp-feature-list flex-1 flex flex-col justify-center min-w-0 py-1">
                {(selectedFestivalsList.length > 0
                  ? selectedFestivalsList.slice(0, 3)
                  : ['संपूर्ण दैनिक पंचांग देखें']
                ).map((fName, bandIdx) => {
                  return (
                    <div
                      key={`${selectedDate}-strip-${bandIdx}`}
                      onClick={() => {
                        if (selectedFestivalsList.length > 0) {
                          openFestivalMuhuratScreen(
                            selectedDate,
                            selectedCellObj?.festivals || todayFestivals,
                            fName
                          );
                        } else {
                          setViewMode('detail');
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={fName}
                      onKeyDown={e => {
                        if (e.key !== 'Enter' && e.key !== ' ') return;
                        e.preventDefault();
                        if (selectedFestivalsList.length > 0) {
                          openFestivalMuhuratScreen(selectedDate, selectedCellObj?.festivals || todayFestivals, fName);
                        } else {
                          setViewMode('detail');
                        }
                      }}
                      className="dp-feature-band flex-1 flex items-center justify-center px-2.5 py-2 text-center text-[12px] sm:text-[13px] font-bold cursor-pointer leading-snug"
                    >
                      {fName}
                    </div>
                  );
                })}
              </div>
              </details>
            </div>

            {/* 6. CHRONOLOGICAL MONTHLY FESTIVAL TABLE ("2026 नवम्बर माह के त्यौहार") */}
            <div
              data-testid="hindu-monthly-festival-list"
              className="dp-festival-list"
            >
              {/* Olive-Green Header Bar (#837400) */}
              <div className="dp-festival-heading px-3 py-3 text-center font-extrabold text-[14px] sm:text-[15px] tracking-wide border-y">
                {monthlyCalendar.year} {monthlyCalendar.gregorianMonthHindi} माह के त्यौहार
              </div>

              {visibleMonthFestivals.length === 0 ? (
                <div className="p-3 text-center text-[13px] font-bold text-[#7E3100]">
                  इस मास में कोई प्रमुख पर्व सूचीबद्ध नहीं है।
                </div>
              ) : (
                <div>
                  {visibleMonthFestivals.map((row, rowIdx) => {
                    const isSelectedRow = row.dateStr === selectedDate;
                    const rowBgClass = rowIdx % 2 === 0 ? 'bg-[#FFC963]' : 'bg-[#FFD580]';
                    return (
                      <div
                        key={row.dateStr}
                        data-testid={`month-festival-row-${row.dateStr}`}
                        onClick={() =>
                          openFestivalMuhuratScreen(
                            row.dateStr,
                            row.festivals,
                            row.festivalNames[0] || row.festivalSummaryHindi
                          )
                        }
                        role="button"
                        tabIndex={0}
                        aria-label={`${row.leftDateLabelHindi}: ${row.festivalSummaryHindi}`}
                        onKeyDown={e => {
                          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                          e.preventDefault();
                          openFestivalMuhuratScreen(row.dateStr, row.festivals, row.festivalNames[0] || row.festivalSummaryHindi);
                        }}
                        className={`dp-festival-row w-full flex items-stretch text-left cursor-pointer border-b ${rowBgClass}`}
                      >
                        {/* Left Column: Date & Weekday (#837400 Olive-Green when selected, #7E3100 on alternating gold row otherwise) */}
                        <div
                          className={`dp-festival-date w-[106px] sm:w-[144px] shrink-0 px-2.5 sm:px-3 py-3 flex items-center text-[13.5px] sm:text-[14px] font-bold tabular-nums ${
                            isSelectedRow
                              ? 'bg-[#837400] text-[#FFF8DC] border border-[#FFEEA2]'
                              : 'text-[#7E3100]'
                          }`}
                        >
                          {row.festivalSummaryHindi.includes('एकादशी') ? (
                            <ShankhaIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('प्रदोष') || row.festivalSummaryHindi.includes('शिवरात्रि') ? (
                            <ShivlingIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('चतुर्थी') || row.festivalSummaryHindi.includes('संकष्टी') || row.festivalSummaryHindi.includes('विनायक') ? (
                            <ModakIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('अष्टमी') || row.festivalSummaryHindi.includes('नवमी') ? (
                            <TrishulIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('पूर्णिमा') ? (
                            <PurnimaIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('अमावस्या') ? (
                            <AmavasyaIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('दीपावली') || row.festivalSummaryHindi.includes('दीवाली') || row.festivalSummaryHindi.includes('धनतेरस') ? (
                            <DiyaIcon size={16} className="mr-1.5 shrink-0" />
                          ) : row.festivalSummaryHindi.includes('संक्रान्ति') ? (
                            <SuryaChakraIcon size={16} className="mr-1.5 shrink-0" />
                          ) : null}
                          <span>{row.leftDateLabelHindi}</span>
                        </div>

                        {/* Right Column: Plain Bold Crimson-Red (#C9000E) Festival Names (Zero circle/pill/border) */}
                        <div className="flex-1 min-w-0 px-2.5 py-2 flex items-center">
                          <div className="dp-festival-names text-[12.5px] sm:text-[14px] font-bold leading-relaxed">
                            {row.festivalNames.map((fName, fIdx) => (
                              <React.Fragment key={fIdx}>
                                <button
                                  type="button"
                                  data-testid={`month-festival-item-${row.dateStr}-${fIdx}`}
                                  onClick={e => {
                                    e.stopPropagation();
                                    openFestivalMuhuratScreen(row.dateStr, row.festivals, fName);
                                  }}
                                  aria-label={`${fName} के पूजा मुहूर्त एवं तिथि देखें`}
                                  style={{
                                    border: 'none',
                                    borderRadius: 0,
                                    background: 'transparent',
                                    padding: 0,
                                    boxShadow: 'none'
                                  }}
                                  className="dp-festival-link font-bold cursor-pointer text-left underline decoration-transparent hover:decoration-current focus-visible:underline focus-visible:outline-2 outline-offset-2"
                                >
                                  {fName}
                                </button>
                                {fIdx < row.festivalNames.length - 1 ? ', ' : ''}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          SCREEN 2: संपूर्ण दैनिक पंचांग विवरण (OPENS WHEN ANY CALENDAR DATE IS CLICKED)
         ===================================================================== */}
      {!activeFestivalTarget && !isFinderOpen && viewMode === 'detail' && (
        <div
          data-testid="daily-panchang-detail-screen"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={e => handleTouchEnd(e, 'detail')}
          onTouchCancel={cancelSwipeGesture}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={e => handlePointerUp(e, 'detail')}
          onPointerCancel={cancelSwipeGesture}
          onClickCapture={handleClickCaptureAfterSwipe}
          className={`dp-detail space-y-3 min-w-0 touch-pan-y will-change-transform ${resolveSwipeAnimationClass(swipeAnimPhase)}`}
        >
          {finderMatchedDay?.isoDate === selectedDate &&
            finderMatchedDay.calendarProfile.latitude === selectedCity.latitude &&
            finderMatchedDay.calendarProfile.longitude === selectedCity.longitude &&
            finderMatchedDay.calendarProfile.timezoneId === selectedCity.timezoneId &&
            finderMatchedDay.calendarProfile.lunarTradition === lunarMonthSystem &&
            underlyingSolarConvention(finderMatchedDay.calendarProfile.sankrantiDayRule) === sauraDayConvention && (
            <aside data-testid="finder-profile-daily-detail" className="dp-finder-result" aria-label="खोजक से चुना गया गणना प्रोफाइल">
              <strong>खोजक द्वारा मिली तारीख — गणना प्रोफाइल</strong>
              <p>{FINDER_REGIONAL_RULE_HINDI[finderMatchedDay.calendarProfile.sankrantiDayRule]} · {finderMatchedDay.calendarProfile.lunarTradition === 'Amanta' ? 'अमान्त' : 'पूर्णिमान्त'}</p>
              <p>खोजक गणना: {finderMatchedDay.solarMonth}, {finderMatchedDay.sauraPravishte} प्रविष्टे/गते · विक्रम संवत् {finderMatchedDay.vikramSamvat} ({finderMatchedDay.calendarProfile.vikramTradition})</p>
              <p>स्थान: {finderMatchedDay.calendarProfile.timezoneId} · लाहिड़ी · {finderMatchedDay.calendarProfile.calculationVersion}</p>
              <p>नीचे मूल दैनिक पंचांग में जो संवत् या सौर पद्धति दिखती है वह उसकी अपनी पूर्वनिर्धारित परंपरा हो सकती है; खोजक का चुना हुआ विकल्प ऊपर स्पष्ट रखा है। ये अलग परंपराओं के आंकड़े हैं, एक ही मान नहीं।</p>
            </aside>
          )}
          {/* 1. TOP ROYAL THEME BRAND HEADER BAR */}
          <div
            data-testid="hindu-calendar-royal-header"
            className="dp-brand-header border rounded-2xl min-h-[64px] px-2.5 sm:px-4 py-2 flex items-center justify-between gap-1.5 select-none shadow-xs"
          >
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button
                type="button"
                data-testid="open-calendar-view-btn"
                onClick={() => {
                  setViewMode('calendar');
                  setFocusFestivalOnOpen(false);
                }}
                aria-label="कैलेंडर खोलें"
                className="dp-icon-action rounded-xl transition-colors shrink-0 flex items-center justify-center gap-1 font-bold text-xs"
              >
                <Calendar className="w-4 h-4" />
                <span className="hidden sm:inline">कैलेंडर</span>
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full overflow-hidden bg-white border border-[#D4A856] shadow-2xs flex items-center justify-center p-0.5 shrink-0">
                  <img
                    src="/assets/official_logo.png"
                    alt="लोगो"
                    className="w-full h-full object-contain"
                    onError={e => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <span className="text-[15px] sm:text-[17px] font-extrabold tracking-tight text-[#163B39] truncate">
                  ज्योतिषाचार्य गणेश बहुगुणा
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pr-0.5 text-[#163B39]">
              {/* Location Button */}
              <button
                type="button"
                onClick={() => setIsLocationModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#D4A856]/80 hover:bg-[#FDE047]/50 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap text-[#163B39]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span className="truncate max-w-[80px] sm:max-w-[120px]">
                  {selectedCity.hindiName.split(' ')[0]}
                </span>
              </button>
              {/* Time display format is a screen setting, not a repeated main-page card. */}
              <button type="button" data-testid="panchang-settings-button"
                aria-label="पंचांग सेटिंग और समय प्रारूप" aria-expanded={showDailyTimeSettings}
                onClick={() => setShowDailyTimeSettings(v => !v)}
                className="dp-icon-action rounded-lg border border-[#D4E4DC] bg-white text-[#285147]">
                <Settings2 className="w-4 h-4" />
              </button>
              {/* Share Button */}
              <button
                type="button"
                onClick={handleSharePanchang}
                title="पंचांग साझा करें"
                className="dp-icon-action rounded-lg border flex items-center justify-center cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
              {/* Print Button */}
              
            </div>
          </div>





          {/* 2. Top Date & Moon Phase Summary Banner + Today's Vrat/Festival Marquee */}
          <div
            data-testid="panchang-detail-banner"
            className="dp-detail-summary rounded-2xl overflow-hidden text-white shadow-sm border"
          >
            <div className="p-2 sm:p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="flex flex-col items-center shrink-0">
                  <MoonPhaseDiscSvg tithiNumber={panchang.tithi.number} size={42} />
                  <span className="text-[10px] font-extrabold text-[#FEF08A] mt-0.5 truncate max-w-[90px]">
                    {selectedCity.hindiName.split(' ')[0]}, भारत
                  </span>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[14px] sm:text-[16px] font-extrabold text-[#FDE047] leading-tight">
                    {detailData.headerSummary.pravishteNumber}, {detailData.headerSummary.lunarMonthHindi}
                  </div>
                  <div className="text-[12px] sm:text-[13.5px] font-extrabold text-white leading-tight">
                    {detailData.headerSummary.pakshaShortHindi}, {detailData.headerSummary.tithiShortHindi}
                  </div>
                  <div className="text-[11px] sm:text-[12px] font-extrabold text-[#FEF9C3] tabular-nums leading-tight">
                    {detailData.headerSummary.vikramSamvatLabel}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[24px] sm:text-[28px] font-extrabold text-[#FDE047] leading-none block tabular-nums">
                  {detailData.day}
                </span>
                <span className="text-[12.5px] sm:text-[14px] font-extrabold text-white block mt-0.5 tabular-nums">
                  {detailData.gregorianMonthHindi} {detailData.year}
                </span>
                <span className="text-[11px] sm:text-[12px] font-bold text-[#FEF08A] block">
                  {detailData.weekdayFullHindi}
                </span>
              </div>
            </div>

            {/* Today's Vrat / Festival Highlight Strip */}
            <div
              role={todayFestivals.length > 0 ? 'button' : undefined}
              tabIndex={todayFestivals.length > 0 ? 0 : undefined}
              data-testid="detail-top-festival-banner-btn"
              onClick={() => {
                if (todayFestivals.length > 0) {
                  openFestivalMuhuratScreen(
                    selectedDate,
                    todayFestivals,
                    todayFestivals[0]?.hindiName
                  );
                }
              }}
              onKeyDown={e => {
                if (todayFestivals.length > 0 && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  openFestivalMuhuratScreen(
                    selectedDate,
                    todayFestivals,
                    todayFestivals[0]?.hindiName
                  );
                }
              }}
              className={`bg-[#3B420D] px-2.5 py-1 border-t border-white/15 text-[11.5px] sm:text-[12.5px] font-extrabold text-[#FDE047] truncate ${
                todayFestivals.length > 0 ? 'cursor-pointer hover:bg-[#2F350A]' : ''
              }`}
            >
              🎉 {detailData.headerSummary.festivalBannerLine}
            </div>
          </div>

          {showDailyTimeSettings && (
            <section data-testid="panchang-time-settings" className="dp-settings-panel rounded-xl border border-[#D8E7DF] bg-white px-3 py-3 space-y-2">
              <div className="text-[14px] font-extrabold text-[#254D42]">सेटिंग → समय प्रारूप</div>
              <div role="group" aria-label="दैनिक पंचांग का समय प्रारूप" className="flex flex-wrap gap-2">
                {([['12h', '12 घंटे'], ['24h', '24 घंटे'], ['24plus', '24+']] as const).map(([id, label]) => (
                  <button key={id} type="button" data-testid={`time-format-btn-${id}`}
                    aria-pressed={timeFormat === id} onClick={() => setTimeFormat(id)}
                    className={`min-h-11 rounded-lg px-3 border text-[13px] font-extrabold ${timeFormat === id ? 'bg-[#DFF2E8] border-[#74B49E] text-[#143F32]' : 'bg-white border-[#DBE7E0] text-[#365248]'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* SECTION A1: सूर्योदय, सूर्यास्त, चन्द्रोदय एवं चन्द्रास्त (Compact 2x2 Grid with Bold Timings) */}
          <div className="dp-sunmoon-card rounded-xl overflow-hidden border grid grid-cols-2">
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
              <span className="text-[12px] sm:text-[13px] font-extrabold text-[#991B1B] flex items-center gap-1 whitespace-nowrap">
                <Sunrise className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                सूर्योदय
              </span>
              <span className="text-[12.5px] sm:text-[13.5px] font-extrabold tabular-nums text-[#111827] whitespace-nowrap">
                {panchang.sunrise}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
              <span className="text-[12px] sm:text-[13px] font-extrabold text-[#991B1B] flex items-center gap-1 whitespace-nowrap">
                <Sunset className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                सूर्यास्त
              </span>
              <span className="text-[12.5px] sm:text-[13.5px] font-extrabold tabular-nums text-[#111827] whitespace-nowrap">
                {panchang.sunset}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
              <span className="text-[12px] sm:text-[13px] font-extrabold text-[#991B1B] flex items-center gap-1 whitespace-nowrap">
                <Moon className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                चन्द्रोदय
              </span>
              <span className="text-[12px] sm:text-[13.5px] font-extrabold tabular-nums text-[#111827] text-right leading-tight">
                {panchang.moonrise}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
              <span className="text-[12px] sm:text-[13px] font-extrabold text-[#991B1B] flex items-center gap-1 whitespace-nowrap">
                <Moon className="w-3.5 h-3.5 rotate-180 text-[#475569] shrink-0" />
                चन्द्रास्त
              </span>
              <span className="text-[12px] sm:text-[13.5px] font-extrabold tabular-nums text-[#111827] text-right leading-tight">
                {panchang.moonset}
              </span>
            </div>
          </div>

          {/* SECTION B: पञ्चाङ्ग के पाँच अंग (तिथि, नक्षत्र, योग, करण, वार + अहोरात्र काल-रेखा) */}
          <div
            data-testid="detail-section-panchang-5-angas"
            className="dp-section-card rounded-xl overflow-hidden border shadow-2xs"
          >
            <button
              type="button"
              onClick={() => toggleSectionCollapse('panchang5')}
              className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
            >
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                पञ्चाङ्ग (तिथि, नक्षत्र, योग, करण एवं वार)
              </h3>
              {collapsedSections['panchang5'] ? (
                <ChevronDown className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#991B1B]" />
              )}
            </button>

            {!collapsedSections['panchang5'] && (
              <div>
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  {/* तिथि */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-3 pr-2 font-extrabold text-[#991B1B]">
                      तिथि
                    </div>
                    <div className="col-span-8 sm:col-span-9 pl-2.5 space-y-0.5">
                      {detailData.fiveAngas.tithiTransitions.map((t, i) => (
                        <div key={i} className="flex items-center gap-1.5 flex-wrap">
                          <span className="w-3 h-3 rounded-full bg-[#1C1917] border border-[#B45309] inline-block shrink-0" />
                          <span className="font-extrabold text-[#1C1917]">{t.nameHindi}</span>
                          {t.endTimeFormatted && (
                            <span className="font-extrabold tabular-nums text-[#111827]">
                              {t.endTimeFormatted}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* नक्षत्र */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-3 pr-2 font-extrabold text-[#991B1B]">
                      नक्षत्र
                    </div>
                    <div className="col-span-8 sm:col-span-9 pl-2.5 space-y-0.5">
                      {detailData.fiveAngas.nakshatraTransitions.map((n, i) => (
                        <div key={i} className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#B91C1C] font-extrabold">✦</span>
                          <span className="font-extrabold text-[#1C1917]">{n.nameHindi}</span>
                          {n.endTimeFormatted && (
                            <span className="font-extrabold tabular-nums text-[#111827]">
                              {n.endTimeFormatted}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* योग */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-3 pr-2 font-extrabold text-[#991B1B]">
                      योग
                    </div>
                    <div className="col-span-8 sm:col-span-9 pl-2.5 space-y-0.5">
                      {detailData.fiveAngas.yogaTransitions.map((y, i) => (
                        <div key={i} className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#B45309] font-extrabold">ⓘ</span>
                          <span className="font-extrabold text-[#1C1917]">{y.nameHindi}</span>
                          {y.endTimeFormatted && (
                            <span className="font-extrabold tabular-nums text-[#111827]">
                              {y.endTimeFormatted}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* करण */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-3 pr-2 font-extrabold text-[#991B1B]">
                      करण
                    </div>
                    <div className="col-span-8 sm:col-span-9 pl-2.5 space-y-0.5">
                      {detailData.fiveAngas.karanaTransitions.map((k, i) => (
                        <div key={i} className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#B45309] font-extrabold">ⓘ</span>
                          <span className="font-extrabold text-[#1C1917]">{k.nameHindi}</span>
                          {k.endTimeFormatted && (
                            <span className="font-extrabold tabular-nums text-[#111827]">
                              {k.endTimeFormatted}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* वार */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-3 pr-2 font-extrabold text-[#991B1B]">
                      वार
                    </div>
                    <div className="col-span-8 sm:col-span-9 pl-2.5 flex items-center gap-1.5">
                      <span className="text-[#B45309] font-extrabold">ⓘ</span>
                      <span className="font-extrabold text-[#1C1917]">
                        {detailData.fiveAngas.varaHindi}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>



          {/* SECTION C1 & C2: शुभ समय एवं अशुभ समय (2-Column Responsive Grid on Desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 sm:gap-2">
            {/* SECTION C1: शुभ समय (Auspicious Timings) */}
            <div
              data-testid="detail-section-shubh-samay"
              className="rounded-xl overflow-hidden border border-emerald-200 bg-emerald-50/70 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('shubh')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#065F46] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                  <span>शुभ समय (Shubh Muhurat)</span>
                </h3>
                {collapsedSections['shubh'] ? (
                  <ChevronDown className="w-4 h-4 text-[#065F46]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#065F46]" />
                )}
              </button>

              {!collapsedSections['shubh'] && (
                <div className="divide-y divide-emerald-200/70 bg-[#FDF6E2] text-[12px] sm:text-[13px]">
                  {detailData.shubhSamayList.map(item => (
                    <div
                      key={item.labelHindi}
                      className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-emerald-200/70 items-center bg-emerald-50/40"
                    >
                      <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#065F46]">
                        {item.labelHindi}
                      </div>
                      <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                        {item.timeRangeHindi}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECTION C2: अशुभ समय (Inauspicious Timings) */}
            <div
              data-testid="detail-section-ashubh-samay"
              className="rounded-xl overflow-hidden border border-rose-200 bg-rose-50/70 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('ashubh')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                  <span>अशुभ समय (Ashubh Muhurat)</span>
                </h3>
                {collapsedSections['ashubh'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['ashubh'] && (
                <div className="divide-y divide-rose-200/70 bg-[#FDF6E2] text-[12px] sm:text-[13px]">
                  {detailData.ashubhSamayList.map(item => (
                    <div
                      key={item.labelHindi}
                      className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-rose-200/70 items-start bg-rose-50/35 border-orange-200"
                    >
                      <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                        {item.labelHindi}
                      </div>
                      <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827] whitespace-pre-line">
                        {item.timeRangeHindi}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <details data-testid="daily-panchang-more-information" className="dp-advanced-disclosure rounded-xl border border-[#DCE7E2] bg-white">
            <summary className="cursor-pointer px-4 py-3 text-[16px] font-black text-[#1A4439]">अधिक जानकारी · मास, नक्षत्र, मुहूर्त एवं ग्रह-स्थिति</summary>
            <div className="dp-advanced-content px-2 py-3 space-y-3">
          {/* SECTION A2 & A3: चन्द्र मास/सम्वत + मन्त्री मण्डल (2-Column Responsive Grid on Desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 sm:gap-2">
            {/* SECTION A2: चन्द्र मास, सम्वत एवं बृहस्पति संवत्सर */}
            <div
              data-testid="panchang-samvat-card"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('samvat')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  चन्द्र मास, सम्वत एवं बृहस्पति संवत्सर
                </h3>
                {collapsedSections['samvat'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['samvat'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  {/* चन्द्र माह (अमान्त एवं पूर्णिमान्त) */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      चन्द्र माह
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#1C1917]">
                          🌑 {detailData.samvatSection.amantaMonthHindi}
                        </span>
                        <span className="font-bold text-[#57534E] text-[11px]">अमान्त</span>
                      </div>
                      <div
                        data-testid="panchang-field-purnimanta-masa"
                        className="flex items-center justify-between"
                      >
                        <span className="font-extrabold text-[#1C1917]">
                          🌕 {detailData.samvatSection.purnimantaMonthHindi}
                        </span>
                        <span className="font-bold text-[#57534E] text-[11px]">पूर्णिमान्त</span>
                      </div>
                    </div>
                  </div>

                  {/* पक्ष */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      पक्ष
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      {detailData.samvatSection.pakshaHindi}
                    </div>
                  </div>

                  {/* प्रविष्टे/गते */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      प्रविष्टे/गते
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 text-[#111827]">
                      <div className="font-extrabold tabular-nums">
                        {activeSauraConvention.dayOfMonth} ({panchang.sauraVivaran.sauraMasaHindi})
                      </div>
                      {civilSauraConvention.dayOfMonth !== activeSauraConvention.dayOfMonth && (
                        <div className="text-[10px] font-semibold text-[#57534E]">
                          सिविल संक्रांति-दिवस गणना: {civilSauraConvention.dayOfMonth}; उत्तर भारतीय सूर्यास्त नियम: {activeSauraConvention.dayOfMonth} — परम्परागत अंतर
                        </div>
                      )}
                    </div>
                  </div>

                  {/* शक सम्वत् */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      शक सम्वत्
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      {detailData.samvatSection.shakaSamvat}
                    </div>
                  </div>

                  {/* विक्रम सम्वत् */}
                  <div
                    data-testid="panchang-field-vikram-samvat"
                    className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                  >
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      विक्रम सम्वत्
                    </div>
                    <div
                      data-testid="panchang-field-samvatsara-name"
                      className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]"
                    >
                      {detailData.samvatSection.vikramSamvat}
                    </div>
                  </div>

                  {/* गुजराती सम्वत् */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      गुजराती सम्वत्
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      {detailData.samvatSection.gujaratiSamvat}
                    </div>
                  </div>

                  {/* बृहस्पति संवत्सर */}
                  <div
                    data-testid="panchang-field-brihaspatya-samvatsara"
                    className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start"
                  >
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      बृहस्पति संवत्सर
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-1">
                      <div className="font-extrabold text-[#1C1917]">
                        {activeSamvatsara.hindiName}
                      </div>
                      <div
                        data-testid="samvatsara-convention-selector"
                        className="inline-flex rounded-lg border border-[#D4B872] bg-white/70 p-0.5"
                      >
                        <button
                          type="button"
                          data-testid="convention-btn-north-brihaspatya"
                          onClick={() => setSamvatsaraConvention('NorthIndianBrihaspatya')}
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                            samvatsaraConvention === 'NorthIndianBrihaspatya'
                              ? 'bg-[#0F766E] text-white'
                              : 'text-[#4A6B68]'
                          }`}
                        >
                          उत्तर भारतीय (बृहस्पत्य)
                        </button>
                        <button
                          type="button"
                          data-testid="convention-btn-south-shalivahana"
                          onClick={() => setSamvatsaraConvention('SouthIndianShalivahana')}
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                            samvatsaraConvention === 'SouthIndianShalivahana'
                              ? 'bg-[#0F766E] text-white'
                              : 'text-[#4A6B68]'
                          }`}
                        >
                          शालिवाहन चक्र
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* अधिक/क्षय मास एवं पूर्णिमा/अमावस्या सीमांत */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 gap-1.5 items-center text-[11px] bg-[#FBF0C9]/60">
                    <div
                      data-testid="panchang-field-adhika-kshaya"
                      className="col-span-4 font-extrabold text-[#991B1B]"
                    >
                      {panchang.samvat.isAdhikaMasa
                        ? 'अधिक मास सक्रिय'
                        : panchang.samvat.isKshayaMasa
                          ? 'क्षय मास'
                          : 'शुद्ध (निज) मास'}
                    </div>
                    <div
                      data-testid="panchang-field-purnima"
                      className="col-span-4 font-extrabold text-[#111827] tabular-nums"
                    >
                      पूर्णिमा: {panchang.samvat.purnimaFormatted || '--'}
                    </div>
                    <div
                      data-testid="panchang-field-amavasya"
                      className="col-span-4 font-extrabold text-[#111827] tabular-nums"
                    >
                      अमावस्या: {panchang.samvat.amavasyaFormatted || '--'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION A3: विक्रम सम्वत् का मन्त्री मण्डल */}
            <div
              data-testid="detail-section-mantri-mandal"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('mantri')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  विक्रम सम्वत् {detailData.mantriMandal.vikramYear} का मन्त्री मण्डल
                </h3>
                {collapsedSections['mantri'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['mantri'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  {detailData.mantriMandal.entries.map(item => (
                    <div
                      key={item.roleHindi}
                      className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                    >
                      <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                        {item.roleHindi}
                      </div>
                      <div className="col-span-8 sm:col-span-8 pl-2.5 flex items-center gap-1.5 flex-wrap">
                        <span>{item.planetSymbol}</span>
                        <span className="font-extrabold text-[#1C1917]">{item.planetHindi}</span>
                        <span className="text-[#78350F] font-semibold">
                          - {item.departmentHindi}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SECTION D1 & A4: राशि-नक्षत्र + ऋतु-अयन (2-Column Responsive Grid on Desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 sm:gap-2">
            {/* SECTION D1: राशि तथा नक्षत्र + चारों नक्षत्र पद समय + नक्षत्र भोग */}
            <div
              data-testid="detail-section-rashi-nakshatra"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('rashiNak')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  राशि तथा नक्षत्र (नक्षत्र पद एवं भोग सहित)
                </h3>
                {collapsedSections['rashiNak'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['rashiNak'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      सूर्य राशि
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      <span className="text-[#B91C1C] mr-1.5">
                        {detailData.rashiNakshatraSection.sunRashiSymbol}
                      </span>
                      {detailData.rashiNakshatraSection.sunRashiHindi}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      चन्द्र राशि
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      <span className="text-[#B91C1C] mr-1.5">
                        {detailData.rashiNakshatraSection.moonRashiSymbol}
                      </span>
                      {detailData.rashiNakshatraSection.moonRashiTransitionText ||
                        detailData.rashiNakshatraSection.moonRashiHindi}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      सूर्य नक्षत्र
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      ✋ {detailData.rashiNakshatraSection.sunNakshatraHindi} (
                      {detailData.rashiNakshatraSection.sunNakshatraPadaHindi})
                    </div>
                  </div>

                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      नक्षत्र पद
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      {detailData.rashiNakshatraSection.nakshatraPadaTransitions.map((np, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-[#B91C1C] underline">
                            {np.padaDevanagari}
                          </span>
                          <span className="font-extrabold text-[#1C1917]">{np.nakshatraHindi}</span>
                          {np.endTimeFormatted && (
                            <span className="font-extrabold tabular-nums text-[#111827]">
                              {np.endTimeFormatted}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Preserved Nakshatra Bhoga (कुल भोग, भुक्त, भोग्य) */}
                  {panchang.nakshatra.bhoga && (
                    <div
                      data-testid="panchang-nakshatra-bhoga"
                      className="p-2 bg-[#FBF0C9] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          data-testid="bhoga-field-name"
                          className="font-extrabold text-[#991B1B]"
                        >
                          नक्षत्र भोग ({panchang.nakshatra.bhoga.nakshatraNameHindi})
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowBhogaRuleNote(prev => !prev)}
                          className="text-[11px] font-extrabold text-[#0F766E] underline cursor-pointer"
                        >
                          {showBhogaRuleNote ? 'नियम छिपाएँ' : 'शास्त्रीय नियम'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-[11px]">
                        <div data-testid="bhoga-field-start" className="font-bold tabular-nums">
                          आरम्भ: <strong className="font-extrabold text-[#111827]">{panchang.nakshatra.bhoga.startTime}</strong>
                        </div>
                        <div data-testid="bhoga-field-end" className="font-bold tabular-nums">
                          समाप्ति: <strong className="font-extrabold text-[#111827]">{panchang.nakshatra.bhoga.endTime}</strong>
                        </div>
                        <div
                          data-testid="bhoga-field-total"
                          className="font-extrabold tabular-nums text-[#0F766E]"
                        >
                          कुल भोग: {panchang.nakshatra.bhoga.totalBhoga}
                        </div>
                        <div data-testid="bhoga-field-bhukta" className="font-extrabold tabular-nums text-[#111827]">
                          भुक्त: {panchang.nakshatra.bhoga.bhukta}
                        </div>
                        <div
                          data-testid="bhoga-field-bhogya"
                          className="font-extrabold tabular-nums text-[#B45309]"
                        >
                          भोग्य: {panchang.nakshatra.bhoga.bhogya}
                        </div>
                      </div>
                      {showBhogaRuleNote && (
                        <p className="text-[11px] font-semibold text-[#57534E]">
                          {panchang.nakshatra.bhoga.terminologyDistinctionHindi}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION A4: ऋतु तथा अयन + सौर विवरण */}
            <div
              data-testid="panchang-saura-vivaran"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('rituAyana')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  ऋतु तथा अयन (सौर मास, दिनमान एवं रात्रिमान)
                </h3>
                {collapsedSections['rituAyana'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['rituAyana'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      द्रिक / वैदिक ऋतु
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      🍁 {detailData.rituAyanaSection.drikRituHindi} • 🌧️{' '}
                      {detailData.rituAyanaSection.vedicRituHindi}
                    </div>
                  </div>
                  <div
                    data-testid="saura-field-ayana"
                    className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                  >
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      द्रिक / वैदिक अयन
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      {detailData.rituAyanaSection.drikAyanaHindi} •{' '}
                      {detailData.rituAyanaSection.vedicAyanaHindi}
                    </div>
                  </div>
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      मध्याह्न
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      {detailData.rituAyanaSection.madhyahnaTime}
                    </div>
                  </div>
                  <div
                    data-testid="saura-field-dinamana"
                    className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                  >
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      दिनमान
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      {detailData.rituAyanaSection.dinamanaHMS}{' '}
                      <span className="text-[#0F766E] ml-1">
                        ({detailData.rituAyanaSection.dinamanaGhatiPala} घटी-पल)
                      </span>
                    </div>
                  </div>
                  <div
                    data-testid="saura-field-ratrimana"
                    className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                  >
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      रात्रिमान
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums text-[#111827]">
                      {detailData.rituAyanaSection.ratrimanaHMS}{' '}
                      <span className="text-[#0F766E] ml-1">
                        ({detailData.rituAyanaSection.ratrimanaGhatiPala} घटी-पल)
                      </span>
                    </div>
                  </div>

                  {/* Additional Saura Vivaran Fields */}
                  <div className="p-2 bg-[#FBF0C9] grid grid-cols-2 sm:grid-cols-3 gap-1 text-[11px]">
                    <div data-testid="saura-field-masa">
                      सौर मास: <strong className="font-extrabold text-[#111827]">{panchang.sauraVivaran.sauraMasaHindi}</strong>
                    </div>
                    <div data-testid="saura-field-rashi">
                      सूर्य राशि: <strong className="font-extrabold text-[#111827]">{panchang.sauraVivaran.sunRashiHindi}</strong>
                    </div>
                    <div data-testid="saura-field-pravishta">
                      प्रविष्टे: <strong className="font-extrabold tabular-nums text-[#111827]">{activeSauraConvention.pravishtaFormatted}</strong>
                    </div>
                    <div data-testid="saura-field-month-day">
                      मास दिवस: <strong className="font-extrabold tabular-nums text-[#111827]">{activeSauraConvention.monthDayFormatted}</strong>
                    </div>
                    <div data-testid="saura-field-gola">
                      सूर्य गोल: <strong className="font-extrabold text-[#111827]">{panchang.sauraVivaran.golaHindi}</strong>
                    </div>
                    <div data-testid="saura-field-sankranti">
                      संक्रान्ति:{' '}
                      <strong data-testid="saura-field-sankranti-time" className="font-extrabold tabular-nums text-[#111827]">
                        {panchang.sauraVivaran.activeSankrantiNameHindi} (
                        {panchang.sauraVivaran.activeSankrantiTimeFormatted})
                      </strong>
                    </div>
                  </div>
                  <div className="px-2.5 py-1 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#1C1917] tabular-nums">
                      आगामी: {panchang.sauraVivaran.nextSankrantiNameHindi} (
                      <strong className="font-extrabold text-[#111827]">{panchang.sauraVivaran.nextSankrantiTimeFormatted}</strong>)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSauraRuleNote(prev => !prev)}
                      className="font-extrabold text-[#0F766E] underline cursor-pointer"
                    >
                      {showSauraRuleNote ? 'सौर नियम छिपाएँ' : 'सौर नियम'}
                    </button>
                  </div>
                  {showSauraRuleNote && (
                    <p className="px-2.5 pb-1.5 text-[11px] text-[#57534E]">
                      {activeSauraConvention.ruleDescHindi}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* SECTION D2 & D3: आनन्दादि योग + निवास और शूल (2-Column Responsive Grid on Desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 sm:gap-2">
            {/* SECTION D2: आनन्दादि एवं तमिल योग + विशेष पंचांग योग */}
            <div
              data-testid="detail-section-anandadi-yoga"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('anandadi')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  आनन्दादि, तमिल योग एवं विशेष सिद्धि योग
                </h3>
                {collapsedSections['anandadi'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['anandadi'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  {/* आनन्दादि योग */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      आनन्दादि योग
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-extrabold ${
                            detailData.anandadiSection.anandadiPrimary.isAuspicious
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {detailData.anandadiSection.anandadiPrimary.isAuspicious ? '✔' : '✖'}
                        </span>
                        <span className="font-extrabold text-[#1C1917]">
                          {detailData.anandadiSection.anandadiPrimary.nameHindi}
                        </span>
                        <span className="font-extrabold tabular-nums text-[#111827]">
                          {detailData.anandadiSection.anandadiPrimary.endTimeFormatted}
                        </span>
                      </div>
                      {detailData.anandadiSection.anandadiNext && (
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-extrabold ${
                              detailData.anandadiSection.anandadiNext.isAuspicious
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {detailData.anandadiSection.anandadiNext.isAuspicious ? '✔' : '✖'}
                          </span>
                          <span className="font-extrabold text-[#1C1917]">
                            {detailData.anandadiSection.anandadiNext.nameHindi}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* तमिल योग */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      तमिल योग
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      <div className="font-extrabold text-[#1C1917]">
                        {detailData.anandadiSection.tamilYogaPrimary.nameHindi}{' '}
                        <span className="font-extrabold tabular-nums text-[#111827]">
                          {detailData.anandadiSection.tamilYogaPrimary.endTimeFormatted}
                        </span>
                      </div>
                      {detailData.anandadiSection.tamilYogaNext && (
                        <div className="font-extrabold text-[#1C1917]">
                          {detailData.anandadiSection.tamilYogaNext.nameHindi}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* जीवनम एवं नेत्रम */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      जीवनम / नेत्रम
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      {detailData.anandadiSection.jeevanamHindi} •{' '}
                      {detailData.anandadiSection.netramHindi}
                    </div>
                  </div>

                  {/* विशेष योग (रवि योग, सर्वार्थ सिद्धि, अमृत सिद्धि, पंचक, भद्रा) */}
                  {detailData.anandadiSection.specialYogas.map(sy => (
                    <div
                      key={sy.nameHindi}
                      className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center"
                    >
                      <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                        {sy.nameHindi}
                      </div>
                      <div
                        className={`col-span-8 sm:col-span-8 pl-2.5 font-extrabold tabular-nums ${
                          sy.isAuspicious ? 'text-[#065F46]' : 'text-[#111827]'
                        }`}
                      >
                        {sy.statusHindi}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECTION D3: निवास और शूल */}
            <div
              data-testid="detail-section-nivasa-shool"
              className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSectionCollapse('nivasa')}
                className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
              >
                <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                  निवास और शूल
                </h3>
                {collapsedSections['nivasa'] ? (
                  <ChevronDown className="w-4 h-4 text-[#991B1B]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#991B1B]" />
                )}
              </button>

              {!collapsedSections['nivasa'] && (
                <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                  {/* होमाहुति */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      होमाहुति
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5 font-extrabold tabular-nums text-[#111827]">
                      <div>🔥 {detailData.nivasaAndShoolSection.homahutiPrimary}</div>
                      {detailData.nivasaAndShoolSection.homahutiNext && (
                        <div>🔥 {detailData.nivasaAndShoolSection.homahutiNext}</div>
                      )}
                    </div>
                  </div>

                  {/* दिशा शूल */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      दिशा शूल
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5">
                      <span className="font-extrabold text-[#1C1917]">
                        ➡ {detailData.nivasaAndShoolSection.dishaShoolHindi}
                      </span>
                      <span className="text-[11px] font-bold text-[#57534E] block">
                        परिहार: {detailData.nivasaAndShoolSection.dishaShoolRemedyHindi}
                      </span>
                    </div>
                  </div>

                  {/* राहु काल वास एवं चन्द्र वास */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-center">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      राहु / चन्द्र वास
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 font-extrabold text-[#1C1917]">
                      राहु: {detailData.nivasaAndShoolSection.rahuKaalVasaHindi} • चन्द्र:{' '}
                      {detailData.nivasaAndShoolSection.chandraVasaHindi}
                    </div>
                  </div>

                  {/* अग्निवास */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      अग्निवास
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      {detailData.nivasaAndShoolSection.agnivasaTransitions.map((ag, i) => (
                        <div key={i} className="font-extrabold text-[#1C1917] flex items-center justify-between flex-wrap gap-1">
                          <span>
                            {ag.isAuspicious ? '🌍 ' : '🔥 '}
                            {ag.locationHindi}{' '}
                            {ag.endTimeFormatted && (
                              <span className="font-extrabold tabular-nums text-[#111827]">
                                {ag.endTimeFormatted}
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                              ag.isAuspicious
                                ? 'bg-[#D1FAE5] text-[#065F46] border border-[#10B981]'
                                : 'bg-[#FEE2E2] text-[#991B1B] border border-[#EF4444]'
                            }`}
                          >
                            {ag.isAuspicious ? 'हवन शुभ' : 'यज्ञ त्याज्य'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* शिववास */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      शिववास
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      {detailData.nivasaAndShoolSection.shivavasaTransitions.map((sv, i) => (
                        <div key={i} className="font-extrabold text-[#1C1917] flex items-center justify-between flex-wrap gap-1">
                          <span>
                            🔱 {sv.locationHindi}{' '}
                            {sv.endTimeFormatted && (
                              <span className="font-extrabold tabular-nums text-[#111827]">
                                {sv.endTimeFormatted}
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                              sv.isAuspicious
                                ? 'bg-[#D1FAE5] text-[#065F46] border border-[#10B981]'
                                : 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]'
                            }`}
                          >
                            {sv.isAuspicious ? 'रुद्राभिषेक उत्तम' : 'रुद्राभिषेक वर्जित'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* भद्रा विचार एवं वास */}
                  {detailData.drikSpecialFeatures?.bhadraDetail && (
                    <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                      <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                        भद्रा विचार
                      </div>
                      <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-1">
                        <div
                          className={`font-extrabold ${
                            detailData.drikSpecialFeatures.bhadraDetail.isAvoidable
                              ? 'text-[#DC2626]'
                              : 'text-[#065F46]'
                          }`}
                        >
                          {detailData.drikSpecialFeatures.bhadraDetail.hasBhadra ? '⚠️ ' : '✔ '}
                          {detailData.drikSpecialFeatures.bhadraDetail.lokaHindi}
                        </div>
                        <div className="text-[11px] font-bold text-[#4B5563]">
                          {detailData.drikSpecialFeatures.bhadraDetail.effectHindi}
                        </div>
                        {detailData.drikSpecialFeatures.bhadraDetail.hasBhadra && (
                          <div className="text-[11px] font-bold text-[#92400E]">
                            समय: {detailData.drikSpecialFeatures.bhadraDetail.timingHindi} •{' '}
                            {detailData.drikSpecialFeatures.bhadraDetail.mukhaPuchhaTimingHindi}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* कुम्भ चक्र */}
                  <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B]">
                      कुम्भ चक्र
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5 font-extrabold text-[#1C1917]">
                      <div>
                        {detailData.nivasaAndShoolSection.kumbhaChakraPrimary.isAuspicious
                          ? '✔ '
                          : '✖ '}
                        {detailData.nivasaAndShoolSection.kumbhaChakraPrimary.bodyPartHindi}{' '}
                        <span className="font-extrabold tabular-nums text-[#111827]">
                          {detailData.nivasaAndShoolSection.kumbhaChakraPrimary.endTimeFormatted}
                        </span>
                      </div>
                      <div>
                        {detailData.nivasaAndShoolSection.kumbhaChakraNext.isAuspicious
                          ? '✔ '
                          : '✖ '}
                        {detailData.nivasaAndShoolSection.kumbhaChakraNext.bodyPartHindi}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECTION D4: द्रिक पंचांग विशेष मुहूर्त एवं अनुष्ठान */}
          <div
            data-testid="detail-section-drik-muhurat"
            className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
          >
            <button
              type="button"
              onClick={() => toggleSectionCollapse('drikMuhurat')}
              className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
            >
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B] flex items-center gap-1.5">
                <span>🪔</span> द्रिक पंचांग विशेष मुहूर्त एवं अनुष्ठान काल
              </h3>
              {collapsedSections['drikMuhurat'] ? (
                <ChevronDown className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#991B1B]" />
              )}
            </button>

            {!collapsedSections['drikMuhurat'] && (
              <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
                {/* एकादशी पारणा समय (यदि आज एकादशी या द्वादशी हो) */}
                {detailData.drikSpecialFeatures?.ekadashiParana && (
                  <div className="grid grid-cols-12 py-2 px-2.5 divide-x divide-[#D4B872]/50 items-start bg-[#FEF3C7]/50">
                    <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#B45309] flex items-center gap-1">
                      <ShankhaIcon size={14} /> {detailData.drikSpecialFeatures.ekadashiParana.titleHindi}
                    </div>
                    <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                      <div className="font-extrabold text-[#92400E] text-[13px]">
                        {detailData.drikSpecialFeatures.ekadashiParana.timeRangeHindi}
                      </div>
                      <div className="text-[11px] font-semibold text-[#78350F]">
                        {detailData.drikSpecialFeatures.ekadashiParana.descriptionHindi}
                      </div>
                    </div>
                  </div>
                )}

                {/* प्रदोष काल */}
                <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                  <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B] flex items-center gap-1">
                    <ShivlingIcon size={14} /> प्रदोष काल
                  </div>
                  <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                    <div className="font-extrabold text-[#111827]">
                      {detailData.drikSpecialFeatures?.pradoshKaal.timeRangeHindi}
                    </div>
                    <div className="text-[11px] font-bold text-[#065F46]">
                      {detailData.drikSpecialFeatures?.pradoshKaal.descriptionHindi}
                    </div>
                  </div>
                </div>

                {/* निशिता काल */}
                <div className="grid grid-cols-12 py-1.5 px-2.5 divide-x divide-[#D4B872]/50 items-start">
                  <div className="col-span-4 sm:col-span-4 pr-2 font-extrabold text-[#991B1B] flex items-center gap-1">
                    <span>🌙</span> निशिता मुहूर्त
                  </div>
                  <div className="col-span-8 sm:col-span-8 pl-2.5 space-y-0.5">
                    <div className="font-extrabold text-[#111827]">
                      {detailData.drikSpecialFeatures?.nishitaKaal.timeRangeHindi}
                    </div>
                    <div className="text-[11px] font-bold text-[#57534E]">
                      {detailData.drikSpecialFeatures?.nishitaKaal.descriptionHindi}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION D5: दैनिक 24-होरा चक्र (Daily 24-Hora Chakra) */}
          <div
            data-testid="detail-section-hora-chakra"
            className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
          >
            <button
              type="button"
              onClick={() => toggleSectionCollapse('horaChakra')}
              className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
            >
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B] flex items-center gap-1.5">
                <span>⏱</span> दैनिक 24-होरा चक्र (ग्रह होरा)
              </h3>
              {collapsedSections['horaChakra'] ? (
                <ChevronDown className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#991B1B]" />
              )}
            </button>

            {!collapsedSections['horaChakra'] && (
              <div className="p-2 sm:p-2.5 space-y-2">
                {/* Day / Night Tabs */}
                <div data-testid="panchang-hora-tablist" className="flex rounded-lg overflow-hidden border border-[#D4B872] p-0.5 bg-[#FFF8E7]">
                  <button
                    type="button"
                    onClick={() => setHoraTab('day')}
                    data-active={horaTab === 'day'}
                    className={`flex-1 py-1 text-center font-extrabold text-[12px] sm:text-[13px] rounded-md transition-colors cursor-pointer ${
                      horaTab === 'day'
                        ? 'bg-[#B45309] text-white shadow-xs'
                        : 'text-[#78350F] hover:bg-[#FDE68A]/50'
                    }`}
                  >
                    ☀️ दिन होरा (12 होरा • सूर्योदय से सूर्यास्त)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHoraTab('night')}
                    data-active={horaTab === 'night'}
                    className={`flex-1 py-1 text-center font-extrabold text-[12px] sm:text-[13px] rounded-md transition-colors cursor-pointer ${
                      horaTab === 'night'
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'text-[#1E3A8A] hover:bg-[#DBEAFE]/50'
                    }`}
                  >
                    🌙 रात्रि होरा (12 होरा • सूर्यास्त से सूर्योदय)
                  </button>
                </div>

                {/* Hora Grid Table */}
                <div className="overflow-x-auto rounded-lg border border-[#D4B872]">
                  <table className="w-full text-left text-[12px] sm:text-[13px] divide-y divide-[#D4B872]">
                    <thead className="bg-[#F5DE93] text-[#78350F] font-extrabold">
                      <tr>
                        <th className="py-2.5 px-3 text-center w-12">क्रम</th>
                        <th className="py-2.5 px-3">समय</th>
                        <th className="py-2.5 px-3">होरा स्वामी</th>
                        <th className="py-2.5 px-3 text-center">प्रभाव</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4B872]/60 bg-[#FFFDF7]">
                      {(horaTab === 'day'
                        ? detailData.horaChakra?.dayHoras || []
                        : detailData.horaChakra?.nightHoras || []
                      ).map(hora => {
                        const rowKey = `${horaTab}-${hora.index}`;
                        const isExpanded = expandedHoraIndex === rowKey;
                        return (
                          <React.Fragment key={hora.index}>
                            <tr
                              onClick={() => setExpandedHoraIndex(isExpanded ? null : rowKey)}
                              style={{ height: '48px', minHeight: '48px' }}
                              className="hover:bg-[#FEF3C7]/60 cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 px-3 text-center font-bold text-[#78350F]">{hora.index}</td>
                              <td className="py-2.5 px-3 font-extrabold tabular-nums text-[#111827] whitespace-nowrap">
                                {hora.startTimeFormatted} – {hora.endTimeFormatted}
                              </td>
                              <td className="py-2.5 px-3 font-extrabold text-[#991B1B] whitespace-nowrap flex items-center gap-1.5 h-[48px]">
                                <span className="inline-block w-5 text-center text-[#D97706]">{hora.rulerSymbol}</span>
                                <span>{hora.rulerHindi}</span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                                    hora.qualityHindi === 'अति शुभ'
                                      ? 'bg-[#D1FAE5] text-[#065F46] border border-[#10B981]/50'
                                      : hora.qualityHindi === 'शुभ'
                                        ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#3B82F6]/50'
                                        : hora.qualityHindi === 'मध्यम'
                                          ? 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/50'
                                          : 'bg-[#FEE2E2] text-[#991B1B] border border-[#EF4444]/50'
                                  }`}
                                >
                                  {hora.qualityHindi}
                                </span>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-[#FEF3C7]/40">
                                <td colSpan={4} className="py-2.5 px-3.5 text-xs text-[#374151] font-medium leading-relaxed">
                                  <strong className="text-[#991B1B] block mb-0.5 font-bold">अनुशंसित कार्य एवं प्रभाव:</strong>
                                  {hora.suitableWorksHindi || 'इस होरा में सामान्य व संतुलित कार्य करें।'}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* SECTION F1: अन्य कैलेण्डर एवं युग + विस्तृत खगोलीय जानकारी */}
          <div
            data-testid="detail-section-epoch-astronomy"
            className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
          >
            <button
              type="button"
              onClick={() => toggleSectionCollapse('epoch')}
              className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
            >
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                अन्य कैलेण्डर एवं युग (खगोलीय मानक)
              </h3>
              {collapsedSections['epoch'] ? (
                <ChevronDown className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#991B1B]" />
              )}
            </button>

            {!collapsedSections['epoch'] && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 gap-px bg-[#D4B872]/50 text-[12px] sm:text-[13px]">
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">कलियुग</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    {detailData.epochAndAstronomicalSection.kaliyugaYears} वर्ष
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">कलि अहर्गण</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    {detailData.epochAndAstronomicalSection.kaliAharganaDays} दिन
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">लाहिरी अयनांश</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    🧭 {detailData.epochAndAstronomicalSection.lahiriAyanamshaDeg}°
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">राटा डाई</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    {detailData.epochAndAstronomicalSection.rataDie}
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">जूलियन दिन</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    {detailData.epochAndAstronomicalSection.julianDay}
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">संशोधित जूलियन</span>
                  <span className="font-extrabold tabular-nums text-[#111827]">
                    {detailData.epochAndAstronomicalSection.modifiedJulianDay} दिन
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">जूलियन दिनाङ्क</span>
                  <span className="font-extrabold text-[#111827]">
                    {detailData.epochAndAstronomicalSection.julianCalendarDateHindi}
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">राष्ट्रीय नागरिक</span>
                  <span className="font-extrabold text-[#111827]">
                    🇮🇳 {detailData.epochAndAstronomicalSection.nationalCivilSakaDateHindi}
                  </span>
                </div>
                <div className="bg-[#FDF6E2] py-1.5 px-2.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">राष्ट्रीय निरयण</span>
                  <span className="font-extrabold text-[#111827]">
                    🇮🇳 {detailData.epochAndAstronomicalSection.nationalNirayanaSakaDateHindi}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION F2: सूर्योदय कालीन नवग्रह स्पष्ट स्थिति (Detailed Planetary Ephemeris Table) */}
          <div
            data-testid="detail-section-planetary-ephemeris"
            className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
          >
            <button
              type="button"
              onClick={() => toggleSectionCollapse('graha')}
              className="w-full bg-[#F5DE93] px-2.5 py-1.5 flex items-center justify-between text-left border-b border-[#D4B872] cursor-pointer"
            >
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                सूर्योदय कालीन नवग्रह स्पष्ट स्थिति (निरयण)
              </h3>
              {collapsedSections['graha'] ? (
                <ChevronDown className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#991B1B]" />
              )}
            </button>

            {!collapsedSections['graha'] && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px] sm:text-[13px]">
                  <thead>
                    <tr className="bg-[#FBF0C9] border-b border-[#D4B872] text-[#991B1B] font-extrabold">
                      <th className="py-1.5 px-2.5">ग्रह</th>
                      <th className="py-1.5 px-2.5">राशि</th>
                      <th className="py-1.5 px-2.5">अंश-कला-विकला</th>
                      <th className="py-1.5 px-2.5">नक्षत्र (चरण)</th>
                      <th className="py-1.5 px-2.5">गति / स्थिति</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4B872]/50">
                    {detailData.epochAndAstronomicalSection.planets.map(p => (
                      <tr key={p.id} className="hover:bg-[#FBF0C9]/50">
                        <td className="py-1.5 px-2.5 font-extrabold text-[#1C1917]">
                          {p.hindiName}
                        </td>
                        <td className="py-1.5 px-2.5 font-extrabold text-[#78350F]">
                          {p.signHindiName}
                        </td>
                        <td className="py-1.5 px-2.5 font-extrabold tabular-nums text-[#111827]">
                          {p.degFormatted}
                        </td>
                        <td className="py-1.5 px-2.5 font-bold text-[#1C1917]">
                          {p.nakshatraHindiName} ({p.pada})
                        </td>
                        <td className="py-1.5 px-2.5 font-bold text-[#57534E]">
                          {p.isRetrograde ? 'वक्री' : 'मार्गी'}
                          {p.isCombust ? ' • अस्त' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-2.5 py-1.5 bg-[#FBF0C9] border-t border-[#D4B872] flex items-center justify-between text-[11px] font-bold text-[#57534E]">
                  <span>
                    गणना पद्धति: JPL DE405 / VSOP87 • लाहिड़ी चित्रापक्ष अयनांश
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(prev => !prev)}
                    className="text-[#0F766E] font-extrabold underline cursor-pointer"
                  >
                    {showSettingsModal ? 'मानक छिपाएँ' : 'खगोलीय मानक'}
                  </button>
                </div>
                {showSettingsModal && (
                  <div className="p-2 bg-white text-[11px] text-[#44403C] space-y-1">
                    <p>
                      • स्थानीय अक्षांश: {selectedCity.latitude.toFixed(4)}° N, देशान्तर:{' '}
                      {selectedCity.longitude.toFixed(4)}° E, समय-क्षेत्र: UTC
                      {formatTimezoneOffset(selectedCity.timezone)} ({selectedCity.timezoneId || 'IST'})
                    </p>
                    <p>
                      • सूर्योदय एवं सूर्यास्त में वायुमंडलीय अपवर्तन (Atmospheric Refraction) समायोजित है।
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SECTION D4: दैनिक मुहूर्त (चन्द्रबलम, ताराबलम, चौघड़िया, लग्न सारणी) */}
          <div
            data-testid="detail-section-daily-muhurat"
            className="rounded-xl overflow-hidden border border-[#D4B872] bg-[#FDF6E2] shadow-2xs"
          >
            <div className="bg-[#F5DE93] px-2.5 py-1.5 border-b border-[#D4B872]">
              <h3 className="text-[14px] sm:text-[15px] font-extrabold text-[#991B1B]">
                दैनिक मुहूर्त (चन्द्रबलम, ताराबलम, चौघड़िया एवं लग्न)
              </h3>
            </div>

            <div className="divide-y divide-[#D4B872]/60 text-[12px] sm:text-[13px]">
              {/* चन्द्रबलम */}
              <div className="py-1.5 px-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#991B1B]">चन्द्रबलम</span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDailyMuhuratDrawer(prev =>
                        prev === 'chandrabala' ? 'none' : 'chandrabala'
                      )
                    }
                    className="font-extrabold text-[#111827] hover:text-[#991B1B] underline cursor-pointer text-right"
                  >
                    चन्द्रबलम जायें ({detailData.dailyMuhuratPanels.goodChandrabalaRashis.length} शुभ राशियाँ:{' '}
                    {detailData.dailyMuhuratPanels.goodChandrabalaRashis.slice(0, 4).join(', ')}...)
                  </button>
                </div>
                {activeDailyMuhuratDrawer === 'chandrabala' && (
                  <div className="mt-1.5 p-2 rounded bg-white/90 border border-[#D4B872] text-[12px] font-bold text-[#065F46]">
                    आज के शुभ चन्द्रबल राशियाँ (१, ३, ६, ७, १०, ११वें भाव):{' '}
                    <strong>{detailData.dailyMuhuratPanels.goodChandrabalaRashis.join(', ')}</strong>
                  </div>
                )}
              </div>

              {/* ताराबलम */}
              <div className="py-1.5 px-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#991B1B]">ताराबलम</span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDailyMuhuratDrawer(prev =>
                        prev === 'tarabala' ? 'none' : 'tarabala'
                      )
                    }
                    className="font-extrabold text-[#111827] hover:text-[#991B1B] underline cursor-pointer text-right"
                  >
                    ताराबलम जायें ({detailData.dailyMuhuratPanels.goodTarabalaNakshatras.length} शुभ नक्षत्र)
                  </button>
                </div>
                {activeDailyMuhuratDrawer === 'tarabala' && (
                  <div className="mt-1.5 p-2 rounded bg-white/90 border border-[#D4B872] text-[12px] font-bold text-[#065F46]">
                    आज के शुभ ताराबल नक्षत्र (सम्पत, क्षेम, साधना, मित्र, परम मित्र):{' '}
                    <strong>{detailData.dailyMuhuratPanels.goodTarabalaNakshatras.join(', ')}</strong>
                  </div>
                )}
              </div>

              {/* चौघड़िया */}
              <div className="py-1.5 px-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">चौघड़िया</span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDailyMuhuratDrawer(prev =>
                        prev === 'choghadiya' ? 'none' : 'choghadiya'
                      )
                    }
                    className="font-extrabold text-[#111827] hover:text-[#991B1B] underline cursor-pointer"
                  >
                    चौघड़िया जायें (दिन एवं रात्रि के १६ चौघड़िया)
                  </button>
                </div>
                {activeDailyMuhuratDrawer === 'choghadiya' && (
                  <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="rounded border border-[#D4B872] bg-white/90 p-2">
                      <div className="font-extrabold text-[#991B1B] mb-1">☀️ दिन का चौघड़िया</div>
                      {detailData.dailyMuhuratPanels.dayChoghadiya.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between py-0.5 text-[11px] border-b border-[#E2ECE8] last:border-0"
                        >
                          <span
                            className={`font-extrabold ${
                              c.nature === 'Auspicious'
                                ? 'text-emerald-700'
                                : c.nature === 'Inauspicious'
                                  ? 'text-rose-700'
                                  : 'text-amber-800'
                            }`}
                          >
                            {c.hindiName} ({c.natureHindi})
                          </span>
                          <span className="font-extrabold tabular-nums text-[#111827]">
                            {c.startTime} – {c.endTime}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded border border-[#D4B872] bg-white/90 p-2">
                      <div className="font-extrabold text-[#1E3A8A] mb-1">🌙 रात्रि का चौघड़िया</div>
                      {detailData.dailyMuhuratPanels.nightChoghadiya.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between py-0.5 text-[11px] border-b border-[#E2ECE8] last:border-0"
                        >
                          <span
                            className={`font-extrabold ${
                              c.nature === 'Auspicious'
                                ? 'text-emerald-700'
                                : c.nature === 'Inauspicious'
                                  ? 'text-rose-700'
                                  : 'text-amber-800'
                            }`}
                          >
                            {c.hindiName} ({c.natureHindi})
                          </span>
                          <span className="font-extrabold tabular-nums text-[#111827]">
                            {c.startTime} – {c.endTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* लग्न */}
              <div className="py-1.5 px-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#991B1B]">लग्न</span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDailyMuhuratDrawer(prev => (prev === 'lagna' ? 'none' : 'lagna'))
                    }
                    className="font-extrabold text-[#111827] hover:text-[#991B1B] underline cursor-pointer"
                  >
                    लग्न जायें (दैनिक लग्न सारणी)
                  </button>
                </div>
                {activeDailyMuhuratDrawer === 'lagna' && (
                  <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-white/90 p-2 rounded border border-[#D4B872]">
                    {detailData.dailyMuhuratPanels.dailyLagnas.map((lg, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-2 py-1 rounded bg-[#FDF6E2] text-[11px]"
                      >
                        <span className="font-extrabold text-[#78350F]">{lg.rashiHindi}</span>
                        <span className="font-extrabold tabular-nums text-[#111827]">
                          {lg.startTime} से {lg.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Local Timezone Notice */}
            <div className="bg-[#FDF4DC] px-2.5 py-1.5 border-t border-[#D4B872] text-[11px] font-bold text-[#57534E]">
              🕒 पञ्चाङ्ग में दर्शाया गया समय <strong>{selectedCity.hindiName}</strong> का स्थानीय
              मानक समय (UTC{formatTimezoneOffset(selectedCity.timezone)}) है।
            </div>
          </div>
            </div>
          </details>
        </div>
      )}

      {/* Recently Cached Panchangs Strip (Preserved for offline cache access) */}
      {!activeFestivalTarget && !isFinderOpen && recentCachedPanchangs.length > 0 && (
        <details
          data-testid="panchang-recent-cached-strip"
          className="dp-advanced-disclosure rounded-xl bg-white border border-[#E2ECE8] px-2.5 py-1.5 text-[12px]"
        >
          <summary className="cursor-pointer py-1 text-[13px] font-extrabold text-[#375C51]">हाल के पंचांग</summary>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
          {recentCachedPanchangs.slice(0, 6).map(item => (
            <button
              key={item.cacheKey}
              type="button"
              data-testid={`panchang-cached-chip-${item.dateStr}`}
              onClick={() => {
                selectDateAndSyncCalendar(item.dateStr, true);
                const matchedCity = OFFLINE_CITIES.find(
                  c =>
                    Math.abs(c.latitude - item.latitude) < 0.01 &&
                    Math.abs(c.longitude - item.longitude) < 0.01
                );
                if (matchedCity) {
                  setSelectedCity(matchedCity);
                  setActiveAppLocation(matchedCity);
                }
              }}
              className="shrink-0 px-2 py-0.5 rounded-lg border bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] text-[11px] font-bold cursor-pointer"
            >
              <span className="font-extrabold tabular-nums">{item.dateStr}</span>
              <span className="text-[#4A6B68] mx-1">·</span>
              <span>{(item.hindiLocationName || item.locationName).split(' ')[0]}</span>
            </button>
          ))}
          </div>
        </details>
      )}

      {/* Independent nested search screen. Result opens the EXISTING full Panchang detail. */}
      {!activeFestivalTarget && isFinderOpen && (
        <PanchangDateFinder
          city={selectedCity}
          currentCalendarYear={calendarYear}
          lunarMonthSystem={lunarMonthSystem}
          onChangeLocation={() => setIsLocationModalOpen(true)}
          onClose={() => setIsFinderOpen(false)}
          onOpenDailyPanchang={(match) => {
            setLunarMonthSystem(match.calendarProfile.lunarTradition);
            setSauraDayConvention(underlyingSolarConvention(match.calendarProfile.sankrantiDayRule));
            setFinderMatchedDay(match);
            setIsFinderOpen(false);
            selectDateAndSyncCalendar(match.isoDate, true);
          }}
        />
      )}

      {/* Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocationModalOpen}
        onOpenChange={setIsLocationModalOpen}
        pageTitle="दैनिक पंचांग का स्थान"
        selectedCity={selectedCity}
        onSelectCity={city => {
          recordRecentLocation(city);
          const updated = setDefaultLocation(city);
          setSelectedCity(updated);
        }}
        hideTrigger
        testIdPrefix="daily-panchang-birthplace"
      />
    </div>
  );
});
