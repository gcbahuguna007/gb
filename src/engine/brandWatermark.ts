/** One offline brand identity for screen, SVG charts, print and PDF exports. */
import { DEFAULT_OFFICIAL_LOGO_URL } from './authSystem.ts';

export const BRAND_WATERMARK_LOGO_URL = DEFAULT_OFFICIAL_LOGO_URL;
export const BRAND_WATERMARK_STORAGE_KEY = 'jyotish_brand_watermark_v1';
export const BRAND_WATERMARK_UPDATED_EVENT = 'jyotish_brand_watermark_updated';
/** One-time upgrade of previous factory opacity; personalised settings stay intact. */
export const BRAND_WATERMARK_VISIBILITY_MIGRATION_KEY = 'jyotish_brand_watermark_visibility_phase442';

export interface BrandWatermarkSettings {
  globalEnabled: boolean;
  kundliEnabled: boolean;
  pdfEnabled: boolean;
  pageOpacity: number;
  kundliOpacity: number;
  pdfOpacity: number;
  position: 'center';
  preserveAspectRatio: true;
  responsive: true;
}

export const DEFAULT_BRAND_WATERMARK_SETTINGS: Readonly<BrandWatermarkSettings> = Object.freeze({
  globalEnabled: true,
  kundliEnabled: true,
  pdfEnabled: true,
  pageOpacity: 0.10,
  kundliOpacity: 0.07,
  pdfOpacity: 0.05,
  position: 'center',
  preserveAspectRatio: true,
  responsive: true
});

const opacity = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(0.12, value)) : fallback;

/** Safe for Node tests, offline WebViews and users with disabled storage. */
export function getBrandWatermarkSettings(): BrandWatermarkSettings {
  const defaults = DEFAULT_BRAND_WATERMARK_SETTINGS;
  let saved: Partial<BrandWatermarkSettings> | undefined;
  try {
    const raw = globalThis.localStorage?.getItem(BRAND_WATERMARK_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) as Partial<BrandWatermarkSettings>;
  } catch { /* first launch or restricted storage */ }
  // Earlier builds may have persisted 7.5%/6% as factory defaults. Promote only
  // that untouched pair once, so existing installations see the visibility update.
  // Any different user-chosen value remains unchanged; no Kundli records are read.
  try {
    const store = globalThis.localStorage;
    if (store && saved && typeof saved === 'object'
      && saved.pageOpacity === 0.075 && saved.kundliOpacity === 0.06
      && store.getItem(BRAND_WATERMARK_VISIBILITY_MIGRATION_KEY) !== 'done') {
      saved = { ...saved, pageOpacity: defaults.pageOpacity, kundliOpacity: defaults.kundliOpacity };
      store.setItem(BRAND_WATERMARK_STORAGE_KEY, JSON.stringify(saved));
      store.setItem(BRAND_WATERMARK_VISIBILITY_MIGRATION_KEY, 'done');
    }
  } catch { /* storage blocked: still honour the previous settings */ }
  const settings = saved && typeof saved === 'object' ? saved : {};
  return {
    globalEnabled: typeof settings.globalEnabled === 'boolean' ? settings.globalEnabled : defaults.globalEnabled,
    kundliEnabled: typeof settings.kundliEnabled === 'boolean' ? settings.kundliEnabled : defaults.kundliEnabled,
    pdfEnabled: typeof settings.pdfEnabled === 'boolean' ? settings.pdfEnabled : defaults.pdfEnabled,
    pageOpacity: opacity(settings.pageOpacity, defaults.pageOpacity),
    kundliOpacity: opacity(settings.kundliOpacity, defaults.kundliOpacity),
    pdfOpacity: opacity(settings.pdfOpacity, defaults.pdfOpacity),
    position: 'center', preserveAspectRatio: true, responsive: true
  };
}

/** Internal configuration API; never touches the application's existing settings. */
export function updateBrandWatermarkSettings(patch: Partial<BrandWatermarkSettings>): BrandWatermarkSettings {
  const current = getBrandWatermarkSettings();
  const next = {
    ...current,
    ...patch,
    pageOpacity: opacity(patch.pageOpacity, current.pageOpacity),
    kundliOpacity: opacity(patch.kundliOpacity, current.kundliOpacity),
    pdfOpacity: opacity(patch.pdfOpacity, current.pdfOpacity),
    position: 'center' as const,
    preserveAspectRatio: true as const,
    responsive: true as const
  };
  try { globalThis.localStorage?.setItem(BRAND_WATERMARK_STORAGE_KEY, JSON.stringify(next)); } catch { /* nonpersistent mode */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(BRAND_WATERMARK_UPDATED_EVENT));
  return next;
}
