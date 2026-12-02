/** Explicit, opt-in local backup adapter. Authentication secrets and sessions are excluded. */
import { createEncryptedBackup, readEncryptedBackup, type EncryptedBackup } from './secureBackupEngine.ts';
import { readSurveyList, validateSurvey } from './vastuHouseSurveyEngine.ts';
import { isKundliDeletionProtected } from './localKundliDeletionGuard.ts';
import { EXTRA_BODY_VISIBILITY_KEY, LEGACY_EXTRA_BODY_KEY, EXTRA_BODY_VISIBILITY_EVENT, SCOPED_EXTRA_BODY_VISIBILITY_PREFIX, getActiveExtraBodyVisibilityKey, parseExtraBodyVisibility, migrateLegacyExtraVisibility } from './extraBodyVisibility.ts';
import { LAGNA_EXTRAS_CHANGED_EVENT, LAGNA_EXTRAS_STORAGE_KEY, SCOPED_LAGNA_EXTRAS_METHODS_PREFIX, getActiveLagnaExtrasMethodsKey, parseLagnaExtrasCalculationMethods, parseLegacyLagnaCalculationMethods } from './lagnaExtrasPreferences.ts';

// Only non-authentication application content. Unknown keys are never imported.
const ALLOWED_KEY = /^(jyotish_(kundli|kundlis|saved_kundlis|chart|birth|location|active_location|settings|customization|custom_categories|domain_formulas|custom_rules|appearance|notes|panchang|muhurat|posters|official_brand_logo)(_|$)|kundli_|chart_|birth_|custom_location_)/i;
// Authentication profiles also use `jyotish_user_<id>`; only this historical
// guest-only preference key is non-authentication content. Never export or
// overwrite registered users' profiles from portable backups.
const LEGACY_GUEST_PREFERENCES_KEY = 'jyotish_user_guest_local';
const AUTH_PROFILE_KEY = /^jyotish_user_(?!guest_local$)[a-z0-9_-]+$/i;
/** Real keys used by offline app modules that do not share the legacy jyotish_* prefixes. */
const EXTRA_SAVED_DATA_KEY = /^(?:jyotish_(?:app_customization_v1|brand_watermark_v1|recent_birthplaces_v1|favorite_birthplaces_v1|default_location_v1|vaidik_sankalp_edit_v1|vaidik_sankalp_edit_v2_(?:guest_local|user_[a-z0-9_-]+)|show_kp_house_activation_pct)|vedic_active_location|jgb\.pdf\.brand\.(?:profiles|active)\.v1|jgb_lagna_extras_v1|jgb_extra_body_visibility_v2|jgb_extra_body_visibility_v3_(?:guest_local|user_[a-z0-9_-]{1,96})|jgb_lagna_extras_methods_v2_(?:guest_local|user_[a-z0-9_-]{1,96}))$/i;
/** Per-owner Vastu surveys, including optional photos/floor plans, are durable private content. */
export const VASTU_SURVEY_BACKUP_PREFIX = 'jgb_vastu_survey_v1_';
export const isVastuSurveyBackupKey = (key: string): boolean =>
  /^jgb_vastu_survey_v1_[a-z0-9_-]{1,96}$/i.test(key);
const MAX_VASTU_SURVEY_CHARS = 6_000_000; // Same readable limit as readSurveyList.
const MAX_BACKUP_ENTRIES = 10000;
// Preserve the original maximum size for unrelated user-managed application data.
const MAX_ENTRY_CHARS = 3_250_000;
const MAX_TOTAL_CHARS = 20_000_000;
const FORBIDDEN_KEY = /(auth|token|session|credential|password|secret|private.?key|api.?key)/i;
const LEGACY_PHALIT_KEY = /^(?:jyotish_custom_sutras_v1_|jgb-personal-prediction-v1:)/i;
const isExcludedBackupKey = (key: string): boolean =>
  LEGACY_PHALIT_KEY.test(key) || FORBIDDEN_KEY.test(key);
