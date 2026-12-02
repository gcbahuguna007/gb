/**
 * PHASE 1 — GLOBAL APPLICATION CUSTOMIZATION ENGINE
 * Provides versioned, strongly-typed UI customization configuration,
 * safe migrations, clamped component size limits, drag-and-drop / list
 * reordering helpers, row/column layout presets, and local persistence.
 *
 * Strictly decoupled from astrology calculation engines, saved Kundlis,
 * and birth data caches.
 */

export const CUSTOMIZATION_SCHEMA_VERSION = 1;
export const CUSTOMIZATION_STORAGE_KEY = 'jyotish_app_customization_v1';

export type SizePreset = 'small' | 'medium' | 'large' | 'custom';
export type HorizontalAlignment = 'left' | 'center' | 'right';
export type VerticalAlignment = 'top' | 'center' | 'bottom';

export type LayoutArrangementMode =
  | '1-col'
  | '2-col'
  | '3-col'
  | 'row'
  | 'list'
  | 'grid'
  | 'full-width'
  | 'compact';

export type SelectedTabIndicatorStyle =
  | 'pill'
  | 'underline'
  | 'gold-border'
  | 'solid-gold';

export type CustomizableComponentType =
  | 'tabs'
  | 'buttons'
  | 'cards'
  | 'navbars'
  | 'headings'
  | 'charts'
  | 'panels'
  | 'tables'
  | 'text'
  | 'spacing'
  | 'icons';

export type CustomizableScreenId =
  | 'home'
  | 'kundli-input'
  | 'kundli-result'
  | 'd1-chart'
  | 'planets'
  | 'dasha'
  | 'gochar'
  | 'shadbala'
  | 'ashtakavarga'
  | 'shodashvarga'
  | 'kp'
  | 'jaimini'
  | 'panchang'
  | 'muhurat'
  | 'matching'
  | 'btr'
  | 'sankalp'
  | 'disha'
  | 'pdf'
  | 'post-studio'
  | 'tools'
  | 'admin';

export interface ComponentStyleTokens {
  preset: SizePreset;
  widthScale: number; // 75 to 130 (%)
  heightPx: number; // clamped per component
  fontSizePx: number; // 10 to 22 (px)
  iconSizePx: number; // 12 to 36 (px)
  paddingPx: number; // 4 to 32 (px)
  spacingPx: number; // 4 to 28 (px)
  cornerRadiusPx: number; // 4 to 28 (px)
  horizontalAlign: HorizontalAlignment;
  verticalAlign: VerticalAlignment;
}

export interface NavigationCustomizationConfig {
  tabHeightPx: number; // 30 to 60
  tabMinWidthPx: number; // 56 to 160
  tabSpacingPx: number; // 2 to 20
  navButtonSizePx: number; // 32 to 64
  tabFontSizePx: number; // 10 to 18
  showIcons: boolean;
  showLabels: boolean;
  selectedIndicatorStyle: SelectedTabIndicatorStyle;
}

export interface ScreenLayoutConfig {
  screenId: CustomizableScreenId;
  arrangement: LayoutArrangementMode;
  gapPx: number; // 4 to 28
  paddingPx: number; // 8 to 32
  horizontalAlign: HorizontalAlignment;
}

export type ReorderableListKey =
  | 'homePrimaryCardsOrder'
  | 'homeSecondaryToolsOrder'
  | 'homeSectionsOrder'
  | 'kundliCategoryOrder'
  | 'kundliChartTabOrder'
  | 'kundliResultSectionsOrder'
  | 'kundliLagnaSectionsOrder'
  | 'kundliD1FeatureBoxesOrder'
  | 'bottomNavOrder';

export interface AppCustomizationConfig {
  version: number;
  updatedAt: string;
  livePreviewAutoApply: boolean;
  componentStyles: Record<CustomizableComponentType, ComponentStyleTokens>;
  navigation: NavigationCustomizationConfig;
  homePrimaryCardsOrder: string[];
  homeSecondaryToolsOrder: string[];
  homeSectionsOrder: string[];
  kundliCategoryOrder: string[];
  kundliChartTabOrder: string[];
  kundliResultSectionsOrder: string[];
  kundliLagnaSectionsOrder: string[];
  kundliD1FeatureBoxesOrder: string[];
  bottomNavOrder: string[];
  layouts: {
    homePrimaryLayout: LayoutArrangementMode;
    homeSecondaryLayout: LayoutArrangementMode;
    kundliD1NavLayout: LayoutArrangementMode;
    kundliArudhaLayout: LayoutArrangementMode;
  };
  screenLayouts: Record<CustomizableScreenId, ScreenLayoutConfig>;
}

