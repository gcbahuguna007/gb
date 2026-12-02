/**
 * Cloud Login (Google Sign-In) & Multi-Device Firestore Sync Engine
 *
 * Synchronizes:
 * 1. /users/{userId} — Public Astrologer Branding & UI Customization Preferences
 * 2. /users/{userId}/private/contact — Isolated PII (email, phone, whatsapp, address)
 * 3. /users/{userId}/kundlis/{kundliId} — Saved Vedic Kundli Records across devices
 *
 * Enforces strict validation synchronicity with firebase-blueprint.json & firestore.rules.
 */

import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  runTransaction,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase.ts';
import {
  getActiveUser,
  registerUserSecure,
  loginUserSecure,
  updateUserProfile,
  type UserProfile,
} from './authSystem.ts';
import {
  getSavedKundlis,
  removeKundliRecordFromCloud,
  markConfirmedRemoteKundliDeletion,
  registerCloudSyncHooks,
  saveKundliRecord,
  type SavedKundli,
} from './kundliStorageEngine.ts';
import { OFFLINE_CITIES } from './citiesData.ts';
import { assertCloudKundliPayloadIsLossless, fingerprintCloudKundli, fingerprintCloudKundliSync, sameCloudKundliFacts, isValidCloudGender, sha256TextSync } from './cloudKundliConflictPolicy.ts';
import { rememberCloudBackgroundResume } from './backgroundCloudPolicy.ts';
import {
  assertVerifiedCloudLocalBinding,
  createVerifiedCloudLocalBinding,
  CloudAccountMismatchError,
  type VerifiedCloudLocalBinding,
} from './cloudSyncIdentityPolicy.ts';
import { rememberVerifiedCloudAccountLink, listPendingCloudDeletions, hasPendingCloudDeletion, hasPendingLocalDeletion, acknowledgePendingCloudDeletion } from './cloudPendingDeletionQueue.ts';

// Exact schema constants synchronized with firebase-blueprint.json & firestore.rules
export const CLOUD_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const MAX_ID_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_BRANDING_TITLE_LENGTH = 160;
export const MAX_SPECIALIZATION_LENGTH = 200;
export const MAX_LOCATION_NAME_LENGTH = 160;
export const MAX_PHOTO_URL_LENGTH = 1024;
export const MAX_CUSTOMIZATION_JSON_LENGTH = 20000;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_PHONE_LENGTH = 40;
export const MAX_ADDRESS_LENGTH = 300;
export const MAX_NOTES_LENGTH = 2000;

export interface CloudSyncState {
  isConnected: boolean;
  isSyncing: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  syncedKundliCount: number;
  conflictedKundliCount: number;
  lastSyncedAt: string | null;
  errorMessage: string | null;
}

let currentCloudState: CloudSyncState = {
  isConnected: false,
  isSyncing: false,
  uid: null,
  email: null,
  displayName: null,
  photoURL: null,
  emailVerified: false,
  syncedKundliCount: 0,
  conflictedKundliCount: 0,
  lastSyncedAt: null,
  errorMessage: null,
};

const listeners = new Set<(state: CloudSyncState) => void>();
let activeKundliSnapshotUnsub: Unsubscribe | null = null;
let authListenerInitialized = false;
let isPullingFromCloud = false;
// Never persist this binding in localStorage: it is issued only after a verified
// local credential login/registration and invalidated on Firebase auth changes.
let verifiedCloudLocalBinding: VerifiedCloudLocalBinding | null = null;
let cloudAuthEpoch = 0;
let observedFirebaseUid: string | null = null;
let pendingBridge: { uid: string; epoch: number; promise: Promise<UserProfile> } | null = null;

function clearVerifiedCloudIdentity(): void {
  ++cloudAuthEpoch;
  verifiedCloudLocalBinding = null;
  activeKundliSnapshotUnsub?.();
  activeKundliSnapshotUnsub = null;
  acknowledgedCloudRevisions.clear();
  unresolvedCloudConflicts.clear();
}

function requireVerifiedCloudIdentity(
  fbUser: FirebaseUser | null = auth.currentUser,
  expected?: VerifiedCloudLocalBinding,
): VerifiedCloudLocalBinding {
  try {
    // Firebase UID, verified email, local ID and local email MUST all match.
    if (!fbUser || !auth.currentUser || auth.currentUser.uid !== fbUser.uid ||
        auth.currentUser.email !== fbUser.email) {
      throw new CloudAccountMismatchError();
    }
    return assertVerifiedCloudLocalBinding(verifiedCloudLocalBinding, fbUser, getActiveUser(), expected);
  } catch (error) {
    // A late operation from user A must not disconnect a newly verified user B.
    // Invalidate the active binding only when it is itself stale or inconsistent.
    const currentUid = auth.currentUser?.uid;
    const newerValidBinding = Boolean(
      expected && verifiedCloudLocalBinding && verifiedCloudLocalBinding !== expected &&
      verifiedCloudLocalBinding.firebaseUid === currentUid,
    );
    if (!newerValidBinding) {
      clearVerifiedCloudIdentity();
      notifyCloudState({
        isConnected: false, isSyncing: false, uid: null, email: null,
        displayName: null, photoURL: null, emailVerified: false,
        syncedKundliCount: 0, conflictedKundliCount: 0, lastSyncedAt: null,
        errorMessage: error instanceof Error ? error.message : 'स्थानीय और Google खाते मेल नहीं खाते।',
      });
    }
    throw error;
  }
}

/**
 * Per-record, account-scoped baseline of the last PROVEN cloud contents.
 * Only SHA-256 of canonical facts + cloud revision is retained, never PII.
 * A missing/corrupt journal is not permission to overwrite a different copy.
 * Keep these records through sign-out/restart; the exact verified owner/UID
 * pair is checked at each cloud entry point before consulting the journal.
 */
const CLOUD_BASELINE_KEY_PREFIX = 'jyotish_cloud_revision_baseline_v1_';
interface CloudRevisionBaseline {
  version: 1;
  localOwnerId: string;
  firebaseUid: string;
  kundliId: string;
  remoteRevision: string;
  factDigest: string;
}
function cloudBaselineStorage(): Storage {
  if (typeof window === 'undefined' || !window.localStorage ||
      typeof window.localStorage.getItem !== 'function' ||
      typeof window.localStorage.setItem !== 'function') {
    throw new Error('स्थायी Cloud revision storage उपलब्ध नहीं है; सुरक्षित sync रोका गया।');
  }
  return window.localStorage;
}
function cloudBaselineKey(owner: string, uid: string, id: string): string {
  if (!CLOUD_ID_REGEX.test(id) || id.length > MAX_ID_LENGTH ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(owner) ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error('Cloud revision journal के owner/ID अमान्य हैं।');
  }
  return `${CLOUD_BASELINE_KEY_PREFIX}${owner}/${uid}/${id}`;
}
function cloudRevisionOf(row: Record<string, unknown>): string {
  const value = row.clientUpdatedAt;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new Error('क्लाउड कुंडली में सत्यापन योग्य revision अनुपस्थित है।');
  }
  return value;
}
function loadCloudBaseline(owner: string, uid: string, id: string): CloudRevisionBaseline | null {
  const raw = cloudBaselineStorage().getItem(cloudBaselineKey(owner, uid, id));
  if (raw === null) return null;
  try {
    const item = JSON.parse(raw) as CloudRevisionBaseline;
    if (item.version !== 1 || item.localOwnerId !== owner || item.firebaseUid !== uid ||
        item.kundliId !== id || typeof item.remoteRevision !== 'string' ||
        !Number.isFinite(Date.parse(item.remoteRevision)) ||
        typeof item.factDigest !== 'string' || !/^[a-f0-9]{64}$/.test(item.factDigest)) {
      throw new Error('invalid journal');
    }
    return item;
  } catch {
    throw new Error('Cloud revision journal खराब या दूसरे खाते का है; overwrite रोका गया।');
  }
}
function rememberCloudBaseline(
  owner: string, uid: string, id: string, remote: Record<string, unknown>,
): void {
  const item: CloudRevisionBaseline = {
    version: 1, localOwnerId: owner, firebaseUid: uid, kundliId: id,
    remoteRevision: cloudRevisionOf(remote),
    factDigest: fingerprintCloudKundliSync(remote),
  };
  const store = cloudBaselineStorage();
  store.setItem(cloudBaselineKey(owner, uid, id), JSON.stringify(item));
  // Storage failures and lost writes must not silently become acknowledged edits.
  if (loadCloudBaseline(owner, uid, id)?.factDigest !== item.factDigest ||
      loadCloudBaseline(owner, uid, id)?.remoteRevision !== item.remoteRevision) {
    throw new Error('Cloud revision journal लिखने की पुष्टि नहीं हुई।');
  }
}
function forgetCloudBaseline(owner: string, uid: string, id: string): void {
  cloudBaselineStorage().removeItem(cloudBaselineKey(owner, uid, id));
}
/**
 * Three-way merge: stored BASE, current LOCAL, server-verified REMOTE.
 * A changed remote is safe to pull only if LOCAL still has BASE facts.
 * A changed local is safe to push only if REMOTE still has BASE facts.
 * Missing BASE, untrusted same-revision mutations, or two edits => conflict.
 */
