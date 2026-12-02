/** Five presentation-only extras. Never alters the classical nine-graha computation. */
import { getAuthenticationState } from './authSystem.ts';
import { recoverPendingScopedExtraSettingsTransaction } from './scopedSettingsTransaction.ts';

export const EXTRA_BODY_REGISTRY = Object.freeze({
  uranus: Object.freeze({ id: 'uranus', hindi: 'अरुण', english: 'Uranus', group: 'planet' }),
  neptune: Object.freeze({ id: 'neptune', hindi: 'वरुण', english: 'Neptune', group: 'planet' }),
  pluto: Object.freeze({ id: 'pluto', hindi: 'यम', english: 'Pluto', group: 'planet' }),
  gulika: Object.freeze({ id: 'gulika', hindi: 'गुलिक', english: 'Gulika', group: 'upagraha' }),
  mandi: Object.freeze({ id: 'mandi', hindi: 'मांदी', english: 'Mandi', group: 'upagraha' })
});
export type ExtraBodyId = keyof typeof EXTRA_BODY_REGISTRY;
export interface ExtraBodyVisibility { extraPlanetsVisible: boolean; upagrahasVisible: boolean }
export const DEFAULT_EXTRA_BODY_VISIBILITY: Readonly<ExtraBodyVisibility> = Object.freeze({ extraPlanetsVisible: false, upagrahasVisible: false });
/** Old shared key, kept only for explicit opt-in recovery and historical backup compatibility. */
export const EXTRA_BODY_VISIBILITY_KEY = 'jgb_extra_body_visibility_v2';
export const LEGACY_EXTRA_BODY_KEY = 'jgb_lagna_extras_v1';
export const SCOPED_EXTRA_BODY_VISIBILITY_PREFIX = 'jgb_extra_body_visibility_v3_';
export const EXTRA_BODY_VISIBILITY_EVENT = 'jgb:extra-body-visibility-changed';
export const EXTRA_BODY_OWNER_CHANGED_EVENT = 'jgb:extra-body-owner-changed';

/** Invalid authenticated IDs are not silently treated as Guest. */
export function getScopedExtraBodyVisibilityKey(authenticatedUserId: string | null): string | null {
  if (authenticatedUserId === null) return `${SCOPED_EXTRA_BODY_VISIBILITY_PREFIX}guest_local`;
  if (!/^[a-z0-9_-]{1,96}$/i.test(authenticatedUserId)) return null;
  return `${SCOPED_EXTRA_BODY_VISIBILITY_PREFIX}user_${authenticatedUserId}`;
}

/** Always resolve through the app's VERIFIED session, not untrusted profile or email storage. */
export function getActiveExtraBodyVisibilityKey(): string | null {
  try {
    const state = getAuthenticationState();
    if (state.isAuthenticated) return getScopedExtraBodyVisibilityKey(state.userId ?? '');
    return getScopedExtraBodyVisibilityKey(null);
  } catch { return null; }
}

export function parseExtraBodyVisibility(value: unknown): ExtraBodyVisibility | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.extraPlanetsVisible !== 'boolean' || typeof v.upagrahasVisible !== 'boolean') return null;
  return { extraPlanetsVisible: v.extraPlanetsVisible, upagrahasVisible: v.upagrahasVisible };
}
export function migrateLegacyExtraVisibility(value: unknown): ExtraBodyVisibility {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_EXTRA_BODY_VISIBILITY };
  const old = value as Record<string, unknown>;
  if (old.enabled !== true) return { ...DEFAULT_EXTRA_BODY_VISIBILITY };
  return {
    extraPlanetsVisible: !Object.prototype.hasOwnProperty.call(old, 'outerPlanets') || old.outerPlanets === true,
    upagrahasVisible: !Object.prototype.hasOwnProperty.call(old, 'upagrahas') || old.upagrahas === true
  };
}