export const isAdditionalDurableBackupKey = (key: string): boolean =>
  (EXTRA_SAVED_DATA_KEY.test(key) || isVastuSurveyBackupKey(key)) &&
  !isExcludedBackupKey(key) && key.length <= 180;
export const isBackupEligibleKey = (key: string): boolean =>
  (((ALLOWED_KEY.test(key) || key === LEGACY_GUEST_PREFERENCES_KEY) && key.length <= 180) || isAdditionalDurableBackupKey(key)) && !isExcludedBackupKey(key);

/**
 * Legacy encrypted backups could contain registered-user profile records.
 * Remove ONLY those historical records before import; retain Kundlis/settings,
 * but still reject session tokens, credentials, unknown keys and bad payloads.
 */
export function sanitizeLegacyBackupProfiles(entries: Record<string, string>): Record<string, string> {
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new Error('बैकअप डेटा अमान्य');
  const safeEntries: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(entries)) {
    if (AUTH_PROFILE_KEY.test(key) || LEGACY_PHALIT_KEY.test(key)) continue;
    safeEntries[key] = value;
  }
  validateBackupEntries(safeEntries);
  return safeEntries;
}

export function collectBackupEntries(storage: Pick<Storage,'length'|'key'|'getItem'>): Record<string,string> {
  const result: Record<string,string> = Object.create(null);
  for (let i=0;i<storage.length;i++) {
    const name=storage.key(i);
    if (name && (EXTRA_SAVED_DATA_KEY.test(name) || name.startsWith(VASTU_SURVEY_BACKUP_PREFIX)) && !isExcludedBackupKey(name) && !isAdditionalDurableBackupKey(name)) {
      throw new Error('एक सहेजी गई प्रविष्टि की कुंजी बहुत लंबी है; पूर्ण बैकअप नहीं बन सका');
    }
    // Export only the active, VERIFIED account's scoped visibility; never
    // bundle another user's settings or the old unowned v2 shared key.
    if (name === EXTRA_BODY_VISIBILITY_KEY || name === LEGACY_EXTRA_BODY_KEY ||
        (name?.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX) && name !== getActiveExtraBodyVisibilityKey()) ||
        (name?.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX) && name !== getActiveLagnaExtrasMethodsKey())) continue;
    if (name && isBackupEligibleKey(name)) {
      const value=storage.getItem(name);
      if (value!==null) result[name]=value;
    }
  }
  validateBackupEntries(result);
  return result;
}

/** Verify that a survey backup is complete/readable, not merely syntactically valid JSON. */
export function parseVastuSurveyBackupPayload(value: string): {version: 1; surveys: Record<string, unknown>[]} {
  if (typeof value !== 'string' || value.length > MAX_VASTU_SURVEY_CHARS) {
    throw new Error('वास्तु सर्वेक्षण का बैकअप निर्धारित आकार से अधिक है।');
  }
  let parsed: unknown;
  try { parsed = JSON.parse(value); }
  catch { throw new Error('वास्तु सर्वेक्षण का JSON अमान्य है।'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('वास्तु सर्वेक्षण डेटा अमान्य है।');
  const payload = parsed as Record<string, unknown>;
  if (payload.version !== 1 || !Array.isArray(payload.surveys) || payload.surveys.length > 30) {
    throw new Error('वास्तु सर्वेक्षण का संस्करण या सूची अमान्य है।');
  }
  const ids = new Set<string>();
  for (const item of payload.surveys) {
    const normalized = validateSurvey(item);
    if (!normalized || ids.has(normalized.id)) throw new Error('वास्तु सर्वेक्षण में अमान्य या डुप्लिकेट रिकॉर्ड है।');
    ids.add(normalized.id);
  }
  // Apply the same fail-closed parser as the live storage reader. This also
  // rejects optional photo/floor-plan media that would otherwise be silently
  // stripped by validateSurvey on a future edit after restore.
  readSurveyList({getItem: () => value}, 'vastu-backup-validation');
  return {version: 1, surveys: payload.surveys as Record<string, unknown>[]};
}

/** Enforce bounded, safe storage content before encryption or mutation. */
export function validateBackupEntries(entries: Record<string,string>): void {
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new Error('बैकअप डेटा अमान्य');
  const names = Object.keys(entries);
  if (names.length > MAX_BACKUP_ENTRIES) throw new Error('बहुत अधिक बैकअप प्रविष्टियाँ');
  let total = 0;
  for (const name of names) {
    const value = entries[name];
    if (!isBackupEligibleKey(name) || typeof value !== 'string' ||
      value.length > (isVastuSurveyBackupKey(name) ? MAX_VASTU_SURVEY_CHARS : MAX_ENTRY_CHARS)) {
      throw new Error('असुरक्षित या बहुत बड़ी बैकअप प्रविष्टि');
    }
    if (isVastuSurveyBackupKey(name)) parseVastuSurveyBackupPayload(value);
    if (name === EXTRA_BODY_VISIBILITY_KEY || name.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX)) {
      let parsed: unknown;
      try { parsed = JSON.parse(value); } catch { throw new Error('ग्रह एवं उपग्रह दृश्यता का बैकअप JSON अमान्य है।'); }
      if (!parseExtraBodyVisibility(parsed)) throw new Error('ग्रह एवं उपग्रह दृश्यता का बैकअप अमान्य है।');
    }
    if (name.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX)) {
      let parsed: unknown;
      try { parsed = JSON.parse(value); } catch { throw new Error('गणना-विधि बैकअप का JSON अमान्य है।'); }
      if (!parseLagnaExtrasCalculationMethods(parsed)) throw new Error('गणना-विधि बैकअप अमान्य है।');
    }
    total += value.length + name.length;
    if (total > MAX_TOTAL_CHARS) throw new Error('बैकअप का आकार निर्धारित सीमा से अधिक है');
  }
}


