import { OfflineUpdateNotice } from './components/OfflineUpdateNotice.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  Home,
  SlidersHorizontal,
  Settings,
  User,
  ShieldCheck,
  Database
} from 'lucide-react';
import { CustomizationProvider } from './context/CustomizationContext.tsx';
import { loadAppearance, applyAppearance } from './engine/appearancePreferences.ts';
import {
  getActiveUser,
  getEffectiveBrandingName,
  type UserProfile
} from './engine/authSystem.ts';
import { type CityLocation } from './engine/citiesData.ts';
import { type KundliPdfSourceDetails } from './engine/pdfGeneratorEngine.ts';
import {
  configureAndroidSystemBars,
  hideNativeSplashScreen,
  hideAndroidStartupStatusBar,
  registerAndroidBackButtonHandler,
  registerAndroidLifecycleHandlers,
  isNativeMobilePlatform,
  syncCriticalStorageToNativePreferences
} from './engine/capacitorBridge.ts';
import { initIndexedDbCache } from './engine/indexedDbCacheEngine.ts';
import { hydrateCalculationCacheFromIndexedDb, invalidateCalculationCache } from './engine/calculationCache.ts';
import { scheduleIdleStartup } from './engine/idleStartupScheduler.ts';
import { resetKundliViewForFreshEntry } from './engine/tabSessionStore.ts';
import { recordNavigationAfterPaint } from './engine/navigationMetrics.ts';

import { PersonalizedSplashScreen } from './components/PersonalizedSplashScreen.tsx';
import { GlobalAppWatermark } from './components/GlobalAppWatermark.tsx';
import { shouldAttemptBackgroundCloudResume, shouldInitializeBackgroundCloudSync } from './engine/backgroundCloudPolicy.ts';
import { OfficialBrandLogo } from './components/OfficialBrandLogo.tsx';
import { HomePageHub } from './components/HomePageHub.tsx';
const ToolsView = lazy(() => import('./components/ToolsView.tsx').then(module => ({ default: module.ToolsView })));
const ToolEmptyScreen = lazy(() => import('./components/ToolsView.tsx').then(module => ({ default: module.ToolEmptyScreen })));
const VimshottariToolView = lazy(() => import('./components/VimshottariToolView.tsx').then(module => ({ default: module.VimshottariToolView })));
const RashiNamaksharView = lazy(() => import('./components/RashiNamaksharView.tsx').then(module => ({ default: module.RashiNamaksharView })));
const KundliManagerView = lazy(() => import('./components/KundliManagerView.tsx').then(module => ({ default: module.KundliManagerView })));
const KundliMatchmakingView = lazy(() => import('./components/KundliMatchmakingView.tsx').then(module => ({ default: module.KundliMatchmakingView })));
const DailyPanchangView = lazy(() => import('./components/DailyPanchangView.tsx').then(module => ({ default: module.DailyPanchangView })));
const EclipseAdhikarView = lazy(() => import('./components/EclipseAdhikarView.tsx').then(module => ({ default: module.EclipseAdhikarView })));
const ShubhMuhuratViewer = lazy(() => import('./components/ShubhMuhuratViewer.tsx').then(module => ({ default: module.ShubhMuhuratViewer })));
const DishaYantraView = lazy(() => import('./components/DishaYantraView.tsx').then(module => ({ default: module.DishaYantraView })));
const SankalpViewer = lazy(() => import('./components/SankalpViewer.tsx').then(module => ({ default: module.SankalpViewer })));
const SanatanPostStudio = lazy(() => import('./components/SanatanPostStudio.tsx').then(module => ({ default: module.SanatanPostStudio })));
const VedicCosmicTimeView = lazy(() => import('./components/VedicCosmicTimeView.tsx').then(module => ({ default: module.VedicCosmicTimeView })));
const PrashnaViewer = lazy(() => import('./components/PrashnaViewer.tsx').then(module => ({ default: module.PrashnaViewer })));
const BTRViewer = lazy(() => import('./components/BTRViewer.tsx').then(module => ({ default: module.BTRViewer })));
const AdminPDFStudio = lazy(() => import('./components/AdminPDFStudio.tsx').then(module => ({ default: module.AdminPDFStudio })));
const AppCustomizationStudio = lazy(() => import('./components/AppCustomizationStudio.tsx').then(module => ({ default: module.AppCustomizationStudio })));
const BackupRestoreCenter = lazy(() => import('./components/BackupRestoreCenter.tsx').then(module => ({ default: module.BackupRestoreCenter })));
const BhriguNandiNadiView = lazy(() => import('./components/BhriguNandiNadiView.tsx').then(module => ({ default: module.BhriguNandiNadiView })));
const AdvancedNumerologyView = lazy(() => import('./components/AdvancedNumerologyView.tsx').then(module => ({ default: module.AdvancedNumerologyView })));
const PerformanceDiagnosticsView = lazy(() => import('./components/PerformanceDiagnosticsView.tsx').then(module => ({ default: module.PerformanceDiagnosticsView })));
const OmniEngineSynthesisView = lazy(() => import('./components/OmniEngineSynthesisView.tsx').then(module => ({ default: module.OmniEngineSynthesisView })));
const SpecialChakraView = lazy(() => import('./components/SpecialChakraView.tsx').then(module => ({ default: module.SpecialChakraView })));
const AuthProfileModal = lazy(() => import('./components/AuthProfileModal.tsx').then(module => ({ default: module.AuthProfileModal })));
import { AuditReportModal } from './components/AuditReportModal.tsx';
import { BottomNavigationBar, type BottomNavTabId } from './components/BottomNavigationBar.tsx';
import { ScreenExportMenu, MATCHING_RESULT_VISIBILITY_EVENT } from './components/ScreenExportMenu.tsx';
import { allowsChartExportMenu, resolveRestrictedScreen, hideInlinePdfAndAiExportActions } from './engine/exportMenuPolicy.ts';