// Canonical Stable Component IDs (Never visible Hindi strings)
export const DEFAULT_HOME_PRIMARY_CARDS_ORDER: readonly string[] = [
  'kundli',
  'matching',
  'panchang',
  'muhurat',
  'disha',
  'sankalp',
  'post-studio',
  'tools'
];

// Phase288: the retired standalone PDF tool must not survive saved Settings orders.
// The PDF renderer remains available exclusively inside Kundli/Matching menus.
export const DEFAULT_HOME_SECONDARY_TOOLS_ORDER: readonly string[] = [
  'customize',
  'btr',
  'audit',
  'backup',
  'eclipse'
];

export const DEFAULT_HOME_SECTIONS_ORDER: readonly string[] = [
  'home_primary_grid',
  'home_secondary_tools'
];

export const DEFAULT_KUNDLI_CATEGORY_ORDER: readonly string[] = [
  'Charts',
  'Planets',
  'Dasha',
  'KP',
  'Shodashavarga',
  'PanchangVivaran',
  'Gochar',
  'BhriguNandiNadi',
  'Shadbala',
  'Ashtakavarga',
  'Jaimini',
  'Numerology',
  'SpecialLagna',
  'Setting'
];

export const DEFAULT_KUNDLI_CHART_TAB_ORDER: readonly string[] = [
  'paramparik',
  'lagna',
  'chandra',
  'surya',
  'navamsha',
  'karakamsha',
  'swamsha',
  'chalit',
  'hora',
  'drekkana',
  'dashamsha',
  'arudha'
];

export const DEFAULT_KUNDLI_RESULT_SECTIONS_ORDER: readonly string[] = [
  'kundli_profile_bar',
  'kundli_category_nav',
  'kundli_active_category_content'
];

export const DEFAULT_KUNDLI_LAGNA_SECTIONS_ORDER: readonly string[] = [
  'lagna_chart_tabs_strip',
  'lagna_chart_viewpager',
  'lagna_arudha_indu_card',
  'lagna_d1_feature_nav'
];

export const DEFAULT_KUNDLI_D1_FEATURE_BOXES_ORDER: readonly string[] = [
  'Planets',
  'Dasha',
  'Shodashavarga',
  'PanchangVivaran',
  'Chalit',
  'Gochar',
  'BhriguNandiNadi',
  'Shadbala',
  'Ashtakavarga',
  'KP',
  'Jaimini',
  'Numerology',
  'SpecialLagna'
];

export const DEFAULT_BOTTOM_NAV_ORDER: readonly string[] = [
  'home',
  'matching',
  'panchang',
  'disha',
  'sankalp'
];

export const ALL_CUSTOMIZABLE_SCREENS: ReadonlyArray<{
  id: CustomizableScreenId;
  labelHindi: string;
  defaultArrangement: LayoutArrangementMode;
}> = [
  { id: 'home', labelHindi: 'होम स्क्रीन (Home)', defaultArrangement: 'grid' },
  { id: 'kundli-input', labelHindi: 'कुंडली जन्म विवरण (Kundli Input)', defaultArrangement: '1-col' },
  { id: 'kundli-result', labelHindi: 'कुंडली परिणाम (Kundli Result)', defaultArrangement: '1-col' },
  { id: 'd1-chart', labelHindi: 'लग्न / D1 चार्ट (D1 Chart)', defaultArrangement: 'grid' },
  { id: 'planets', labelHindi: 'ग्रह स्थिति (Planetary Details)', defaultArrangement: 'full-width' },
  { id: 'dasha', labelHindi: 'दशा चक्र (Dasha)', defaultArrangement: 'list' },
  { id: 'gochar', labelHindi: 'गोचर विश्लेषण (Gochar)', defaultArrangement: '2-col' },
  { id: 'shadbala', labelHindi: 'षड्बल एवं भावबल (Shadbala)', defaultArrangement: 'full-width' },
  { id: 'ashtakavarga', labelHindi: 'अष्टकवर्ग (Ashtakavarga)', defaultArrangement: 'full-width' },
  { id: 'shodashvarga', labelHindi: 'षोडशवर्ग (Shodashvarga)', defaultArrangement: '2-col' },
  { id: 'kp', labelHindi: 'KP पद्धति (KP System)', defaultArrangement: '2-col' },
  { id: 'jaimini', labelHindi: 'जैमिनी पद्धति (Jaimini)', defaultArrangement: '2-col' },
  { id: 'panchang', labelHindi: 'दैनिक पंचांग (Panchang)', defaultArrangement: '2-col' },
  { id: 'muhurat', labelHindi: 'शुभ मुहूर्त (Muhurat)', defaultArrangement: '2-col' },
  { id: 'matching', labelHindi: 'कुंडली मिलान (Kundli Matching)', defaultArrangement: '2-col' },
  { id: 'btr', labelHindi: 'जन्म समय शोधन (BTR)', defaultArrangement: '2-col' },
  { id: 'sankalp', labelHindi: 'संकल्प (Sankalp)', defaultArrangement: '1-col' },
  { id: 'disha', labelHindi: 'दिशा यंत्र (Disha Yantra)', defaultArrangement: '1-col' },
  { id: 'pdf', labelHindi: 'पत्रिका मुद्रण (PDF Studio)', defaultArrangement: '2-col' },
  { id: 'post-studio', labelHindi: 'पोस्ट स्टूडियो (Post Studio)', defaultArrangement: '2-col' },
  { id: 'tools', labelHindi: 'टूल (Tools)', defaultArrangement: '1-col' },
  { id: 'admin', labelHindi: 'एडमिन पैनल (Admin Screens)', defaultArrangement: '2-col' }
];