function decideCloudThreeWayMerge(
  owner: string, uid: string, id: string,
  local: Record<string, unknown>, remote: Record<string, unknown>,
): 'identical' | 'pull' | 'push' | 'conflict' {
  if (sameCloudKundliFacts(local, remote)) return 'identical';
  const baseline = loadCloudBaseline(owner, uid, id);
  if (!baseline) return 'conflict';
  const localDigest = fingerprintCloudKundliSync(local);
  const remoteDigest = fingerprintCloudKundliSync(remote);
  const remoteRevision = cloudRevisionOf(remote);
  if (localDigest === baseline.factDigest && remoteDigest !== baseline.factDigest &&
      remoteRevision !== baseline.remoteRevision) return 'pull';
  if (localDigest !== baseline.factDigest && remoteDigest === baseline.factDigest) return 'push';
  return 'conflict';
}

const acknowledgedCloudRevisions = new Map<string, string>();
const unresolvedCloudConflicts = new Set<string>();
function revisionKey(uid: string, id: string): string { return `${uid}:${id}`; }
function markCloudConflict(uid: string, id: string) {
  unresolvedCloudConflicts.add(revisionKey(uid, id));
  notifyCloudState({
    conflictedKundliCount: unresolvedCloudConflicts.size,
    errorMessage: 'क्लाउड और इस डिवाइस पर अलग ग्राहक रिकॉर्ड मिले हैं। कोई प्रति ओवरराइट नहीं हुई। पहले बैकअप लेकर मतभेद की समीक्षा करें।'
  });
}
function clearCloudConflict(uid: string, id: string) {
  unresolvedCloudConflicts.delete(revisionKey(uid, id));
  notifyCloudState({
    conflictedKundliCount: unresolvedCloudConflicts.size,
    ...(unresolvedCloudConflicts.size === 0 && currentCloudState.errorMessage?.startsWith('क्लाउड और इस डिवाइस')
      ? { errorMessage: null } : {})
  });
}

export class CloudKundliConflictError extends Error {
  constructor(public readonly kundliId: string) {
    super(`कुंडली ${kundliId} का क्लाउड संस्करण अलग है; ओवरराइट नहीं किया गया।`);
    this.name = 'CloudKundliConflictError';
  }
}


function notifyCloudState(patch: Partial<CloudSyncState>) {
  currentCloudState = { ...currentCloudState, ...patch };
  for (const listener of listeners) {
    try {
      listener(currentCloudState);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getCloudSyncState(): CloudSyncState {
  return currentCloudState;
}

export function subscribeToCloudSyncState(
  callback: (state: CloudSyncState) => void
): () => void {
  listeners.add(callback);
  callback(currentCloudState);
  initCloudSyncListener();
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Sanitizes an arbitrary ID into a valid Firestore path ID matching ^[a-zA-Z0-9_\-]+$ (1..128 chars)
 */
export function sanitizeCloudId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, MAX_ID_LENGTH);
  if (cleaned.length >= 1 && CLOUD_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

/**
 * Firebase rules cap customizationJson at 20,000 UTF-8 bytes. Unlike plain
 * profile strings, JSON MUST NEVER be sliced: doing so corrupts valid settings
 * and can overwrite a previously valid cloud profile with broken JSON.
 *
 * Accept whitespace-heavy input after lossless JSON serialization, but reject
 * any genuinely oversized/invalid settings before making Firestore writes.
 * The caller retains the original local setting for explicit user resolution.
 */
function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let i = 0; i < value.length; i++) {
    const cp = value.codePointAt(i)!;
    bytes += cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;
    if (cp > 0xffff) i++;
  }
  return bytes;
}

export class CloudCustomizationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CloudCustomizationValidationError';
  }
}

export function validateCloudCustomizationJson(raw: unknown = '{}'): string {
  if (typeof raw !== 'string') {
    throw new CloudCustomizationValidationError('कस्टमाइजेशन डेटा JSON टेक्स्ट नहीं है; क्लाउड में नहीं भेजा गया।');
  }
  // Avoid very large user-controlled strings exhausting memory during parsing.
  if (raw.length > 1_000_000) {
    throw new CloudCustomizationValidationError('कस्टमाइजेशन JSON असामान्य रूप से बड़ी है; मूल सेटिंग सुरक्षित है, क्लाउड अपडेट रोका गया।');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CloudCustomizationValidationError('कस्टमाइजेशन सेटिंग वैध JSON नहीं है; मूल सेटिंग सुरक्षित है, क्लाउड अपडेट रोका गया।');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CloudCustomizationValidationError('कस्टमाइजेशन JSON में settings object आवश्यक है; क्लाउड अपडेट रोका गया।');
  }
  let canonical: string;
  try {
    canonical = JSON.stringify(parsed, (_key, value: unknown) => {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        throw new CloudCustomizationValidationError('कस्टमाइजेशन JSON में असामान्य संख्या है; क्लाउड अपडेट रोका गया।');
      }
      return value;
    });
  } catch (error) {
    if (error instanceof CloudCustomizationValidationError) throw error;
    throw new CloudCustomizationValidationError('कस्टमाइजेशन डेटा को सुरक्षित JSON में बदला नहीं जा सका।');
  }
  const size = utf8ByteLength(canonical);
  if (size > MAX_CUSTOMIZATION_JSON_LENGTH) {
    throw new CloudCustomizationValidationError(
      `कस्टमाइजेशन JSON ${size} UTF-8 bytes है (अधिकतम ${MAX_CUSTOMIZATION_JSON_LENGTH}); मूल सेटिंग सुरक्षित है, क्लाउड अपडेट रोका गया।`
    );
  }
  return canonical;
}

/**
 * Validates and constructs a strict UserProfilePublic payload matching firebase-blueprint.json
 */
export function buildValidatedUserProfilePublicPayload(
  uid: string,
  localUser: UserProfile | null,
  fbUser: FirebaseUser | null,
  customizationRaw?: string
) {
  const cleanUid = sanitizeCloudId(uid, 'usr');
  const displayName =
    clampString(
      localUser?.professionalName ||
        localUser?.loginName ||
        fbUser?.displayName ||
        'ज्योतिषाचार्य गणेश बहुगुणा',
      MAX_DISPLAY_NAME_LENGTH
    ) || 'ज्योतिषाचार्य गणेश बहुगुणा';

  const brandingTitle = clampString(
    localUser?.professionalName || displayName,
    MAX_BRANDING_TITLE_LENGTH
  );
  const specialization = clampString(
    localUser?.designation || 'वैदिक ज्योतिष एवं पंचांग',
    MAX_SPECIALIZATION_LENGTH
  );
  const locationName = clampString(
    localUser?.organization || 'उज्जैन, भारत',
    MAX_LOCATION_NAME_LENGTH
  );
  const rawPhoto = localUser?.photoUrl || fbUser?.photoURL || '';
  const photoUrl = rawPhoto.startsWith('data:')
    ? ''
    : clampString(rawPhoto, MAX_PHOTO_URL_LENGTH);
  // Firestore rules require a bounded JSON string. Never truncate structured data.
  const customizationJson = validateCloudCustomizationJson(customizationRaw ?? '{}');

  return {
    uid: cleanUid,
    displayName,
    brandingTitle,
    specialization,
    locationName,
    photoUrl,
    customizationJson,
  };
}

/**
 * Validates and constructs a strict UserPrivateInfo payload matching firebase-blueprint.json
 */
export function buildValidatedUserPrivateInfoPayload(
  uid: string,
  localUser: UserProfile | null,
  fbUser: FirebaseUser | null
) {
  const cleanUid = sanitizeCloudId(uid, 'usr');
  return {
    uid: cleanUid,
    email: clampString(fbUser?.email || localUser?.email || '', MAX_EMAIL_LENGTH),
    phone: clampString(localUser?.phone || '', MAX_PHONE_LENGTH),
    whatsapp: clampString(localUser?.phone || '', MAX_PHONE_LENGTH),
    address: clampString(localUser?.organization || '', MAX_ADDRESS_LENGTH),
  };
}

/** Phase365: never silently shorten a saved Kundli fact for Firestore.
 * Missing optional/legacy fields retain established defaults, but an existing
 * value must be copied exactly or rejected with a field-specific error.
 */