export type ExtraBodyPreferenceStore = Pick<Storage, 'getItem' | 'setItem'>;
export function loadScopedExtraBodyVisibility(storage: Pick<Storage, 'getItem'>, key: string | null): ExtraBodyVisibility {
  if (!key || !key.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX)) return { ...DEFAULT_EXTRA_BODY_VISIBILITY };
  try {
    const raw = storage.getItem(key);
    return raw === null ? { ...DEFAULT_EXTRA_BODY_VISIBILITY } :
      (parseExtraBodyVisibility(JSON.parse(raw)) ?? { ...DEFAULT_EXTRA_BODY_VISIBILITY });
  } catch { return { ...DEFAULT_EXTRA_BODY_VISIBILITY }; }
}

export type ScopedPreferenceIntegrity = 'ok' | 'missing' | 'corrupt' | 'unavailable' | 'unresolved';
/** Explicitly report a corrupt scoped record, rather than silently showing only OFF/OFF. */
export function inspectActiveExtraBodyVisibility(): ScopedPreferenceIntegrity {
  const key = getActiveExtraBodyVisibilityKey();
  if (!key || typeof localStorage === 'undefined') return 'unavailable';
  try { localStorage.getItem(key); } catch { return 'unavailable'; }
  const result = recoverPendingScopedExtraSettingsTransaction(localStorage, key,
    key.replace(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX, 'jgb_lagna_extras_methods_v2_'));
  if (result === 'unresolved') return 'unresolved';
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return 'missing';
    try { return parseExtraBodyVisibility(JSON.parse(raw)) ? 'ok' : 'corrupt'; }
    catch { return 'corrupt'; }
  } catch { return 'unavailable'; }
}
/** Cross-tab serialized update in browsers with Web Locks; old synchronous API stays for compatibility. */
export async function updateExtraBodyVisibilityGroupSafely(group: keyof ExtraBodyVisibility, visible: boolean): Promise<ExtraBodyVisibility> {
  const ownerKey = getActiveExtraBodyVisibilityKey();
  if (!ownerKey) throw new Error('खाते की सत्यापित पहचान उपलब्ध नहीं है');
  const perform = () => {
    if (getActiveExtraBodyVisibilityKey() !== ownerKey) throw new Error('सेटिंग बदलने के दौरान खाता बदल गया');
    return updateExtraBodyVisibilityGroup(group, visible);
  };
  const manager = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return manager ? manager.request(`jgb:visibility:${ownerKey}`, {mode:'exclusive'}, perform) : perform();
}

export function loadExtraBodyVisibility(): ExtraBodyVisibility {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_EXTRA_BODY_VISIBILITY };
  const activeKey = getActiveExtraBodyVisibilityKey();
  if (activeKey && recoverPendingScopedExtraSettingsTransaction(localStorage, activeKey,
      activeKey.replace(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX, 'jgb_lagna_extras_methods_v2_')) === 'unresolved')
    return { ...DEFAULT_EXTRA_BODY_VISIBILITY };
  // No automatic fallback to the unowned v2 key, including for Guest. An old
  // shared key could have belonged to another account on this device.
  return loadScopedExtraBodyVisibility(localStorage, activeKey);
}
export function saveExtraBodyVisibility(value: ExtraBodyVisibility): ExtraBodyVisibility {
  const safe = parseExtraBodyVisibility(value);
  if (!safe) throw new TypeError('दृश्यता सेटिंग अमान्य है');
  const key = getActiveExtraBodyVisibilityKey();
  if (!key || typeof localStorage === 'undefined') throw new Error('खाते की सत्यापित पहचान उपलब्ध नहीं है');
  if (recoverPendingScopedExtraSettingsTransaction(localStorage, key,
      key.replace(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX, 'jgb_lagna_extras_methods_v2_')) === 'unresolved')
    throw new Error('पिछला अधूरा सेटिंग परिवर्तन ठीक नहीं हो सका');
  localStorage.setItem(key, JSON.stringify(safe));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EXTRA_BODY_VISIBILITY_EVENT));
  return safe;
}
export function updateExtraBodyVisibilityGroup(group: keyof ExtraBodyVisibility, visible: boolean): ExtraBodyVisibility {
  if (group !== 'extraPlanetsVisible' && group !== 'upagrahasVisible') throw new TypeError('दृश्यता समूह अमान्य है');
  if (typeof visible !== 'boolean') throw new TypeError('दृश्यता स्थिति अमान्य है');
  return saveExtraBodyVisibility({ ...loadExtraBodyVisibility(), [group]: visible });
}

