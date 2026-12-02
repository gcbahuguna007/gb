/** Phase364: durable, owner-scoped local deletion barriers.
 * These markers contain no chart facts and deliberately are NOT part of
 * portable backups (an old archive must not erase an active device's barriers).
 * A write-ahead marker prevents a stale IndexedDB entry or old backup from
 * silently recreating a deleted local chart after the Cloud journal is acked.
 */
export const LOCAL_KUNDLI_DELETE_PREFIX = 'jyotish_local_deleted_kundlis_v1_';
const CLOUD_PENDING_DELETE_PREFIX = 'jyotish_pending_cloud_deletes_v1_';
const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const DIGEST = /^[a-f0-9]{64}$/;

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function entryKey(prefix: string, owner: string, id: string): string {
  if (!VALID_ID.test(owner) || !VALID_ID.test(id)) throw new Error('कुंडली deletion की पहचान अमान्य है।');
  return `${prefix}${owner}/${id}`;
}

function readMarker(storage: Reader, owner: string, id: string): {nonce: string} | null {
  const raw = storage.getItem(entryKey(LOCAL_KUNDLI_DELETE_PREFIX, owner, id));
  if (raw === null) return null;
  let row: Record<string, unknown>;
  try { row = JSON.parse(raw); } catch { throw new Error('स्थानीय deletion marker क्षतिग्रस्त है; डेटा पुनर्स्थापन रोका गया।'); }
  if (!row || row.version !== 1 || row.ownerId !== owner || row.id !== id ||
      typeof row.nonce !== 'string' || row.nonce.length < 4 || row.nonce.length > 128 ||
      typeof row.deletedAt !== 'string' || !Number.isFinite(Date.parse(row.deletedAt))) {
    throw new Error('स्थानीय deletion marker अमान्य है; डेटा पुनर्स्थापन रोका गया।');
  }
  return {nonce: row.nonce};
}

/** Also validates the pre-Phase364 Cloud write-ahead journal in this storage. */
export function isKundliDeletionProtected(storage: Reader, owner: string, id: string): boolean {
  if (readMarker(storage, owner, id)) return true;
  const pending = storage.getItem(entryKey(CLOUD_PENDING_DELETE_PREFIX, owner, id));
  if (pending === null) return false;
  let row: Record<string, unknown>;
  try { row = JSON.parse(pending); } catch { throw new Error('लंबित Cloud deletion journal क्षतिग्रस्त है; restore रोका गया।'); }
  if (!row || row.ownerId !== owner || row.id !== id ||
      typeof row.firebaseUid !== 'string' || !VALID_ID.test(row.firebaseUid) ||
      typeof row.deletedDigest !== 'string' || !DIGEST.test(row.deletedDigest) ||
      typeof row.nonce !== 'string' || !row.nonce ||
      typeof row.localUpdatedAt !== 'string' || row.localUpdatedAt.length > 64) {
    throw new Error('लंबित Cloud deletion journal अमान्य है; restore रोका गया।');
  }
  return true;
}

export interface PreparedLocalDeletion { ownerId: string; id: string; nonce: string; created: boolean; }

/** Must be called synchronously BEFORE removal from the scoped chart list. */
export function prepareLocalKundliDeletion(storage: Writer, ownerId: string, id: string): PreparedLocalDeletion {
  const prior = readMarker(storage, ownerId, id);
  if (prior) return {ownerId, id, nonce: prior.nonce, created: false};
  const nonce = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  const entry = {version: 1, ownerId, id, nonce, deletedAt: new Date().toISOString()};
  storage.setItem(entryKey(LOCAL_KUNDLI_DELETE_PREFIX, ownerId, id), JSON.stringify(entry));
  // Refuse adapters that silently drop writes; chart must stay until marker persisted.
  if (!readMarker(storage, ownerId, id)) throw new Error('स्थानीय deletion marker सुरक्षित नहीं हुआ।');
  return {ownerId, id, nonce, created: true};
}

/** Roll back only a newly-created marker, never a pre-existing deletion barrier. */
export function rollbackLocalKundliDeletion(storage: Writer, intent: PreparedLocalDeletion): void {
  if (!intent.created) return;
  const prior = readMarker(storage, intent.ownerId, intent.id);
  if (!prior || prior.nonce !== intent.nonce) throw new Error('Deletion marker बदल गया; उसे सुरक्षित रखा गया।');
  storage.removeItem(entryKey(LOCAL_KUNDLI_DELETE_PREFIX, intent.ownerId, intent.id));
}
