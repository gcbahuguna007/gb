import { loadAppearance, saveAppearance, DEFAULT_APPEARANCE, getAppearancePaletteTokens } from '../engine/appearancePreferences.ts';
import { OfficialBrandLogo } from './OfficialBrandLogo.tsx';
import { calculateSizeDifference } from '../engine/customizationSizeComparison.ts';
import React, { useState } from 'react';
import {
  SlidersHorizontal,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  RotateCcw,
  Save,
  Undo2,
  Check,
  Eye,
  LayoutGrid,
  Move,
  Compass,
  Maximize2,
  MonitorSmartphone
} from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext.tsx';
import {
  ALL_CUSTOMIZABLE_SCREENS,
  COMPONENT_METADATA,
  ComponentStyleTokens,
  CustomizableComponentType,
  CustomizableScreenId,
  HorizontalAlignment,
  LayoutArrangementMode,
  ReorderableListKey,
  SelectedTabIndicatorStyle,
  VerticalAlignment,
  moveItemInOrder
} from '../engine/customizationEngine.ts';

interface Props {
  onBack?: () => void;
  onNavigateToScreen?: (screen: string) => void;
}

const ITEM_LABELS_HINDI: Record<string, string> = {
  // Home primary cards
  kundli: 'कुंडली (Kundli)',
  matching: 'कुंडली मिलान (Matching)',
  panchang: 'दैनिक पंचांग (Panchang)',
  muhurat: 'शुभ मुहूर्त (Muhurat)',
  disha: 'दिशा यंत्र (Disha Yantra)',
  sankalp: 'संकल्प (Sankalp)',
  'post-studio': 'पोस्ट स्टूडियो (Post Studio)',

  // Home secondary tools (Setting tab)
  customize: 'ऐप कस्टमाइज करें (Customize App)',
  btr: 'जन्म समय शोधन (BTR)',
  audit: 'ऑडिट व सत्यापन (Audit)',
  backup: 'Backup (सुरक्षित बैकअप)',
  eclipse: 'ग्रहण अधिकार (Eclipse)',

  // Home sections
  home_primary_grid: 'मुख्य ज्योतिष मॉड्यूल ग्रिड (Primary Cards Grid)',
  home_secondary_tools: 'अतिरिक्त उपकरण अनुभाग (Secondary Tools Section)',

  // Kundli Level 2 Main Categories
  Charts: 'लग्न (Charts / D1)',
  Planets: 'ग्रह / ग्रह स्थिति (Planets)',
  Dasha: 'दशा (Vimshottari / Yogini Dasha)',
  KP: 'KP पद्धति (KP System)',
  Shodashavarga: 'षोडशवर्ग (Shodashvarga D1–D60)',
  PanchangVivaran: 'विवरण (Panchang Vivaran)',
  Gochar: 'गोचर (Gochar Transit)',
  Shadbala: 'षड्बल (Shadbala & Bhavabala)',
  Ashtakavarga: 'अष्टकवर्ग (Ashtakavarga)',
  Jaimini: 'जैमिनी (Jaimini System)',
  SpecialLagna: 'विशेष लग्न (Special Lagnas)',
  Setting: 'सेटिंग (Calculation Settings)',
  Chalit: 'चलित कुंडली (Chalit Kundli)',

  // Kundli Level 1 Chart Tabs
  paramparik: 'पारम्परिक (D1 + D9)',
  lagna: 'लग्न कुंडली (D1)',
  chandra: 'चन्द्र कुंडली (Chandra)',
  surya: 'सूर्य कुंडली (Surya)',
  navamsha: 'नवमांश (D9)',
  karakamsha: 'कारकांश (AK-D1)',
  swamsha: 'स्वांश (AK-D9)',
  chalit: 'चलित कुंडली (Chalit)',
  hora: 'होरा (D2)',
  drekkana: 'द्रेष्काण (D3)',
  dashamsha: 'दशमांश (D10)',
  arudha: 'आरूढ़ (AL)',

  // Kundli Result Screen Sections
  kundli_profile_bar: 'जातक प्रोफ़ाइल एवं शीर्ष पट्टी (Profile Bar)',
  kundli_category_nav: 'मुख्य ज्योतिष अनुभाग नेविगेशन (Main Category Bar)',
  kundli_active_category_content: 'सक्रिय ज्योतिष अनुभाग सामग्री (Active Category Content)',

  // Kundli Lagna Sub-sections
  lagna_chart_tabs_strip: 'कुंडली चक्र प्रकार टैब पट्टी (Chart Tabs Strip)',
  lagna_chart_viewpager: 'कुंडली चक्र व्यूपेजर (Chart ViewPager)',
  lagna_arudha_indu_card: 'आरूढ़ एवं इंदु लग्न कार्ड (Arudha & Indu Card)',
  lagna_d1_feature_nav: 'D1 संक्षिप्त नेविगेशन बॉक्स (Compact Feature Boxes)',

  // Bottom Nav
  home: 'गृह (Home)'
};

const REORDER_LIST_OPTIONS: ReadonlyArray<{
  key: ReorderableListKey;
  titleHindi: string;
  subtitleHindi: string;
}> = [
  {
    key: 'kundliCategoryOrder',
    titleHindi: 'कुंडली मुख्य श्रेणियाँ (Main Kundli Categories)',
    subtitleHindi: 'लग्न, ग्रह, दशा, KP, षोडशवर्ग, अष्टकवर्ग आदि का क्रम बदलें'
  },
  {
    key: 'kundliChartTabOrder',
    titleHindi: 'स्वाइप कुंडली चक्र टैब (Horizontal Chart Tabs)',
    subtitleHindi: 'पारम्परिक, लग्न, चन्द्र, सूर्य, नवमांश, कारकांश आदि का क्रम बदलें'
  },
  {
    key: 'homePrimaryCardsOrder',
    titleHindi: 'होम स्क्रीन मुख्य कार्ड्स (Home Screen Cards)',
    subtitleHindi: 'कुंडली, कुंडली मिलान, दैनिक पंचांग, शुभ मुहूर्त आदि कार्ड्स का क्रम'
  },
  {
    key: 'homeSecondaryToolsOrder',
    titleHindi: 'अतिरिक्त उपकरणों का क्रम (Settings Tools)',
    subtitleHindi: 'ऐप कस्टमाइज, जन्म समय शोधन, ऑडिट, बैकअप और ग्रहण अधिकार का क्रम'
  },
  {
    key: 'kundliD1FeatureBoxesOrder',
    titleHindi: 'D1 चार्ट संक्षिप्त नेविगेशन बॉक्स (D1 Compact Boxes)',
    subtitleHindi: 'ग्रह स्थिति, दशा, षोडशवर्ग, पंचांग विवरण, चलित कुंडली आदि का क्रम'
  },
  {
    key: 'kundliLagnaSectionsOrder',
    titleHindi: 'लग्न / D1 स्क्रीन अनुभाग क्रम (D1 Screen Sections)',
    subtitleHindi: 'चक्र टैब पट्टी, कुंडली चार्ट, आरूढ़/इंदु कार्ड और नेविगेशन बॉक्स का क्रम'
  },
  {
    key: 'kundliResultSectionsOrder',
    titleHindi: 'कुंडली परिणाम स्क्रीन अनुभाग (Kundli Result Sections)',
    subtitleHindi: 'प्रोफ़ाइल बार, मुख्य श्रेणी पट्टी और अनुभाग सामग्री का क्रम'
  },
  {
    key: 'homeSectionsOrder',
    titleHindi: 'होम स्क्रीन अनुभाग क्रम (Home Screen Sections)',
    subtitleHindi: 'मुख्य कार्ड ग्रिड और अतिरिक्त उपकरण अनुभाग को ऊपर-नीचे करें'
  },
  {
    key: 'bottomNavOrder',
    titleHindi: 'निचला नेविगेशन बार (Bottom Navigation Bar)',
    subtitleHindi: 'होम, कुंडली मिलान, पंचांग, दिशा यंत्र, संकल्प का क्रम'
  }
];