export async function exportEncryptedLocalBackup(storage: Pick<Storage,'length'|'key'|'getItem'>, password:string):Promise<EncryptedBackup> {
  return createEncryptedBackup(collectBackupEntries(storage),password);
}

export async function inspectEncryptedLocalBackup(envelope:EncryptedBackup,password:string) {
  const payload=await readEncryptedBackup(envelope,password);
  const entries=sanitizeLegacyBackupProfiles(payload.data as Record<string,string>);
  const names=Object.keys(entries);
  return {createdAt:payload.createdAt, keys:names, entries:entries as Record<string,string>};
}

export type BackupRestoreMode = 'merge' | 'replace';

export interface BackupRestorePlan {
  totalKeys: number;
  newKeys: number;
  changedKeys: number;
  unchangedKeys: number;
  preservedKeys: number;
  addedKundlis: number;
  excludedDeletedKundlis: number;
  conflictedKundlis: number;
  addedVastuSurveys: number;
  conflictedVastuSurveys: number;
  writes: Record<string, string>;
}

function isSavedKundliArrayKey(key: string): boolean {
  return key === 'jyotish_saved_kundlis' || key.startsWith('jyotish_kundlis_v2_');
}

/** Merge distinct saved charts without replacing an existing chart with the same ID. */
function mergeKundliArrays(current: string, incoming: string): {
  merged: string;
  added: number;
  conflicts: number;
} | null {
  try {
    const oldRecords: unknown = JSON.parse(current);
    const newRecords: unknown = JSON.parse(incoming);
    if (!Array.isArray(oldRecords) || !Array.isArray(newRecords) ||
      ![...oldRecords, ...newRecords].every(item => item && typeof item === 'object' && !Array.isArray(item))) return null;

    const recordIdentity = (item: Record<string, unknown>): string =>
      typeof item.id === 'string' && item.id.trim()
        ? `id:${item.id.trim()}`
        : `legacy:${JSON.stringify(item)}`;
    const mergedRecords = [...oldRecords];
    const existing = new Map<string, string>();
    for (const item of oldRecords as Record<string, unknown>[]) {
      existing.set(recordIdentity(item), JSON.stringify(item));
    }
    let added = 0;
    let conflicts = 0;
    for (const item of newRecords as Record<string, unknown>[]) {
      const id = recordIdentity(item);
      const serialized = JSON.stringify(item);
      if (!existing.has(id)) {
        mergedRecords.push(item);
        existing.set(id, serialized);
        added++;
      } else if (existing.get(id) !== serialized) {
        conflicts++;
      }
    }
    return { merged: added ? JSON.stringify(mergedRecords) : current, added, conflicts };
  } catch {
    // Unreadable charts must never be overwritten by an automatic merge.
    return null;
  }
}