/** Shared v2/v1 data remains quarantined until the current owner explicitly opts in. */
export function hasRecoverableSharedExtraBodyVisibility(): boolean {
  try {
    const key = getActiveExtraBodyVisibilityKey();
    if (!key || localStorage.getItem(key) !== null) return false;
    const v2 = localStorage.getItem(EXTRA_BODY_VISIBILITY_KEY);
    if (v2 !== null) return parseExtraBodyVisibility(JSON.parse(v2)) !== null;
    const v1 = localStorage.getItem(LEGACY_EXTRA_BODY_KEY);
    if (v1 === null) return false;
    const old: unknown = JSON.parse(v1);
    return !!old && typeof old === 'object' && !Array.isArray(old) &&
      typeof (old as Record<string,unknown>).enabled === 'boolean';
  } catch { return false; }
}
export function recoverSharedExtraBodyVisibilityWithConsent(confirmed: boolean): ExtraBodyVisibility {
  if (confirmed !== true) throw new Error('पुरानी साझा सेटिंग अपनाने के लिए सहमति आवश्यक है');
  if (!hasRecoverableSharedExtraBodyVisibility()) throw new Error('पुरानी साझा सेटिंग उपलब्ध नहीं है या इस खाते के लिए दृश्यता पहले से सुरक्षित है');
  const raw = localStorage.getItem(EXTRA_BODY_VISIBILITY_KEY);
  const value = raw !== null ? parseExtraBodyVisibility(JSON.parse(raw)) :
    migrateLegacyExtraVisibility(JSON.parse(localStorage.getItem(LEGACY_EXTRA_BODY_KEY)!));
  if (!value) throw new Error('पुरानी सेटिंग अमान्य है');
  // Never remove or overwrite the shared original; copying is one-time and owner-scoped.
  return saveExtraBodyVisibility(value);
}

export function subscribeExtraBodyVisibility(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === EXTRA_BODY_VISIBILITY_KEY || event.key === LEGACY_EXTRA_BODY_KEY ||
        event.key?.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX) ||
        event.key === 'jyotish_active_session_user_id' || event.key === 'jyotish_auth_session_v2') callback();
  };
  window.addEventListener(EXTRA_BODY_VISIBILITY_EVENT, callback);
  window.addEventListener(EXTRA_BODY_OWNER_CHANGED_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EXTRA_BODY_VISIBILITY_EVENT, callback);
    window.removeEventListener(EXTRA_BODY_OWNER_CHANGED_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}
export function isVisibleExtraBody(id: string, visibility: ExtraBodyVisibility): id is ExtraBodyId {
  if (!Object.prototype.hasOwnProperty.call(EXTRA_BODY_REGISTRY, id)) return false;
  return EXTRA_BODY_REGISTRY[id as ExtraBodyId].group === 'planet' ? visibility.extraPlanetsVisible : visibility.upagrahasVisible;
}
export function expectedVisibleExtraBodyCount(visibility: ExtraBodyVisibility): number {
  return (Object.keys(EXTRA_BODY_REGISTRY) as ExtraBodyId[])
    .filter(id => isVisibleExtraBody(id, visibility)).length;
}
export function filterVisibleExtraBodies<T extends {id: string}>(items: readonly T[], visibility: ExtraBodyVisibility): T[] {
  return items.filter(item => isVisibleExtraBody(item.id, visibility) &&
    (!('longitude' in item) || (typeof item.longitude === 'number' && Number.isFinite(item.longitude))));
}