export const COMPONENT_METADATA: ReadonlyArray<{
  type: CustomizableComponentType;
  labelHindi: string;
  descriptionHindi: string;
  minHeight: number;
  maxHeight: number;
}> = [
  { type: 'tabs', labelHindi: 'टैब्स (Tabs)', descriptionHindi: 'श्रेणी एवं चक्र टैब का आकार, फ़ॉन्ट व पैडिंग', minHeight: 30, maxHeight: 60 },
  { type: 'buttons', labelHindi: 'बटन (Buttons)', descriptionHindi: 'सभी क्रियात्मक बटनों की ऊँचाई, चौड़ाई व गोलाई', minHeight: 32, maxHeight: 64 },
  { type: 'cards', labelHindi: 'कार्ड्स (Cards)', descriptionHindi: 'होम एवं कुंडली कार्ड्स का आकार, पैडिंग व संरेखण', minHeight: 76, maxHeight: 180 },
  { type: 'navbars', labelHindi: 'नेविगेशन बार (Navigation Bars)', descriptionHindi: 'ऊपरी और निचले नेविगेशन बार की ऊँचाई व अंतराल', minHeight: 44, maxHeight: 80 },
  { type: 'headings', labelHindi: 'सेक्शन शीर्षक (Section Headings)', descriptionHindi: 'अनुभाग शीर्षकों का फ़ॉन्ट आकार एवं संरेखण', minHeight: 24, maxHeight: 56 },
  { type: 'charts', labelHindi: 'चार्ट कंटेनर (Chart Containers)', descriptionHindi: 'कुंडली चक्र कंटेनर की चौड़ाई, पैडिंग व बॉर्डर गोलाई', minHeight: 240, maxHeight: 620 },
  { type: 'panels', labelHindi: 'सूचना पैनल (Information Panels)', descriptionHindi: 'विवरण पैनलों की आंतरिक पैडिंग व बाहरी स्पेसिंग', minHeight: 48, maxHeight: 240 },
  { type: 'tables', labelHindi: 'तालिकाएं (Tables)', descriptionHindi: 'ग्रह, षड्बल एवं अष्टकवर्ग तालिकाओं का फ़ॉन्ट व सेल पैडिंग', minHeight: 28, maxHeight: 64 },
  { type: 'text', labelHindi: 'टेक्स्ट एवं लेबल (Text & Labels)', descriptionHindi: 'सामान्य पाठ और लेबल का फ़ॉन्ट आकार', minHeight: 18, maxHeight: 42 },
  { type: 'spacing', labelHindi: 'कम्पोनेंट्स के बीच अंतराल (Spacing)', descriptionHindi: 'अनुभागों और कार्ड्स के बीच की दूरी', minHeight: 4, maxHeight: 32 },
  { type: 'icons', labelHindi: 'आइकॉन (Icons)', descriptionHindi: 'सभी आइकॉन्स का आकार (px)', minHeight: 12, maxHeight: 36 }
];

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && !Number.isNaN(value) ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function getPresetComponentTokens(
  type: CustomizableComponentType,
  preset: 'small' | 'medium' | 'large'
): ComponentStyleTokens {
  const baseMap: Record<CustomizableComponentType, Record<'small' | 'medium' | 'large', ComponentStyleTokens>> = {
    tabs: {
      small: { preset: 'small', widthScale: 90, heightPx: 32, fontSizePx: 11, iconSizePx: 14, paddingPx: 10, spacingPx: 4, cornerRadiusPx: 10, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 45, fontSizePx: 13, iconSizePx: 15, paddingPx: 11, spacingPx: 5, cornerRadiusPx: 12, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 112, heightPx: 48, fontSizePx: 14, iconSizePx: 18, paddingPx: 16, spacingPx: 8, cornerRadiusPx: 16, horizontalAlign: 'center', verticalAlign: 'center' }
    },
    buttons: {
      small: { preset: 'small', widthScale: 92, heightPx: 34, fontSizePx: 11, iconSizePx: 14, paddingPx: 10, spacingPx: 6, cornerRadiusPx: 10, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 42, fontSizePx: 12, iconSizePx: 16, paddingPx: 12, spacingPx: 6, cornerRadiusPx: 12, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 110, heightPx: 48, fontSizePx: 15, iconSizePx: 19, paddingPx: 18, spacingPx: 12, cornerRadiusPx: 16, horizontalAlign: 'center', verticalAlign: 'center' }
    },
    cards: {
      small: { preset: 'small', widthScale: 94, heightPx: 92, fontSizePx: 13, iconSizePx: 20, paddingPx: 10, spacingPx: 8, cornerRadiusPx: 12, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 110, fontSizePx: 14, iconSizePx: 22, paddingPx: 11, spacingPx: 9, cornerRadiusPx: 14, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 108, heightPx: 140, fontSizePx: 17, iconSizePx: 28, paddingPx: 22, spacingPx: 16, cornerRadiusPx: 20, horizontalAlign: 'center', verticalAlign: 'center' }
    },
    navbars: {
      small: { preset: 'small', widthScale: 100, heightPx: 48, fontSizePx: 10, iconSizePx: 15, paddingPx: 6, spacingPx: 4, cornerRadiusPx: 10, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 56, fontSizePx: 11, iconSizePx: 16, paddingPx: 8, spacingPx: 6, cornerRadiusPx: 14, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 100, heightPx: 66, fontSizePx: 13, iconSizePx: 20, paddingPx: 12, spacingPx: 10, cornerRadiusPx: 18, horizontalAlign: 'center', verticalAlign: 'center' }
    },
    headings: {
      small: { preset: 'small', widthScale: 100, heightPx: 28, fontSizePx: 13, iconSizePx: 15, paddingPx: 6, spacingPx: 6, cornerRadiusPx: 8, horizontalAlign: 'left', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 34, fontSizePx: 15, iconSizePx: 17, paddingPx: 8, spacingPx: 8, cornerRadiusPx: 10, horizontalAlign: 'left', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 100, heightPx: 42, fontSizePx: 18, iconSizePx: 20, paddingPx: 10, spacingPx: 12, cornerRadiusPx: 12, horizontalAlign: 'left', verticalAlign: 'center' }
    },
    charts: {
      small: { preset: 'small', widthScale: 88, heightPx: 320, fontSizePx: 11, iconSizePx: 14, paddingPx: 10, spacingPx: 8, cornerRadiusPx: 12, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 420, fontSizePx: 12, iconSizePx: 16, paddingPx: 14, spacingPx: 12, cornerRadiusPx: 16, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 112, heightPx: 500, fontSizePx: 14, iconSizePx: 18, paddingPx: 18, spacingPx: 16, cornerRadiusPx: 20, horizontalAlign: 'center', verticalAlign: 'center' }
    },
    panels: {
      small: { preset: 'small', widthScale: 96, heightPx: 64, fontSizePx: 11, iconSizePx: 14, paddingPx: 12, spacingPx: 8, cornerRadiusPx: 12, horizontalAlign: 'left', verticalAlign: 'top' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 80, fontSizePx: 12, iconSizePx: 16, paddingPx: 16, spacingPx: 12, cornerRadiusPx: 16, horizontalAlign: 'left', verticalAlign: 'top' },
      large: { preset: 'large', widthScale: 104, heightPx: 100, fontSizePx: 14, iconSizePx: 18, paddingPx: 22, spacingPx: 16, cornerRadiusPx: 20, horizontalAlign: 'left', verticalAlign: 'top' }
    },
    tables: {
      small: { preset: 'small', widthScale: 100, heightPx: 32, fontSizePx: 11, iconSizePx: 13, paddingPx: 6, spacingPx: 4, cornerRadiusPx: 8, horizontalAlign: 'left', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 38, fontSizePx: 12, iconSizePx: 15, paddingPx: 10, spacingPx: 8, cornerRadiusPx: 12, horizontalAlign: 'left', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 100, heightPx: 46, fontSizePx: 14, iconSizePx: 17, paddingPx: 14, spacingPx: 12, cornerRadiusPx: 16, horizontalAlign: 'left', verticalAlign: 'center' }
    },
    text: {
      small: { preset: 'small', widthScale: 100, heightPx: 20, fontSizePx: 11, iconSizePx: 13, paddingPx: 4, spacingPx: 4, cornerRadiusPx: 6, horizontalAlign: 'left', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 24, fontSizePx: 13, iconSizePx: 15, paddingPx: 6, spacingPx: 6, cornerRadiusPx: 8, horizontalAlign: 'left', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 100, heightPx: 28, fontSizePx: 15, iconSizePx: 18, paddingPx: 8, spacingPx: 8, cornerRadiusPx: 10, horizontalAlign: 'left', verticalAlign: 'center' }
    },
    spacing: {
      small: { preset: 'small', widthScale: 100, heightPx: 8, fontSizePx: 12, iconSizePx: 14, paddingPx: 8, spacingPx: 8, cornerRadiusPx: 10, horizontalAlign: 'left', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 9, fontSizePx: 12, iconSizePx: 16, paddingPx: 11, spacingPx: 9, cornerRadiusPx: 12, horizontalAlign: 'left', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 100, heightPx: 22, fontSizePx: 12, iconSizePx: 18, paddingPx: 20, spacingPx: 22, cornerRadiusPx: 18, horizontalAlign: 'left', verticalAlign: 'center' }
    },
    icons: {
      small: { preset: 'small', widthScale: 90, heightPx: 16, fontSizePx: 11, iconSizePx: 14, paddingPx: 6, spacingPx: 4, cornerRadiusPx: 8, horizontalAlign: 'center', verticalAlign: 'center' },
      medium: { preset: 'medium', widthScale: 100, heightPx: 20, fontSizePx: 12, iconSizePx: 18, paddingPx: 8, spacingPx: 6, cornerRadiusPx: 12, horizontalAlign: 'center', verticalAlign: 'center' },
      large: { preset: 'large', widthScale: 115, heightPx: 26, fontSizePx: 14, iconSizePx: 24, paddingPx: 12, spacingPx: 8, cornerRadiusPx: 16, horizontalAlign: 'center', verticalAlign: 'center' }
    }
  };
  return { ...baseMap[type][preset] };
}

