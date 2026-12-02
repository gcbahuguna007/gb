/** Crash-recovery journal for the legacy combined visibility + method save.
 * This is NOT a general-purpose atomic localStorage transaction. React UI uses
 * independent single-key writes; a pending combined write is repaired on read.
 */
export const SCOPED_EXTRA_SETTINGS_TX_PREFIX = 'jgb_extra_settings_tx_v1_';
const VIS_PREFIX = 'jgb_extra_body_visibility_v3_';
const METHOD_PREFIX = 'jgb_lagna_extras_methods_v2_';

type Store = Pick<Storage, 'getItem'|'setItem'|'removeItem'>;
interface Journal {
  visibilityKey: string;
  methodKey: string;
  previousVisibility: string | null;
  previousMethods: string | null;
  nextVisibility: string;
  nextMethods: string;
}

export function scopedExtraSettingsTransactionKey(visibilityKey: string | null, methodKey: string | null): string | null {
  if (!visibilityKey?.startsWith(VIS_PREFIX) || !methodKey?.startsWith(METHOD_PREFIX)) return null;
  const owner = visibilityKey.slice(VIS_PREFIX.length);
  if (!/^(guest_local|user_[a-z\d_-]{1,96})$/i.test(owner) || methodKey !== METHOD_PREFIX + owner) return null;
  return SCOPED_EXTRA_SETTINGS_TX_PREFIX + owner;
}

function isJournal(raw: unknown, visibilityKey: string, methodKey: string): raw is Journal {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const v = raw as Record<string,unknown>;
  return v.visibilityKey === visibilityKey && v.methodKey === methodKey &&
    (v.previousVisibility === null || typeof v.previousVisibility === 'string') &&
    (v.previousMethods === null || typeof v.previousMethods === 'string') &&
    typeof v.nextVisibility === 'string' && typeof v.nextMethods === 'string';
}
function restore(store: Store, key: string, value: string | null) {
  if (value === null) store.removeItem(key);
  else store.setItem(key, value);
}
/** Resolve a crashed two-key write, but never overwrite a third-party concurrent value. */
export function recoverPendingScopedExtraSettingsTransaction(store: Store, visibilityKey: string | null, methodKey: string | null): 'none'|'recovered'|'unresolved' {
  const key = scopedExtraSettingsTransactionKey(visibilityKey, methodKey);
  if (!key || !visibilityKey || !methodKey) return 'unresolved';
  try {
    const raw = store.getItem(key);
    if (raw === null) return 'none';
    const parsed: unknown = JSON.parse(raw);
    if (!isJournal(parsed, visibilityKey, methodKey)) return 'unresolved';
    const currentVis = store.getItem(visibilityKey), currentMethods = store.getItem(methodKey);
    const done = currentVis === parsed.nextVisibility && currentMethods === parsed.nextMethods;
    // A completed write needs only journal cleanup; an interrupted write reverts.
    if (!done) {
      if (currentVis !== parsed.previousVisibility && currentVis !== parsed.nextVisibility) return 'unresolved';
      if (currentMethods !== parsed.previousMethods && currentMethods !== parsed.nextMethods) return 'unresolved';
      restore(store, visibilityKey, parsed.previousVisibility);
      restore(store, methodKey, parsed.previousMethods);
    }
    store.removeItem(key);
    return 'recovered';
  } catch { return 'unresolved'; }
}
/** Journal first; on failure restore old bytes. If recovery itself fails, keep journal. */
export function saveCombinedScopedExtraSettingsRecoverably(store: Store, visibilityKey: string, methodKey: string,
  nextVisibility: string, nextMethods: string): void {
  const journalKey = scopedExtraSettingsTransactionKey(visibilityKey, methodKey);
  if (!journalKey) throw new Error('खाते की सेटिंग कुंजी अमान्य है');
  const pending = recoverPendingScopedExtraSettingsTransaction(store, visibilityKey, methodKey);
  if (pending === 'unresolved') throw new Error('पिछला अधूरा सेटिंग परिवर्तन ठीक नहीं हो सका');
  const previousVisibility = store.getItem(visibilityKey), previousMethods = store.getItem(methodKey);
  store.setItem(journalKey, JSON.stringify({ visibilityKey, methodKey, previousVisibility, previousMethods,
    nextVisibility, nextMethods } satisfies Journal));
  try {
    store.setItem(methodKey, nextMethods);
    store.setItem(visibilityKey, nextVisibility);
    store.removeItem(journalKey);
  } catch (cause) {
    const repaired = recoverPendingScopedExtraSettingsTransaction(store, visibilityKey, methodKey);
    // This can return 'recovered' for a completed two-key write whose journal
    // removal threw. Undo such a write as the API has reported failure.
    if (repaired === 'recovered') {
      try {
        restore(store, visibilityKey, previousVisibility);
        restore(store, methodKey, previousMethods);
      } catch { throw new Error('सेटिंग लिखने में त्रुटि और पिछली स्थिति बहाल होने की पुष्टि नहीं हुई', {cause}); }
    } else if (repaired === 'unresolved') {
      throw new Error('सेटिंग लिखने में त्रुटि; अधूरा परिवर्तन सुरक्षित रूप से ठीक नहीं हो सका', {cause});
    }
    throw new Error('सेटिंग सुरक्षित नहीं हो सकी; पिछली स्थिति बहाल की गई', {cause});
  }
}
