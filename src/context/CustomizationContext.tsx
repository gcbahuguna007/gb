import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  AppCustomizationConfig,
  CustomizableComponentType,
  ReorderableListKey,
  createDefaultCustomizationConfig,
  loadCustomizationConfig,
  saveCustomizationConfig,
  resetCustomizationConfigToDefault,
  validateAndMigrateCustomizationConfig,
  getPresetComponentTokens,
  moveItemInOrder
} from '../engine/customizationEngine.ts';

interface CustomizationContextValue {
  /** Active configuration currently rendered by the UI (either previewed draft or saved config) */
  activeConfig: AppCustomizationConfig;
  /** Working draft inside the Customization Studio */
  draftConfig: AppCustomizationConfig;
  /** Permanently saved configuration in localStorage */
  savedConfig: AppCustomizationConfig;
  /** Whether draft has unsaved changes compared to savedConfig */
  isDirty: boolean;
  /** Whether a preview has been applied in session before permanent save */
  isPreviewActive: boolean;
  /** Whether undo stack has previous states or draft differs from saved */
  canUndo: boolean;
  /** Update working draft (pushes current draft to undo history) */
  updateDraft: (updater: (prev: AppCustomizationConfig) => AppCustomizationConfig) => void;
  /** Apply preset ('small' | 'medium' | 'large') to a specific component type or all components */
  applyPresetToComponent: (
    componentType: CustomizableComponentType | 'all',
    preset: 'small' | 'medium' | 'large'
  ) => void;
  /** Reorder items in a supported reorderable list */
  reorderList: (listKey: ReorderableListKey, fromIndex: number, toIndex: number) => void;
  /** Action: लागू करें (Apply draft to live session preview without writing to permanent storage unless saved) */
  applyPreview: () => void;
  /** Action: बदलाव सेव करें (Validate and persist draft to localStorage) */
  saveCustomization: () => void;
  /** Action: पूर्ववत करें (Undo last draft step or revert to savedConfig) */
  undoCustomization: () => void;
  /** Action: डिफॉल्ट लेआउट बहाल करें (Reset everything to factory default layout) */
  resetToDefault: () => void;
}

const DEFAULT_CONFIG = createDefaultCustomizationConfig();

const CustomizationContext = createContext<CustomizationContextValue>({
  activeConfig: DEFAULT_CONFIG,
  draftConfig: DEFAULT_CONFIG,
  savedConfig: DEFAULT_CONFIG,
  isDirty: false,
  isPreviewActive: false,
  canUndo: false,
  updateDraft: () => {},
  applyPresetToComponent: () => {},
  reorderList: () => {},
  applyPreview: () => {},
  saveCustomization: () => {},
  undoCustomization: () => {},
  resetToDefault: () => {}
});