export function createDefaultCustomizationConfig(): AppCustomizationConfig {
  const componentStyles = {} as Record<CustomizableComponentType, ComponentStyleTokens>;
  for (const meta of COMPONENT_METADATA) {
    componentStyles[meta.type] = getPresetComponentTokens(meta.type, 'medium');
  }

  const screenLayouts = {} as Record<CustomizableScreenId, ScreenLayoutConfig>;
  for (const scr of ALL_CUSTOMIZABLE_SCREENS) {
    screenLayouts[scr.id] = {
      screenId: scr.id,
      arrangement: scr.defaultArrangement,
      gapPx: 12,
      paddingPx: 16,
      horizontalAlign: 'left'
    };
  }

  return {
    version: CUSTOMIZATION_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    livePreviewAutoApply: false,
    componentStyles,
    navigation: {
      tabHeightPx: 45,
      tabMinWidthPx: 64,
      tabSpacingPx: 5,
      navButtonSizePx: 44,
      tabFontSizePx: 13,
      showIcons: true,
      showLabels: true,
      selectedIndicatorStyle: 'pill'
    },
    homePrimaryCardsOrder: [...DEFAULT_HOME_PRIMARY_CARDS_ORDER],
    homeSecondaryToolsOrder: [...DEFAULT_HOME_SECONDARY_TOOLS_ORDER],
    homeSectionsOrder: [...DEFAULT_HOME_SECTIONS_ORDER],
    kundliCategoryOrder: [...DEFAULT_KUNDLI_CATEGORY_ORDER],
    kundliChartTabOrder: [...DEFAULT_KUNDLI_CHART_TAB_ORDER],
    kundliResultSectionsOrder: [...DEFAULT_KUNDLI_RESULT_SECTIONS_ORDER],
    kundliLagnaSectionsOrder: [...DEFAULT_KUNDLI_LAGNA_SECTIONS_ORDER],
    kundliD1FeatureBoxesOrder: [...DEFAULT_KUNDLI_D1_FEATURE_BOXES_ORDER],
    bottomNavOrder: [...DEFAULT_BOTTOM_NAV_ORDER],
    layouts: {
      homePrimaryLayout: 'grid',
      homeSecondaryLayout: 'grid',
      kundliD1NavLayout: 'grid',
      kundliArudhaLayout: '2-col'
    },
    screenLayouts
  };
}

