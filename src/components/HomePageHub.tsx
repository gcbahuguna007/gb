/**
 * Professional Compact Mobile Home Screen Dashboard (स्थायी स्वच्छ मोबाइल डैशबोर्ड)
 * Clean, compact, premium Android dashboard.
 * 
 * Contains:
 * - Responsive 2-column grid of 8 primary cards in EXACT required order:
 *   1. कुंडली
 *   2. कुंडली मिलान
 *   3. दैनिक पंचांग
 *   4. शुभ मुहूर्त
 *   5. दिशा यंत्र
 *   6. संकल्प
 *   7. पोस्ट स्टूडियो
 *   8. टूल
 * - Each card displays ONLY: One professional icon + One clear Hindi module title
 * - No descriptions, subtitles, English translations, badges, or 'Open' labels
 * - Organized More/Tools section for advanced research features
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Users,
  Calendar,
  Sparkles,
  Compass,
  ScrollText,
  Image as ImageIcon,
  RotateCcw,
  FileCheck2,
  SlidersHorizontal,
  ChevronDown,
  Settings,
  Database,
  ChevronRight,
  Search,
  X,
  MapPin,
  MoonStar,
  Gauge,
  Layers3,
  Orbit,
  Wrench
} from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext.tsx';
import {
  resolveLayoutContainerClasses,
  sortItemsByCustomOrder
} from '../engine/customizationEngine.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation
} from '../engine/timezoneEngine.ts';
import { formatCityPlaceStateLine } from '../engine/smartLocationSearchEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { useFullscreenDialogFocus } from '../hooks/useFullscreenDialogFocus.ts';
import { MainSettingsAppearance } from './MainSettingsAppearance.tsx';
import { LagnaExtrasSettings, LagnaExtrasCalculationSettings } from './LagnaExtrasSettings.tsx';
import { CalculationCacheMaintenance } from './CalculationCacheMaintenance.tsx';
import { distinctHomeTools, groupHomeTools, matchesHomeToolSearch } from '../engine/homeDashboardEngine.ts';

interface Props {
  onSelectModule: (moduleId: string) => void;
  onOpenAudit: () => void;
  onOpenBTR: () => void;
  onOpenPostStudio?: () => void;
  onOpenAuthModal?: () => void;
  onOpenCustomize?: () => void;
  onOpenBackup?: () => void;
  onSettingOpenChange?: (isOpen: boolean) => void;
}

export const HomePageHub: React.FC<Props> = React.memo(({
  onSelectModule,
  onOpenAudit,
  onOpenBTR,
  onOpenPostStudio,
  onOpenCustomize,
  onOpenBackup,
  onSettingOpenChange
}) => {
  const { activeConfig } = useCustomization();
  const [isSettingOpen, setIsSettingOpen] = useState<boolean>(() => window.location.hash === '#setting');
  const [defaultLocation, setDefaultLocationState] = useState<CityLocation>(() => getDefaultLocation());
  const [isSettingLocationPickerOpen, setIsSettingLocationPickerOpen] = useState<boolean>(false);
  const [settingSearchQuery, setSettingSearchQuery] = useState<string>('');
  const [appearanceExpanded, setAppearanceExpanded] = useState(false);
  const [advancedExpanded, setAdvancedExpanded] = useState(false);
  const [expandedToolGroups, setExpandedToolGroups] = useState<Record<string, boolean>>({});
  const settingPanelRef = useRef<HTMLDivElement | null>(null);
  const settingDialogRef = useRef<HTMLDivElement | null>(null);
  const settingTriggerRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    setDefaultLocationState(getDefaultLocation());
    return subscribeToDefaultLocation((updatedCity) => {
      setDefaultLocationState(updatedCity);
    });
  }, []);

  const cardTokens = activeConfig.componentStyles.cards;
  const btnTokens = activeConfig.componentStyles.buttons;
  const spacingTokens = activeConfig.componentStyles.spacing;

  const handleOpenSettingFullScreen = () => {
    setIsSettingOpen(true);
    if (typeof window !== 'undefined' && window.history) {
      window.history.pushState({ screen: 'home', view: 'setting-fullscreen' }, '', '#setting');
    }
  };

  const handleCloseSettingFullScreen = () => {
    setIsSettingOpen(false);
    setIsSettingLocationPickerOpen(false);
    setAppearanceExpanded(false);
    setAdvancedExpanded(false);
    setExpandedToolGroups({});
    if (typeof window !== 'undefined' && window.location.hash === '#setting') {
      window.history.replaceState({ screen: 'home' }, '', '#home');
    }
    // Focus restoration is handled by the shared dialog hook.
  };

  const handleToggleSettingTab = () => {
    if (isSettingOpen) {
      handleCloseSettingFullScreen();
    } else {
      handleOpenSettingFullScreen();
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setIsSettingOpen(window.location.hash === '#setting');
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  useEffect(() => {
    onSettingOpenChange?.(isSettingOpen);
  }, [isSettingOpen, onSettingOpenChange]);

  useEffect(() => {
    const onAndroidClose = () => {
      // The place selector is a child overlay and should close before Setting.
      if (isSettingLocationPickerOpen) setIsSettingLocationPickerOpen(false);
      else if (isSettingOpen) handleCloseSettingFullScreen();
    };
    window.addEventListener('jyotish_home_setting_back', onAndroidClose);
    return () => window.removeEventListener('jyotish_home_setting_back', onAndroidClose);
  }, [isSettingOpen, isSettingLocationPickerOpen]);

  useFullscreenDialogFocus(isSettingOpen, settingDialogRef, handleCloseSettingFullScreen, settingTriggerRef);

  // Base 8 Primary Cards in Default Order:
  // 1. कुंडली
  // 2. कुंडली मिलान
  // 3. दैनिक पंचांग
  // 4. शुभ मुहूर्त
  // 5. दिशा यंत्र
  // 6. संकल्प
  // 7. पोस्ट स्टूडियो
  // 8. टूल
  const PRIMARY_MODULES = useMemo(
    () => [
      {
        id: 'kundli',
        title: 'कुंडली',
        icon: FileText,
        iconBg: 'bg-[#0F766E]/10',
        iconColor: 'text-[#0F766E]',
        onClick: () => onSelectModule('kundli')
      },
      {
        id: 'matching',
        title: 'कुंडली मिलान',
        icon: Users,
        iconBg: 'bg-[#C69C45]/15',
        iconColor: 'text-[#C69C45]',
        onClick: () => onSelectModule('matching')
      },
      {
        id: 'panchang',
        title: 'दैनिक पंचांग',
        icon: Calendar,
        iconBg: 'bg-[#0F766E]/10',
        iconColor: 'text-[#0F766E]',
        onClick: () => onSelectModule('panchang')
      },
      {
        id: 'muhurat',
        title: 'शुभ मुहूर्त',
        icon: Sparkles,
        iconBg: 'bg-[#C69C45]/15',
        iconColor: 'text-[#C69C45]',
        onClick: () => onSelectModule('muhurat')
      },
      {
        id: 'disha',
        title: 'दिशा यंत्र',
        icon: Compass,
        iconBg: 'bg-[#0F766E]/10',
        iconColor: 'text-[#0F766E]',
        onClick: () => {
          if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
            const DevOrient = window.DeviceOrientationEvent as unknown as {
              requestPermission?: () => Promise<'granted' | 'denied'>;
            };
            if (typeof DevOrient.requestPermission === 'function') {
              DevOrient.requestPermission().catch(() => {});
            }
          }
          onSelectModule('disha');
        }
      },
      {
        id: 'sankalp',
        title: 'संकल्प',
        icon: ScrollText,
        iconBg: 'bg-[#C69C45]/15',
        iconColor: 'text-[#C69C45]',
        onClick: () => onSelectModule('sankalp')
      },
      {
        id: 'post-studio',
        title: 'पोस्ट स्टूडियो',
        icon: ImageIcon,
        iconBg: 'bg-[#0F766E]/10',
        iconColor: 'text-[#0F766E]',
        onClick: () => (onOpenPostStudio ? onOpenPostStudio() : onSelectModule('post-studio'))
      },
      {
        id: 'tools',
        title: 'टूल',
        icon: Wrench,
        iconBg: 'bg-[#C69C45]/15',
        iconColor: 'text-[#8B651F]',
        onClick: () => onSelectModule('tools')
      }
    ],
    [onSelectModule, onOpenPostStudio]
  );

  // Tools inside the Home Screen "Setting" Tab (अतिरिक्त उपकरण):
  // Phase288: standalone PDF Studio was retired from Home Settings.
  // PDF Download/AI Copy remain in Kundli and Matching overflow menus.
  // Research tools (including Prashna), customization, audit and backup stay reachable.
  const SETTING_TOOLS = useMemo(
    () => [
      // Phase423: primary cards already appear on Home. Do not duplicate them here.
      {
        id: 'customize',
        title: 'ऐप कस्टमाइज करें',
        category: 'system' as const,
        desc: 'थीम, फॉन्ट, लेआउट व दृश्य नियंत्रण',
        searchAliases: 'customize theme font layout appearance setting',
        icon: SlidersHorizontal,
        onClick: () => (onOpenCustomize ? onOpenCustomize() : onSelectModule('customize'))
      },
      {
        id: 'btr',
        title: 'जन्म समय शोधन (BTR)',
        category: 'research' as const,
        desc: 'जन्म समय संशोधन का शोध एवं तुलनात्मक परीक्षण',
        searchAliases: 'btr birth time rectification janm samay',
        icon: RotateCcw,
        onClick: onOpenBTR
      },
      {
        id: 'audit',
        title: 'ऑडिट व सत्यापन',
        category: 'system' as const,
        desc: 'डेटाबेस, कीज़ व सिस्टम स्वास्थ्य रिपोर्ट',
        searchAliases: 'audit verify database health',
        icon: FileCheck2,
        onClick: onOpenAudit
      },
      {
        id: 'backup',
        title: 'Backup',
        category: 'publishing' as const,
        desc: 'एन्क्रिप्टेड JSON बैकअप व रिस्टोर केंद्र',
        searchAliases: 'backup restore export import सुरक्षित डेटा',
        icon: Database,
        onClick: () => (onOpenBackup ? onOpenBackup() : onSelectModule('backup'))
      },
      {
        id: 'eclipse',
        title: 'खगोल एवं पंचांग → ग्रहण अधिकार',
        category: 'research' as const,
        desc: 'ऑफलाइन सूर्य-चंद्र ग्रहण, स्थानीय संपर्क व NASA सत्यापन',
        searchAliases: 'eclipse nasa surya chandra grahan',
        icon: MoonStar,
        onClick: () => onSelectModule('eclipse')
      },
      {
        id: 'special-chakra',
        title: 'विशेष चक्र विश्लेषण',
        category: 'research' as const,
        desc: 'सक्रिय कुंडली पर विशेष वैदिक चक्रों का परीक्षण',
        searchAliases: 'special chakra kundli chart चक्र विश्लेषण',
        icon: Orbit,
        onClick: () => onSelectModule('special-chakra')
      },
      {
        id: 'omni-engine',
        title: 'सर्व-इंजन गणना संश्लेषण',
        category: 'research' as const,
        desc: 'कुंडली, दशा, वर्ग, गोचर और अन्य परिणामों की संयुक्त गणना',
        searchAliases: 'omni engine synthesis 16 engine research',
        icon: Layers3,
        onClick: () => onSelectModule('omni-engine')
      },
      {
        id: 'cosmic-time', title: 'वैदिक काल-गणना', category: 'research' as const,
        desc: 'काल-गणना और समय चक्र', searchAliases: 'vedic cosmic time kal ganana',
        icon: Calendar, onClick: () => onSelectModule('cosmic-time')
      },
      {
        id: 'prashna', title: 'प्रश्न ज्योतिष', category: 'research' as const,
        desc: 'प्रश्न समय पर आधारित कुंडली', searchAliases: 'prashna horary question kundli',
        icon: FileText, onClick: () => onSelectModule('prashna')
      },
      {
        id: 'bnn', title: 'भृगु नन्दी नाड़ी', category: 'research' as const,
        desc: 'नाड़ी पद्धति के विश्लेषण', searchAliases: 'bnn bhrigu nandi nadi',
        icon: Orbit, onClick: () => onSelectModule('bnn')
      },
      {
        id: 'numerology', title: 'अंक ज्योतिष', category: 'research' as const,
        desc: 'संख्या और नाम विश्लेषण', searchAliases: 'numerology ank jyotish number',
        icon: Layers3, onClick: () => onSelectModule('numerology')
      },
      {
        id: 'performance',
        title: 'ऐप प्रदर्शन जाँच',
        category: 'system' as const,
        desc: 'कैश और स्क्रीन नेविगेशन के सत्र-आधारित आँकड़े',
        searchAliases: 'performance diagnostics cache navigation speed',
        icon: Gauge,
        onClick: () => onSelectModule('performance')
      }
    ],
    [onOpenCustomize, onSelectModule, onOpenBTR, onOpenAudit, onOpenBackup]
  );

  const orderedPrimaryModules = useMemo(
    () => sortItemsByCustomOrder(PRIMARY_MODULES, item => item.id, activeConfig.homePrimaryCardsOrder),
    [PRIMARY_MODULES, activeConfig.homePrimaryCardsOrder]
  );

  // Respect the user's saved tool order, just as primary cards already do.
  const orderedSettingTools = useMemo(
    () => sortItemsByCustomOrder(SETTING_TOOLS, item => item.id, activeConfig.homeSecondaryToolsOrder),
    [SETTING_TOOLS, activeConfig.homeSecondaryToolsOrder]
  );

  const primaryLayoutClasses = resolveLayoutContainerClasses(
    activeConfig.layouts.homePrimaryLayout,
    'home-primary'
  );
  // Honor existing user-saved layout preferences for expandable tools.
  const secondaryLayoutClasses = resolveLayoutContainerClasses(
    activeConfig.layouts.homeSecondaryLayout,
    'home-secondary'
  );

  const cardAlignItems =
    cardTokens.horizontalAlign === 'left'
      ? 'items-start text-left'
      : cardTokens.horizontalAlign === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const cardJustify =
    cardTokens.verticalAlign === 'top'
      ? 'justify-start'
      : cardTokens.verticalAlign === 'bottom'
        ? 'justify-end'
        : 'justify-center';

  const renderPrimaryGridSection = () => {
    const isRowItem = activeConfig.layouts.homePrimaryLayout === 'row';
    return (
      <div
        key="home_primary_grid"
        data-testid="home-primary-grid"
        data-layout={activeConfig.layouts.homePrimaryLayout}
        className={primaryLayoutClasses}
      >
        {orderedPrimaryModules.map((item) => {
          const IconComponent = item.icon;
          return (
            <button
              key={item.id}
              data-testid={`home-card-${item.id}`}
              aria-label={item.title}
              onClick={item.onClick}
              style={{
                minHeight: `${Math.max(102, cardTokens.heightPx)}px`,
                padding: `${cardTokens.paddingPx}px`,
                borderRadius: `${cardTokens.cornerRadiusPx}px`
              }}
              className={`jgb-service-card border border-[#DCEBE5] hover:border-[#0F766E] transition-all flex flex-col ${cardAlignItems} ${cardJustify} gap-2.5 group active:scale-[0.98] min-w-0 ${
                isRowItem ? 'shrink-0 min-w-[135px]' : 'w-full'
              }`}
            >
              {activeConfig.navigation.showIcons && (
                <div
                  style={{
                    width: `${Math.min(62, Math.max(42, cardTokens.iconSizePx + 20))}px`,
                    height: `${Math.min(62, Math.max(42, cardTokens.iconSizePx + 20))}px`,
                    borderRadius: `${Math.max(8, cardTokens.cornerRadiusPx - 2)}px`
                  }}
                  className={`jgb-service-icon ${item.iconBg} ${item.iconColor} flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs shrink-0`}
                >
                  <IconComponent
                    style={{
                      width: `${cardTokens.iconSizePx}px`,
                      height: `${cardTokens.iconSizePx}px`
                    }}
                  />
                </div>
              )}
              {activeConfig.navigation.showLabels && (
                <span
                  style={{ fontSize: `${cardTokens.fontSizePx}px` }}
                  className="jgb-service-label font-extrabold text-[#163B39] tracking-tight group-hover:text-[#0F766E] transition-colors leading-snug whitespace-normal break-words max-w-full"
                >
                  {item.title}
                </span>
              )}
            </button>
          );
        })}

        {/* Settings remains a separate card after the primary modules */}
        <button
          key="setting"
          ref={settingTriggerRef}
          type="button"
          data-testid="home-card-setting"
          aria-label="सेटिंग और उपकरण"
          aria-expanded={isSettingOpen}
          onClick={handleToggleSettingTab}
          style={{
            minHeight: `${Math.max(102, cardTokens.heightPx)}px`,
            padding: `${cardTokens.paddingPx}px`,
            borderRadius: `${cardTokens.cornerRadiusPx}px`
          }}
          className={`jgb-service-card border transition-all flex flex-col ${cardAlignItems} ${cardJustify} gap-2.5 group active:scale-[0.98] min-w-0 ${
            isSettingOpen
              ? 'bg-transparent border-[#0F766E] ring-2 ring-[#0F766E]/20'
              : 'bg-transparent border-[#DCEBE5] hover:border-[#0F766E]'
          } ${isRowItem ? 'shrink-0 min-w-[135px]' : 'w-full'}`}
        >
          {activeConfig.navigation.showIcons && (
            <div
              style={{
                width: `${Math.min(62, Math.max(42, cardTokens.iconSizePx + 20))}px`,
                height: `${Math.min(62, Math.max(42, cardTokens.iconSizePx + 20))}px`,
                borderRadius: `${Math.max(8, cardTokens.cornerRadiusPx - 2)}px`
              }}
              className="jgb-service-icon bg-[#C69C45]/15 text-[#C69C45] flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs shrink-0"
            >
              <Settings
                style={{
                  width: `${cardTokens.iconSizePx}px`,
                  height: `${cardTokens.iconSizePx}px`
                }}
              />
            </div>
          )}
          {activeConfig.navigation.showLabels && (
            <span
              style={{ fontSize: `${cardTokens.fontSizePx}px` }}
              className="jgb-service-label font-extrabold text-[#163B39] tracking-tight group-hover:text-[#0F766E] transition-colors leading-snug whitespace-normal break-words max-w-full"
            >
              सेटिंग व उपकरण
            </span>
          )}
        </button>
      </div>
    );
  };

  const renderSettingTabSection = () => {
    if (!isSettingOpen) return null;

    // Search covers ALL available tools, while the Home shortcuts are not duplicated.
    const filteredTools = distinctHomeTools(orderedSettingTools).filter((tool) =>
      matchesHomeToolSearch(tool, settingSearchQuery)
    );
    const QUICK_TOOL_IDS = new Set(['prashna', 'btr', 'backup', 'customize']);
    const quickTools = filteredTools.filter((tool) => QUICK_TOOL_IDS.has(tool.id));
    const detailedToolGroups = groupHomeTools(filteredTools.filter((tool) => !QUICK_TOOL_IDS.has(tool.id)));
    const hasSearch = settingSearchQuery.trim().length > 0;

    const renderToolButton = (tool: (typeof orderedSettingTools)[number], compact = false) => {
      const ToolIcon = tool.icon;
      return (
        <button
          key={tool.id}
          type="button"
          data-testid={`home-tool-${tool.id}`}
          onClick={() => {
            handleCloseSettingFullScreen();
            tool.onClick();
          }}
          style={{
            minHeight: `${Math.max(44, btnTokens.heightPx)}px`,
            padding: `${Math.max(8, btnTokens.paddingPx - 4)}px ${btnTokens.paddingPx}px`,
            borderRadius: `${btnTokens.cornerRadiusPx}px`,
            fontSize: `${Math.max(13, btnTokens.fontSizePx)}px`
          }}
          className={`jgb-tool-card min-w-0 flex items-center justify-between gap-2 text-left
            ${!compact && activeConfig.layouts.homeSecondaryLayout === 'row' ? 'shrink-0 min-w-[155px]' : 'w-full'}
            border border-[#DCEBE5] bg-white font-semibold text-[#163B39]
            hover:border-[#0F766E]/50 active:bg-[#E4F5F0] transition-colors ${compact ? 'min-h-14' : ''}`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#E4F5F0] text-[#0F766E] flex items-center justify-center shrink-0">
              <ToolIcon size={19} aria-hidden="true" />
            </span>
            <span className="jgb-tool-card__title leading-5 break-words">{tool.title}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#78928C] shrink-0" aria-hidden="true" />
        </button>
      );
    };

    const fullScreenNode = (
      <div
        key="home_secondary_tools"
        data-testid="setting-fullscreen-page"
        ref={settingDialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="setting-directory-title"
        className="page-hub-watermark-surface fixed inset-0 z-[9990] bg-[#FFFDF5] overflow-y-auto flex flex-col font-devanagari"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <header className="sticky top-0 z-20 bg-white border-b border-[#DCEBE5] shrink-0 min-h-[56px] flex items-center">
          <div className="max-w-4xl mx-auto px-3 sm:px-4 w-full flex items-center gap-3">
            <button
              type="button"
              data-testid="setting-fullscreen-close-btn"
              data-dialog-initial-focus
              aria-label="बंद करें"
              onClick={handleCloseSettingFullScreen}
              className="w-11 h-11 rounded-full bg-[#F6FBF9] text-[#163B39] flex items-center justify-center shrink-0 border border-[#E2ECE8]"
            >
              <X className="w-5 h-5" />
            </button>
            <Settings className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
            <h2 id="setting-directory-title" data-testid="setting-atirikta-upakaran-heading"
                className="font-extrabold text-[#163B39] text-base leading-tight">
              सेटिंग्स और उपकरण
            </h2>
          </div>
        </header>

        <div data-testid="main-settings-directory-content" className="flex-1 w-full max-w-4xl mx-auto p-3 sm:p-5 pb-12">
          <div ref={settingPanelRef} data-testid="home-secondary-tools"
               className="min-w-0 flex flex-col gap-4">
            <section aria-label="सामान्य सेटिंग्स" className="rounded-xl bg-white border border-[#E0E9E5] p-3 space-y-3">
              <h3 className="text-sm font-extrabold text-[#163B39]">सामान्य सेटिंग्स</h3>
              <div data-testid="settings-default-location-card" className="space-y-1.5">
                <span className="text-xs font-semibold text-[#4A6B68]">डिफ़ॉल्ट स्थान</span>
                <button type="button" data-testid="settings-default-location-btn"
                  onClick={() => setIsSettingLocationPickerOpen(true)}
                  className="w-full min-h-12 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#CADCD5] bg-[#F4FBF9] text-[#163B39] text-sm font-semibold">
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPin size={18} className="text-[#0F766E] shrink-0" aria-hidden="true" />
                    <span className="truncate">{formatCityPlaceStateLine(defaultLocation)}</span>
                  </span>
                  <ChevronRight size={17} className="shrink-0" aria-hidden="true" />
                </button>
                <SmartBirthplaceSearch
                  selectedCity={defaultLocation}
                  onSelectCity={(city) => {
                    const updated = setDefaultLocation(city);
                    setDefaultLocationState(updated);
                    setIsSettingLocationPickerOpen(false);
                  }}
                  isOpen={isSettingLocationPickerOpen}
                  onOpenChange={setIsSettingLocationPickerOpen}
                  testIdPrefix="settings-default-location"
                  pageTitle="जन्मस्थान खोजें"
                  hideTrigger
                />
              </div>

              <div className="rounded-lg border border-[#DCEBE5] overflow-hidden">
                <button type="button" data-testid="settings-appearance-toggle"
                  aria-expanded={appearanceExpanded}
                  onClick={() => setAppearanceExpanded(v => !v)}
                  className="w-full min-h-12 flex items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-[#163B39] bg-white">
                  <span className="flex items-center gap-2"><SlidersHorizontal className="text-[#0F766E]" size={18} /> रंग, फ़ॉन्ट और थीम</span>
                  <ChevronDown size={18} className={`transition-transform ${appearanceExpanded ? 'rotate-180' : ''}`} />
                </button>
                {appearanceExpanded && (
                  <div className="px-3 pb-3 border-t border-[#E2ECE8]">
                    <MainSettingsAppearance onOpenAdvanced={() => {
                      handleCloseSettingFullScreen();
                      (onOpenCustomize ? onOpenCustomize() : onSelectModule('customize'));
                    }} />
                  </div>
                )}
              </div>
            </section>

            <section aria-label="उपयोगी उपकरण" className="space-y-2">
              <h3 className="text-sm font-extrabold text-[#163B39] px-0.5">उपयोगी उपकरण</h3>
              <div className="relative">
                <Search className="w-4 h-4 text-[#4A6B68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="search" data-testid="setting-tools-search-input"
                  value={settingSearchQuery} onChange={e => setSettingSearchQuery(e.target.value)}
                  placeholder="उपकरण खोजें…" aria-label="उपकरण खोजें"
                  className="w-full min-h-12 pl-10 pr-10 py-2 text-sm bg-white border border-[#CADCD5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 text-[#163B39]"
                />
                {settingSearchQuery && (
                  <button type="button" aria-label="खोज साफ़ करें" onClick={() => setSettingSearchQuery('')}
                    className="absolute right-0 top-0 w-11 h-12 flex items-center justify-center text-[#4A6B68]">
                    <X size={17} />
                  </button>
                )}
              </div>
              {quickTools.length > 0 && (
                <div data-testid="settings-quick-tools" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {quickTools.map(tool => renderToolButton(tool, true))}
                </div>
              )}
            </section>

            <div data-testid="home-secondary-grid" data-layout={activeConfig.layouts.homeSecondaryLayout} className="space-y-2">
              {detailedToolGroups.map((group) => {
                const expanded = hasSearch || Boolean(expandedToolGroups[group.id]);
                const label = group.id === 'research' ? 'अन्य ज्योतिष उपकरण'
                  : group.id === 'system' ? 'तकनीकी उपकरण'
                  : group.id === 'publishing' ? 'अन्य बैकअप एवं प्रकाशन' : group.label;
                return (
                  <section key={group.id} data-testid={`home-tool-group-${group.id}`} className="rounded-xl bg-white border border-[#E0E9E5] overflow-hidden">
                    <button type="button" data-testid={`settings-group-toggle-${group.id}`}
                      aria-expanded={expanded} onClick={() => setExpandedToolGroups(previous => ({...previous,[group.id]: !expanded}))}
                      className="w-full min-h-12 px-3 py-2 flex items-center justify-between text-left gap-2 text-sm font-extrabold text-[#163B39]">
                      {label}
                      <ChevronDown className={`w-5 h-5 text-[#0F766E] transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                    {expanded && (
                      <div className={`border-t border-[#E2ECE8] p-2 ${secondaryLayoutClasses}`} data-testid={`settings-group-list-${group.id}`}>
                        {group.tools.map(tool => renderToolButton(tool))}
                      </div>
                    )}
                  </section>
                );
              })}
              {filteredTools.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#CADCD5] p-4 text-center text-sm text-[#4A6B68]">
                  कोई उपकरण नहीं मिला।{' '}
                  <button type="button" onClick={() => setSettingSearchQuery('')} className="text-[#0F766E] font-bold underline">खोज साफ़ करें</button>
                </div>
              )}
            </div>

            <section className="rounded-xl bg-white border border-[#E0E9E5] overflow-hidden" aria-label="उन्नत सेटिंग्स">
              <button type="button" data-testid="settings-advanced-toggle"
                aria-expanded={advancedExpanded} onClick={() => setAdvancedExpanded(v => !v)}
                className="w-full min-h-12 px-3 py-2 flex items-center justify-between gap-2 text-sm font-extrabold text-[#163B39]">
                <span className="flex items-center gap-2"><Settings className="w-4 h-4 text-[#0F766E]" /> उन्नत सेटिंग्स</span>
                <ChevronDown className={`w-5 h-5 text-[#0F766E] transition-transform ${advancedExpanded ? 'rotate-180' : ''}`} />
              </button>
              {advancedExpanded && (
                <div className="border-t border-[#E2ECE8] px-3 pb-3 space-y-2">
                  <LagnaExtrasSettings />
                  <LagnaExtrasCalculationSettings />
                  <CalculationCacheMaintenance />
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    );

    return typeof document !== 'undefined'
      ? createPortal(fullScreenNode, document.body)
      : fullScreenNode;
  };

  return (
    <div
      data-testid="home-screen-hub"
      style={{ gap: `${spacingTokens.spacingPx}px` }}
      className="jgb-home-dashboard flex flex-col pb-8 animate-fade-in font-devanagari min-w-0"
    >
      <div className="flex items-center justify-between pt-2"><h2 className="text-base font-bold">मुख्य सेवाएँ</h2><span className="text-xs text-[#4A6B68]">अपना कार्य चुनें</span></div>
      {activeConfig.homeSectionsOrder.map((secId) =>
        secId === 'home_primary_grid'
          ? renderPrimaryGridSection()
          : renderSettingTabSection()
      )}
      {/* ग्रहण अधिकार remains available once, in सेटिंग व उपकरण → वैदिक ज्योतिष शोध. */}
    </div>
  );
});