/** Safe house-by-house merge: never overwrite a different survey with the same ID. */
function mergeVastuSurveyBackups(current: string, incoming: string): {merged: string; added: number; conflicts: number} | null {
  try {
    const original = parseVastuSurveyBackupPayload(current);
    const restored = parseVastuSurveyBackupPayload(incoming);
    const known = new Map<string, string>(original.surveys.map(s => [s.id as string, JSON.stringify(s)] as const));
    const result = [...original.surveys];
    let added = 0;
    let conflicts = 0;
    for (const survey of restored.surveys) {
      const id = survey.id as string;
      if (!known.has(id)) {
        result.push(survey);
        known.set(id, JSON.stringify(survey));
        added++;
      } else if (known.get(id) !== JSON.stringify(survey)) {
        conflicts++;
      }
    }
    if (result.length > 30) throw new Error('वास्तु सर्वेक्षण की 30 घरों की सीमा पूरी है।');
    const merged = added ? JSON.stringify({version: 1, surveys: result}) : current;
    if (added) parseVastuSurveyBackupPayload(merged);
    return {merged, added, conflicts};
  } catch {
    // Malformed or oversized existing state cannot be safely replaced in merge mode.
    return null;
  }
}

/** Preview exactly which local keys would change before touching any saved data. */
export function planLocalBackupRestore(
  storage: Pick<Storage, 'getItem'>,
  entries: Record<string, string>,
  mode: BackupRestoreMode = 'merge'
): BackupRestorePlan {
  validateBackupEntries(entries);
  const activeScopeKey = getActiveExtraBodyVisibilityKey();
  const activeMethodKey = getActiveLagnaExtrasMethodsKey();
  // A portable archive must never rewrite another local account's scoped flags.
  for (const name of Object.keys(entries)) {
    if (name.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX) && name !== activeScopeKey) {
      throw new Error('बैकअप में किसी अन्य खाते की ग्रह दृश्यता है; दूसरे खाते पर रिस्टोर अस्वीकार किया गया।');
    }
    if (name.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX) && name !== activeMethodKey) {
      throw new Error('बैकअप में किसी अन्य खाते की गुलिक-मांदी गणना-विधि है; रिस्टोर अस्वीकार किया गया।');
    }
  }
  const writes: Record<string, string> = Object.create(null);
  const plan: BackupRestorePlan = {
    totalKeys: Object.keys(entries).length,
    newKeys: 0, changedKeys: 0, unchangedKeys: 0, preservedKeys: 0,
    addedKundlis: 0, excludedDeletedKundlis: 0, conflictedKundlis: 0, addedVastuSurveys: 0, conflictedVastuSurveys: 0, writes
  };
  for (const [key, rawIncoming] of Object.entries(entries)) {
    // The pre-463 v2 key is unowned. Keep it in the backup payload only as
    // input to explicit REPLACE migration; never write it back globally.
    if (key === EXTRA_BODY_VISIBILITY_KEY || key === LEGACY_EXTRA_BODY_KEY) { plan.preservedKeys++; continue; }
    // Portable archives intentionally exclude the on-device deletion journal.
    // Never reintroduce a chart while its Cloud delete is pending, or after
    // this device has acknowledged a durable local deletion barrier.
    let incoming = rawIncoming;
    if (key.startsWith('jyotish_kundlis_v2_')) {
      const owner = key.slice('jyotish_kundlis_v2_'.length);
      let records: unknown;
      try { records = JSON.parse(incoming); } catch { throw new Error('बैकअप की कुंडली सूची का JSON अमान्य है।'); }
      if (!Array.isArray(records)) throw new Error('बैकअप की कुंडली सूची अमान्य है।');
      const kept = records.filter((record: unknown) => {
        if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('बैकअप का कुंडली रिकॉर्ड अमान्य है।');
        const chart = record as Record<string, unknown>;
        if (typeof chart.id !== 'string' || chart.userId !== owner) throw new Error('बैकअप में कुंडली का मालिक या ID अमान्य है।');
        return !isKundliDeletionProtected(storage, owner, chart.id);
      });
      if (kept.length !== records.length) {
        plan.excludedDeletedKundlis += records.length - kept.length;
        incoming = JSON.stringify(kept);
      }
    }
    const current = storage.getItem(key);
    if (key.startsWith('jyotish_kundlis_v2_') && current !== null) {
      const owner = key.slice('jyotish_kundlis_v2_'.length);
      let local: unknown;
      try { local = JSON.parse(current); } catch { throw new Error('मौजूदा कुंडली संग्रह खराब है; restore रोका गया।'); }
      if (!Array.isArray(local)) throw new Error('मौजूदा कुंडली संग्रह अमान्य है; restore रोका गया।');
      for (const record of local) {
        if (!record || typeof record !== 'object' || Array.isArray(record) ||
            typeof record.id !== 'string' || record.userId !== owner) {
          throw new Error('मौजूदा कुंडली की पहचान अमान्य है; restore रोका गया।');
        }
        if (isKundliDeletionProtected(storage, owner, record.id)) {
          throw new Error('मौजूदा सूची में हटाई हुई कुंडली मौजूद है; पहले सुरक्षित recovery आवश्यक है।');
        }
      }
    }
    if (current === incoming) {
      plan.unchangedKeys++;
      continue;
    }
    if (current === null) {
      writes[key] = incoming;
      plan.newKeys++;
      continue;
    }
    if (mode === 'merge') {
      if (isVastuSurveyBackupKey(key)) {
        const merged = mergeVastuSurveyBackups(current, incoming);
        if (merged) {
          plan.addedVastuSurveys += merged.added;
          plan.conflictedVastuSurveys += merged.conflicts;
          if (merged.added) { writes[key] = merged.merged; plan.changedKeys++; }
          else plan.preservedKeys++;
        } else plan.preservedKeys++;
        continue;
      }
      if (isSavedKundliArrayKey(key)) {
        const merged = mergeKundliArrays(current, incoming);
        if (merged) {
          plan.addedKundlis += merged.added;
          plan.conflictedKundlis += merged.conflicts;
          if (merged.added) {
            writes[key] = merged.merged;
            plan.changedKeys++;
          } else {
            plan.preservedKeys++;
          }
          continue;
        }
      }
      plan.preservedKeys++;
      continue;
    }
    writes[key] = incoming;
    plan.changedKeys++;
  }
  // Explicit REPLACE is an owner-confirmed import. Convert legacy shared v2,
  // or the old v1 Master when v2 is absent, into the currently verified v3 owner.
  // A v3 entry already belonging to this owner is authoritative.
  if (mode === 'replace' && activeScopeKey &&
      !Object.prototype.hasOwnProperty.call(entries, activeScopeKey) &&
      (Object.prototype.hasOwnProperty.call(entries, EXTRA_BODY_VISIBILITY_KEY) ||
       Object.prototype.hasOwnProperty.call(entries, LEGACY_EXTRA_BODY_KEY))) {
    let incomingVisibility: string;
    if (Object.prototype.hasOwnProperty.call(entries, EXTRA_BODY_VISIBILITY_KEY)) {
      incomingVisibility = entries[EXTRA_BODY_VISIBILITY_KEY]; // Already strictly validated.
    } else {
      let legacy: unknown;
      try { legacy = JSON.parse(entries[LEGACY_EXTRA_BODY_KEY]); }
      catch { throw new Error('पुराने ग्रह/उपग्रह सेटिंग बैकअप का JSON अमान्य है।'); }
      if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy) ||
          typeof (legacy as Record<string,unknown>).enabled !== 'boolean') {
        throw new Error('पुराने ग्रह/उपग्रह बैकअप की संरचना अमान्य है।');
      }
      incomingVisibility = JSON.stringify(migrateLegacyExtraVisibility(legacy));
    }
    const currentVisibility = storage.getItem(activeScopeKey);
    plan.totalKeys++;
    if (currentVisibility === incomingVisibility) plan.unchangedKeys++;
    else if (currentVisibility === null) { writes[activeScopeKey] = incomingVisibility; plan.newKeys++; }
    else { writes[activeScopeKey] = incomingVisibility; plan.changedKeys++; }
  }
  // Explicit REPLACE may import historic ownerless v1 methods, but only into
  // the currently authenticated owner's scoped key. No global method writes.
  // A modern owner-scoped archive record takes precedence.
  if (mode === 'replace' && activeMethodKey &&
      !Object.prototype.hasOwnProperty.call(entries, activeMethodKey) &&
      Object.prototype.hasOwnProperty.call(entries, LAGNA_EXTRAS_STORAGE_KEY)) {
    let legacy: unknown;
    try { legacy = JSON.parse(entries[LAGNA_EXTRAS_STORAGE_KEY]); }
    catch { throw new Error('पुरानी गणना-विधि बैकअप का JSON अमान्य है।'); }
    const methods = parseLegacyLagnaCalculationMethods(legacy);
    if (!methods) throw new Error('पुरानी गणना-विधि बैकअप अमान्य है।');
    const incomingMethods = JSON.stringify(methods);
    const existingMethods = storage.getItem(activeMethodKey);
    plan.totalKeys++;
    if (existingMethods === incomingMethods) plan.unchangedKeys++;
    else if (existingMethods === null) { writes[activeMethodKey] = incomingMethods; plan.newKeys++; }
    else { writes[activeMethodKey] = incomingMethods; plan.changedKeys++; }
  }
  // Check size again after merging arrays; no writes may occur if the result is too large.
  validateBackupEntries(writes);
  return plan;
}