/**
 * Safely reconciles a user-saved ID list against the canonical default ID list.
 * - Keeps valid known IDs in the user's custom order.
 * - Removes unknown, corrupted, or duplicate IDs.
 * - Appends any newly introduced canonical IDs at the end so version upgrades never lose features.
 */
export function sanitizeOrderedIds(rawList: unknown, canonicalDefaults: readonly string[]): string[] {
  const allowedSet = new Set(canonicalDefaults);
  const seen = new Set<string>();
  const result: string[] = [];

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (typeof item === 'string' && allowedSet.has(item) && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
  }

  for (let i = 0; i < canonicalDefaults.length; i++) {
    const defId = canonicalDefaults[i];
    if (!seen.has(defId)) {
      seen.add(defId);
      const prevId = i > 0 ? canonicalDefaults[i - 1] : null;
      const prevIdx = prevId ? result.indexOf(prevId) : -1;
      if (prevIdx !== -1 && Array.isArray(rawList) && rawList.length >= canonicalDefaults.length - 2) {
        result.splice(prevIdx + 1, 0, defId);
      } else {
        result.push(defId);
      }
    }
  }

  return result;
}

const VALID_ARRANGEMENTS = new Set<LayoutArrangementMode>([
  '1-col',
  '2-col',
  '3-col',
  'row',
  'list',
  'grid',
  'full-width',
  'compact'
]);

