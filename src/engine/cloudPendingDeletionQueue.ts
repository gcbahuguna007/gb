/** Durable, account-scoped cloud-deletion intents.
 * No birth/name/coordinate/notes data is persisted in this journal.
 * A link is installed ONLY after Firebase/local credential verification.
 * All journal writes are synchronous and precede removal from local storage.
 */
import type { SavedKundli } from './kundliStorageEngine.ts';
import { fingerprintCloudKundliSync } from './cloudKundliConflictPolicy.ts';
import { prepareLocalKundliDeletion } from './localKundliDeletionGuard.ts';

const LINK_PREFIX = 'jyotish_verified_cloud_link_v1_';
const DELETE_PREFIX = 'jyotish_pending_cloud_deletes_v1_';
const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DIGEST = /^[a-f0-9]{64}$/;
const fallback = new Map<string, string>();
const memoryStorage = {
  get length(){ return fallback.size; },
  key: (i: number) => [...fallback.keys()][i] ?? null,
  getItem: (k: string) => fallback.get(k) ?? null,
  setItem: (k: string, v: string) => { fallback.set(k, v); },
  removeItem: (k: string) => { fallback.delete(k); },
};
function storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'> {
  return globalThis.localStorage && typeof globalThis.localStorage.getItem === 'function'
    ? globalThis.localStorage : memoryStorage;
}
function validId(s: string): boolean { return typeof s === 'string' && VALID_ID.test(s); }
function key(prefix: string, owner: string): string {
  if (!validId(owner)) throw new Error('स्थानीय खाते की पहचान अमान्य है।');
  return `${prefix}${owner}`;
}

export interface PendingCloudDeletion {
  readonly id: string;
  readonly ownerId: string;
  readonly firebaseUid: string;
  readonly deletedDigest: string;
  readonly localUpdatedAt: string;
  readonly nonce: string;
}
interface VerifiedLink { ownerId: string; firebaseUid: string; email: string; }

function getLink(ownerId: string): VerifiedLink | null {
  const raw = storage().getItem(key(LINK_PREFIX, ownerId));
  if (raw === null) return null;
  let parsed: VerifiedLink;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Cloud account link क्षतिग्रस्त है; deletion रोकी गई।'); }
  if (!parsed || parsed.ownerId !== ownerId || !validId(parsed.firebaseUid) ||
      typeof parsed.email !== 'string' || !parsed.email.includes('@')) {
    throw new Error('Cloud account link अमान्य है; deletion रोकी गई।');
  }
  return parsed;
}

/** Register the verified identity once, never rebind owner A to Google B. */
export function rememberVerifiedCloudAccountLink(ownerId: string, firebaseUid: string, email: string): void {
  if (!validId(ownerId) || !validId(firebaseUid) ||
      typeof email !== 'string' || !email.trim().includes('@')) {
    throw new Error('Cloud account binding अमान्य है।');
  }
  const cleanEmail = email.trim().toLowerCase();
  const previous = getLink(ownerId);
  if (previous && (previous.firebaseUid !== firebaseUid || previous.email !== cleanEmail)) {
    throw new Error('स्थानीय खाता पहले किसी दूसरे Google खाते से जुड़ा था; Cloud sync रोकी गई।');
  }
  if (!previous) {
    storage().setItem(key(LINK_PREFIX, ownerId), JSON.stringify({ ownerId, firebaseUid, email: cleanEmail }));
  }
}

/** One atomic storage key per deleted record, avoiding lost writes when two
 * browser tabs delete different charts concurrently. The slash separator is
 * not allowed in owner/record IDs and therefore cannot be ambiguous. */
