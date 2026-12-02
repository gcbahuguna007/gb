/** Per-owner Gulika/Mandi calculation-method preferences. Classical computation is untouched. */
import {
  loadExtraBodyVisibility, getActiveExtraBodyVisibilityKey,
  SCOPED_EXTRA_BODY_VISIBILITY_PREFIX, EXTRA_BODY_OWNER_CHANGED_EVENT,
  EXTRA_BODY_VISIBILITY_EVENT, subscribeExtraBodyVisibility
} from './extraBodyVisibility.ts';
import { saveCombinedScopedExtraSettingsRecoverably, recoverPendingScopedExtraSettingsTransaction } from './scopedSettingsTransaction.ts';

export interface LagnaExtrasPreferences {
  enabled: boolean;
  outerPlanets: boolean;
  upagrahas: boolean;
  sunriseMethod: 'hinduCenter' | 'apparentUpperLimb';
  mandiMethod: 'phaladeepika' | 'start' | 'middle' | 'end';
}
export type LagnaExtrasCalculationMethods = Pick<LagnaExtrasPreferences, 'sunriseMethod' | 'mandiMethod'>;
export const DEFAULT_LAGNA_EXTRAS: Readonly<LagnaExtrasPreferences> = Object.freeze({
  enabled: false, outerPlanets: false, upagrahas: false,
  sunriseMethod: 'hinduCenter', mandiMethod: 'phaladeepika'
});
export const DEFAULT_LAGNA_CALCULATION_METHODS: Readonly<LagnaExtrasCalculationMethods> = Object.freeze({
  sunriseMethod: 'hinduCenter', mandiMethod: 'phaladeepika'
});
/** Old owner-unknown v1 key: read only for explicit, consented recovery. */
export const LAGNA_EXTRAS_STORAGE_KEY = 'jgb_lagna_extras_v1';
export const SCOPED_LAGNA_EXTRAS_METHODS_PREFIX = 'jgb_lagna_extras_methods_v2_';
export const LAGNA_EXTRAS_CHANGED_EVENT = 'jgb:lagna-extras-changed';

/** Derived from the SAME verified authenticated identity as visibility. */
export function getActiveLagnaExtrasMethodsKey(): string | null {
  const visibilityKey = getActiveExtraBodyVisibilityKey();
  if (!visibilityKey || !visibilityKey.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX)) return null;
  return `${SCOPED_LAGNA_EXTRAS_METHODS_PREFIX}${visibilityKey.slice(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX.length)}`;
}
export function parseLagnaExtrasCalculationMethods(raw: unknown): LagnaExtrasCalculationMethods | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const v = raw as Record<string,unknown>;
  if (v.sunriseMethod !== 'hinduCenter' && v.sunriseMethod !== 'apparentUpperLimb') return null;
  if (v.mandiMethod !== 'phaladeepika' && v.mandiMethod !== 'start' &&
      v.mandiMethod !== 'middle' && v.mandiMethod !== 'end') return null;
  return { sunriseMethod: v.sunriseMethod, mandiMethod: v.mandiMethod };
}
/** Historic v1 may omit method fields: preserve documented defaults, reject invalid present fields. */
export function parseLegacyLagnaCalculationMethods(raw: unknown): LagnaExtrasCalculationMethods | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const v = raw as Record<string,unknown>;
  const methods = {
    sunriseMethod: v.sunriseMethod === undefined ? DEFAULT_LAGNA_CALCULATION_METHODS.sunriseMethod : v.sunriseMethod,
    mandiMethod: v.mandiMethod === undefined ? DEFAULT_LAGNA_CALCULATION_METHODS.mandiMethod : v.mandiMethod
  };
  return parseLagnaExtrasCalculationMethods(methods);
}
export function loadScopedLagnaCalculationMethods(storage: Pick<Storage,'getItem'>, key: string | null): LagnaExtrasCalculationMethods {
  if (!key || !key.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX)) return { ...DEFAULT_LAGNA_CALCULATION_METHODS };
  try {
    const raw = storage.getItem(key);
    return raw === null ? { ...DEFAULT_LAGNA_CALCULATION_METHODS } :
      (parseLagnaExtrasCalculationMethods(JSON.parse(raw)) ?? { ...DEFAULT_LAGNA_CALCULATION_METHODS });
  } catch { return { ...DEFAULT_LAGNA_CALCULATION_METHODS }; }
}
/** Corrupt values remain present for manual recovery; do not silently overwrite them. */
export function inspectActiveLagnaMethods(): 'ok'|'missing'|'corrupt'|'unavailable'|'unresolved' {
  const key = getActiveLagnaExtrasMethodsKey(), visibilityKey = getActiveExtraBodyVisibilityKey();
  if (!key || !visibilityKey || typeof localStorage === 'undefined') return 'unavailable';
  try { localStorage.getItem(key); } catch { return 'unavailable'; }
  if (recoverPendingScopedExtraSettingsTransaction(localStorage, visibilityKey, key) === 'unresolved') return 'unresolved';
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return 'missing';
    try { return parseLagnaExtrasCalculationMethods(JSON.parse(raw)) ? 'ok' : 'corrupt'; }
    catch { return 'corrupt'; }
  } catch { return 'unavailable'; }
}
/** Web Locks serialize Main Settings edits across tabs for browsers supporting the API. */
export async function updateLagnaExtrasCalculationMethodSafely(
  key: 'sunriseMethod'|'mandiMethod', value: LagnaExtrasPreferences[typeof key]
): Promise<LagnaExtrasPreferences> {
  const ownerKey = getActiveLagnaExtrasMethodsKey();
  if (!ownerKey) throw new Error('खाते की सत्यापित पहचान उपलब्ध नहीं है');
  const perform = () => {
    if (getActiveLagnaExtrasMethodsKey() !== ownerKey) throw new Error('गणना-विधि बदलते समय खाता बदल गया');
    return updateLagnaExtrasCalculationMethod(key, value);
  };
  const manager = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return manager ? manager.request(`jgb:methods:${ownerKey}`, {mode:'exclusive'}, perform) : perform();
}