const VALID_H_ALIGNS = new Set<HorizontalAlignment>(['left', 'center', 'right']);
const VALID_V_ALIGNS = new Set<VerticalAlignment>(['top', 'center', 'bottom']);
const VALID_PRESETS = new Set<SizePreset>(['small', 'medium', 'large', 'custom']);
const VALID_INDICATORS = new Set<SelectedTabIndicatorStyle>([
  'pill',
  'underline',
  'gold-border',
  'solid-gold'
]);

function sanitizeArrangement(val: unknown, fallback: LayoutArrangementMode): LayoutArrangementMode {
  return typeof val === 'string' && VALID_ARRANGEMENTS.has(val as LayoutArrangementMode)
    ? (val as LayoutArrangementMode)
    : fallback;
}

function sanitizeComponentTokens(
  raw: unknown,
  meta: (typeof COMPONENT_METADATA)[number],
  fallback: ComponentStyleTokens
): ComponentStyleTokens {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  const preset =
    typeof obj.preset === 'string' && VALID_PRESETS.has(obj.preset as SizePreset)
      ? (obj.preset as SizePreset)
      : fallback.preset;
  const horizontalAlign =
    typeof obj.horizontalAlign === 'string' && VALID_H_ALIGNS.has(obj.horizontalAlign as HorizontalAlignment)
      ? (obj.horizontalAlign as HorizontalAlignment)
      : fallback.horizontalAlign;
  const verticalAlign =
    typeof obj.verticalAlign === 'string' && VALID_V_ALIGNS.has(obj.verticalAlign as VerticalAlignment)
      ? (obj.verticalAlign as VerticalAlignment)
      : fallback.verticalAlign;

  return {
    preset,
    widthScale: clampNumber(obj.widthScale, 75, 130, fallback.widthScale),
    heightPx: clampNumber(obj.heightPx, meta.minHeight, meta.maxHeight, fallback.heightPx),
    fontSizePx: clampNumber(obj.fontSizePx, 10, 22, fallback.fontSizePx),
    iconSizePx: clampNumber(obj.iconSizePx, 12, 36, fallback.iconSizePx),
    paddingPx: clampNumber(obj.paddingPx, 4, 32, fallback.paddingPx),
    spacingPx: clampNumber(obj.spacingPx, 4, 28, fallback.spacingPx),
    cornerRadiusPx: clampNumber(obj.cornerRadiusPx, 4, 28, fallback.cornerRadiusPx),
    horizontalAlign,
    verticalAlign
  };
}

/**
 * Validates, clamps, and migrates any raw or corrupted customization payload.
 * Never throws; returns a guaranteed valid AppCustomizationConfig.
 */