function deletionKey(ownerId: string, id: string): string {
  if (!validId(id)) throw new Error('Cloud deletion record ID अमान्य है।');
  return `${key(DELETE_PREFIX, ownerId)}/${id}`;
}
function validatePending(entry: unknown, ownerId: string, id: string): PendingCloudDeletion {
  const row = entry as PendingCloudDeletion;
  if (!row || row.ownerId !== ownerId || row.id !== id ||
      !validId(row.firebaseUid) || !VALID_DIGEST.test(row.deletedDigest) ||
      typeof row.localUpdatedAt !== 'string' || row.localUpdatedAt.length > 64 ||
      typeof row.nonce !== 'string' || !row.nonce) {
    throw new Error('Pending cloud deletions की संरचना अमान्य है; sync रोकी गई।');
  }
  return row;
}
function readQueue(ownerId: string): PendingCloudDeletion[] {
  const st = storage();
  const prefix = `${key(DELETE_PREFIX, ownerId)}/`;
  const result: PendingCloudDeletion[] = [];
  if (st.length > 200000) throw new Error('Pending cloud deletion storage असामान्य है।');
  for (let i=0; i<st.length; i++) {
    const k = st.key(i);
    if (!k?.startsWith(prefix)) continue;
    const id=k.slice(prefix.length);
    const raw=st.getItem(k);
    if (raw===null) continue; // A concurrent tab acknowledged this entry.
    let parsed: unknown;
    try { parsed=JSON.parse(raw); } catch { throw new Error('Pending cloud deletions क्षतिग्रस्त हैं; sync रोकी गई।'); }
    result.push(validatePending(parsed,ownerId,id));
    if (result.length>5000) throw new Error('Pending cloud deletions की सीमा पार हुई।');
  }
  return result;
}

export interface PreparedCloudDeletion { entry: PendingCloudDeletion; created: boolean; }

/** For a local-only account nothing is queued. For a previously cloud-linked
 * owner this journal MUST be persisted before local saved chart deletion. */
export function preparePendingCloudDeletion(ownerId: string, chart: SavedKundli): PreparedCloudDeletion | null {
  if (chart.userId !== ownerId || !validId(chart.id)) throw new Error('Deletion का स्थानीय खाता/रिकॉर्ड अमान्य है।');
  const link = getLink(ownerId);
  if (!link) return null;
  const queue = readQueue(ownerId);
  const prior = queue.find((entry) => entry.id === chart.id);
  const cloudComparable = {
    id: chart.id, ownerUid: link.firebaseUid,
    personName: (chart.personName || 'जातक').trim().slice(0, 120) || 'जातक',
    // Deletion fingerprint must match the exact gender-aware Cloud payload.
    ...(chart.gender !== undefined ? { gender: chart.gender } : {}),
    birthDate: (chart.birthDate || '1990-01-01').trim().slice(0, 20),
    birthTime: (chart.birthTime || '12:00').trim().slice(0, 16),
    cityName: (chart.city?.name || chart.city?.hindiName || 'उज्जैन').trim().slice(0, 160) || 'उज्जैन',
    stateName: (chart.city?.state || '').trim().slice(0, 120),
    countryName: (chart.city?.country || 'India').trim().slice(0, 120),
    latitude: Math.max(-90, Math.min(90, Number(chart.coordinates?.latitude ?? chart.city?.latitude ?? 23.1765))),
    longitude: Math.max(-180, Math.min(180, Number(chart.coordinates?.longitude ?? chart.city?.longitude ?? 75.7885))),
    timezoneId: (chart.timezoneId || chart.city?.timezoneId || 'Asia/Kolkata').trim().slice(0, 80) || 'Asia/Kolkata',
    timezoneOffset: Math.max(-14, Math.min(14, Number(chart.timezoneOffset ?? chart.city?.timezone ?? 5.5))),
    ayanamsha: chart.ayanamsha === 'Raman' || chart.ayanamsha === 'KP' ? chart.ayanamsha : 'Lahiri',
    houseSystem: chart.calculationSettings?.houseSystem === 'Placidus' || chart.calculationSettings?.houseSystem === 'Equal' ? chart.calculationSettings.houseSystem : 'WholeSign',
    nodeType: chart.calculationSettings?.nodeType === 'True' ? 'True' : 'Mean',
    notes: (chart.notes || '').trim().slice(0, 2000),
  };
  // Refuse unsafe normalization or truncated fields rather than silently
  // allow a fingerprint of a different remote version.
  if (cloudComparable.id !== chart.id || !Number.isFinite(cloudComparable.latitude) ||
      !Number.isFinite(cloudComparable.longitude) || !Number.isFinite(cloudComparable.timezoneOffset) ||
      (chart.notes || '').trim().length > 2000 || chart.calculationSettings?.defaultDivision !== undefined &&
      chart.calculationSettings.defaultDivision !== 1) {
    throw new Error('Cloud deletion का सुरक्षित fingerprint नहीं बन सका।');
  }
  const deletedDigest = fingerprintCloudKundliSync(cloudComparable);
  // A crash after journaling, before removing the chart, can be resumed by
  // explicitly retrying deletion of the exact same version.
  if (prior) {
    if (prior.firebaseUid !== link.firebaseUid || prior.deletedDigest !== deletedDigest) {
      throw new Error('Pending cloud deletion का रिकॉर्ड बदल गया; manual review आवश्यक है।');
    }
    return {entry: prior, created: false};
  }
  const nonce = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const item: PendingCloudDeletion = { id: chart.id, ownerId, firebaseUid: link.firebaseUid,
    deletedDigest, localUpdatedAt: chart.updatedAt, nonce };
  // Atomic per-record write; do not overwrite another tab's pending intent.
  if (storage().getItem(deletionKey(ownerId, chart.id)) !== null) {
    throw new Error('इस कुंडली का deletion पहले से लंबित है।');
  }
  storage().setItem(deletionKey(ownerId, chart.id), JSON.stringify(item));
  return {entry: item, created: true};
}