export const CustomizationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [savedConfig, setSavedConfig] = useState<AppCustomizationConfig>(() => loadCustomizationConfig());
  const [draftConfig, setDraftConfig] = useState<AppCustomizationConfig>(() => loadCustomizationConfig());
  const [previewConfig, setPreviewConfig] = useState<AppCustomizationConfig | null>(null);
  const [undoStack, setUndoStack] = useState<AppCustomizationConfig[]>([]);

  // Active config used across the application
  const activeConfig = useMemo(() => {
    if (draftConfig.livePreviewAutoApply) {
      return draftConfig;
    }
    return previewConfig ?? savedConfig;
  }, [draftConfig, previewConfig, savedConfig]);

  const isDirty = useMemo(
    () => JSON.stringify({ ...draftConfig, updatedAt: '' }) !== JSON.stringify({ ...savedConfig, updatedAt: '' }),
    [draftConfig, savedConfig]
  );

  const isPreviewActive = useMemo(
    () => previewConfig !== null || draftConfig.livePreviewAutoApply,
    [previewConfig, draftConfig.livePreviewAutoApply]
  );

  const canUndo = undoStack.length > 0 || isDirty || previewConfig !== null;

  // Apply CSS custom properties to document root so global elements & tables respond to tokens
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const cs = activeConfig.componentStyles;
    const nav = activeConfig.navigation;

    root.style.setProperty('--cust-tab-height', `${nav.tabHeightPx}px`);
    root.style.setProperty('--cust-tab-min-width', `${nav.tabMinWidthPx}px`);
    root.style.setProperty('--cust-tab-spacing', `${nav.tabSpacingPx}px`);
    root.style.setProperty('--cust-tab-font-size', `${nav.tabFontSizePx}px`);
    root.style.setProperty('--cust-nav-btn-size', `${nav.navButtonSizePx}px`);

    root.style.setProperty('--cust-btn-height', `${cs.buttons.heightPx}px`);
    root.style.setProperty('--cust-btn-font-size', `${cs.buttons.fontSizePx}px`);
    root.style.setProperty('--cust-btn-padding', `${cs.buttons.paddingPx}px`);
    root.style.setProperty('--cust-btn-radius', `${cs.buttons.cornerRadiusPx}px`);

    root.style.setProperty('--cust-card-height', `${cs.cards.heightPx}px`);
    root.style.setProperty('--cust-card-font-size', `${cs.cards.fontSizePx}px`);
    root.style.setProperty('--cust-card-padding', `${cs.cards.paddingPx}px`);
    root.style.setProperty('--cust-card-radius', `${cs.cards.cornerRadiusPx}px`);

    root.style.setProperty('--cust-heading-font-size', `${cs.headings.fontSizePx}px`);
    root.style.setProperty('--cust-panel-padding', `${cs.panels.paddingPx}px`);
    root.style.setProperty('--cust-panel-radius', `${cs.panels.cornerRadiusPx}px`);
    root.style.setProperty('--cust-table-font-size', `${cs.tables.fontSizePx}px`);
    root.style.setProperty('--cust-text-font-size', `${cs.text.fontSizePx}px`);
    root.style.setProperty('--cust-section-spacing', `${cs.spacing.spacingPx}px`);
    root.style.setProperty('--cust-icon-size', `${cs.icons.iconSizePx}px`);
  }, [activeConfig]);

  const updateDraft = useCallback(
    (updater: (prev: AppCustomizationConfig) => AppCustomizationConfig) => {
      setDraftConfig(prev => {
        setUndoStack(stack => [...stack.slice(-19), prev]);
        const nextRaw = updater(prev);
        return validateAndMigrateCustomizationConfig(nextRaw);
      });
    },
    []
  );

  const applyPresetToComponent = useCallback(
    (componentType: CustomizableComponentType | 'all', preset: 'small' | 'medium' | 'large') => {
      updateDraft(prev => {
        const nextStyles = { ...prev.componentStyles };
        if (componentType === 'all') {
          for (const key of Object.keys(nextStyles) as CustomizableComponentType[]) {
            nextStyles[key] = getPresetComponentTokens(key, preset);
          }
          const tabPreset = getPresetComponentTokens('tabs', preset);
          return {
            ...prev,
            componentStyles: nextStyles,
            navigation: {
              ...prev.navigation,
              tabHeightPx: tabPreset.heightPx,
              tabFontSizePx: tabPreset.fontSizePx,
              tabSpacingPx: tabPreset.spacingPx,
              navButtonSizePx: getPresetComponentTokens('buttons', preset).heightPx
            }
          };
        } else {
          nextStyles[componentType] = getPresetComponentTokens(componentType, preset);
          const nextNav =
            componentType === 'tabs'
              ? {
                  ...prev.navigation,
                  tabHeightPx: nextStyles.tabs.heightPx,
                  tabFontSizePx: nextStyles.tabs.fontSizePx,
                  tabSpacingPx: nextStyles.tabs.spacingPx
                }
              : prev.navigation;
          return {
            ...prev,
            componentStyles: nextStyles,
            navigation: nextNav
          };
        }
      });
    },
    [updateDraft]
  );

  const reorderList = useCallback(
    (listKey: ReorderableListKey, fromIndex: number, toIndex: number) => {
      updateDraft(prev => ({
        ...prev,
        [listKey]: moveItemInOrder(prev[listKey], fromIndex, toIndex)
      }));
    },
    [updateDraft]
  );

  const applyPreview = useCallback(() => {
    const validated = validateAndMigrateCustomizationConfig(draftConfig);
    setDraftConfig(validated);
    setPreviewConfig(validated);
  }, [draftConfig]);

  const saveCustomization = useCallback(() => {
    const persisted = saveCustomizationConfig(draftConfig);
    setSavedConfig(persisted);
    setDraftConfig(persisted);
    // Saved is the new baseline, not an unsaved session preview.
    setPreviewConfig(null);
  }, [draftConfig]);

  const undoCustomization = useCallback(() => {
    setUndoStack(prevStack => {
      if (prevStack.length > 0) {
        const previous = prevStack[prevStack.length - 1];
        setDraftConfig(previous);
        if (previewConfig !== null) {
          setPreviewConfig(previous);
        }
        return prevStack.slice(0, -1);
      }
      // Fallback: revert draft and preview to savedConfig
      setDraftConfig(savedConfig);
      setPreviewConfig(null);
      return [];
    });
  }, [previewConfig, savedConfig]);

  const resetToDefault = useCallback(() => {
    const defaults = resetCustomizationConfigToDefault();
    setSavedConfig(defaults);
    setDraftConfig(defaults);
    setPreviewConfig(null);
    setUndoStack([]);
  }, []);

  const value = useMemo<CustomizationContextValue>(
    () => ({
      activeConfig,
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
    }),
    [
      activeConfig,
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
    ]
  );

  return <CustomizationContext.Provider value={value}>{children}</CustomizationContext.Provider>;
};

export function useCustomization(): CustomizationContextValue {
  return useContext(CustomizationContext);
}