export function validateAndMigrateCustomizationConfig(raw: unknown): AppCustomizationConfig {
  const defaults = createDefaultCustomizationConfig();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  try {
    const obj = raw as Record<string, unknown>;
    const rawStyles =
      obj.componentStyles && typeof obj.componentStyles === 'object'
        ? (obj.componentStyles as Record<string, unknown>)
        : {};

    const componentStyles = {} as Record<CustomizableComponentType, ComponentStyleTokens>;
    for (const meta of COMPONENT_METADATA) {
      componentStyles[meta.type] = sanitizeComponentTokens(
        rawStyles[meta.type],
        meta,
        defaults.componentStyles[meta.type]
      );
    }

    const rawNav =
      obj.navigation && typeof obj.navigation === 'object'
        ? (obj.navigation as Record<string, unknown>)
        : {};

    const showIcons = typeof rawNav.showIcons === 'boolean' ? rawNav.showIcons : defaults.navigation.showIcons;
    let showLabels = typeof rawNav.showLabels === 'boolean' ? rawNav.showLabels : defaults.navigation.showLabels;
    // Prevent unusable invisible tabs: if both icons and labels are turned off, keep labels visible
    if (!showIcons && !showLabels) {
      showLabels = true;
    }

    const navigation: NavigationCustomizationConfig = {
      tabHeightPx: clampNumber(rawNav.tabHeightPx, 30, 60, defaults.navigation.tabHeightPx),
      tabMinWidthPx: clampNumber(rawNav.tabMinWidthPx, 56, 160, defaults.navigation.tabMinWidthPx),
      tabSpacingPx: clampNumber(rawNav.tabSpacingPx, 2, 20, defaults.navigation.tabSpacingPx),
      navButtonSizePx: clampNumber(rawNav.navButtonSizePx, 32, 64, defaults.navigation.navButtonSizePx),
      tabFontSizePx: clampNumber(rawNav.tabFontSizePx, 10, 18, defaults.navigation.tabFontSizePx),
      showIcons,
      showLabels,
      selectedIndicatorStyle:
        typeof rawNav.selectedIndicatorStyle === 'string' &&
        VALID_INDICATORS.has(rawNav.selectedIndicatorStyle as SelectedTabIndicatorStyle)
          ? (rawNav.selectedIndicatorStyle as SelectedTabIndicatorStyle)
          : defaults.navigation.selectedIndicatorStyle
    };

    const rawLayouts =
      obj.layouts && typeof obj.layouts === 'object'
        ? (obj.layouts as Record<string, unknown>)
        : {};

    const layouts = {
      homePrimaryLayout: sanitizeArrangement(rawLayouts.homePrimaryLayout, defaults.layouts.homePrimaryLayout),
      homeSecondaryLayout: sanitizeArrangement(rawLayouts.homeSecondaryLayout, defaults.layouts.homeSecondaryLayout),
      kundliD1NavLayout: sanitizeArrangement(rawLayouts.kundliD1NavLayout, defaults.layouts.kundliD1NavLayout),
      kundliArudhaLayout: sanitizeArrangement(rawLayouts.kundliArudhaLayout, defaults.layouts.kundliArudhaLayout)
    };

    const rawScreenLayouts =
      obj.screenLayouts && typeof obj.screenLayouts === 'object'
        ? (obj.screenLayouts as Record<string, unknown>)
        : {};

    const screenLayouts = {} as Record<CustomizableScreenId, ScreenLayoutConfig>;
    for (const scr of ALL_CUSTOMIZABLE_SCREENS) {
      const defScr = defaults.screenLayouts[scr.id];
      const item =
        rawScreenLayouts[scr.id] && typeof rawScreenLayouts[scr.id] === 'object'
          ? (rawScreenLayouts[scr.id] as Record<string, unknown>)
          : {};
      screenLayouts[scr.id] = {
        screenId: scr.id,
        arrangement: sanitizeArrangement(item.arrangement, defScr.arrangement),
        gapPx: clampNumber(item.gapPx, 4, 28, defScr.gapPx),
        paddingPx: clampNumber(item.paddingPx, 8, 32, defScr.paddingPx),
        horizontalAlign:
          typeof item.horizontalAlign === 'string' && VALID_H_ALIGNS.has(item.horizontalAlign as HorizontalAlignment)
            ? (item.horizontalAlign as HorizontalAlignment)
            : defScr.horizontalAlign
      };
    }

    return {
      version: CUSTOMIZATION_SCHEMA_VERSION,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : defaults.updatedAt,
      livePreviewAutoApply:
        typeof obj.livePreviewAutoApply === 'boolean' ? obj.livePreviewAutoApply : defaults.livePreviewAutoApply,
      componentStyles,
      navigation,
      homePrimaryCardsOrder: sanitizeOrderedIds(obj.homePrimaryCardsOrder, DEFAULT_HOME_PRIMARY_CARDS_ORDER),
      homeSecondaryToolsOrder: sanitizeOrderedIds(obj.homeSecondaryToolsOrder, DEFAULT_HOME_SECONDARY_TOOLS_ORDER),
      homeSectionsOrder: sanitizeOrderedIds(obj.homeSectionsOrder, DEFAULT_HOME_SECTIONS_ORDER),
      kundliCategoryOrder: sanitizeOrderedIds(obj.kundliCategoryOrder, DEFAULT_KUNDLI_CATEGORY_ORDER),
      kundliChartTabOrder: sanitizeOrderedIds(obj.kundliChartTabOrder, DEFAULT_KUNDLI_CHART_TAB_ORDER),
      kundliResultSectionsOrder: sanitizeOrderedIds(obj.kundliResultSectionsOrder, DEFAULT_KUNDLI_RESULT_SECTIONS_ORDER),
      kundliLagnaSectionsOrder: sanitizeOrderedIds(obj.kundliLagnaSectionsOrder, DEFAULT_KUNDLI_LAGNA_SECTIONS_ORDER),
      kundliD1FeatureBoxesOrder: sanitizeOrderedIds(obj.kundliD1FeatureBoxesOrder, DEFAULT_KUNDLI_D1_FEATURE_BOXES_ORDER),
      bottomNavOrder: sanitizeOrderedIds(obj.bottomNavOrder, DEFAULT_BOTTOM_NAV_ORDER),
      layouts,
      screenLayouts
    };
  } catch {
    return defaults;
  }
}