function cloudKundliText(
  value: unknown, field: string, maxLength: number,
  options: { required?: boolean; fallback?: string; minLength?: number } = {},
): string {
  const resolved = value === undefined ? options.fallback : value;
  if (typeof resolved !== 'string') {
    throw new Error(`क्लाउड कुंडली का ${field} टेक्स्ट अमान्य है; स्थानीय रिकॉर्ड सुरक्षित है।`);
  }
  if (resolved.length > maxLength) {
    throw new Error(`क्लाउड में ${field} की सीमा ${maxLength} अक्षर है (मौजूदा ${resolved.length}); मूल विवरण काटकर अपलोड नहीं किया जाएगा।`);
  }
  if ((options.required && !resolved.trim()) || resolved.length < (options.minLength ?? 0)) {
    throw new Error(`क्लाउड कुंडली का ${field} खाली या अधूरा है; अनुमानित जानकारी नहीं भेजी गई।`);
  }
  return resolved;
}
function cloudKundliNumber(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`क्लाउड कुंडली का ${field} अमान्य है; निर्देशांक/समय बदलकर अपलोड नहीं किया जाएगा।`);
  }
  return value;
}

/**
 * Validates and constructs a strict CloudKundliRecord payload matching firebase-blueprint.json.
 * Preserve every existing local fact byte-for-byte at the string level;
 * do not truncate, clamp, trim, or replace an explicitly invalid value.
 */
export function buildValidatedCloudKundliPayload(
  uid: string,
  kundli: SavedKundli
) {
  assertCloudKundliPayloadIsLossless(kundli);
  const cleanUid = sanitizeCloudId(uid, 'usr');
  const cleanId = kundli.id; // The lossless policy already validates the ID.
  const personName = cloudKundliText(kundli.personName, 'जातक के नाम', 120, { required: true });
  const birthDate = cloudKundliText(kundli.birthDate, 'जन्मतिथि', 20, { required: true, minLength: 8 });
  const birthTime = cloudKundliText(kundli.birthTime, 'जन्मसमय', 16, { required: true, minLength: 4 });
  const cityName = cloudKundliText(kundli.city?.name || kundli.city?.hindiName, 'जन्मस्थान', 160, { required: true });
  const stateName = cloudKundliText(kundli.city?.state, 'राज्य', 120, { fallback: '' });
  const countryName = cloudKundliText(kundli.city?.country, 'देश', 120, { fallback: 'India' });
  const latitude = cloudKundliNumber(kundli.coordinates?.latitude ?? kundli.city?.latitude, 'latitude', -90, 90);
  const longitude = cloudKundliNumber(kundli.coordinates?.longitude ?? kundli.city?.longitude, 'longitude', -180, 180);
  const timezoneId = cloudKundliText(
    kundli.timezoneId ?? kundli.city?.timezoneId ?? 'Asia/Kolkata', 'timezone ID', 80, { required: true },
  );
  const timezoneOffset = cloudKundliNumber(
    kundli.timezoneOffset ?? kundli.city?.timezone ?? 5.5, 'timezone offset', -14, 14,
  );

  // Legacy missing enum fields may use their documented defaults; explicit
  // unknown values must not be rewritten to a different calculation setting.
  if (kundli.ayanamsha !== undefined &&
      kundli.ayanamsha !== 'Lahiri' && kundli.ayanamsha !== 'Raman' && kundli.ayanamsha !== 'KP') {
    throw new Error('क्लाउड कुंडली का अयनांश अमान्य है; मूल गणना सेटिंग सुरक्षित है।');
  }
  const ayanamsha: 'Lahiri' | 'Raman' | 'KP' = kundli.ayanamsha ?? 'Lahiri';
  const rawHouse = kundli.calculationSettings?.houseSystem;
  if (rawHouse !== undefined && rawHouse !== 'WholeSign' && rawHouse !== 'Placidus' && rawHouse !== 'Equal') {
    throw new Error('क्लाउड कुंडली की भाव-पद्धति अमान्य है; मूल गणना सेटिंग सुरक्षित है।');
  }
  const houseSystem: 'WholeSign' | 'Placidus' | 'Equal' = rawHouse ?? 'WholeSign';
  const rawNode = kundli.calculationSettings?.nodeType;
  if (rawNode !== undefined && rawNode !== 'Mean' && rawNode !== 'True') {
    throw new Error('क्लाउड कुंडली का राहु-केतु प्रकार अमान्य है; मूल गणना सेटिंग सुरक्षित है।');
  }
  const nodeType: 'Mean' | 'True' = rawNode ?? 'Mean';

  const notes = cloudKundliText(kundli.notes, 'नोट', MAX_NOTES_LENGTH, { fallback: '' });
  const clientUpdatedAt = cloudKundliText(
    kundli.updatedAt || kundli.savedAt || new Date().toISOString(),
    'अपडेट समय', 64, { required: true },
  );
  if (!Number.isFinite(Date.parse(clientUpdatedAt))) {
    throw new Error('क्लाउड कुंडली का अपडेट समय अमान्य है; गलत revision भेजना रोका गया।');
  }

  return {
    id: cleanId,
    ownerUid: cleanUid,
    personName,
    ...(kundli.gender !== undefined ? { gender: kundli.gender } : {}),
    birthDate,
    birthTime,
    cityName,
    stateName,
    countryName,
    latitude,
    longitude,
    timezoneId,
    timezoneOffset,
    ayanamsha,
    houseSystem,
    nodeType,
    notes,
    clientUpdatedAt,
  };
}

/**
 * PHASE363 — a verified (localOwnerId, Firebase UID) pair is the only authority
 * for reading/writing cloud-profile comparison journals. These are never used
 * to authorize Firebase operations; they only prevent an old local preference
 * from being mistaken for an intentional edit on another device.
 */
const CLOUD_PROFILE_BASE_PREFIX = 'jyotish_cloud_profile_baseline_v1_';
type ProfileField = 'customization' | 'phone' | 'address';
interface CloudProfileBaseline {
  version: 1;
  owner: string;
  uid: string;
  field: ProfileField;
  digest: string;
}
function profileJournalKey(owner: string, uid: string, field: ProfileField): string {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(owner) ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error('Cloud profile journal के खाते की पहचान अमान्य है।');
  }
  return `${CLOUD_PROFILE_BASE_PREFIX}${owner}/${uid}/${field}`;
}
function rememberActiveCustomizationOwner(store: Storage, key: string, owner: string): void {
  store.setItem(key, owner);
  if (store.getItem(key) !== owner) throw new Error('Customization के account-owner journal की लिखाई विफल हुई।');
}
function readProfileBaseline(owner: string, uid: string, field: ProfileField): string | null {
  const key = profileJournalKey(owner, uid, field);
  const raw = cloudBaselineStorage().getItem(key);
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as CloudProfileBaseline;
    if (value.version !== 1 || value.owner !== owner || value.uid !== uid ||
        value.field !== field || typeof value.digest !== 'string' ||
        !/^[a-f0-9]{64}$/.test(value.digest)) throw new Error('invalid');
    return value.digest;
  } catch {
    throw new Error('Cloud profile revision journal खराब है; बिना समीक्षा overwrite रोका गया।');
  }
}
function rememberProfileBaseline(owner: string, uid: string, field: ProfileField, value: string): void {
  const key = profileJournalKey(owner, uid, field);
  const digest = sha256TextSync(value);
  const obj: CloudProfileBaseline = { version: 1, owner, uid, field, digest };
  cloudBaselineStorage().setItem(key, JSON.stringify(obj));
  if (readProfileBaseline(owner, uid, field) !== digest) {
    throw new Error('Cloud profile revision journal लिखने की पुष्टि नहीं हुई।');
  }
}

/** Three-way comparison never treats a first-visit local difference as an edit. */
function decideProfileFieldAction(
  local: string | null, remote: string, baseline: string | null,
): 'same' | 'pull' | 'push' | 'conflict' {
  if (local === remote) return 'same';
  if (local === null) return 'pull';
  if (baseline === null) return 'conflict';
  if (sha256TextSync(local) === baseline && sha256TextSync(remote) !== baseline) return 'pull';
  if (sha256TextSync(remote) === baseline && sha256TextSync(local) !== baseline) return 'push';
  return 'conflict';
}

/** An existing contact has independently editable WhatsApp/address fields.
 * A missing field is NOT an instruction to clear it. Each actual local edit
 * can update ONLY its own field when a previously accepted baseline exists. */