export type AppScreenId =
  | 'home'
  | 'kundli'
  | 'matching'
  | 'panchang'
  | 'eclipse'
  | 'muhurat'
  | 'disha'
  | 'sankalp'
  | 'post-studio'
  | 'tools'
  | 'tools-nakshatra-sarani'
  | 'tools-gandmool-nakshatra'
  | 'tools-rashi-namakshar'
  | 'tools-griha-kalash-vastu-nakshatra'
  | 'tools-vimshottar-dasha'
  | 'cosmic-time'
  | 'prashna'
  | 'btr'
  | 'pdf'
  | 'customize'
  | 'backup'
  | 'bnn'
  | 'numerology'
  | 'performance'
  | 'omni-engine'
  | 'special-chakra';

const SCREEN_TITLES_HINDI: Record<string, string> = {
  home: 'ज्योतिषाचार्य गणेश बहुगुणा',
  kundli: 'कुंडली एवं षोडशवर्ग',
  matching: 'कुंडली मिलान (अष्टकूट 36 गुण)',
  panchang: 'दैनिक पंचांग एवं हिन्दू कैलेंडर',
  eclipse: 'खगोल एवं पंचांग → ग्रहण अधिकार',
  muhurat: 'शुभ मुहूर्त विचार',
  disha: 'दिशा यंत्र एवं वास्तु चक्र',
  sankalp: 'वैदिक संकल्प मंत्र',
  'post-studio': 'भक्ति एवं ज्योतिष पोस्ट स्टूडियो',
  tools: 'टूल',
  'tools-nakshatra-sarani': 'नक्षत्र सारणी',
  'tools-gandmool-nakshatra': 'गंडमूल नक्षत्र',
  'tools-rashi-namakshar': 'राशिनामक्षर',
  'tools-griha-kalash-vastu-nakshatra': 'गृह कलश वास्तु नक्षत्र',
  'tools-vimshottar-dasha': 'विंशोत्तरी दशा',
  'cosmic-time': 'वैदिक काल-गणना',
  prashna: 'प्रश्न कुण्डली',
  btr: 'जन्म समय शोधन (BTR)',
  pdf: 'पत्रिका मुद्रण (PDF Studio)',
  customize: 'ऐप कस्टमाइज करें',
  backup: 'Backup एवं क्लाउड सिंक',
  bnn: 'भृगु नन्दी नाड़ी (BNN)',
  numerology: 'एडवांस अंक ज्योतिष',
  performance: 'प्रदर्शन जाँच',
  'omni-engine': 'सर्व-इंजन महा-संश्लेषण',
  'special-chakra': 'विशेष चक्र विश्लेषण',
};