/** Must only be called after the user has reviewed and explicitly confirmed restore.
 * Roll back all writes if any setItem fails. Existing unrelated keys are never removed.
 */
export function restoreLocalBackupAtomically(
  storage: Pick<Storage,'getItem'|'setItem'|'removeItem'>,
  entries:Record<string,string>,
  mode: BackupRestoreMode = 'replace'
):number {
  const plan = planLocalBackupRestore(storage, entries, mode);
  const keys=Object.keys(plan.writes);
  const before=new Map<string,string|null>();
  for (const k of keys) before.set(k,storage.getItem(k));
  const changed:string[]=[];
  try {
    for(const k of keys){
      // Record a key before writing: a faulty adapter can mutate then throw.
      changed.push(k);
      storage.setItem(k,plan.writes[k]);
    }
  } catch(err) {
    const failedRollback: string[] = [];
    for(const k of changed.reverse()) {
      const old=before.get(k);
      try {if(old===null||old===undefined)storage.removeItem(k);else storage.setItem(k,old);}
      catch { failedRollback.push(k); }
    }
    if (failedRollback.length) {
      throw new Error(`रिस्टोर बाधित: ${failedRollback.length} प्रविष्टियों की वापसी की पुष्टि नहीं हुई। ऐप बंद न करें; पहले वर्तमान डेटा का बैकअप लें।`, {cause:err});
    }
    throw new Error('रिस्टोर असफल; पुराने डेटा को वापस रखने का प्रयास किया गया', {cause:err});
  }
  // `storage` events do not fire in the tab performing localStorage writes.
  // Notify mounted Kundli/PDF views only after EVERY restore write succeeds.
  // A failed/rolled-back restore must never broadcast a new visibility state.
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined' && storage === localStorage) {
    try {
      if (keys.some(key => key.startsWith(SCOPED_EXTRA_BODY_VISIBILITY_PREFIX))) window.dispatchEvent(new Event(EXTRA_BODY_VISIBILITY_EVENT));
      if (keys.some(key => key.startsWith(SCOPED_LAGNA_EXTRAS_METHODS_PREFIX))) window.dispatchEvent(new Event(LAGNA_EXTRAS_CHANGED_EVENT));
    } catch { /* restored bytes are already durable; UI re-reads on next mount */ }
  }
  return keys.length;
}