export function listPendingCloudDeletions(ownerId: string, firebaseUid: string): PendingCloudDeletion[] {
  const link = getLink(ownerId);
  if (!link || link.firebaseUid !== firebaseUid) {
    throw new Error('Pending deletions गलत Google खाते में लागू नहीं की जा सकतीं।');
  }
  const queue = readQueue(ownerId);
  if (queue.some((entry) => entry.firebaseUid !== firebaseUid)) {
    throw new Error('Pending deletions में Google UID मेल नहीं खाता।');
  }
  return queue;
}
export function hasPendingCloudDeletion(ownerId: string, firebaseUid: string, id: string): boolean {
  const link=getLink(ownerId);
  if (!link || link.firebaseUid !== firebaseUid) throw new Error('Pending deletions गलत Google खाते में लागू नहीं की जा सकतीं।');
  const raw=storage().getItem(deletionKey(ownerId,id));
  if (raw===null) return false;
  let item: unknown;
  try { item=JSON.parse(raw); } catch { throw new Error('Pending cloud deletions क्षतिग्रस्त हैं; sync रोकी गई।'); }
  if (validatePending(item,ownerId,id).firebaseUid !== firebaseUid) {
    throw new Error('Pending deletion Google UID अमान्य है।');
  }
  return true;
}
/** Only clear the exact durable intent after a server transaction succeeds,
 * or when a local delete write failed and the same intent is being rolled back. */
export function acknowledgePendingCloudDeletion(entry: PendingCloudDeletion, serverConfirmed = false): void {
  const raw = storage().getItem(deletionKey(entry.ownerId,entry.id));
  let current: PendingCloudDeletion | null = null;
  try { current = raw === null ? null : validatePending(JSON.parse(raw),entry.ownerId,entry.id); }
  catch { throw new Error('Pending deletion की पहचान बदल गई; journal सुरक्षित रखा गया।'); }
  if (!current || current.nonce !== entry.nonce || current.firebaseUid !== entry.firebaseUid) {
    throw new Error('Pending deletion की पहचान बदल गई; journal सुरक्षित रखा गया।');
  }
  // Preserve a local suppression barrier after a successful server tombstone,
  // including deletion intents created by pre-Phase364 app versions. Never
  // install this barrier when rolling back a failed local deletion write.
  if (serverConfirmed) prepareLocalKundliDeletion(storage(), entry.ownerId, entry.id);
  storage().removeItem(deletionKey(entry.ownerId,entry.id));
}
/** Fail closed when corrupt queue makes an ID's status unknowable. */
export function hasPendingLocalDeletion(ownerId: string, id: string): boolean {
  const raw=storage().getItem(deletionKey(ownerId,id));
  if (raw===null) return false;
  let item: unknown;
  try { item=JSON.parse(raw); } catch { throw new Error('Pending cloud deletions क्षतिग्रस्त हैं; sync रोकी गई।'); }
  validatePending(item,ownerId,id);
  return true;
}