const ARRANGEMENT_OPTIONS: ReadonlyArray<{
  mode: LayoutArrangementMode;
  labelHindi: string;
}> = [
  { mode: '1-col', labelHindi: '1 कॉलम (One-Column)' },
  { mode: '2-col', labelHindi: '2 कॉलम (Two-Column)' },
  { mode: '3-col', labelHindi: '3 कॉलम (Three-Column)' },
  { mode: 'row', labelHindi: 'क्षैतिज पंक्ति (Horizontal Row)' },
  { mode: 'list', labelHindi: 'लम्बवत सूची (Vertical List)' },
  { mode: 'grid', labelHindi: 'ग्रिड लेआउट (Grid Layout)' },
  { mode: 'full-width', labelHindi: 'पूर्ण चौड़ाई (Full-Width)' },
  { mode: 'compact', labelHindi: 'कॉम्पैक्ट कार्ड (Compact Cards)' }
];

type StudioTab = 'size' | 'reorder' | 'layout' | 'navigation' | 'screens' | 'appearance';

type NumericStyleField = 'widthScale' | 'heightPx' | 'fontSizePx' | 'iconSizePx' | 'paddingPx' | 'spacingPx' | 'cornerRadiusPx';

/** Show the saved value and live delta, so a range control never hides the actual change. */
const SizeValueDifference: React.FC<{
  before: ComponentStyleTokens;
  after: ComponentStyleTokens;
  field: NumericStyleField;
}> = ({ before, after, field }) => {
  const unit = field === 'widthScale' ? '%' : 'px';
  const oldValue = before[field];
  const newValue = after[field];
  const { delta: difference, relativePercent } = calculateSizeDifference(oldValue, newValue);
  return (
    <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 pt-1 text-[10px] leading-relaxed" data-testid={`size-difference-${field}`} aria-live="polite">
      <span className="text-[#58716E]">पहले: {oldValue}{unit}</span>
      <span className={difference === 0 ? 'text-[#58716E]' : difference > 0 ? 'text-[#087D5B] font-extrabold' : 'text-[#B45309] font-extrabold'}>
        {difference === 0 ? 'कोई बदलाव नहीं' : `${difference > 0 ? '↑ बढ़ा' : '↓ घटा'} ${Math.abs(difference)}${field === 'widthScale' ? ' अंक' : 'px'} (${relativePercent ?? '—'}%)`}
      </span>
    </div>
  );
};

/** Real CSS px sizes, not a fixed/clamped illustration: moves during the slider drag. */
export const LiveComponentSizeSample: React.FC<{
  component: CustomizableComponentType;
  tokens: ComponentStyleTokens;
}> = ({ component, tokens }) => {
  const icon = <LayoutGrid aria-hidden="true" style={{ width: tokens.iconSizePx, height: tokens.iconSizePx, flexShrink: 0 }} />;
  const style: React.CSSProperties = {
    width: Math.round(110 * tokens.widthScale / 100),
    flexShrink: 0,
    minHeight: tokens.heightPx,
    padding: tokens.paddingPx,
    borderRadius: tokens.cornerRadiusPx,
    fontSize: tokens.fontSizePx,
    gap: tokens.spacingPx,
    justifyContent: tokens.horizontalAlign === 'left' ? 'flex-start' : tokens.horizontalAlign === 'right' ? 'flex-end' : 'center',
    alignItems: tokens.verticalAlign === 'top' ? 'flex-start' : tokens.verticalAlign === 'bottom' ? 'flex-end' : 'center'
  };
  const baseClass = 'flex flex-wrap border border-[#94CDBD] bg-[#E8F7F1] text-[#134E4A] font-extrabold leading-snug';

  if (component === 'icons') {
    return <div className={baseClass} style={style}>{icon}</div>;
  }
  if (component === 'spacing') {
    return (
      <div className={baseClass} style={style}>
        <span className="w-5 h-5 rounded bg-[#0F766E] shrink-0" />
        <span className="w-5 h-5 rounded bg-[#D2A45C] shrink-0" />
      </div>
    );
  }
  if (component === 'tables') {
    return <div className={baseClass} style={{ ...style, flexDirection: 'column' }}><span className="border-b border-[#94CDBD] w-full">ग्रह</span><span className="w-full">स्थिति</span></div>;
  }
  if (component === 'charts') {
    return <div className={baseClass} style={{ ...style, flexDirection: 'column' }}>{icon}<span>कुंडली</span></div>;
  }
  if (component === 'text' || component === 'headings') {
    return <div className={baseClass} style={style}>नमूना अक्षर</div>;
  }
  if (component === 'buttons') {
    return <div className={`${baseClass} bg-[#0F766E] text-white`} style={style}>{icon}<span>बटन</span></div>;
  }
  if (component === 'tabs' || component === 'navbars') {
    return <div className={`${baseClass} bg-[#0F766E] text-white`} style={style}>{icon}<span>टैब</span></div>;
  }
  return <div className={baseClass} style={style}>{icon}<span>{component === 'cards' ? 'कार्ड' : 'सेक्शन'}</span></div>;
};