async function mergeExistingContactField(
  fbUser: FirebaseUser,
  expected: VerifiedCloudLocalBinding,
  privateRef: ReturnType<typeof doc>,
  field: 'phone' | 'address',
  localValue: string,
  remoteValue: string,
  warnings: string[],
): Promise<void> {
  const owner = expected.localUserId;
  const uid = expected.firebaseUid;
  if (typeof remoteValue !== 'string') throw new Error('Cloud private contact schema अमान्य है।');
  if (localValue.length > (field === 'phone' ? MAX_PHONE_LENGTH : MAX_ADDRESS_LENGTH) ||
      remoteValue.length > (field === 'phone' ? MAX_PHONE_LENGTH : MAX_ADDRESS_LENGTH)) {
    throw new Error('Cloud contact field निर्धारित सीमा से बड़ी है; डेटा नहीं काटा गया।');
  }
  const baseline = readProfileBaseline(owner, uid, field);
  const action = decideProfileFieldAction(localValue || null, remoteValue, baseline);
  if (action === 'same') {
    rememberProfileBaseline(owner, uid, field, remoteValue);
    return;
  }
  if (action === 'pull') {
    // The private address is the legacy local organization field; public
    // branding may differ. Only hydrate an empty local value or a BASE match.
    requireVerifiedCloudIdentity(fbUser, expected);
    const current = getActiveUser();
    const nowValue = field === 'phone' ? (current?.phone || '').trim() : (current?.organization || '').trim();
    if (nowValue !== localValue) throw new Error('Cloud profile import के बीच स्थानीय संपर्क बदल गया।');
    const update = updateUserProfile(field === 'phone' ? { phone: remoteValue } : { organization: remoteValue });
    if (!update.success) throw new Error('Cloud contact स्थानीय खाते में सुरक्षित नहीं हो सका।');
    requireVerifiedCloudIdentity(fbUser, expected);
    rememberProfileBaseline(owner, uid, field, remoteValue);
    return;
  }
  if (action === 'push') {
    requireVerifiedCloudIdentity(fbUser, expected);
    await runTransaction(db, async (transaction) => {
      const current = await transaction.get(privateRef);
      requireVerifiedCloudIdentity(fbUser, expected);
      if (!current.exists() || current.data()?.uid !== uid || current.data()?.[field] !== remoteValue) {
        throw new Error('Cloud contact revision बदल गया; नया डेटा overwrite नहीं किया गया।');
      }
      const active = getActiveUser();
      const actualLocal = field === 'phone' ? (active?.phone || '').trim() : (active?.organization || '').trim();
      if (actualLocal !== localValue) throw new Error('Cloud contact upload के दौरान स्थानीय बदलाव मिला।');
      transaction.update(privateRef, { [field]: localValue, updatedAt: serverTimestamp() });
    });
    requireVerifiedCloudIdentity(fbUser, expected);
    rememberProfileBaseline(owner, uid, field, localValue);
    return;
  }
  warnings.push(`Cloud ${field} और स्थानीय संपर्क अलग हैं; बिना प्रमाण कोई overwrite नहीं किया गया।`);
}

/**
 * Read-existing-first profile bootstrap. No default/empty local settings can
 * erase remote customization or phone/WhatsApp/address. Existing branding is
 * server authoritative until a deliberate profile-edit flow is implemented.
 */