type PdfTargetDetails = KundliPdfSourceDetails;

function AppShell() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [currentScreen, setCurrentScreen] = useState<string>(() => { const id = window.location.hash.slice(1); return resolveRestrictedScreen(id, SCREEN_TITLES_HINDI); });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getActiveUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState<boolean>(false);
  const [isHomeSettingOpen, setIsHomeSettingOpen] = useState<boolean>(false);
  const [isFullscreenCompass, setIsFullscreenCompass] = useState<boolean>(false);
  const [isMatchingResultOverlayOpen, setIsMatchingResultOverlayOpen] = useState(false);
  const [pdfTargetDetails, setPdfTargetDetails] = useState<PdfTargetDetails | null>(null);
  const [kundliPdfPreviewOpen, setKundliPdfPreviewOpen] = useState(false);
  const [kundliPdfRequest, setKundliPdfRequest] = useState<18 | 46>(18);
  const [kundliFreshEntryRevision, setKundliFreshEntryRevision] = useState(0);

  // A newly verified login, logout, or account switch must refresh mounted
  // Kundli/PDF preferences even though same-tab localStorage has no storage event.
  useEffect(() => {
    window.dispatchEvent(new Event('jgb:extra-body-owner-changed'));
    window.dispatchEvent(new Event('jgb:lagna-extras-changed'));
  }, [currentUser?.id]);


  useEffect(() => {
    applyAppearance(loadAppearance());
    // Offline storage persists across sessions. Rehydrating hundreds of cached
    // calculations is non-critical at first paint, so yield to user interaction.
    // Kundli/Panchang screens can still initialize their own cache on demand.
    const cancelCacheWarmup = scheduleIdleStartup(() => {
      void initIndexedDbCache().then(() => hydrateCalculationCacheFromIndexedDb())
        .catch(error => console.warn('Offline cache initialization failed', error));
    });
    // Keep OS status icons out of the startup artwork; restore them once home opens.
    void hideAndroidStartupStatusBar();
    void hideNativeSplashScreen(0);

    // Cloud auth is optional and large (~500 KiB of Firebase SDK). Subscribe
    // after the offline shell is ready so it cannot delay first paint.
    // This preserves background cloud sync for returning signed-in users.
    let cancelled = false;
    let unsubCloud: (() => void) | undefined;
    let cloudImportStarted = false;
    const startCloudWhenOnline = () => {
      // A fully offline launch must not start optional Firebase networking.
      // Returning signed-in cloud users reconnect when the browser comes online.
      if (!shouldInitializeBackgroundCloudSync(navigator.onLine !== false, cloudImportStarted, cancelled)) return;
      // A confirmed signed-out cloud account needs no background Firebase download.
      // Unknown (pre-upgrade) state still loads once to preserve returning users.
      if (!shouldAttemptBackgroundCloudResume()) return;
      cloudImportStarted = true;
      void import('./engine/cloudSyncEngine.ts').then(({ subscribeToCloudSyncState }) => {
        if (cancelled) return;
        unsubCloud = subscribeToCloudSyncState(() => setCurrentUser(getActiveUser()));
      }).catch(() => {
        cloudImportStarted = false;
        // Do not print SDK errors that can include personal account details.
        if (!cancelled) console.warn('Optional cloud sync is unavailable');
      });
    };
    const cloudInitTimer = window.setTimeout(startCloudWhenOnline, 1200);
    window.addEventListener('online', startCloudWhenOnline);
    const unsubLifecycle = registerAndroidLifecycleHandlers({
      onResume: () => {
        setCurrentUser(getActiveUser());
      }
    });

    // Save native copies soon after real Kundli edits; relying on pause alone
    // loses recent records if Android kills the WebView without a pause event.
    let backupTimer: number | undefined;
    let startupBackupTimer: number | undefined;
    const queueNativeBackup = () => {
      if (!isNativeMobilePlatform()) return;
      window.clearTimeout(backupTimer);
      backupTimer = window.setTimeout(() => {
        void syncCriticalStorageToNativePreferences().catch(() => {});
      }, 450);
    };
    if (isNativeMobilePlatform()) {
      window.addEventListener('jyotish_kundlis_updated', queueNativeBackup);
      startupBackupTimer = window.setTimeout(queueNativeBackup, 1500);
    }

    return () => {
      cancelCacheWarmup();
      cancelled = true;
      window.clearTimeout(cloudInitTimer);
      window.removeEventListener('online', startCloudWhenOnline);
      window.clearTimeout(startupBackupTimer);
      window.clearTimeout(backupTimer);
      window.removeEventListener('jyotish_kundlis_updated', queueNativeBackup);
      unsubCloud?.();
      unsubLifecycle();
    };
  }, []);

  useEffect(() => {
    const handleCompassFullscreen = (e: Event) => {
      const custom = e as CustomEvent<{ active?: boolean }>;
      setIsFullscreenCompass(Boolean(custom.detail?.active));
    };
    window.addEventListener('jyotish_fullscreen_compass_change', handleCompassFullscreen);
    return () => window.removeEventListener('jyotish_fullscreen_compass_change', handleCompassFullscreen);
  }, []);

  const navigateToScreen = useCallback((screenId: string, pushHistory = true) => {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (screenId === 'audit') {
      setIsAuditModalOpen(true);
      return;
    }
    // Old bookmarks must not reopen previously removed prediction engines.
    const destination = resolveRestrictedScreen(screenId, SCREEN_TITLES_HINDI);
    setKundliPdfPreviewOpen(false);
    setCurrentScreen(destination);
    if (pushHistory && typeof window !== 'undefined' && window.history) {
      const hash = destination === 'home' ? '#home' : `#${destination}`;
      if (window.location.hash !== hash) window.history.pushState({ screen: destination }, '', hash);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    recordNavigationAfterPaint(destination, t0);
  }, []);

  // The existing Settings directory is a single, searchable full-screen view.
  // Reuse it from Home and every inner screen without duplicating its state.
  const openMainSettings = useCallback(() => {
    if (typeof window === 'undefined') return;
    setCurrentScreen('home');
    if (window.location.hash !== '#setting') {
      window.history.pushState({ screen: 'home', view: 'setting-fullscreen' }, '', '#setting');
    }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);

  const openFreshKundli = useCallback(() => {
    // A deliberate click on Kundli starts at its primary D1 view and recomputes
    // results. Do not remove the birth details or saved Kundli records.
    setKundliPdfPreviewOpen(false);
    resetKundliViewForFreshEntry();
    invalidateCalculationCache('all');
    setKundliFreshEntryRevision(revision => revision + 1);
    navigateToScreen('kundli');
  }, [navigateToScreen]);

  const handleHeaderBack = useCallback(() => {
    if (currentScreen === 'kundli' && kundliPdfPreviewOpen) {
      setKundliPdfPreviewOpen(false);
      return;
    }
    if (currentScreen === 'kundli' && typeof window !== 'undefined') {
      const ev = new CustomEvent('jyotish_kundli_back', { cancelable: true });
      const notCancelled = window.dispatchEvent(ev);
      if (!notCancelled) {
        return;
      }
    }
    if (currentScreen === 'panchang' && typeof window !== 'undefined') {
      const ev = new CustomEvent('jyotish_panchang_back', { cancelable: true });
      const notCancelled = window.dispatchEvent(ev);
      if (!notCancelled) {
        return;
      }
    }
    // Nested Vimshottari tabs consume Android system Back before leaving Tools.
    if (currentScreen === 'tools-vimshottar-dasha' && typeof window !== 'undefined') {
      const notCancelled = window.dispatchEvent(new Event('jyotish_vimshottari_back', { cancelable: true }));
      if (!notCancelled) return;
    }
    // No visible Back arrow: Android system Back returns a tool detail to its Tools list.
    if (currentScreen.startsWith('tools-')) {
      navigateToScreen('tools');
      return;
    }
    navigateToScreen('home');
  }, [currentScreen, kundliPdfPreviewOpen, navigateToScreen]);

  useEffect(() => {
    const handlePopState = () => {
      if (isAuditModalOpen) {
        setIsAuditModalOpen(false);
      }
      if (isAuthModalOpen) {
        setIsAuthModalOpen(false);
      }
      // A browser Back/Forward event changes the URL even when a modal was
      // open. Keep the visible screen in sync with that new URL.
      const hash = window.location.hash.slice(1);
      setCurrentScreen(resolveRestrictedScreen(hash, SCREEN_TITLES_HINDI));
      setKundliPdfPreviewOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => { window.removeEventListener('popstate', handlePopState); window.removeEventListener('hashchange', handlePopState); };
  }, [isAuditModalOpen, isAuthModalOpen]);

  useEffect(() => {
    return registerAndroidBackButtonHandler(() => ({
      currentScreen,
      isModalOpen: isAuthModalOpen || isAuditModalOpen || isHomeSettingOpen,
      closeModal: () => {
        if (isAuditModalOpen) setIsAuditModalOpen(false);
        else if (isAuthModalOpen) setIsAuthModalOpen(false);
        else if (isHomeSettingOpen) window.dispatchEvent(new Event('jyotish_home_setting_back'));
      },
      navigateTo: (scr: string) => navigateToScreen(scr),
      navigateBack: () => handleHeaderBack()
    }));
  }, [currentScreen, isAuthModalOpen, isAuditModalOpen, isHomeSettingOpen, navigateToScreen, handleHeaderBack]);

  // One UI policy protects legacy nested modules as well as future lazy screens.
  // It never touches the approved header menu (outside <main>).
  useEffect(() => {
    const root = document.getElementById('main-content');
    if (!root) return;
    return hideInlinePdfAndAiExportActions(root);
  }, [currentScreen, kundliPdfPreviewOpen]);

  // The result overlay has its own accessible export menu. Do not keep a
  // second, hidden-but-mounted matching menu in the app header.
  useEffect(() => {
    const onVisibility = (event: Event) => {
      const custom = event as CustomEvent<{ open?: boolean }>;
      setIsMatchingResultOverlayOpen(custom.detail?.open === true);
    };
    window.addEventListener(MATCHING_RESULT_VISIBILITY_EVENT, onVisibility);
    return () => window.removeEventListener(MATCHING_RESULT_VISIBILITY_EVENT, onVisibility);
  }, []);
  useEffect(() => {
    if (currentScreen !== 'matching') setIsMatchingResultOverlayOpen(false);
  }, [currentScreen]);

  const displayName = getEffectiveBrandingName(currentUser);

  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
    // Phase 414 safe-area behavior resumes before the interactive dashboard.
    void configureAndroidSystemBars('default');
  }, []);

  // Do not mount the page watermark, home content, header, or bottom navigation
  // under the splash. The launch screen has exactly one visible element: logo.
  if (showSplash) {
    return <PersonalizedSplashScreen onFinish={handleFinishSplash} minDurationMs={1000} />;
  }

  return (
    <div data-testid="app-readable-shell" className="app-readable-shell app-watermark-open-layout min-h-[100dvh] isolate bg-[#F6FBF9] text-[#163B39] flex flex-col font-devanagari relative overflow-x-hidden">
      <a href="#main-content" className="skip-link" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>मुख्य सामग्री पर जाएँ</a>
      {/* One page-level watermark: behind content and never intercepting touches. */}
      {/* Announce route changes to assistive technology without stealing focus
          from a form field or interrupting a keyboard user. */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="app-route-announcement">
        {(SCREEN_TITLES_HINDI[currentScreen] || 'ज्योतिषाचार्य गणेश बहुगुणा') + ' स्क्रीन खुली'}
      </div>
      <GlobalAppWatermark />
      <OfflineUpdateNotice />

      {/* Readable, content-sized header: logo and Devanagari matras never clip. */}
      {!isFullscreenCompass && currentScreen !== 'disha' && (
        <header
          data-testid="app-main-header"
          data-current-screen={currentScreen}
          className="sticky top-0 z-[70] bg-white/95 backdrop-blur-xs border-b border-[#E2ECE8] shadow-2xs min-h-[72px] py-2 flex items-center shrink-0"
        >
          <div className="w-full max-w-5xl mx-auto px-2 sm:px-4 flex items-center justify-between gap-2.5 min-w-0">
            {/* Left: Brand Logo on Home, title on sub-screens; system Back is independent. */}
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              {currentScreen === 'home' ? (
                <OfficialBrandLogo
                  variant="header"
                  onClick={() => navigateToScreen('home')}
                />
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  
                  {/* On narrow phones keep the full Hindi screen title readable.
                      Home remains available via bottom navigation and Back. */}
                  <span className="hidden sm:inline-flex shrink-0">
                    <OfficialBrandLogo
                      variant="emblem"
                      onClick={() => navigateToScreen('home')}
                      className="shrink-0"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-[15px] sm:text-lg font-extrabold text-[#163B39] leading-[1.35] line-clamp-2 break-words">
                      {SCREEN_TITLES_HINDI[currentScreen] || 'ज्योतिषाचार्य गणेश बहुगुणा'}
                    </h1>
                    <p className="text-[10px] text-[#4A6B68] font-bold truncate hidden sm:block">
                      {displayName}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Home already has exactly one Customize/Backup entry in Setting.
                On larger inner screens they remain optional quick actions. */}
            <div className="flex items-center gap-1.5 shrink-0">
              {allowsChartExportMenu(currentScreen) && !(currentScreen === 'matching' && isMatchingResultOverlayOpen) && (
                <ScreenExportMenu screen={currentScreen as 'kundli' | 'matching'} />
              )}
              <button type="button" data-testid="app-header-main-settings-btn"
                aria-label="मेन सेटिंग्स खोलें" title="मेन सेटिंग्स एवं सभी टूल्स"
                onClick={openMainSettings}
                className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border"
                style={{ color: 'var(--appearance-accent)', borderColor: 'var(--appearance-border)', background: 'transparent' }}>
                <Settings className="w-5 h-5" />
              </button>
              {currentScreen !== 'home' && (
                <button
                  type="button"
                  data-testid="app-header-home-btn"
                  onClick={() => navigateToScreen('home')}
                  title="मुख्य पटल (Home)"
                    className="hidden sm:flex w-11 h-11 rounded-xl bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 border border-[#E2ECE8] text-[#0F766E] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Home className="w-5 h-5" />
                </button>
              )}

              {currentScreen !== 'home' && <button
                type="button"
                data-testid="app-header-customize-btn" aria-label="ऐप कस्टमाइज करें"
                onClick={() => navigateToScreen('customize')}
                title="ऐप कस्टमाइज करें"
                className={`hidden md:flex min-h-11 px-2.5 rounded-xl border text-[11px] font-extrabold items-center gap-1 transition-colors cursor-pointer ${
                  currentScreen === 'customize'
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F0FDFA] hover:bg-[#CCFBF1]/60 text-[#0F766E] border-[#CCFBF1]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">ऐप कस्टमाइज करें</span>
              </button>}

              {currentScreen !== 'home' && <button
                type="button"
                data-testid="app-header-backup-btn" aria-label="बैकअप"
                onClick={() => navigateToScreen('backup')}
                title="Backup एवं क्लाउड सिंक"
                className={`hidden md:flex w-11 h-11 rounded-xl border items-center justify-center transition-colors cursor-pointer ${
                  currentScreen === 'backup'
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#0F766E] border-[#E2ECE8]'
                }`}
              >
                <Database className="w-4 h-4" />
              </button>}

              <button
                type="button"
                data-testid="app-header-profile-btn" aria-label="प्रोफाइल"
                onClick={() => setIsAuthModalOpen(true)}
                title="प्रोफाइल एवं ब्रांडिंग सेटिंग्स"
                className="h-11 min-w-11 pl-1.5 pr-2 sm:pr-2.5 rounded-xl bg-[#FAF6EC] hover:bg-[#F3EAD3] border border-[#C69C45]/50 text-[#163B39] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-[#0F766E] text-white flex items-center justify-center text-[12px] font-extrabold overflow-hidden shrink-0">
                  {currentUser?.photoUrl ? (
                    <img
                      src={currentUser.photoUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    currentUser?.loginName?.[0]?.toUpperCase() || <User className="w-3.5 h-3.5" />
                  )}
                </div>
                <span className="text-[11px] font-extrabold text-[#163B39] max-w-[92px] sm:max-w-[140px] truncate hidden sm:inline">
                  {currentUser ? currentUser.loginName : 'प्रोफाइल'}
                </span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Container */}
      <main id="main-content" tabIndex={-1} data-app-screen={currentScreen}
        className={`flex-1 w-full mx-auto relative z-10 pb-20 sm:pb-22 ${
          currentScreen === 'kundli'
            ? 'px-[6px] sm:px-2 py-1.5 max-w-5xl'
            : currentScreen === 'panchang'
              ? 'px-0 sm:px-2 py-1.5 max-w-5xl'
              : 'px-3 sm:px-4 py-3 max-w-5xl'
        }`}
      >
        <AppErrorBoundary key={currentScreen === 'kundli' ? `kundli-${kundliFreshEntryRevision}` : currentScreen} onHome={() => navigateToScreen('home')}>
        <Suspense fallback={<div role="status" className="p-6 text-center">स्क्रीन तैयार हो रही है…</div>}>
        {currentScreen === 'home' && (
          <HomePageHub
            onSelectModule={(modId) => modId === 'kundli' ? openFreshKundli() : navigateToScreen(modId)}
            onOpenAudit={() => setIsAuditModalOpen(true)}
            onOpenBTR={() => navigateToScreen('btr')}
            onOpenPostStudio={() => navigateToScreen('post-studio')}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onOpenCustomize={() => navigateToScreen('customize')}
            onOpenBackup={() => navigateToScreen('backup')}
            onSettingOpenChange={setIsHomeSettingOpen}
          />
        )}

        {currentScreen === 'kundli' && !kundliPdfPreviewOpen && (
          <KundliManagerView
            key={`${currentUser?.id ?? 'guest_local'}:${kundliFreshEntryRevision}`}
            onBack={handleHeaderBack}
            onOpenBackup={() => navigateToScreen('backup')}
            onOpenPDF={(details, pageCount = 18) => {
              if (!details) return; // Never generate from demo or stale personal data.
              setPdfTargetDetails(details);
              setKundliPdfRequest(pageCount);
              setKundliPdfPreviewOpen(true);
            }}
          />
        )}

        {currentScreen === 'kundli' && kundliPdfPreviewOpen && pdfTargetDetails && (
          <AdminPDFStudio
            key={`${pdfTargetDetails.birthDate}:${pdfTargetDetails.birthTime}:${kundliPdfRequest}`}
            onBack={() => setKundliPdfPreviewOpen(false)}
            personName={pdfTargetDetails.personName}
            birthDate={pdfTargetDetails.birthDate}
            birthTime={pdfTargetDetails.birthTime}
            city={pdfTargetDetails.city}
            cityName={pdfTargetDetails.city?.hindiName || pdfTargetDetails.city?.name}
            ayanamsha={pdfTargetDetails.ayanamsha}
            gender={pdfTargetDetails.gender}
            calculationOptions={pdfTargetDetails.calculationOptions}
            precalculatedReport={pdfTargetDetails.precalculatedReport}
            menuOnly={true}
            requestedPages={kundliPdfRequest}
          />
        )}

        {currentScreen === 'matching' && (
          <KundliMatchmakingView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'panchang' && (
          <DailyPanchangView
            onBack={handleHeaderBack}
            onOpenCosmicTime={() => navigateToScreen('cosmic-time')}
          />
        )}

        {currentScreen === 'eclipse' && (
          <EclipseAdhikarView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'muhurat' && (
          <ShubhMuhuratViewer onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'disha' && (
          <DishaYantraView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'sankalp' && (
          <SankalpViewer key={currentUser?.id ?? 'guest_local'} onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'tools' && (
          <ToolsView onOpenTool={navigateToScreen} />
        )}

        {currentScreen === 'tools-rashi-namakshar' && (
          <RashiNamaksharView />
        )}

        {currentScreen === 'tools-vimshottar-dasha' && <VimshottariToolView />}

        {currentScreen.startsWith('tools-') && currentScreen !== 'tools-rashi-namakshar' && currentScreen !== 'tools-vimshottar-dasha' && (
          <ToolEmptyScreen title={SCREEN_TITLES_HINDI[currentScreen]} />
        )}

        {currentScreen === 'post-studio' && (
          <SanatanPostStudio
            onBack={() => navigateToScreen('home')}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        )}

        {currentScreen === 'cosmic-time' && (
          <VedicCosmicTimeView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'prashna' && (
          <PrashnaViewer onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'btr' && (
          <BTRViewer onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'customize' && (
          <AppCustomizationStudio
            onBack={openMainSettings}
            onNavigateToScreen={(scr) => scr === 'settings' ? openMainSettings() : scr === 'kundli' ? openFreshKundli() : navigateToScreen(scr)}
          />
        )}

        {currentScreen === 'backup' && (
          <BackupRestoreCenter onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'bnn' && (
          <BhriguNandiNadiView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'numerology' && (
          <AdvancedNumerologyView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'performance' && (
          <PerformanceDiagnosticsView onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'omni-engine' && (
          <OmniEngineSynthesisView key={currentUser?.id ?? 'guest_local'} onBack={() => navigateToScreen('home')} />
        )}

        {currentScreen === 'special-chakra' && (
          <SpecialChakraView key={currentUser?.id ?? 'guest_local'} onBack={() => navigateToScreen('home')} onOpenKundli={openFreshKundli} />
        )}

        </Suspense>
        </AppErrorBoundary>
      </main>

      {/* Modals */}
      {isAuthModalOpen && <Suspense fallback={<div role="status" className="fixed inset-0 z-50 bg-white/90 p-6 text-center">प्रोफ़ाइल तैयार हो रही है…</div>}>
        <AuthProfileModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onUserChanged={(user) => setCurrentUser(user)}
        />
      </Suspense>}

      <AuditReportModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
      />

      {/* Fixed 5-Column Bottom Navigation Bar (होम, कुंडली मिलान, दैनिक पंचांग, दिशा यंत्र, संकल्प) */}
      {!isFullscreenCompass && (
        <BottomNavigationBar
          currentScreen={currentScreen}
          onNavigate={(scr: BottomNavTabId) => navigateToScreen(scr)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <CustomizationProvider>
      <AppShell />
    </CustomizationProvider>
  );
}