export const AppCustomizationStudio: React.FC<Props> = ({ onBack, onNavigateToScreen }) => {
  const {
    draftConfig,
    savedConfig,
    isDirty,
    isPreviewActive,
    canUndo,
    updateDraft,
    applyPresetToComponent,
    reorderList,
    applyPreview,
    saveCustomization,
    undoCustomization,
    resetToDefault
  } = useCustomization();

  const [appearance, setAppearance] = useState(loadAppearance);
  const updateAppearance = (next: typeof appearance) => { setAppearance(next); saveAppearance(next); };
  const [activeStudioTab, setActiveStudioTab] = useState<StudioTab>('size');
  const [sizeControlGroup, setSizeControlGroup] = useState<'dimensions' | 'spacing'>('dimensions');
  const [selectedComponent, setSelectedComponent] = useState<CustomizableComponentType>('tabs');
  const [selectedReorderKey, setSelectedReorderKey] = useState<ReorderableListKey>('kundliCategoryOrder');
  const [selectedScreenId, setSelectedScreenId] = useState<CustomizableScreenId>('home');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner(prev => (prev === msg ? null : prev));
    }, 2800);
  };

  const activeCompMeta =
    COMPONENT_METADATA.find(m => m.type === selectedComponent) || COMPONENT_METADATA[0];
  const activeCompTokens = draftConfig.componentStyles[selectedComponent];
  const savedCompTokens = savedConfig.componentStyles[selectedComponent];
  const currentOrderedList = draftConfig[selectedReorderKey];
  const globalActivePreset = (['small', 'medium', 'large'] as const).find(preset =>
    COMPONENT_METADATA.every(meta => draftConfig.componentStyles[meta.type].preset === preset)
  );

  const handleTokenChange = <K extends keyof typeof activeCompTokens>(
    field: K,
    val: (typeof activeCompTokens)[K]
  ) => {
    updateDraft(prev => {
      const updatedComp = {
        ...prev.componentStyles[selectedComponent],
        preset: 'custom' as const,
        [field]: val
      };
      const nextNav =
        selectedComponent === 'tabs'
          ? {
              ...prev.navigation,
              tabHeightPx: field === 'heightPx' ? Number(val) : prev.navigation.tabHeightPx,
              tabFontSizePx: field === 'fontSizePx' ? Number(val) : prev.navigation.tabFontSizePx,
              tabSpacingPx: field === 'spacingPx' ? Number(val) : prev.navigation.tabSpacingPx
            }
          : prev.navigation;

      return {
        ...prev,
        componentStyles: {
          ...prev.componentStyles,
          [selectedComponent]: updatedComp
        },
        navigation: nextNav
      };
    });
  };

  const moveSpecificIdBefore = (listKey: ReorderableListKey, sourceId: string, targetId: string) => {
    updateDraft(prev => {
      const list = [...prev[listKey]];
      const fromIdx = list.indexOf(sourceId);
      const toIdx = list.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      const [removed] = list.splice(fromIdx, 1);
      const newTargetIdx = list.indexOf(targetId);
      list.splice(newTargetIdx, 0, removed);
      return { ...prev, [listKey]: list };
    });
    showFeedback('क्रम अपडेट किया गया (प्रीव्यू या सेव करें)');
  };

  const moveSpecificIdToEdge = (listKey: ReorderableListKey, sourceId: string, edge: 'first' | 'last') => {
    updateDraft(prev => {
      const list = [...prev[listKey]];
      const fromIdx = list.indexOf(sourceId);
      if (fromIdx === -1) return prev;
      const toIdx = edge === 'first' ? 0 : list.length - 1;
      return { ...prev, [listKey]: moveItemInOrder(list, fromIdx, toIdx) };
    });
    showFeedback('क्रम अपडेट किया गया (प्रीव्यू या सेव करें)');
  };

  return (
    <div
      data-testid="app-customization-studio"
      className="space-y-4 pb-16 animate-fade-in font-devanagari max-w-6xl mx-auto min-w-0"
    >
      {/* Top Studio Header & Required 4 Action Controls */}
      <div className="bg-white rounded-[22px] border border-[#DAE9E3] shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#0C655E] via-[#0F766E] to-[#147D70] px-4 py-4 sm:px-6 sm:py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 ring-1 ring-white/25 text-white flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1
                  data-testid="customization-studio-heading"
                  className="text-lg sm:text-xl font-extrabold tracking-tight"
                >
                  ऐप कस्टमाइज करें
                </h1>
                <p className="text-[11px] sm:text-xs text-white/85 leading-relaxed mt-0.5">
                  आकार, क्रम, लेआउट और नेविगेशन — सब एक जगह
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {onNavigateToScreen && (
                <>
                  <button
                    type="button"
                    data-testid="customize-goto-settings-btn"
                    onClick={() => onNavigateToScreen('settings')}
                    className="px-3 py-2 min-h-9 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-xs font-bold text-white"
                  >
                    मेन सेटिंग्स
                  </button>
                  <button
                    type="button"
                    data-testid="customize-goto-home-btn"
                    onClick={() => onNavigateToScreen('home')}
                    className="px-3 py-2 min-h-9 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-xs font-bold text-white"
                  >
                    होम स्क्रीन देखें
                  </button>
                  <button
                    type="button"
                    data-testid="customize-goto-kundli-btn"
                    onClick={() => onNavigateToScreen('kundli')}
                    className="px-3 py-2 min-h-9 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-xs font-bold text-white"
                  >
                    कुंडली स्क्रीन देखें
                  </button>
                </>
              )}
              
            </div>
          </div>
        </div>

        {/* Action Buttons Bar: लागू करें, बदलाव सेव करें, पूर्ववत करें, डिफॉल्ट लेआउट बहाल करें */}
        <div className="p-3 sm:p-4 space-y-3 bg-[#FCFDFC]">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch gap-2">
            <button
              type="button"
              data-testid="customize-apply-btn"
              onClick={() => {
                applyPreview();
                showFeedback('बदलाव लाइव प्रीव्यू में लागू किए गए!');
              }}
              className="min-h-10 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>लागू करें</span>
            </button>

            <button
              type="button"
              data-testid="customize-save-btn"
              onClick={() => {
                saveCustomization();
                showFeedback('सभी कस्टमाइजेशन बदलाव स्थायी रूप से सेव हो गए!');
              }}
              className="min-h-10 px-3.5 py-2 rounded-xl bg-[#C69C45] hover:bg-[#9A7728] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>बदलाव सेव करें</span>
            </button>

            <button
              type="button"
              data-testid="customize-undo-btn"
              disabled={!canUndo}
              onClick={() => {
                undoCustomization();
                showFeedback('पिछला बदलाव पूर्ववत किया गया');
              }}
              className="min-h-10 px-3 py-2 rounded-xl bg-white hover:bg-[#E2ECE8]/50 disabled:opacity-45 border border-[#E2ECE8] text-[#163B39] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>पूर्ववत करें</span>
            </button>

            <button
              type="button"
              data-testid="customize-reset-btn"
              onClick={() => {
                if (!window.confirm('क्या आप सभी कस्टम लेआउट सेटिंग्स रीसेट करना चाहते हैं? यह कार्रवाई तुरंत सेव होगी।')) return;
                resetToDefault();
                showFeedback('डिफॉल्ट लेआउट बहाल किया गया। थीम और फ़ॉन्ट अलग से नियंत्रित होते हैं।');
              }}
              className="min-h-10 px-3 py-2 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#F1D5D5] text-[#B91C1C] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>डिफॉल्ट लेआउट बहाल करें</span>
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-[#163B39] cursor-pointer select-none w-fit rounded-xl bg-white border border-[#E2ECE8] px-3 py-2.5 min-h-10">
            <input
              type="checkbox"
              data-testid="customize-live-preview-toggle"
              checked={draftConfig.livePreviewAutoApply}
              onChange={e =>
                updateDraft(prev => ({
                  ...prev,
                  livePreviewAutoApply: e.target.checked
                }))
              }
              className="rounded border-[#E2ECE8] text-[#0F766E] focus:ring-[#0F766E]"
            />
            <span>तुरंत लाइव प्रीव्यू</span>
          </label>
        </div>

        {/* Status / Unsaved Indicator */}
        {(statusBanner || isDirty || isPreviewActive) && (
          <div
            data-testid="customize-status-banner"
            className="mx-3 sm:mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#CCFBF1]/40 border border-[#0F766E]/30 text-xs text-[#163B39]"
          >
            <div className="flex items-center gap-1.5 font-bold text-[#0F766E]">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {statusBanner ||
                  (isDirty
                    ? 'असहेजे गए ड्राफ्ट बदलाव मौजूद हैं — स्थायी रखने हेतु "बदलाव सेव करें" दबाएं।'
                    : 'लाइव प्रीव्यू सक्रिय है।')}
              </span>
            </div>
            <span className="text-[11px] text-[#4A6B68]">
              संस्करण v{draftConfig.version}
            </span>
          </div>
        )}

        {/* Studio Navigation Tabs */}
        <div
          role="tablist"
          aria-label="कस्टमाइजेशन विभाग"
          className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar p-3 sm:px-4 border-t border-[#E2ECE8] bg-white"
        >
          {[
            { id: 'size' as const, label: '1. आकार एवं संरेखण (Size & Align)', icon: Maximize2 },
            { id: 'reorder' as const, label: '2. क्रम बदलें (Drag & Drop Order)', icon: Move },
            { id: 'layout' as const, label: '3. पंक्ति एवं कॉलम (Rows & Columns)', icon: LayoutGrid },
            { id: 'navigation' as const, label: '4. नेविगेशन (Navigation)', icon: Compass },
            { id: 'screens' as const, label: '5. स्क्रीन लेआउट (Screen Layouts)', icon: MonitorSmartphone },
            { id: 'appearance' as const, label: '6. थीम, लोगो व फ़ॉन्ट', icon: SlidersHorizontal }
          ].map(tab => {
            const TabIcon = tab.icon;
            const active = activeStudioTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                data-testid={`studio-tab-${tab.id}`}
                onClick={() => setActiveStudioTab(tab.id)}
                className={`px-3.5 py-2.5 min-h-10 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-2xs'
                    : 'bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8] hover:bg-[#E2ECE8]/60'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span className="sm:hidden">{tab.id === 'size' ? 'आकार' : tab.id === 'reorder' ? 'क्रम' : tab.id === 'layout' ? 'लेआउट' : tab.id === 'navigation' ? 'नेविगेशन' : tab.id === 'screens' ? 'स्क्रीन' : 'रूप-रंग'}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeStudioTab === 'appearance' && (
        <section className="rounded-2xl border border-[#E2ECE8] bg-white p-4 space-y-5" aria-label="लोगो और फ़ॉन्ट कस्टमाइजेशन">
          <h2 className="font-extrabold text-[#163B39]">लोगो का आकार और फ़ॉन्ट</h2>
          
          <label className="block text-sm font-semibold">लोगो का आकार: {appearance.logoScale}%
            <input className="block w-full mt-2" type="range" min="70" max="150" step="5" value={appearance.logoScale}
              onChange={e => updateAppearance({ ...appearance, logoScale: Number(e.target.value) })} />
          </label>
          <div data-testid="appearance-live-logo-preview" className="flex items-center gap-3 p-3 border border-[#C69C45]/40 rounded-xl bg-[#FFFDF6]">
            <OfficialBrandLogo variant="emblem" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#163B39] leading-relaxed">ज्योतिषाचार्य गणेश बहुगुणा</p>
              <p className="text-xs text-[#4A6B68]">लोगो का लाइव आकार • {appearance.logoScale}%</p>
            </div>
          </div>
          <label className="block text-sm font-semibold">फ़ॉन्ट शैली
            <select className="block w-full mt-2 border rounded-lg p-2 bg-white" value={appearance.font}
              onChange={e => updateAppearance({ ...appearance, font: e.target.value as typeof appearance.font })}>
              <option value="noto">सुस्पष्ट हिंदी + English (ऑफ़लाइन Noto)</option>
              <option value="vesper">Vesper Libre (हिंदी + English)</option>
              <option value="sumana">Sumana (हिंदी + English)</option>
              <option value="serif">पारंपरिक देवनागरी सेरिफ़ (डिवाइस उपलब्धता पर)</option>
              <option value="system">डिवाइस सिस्टम फ़ॉन्ट</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">पूरे ऐप के अक्षरों का आकार: {appearance.textScale}%
            <input className="block w-full mt-2" type="range" min="90" max="150" step="5" value={appearance.textScale}
              onChange={e => updateAppearance({ ...appearance, textScale: Number(e.target.value) })} />
          </label>
          <div data-testid="appearance-live-text-preview" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-3 rounded-xl bg-[#F6FBF9] border border-[#DDE9E5]">
              <p className="text-xs font-bold text-[#4A6B68] mb-1">पहले • 100%</p>
              <p style={{ fontSize: '16px', lineHeight: 1.65 }} className="font-bold text-[#163B39]">एकादशी • षड्बल • Kundli 2026</p>
            </div>
            <div className="p-3 rounded-xl bg-[#E9F8F3] border border-[#76BCAF]">
              <p className="text-xs font-bold text-[#0F766E] mb-1">अब • {appearance.textScale}%</p>
              <p style={{ fontSize: `${(16 * appearance.textScale / 100).toFixed(1)}px`, lineHeight: 1.65 }} className="font-bold text-[#163B39]">एकादशी • षड्बल • Kundli 2026</p>
            </div>
          </div>
          {([
            ['palette', 'रंग योजना', [['classic','क्लासिक'],['royal','रॉयल गोल्ड'],['indigo','इंडिगो'],['rose','रोज़']]],
            ['density', 'स्पेसिंग', [['compact','कॉम्पैक्ट'],['normal','सामान्य'],['comfortable','खुला']]],
            ['corners', 'कार्ड के कोने', [['square','कम गोल'],['soft','मध्यम'],['round','अधिक गोल']]],
            ['motion', 'एनीमेशन', [['normal','सामान्य'],['reduced','कम एनीमेशन']]],
            ['contrast', 'कॉन्ट्रास्ट', [['standard','सामान्य'],['high','अधिक']]],
            ['buttonShape', 'बटन के कोने', [['square','सीधे'],['soft','मुलायम'],['pill','गोल']]],
            ['borders', 'बॉर्डर की मोटाई', [['subtle','हल्की'],['normal','सामान्य'],['strong','मोटी']]]
          ] as const).map(([key,label,items]) => (
            <label key={key} className="block text-sm font-semibold">{label}
              <select className="block w-full mt-2 border rounded-lg p-2 bg-white" value={appearance[key]}
                onChange={e => updateAppearance({ ...appearance, [key]: e.target.value })}>
                {items.map(([value,text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
          ))}
          <div data-testid="appearance-live-palette-preview" aria-label="चुनी गई थीम का वास्तविक रंग पूर्वावलोकन"
            className="rounded-xl border p-3 space-y-2" style={{
              background: getAppearancePaletteTokens(appearance.palette, appearance.contrast).surface,
              borderColor: getAppearancePaletteTokens(appearance.palette, appearance.contrast).border,
              color: getAppearancePaletteTokens(appearance.palette, appearance.contrast).ink
            }}>
            <strong className="text-sm block">वर्तमान रंग योजना का लाइव प्रीव्यू</strong>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded-lg px-3 py-2 text-xs font-bold" style={{
                background: getAppearancePaletteTokens(appearance.palette, appearance.contrast).accent, color: '#FFFFFF'
              }}>मुख्य बटन</span>
              <span className="rounded-lg border px-3 py-2 text-xs font-bold" style={{
                background: getAppearancePaletteTokens(appearance.palette, appearance.contrast).panel,
                borderColor: getAppearancePaletteTokens(appearance.palette, appearance.contrast).border,
                color: getAppearancePaletteTokens(appearance.palette, appearance.contrast).ink
              }}>होम कार्ड • कुंडली</span>
            </div>
            
          </div>
          <p className="text-xs text-[#4A6B68]">रंग और फ़ॉन्ट तुरंत सेव होते हैं; लेआउट के लिए ‘बदलाव सेव करें’ दबाएँ।</p>
          <button type="button" className="border rounded-lg px-3 py-2 font-bold text-sm"
            onClick={() => updateAppearance({ ...DEFAULT_APPEARANCE })}>डिफॉल्ट रूप बहाल करें</button>
        </section>
      )}

      {/* SECTION 1: COMPONENT SIZE & ALIGNMENT */}
      {activeStudioTab === 'size' && (
        <div
          data-testid="studio-panel-size"
          className="bg-white rounded-[22px] p-3 sm:p-5 border border-[#DAE9E3] shadow-sm space-y-5 min-w-0"
        >
          <div className="flex items-start gap-3 px-1">
            <div className="rounded-xl bg-[#CCFBF1] text-[#0F766E] p-2.5 shrink-0">
              <Maximize2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#163B39]">आकार और संरेखण</h2>
              
            </div>
          </div>

          {/* Global Preset Row */}
          <section aria-label="संपूर्ण ऐप आकार प्रीसेट" className="bg-[#F6FBF9] p-3.5 sm:p-4 rounded-2xl border border-[#DCEBE5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 text-[11px] font-extrabold text-white bg-[#0F766E] rounded-full">1</span>
                  <h3 className="text-sm font-extrabold text-[#163B39]">संपूर्ण ऐप का आकार</h3>
                </div>
                <p className="text-[11px] text-[#4A6B68] mt-1.5">सभी कंपोनेंट पर एक जैसा प्रीसेट लागू करें।</p>
              </div>
              {globalActivePreset && <span data-testid="selected-global-preset" className="shrink-0 rounded-full px-2.5 py-1 bg-[#DBF5EC] text-[#0F766E] text-[10px] font-bold">चयनित</span>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['small', 'medium', 'large'] as const).map(preset => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`global-preset-${preset}`}
                  aria-pressed={globalActivePreset === preset}
                  onClick={() => {
                    applyPresetToComponent('all', preset);
                    showFeedback(`संपूर्ण ऐप प्रीसेट (${preset}) ड्राफ्ट में चुना गया`);
                  }}
                  className={`min-h-11 px-2 py-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${globalActivePreset === preset ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm' : 'bg-white hover:bg-[#CCFBF1]/40 border-[#DCE7E2] text-[#163B39]'}`}
                >
                  {preset === 'small' ? 'छोटा' : preset === 'medium' ? 'सामान्य' : 'बड़ा'}
                </button>
              ))}
            </div>
          </section>

          {/* Component Selector Grid */}
          <section aria-label="कंपोनेंट चयन" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 text-[11px] font-extrabold text-white bg-[#0F766E] rounded-full">2</span>
                <h3 className="text-sm font-extrabold text-[#163B39]">कंपोनेंट चुनें</h3>
              </div>
              <span className="rounded-full px-2.5 py-1 bg-[#F0F7F4] text-[#4A6B68] text-[10px] font-bold">{COMPONENT_METADATA.length} श्रेणियाँ</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
              {COMPONENT_METADATA.map(meta => {
                const isSel = selectedComponent === meta.type;
                const compState = draftConfig.componentStyles[meta.type];
                return (
                  <button
                    key={meta.type}
                    type="button"
                    data-testid={`select-component-${meta.type}`}
                    aria-pressed={isSel}
                    title={meta.labelHindi}
                    onClick={() => setSelectedComponent(meta.type)}
                    className={`min-w-0 min-h-[76px] p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isSel
                        ? 'bg-[#0F766E] text-white border-[#0F766E] ring-2 ring-[#85D6C4] ring-offset-1 shadow-sm'
                        : 'bg-[#F8FBFA] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#F0F8F5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5 w-full">
                      <span className="text-[12px] font-extrabold leading-snug break-words min-w-0">{meta.labelHindi.replace(/\s*\([^)]*\)/g, '')}</span>
                      {isSel && <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    </div>
                    <div className={`text-[10px] leading-snug ${isSel ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                      {compState.heightPx}px ऊँचाई · {compState.fontSizePx}px फ़ॉन्ट
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Detailed Sliders & Controls for Selected Component */}
          <section aria-label="चुने हुए कंपोनेंट की सेटिंग" className="p-3.5 sm:p-5 rounded-2xl bg-[#F6FBF9] border border-[#DCEBE5] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCEBE5] pb-3">
              <div className="flex items-start gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-6 h-6 text-[11px] font-extrabold text-white bg-[#0F766E] rounded-full shrink-0">3</span>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-[#163B39]">{activeCompMeta.labelHindi}</h3>
                  <p className="text-[11px] text-[#4A6B68] mt-1 leading-relaxed">{activeCompMeta.descriptionHindi}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 w-full sm:w-auto" aria-label="चुने हुए कंपोनेंट का प्रीसेट">
                {(['small', 'medium', 'large'] as const).map(preset => (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`component-preset-${preset}`}
                    aria-pressed={activeCompTokens.preset === preset}
                    onClick={() => applyPresetToComponent(selectedComponent, preset)}
                    className={`flex-1 sm:flex-none min-h-9 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      activeCompTokens.preset === preset
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-[#E2ECE8] text-[#163B39]'
                    }`}
                  >
                    {preset === 'small' ? 'Small' : preset === 'medium' ? 'Medium' : 'Large'}
                  </button>
                ))}
              </div>
            </div>

            <div className="sticky top-2 z-20 sm:static space-y-3 bg-white rounded-2xl border border-[#B9DCCF] p-3 sm:p-4 shadow-sm" data-testid="selected-component-mini-preview">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#163B39]">बदलाव की लाइव तुलना</p>
                  <p className="text-[11px] text-[#58716E] mt-1 leading-relaxed">स्लाइडर हिलाते ही नीचे वाला नमूना उसी समय छोटा या बड़ा होगा।</p>
                </div>
                <span className="bg-[#E6F6F0] text-[#0F766E] font-extrabold text-[10px] px-2 py-1 rounded-full">सटीक px आकार</span>
              </div>

              <div className="grid grid-cols-2 gap-2" data-testid="before-after-live-size-preview">
                <div className="min-w-0 rounded-xl border border-[#E2ECE8] bg-[#F8FAF9] p-2.5">
                  <p className="text-[11px] font-extrabold text-[#4A6B68]">पहले <span className="font-normal">(सेव किया)</span></p>
                  <div className="overflow-x-auto min-w-0 min-h-[106px] flex items-center justify-start py-2" data-testid="saved-size-sample">
                    <LiveComponentSizeSample component={selectedComponent} tokens={savedCompTokens} />
                  </div>
                  <p className="text-[10px] text-[#58716E] text-center">फ़ॉन्ट {savedCompTokens.fontSizePx}px · आइकॉन {savedCompTokens.iconSizePx}px</p>
                </div>
                <div className="min-w-0 rounded-xl border border-[#8DD4BB] bg-[#F0FCF6] p-2.5">
                  <p className="text-[11px] font-extrabold text-[#0F766E]">अब <span className="font-normal">(आपका बदलाव)</span></p>
                  <div className="overflow-x-auto min-w-0 min-h-[106px] flex items-center justify-start py-2" data-testid="draft-size-sample">
                    <LiveComponentSizeSample component={selectedComponent} tokens={activeCompTokens} />
                  </div>
                  <p className="text-[10px] text-[#0F766E] text-center">फ़ॉन्ट {activeCompTokens.fontSizePx}px · आइकॉन {activeCompTokens.iconSizePx}px</p>
                </div>
              </div>
              
            </div>

            <div role="tablist" aria-label="कंपोनेंट नियंत्रण समूह" className="grid grid-cols-2 gap-1.5 p-1 bg-[#EAF4F0] rounded-xl">
              <button type="button" role="tab" aria-selected={sizeControlGroup === 'dimensions'} data-testid="size-controls-dimensions"
                onClick={() => setSizeControlGroup('dimensions')}
                className={`min-h-10 rounded-lg px-2 py-2 text-xs font-extrabold ${sizeControlGroup === 'dimensions' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-[#4A6B68]'}`}>
                आकार व फ़ॉन्ट
              </button>
              <button type="button" role="tab" aria-selected={sizeControlGroup === 'spacing'} data-testid="size-controls-spacing"
                onClick={() => setSizeControlGroup('spacing')}
                className={`min-h-10 rounded-lg px-2 py-2 text-xs font-extrabold ${sizeControlGroup === 'spacing' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-[#4A6B68]'}`}>
                स्पेसिंग व संरेखण
              </button>
            </div>

            <div role="tabpanel" aria-label="आकार व फ़ॉन्ट नियंत्रण" className={`${sizeControlGroup === 'dimensions' ? 'grid' : 'hidden'} grid-cols-1 min-[430px]:grid-cols-2 lg:grid-cols-3 gap-3 text-xs`}>
              {/* Width Scale */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-width-scale">चौड़ाई अनुपात (Width %)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.widthScale}%</span>
                </div>
                <input
                  id="ctrl-width-scale"
                  data-testid="control-width-scale"
                  type="range"
                  min={75}
                  max={130}
                  value={activeCompTokens.widthScale}
                  onChange={e => handleTokenChange('widthScale', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="widthScale" />
              </div>

              {/* Height */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-height-px">ऊँचाई (Height px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.heightPx}px</span>
                </div>
                <input
                  id="ctrl-height-px"
                  data-testid="control-height-px"
                  type="range"
                  min={activeCompMeta.minHeight}
                  max={activeCompMeta.maxHeight}
                  value={activeCompTokens.heightPx}
                  onChange={e => handleTokenChange('heightPx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="heightPx" />
              </div>

              {/* Font Size */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-font-px">फ़ॉन्ट आकार (Font Size px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.fontSizePx}px</span>
                </div>
                <input
                  id="ctrl-font-px"
                  data-testid="control-font-size-px"
                  type="range"
                  min={10}
                  max={22}
                  value={activeCompTokens.fontSizePx}
                  onChange={e => handleTokenChange('fontSizePx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="fontSizePx" />
              </div>

              {/* Icon Size */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-icon-px">आइकॉन आकार (Icon Size px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.iconSizePx}px</span>
                </div>
                <input
                  id="ctrl-icon-px"
                  data-testid="control-icon-size-px"
                  type="range"
                  min={12}
                  max={36}
                  value={activeCompTokens.iconSizePx}
                  onChange={e => handleTokenChange('iconSizePx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="iconSizePx" />
              </div>

            </div>

            <div role="tabpanel" aria-label="स्पेसिंग व संरेखण नियंत्रण" className={`${sizeControlGroup === 'spacing' ? 'grid' : 'hidden'} grid-cols-1 min-[430px]:grid-cols-2 lg:grid-cols-3 gap-3 text-xs`}>

              {/* Internal Padding */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-padding-px">आंतरिक पैडिंग (Padding px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.paddingPx}px</span>
                </div>
                <input
                  id="ctrl-padding-px"
                  data-testid="control-padding-px"
                  type="range"
                  min={4}
                  max={32}
                  value={activeCompTokens.paddingPx}
                  onChange={e => handleTokenChange('paddingPx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="paddingPx" />
              </div>

              {/* Outer Spacing */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-spacing-px">बाहरी अंतराल (Spacing px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.spacingPx}px</span>
                </div>
                <input
                  id="ctrl-spacing-px"
                  data-testid="control-spacing-px"
                  type="range"
                  min={4}
                  max={28}
                  value={activeCompTokens.spacingPx}
                  onChange={e => handleTokenChange('spacingPx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="spacingPx" />
              </div>

              {/* Corner Radius */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <div className="flex justify-between font-bold text-[#163B39]">
                  <label htmlFor="ctrl-radius-px">कोने की गोलाई (Radius px)</label>
                  <span className="text-[#0F766E]">{activeCompTokens.cornerRadiusPx}px</span>
                </div>
                <input
                  id="ctrl-radius-px"
                  data-testid="control-radius-px"
                  type="range"
                  min={4}
                  max={28}
                  value={activeCompTokens.cornerRadiusPx}
                  onChange={e => handleTokenChange('cornerRadiusPx', Number(e.target.value))}
                  className="w-full accent-[#0F766E]"
                />
                <SizeValueDifference before={savedCompTokens} after={activeCompTokens} field="cornerRadiusPx" />
              </div>

              {/* Horizontal Alignment */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <span className="block font-bold text-[#163B39]">क्षैतिज संरेखण (Horizontal Align)</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['left', 'center', 'right'] as HorizontalAlignment[]).map(align => (
                    <button
                      key={align}
                      type="button"
                      data-testid={`control-halign-${align}`}
                      aria-pressed={activeCompTokens.horizontalAlign === align}
                      onClick={() => handleTokenChange('horizontalAlign', align)}
                      className={`py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                        activeCompTokens.horizontalAlign === align
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8]'
                      }`}
                    >
                      {align === 'left' ? 'बाएँ' : align === 'center' ? 'मध्य' : 'दाएँ'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 text-[10px] text-[#58716E] pt-1">
                  <span>पहले: {savedCompTokens.horizontalAlign === 'left' ? 'बाएँ' : savedCompTokens.horizontalAlign === 'right' ? 'दाएँ' : 'मध्य'}</span>
                  <span className="text-[#0F766E] font-bold">अब: {activeCompTokens.horizontalAlign === 'left' ? 'बाएँ' : activeCompTokens.horizontalAlign === 'right' ? 'दाएँ' : 'मध्य'}</span>
                </div>
              </div>

              {/* Vertical Alignment */}
              <div className="bg-white p-3 rounded-xl border border-[#E2ECE8] space-y-1.5">
                <span className="block font-bold text-[#163B39]">लम्बवत संरेखण (Vertical Align)</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['top', 'center', 'bottom'] as VerticalAlignment[]).map(valign => (
                    <button
                      key={valign}
                      type="button"
                      data-testid={`control-valign-${valign}`}
                      aria-pressed={activeCompTokens.verticalAlign === valign}
                      onClick={() => handleTokenChange('verticalAlign', valign)}
                      className={`py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                        activeCompTokens.verticalAlign === valign
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8]'
                      }`}
                    >
                      {valign === 'top' ? 'ऊपर' : valign === 'center' ? 'मध्य' : 'नीचे'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 text-[10px] text-[#58716E] pt-1">
                  <span>पहले: {savedCompTokens.verticalAlign === 'top' ? 'ऊपर' : savedCompTokens.verticalAlign === 'bottom' ? 'नीचे' : 'मध्य'}</span>
                  <span className="text-[#0F766E] font-bold">अब: {activeCompTokens.verticalAlign === 'top' ? 'ऊपर' : activeCompTokens.verticalAlign === 'bottom' ? 'नीचे' : 'मध्य'}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: REORDER COMPONENTS (DRAG & DROP + QUICK ACTIONS) */}
      {activeStudioTab === 'reorder' && (
        <div
          data-testid="studio-panel-reorder"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-4"
        >
          {/* List Selector */}
          <div>
            <label className="block text-xs font-extrabold text-[#163B39] mb-2">
              क्रम बदलने के लिए सूची चुनें (Select List to Reorder):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {REORDER_LIST_OPTIONS.map(opt => {
                const active = selectedReorderKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-testid={`reorder-select-${opt.key}`}
                    onClick={() => setSelectedReorderKey(opt.key)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.titleHindi}</div>
                    <div className={`text-[10px] mt-0.5 line-clamp-1 ${active ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                      {opt.subtitleHindi}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Reorder Actions for Kundli Categories */}
          {selectedReorderKey === 'kundliCategoryOrder' && (
            <div className="bg-[#F6FBF9] p-3 rounded-xl border border-[#E2ECE8] space-y-2">
              <span className="block text-xs font-extrabold text-[#163B39]">
                त्वरित क्रम संयोजन (Quick Reorder Actions):
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="quick-move-dasha-before-planets"
                  onClick={() => moveSpecificIdBefore('kundliCategoryOrder', 'Dasha', 'Planets')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2ECE8] hover:border-[#0F766E] text-xs font-bold text-[#163B39] cursor-pointer"
                >
                  दशा को ग्रह से पहले रखें
                </button>
                <button
                  type="button"
                  data-testid="quick-move-dasha-first"
                  onClick={() => moveSpecificIdToEdge('kundliCategoryOrder', 'Dasha', 'first')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2ECE8] hover:border-[#0F766E] text-xs font-bold text-[#163B39] cursor-pointer"
                >
                  दशा को प्रथम स्थान पर लाएं
                </button>
                <button
                  type="button"
                  data-testid="quick-move-ashtakavarga-before-shadbala"
                  onClick={() => moveSpecificIdBefore('kundliCategoryOrder', 'Ashtakavarga', 'Shadbala')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2ECE8] hover:border-[#0F766E] text-xs font-bold text-[#163B39] cursor-pointer"
                >
                  अष्टकवर्ग को षड्बल से ऊपर रखें
                </button>
                <button
                  type="button"
                  data-testid="quick-move-ashtakavarga-last"
                  onClick={() => moveSpecificIdToEdge('kundliCategoryOrder', 'Ashtakavarga', 'last')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2ECE8] hover:border-[#0F766E] text-xs font-bold text-[#163B39] cursor-pointer"
                >
                  अष्टकवर्ग को अंतिम स्थान पर रखें
                </button>
              </div>
            </div>
          )}

          {/* Drag-and-Drop + Accessible Reorder List */}
          <div
            data-testid={`reorder-list-${selectedReorderKey}`}
            className="space-y-2"
          >
            {currentOrderedList.map((itemId, index) => {
              const isBeingDragged = draggedIndex === index;
              const isDragTarget = dragOverIndex === index;
              return (
                <div
                  key={itemId}
                  data-testid={`reorder-item-${itemId}`}
                  data-index={index}
                  draggable
                  onDragStart={() => setDraggedIndex(index)}
                  onDragOver={e => {
                    e.preventDefault();
                    if (dragOverIndex !== index) setDragOverIndex(index);
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === index) setDragOverIndex(null);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    if (draggedIndex !== null && draggedIndex !== index) {
                      reorderList(selectedReorderKey, draggedIndex, index);
                    }
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border transition-colors select-none ${
                    isBeingDragged
                      ? 'opacity-50 bg-[#CCFBF1]/30 border-[#0F766E]'
                      : isDragTarget
                        ? 'bg-[#CCFBF1]/40 border-[#0F766E] ring-1 ring-[#0F766E]'
                        : 'bg-[#F6FBF9] border-[#E2ECE8] hover:border-[#0F766E]/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GripVertical className="w-4 h-4 text-[#4A6B68] cursor-grab shrink-0" />
                    <span className="w-6 h-6 rounded-lg bg-white border border-[#E2ECE8] text-[11px] font-extrabold text-[#0F766E] flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <strong className="text-xs sm:text-sm font-extrabold text-[#163B39] block truncate">
                        {ITEM_LABELS_HINDI[itemId] || itemId}
                      </strong>
                      <span className="text-[10px] font-mono text-[#4A6B68]">ID: {itemId}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`${ITEM_LABELS_HINDI[itemId] || itemId} को प्रथम स्थान पर लाएं`}
                      data-testid={`move-first-${itemId}`}
                      disabled={index === 0}
                      onClick={() => reorderList(selectedReorderKey, index, 0)}
                      className="p-1.5 rounded-lg bg-white border border-[#E2ECE8] disabled:opacity-35 hover:border-[#0F766E] text-[#163B39] cursor-pointer"
                      title="प्रथम स्थान पर लाएं"
                    >
                      <ChevronsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${ITEM_LABELS_HINDI[itemId] || itemId} ऊपर करें`}
                      data-testid={`move-up-${itemId}`}
                      disabled={index === 0}
                      onClick={() => reorderList(selectedReorderKey, index, index - 1)}
                      className="p-1.5 rounded-lg bg-white border border-[#E2ECE8] disabled:opacity-35 hover:border-[#0F766E] text-[#163B39] cursor-pointer"
                      title="एक स्थान ऊपर करें"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${ITEM_LABELS_HINDI[itemId] || itemId} नीचे करें`}
                      data-testid={`move-down-${itemId}`}
                      disabled={index === currentOrderedList.length - 1}
                      onClick={() => reorderList(selectedReorderKey, index, index + 1)}
                      className="p-1.5 rounded-lg bg-white border border-[#E2ECE8] disabled:opacity-35 hover:border-[#0F766E] text-[#163B39] cursor-pointer"
                      title="एक स्थान नीचे करें"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${ITEM_LABELS_HINDI[itemId] || itemId} को अंतिम स्थान पर लाएं`}
                      data-testid={`move-last-${itemId}`}
                      disabled={index === currentOrderedList.length - 1}
                      onClick={() =>
                        reorderList(selectedReorderKey, index, currentOrderedList.length - 1)
                      }
                      className="p-1.5 rounded-lg bg-white border border-[#E2ECE8] disabled:opacity-35 hover:border-[#0F766E] text-[#163B39] cursor-pointer"
                      title="अंतिम स्थान पर लाएं"
                    >
                      <ChevronsDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: CUSTOMIZE ROWS & COLUMNS */}
      {activeStudioTab === 'layout' && (
        <div
          data-testid="studio-panel-layout"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-5"
        >
          <div>
            <h2 className="text-sm font-extrabold text-[#163B39]">पंक्ति और कॉलम</h2>
            
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                key: 'homePrimaryLayout' as const,
                title: 'होम स्क्रीन मुख्य कार्ड्स लेआउट (Home Primary Cards)',
                desc: '8 मुख्य ज्योतिष मॉड्यूल कार्ड्स की पंक्ति/कॉलम व्यवस्था'
              },
              {
                key: 'homeSecondaryLayout' as const,
                title: 'होम स्क्रीन अतिरिक्त उपकरण लेआउट (Home Secondary Tools)',
                desc: 'अतिरिक्त अनुसंधान उपकरणों की पंक्ति/कॉलम व्यवस्था'
              },
              {
                key: 'kundliD1NavLayout' as const,
                title: 'D1 संक्षिप्त नेविगेशन बॉक्स लेआउट (D1 Compact Boxes)',
                desc: 'D1 चार्ट के नीचे स्थित नेविगेशन बॉक्स की पंक्ति/कॉलम व्यवस्था'
              },
              {
                key: 'kundliArudhaLayout' as const,
                title: 'आरूढ़ एवं इंदु लग्न कार्ड लेआउट (Arudha & Indu Cards)',
                desc: '1-कॉलम या 2-कॉलम साइड-बाय-साइड कार्ड व्यवस्था'
              }
            ].map(section => {
              const currentMode = draftConfig.layouts[section.key];
              return (
                <div
                  key={section.key}
                  className="p-3.5 rounded-2xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-2.5"
                >
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#163B39]">
                      {section.title}
                    </h3>
                    <p className="text-[11px] text-[#4A6B68]">{section.desc}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ARRANGEMENT_OPTIONS.map(opt => (
                      <button
                        key={opt.mode}
                        type="button"
                        data-testid={`layout-${section.key}-${opt.mode}`}
                        onClick={() =>
                          updateDraft(prev => ({
                            ...prev,
                            layouts: {
                              ...prev.layouts,
                              [section.key]: opt.mode
                            }
                          }))
                        }
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-left cursor-pointer ${
                          currentMode === opt.mode
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-white border border-[#E2ECE8] text-[#163B39] hover:border-[#0F766E]'
                        }`}
                      >
                        {opt.labelHindi}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: CUSTOMIZE NAVIGATION */}
      {activeStudioTab === 'navigation' && (
        <div
          data-testid="studio-panel-navigation"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-sm font-extrabold text-[#163B39]">
              नेविगेशन एवं टैब कस्टमाइजेशन (Navigation & Tab Controls)
            </h2>
            
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {/* Tab Height */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1.5">
              <div className="flex justify-between font-bold text-[#163B39]">
                <label htmlFor="nav-tab-height">टैब ऊँचाई (Tab Height)</label>
                <span className="text-[#0F766E]">{draftConfig.navigation.tabHeightPx}px</span>
              </div>
              <input
                id="nav-tab-height"
                data-testid="nav-tab-height-input"
                type="range"
                min={30}
                max={60}
                value={draftConfig.navigation.tabHeightPx}
                onChange={e =>
                  updateDraft(prev => ({
                    ...prev,
                    navigation: { ...prev.navigation, tabHeightPx: Number(e.target.value) }
                  }))
                }
                className="w-full accent-[#0F766E]"
              />
            </div>

            {/* Tab Min Width */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1.5">
              <div className="flex justify-between font-bold text-[#163B39]">
                <label htmlFor="nav-tab-width">टैब न्यूनतम चौड़ाई (Tab Width)</label>
                <span className="text-[#0F766E]">{draftConfig.navigation.tabMinWidthPx}px</span>
              </div>
              <input
                id="nav-tab-width"
                data-testid="nav-tab-width-input"
                type="range"
                min={56}
                max={160}
                value={draftConfig.navigation.tabMinWidthPx}
                onChange={e =>
                  updateDraft(prev => ({
                    ...prev,
                    navigation: { ...prev.navigation, tabMinWidthPx: Number(e.target.value) }
                  }))
                }
                className="w-full accent-[#0F766E]"
              />
            </div>

            {/* Tab Spacing */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1.5">
              <div className="flex justify-between font-bold text-[#163B39]">
                <label htmlFor="nav-tab-spacing">टैब के बीच दूरी (Tab Spacing)</label>
                <span className="text-[#0F766E]">{draftConfig.navigation.tabSpacingPx}px</span>
              </div>
              <input
                id="nav-tab-spacing"
                data-testid="nav-tab-spacing-input"
                type="range"
                min={2}
                max={20}
                value={draftConfig.navigation.tabSpacingPx}
                onChange={e =>
                  updateDraft(prev => ({
                    ...prev,
                    navigation: { ...prev.navigation, tabSpacingPx: Number(e.target.value) }
                  }))
                }
                className="w-full accent-[#0F766E]"
              />
            </div>

            {/* Nav Button Size */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1.5">
              <div className="flex justify-between font-bold text-[#163B39]">
                <label htmlFor="nav-btn-size">नेविगेशन बटन आकार (Nav Button Size)</label>
                <span className="text-[#0F766E]">{draftConfig.navigation.navButtonSizePx}px</span>
              </div>
              <input
                id="nav-btn-size"
                data-testid="nav-button-size-input"
                type="range"
                min={32}
                max={64}
                value={draftConfig.navigation.navButtonSizePx}
                onChange={e =>
                  updateDraft(prev => ({
                    ...prev,
                    navigation: { ...prev.navigation, navButtonSizePx: Number(e.target.value) }
                  }))
                }
                className="w-full accent-[#0F766E]"
              />
            </div>

            {/* Tab Label Font Size */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1.5">
              <div className="flex justify-between font-bold text-[#163B39]">
                <label htmlFor="nav-font-size">टैब लेबल फ़ॉन्ट आकार (Tab Font Size)</label>
                <span className="text-[#0F766E]">{draftConfig.navigation.tabFontSizePx}px</span>
              </div>
              <input
                id="nav-font-size"
                data-testid="nav-tab-font-size-input"
                type="range"
                min={10}
                max={18}
                value={draftConfig.navigation.tabFontSizePx}
                onChange={e =>
                  updateDraft(prev => ({
                    ...prev,
                    navigation: { ...prev.navigation, tabFontSizePx: Number(e.target.value) }
                  }))
                }
                className="w-full accent-[#0F766E]"
              />
            </div>

            {/* Icon & Text Visibility */}
            <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-2">
              <span className="block font-bold text-[#163B39]">आइकॉन एवं टेक्स्ट दृश्यता</span>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="nav-show-icons-checkbox"
                    checked={draftConfig.navigation.showIcons}
                    onChange={e =>
                      updateDraft(prev => ({
                        ...prev,
                        navigation: { ...prev.navigation, showIcons: e.target.checked }
                      }))
                    }
                  />
                  <span>आइकॉन दिखाएं</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="nav-show-labels-checkbox"
                    checked={draftConfig.navigation.showLabels}
                    onChange={e =>
                      updateDraft(prev => ({
                        ...prev,
                        navigation: { ...prev.navigation, showLabels: e.target.checked }
                      }))
                    }
                  />
                  <span>टेक्स्ट दिखाएं</span>
                </label>
              </div>
            </div>
          </div>

          {/* Selected-tab indicator style */}
          <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-2">
            <span className="block text-xs font-extrabold text-[#163B39]">
              चयनित टैब संकेतक शैली (Selected-Tab Indicator Style):
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'pill', label: 'पिल बैकग्राउंड (Filled Pill)' },
                  { id: 'underline', label: 'निचली रेखा (Bottom Underline)' },
                  { id: 'gold-border', label: 'स्वर्ण बॉर्डर (Gold Ring)' },
                  { id: 'solid-gold', label: 'स्वर्ण फिल (Solid Gold)' }
                ] as ReadonlyArray<{ id: SelectedTabIndicatorStyle; label: string }>
              ).map(styleOpt => (
                <button
                  key={styleOpt.id}
                  type="button"
                  data-testid={`nav-indicator-${styleOpt.id}`}
                  onClick={() =>
                    updateDraft(prev => ({
                      ...prev,
                      navigation: { ...prev.navigation, selectedIndicatorStyle: styleOpt.id }
                    }))
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    draftConfig.navigation.selectedIndicatorStyle === styleOpt.id
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-white border border-[#E2ECE8] text-[#163B39]'
                  }`}
                >
                  {styleOpt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: INDIVIDUAL SCREENS ARCHITECTURE */}
      {activeStudioTab === 'screens' && (
        <div
          data-testid="studio-panel-screens"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-sm font-extrabold text-[#163B39]">स्क्रीन लेआउट</h2>
            
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {ALL_CUSTOMIZABLE_SCREENS.map(scr => {
              const active = selectedScreenId === scr.id;
              const cfg = draftConfig.screenLayouts[scr.id];
              return (
                <button
                  key={scr.id}
                  type="button"
                  data-testid={`screen-select-${scr.id}`}
                  onClick={() => setSelectedScreenId(scr.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    active
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F6FBF9] text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                  }`}
                >
                  <div className="text-xs font-extrabold truncate">{scr.labelHindi}</div>
                  <div className={`text-[10px] mt-0.5 ${active ? 'text-[#CCFBF1]' : 'text-[#4A6B68]'}`}>
                    मोड: {cfg.arrangement} · गैप: {cfg.gapPx}px
                  </div>
                </button>
              );
            })}
          </div>

          {(() => {
            const scrMeta =
              ALL_CUSTOMIZABLE_SCREENS.find(s => s.id === selectedScreenId) ||
              ALL_CUSTOMIZABLE_SCREENS[0];
            const scrCfg = draftConfig.screenLayouts[selectedScreenId];
            return (
              <div className="p-4 rounded-2xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-3">
                <h3 className="text-sm font-extrabold text-[#163B39]">{scrMeta.labelHindi}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ARRANGEMENT_OPTIONS.map(opt => (
                    <button
                      key={opt.mode}
                      type="button"
                      data-testid={`screen-arrangement-${opt.mode}`}
                      onClick={() =>
                        updateDraft(prev => ({
                          ...prev,
                          screenLayouts: {
                            ...prev.screenLayouts,
                            [selectedScreenId]: {
                              ...prev.screenLayouts[selectedScreenId],
                              arrangement: opt.mode
                            }
                          }
                        }))
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        scrCfg.arrangement === opt.mode
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-white border border-[#E2ECE8] text-[#163B39]'
                      }`}
                    >
                      {opt.labelHindi}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* LIVE INTERACTIVE PREVIEW SANDBOX */}
      <div
        data-testid="customize-live-preview-box"
        className="bg-white rounded-[22px] p-3.5 sm:p-5 border border-[#DAE9E3] shadow-sm space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2.5">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#0F766E]" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#163B39]">लाइव प्रीव्यू</h3>
          </div>
          <span className="text-[11px] font-bold text-[#0F766E] bg-[#E8F7F2] rounded-full px-2.5 py-1">
            पहली श्रेणी: {ITEM_LABELS_HINDI[draftConfig.kundliCategoryOrder[0]] || draftConfig.kundliCategoryOrder[0]}
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-[#4A6B68]">चुने हुए आकार और क्रम का नमूना नीचे देखें। पसंद आने पर ऊपर <strong>बदलाव सेव करें</strong> दबाएँ।</p>

        {/* Preview of Customized Category Tabs */}
        <div
          className="flex items-center overflow-x-auto whitespace-nowrap no-scrollbar py-1"
          style={{ gap: `${draftConfig.navigation.tabSpacingPx}px` }}
        >
          {draftConfig.kundliCategoryOrder.slice(0, 6).map((catKey, idx) => {
            const isFirst = idx === 0;
            const ind = draftConfig.navigation.selectedIndicatorStyle;
            const activeClass =
              ind === 'underline'
                ? 'bg-[#F6FBF9] text-[#0F766E] border-b-3 border-b-[#0F766E] rounded-none'
                : ind === 'gold-border'
                  ? 'bg-white text-[#163B39] border-2 border-[#C69C45] ring-2 ring-[#C69C45]/30'
                  : ind === 'solid-gold'
                    ? 'bg-[#C69C45] text-white border border-[#9A7728]'
                    : 'bg-[#0F766E] text-white border border-[#0F766E]';
            return (
              <div
                key={catKey}
                style={{
                  minHeight: `${draftConfig.navigation.tabHeightPx}px`,
                  minWidth: `${draftConfig.navigation.tabMinWidthPx}px`,
                  fontSize: `${draftConfig.navigation.tabFontSizePx}px`,
                  paddingLeft: `${draftConfig.componentStyles.tabs.paddingPx}px`,
                  paddingRight: `${draftConfig.componentStyles.tabs.paddingPx}px`,
                  borderRadius:
                    ind === 'underline'
                      ? '4px 4px 0 0'
                      : `${draftConfig.componentStyles.tabs.cornerRadiusPx}px`
                }}
                className={`inline-flex items-center justify-center font-extrabold shrink-0 ${
                  isFirst ? activeClass : 'bg-[#F6FBF9] text-[#4A6B68] border border-[#E2ECE8]'
                }`}
              >
                {draftConfig.navigation.showLabels
                  ? (ITEM_LABELS_HINDI[catKey] || catKey).split(' (')[0]
                  : catKey.slice(0, 2)}
              </div>
            );
          })}
        </div>

        {/* Preview of Customized Cards & Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 min-w-0">
          {draftConfig.homePrimaryCardsOrder.slice(0, 4).map(cardId => (
            <div
              key={cardId}
              style={{
                minHeight: `${Math.round(draftConfig.componentStyles.cards.heightPx * 0.75)}px`,
                padding: `${draftConfig.componentStyles.cards.paddingPx}px`,
                borderRadius: `${draftConfig.componentStyles.cards.cornerRadiusPx}px`,
                fontSize: `${draftConfig.componentStyles.cards.fontSizePx}px`
              }}
              className="bg-[#F6FBF9] border border-[#E2ECE8] flex flex-col items-center justify-center text-center font-extrabold text-[#163B39]"
            >
              <span>{(ITEM_LABELS_HINDI[cardId] || cardId).split(' (')[0]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