async function ensureParentUserProfileSynced(fbUser: FirebaseUser): Promise<string[]> {
  const expected = requireVerifiedCloudIdentity(fbUser);
  const uid = fbUser.uid;
  const owner = expected.localUserId;
  const warnings: string[] = [];
  const localUser = getActiveUser();
  const store = cloudBaselineStorage();
  const customizationKey = 'jyotish_app_customization_v1';
  const initialRaw = store.getItem(customizationKey);
  const activeCustomOwnerKey = 'jyotish_cloud_customization_active_owner_v1';
  const customOwnerMarker = store.getItem(activeCustomOwnerKey);
  const expectedCustomOwner = `${owner}/${uid}`;
  const differentCustomizationOwner = customOwnerMarker !== null && customOwnerMarker !== expectedCustomOwner;
  // Preserve Phase359 fail-closed behavior even when the server already has a
  // valid profile: invalid/oversized local JSON must not be silently ignored.
  const initialCustom = initialRaw === null ? null : validateCloudCustomizationJson(initialRaw);

  const userDocPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  let snap: Awaited<ReturnType<typeof getDoc>>;
  try {
    snap = await getDoc(userRef);
    requireVerifiedCloudIdentity(fbUser, expected);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
    throw error;
  }

  if (!snap.exists()) {
    // create-only path: a stale cache cannot gain permission to overwrite a
    // different profile's createdAt under the existing Firestore rules.
    // A brand-new Google B profile must never inherit the global settings
    // previously acknowledged for Google A on this same device.
    const payload = buildValidatedUserProfilePublicPayload(
      uid, localUser, fbUser, differentCustomizationOwner ? '{}' : initialRaw ?? '{}'
    );
    requireVerifiedCloudIdentity(fbUser, expected);
    if (store.getItem(customizationKey) !== initialRaw ||
        store.getItem(activeCustomOwnerKey) !== customOwnerMarker) {
      throw new Error('Cloud profile creation के दौरान settings या account-owner बदल गया।');
    }
    await setDoc(userRef, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    requireVerifiedCloudIdentity(fbUser, expected);
    if (!differentCustomizationOwner) {
      rememberProfileBaseline(owner, uid, 'customization', payload.customizationJson);
      rememberActiveCustomizationOwner(store, activeCustomOwnerKey, expectedCustomOwner);
    } else {
      warnings.push('नया Google खाता अलग है; पुराने खाते की customization उसमें नहीं भेजी गई।');
    }
  } else {
    const remoteData = snap.data() as Record<string, unknown> | undefined;
    if (!remoteData || remoteData.uid !== uid || typeof remoteData.customizationJson !== 'string') {
      throw new Error('Cloud profile की पहचान या customization JSON अमान्य है; overwrite रोका गया।');
    }
    const remoteCustom = validateCloudCustomizationJson(remoteData.customizationJson);
    if (localUser) {
      // Public locationName is not the same as private contact address. Never
      // replace a local organization/address with an inferred public value.
      const missingBranding: Partial<UserProfile> = {};
      if (!localUser.professionalName && typeof remoteData.brandingTitle === 'string' && remoteData.brandingTitle) {
        missingBranding.professionalName = remoteData.brandingTitle;
      }
      if (!localUser.designation && typeof remoteData.specialization === 'string' && remoteData.specialization) {
        missingBranding.designation = remoteData.specialization;
      }
      if (Object.keys(missingBranding).length > 0) {
        requireVerifiedCloudIdentity(fbUser, expected);
        const update = updateUserProfile(missingBranding);
        if (!update.success) throw new Error('Cloud branding सुरक्षित स्थानीय profile में नहीं लिखी जा सकी।');
      }
    }
    const baseline = readProfileBaseline(owner, uid, 'customization');
    const action = differentCustomizationOwner ? 'conflict' :
      decideProfileFieldAction(initialCustom, remoteCustom, baseline);
    if (action === 'same') {
      rememberProfileBaseline(owner, uid, 'customization', remoteCustom);
      rememberActiveCustomizationOwner(store, activeCustomOwnerKey, expectedCustomOwner);
    } else if (action === 'pull') {
      requireVerifiedCloudIdentity(fbUser, expected);
      if (store.getItem(customizationKey) !== initialRaw) {
        throw new Error('Cloud customization import के दौरान स्थानीय settings बदल गईं।');
      }
      store.setItem(customizationKey, remoteCustom);
      if (store.getItem(customizationKey) !== remoteCustom) throw new Error('Cloud customization स्थानीय रूप से लिखी नहीं जा सकी।');
      rememberProfileBaseline(owner, uid, 'customization', remoteCustom);
      rememberActiveCustomizationOwner(store, activeCustomOwnerKey, expectedCustomOwner);
      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined' &&
          typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('jyotish_customization_updated', { detail: JSON.parse(remoteCustom) }));
      }
    } else if (action === 'push') {
      requireVerifiedCloudIdentity(fbUser, expected);
      await runTransaction(db, async (transaction) => {
        const current = await transaction.get(userRef);
        requireVerifiedCloudIdentity(fbUser, expected);
        if (!current.exists() || current.data()?.uid !== uid ||
            typeof current.data()?.customizationJson !== 'string' ||
            validateCloudCustomizationJson(current.data().customizationJson) !== remoteCustom) {
          throw new Error('Cloud customization revision बदल गया; पुरानी settings overwrite नहीं की गईं।');
        }
        if (store.getItem(customizationKey) !== initialRaw) {
          throw new Error('Cloud customization upload के बीच स्थानीय settings बदल गईं।');
        }
        transaction.update(userRef, { customizationJson: initialCustom!, updatedAt: serverTimestamp() });
      });
      requireVerifiedCloudIdentity(fbUser, expected);
      rememberProfileBaseline(owner, uid, 'customization', initialCustom!);
      rememberActiveCustomizationOwner(store, activeCustomOwnerKey, expectedCustomOwner);
    } else {
      warnings.push(differentCustomizationOwner
        ? 'इस डिवाइस की customization किसी दूसरे सत्यापित खाते की है; Cloud में नहीं भेजी गई।'
        : 'Cloud और स्थानीय customization अलग हैं; पिछला सत्यापित आधार नहीं है। दोनों सुरक्षित रखी गईं।');
    }
  }

  const privatePath = `users/${uid}/private/contact`;
  const privateRef = doc(db, 'users', uid, 'private', 'contact');
  try {
    requireVerifiedCloudIdentity(fbUser, expected);
    const privSnap = await getDoc(privateRef);
    requireVerifiedCloudIdentity(fbUser, expected);
    if (!privSnap.exists()) {
      const latestUser = getActiveUser();
      const payload = buildValidatedUserPrivateInfoPayload(uid, latestUser, fbUser);
      await setDoc(privateRef, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      requireVerifiedCloudIdentity(fbUser, expected);
      rememberProfileBaseline(owner, uid, 'phone', payload.phone);
      rememberProfileBaseline(owner, uid, 'address', payload.address);
    } else {
      const remote = privSnap.data();
      if (!remote || remote.uid !== uid || typeof remote.phone !== 'string' ||
          typeof remote.whatsapp !== 'string' || typeof remote.address !== 'string') {
        throw new Error('Cloud private contact schema या account identity अमान्य है।');
      }
      const latestUser = getActiveUser();
      await mergeExistingContactField(fbUser, expected, privateRef, 'phone', (latestUser?.phone || '').trim(), remote.phone, warnings);
      requireVerifiedCloudIdentity(fbUser, expected);
      await mergeExistingContactField(fbUser, expected, privateRef, 'address', (getActiveUser()?.organization || '').trim(), remote.address, warnings);
      // WhatsApp has no independent local field. Never silently copy phone to
      // an existing, independently edited WhatsApp contact.
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
    throw error;
  }
  return warnings;
}

/** A server-side deletion marker is permanent: missing documents can be created,
 * but a previously deleted ID must never be re-created from a stale device. */
function isCloudDeleted(data: Record<string, unknown> | null | undefined): boolean {
  return !!data && Object.prototype.hasOwnProperty.call(data, 'deletedAt') && data.deletedAt != null;
}

/** Import a SERVER-confirmed remote version only when the owner is verified and
 * the local version has not diverged from the durable baseline. Local saves are
 * validated through the same birth-time/storage path as user-created records. */
function importVerifiedRemoteKundli(
  fbUser: FirebaseUser,
  expected: VerifiedCloudLocalBinding,
  docId: string,
  remote: Record<string, unknown>,
): boolean {
  requireVerifiedCloudIdentity(fbUser, expected);
  const uid = fbUser.uid;
  if (docId !== remote.id || remote.ownerUid !== uid || isCloudDeleted(remote)) {
    markCloudConflict(uid, docId); return false;
  }
  const existing = getSavedKundlis(expected.localUserId).find((row) => row.id === docId);
  if (existing) {
    try {
      const local = buildValidatedCloudKundliPayload(uid, existing);
      const action = decideCloudThreeWayMerge(expected.localUserId, uid, docId, local, remote);
      if (action === 'identical') {
        rememberCloudBaseline(expected.localUserId, uid, docId, remote);
        acknowledgedCloudRevisions.set(revisionKey(uid, docId), cloudRevisionOf(remote));
        clearCloudConflict(uid, docId);
        return true;
      }
      if (action !== 'pull') { markCloudConflict(uid, docId); return false; }
    } catch { markCloudConflict(uid, docId); return false; }
  }
  if (typeof remote.latitude !== 'number' || !Number.isFinite(remote.latitude) ||
      typeof remote.longitude !== 'number' || !Number.isFinite(remote.longitude) ||
      typeof remote.timezoneOffset !== 'number' || !Number.isFinite(remote.timezoneOffset) || typeof remote.timezoneId !== 'string' ||
      typeof remote.birthDate !== 'string' || typeof remote.birthTime !== 'string' ||
      typeof remote.cityName !== 'string' ||
      typeof remote.personName !== 'string' || typeof remote.notes !== 'string' ||
      (remote.gender !== undefined && !isValidCloudGender(remote.gender)) ||
      typeof remote.houseSystem !== 'string' || typeof remote.nodeType !== 'string' ||
      typeof remote.ayanamsha !== 'string') {
    markCloudConflict(uid, docId); return false;
  }
  try {
    // Validate the exact cloud metadata before attempting a local mutation.
    cloudRevisionOf(remote);
    fingerprintCloudKundliSync(remote);
    // The baseline must be writable BEFORE changing a local Kundli. Probe
    // storage availability, without accepting a new remote revision yet.
    const store = cloudBaselineStorage();
    const probeKey = `${cloudBaselineKey(expected.localUserId, uid, docId)}_probe`;
    store.setItem(probeKey, '1');
    if (store.getItem(probeKey) !== '1') throw new Error('storage unavailable');
    store.removeItem(probeKey);
    const matchedCity = OFFLINE_CITIES.find((c) =>
      c.name === remote.cityName && Math.abs(c.latitude - Number(remote.latitude)) < 1e-6 &&
      Math.abs(c.longitude - Number(remote.longitude)) < 1e-6);
    const city = matchedCity || {
      name: String(remote.cityName), hindiName: String(remote.cityName),
      state: String(remote.stateName || ''), country: String(remote.countryName || ''),
      latitude: Number(remote.latitude), longitude: Number(remote.longitude),
      timezone: Number(remote.timezoneOffset), timezoneId: String(remote.timezoneId),
    };
    const wasPulling = isPullingFromCloud;
    isPullingFromCloud = true;
    let result: ReturnType<typeof saveKundliRecord>;
    try {
      result = saveKundliRecord({
        id: docId, personName: String(remote.personName),
        ...(remote.gender !== undefined ? { gender: remote.gender as SavedKundli['gender'] } : {}),
        birthDate: String(remote.birthDate), birthTime: String(remote.birthTime),
        city, coordinates: { latitude: Number(remote.latitude), longitude: Number(remote.longitude) },
        timezoneId: String(remote.timezoneId), timezoneOffset: Number(remote.timezoneOffset),
        ayanamsha: remote.ayanamsha as SavedKundli['ayanamsha'],
        calculationSettings: {
          houseSystem: remote.houseSystem as SavedKundli['calculationSettings']['houseSystem'],
          nodeType: remote.nodeType as SavedKundli['calculationSettings']['nodeType'],
          defaultDivision: 1,
        },
        notes: String(remote.notes),
      }, { userId: expected.localUserId, ...(existing ? { existingId: docId } : {}) });
    } finally { isPullingFromCloud = wasPulling; }
    requireVerifiedCloudIdentity(fbUser, expected);
    if (!result.success || result.kundli?.id !== docId ||
        result.kundli.userId !== expected.localUserId ||
        !sameCloudKundliFacts(buildValidatedCloudKundliPayload(uid, result.kundli), remote)) {
      markCloudConflict(uid, docId); return false;
    }
    rememberCloudBaseline(expected.localUserId, uid, docId, remote);
    acknowledgedCloudRevisions.set(revisionKey(uid, docId), cloudRevisionOf(remote));
    clearCloudConflict(uid, docId);
    return true;
  } catch {
    markCloudConflict(uid, docId); return false;
  }
}

/** Apply deletion only if the local copy is still the exact cloud-acknowledged
 * version. Unsynced local edits remain untouched and are reported as conflicts.
 * This helper performs a scoped, hook-free local removal (never re-deletes cloud). */
async function applyCloudDeletion(
  fbUser: FirebaseUser,
  expected: VerifiedCloudLocalBinding,
  docId: string,
  remote: Record<string, unknown>,
): Promise<boolean> {
  requireVerifiedCloudIdentity(fbUser, expected);
  const uid = fbUser.uid;
  if (docId !== sanitizeCloudId(docId, 'kundli') ||
      remote.id !== docId || remote.ownerUid !== uid) {
    markCloudConflict(uid, docId);
    return false;
  }
  const key = revisionKey(uid, docId);
  const local = getSavedKundlis(expected.localUserId).find((item) => item.id === docId);
  if (!local) {
    // A blank scoped localStorage list does not imply IndexedDB history is
    // empty. Write a durable suppression barrier for the server-confirmed ID.
    if (!markConfirmedRemoteKundliDeletion(expected.localUserId, docId)) {
      markCloudConflict(uid, docId);
      return false;
    }
    requireVerifiedCloudIdentity(fbUser, expected);
    acknowledgedCloudRevisions.delete(key);
    try { forgetCloudBaseline(expected.localUserId, uid, docId); }
    catch { /* A remote tombstone always blocks resurrection even if cleanup fails. */ }
    clearCloudConflict(uid, docId);
    return true;
  }
  try {
    const payload = buildValidatedCloudKundliPayload(uid, local);
    // New tombstones keep only SHA-256 of canonical chart facts; legacy hard
    // deletion events still carry the last real snapshot for comparison.
    const matches = isCloudDeleted(remote)
      ? typeof remote.deletedDigest === 'string' &&
        (await fingerprintCloudKundli(payload)) === remote.deletedDigest
      : sameCloudKundliFacts(payload, remote);
    requireVerifiedCloudIdentity(fbUser, expected);
    if (!matches) {
      markCloudConflict(uid, docId);
      return false;
    }
    const removed = removeKundliRecordFromCloud(docId, expected.localUserId, local.updatedAt);
    if (!removed.success) {
      markCloudConflict(uid, docId);
      return false;
    }
    acknowledgedCloudRevisions.delete(key);
    try { forgetCloudBaseline(expected.localUserId, uid, docId); }
    catch { /* A remote tombstone always blocks resurrection even if cleanup fails. */ }
    clearCloudConflict(uid, docId);
    return true;
  } catch {
    markCloudConflict(uid, docId);
    return false;
  }
}

/**
 * Push a single SavedKundli record to /users/{uid}/kundlis/{kundliId}
 */
export async function syncSingleKundliToCloud(kundli: SavedKundli): Promise<void> {
  if (isPullingFromCloud) return;
  const fbUser = auth.currentUser;
  if (!fbUser) return; // Offline local saves remain local.
  const expected = requireVerifiedCloudIdentity(fbUser);
  const uid = fbUser.uid;
  // Do not resurrect a locally deleted ID while its durable server tombstone
  // still awaits confirmation; keep offline deletion intent across restarts.
  if (hasPendingCloudDeletion(expected.localUserId, uid, kundli.id)) {
    throw new CloudKundliConflictError(kundli.id);
  }
  // Do not silently sanitize an owner mismatch or a record ID collision.
  if (kundli.userId !== expected.localUserId ||
      !getSavedKundlis(expected.localUserId).some((row) => row.id === kundli.id && row.userId === expected.localUserId)) {
    throw new Error('क्लाउड सिंक के लिए वर्तमान खाते का रिकॉर्ड सत्यापित नहीं हुआ।');
  }
  const payload = buildValidatedCloudKundliPayload(uid, kundli);
  const kundliRef = doc(db, 'users', uid, 'kundlis', payload.id);
  const key = revisionKey(uid, payload.id);
  try {
    const outcome = await runTransaction(db, async (transaction) => {
      requireVerifiedCloudIdentity(fbUser, expected);
      const snap = await transaction.get(kundliRef);
      requireVerifiedCloudIdentity(fbUser, expected);
      const remote = snap.exists() ? snap.data() : null;
      // A deletion queued while this async read was in progress takes priority.
      if (hasPendingCloudDeletion(expected.localUserId, uid, payload.id)) {
        throw new CloudKundliConflictError(payload.id);
      }
      if (remote && (remote.ownerUid !== uid || remote.id !== payload.id)) {
        throw new CloudKundliConflictError(payload.id);
      }
      // A tombstone has priority over stale local charts, even after years offline.
      // No transaction.set/update may resurrect a deleted ID.
      if (remote && isCloudDeleted(remote)) return { decision: 'cloud-deleted' as const, revision: null, remote };
      const decision = !remote ? 'create' as const
        : decideCloudThreeWayMerge(expected.localUserId, uid, payload.id, payload, remote);
      if (decision === 'conflict') throw new CloudKundliConflictError(payload.id);
      if (decision === 'create' || decision === 'push') {
        // Both create and update must still refer to the ORIGINAL local facts.
        // A delete or edit during the awaited remote read cannot commit a stale upload.
        requireVerifiedCloudIdentity(fbUser, expected);
        if (hasPendingCloudDeletion(expected.localUserId, uid, payload.id) ||
            !getSavedKundlis(expected.localUserId).some((row) =>
              row.id === payload.id &&
              sameCloudKundliFacts(buildValidatedCloudKundliPayload(uid, row), payload))) {
          throw new CloudKundliConflictError(payload.id);
        }
        if (decision === 'create') {
          transaction.set(kundliRef, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        } else {
          // The Firestore transaction locks exactly the remote BASE contents.
          transaction.update(kundliRef, { ...payload, updatedAt: serverTimestamp() });
        }
      }
      return { decision, remote };
    });
    requireVerifiedCloudIdentity(fbUser, expected);
    if (outcome.decision === 'cloud-deleted') {
      await applyCloudDeletion(fbUser, expected, payload.id, outcome.remote);
      return;
    }
    if (outcome.decision === 'pull') {
      if (!outcome.remote || !importVerifiedRemoteKundli(fbUser, expected, payload.id, outcome.remote)) {
        throw new CloudKundliConflictError(payload.id);
      }
      return;
    }
    // Cloud transaction acknowledged this exact version. Keep the baseline
    // across restarts; never mark an unpersisted version as acknowledged.
    if (outcome.decision === 'create' || outcome.decision === 'push') {
      if (!getSavedKundlis(expected.localUserId).some((row) =>
          row.id === payload.id &&
          sameCloudKundliFacts(buildValidatedCloudKundliPayload(uid, row), payload))) {
        throw new CloudKundliConflictError(payload.id);
      }
      rememberCloudBaseline(expected.localUserId, uid, payload.id, payload);
      acknowledgedCloudRevisions.set(key, payload.clientUpdatedAt);
    } else {
      if (!outcome.remote) throw new CloudKundliConflictError(payload.id);
      rememberCloudBaseline(expected.localUserId, uid, payload.id, outcome.remote);
      acknowledgedCloudRevisions.set(key, cloudRevisionOf(outcome.remote));
    }
    clearCloudConflict(uid, payload.id);
  } catch (error) {
    if (error instanceof CloudKundliConflictError) {
      markCloudConflict(uid, payload.id);
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/kundlis/${payload.id}`);
    throw error;
  }
}

/** Replay durable offline deletions BEFORE uploading or importing any records.
 * Each commit compares the remote version's canonical SHA-256 digest with
 * the one captured synchronously before the local chart was removed.
 * A failed write leaves the journal intact for the next verified sync.
 */
export async function replayPendingKundliDeletions(
  fbUser: FirebaseUser = auth.currentUser!,
  expected?: VerifiedCloudLocalBinding,
): Promise<number> {
  const binding = requireVerifiedCloudIdentity(fbUser, expected);
  const uid = fbUser.uid;
  const queue = listPendingCloudDeletions(binding.localUserId, uid);
  let completed = 0;
  for (const pending of queue) {
    requireVerifiedCloudIdentity(fbUser, binding);
    // A crash between journal write and chart removal (or a backup restore)
    // MUST NOT delete that still-present local chart automatically.
    if (getSavedKundlis(binding.localUserId).some((row) => row.id === pending.id)) {
      markCloudConflict(uid, pending.id);
      continue;
    }
    const ref = doc(db, 'users', uid, 'kundlis', pending.id);
    try {
      await runTransaction(db, async (transaction) => {
        requireVerifiedCloudIdentity(fbUser, binding);
        const snap = await transaction.get(ref);
        requireVerifiedCloudIdentity(fbUser, binding);
        const remote = snap.exists() ? snap.data() : null;
        if (remote && (remote.id !== pending.id || remote.ownerUid !== uid)) {
          throw new CloudKundliConflictError(pending.id);
        }
        if (remote && isCloudDeleted(remote)) {
          // An existing marker must refer to precisely the record the user
          // deleted. ID reuse/revision mismatch is never acknowledged silently.
          if (remote.deletedDigest !== pending.deletedDigest) {
            throw new CloudKundliConflictError(pending.id);
          }
          return;
        }
        if (remote) {
          const currentDigest = await fingerprintCloudKundli(remote);
          requireVerifiedCloudIdentity(fbUser, binding);
          if (currentDigest !== pending.deletedDigest) {
            throw new CloudKundliConflictError(pending.id);
          }
        }
        // An absent cloud document also gets a tombstone. Otherwise another
        // offline device could later create the same ID again.
        requireVerifiedCloudIdentity(fbUser, binding);
        // After async transaction read and hashing, double-check the local
        // chart is STILL absent and the same request is STILL in the journal.
        if (getSavedKundlis(binding.localUserId).some((row) => row.id === pending.id) ||
            !listPendingCloudDeletions(binding.localUserId, uid)
              .some((entry) => entry.id === pending.id && entry.nonce === pending.nonce)) {
          throw new CloudKundliConflictError(pending.id);
        }
        transaction.set(ref, {
          id: pending.id, ownerUid: uid,
          createdAt: remote?.createdAt ?? serverTimestamp(),
          deletedDigest: pending.deletedDigest,
          deletedAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      });
      requireVerifiedCloudIdentity(fbUser, binding);
      // Only now, after remote acknowledgement, discard this exact intent.
      acknowledgePendingCloudDeletion(pending, true);
      acknowledgedCloudRevisions.delete(revisionKey(uid, pending.id));
      try { forgetCloudBaseline(binding.localUserId, uid, pending.id); }
      catch { /* The permanent server tombstone still forbids ID resurrection. */ }
      clearCloudConflict(uid, pending.id);
      completed++;
    } catch (error) {
      if (error instanceof CloudKundliConflictError) {
        markCloudConflict(uid, pending.id);
        continue; // Retain the journal, never overwrite a different remote.
      }
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/kundlis/${pending.id}`);
      throw error; // Stop sync; network/auth failures must be retried later.
    }
  }
  return completed;
}

/**
 * Delete a single Kundli record from Cloud Firestore when deleted locally
 */
export async function deleteSingleKundliFromCloud(kundliId: string, deletedLocalOwnerId?: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) return;
  const expected = requireVerifiedCloudIdentity(fbUser);
  if (deletedLocalOwnerId !== undefined && deletedLocalOwnerId !== expected.localUserId) {
    throw new CloudAccountMismatchError();
  }
  const uid = fbUser.uid;
  if (hasPendingCloudDeletion(expected.localUserId, uid, kundliId)) {
    await replayPendingKundliDeletions(fbUser, expected);
    return;
  }
  if (kundliId !== sanitizeCloudId(kundliId, 'kundli')) {
    throw new Error('क्लाउड रिकॉर्ड-ID अमान्य है।');
  }
  const key = revisionKey(uid, kundliId);
  const ref = doc(db, 'users', uid, 'kundlis', kundliId);
  try {
    await runTransaction(db, async (transaction) => {
      requireVerifiedCloudIdentity(fbUser, expected);
      const snap = await transaction.get(ref);
      requireVerifiedCloudIdentity(fbUser, expected);
      if (!snap.exists()) return;
      const remote = snap.data();
      if (isCloudDeleted(remote)) return; // Idempotent retry; never clear a tombstone.
      if (remote.ownerUid !== uid || remote.id !== kundliId ||
          !(() => {
            const baseline = loadCloudBaseline(expected.localUserId, uid, kundliId);
            return baseline && baseline.remoteRevision === remote.clientUpdatedAt &&
              baseline.factDigest === fingerprintCloudKundliSync(remote);
          })()) {
        throw new CloudKundliConflictError(kundliId);
      }
      const deletedDigest = await fingerprintCloudKundli(remote);
      requireVerifiedCloudIdentity(fbUser, expected);
      // Replace with a privacy-preserving marker: no name, birth data, notes,
      // coordinates or other customer facts remain on Firestore.
      transaction.set(ref, {
        id: kundliId, ownerUid: uid, createdAt: remote.createdAt,
        deletedDigest, deletedAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    });
    requireVerifiedCloudIdentity(fbUser, expected);
    acknowledgedCloudRevisions.delete(key);
    try { forgetCloudBaseline(expected.localUserId, uid, kundliId); }
    catch { /* Cloud tombstone takes precedence over stale local data. */ }
    clearCloudConflict(uid, kundliId);
  } catch (error) {
    if (error instanceof CloudKundliConflictError) {
      markCloudConflict(uid, kundliId);
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/kundlis/${kundliId}`);
    throw error;
  }
}

/**
 * Full bi-directional sync: ensures parent profile is synced, uploads all local Kundlis,
 * and pulls all cloud Kundlis into local storage.
 */
export async function syncAllLocalDataToCloud(): Promise<{
  uploadedCount: number;
  totalCloudCount: number;
  conflictCount: number;
}> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('कृपया पहले Google क्लाउड से लॉगिन करें।');
  }
  const expected = requireVerifiedCloudIdentity(fbUser);

  notifyCloudState({ isSyncing: true, errorMessage: null });
  try {
    const profileWarnings = await ensureParentUserProfileSynced(fbUser);
    requireVerifiedCloudIdentity(fbUser, expected);
    // Pending deletions must reach Firestore before any upload/pull. The
    // journal is durable across reloads and network outages.
    await replayPendingKundliDeletions(fbUser, expected);
    requireVerifiedCloudIdentity(fbUser, expected);

    const localKundlis = getSavedKundlis(expected.localUserId);
    let uploadedCount = 0;
    for (const k of localKundlis) {
      requireVerifiedCloudIdentity(fbUser, expected);
      try {
        await syncSingleKundliToCloud(k);
        uploadedCount += 1;
      } catch (error) {
        // Different revisions require explicit human resolution; continue other charts.
        if (!(error instanceof CloudKundliConflictError)) throw error;
      }
    }

    requireVerifiedCloudIdentity(fbUser, expected);
    const uid = fbUser.uid;
    const colPath = `users/${uid}/kundlis`;
    const q = query(collection(db, 'users', uid, 'kundlis'), where('ownerUid', '==', uid));
    let totalCloudCount = localKundlis.length;
    try {
      const snap = await getDocs(q);
      requireVerifiedCloudIdentity(fbUser, expected);
      // getDocs may resolve from Firestore's offline cache. It cannot prove
      // the server's current list, so do not announce a completed full sync.
      if (snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) {
        throw new Error('क्लाउड कुंडली सूची केवल offline cache से मिली; server सत्यापन नहीं हुआ।');
      }
      totalCloudCount = snap.docs
        ? snap.docs.filter((row) => !isCloudDeleted(row.data())).length
        : snap.size;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
      // A failed list read does NOT complete a full sync, even if the local
      // uploads above succeeded. Never publish a new lastSyncedAt on failure.
      throw new Error('क्लाउड कुंडली सूची नहीं पढ़ी जा सकी; पूर्ण सिंक सत्यापित नहीं हुआ।', { cause: error });
    }

    const nowIso = new Date().toLocaleTimeString('hi-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    requireVerifiedCloudIdentity(fbUser, expected);
    notifyCloudState({
      isSyncing: false,
      syncedKundliCount: totalCloudCount,
      lastSyncedAt: nowIso,
      conflictedKundliCount: unresolvedCloudConflicts.size,
      errorMessage: unresolvedCloudConflicts.size ? 'कुछ ग्राहक रिकॉर्ड अलग हैं; बिना समीक्षा ओवरराइट नहीं किया गया।' : (profileWarnings.length ? profileWarnings.join(' ') : null),
    });
    return { uploadedCount, totalCloudCount, conflictCount: unresolvedCloudConflicts.size };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'क्लाउड सिंक में त्रुटि हुई';
    notifyCloudState({ isSyncing: false, errorMessage: msg });
    throw err;
  }
}

/**
 * Bridges Firebase Google Auth user with local authSystem profile so header branding & local storage scopes stay unified
 */
async function bridgeFirebaseUserToLocalAuth(fbUser: FirebaseUser): Promise<UserProfile> {
  if (!fbUser.emailVerified || !fbUser.email || !fbUser.uid ||
      auth.currentUser?.uid !== fbUser.uid || auth.currentUser.email !== fbUser.email) {
    throw new CloudAccountMismatchError();
  }
  if (pendingBridge?.uid === fbUser.uid && pendingBridge.epoch === cloudAuthEpoch) {
    return pendingBridge.promise;
  }
  const epoch = cloudAuthEpoch;
  const performBridge = async (): Promise<UserProfile> => {
    const email = fbUser.email!.trim().toLowerCase();
    const derivedPass = `CloudAuth#${fbUser.uid.slice(0, 12)}!9`;
    // Do NOT accept getActiveUser() just because its email happens to match.
    // The local credential MUST actually authenticate this Google UID's bridge.
    const loginAttempt = await loginUserSecure(email, derivedPass);
    if (cloudAuthEpoch !== epoch || auth.currentUser?.uid !== fbUser.uid ||
        auth.currentUser.email !== fbUser.email) throw new CloudAccountMismatchError();
    let result: UserProfile | undefined;
    if (loginAttempt.success && loginAttempt.user) {
      result = loginAttempt.user;
    } else if (loginAttempt.error?.includes('इस ईमेल से कोई खाता नहीं मिला')) {
      const registration = await registerUserSecure({
        loginName: fbUser.displayName || email.split('@')[0] || 'ज्योतिषाचार्य',
        email,
        password: derivedPass,
        professionalName: fbUser.displayName || 'ज्योतिषाचार्य गणेश बहुगुणा',
        photoUrl: fbUser.photoURL || undefined,
      });
      if (!registration.success || !registration.user) throw new CloudAccountMismatchError();
      result = registration.user;
    } else {
      // Wrong password, collision with a manual account, storage error, etc.
      // Never use another active profile, create an alias or run cloud sync.
      throw new CloudAccountMismatchError();
    }
    if (cloudAuthEpoch !== epoch || auth.currentUser?.uid !== fbUser.uid ||
        auth.currentUser.email !== fbUser.email) throw new CloudAccountMismatchError();
    verifiedCloudLocalBinding = createVerifiedCloudLocalBinding(
      fbUser, result, getActiveUser());
    requireVerifiedCloudIdentity(fbUser, verifiedCloudLocalBinding);
    // Persist only a non-secret, exact local-owner -> Firebase UID association
    // so deletions remain replayable when this device later goes offline.
    try {
      rememberVerifiedCloudAccountLink(result.id, fbUser.uid, fbUser.email!);
    } catch (error) {
      clearVerifiedCloudIdentity();
      throw error;
    }
    return result;
  };
  const promise = performBridge();
  const pending = { uid: fbUser.uid, epoch, promise };
  pendingBridge = pending;
  try {
    return await promise;
  } finally {
    if (pendingBridge === pending) pendingBridge = null;
  }
}

/**
 * Starts real-time onSnapshot listener on /users/{uid}/kundlis once authenticated
 */
function attachRealTimeKundliSync(fbUser: FirebaseUser) {
  if (activeKundliSnapshotUnsub) {
    activeKundliSnapshotUnsub();
    activeKundliSnapshotUnsub = null;
  }
  const expected = requireVerifiedCloudIdentity(fbUser);

  const uid = fbUser.uid;
  const colPath = `users/${uid}/kundlis`;
  const q = query(collection(db, 'users', uid, 'kundlis'), where('ownerUid', '==', uid));

  const attachEpoch = cloudAuthEpoch;
  let listenerActive = true;
  const activeListener = () => listenerActive && cloudAuthEpoch === attachEpoch;
  const listen = onSnapshot(
    q,
    (snapshot) => {
      // An auth change may have happened after this listener was attached.
      if (auth.currentUser?.uid !== fbUser.uid || !activeListener()) return;
      try {
        requireVerifiedCloudIdentity(fbUser, expected);
      } catch { return; } // Fail closed; never import into a different local account.
      isPullingFromCloud = true;
      try {
        snapshot.docChanges().forEach((change) => {
          const docId = change.doc.id;
          // Never re-import a chart whose deletion was confirmed locally but
          // whose remote tombstone has not yet been committed.
          try { if (hasPendingCloudDeletion(expected.localUserId, uid, docId)) return; }
          catch { return; } // Fail closed on corrupt/mismatched deletion intent.
          // Legacy hard-delete: verify against server. A query-only removal,
          // offline cache eviction or unverified owner change is NOT deletion.
          if (change.type === 'removed') {
            if (snapshot.metadata?.fromCache || change.doc.metadata?.hasPendingWrites) return;
            const lastKnown = change.doc.data();
            void (async () => {
              try {
                const confirmed = await getDocFromServer(doc(db, 'users', uid, 'kundlis', docId));
                if (!activeListener() || confirmed.exists()) return;
                requireVerifiedCloudIdentity(fbUser, expected);
                await applyCloudDeletion(fbUser, expected, docId, lastKnown);
              } catch {
                // Network failures must never erase a local customer record.
              }
            })();
            return;
          }
          if (change.type !== 'added' && change.type !== 'modified') return;
          // A stale Firestore cache must not restore an already deleted ID
          // after the pending journal was acknowledged on the server.
          if (snapshot.metadata?.fromCache || change.doc.metadata?.hasPendingWrites) return;
          try {
          const d = change.doc.data();
          if (docId !== d.id || d.ownerUid !== uid) {
            markCloudConflict(uid, docId);
            return;
          }
          if (isCloudDeleted(d)) {
            // A completed server deletion is not a normal Kundli update.
            // Cache-only snapshots are insufficient proof for destructive writes.
            if (!snapshot.metadata?.fromCache && !change.doc.metadata?.hasPendingWrites) {
              void applyCloudDeletion(fbUser, expected, docId, d).catch(() => {
                // Inaccessible cryptographic verification must not delete local data.
              });
            }
            return;
          }
          // Preserve locally edited Kundlis. A remotely edited version can
          // replace the local copy only when it still equals our persisted BASE.
          // This also works after an app restart or a different device update.
          importVerifiedRemoteKundli(fbUser, expected, docId, d);
          } catch {
            // Invalid/incomplete remote documents must not abort the entire listener.
            markCloudConflict(uid, docId);
          }
        });
      } finally {
        isPullingFromCloud = false;
      }

      const nowStr = new Date().toLocaleTimeString('hi-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      try { requireVerifiedCloudIdentity(fbUser, expected); }
      catch { return; }
      notifyCloudState({
        syncedKundliCount: snapshot.docs
          ? snapshot.docs.filter((row) => !isCloudDeleted(row.data())).length
          : snapshot.size,
        conflictedKundliCount: unresolvedCloudConflicts.size,
        lastSyncedAt: nowStr,
      });
    },
    (error) => {
      if (!activeListener()) return;
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
  activeKundliSnapshotUnsub = () => { listenerActive = false; listen(); };
}

export function initCloudSyncListener(): void {
  if (authListenerInitialized || typeof window === 'undefined') return;
  authListenerInitialized = true;

  registerCloudSyncHooks({
    onSave: (kundli) => {
      void syncSingleKundliToCloud(kundli).catch((error) => {
        notifyCloudState({ errorMessage: error instanceof Error ? error.message : 'ग्राहक सिंक असफल' });
      });
    },
    onDelete: (kundliId, localOwnerId) => {
      // Offline local removal is durable, but not yet a confirmed cloud delete.
      if (!auth.currentUser) {
        try {
          if (hasPendingLocalDeletion(localOwnerId, kundliId)) {
            notifyCloudState({ errorMessage: 'कुंडली इस डिवाइस से हट गई है; Cloud deletion अगली सत्यापित ऑनलाइन sync तक लंबित है।' });
          }
        } catch { /* Storage deletion itself already failed closed. */ }
        return;
      }
      void deleteSingleKundliFromCloud(kundliId, localOwnerId).catch((error) => {
        notifyCloudState({ errorMessage: error instanceof Error ? error.message : 'क्लाउड से हटाना असफल' });
      });
    },
  });

  onAuthStateChanged(auth, async (fbUser) => {
    if (observedFirebaseUid !== (fbUser?.uid ?? null)) {
      clearVerifiedCloudIdentity();
      observedFirebaseUid = fbUser?.uid ?? null;
      // Never present the previous Google account as connected during a new bridge.
      notifyCloudState({ isConnected: false, isSyncing: false, uid: null, email: null,
        displayName: null, photoURL: null, emailVerified: false,
        syncedKundliCount: 0, conflictedKundliCount: 0, lastSyncedAt: null });
    }
    if (!fbUser) {
      rememberCloudBackgroundResume(false);
      clearVerifiedCloudIdentity();
      notifyCloudState({
        isConnected: false,
        isSyncing: false,
        uid: null,
        email: null,
        displayName: null,
        photoURL: null,
        emailVerified: false,
        syncedKundliCount: 0,
        conflictedKundliCount: 0,
        errorMessage: null,
      });
      return;
    }

    rememberCloudBackgroundResume(true);
    try {
      await bridgeFirebaseUserToLocalAuth(fbUser);
      requireVerifiedCloudIdentity(fbUser);
    } catch (error) {
      // Do not let an obsolete Firebase callback erase the newer account's binding.
      if (auth.currentUser?.uid !== fbUser.uid) return;
      clearVerifiedCloudIdentity();
      notifyCloudState({ isConnected: false, isSyncing: false, uid: null, email: null,
        displayName: null, photoURL: null, emailVerified: false,
        syncedKundliCount: 0, conflictedKundliCount: 0, lastSyncedAt: null,
        errorMessage: error instanceof Error ? error.message : 'स्थानीय खाता खोलने में त्रुटि' });
      return;
    }
    notifyCloudState({
      isConnected: true,
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName,
      photoURL: fbUser.photoURL,
      emailVerified: fbUser.emailVerified,
      errorMessage: null,
    });

    void syncAllLocalDataToCloud()
      .then(() => {
        if (auth.currentUser?.uid === fbUser.uid) attachRealTimeKundliSync(fbUser);
      })
      .catch(() => {
        // Error state already updated in notifyCloudState
      });
  });
}

export async function signInWithGoogleCloud(): Promise<UserProfile | null> {
  notifyCloudState({ isSyncing: true, errorMessage: null });
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    rememberCloudBackgroundResume(true);
    const localProfile = await bridgeFirebaseUserToLocalAuth(cred.user);
    requireVerifiedCloudIdentity(cred.user);
    await syncAllLocalDataToCloud();
    requireVerifiedCloudIdentity(cred.user);
    attachRealTimeKundliSync(cred.user);
    return localProfile;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Google क्लाउड लॉगिन में समस्या आई';
    if (!verifiedCloudLocalBinding) {
      notifyCloudState({ isConnected: false, isSyncing: false, uid: null, email: null,
        displayName: null, photoURL: null, emailVerified: false,
        syncedKundliCount: 0, conflictedKundliCount: 0, lastSyncedAt: null,
        errorMessage: msg });
    } else {
      notifyCloudState({ isSyncing: false, errorMessage: msg });
    }
    throw err;
  }
}

export async function signOutFromGoogleCloud(): Promise<void> {
  clearVerifiedCloudIdentity();
  notifyCloudState({ isConnected: false, isSyncing: false, uid: null, email: null,
    displayName: null, photoURL: null, emailVerified: false,
    syncedKundliCount: 0, conflictedKundliCount: 0, lastSyncedAt: null });
  await signOut(auth);
  rememberCloudBackgroundResume(false);
}