export function loadCustomizationConfig(): AppCustomizationConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultCustomizationConfig();
  }
  try {
    const rawStr = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
    if (!rawStr) {
      return createDefaultCustomizationConfig();
    }
    const parsed = JSON.parse(rawStr);
    return validateAndMigrateCustomizationConfig(parsed);
  } catch {
    return createDefaultCustomizationConfig();
  }
}

export function saveCustomizationConfig(config: AppCustomizationConfig): AppCustomizationConfig {
  const validated = validateAndMigrateCustomizationConfig({
    ...config,
    updatedAt: new Date().toISOString()
  });
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(validated));
      window.dispatchEvent(new CustomEvent('jyotish_customization_updated', { detail: validated }));
    } catch {
      // Ignore storage quota errors safely
    }
  }
  return validated;
}

export function resetCustomizationConfigToDefault(): AppCustomizationConfig {
  const defaults = createDefaultCustomizationConfig();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(CUSTOMIZATION_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('jyotish_customization_updated', { detail: defaults }));
    } catch {
      // Ignore storage errors safely
    }
  }
  return defaults;
}

/**
 * Pure helper to move an item in an ordered array from `fromIndex` to `toIndex`.
 */
export function moveItemInOrder<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  const list = [...items];
  if (
    list.length <= 1 ||
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return list;
}

/**
 * Sorts an array of objects by their stable `id` or `key` property using a customized order array.
 */
export function sortItemsByCustomOrder<T>(
  items: readonly T[],
  getId: (item: T) => string,
  orderedIds: readonly string[]
): T[] {
  const orderMap = new Map<string, number>();
  orderedIds.forEach((id, idx) => orderMap.set(id, idx));
  return [...items].sort((a, b) => {
    const idxA = orderMap.get(getId(a)) ?? 9999;
    const idxB = orderMap.get(getId(b)) ?? 9999;
    return idxA - idxB;
  });
}

/**
 * Resolves responsive Tailwind classes for a given LayoutArrangementMode.
 * Automatically prevents horizontal overflow and clipping on small Android screens.
 */
export function resolveLayoutContainerClasses(
  mode: LayoutArrangementMode,
  context: 'home-primary' | 'home-secondary' | 'd1-nav' | 'arudha' | 'generic' = 'generic'
): string {
  switch (mode) {
    case '1-col':
      return 'grid grid-cols-1 gap-3 w-full min-w-0';
    case '2-col':
      return 'grid grid-cols-2 gap-3 w-full min-w-0';
    case '3-col':
      // Safe responsive fallback on narrow mobile screens (2-col on mobile, 3-col on sm+)
      return 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5 w-full min-w-0';
    case 'row':
      return 'flex items-stretch gap-2.5 overflow-x-auto pb-1.5 no-scrollbar w-full min-w-0';
    case 'list':
      return 'flex flex-col gap-2.5 w-full min-w-0';
    case 'full-width':
      return 'flex flex-col gap-3.5 w-full min-w-0';
    case 'compact':
      if (context === 'd1-nav') {
        return 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5 w-full min-w-0';
      }
      return 'grid grid-cols-2 sm:grid-cols-4 gap-2 w-full min-w-0';
    case 'grid':
    default:
      if (context === 'home-primary') {
        return 'grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full min-w-0';
      }
      if (context === 'home-secondary') {
        return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 w-full min-w-0';
      }
      if (context === 'd1-nav') {
        return 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 w-full min-w-0';
      }
      if (context === 'arudha') {
        return 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full min-w-0';
      }
      return 'grid grid-cols-1 sm:grid-cols-2 gap-3 w-full min-w-0';
  }
}