export function loadLagnaExtras(): LagnaExtrasPreferences {
  const visibility = loadExtraBodyVisibility();
  const visibilityKey = getActiveExtraBodyVisibilityKey();
  const methodKey = getActiveLagnaExtrasMethodsKey();
  const methods = typeof localStorage === 'undefined' ||
    recoverPendingScopedExtraSettingsTransaction(localStorage, visibilityKey, methodKey) === 'unresolved'
    ? { ...DEFAULT_LAGNA_CALCULATION_METHODS }
    : loadScopedLagnaCalculationMethods(localStorage, methodKey);
  return { ...methods, enabled: visibility.extraPlanetsVisible || visibility.upagrahasVisible,
    outerPlanets: visibility.extraPlanetsVisible, upagrahas: visibility.upagrahasVisible };
}
function notifyMethodsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LAGNA_EXTRAS_CHANGED_EVENT));
}
/** Never write global v1. Save both settings with rollback if either localStorage write fails. */
export function saveLagnaExtras(value: LagnaExtrasPreferences): LagnaExtrasPreferences {
  const methods = parseLagnaExtrasCalculationMethods(value);
  if (!methods || typeof value.enabled !== 'boolean' || typeof value.outerPlanets !== 'boolean' ||
      typeof value.upagrahas !== 'boolean') throw new TypeError('ग्रह एवं उपग्रह सेटिंग अमान्य है');
  const methodKey = getActiveLagnaExtrasMethodsKey();
  const visibilityKey = getActiveExtraBodyVisibilityKey();
  if (!methodKey || !visibilityKey || typeof localStorage === 'undefined') throw new Error('सत्यापित खाते की पहचान नहीं मिली');
  const flags = {extraPlanetsVisible: value.enabled && value.outerPlanets,
    upagrahasVisible: value.enabled && value.upagrahas};
  saveCombinedScopedExtraSettingsRecoverably(localStorage, visibilityKey, methodKey,
    JSON.stringify(flags), JSON.stringify(methods));
  notifyMethodsChanged();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EXTRA_BODY_VISIBILITY_EVENT));
  return loadLagnaExtras();
}
/** Save both method selections as ONE per-owner localStorage record. Does not touch visibility. */
export function saveLagnaExtrasCalculationMethods(patch: LagnaExtrasCalculationMethods): LagnaExtrasPreferences {
  const safe = parseLagnaExtrasCalculationMethods(patch);
  if (!safe) throw new TypeError('गणना-विधि अमान्य है');
  const key = getActiveLagnaExtrasMethodsKey();
  if (!key || typeof localStorage === 'undefined') throw new Error('सत्यापित खाते की पहचान नहीं मिली');
  const visibilityKey = getActiveExtraBodyVisibilityKey();
  if (recoverPendingScopedExtraSettingsTransaction(localStorage, visibilityKey, key) === 'unresolved')
    throw new Error('पिछला अधूरा सेटिंग परिवर्तन ठीक नहीं हो सका');
  localStorage.setItem(key, JSON.stringify(safe));
  notifyMethodsChanged();
  return loadLagnaExtras();
}
export function updateLagnaExtrasCalculationMethod(
  key: 'sunriseMethod'|'mandiMethod', value: LagnaExtrasPreferences[typeof key]
): LagnaExtrasPreferences {
  if (key !== 'sunriseMethod' && key !== 'mandiMethod') throw new TypeError('गणना-विधि कुंजी अमान्य है');
  if (key === 'sunriseMethod' && value !== 'hinduCenter' && value !== 'apparentUpperLimb') throw new TypeError('सूर्योदय विधि अमान्य है');
  if (key === 'mandiMethod' && !['phaladeepika','start','middle','end'].includes(value)) throw new TypeError('मांदी विधि अमान्य है');
  // Fetch the newest scoped record before patching: rapid changes must not erase one another.
  const existing = loadLagnaExtras();
  return saveLagnaExtrasCalculationMethods({
    sunriseMethod: key === 'sunriseMethod' ? value as LagnaExtrasPreferences['sunriseMethod'] : existing.sunriseMethod,
    mandiMethod: key === 'mandiMethod' ? value as LagnaExtrasPreferences['mandiMethod'] : existing.mandiMethod
  });
}
export function hasRecoverableSharedLagnaCalculationMethods(): boolean {
  try {
    const key = getActiveLagnaExtrasMethodsKey();
    if (!key || localStorage.getItem(key) !== null) return false;
    const raw = localStorage.getItem(LAGNA_EXTRAS_STORAGE_KEY);
    if (raw === null) return false;
    const parsed: unknown = JSON.parse(raw);
    return parseLegacyLagnaCalculationMethods(parsed) !== null;
  } catch { return false; }
}
/** Consent is owner-specific and one-time; preserve the original v1 bytes unchanged. */
export function recoverSharedLagnaCalculationMethodsWithConsent(confirmed: boolean): LagnaExtrasPreferences {
  if (confirmed !== true) throw new Error('पुरानी विधि अपनाने के लिए सहमति आवश्यक है');
  if (!hasRecoverableSharedLagnaCalculationMethods()) throw new Error('पुरानी गणना-विधि उपलब्ध नहीं या इस खाते की विधि पहले से मौजूद है');
  const methods = parseLegacyLagnaCalculationMethods(JSON.parse(localStorage.getItem(LAGNA_EXTRAS_STORAGE_KEY)!));
  if (!methods) throw new Error('पुरानी गणना-विधि अमान्य है');
  return saveLagnaExtrasCalculationMethods(methods);
}
export function subscribeToLagnaExtras(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LAGNA_EXTRAS_STORAGE_KEY ||
        event.key?.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX)) callback();
  };
  const unsubscribeVisibility = subscribeExtraBodyVisibility(callback);
  window.addEventListener(LAGNA_EXTRAS_CHANGED_EVENT, callback);
  window.addEventListener(EXTRA_BODY_OWNER_CHANGED_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    unsubscribeVisibility();
    window.removeEventListener(LAGNA_EXTRAS_CHANGED_EVENT, callback);
    window.removeEventListener(EXTRA_BODY_OWNER_CHANGED_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}
