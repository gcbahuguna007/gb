/**
 * Saved Kundli Storage, User Profile Scoping, Schema Versioning & Migration Engine
 *
 * Enforces:
 * 1. Complete audit registry of all localStorage keys in the application.
 * 2. Strict per-user data isolation: Kundli records are scoped to the authenticated user's ID,
 *    and cross-user reads, edits, or deletions are strictly blocked.
 * 3. Stable unique IDs for every Kundli record across edits and reloads.
 * 4. Multi-attribute duplicate detection (personName + birthDate + exact birthTime +
 *    latitude + longitude + IANA timezoneId + ayanamsha + calculationSettings) rather than
 *    only name + birthDate.
 * 5. Full preservation of birthDate, exact birthTime, coordinates, IANA timezone,
 *    ayanamsha, and calculation settings.
 * 6. Explicit createdAt, updatedAt, savedAt timestamps and schemaVersion = 2.
 * 7. Non-destructive migration for explicitly owned legacy/v1 records.
 *    Unassigned historical charts require user-confirmed recovery.
 * 8. Cache busting and fresh state synchronization after editing or reloading a Kundli.
 */

import { OFFLINE_CITIES, CityLocation, resolveAuthoritativeLocation } from './citiesData.ts';
import { isBackupEligibleKey } from './backupStorageAdapter.ts';
import { getActiveUser, getAuthenticationState } from './authSystem.ts';
import { preparePendingCloudDeletion, acknowledgePendingCloudDeletion, hasPendingLocalDeletion, type PreparedCloudDeletion } from './cloudPendingDeletionQueue.ts';
import { isKundliDeletionProtected, prepareLocalKundliDeletion, rollbackLocalKundliDeletion, type PreparedLocalDeletion } from './localKundliDeletionGuard.ts';
import { normalizeStoredBirthDateToIso } from './dateOfBirthEngine.ts';
import { isValidBirthplaceLocation } from './birthplaceHierarchyEngine.ts';
import { resolveBirthTimeUTC } from './astroTimeResolution.ts';
import {
  cacheKundliToIndexedDb,
  removeKundliFromIndexedDb,
  getRecentlyViewedKundlisFromIndexedDb,
  getRecentlyViewedKundlisSync,
  type IndexedDbKundliHistoryEntry,
  type CacheKundliOptions
} from './indexedDbCacheEngine.ts';

export const KUNDLI_SCHEMA_VERSION = 2;
export const LEGACY_UNSCOPED_KUNDLI_KEY = 'jyotish_saved_kundlis';
export const SCOPED_KUNDLI_KEY_PREFIX = 'jyotish_kundlis_v2_';
export const GUEST_SCOPE_ID = 'guest_local';

/**
 * Audited Registry of all localStorage keys used across the application
 */
export const STORAGE_KEY_AUDIT_REGISTRY = {
  userProfilePrefix: 'jyotish_user_',                  // Scoped per userId
  userCredentialPrefix: 'jyotish_auth_cred_',          // Scoped per userId (salted PBKDF2-HMAC-SHA256)
  activeSessionUserId: 'jyotish_active_session_user_id',
  signedSessionToken: 'jyotish_auth_session_v2',
  sessionLifecycleState: 'jyotish_auth_lifecycle_state',
  registeredUsersIndex: 'jyotish_registered_users_index',
  scopedSavedKundlisPrefix: SCOPED_KUNDLI_KEY_PREFIX,  // Scoped per userId ('jyotish_kundlis_v2_<userId>')
  verifiedCloudLinkPrefix: 'jyotish_verified_cloud_link_v1_',
  pendingCloudDeletePrefix: 'jyotish_pending_cloud_deletes_v1_',
  localDeletionMarkerPrefix: 'jyotish_local_deleted_kundlis_v1_',
  cloudBaselinePrefix: 'jyotish_cloud_revision_baseline_v1_',
  cloudProfileBaselinePrefix: 'jyotish_cloud_profile_baseline_v1_',
  cloudCustomizationOwnerMarker: 'jyotish_cloud_customization_active_owner_v1',
  legacySavedKundlis: LEGACY_UNSCOPED_KUNDLI_KEY,      // Explicit owner auto-migrates; unknown owner needs consent
  scopedPostersPrefix: 'jyotish_posters_',             // Scoped per userId
  officialBrandLogo: 'jyotish_official_brand_logo',    // Admin-governed
  activeLocation: 'jyotish_active_location_v2'
} as const;

export interface KundliCalculationSettings {
  houseSystem: 'WholeSign' | 'Placidus' | 'Equal';
  nodeType: 'Mean' | 'True';
  defaultDivision?: number;
}

export const DEFAULT_KUNDLI_CALCULATION_SETTINGS: KundliCalculationSettings = {
  houseSystem: 'WholeSign',
  nodeType: 'Mean',
  defaultDivision: 1
};

export interface SavedKundli {
  id: string;
  userId: string;
  schemaVersion: number;
  personName: string;
  gender?: 'पुरुष' | 'स्त्री' | 'अन्य';
  birthDate: string;
  birthTime: string;
  locationId?: string;
  city: CityLocation;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timezoneId: string;
  timezoneOffset: number;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  calculationSettings: KundliCalculationSettings;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  savedAt: string; // Synchronized with updatedAt for UI backward compatibility
}

export interface SaveKundliInput {
  id?: string;
  personName: string;
  gender?: 'पुरुष' | 'स्त्री' | 'अन्य';
  birthDate: string;
  birthTime: string;
  locationId?: string;
  city: CityLocation;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  timezoneId?: string;
  timezoneOffset?: number;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  calculationSettings?: Partial<KundliCalculationSettings>;
  notes?: string;
}

export interface SaveKundliOptions {
  /** If set, updates this existing Kundli ID in-place (preserving id & createdAt) */
  existingId?: string;
  /** If true, always creates a new Kundli record even if all birth parameters are identical */
  forceCreateNew?: boolean;
  /** Optional explicit userId check; must match currently authenticated user */
  userId?: string;
}

// Monotonic revision counter to invalidate any stale component caches
let storageRevisionCounter = 1;

// Fallback in-memory storage when running in headless Node.js without window.localStorage
const memoryFallbackStore: Record<string, string> = {};
const fallbackStorageAdapter: Storage = {
  get length(): number {
    return Object.keys(memoryFallbackStore).length;
  },
  key(index: number): string | null {
    const keys = Object.keys(memoryFallbackStore);
    return keys[index] ?? null;
  },
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(memoryFallbackStore, key) ? memoryFallbackStore[key] : null;
  },
  setItem(key: string, value: string): void {
    memoryFallbackStore[key] = String(value);
  },
  removeItem(key: string): void {
    delete memoryFallbackStore[key];
  },
  clear(): void {
    for (const k of Object.keys(memoryFallbackStore)) {
      delete memoryFallbackStore[k];
    }
  }
};

function getEffectiveStorage(): Storage {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage && typeof globalThis.localStorage.getItem === 'function') {
    return globalThis.localStorage;
  }
  return fallbackStorageAdapter;
}

export function getKundliStorageRevision(): number {
  return storageRevisionCounter;
}

function bumpStorageRevision(): void {
  storageRevisionCounter += 1;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('jyotish_kundlis_updated', { detail: { revision: storageRevisionCounter } }));
    } catch {
      // Ignore event dispatch errors in headless test environments
    }
  }
}

/**
 * Audit all currently present localStorage keys and classify them
 */
export function auditLocalStorageKeys(): {
  scopedUserKeys: string[];
  systemKeys: string[];
  legacyKeys: string[];
  unrecognizedKeys: string[];
} {
  const scopedUserKeys: string[] = [];
  const systemKeys: string[] = [];
  const legacyKeys: string[] = [];
  const unrecognizedKeys: string[] = [];

  const storage = getEffectiveStorage();

  const allKeys: string[] = [];
  const storageObj = storage as unknown as Record<string, unknown>;
  if (typeof storage.length === 'number' && typeof storage.key === 'function') {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k) allKeys.push(k);
    }
  } else if (storageObj && typeof storageObj.store === 'object' && storageObj.store !== null) {
    allKeys.push(...Object.keys(storageObj.store as Record<string, unknown>));
  }

  for (const key of allKeys) {
    if (
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.scopedSavedKundlisPrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.verifiedCloudLinkPrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.pendingCloudDeletePrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.localDeletionMarkerPrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.cloudBaselinePrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.cloudProfileBaselinePrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.userProfilePrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.userCredentialPrefix) ||
      key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.scopedPostersPrefix)
    ) {
      scopedUserKeys.push(key);
    } else if (
      key === STORAGE_KEY_AUDIT_REGISTRY.legacySavedKundlis ||
      key.startsWith('jyotish_auth_pwd_')
    ) {
      legacyKeys.push(key);
    } else if (
      key === STORAGE_KEY_AUDIT_REGISTRY.activeSessionUserId ||
      key === STORAGE_KEY_AUDIT_REGISTRY.signedSessionToken ||
      key === STORAGE_KEY_AUDIT_REGISTRY.sessionLifecycleState ||
      key === STORAGE_KEY_AUDIT_REGISTRY.registeredUsersIndex ||
      key === STORAGE_KEY_AUDIT_REGISTRY.officialBrandLogo ||
      key === STORAGE_KEY_AUDIT_REGISTRY.activeLocation ||
      key === STORAGE_KEY_AUDIT_REGISTRY.cloudCustomizationOwnerMarker ||
      // Custom formulas, PDF branding, Sankalp edits, favorites and similar
      // legitimate offline data must not be reported as unknown/unsafe keys.
      isBackupEligibleKey(key)
    ) {
      systemKeys.push(key);
    } else {
      unrecognizedKeys.push(key);
    }
  }

  return { scopedUserKeys, systemKeys, legacyKeys, unrecognizedKeys };
}

/**
 * Resolve the active owner scope ID from the verified authentication state.
 * Returns null if a caller attempts to access a different userId than the active session.
 */
function resolveAuthorizedOwnerScope(requestedUserId?: string): string | null {
  const activeUser = getActiveUser();
  const authn = getAuthenticationState();

  if (activeUser && authn.isAuthenticated && authn.userId === activeUser.id) {
    if (requestedUserId && requestedUserId !== activeUser.id) {
      // Cross-user access attempt blocked
      return null;
    }
    return activeUser.id;
  }

  // No authenticated user (logged out)
  if (requestedUserId && requestedUserId !== GUEST_SCOPE_ID) {
    // Cannot access any user's scoped data while logged out
    return null;
  }

  return GUEST_SCOPE_ID;
}

export function getKundliStorageKeyForUser(userId: string): string {
  return `${SCOPED_KUNDLI_KEY_PREFIX}${userId}`;
}

export interface KundliScopedStorageSafety {
  canWrite: boolean;
  error?: string;
}

/**
 * Never treat an unreadable or mixed-owner Kundli collection as an empty one.
 * All writers (including asynchronous IndexedDB recovery) must check this
 * immediately before changing the scoped localStorage key.
 */
export function inspectActiveKundliStorageSafety(requestedUserId?: string): KundliScopedStorageSafety {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) return {
    canWrite: false,
    error: 'अनधिकृत कुंडली संग्रह: दूसरे खाते में बदलाव की अनुमति नहीं है।'
  };

  try {
    const raw = getEffectiveStorage().getItem(getKundliStorageKeyForUser(ownerId));
    if (raw === null) return { canWrite: true };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('NOT_AN_ARRAY');
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('INVALID_ITEM');
      const record = item as Record<string, unknown>;
      if (!validateKundliBirthFacts(record.birthDate, record.birthTime).valid) {
        throw new Error('MISSING_OR_INVALID_BIRTH_FACTS');
      }
      if (!validateKundliLocationFacts(record as unknown as SaveKundliInput)) {
        throw new Error('MISSING_OR_INVALID_BIRTH_PLACE');
      }
      if (record.userId !== undefined && record.userId !== null &&
          (typeof record.userId !== 'string' || (record.userId.trim() && record.userId !== ownerId))) {
        throw new Error('DIFFERENT_OWNER');
      }
    }
    return { canWrite: true };
  } catch {
    return {
      canWrite: false,
      error: 'इस खाते की पुरानी कुंडली-सूची अधूरी, खराब या किसी अन्य खाते की है। मूल डेटा सुरक्षित रखा गया है; नई सेव/डिलीट/कैश-रिस्टोर क्रिया रोकी गई है। पहले सुरक्षित बैकअप और संग्रह की जाँच करें।'
    };
  }
}

/**
 * Generate a stable, collision-resistant unique ID for a Kundli record
 */
export function generateStableKundliId(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `kundli_${Date.now()}_${hex}`;
}

/**
 * Normalize city, coordinates, and IANA timezone so no field is lost or ambiguous
 */
export function normalizeCityAndTimezone(
  rawCity: Partial<CityLocation> | undefined,
  explicitCoords?: { latitude?: number; longitude?: number },
  explicitTimezoneId?: string,
  explicitTimezoneOffset?: number,
  explicitLocationId?: string
): {
  city: CityLocation;
  locationId?: string;
  coordinates: { latitude: number; longitude: number };
  timezoneId: string;
  timezoneOffset: number;
} {
  const fallbackCity = OFFLINE_CITIES[0];
  const resolvedIndexed = resolveAuthoritativeLocation({
    locationId: explicitLocationId || rawCity?.locationId,
    name: rawCity?.name,
    hindiName: rawCity?.hindiName,
    latitude: explicitCoords?.latitude ?? rawCity?.latitude,
    longitude: explicitCoords?.longitude ?? rawCity?.longitude
  });

  const matchedLegacy = rawCity?.name
    ? OFFLINE_CITIES.find(
        c =>
          c.name.toLowerCase() === rawCity.name!.toLowerCase() ||
          (rawCity.hindiName && c.hindiName === rawCity.hindiName)
      )
    : undefined;

  const matchedCity = resolvedIndexed || matchedLegacy;

  const latitude = Number(
    explicitCoords?.latitude ??
      rawCity?.latitude ??
      matchedCity?.latitude ??
      fallbackCity.latitude
  );
  const longitude = Number(
    explicitCoords?.longitude ??
      rawCity?.longitude ??
      matchedCity?.longitude ??
      fallbackCity.longitude
  );
  // A custom place with a deliberately chosen fixed UTC offset must remain
  // custom; never replace its empty IANA ID with a nearby city's timezone.
  const timezoneId = rawCity?.isCustom && !explicitTimezoneId && !rawCity.timezoneId
    ? ''
    : (explicitTimezoneId || rawCity?.timezoneId || matchedCity?.timezoneId || fallbackCity.timezoneId || 'Asia/Kolkata').trim();
  const timezoneOffset = Number(
    explicitTimezoneOffset ??
      rawCity?.timezone ??
      matchedCity?.timezone ??
      fallbackCity.timezone ??
      5.5
  );
  const locationId = explicitLocationId || rawCity?.locationId || matchedCity?.locationId;

  const normalizedCity: CityLocation = {
    locationId,
    isCustom: Boolean(rawCity?.isCustom || matchedCity?.isCustom),
    name: rawCity?.name || matchedCity?.name || fallbackCity.name,
    hindiName: rawCity?.hindiName || matchedCity?.hindiName || rawCity?.name || fallbackCity.hindiName,
    district: rawCity?.district || matchedCity?.district || rawCity?.name || matchedCity?.name,
    districtHindi: rawCity?.districtHindi || matchedCity?.districtHindi || rawCity?.hindiName || matchedCity?.hindiName,
    state: rawCity?.state || matchedCity?.state || fallbackCity.state,
    stateHindi: rawCity?.stateHindi || matchedCity?.stateHindi,
    country: rawCity?.country || matchedCity?.country || fallbackCity.country,
    countryHindi: rawCity?.countryHindi || matchedCity?.countryHindi || fallbackCity.countryHindi,
    latitude,
    longitude,
    timezone: timezoneOffset,
    timezoneId,
    aliases: rawCity?.aliases || matchedCity?.aliases,
    adminHierarchy: rawCity?.adminHierarchy || matchedCity?.adminHierarchy,
    importanceRank: rawCity?.importanceRank ?? matchedCity?.importanceRank,
    dataSource: rawCity?.dataSource || matchedCity?.dataSource,
    datasetVersion: rawCity?.datasetVersion || matchedCity?.datasetVersion
  };

  return {
    city: normalizedCity,
    locationId,
    coordinates: { latitude, longitude },
    timezoneId,
    timezoneOffset
  };
}

/**
 * Normalize birth time string (preserves HH:mm or HH:mm:ss exactness)
 */
export function normalizeBirthTimeString(birthTime: string): string {
  const trimmed = (birthTime || '').trim();
  if (!trimmed) return '';
  const parts = trimmed.split(':');
  const hh = (parts[0] || '00').padStart(2, '0');
  const mm = (parts[1] || '00').padStart(2, '0');
  if (parts.length >= 3 && parts[2] !== undefined && parts[2] !== '') {
    const ss = parts[2].padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${hh}:${mm}`;
}

export type KundliBirthFactsValidation =
  | { valid: true; birthDate: string; birthTime: string }
  | { valid: false; error: string };

/**
 * Birth date and time are facts, not optional defaults. A malformed or absent
 * value must never silently turn into 1990-01-01, 06:30, or 12:00.
 */
export function validateKundliBirthFacts(rawDate: unknown, rawTime: unknown): KundliBirthFactsValidation {
  if (typeof rawDate !== 'string') return { valid: false, error: 'कृपया वास्तविक जन्मतिथि दर्ज करें; अनुमानित तारीख मान्य नहीं है।' };
  const birthDate = normalizeStoredBirthDateToIso(rawDate, '');
  if (!birthDate) return { valid: false, error: 'जन्मतिथि अमान्य है। दिन, महीना और वर्ष की वास्तविक पुष्टि करें।' };

  if (typeof rawTime !== 'string') return { valid: false, error: 'कृपया वास्तविक जन्मसमय दर्ज करें; अनुमानित समय मान्य नहीं है।' };
  const trimmedTime = rawTime.trim();
  const parts = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(trimmedTime);
  if (!parts || Number(parts[1]) > 23 || Number(parts[2]) > 59 ||
      (parts[3] !== undefined && Number(parts[3]) > 59)) {
    return { valid: false, error: 'जन्मसमय अमान्य है। वास्तविक 24-घंटे के HH:mm या HH:mm:ss समय की पुष्टि करें।' };
  }

  return { valid: true, birthDate, birthTime: normalizeBirthTimeString(trimmedTime) };
}

/** Historical and newly entered coordinates must be supported by actual stored facts. */
export function validateKundliLocationFacts(raw: {
  city?: Partial<CityLocation> | null;
  coordinates?: { latitude?: unknown; longitude?: unknown } | null;
  timezoneId?: unknown;
  timezoneOffset?: unknown;
}): boolean {
  if (!raw.city || typeof raw.city !== 'object') return false;
  const latitude = raw.coordinates?.latitude ?? raw.city.latitude;
  const longitude = raw.coordinates?.longitude ?? raw.city.longitude;
  const timezone = raw.timezoneOffset ?? raw.city.timezone;
  let timezoneId = raw.timezoneId ?? raw.city.timezoneId;
  // Version-1 records sometimes contained real coordinates and a civil UTC
  // offset but no IANA ID. Allow enrichment only from a matching catalogued
  // place at those same coordinates, not from a guessed country or timezone.
  if (!timezoneId && !raw.city.isCustom &&
      typeof raw.city.name === 'string' &&
      typeof latitude === 'number' && typeof longitude === 'number') {
    const verified = resolveAuthoritativeLocation({
      name: raw.city.name, state: raw.city.state,
      latitude, longitude
    });
    if (verified?.locationId && !verified.locationId.startsWith('CUSTOM-') &&
        Math.abs(verified.latitude - latitude) < 0.15 &&
        Math.abs(verified.longitude - longitude) < 0.15) {
      timezoneId = verified.timezoneId;
    }
  }
  return isValidBirthplaceLocation({
    latitude: latitude as number,
    longitude: longitude as number,
    timezone: timezone as number,
    timezoneId: typeof timezoneId === 'string' ? timezoneId : '',
    isCustom: Boolean(raw.city.isCustom)
  });
}

/**
 * Compute a multi-parameter composite fingerprint for duplicate detection.
 * NEVER uses only name + birthDate: incorporates exact birthTime, coordinates,
 * IANA timezoneId, ayanamsha, and calculation settings.
 */
export function computeKundliFingerprint(input: {
  personName: string;
  birthDate: string;
  birthTime: string;
  coordinates: { latitude: number; longitude: number };
  timezoneId: string;
  ayanamsha: string;
  calculationSettings: KundliCalculationSettings;
}): string {
  const normName = (input.personName || 'अनाम जातक').trim().toLowerCase();
  const normDate = (input.birthDate || '').trim();
  const normTime = normalizeBirthTimeString(input.birthTime);
  const normLat = Number(input.coordinates.latitude).toFixed(4);
  const normLon = Number(input.coordinates.longitude).toFixed(4);
  const normTz = (input.timezoneId || 'Asia/Kolkata').trim();
  const normAyanamsha = input.ayanamsha || 'Lahiri';
  const normHouse = input.calculationSettings.houseSystem || 'WholeSign';
  const normNode = input.calculationSettings.nodeType || 'Mean';

  return `${normName}|${normDate}|${normTime}|${normLat},${normLon}|${normTz}|${normAyanamsha}|${normHouse}|${normNode}`;
}

/**
 * Upgrade any raw/legacy v1 Kundli object into a valid v2 SavedKundli record
 */
export function upgradeRawKundliRecord(
  raw: Record<string, any>,
  ownerUserId: string,
  seenIds: Set<string>
): SavedKundli {
  let id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : generateStableKundliId();
  if (seenIds.has(id)) {
    id = generateStableKundliId();
  }
  seenIds.add(id);

  const { city, locationId, coordinates, timezoneId, timezoneOffset } = normalizeCityAndTimezone(
    raw.city,
    raw.coordinates,
    raw.timezoneId,
    raw.timezoneOffset,
    raw.locationId
  );

  const ayanamsha: 'Lahiri' | 'Raman' | 'KP' =
    raw.ayanamsha === 'Raman' || raw.ayanamsha === 'KP' || raw.ayanamsha === 'Lahiri'
      ? raw.ayanamsha
      : 'Lahiri';

  const calculationSettings: KundliCalculationSettings = {
    houseSystem:
      raw.calculationSettings?.houseSystem === 'Placidus' ||
      raw.calculationSettings?.houseSystem === 'Equal' ||
      raw.calculationSettings?.houseSystem === 'WholeSign'
        ? raw.calculationSettings.houseSystem
        : DEFAULT_KUNDLI_CALCULATION_SETTINGS.houseSystem,
    nodeType:
      raw.calculationSettings?.nodeType === 'True' || raw.calculationSettings?.nodeType === 'Mean'
        ? raw.calculationSettings.nodeType
        : DEFAULT_KUNDLI_CALCULATION_SETTINGS.nodeType,
    defaultDivision:
      typeof raw.calculationSettings?.defaultDivision === 'number'
        ? raw.calculationSettings.defaultDivision
        : DEFAULT_KUNDLI_CALCULATION_SETTINGS.defaultDivision
  };

  const nowIso = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.trim()
      ? raw.createdAt
      : typeof raw.savedAt === 'string' && raw.savedAt.trim()
        ? raw.savedAt
        : nowIso;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt
      : typeof raw.savedAt === 'string' && raw.savedAt.trim()
        ? raw.savedAt
        : createdAt;

  const birthFacts = validateKundliBirthFacts(raw.birthDate, raw.birthTime);
  if (birthFacts.valid === false) throw new Error(birthFacts.error);
  if (!validateKundliLocationFacts(raw)) throw new Error('जन्मस्थान या समय-क्षेत्र की वास्तविक जानकारी अधूरी/अमान्य है।');
  const { birthDate, birthTime } = birthFacts;
  const personName = typeof raw.personName === 'string' && raw.personName.trim() ? raw.personName.trim() : 'अनाम जातक';

  return {
    id,
    userId: ownerUserId,
    schemaVersion: KUNDLI_SCHEMA_VERSION,
    personName,
    gender: raw.gender === 'पुरुष' || raw.gender === 'स्त्री' || raw.gender === 'अन्य' ? raw.gender : undefined,
    birthDate,
    birthTime,
    locationId,
    city,
    coordinates,
    timezoneId,
    timezoneOffset,
    ayanamsha,
    calculationSettings,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    createdAt,
    updatedAt,
    savedAt: updatedAt
  };
}

/**
 * Count unassigned historical charts without exposing any birth or identity details.
 * These charts have no trustworthy owner identifier and cannot be auto-assigned
 * to whichever user happens to open the app first.
 */
export function countUnassignedLegacySavedKundlis(): number {
  try {
    const raw = getEffectiveStorage().getItem(LEGACY_UNSCOPED_KUNDLI_KEY);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(item =>
      item && typeof item === 'object' && !Array.isArray(item) &&
      !(typeof item.userId === 'string' && item.userId.trim())
    ).length : 0;
  } catch {
    return 0;
  }
}

/** Read-only recovery preview; never exposes another owner's birth details. */
export interface LegacyKundliRecoveryInspection {
  status: 'EMPTY' | 'OK' | 'MALFORMED' | 'UNREADABLE';
  unassignedCount: number;
  eligibleCount: number;
  incompleteCount: number;
  malformedRows: number;
}

export function inspectLegacyKundliRecovery(): LegacyKundliRecoveryInspection {
  const empty: LegacyKundliRecoveryInspection = {
    status: 'EMPTY', unassignedCount: 0, eligibleCount: 0,
    incompleteCount: 0, malformedRows: 0
  };
  let raw: string | null;
  try {
    raw = getEffectiveStorage().getItem(LEGACY_UNSCOPED_KUNDLI_KEY);
  } catch {
    return { ...empty, status: 'UNREADABLE' };
  }
  if (raw === null) return empty;
  let records: unknown;
  try {
    records = JSON.parse(raw);
  } catch {
    return { ...empty, status: 'MALFORMED' };
  }
  if (!Array.isArray(records)) return { ...empty, status: 'MALFORMED' };
  const summary: LegacyKundliRecoveryInspection = { ...empty, status: 'OK' };
  for (const item of records) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      summary.malformedRows += 1;
      continue;
    }
    const record = item as Record<string, unknown>;
    if (typeof record.userId === 'string' && record.userId.trim()) continue;
    summary.unassignedCount += 1;
    if (validateKundliBirthFacts(record.birthDate, record.birthTime).valid &&
        validateKundliLocationFacts(record as unknown as SaveKundliInput)) {
      summary.eligibleCount += 1;
    } else {
      summary.incompleteCount += 1;
    }
  }
  return summary;
}

/**
 * Non-destructively migrate legacy unscoped ('jyotish_saved_kundlis') and v1
 * records. Unassigned records require an explicit recovery action. The scoped
 * destination is written successfully BEFORE any legacy entry is removed.
 */
export function migrateLegacySavedKundlis(explicitOwnerId?: string, options?: { claimUnassigned?: boolean }): {
  migratedCount: number;
  records: SavedKundli[];
} {
  const storage = getEffectiveStorage();

  const ownerId = resolveAuthorizedOwnerScope(explicitOwnerId);
  if (!ownerId) {
    return { migratedCount: 0, records: [] };
  }

  const scopedKey = getKundliStorageKeyForUser(ownerId);
  const seenIds = new Set<string>();
  let migratedCount = 0;
  let needsWrite = false;

  // 1. Load existing scoped records and upgrade any v1 entries in-place
  let scopedRecords: SavedKundli[] = [];
  let scopedReadUnsafe = false;
  try {
    const rawScoped = storage.getItem(scopedKey);
    if (rawScoped) {
      const parsed = JSON.parse(rawScoped);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            scopedReadUnsafe = true;
            continue;
          }
          // Enforce userId isolation: skip records belonging to a different user
          if (item.userId && item.userId !== ownerId) {
            // Preserve mismatched original storage for manual review, rather
            // than silently deleting another user's record on a future write.
            scopedReadUnsafe = true;
            continue;
          }
          const wasLegacySchema =
            item.schemaVersion !== KUNDLI_SCHEMA_VERSION ||
            !item.createdAt ||
            !item.updatedAt ||
            !item.coordinates ||
            !item.timezoneId ||
            !item.calculationSettings ||
            !item.userId;
          const upgraded = upgradeRawKundliRecord(item, ownerId, seenIds);
          if (wasLegacySchema) {
            migratedCount += 1;
            needsWrite = true;
          }
          scopedRecords.push(upgraded);
        }
      } else {
        scopedReadUnsafe = true;
      }
    }
  } catch {
    scopedReadUnsafe = true;
  }

  // Never overwrite a corrupted/mixed-owner scoped store during migration.
  if (scopedReadUnsafe) return { migratedCount: 0, records: [] };
  const originalScopedRecords = [...scopedRecords];

  // 2. Check legacy unscoped key ('jyotish_saved_kundlis')
  let remainingLegacyAfterCommit: unknown[] | null = null;
  try {
    const rawLegacy = storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (Array.isArray(parsedLegacy)) {
        const remainingLegacy: unknown[] = [];
        let consumedLegacyCount = 0;

        for (const legacyItem of parsedLegacy) {
          if (!legacyItem || typeof legacyItem !== 'object' || Array.isArray(legacyItem)) {
            remainingLegacy.push(legacyItem);
            continue;
          }

          const declaredOwner = typeof legacyItem.userId === 'string' && legacyItem.userId.trim()
            ? legacyItem.userId : null;
          if ((declaredOwner && declaredOwner !== ownerId) ||
              (!declaredOwner && !options?.claimUnassigned)) {
            remainingLegacy.push(legacyItem);
            continue;
          }

          try {
            // A historical unscoped collection must not bypass the same
            // deletion barrier used by IndexedDB and portable restore.
            if (typeof legacyItem.id === 'string' && legacyItem.id.trim() &&
                isKundliDeletionProtected(storage, ownerId, legacyItem.id.trim())) {
              remainingLegacy.push(legacyItem); // preserve bytes for manual review
              continue;
            }
            const upgraded = upgradeRawKundliRecord(legacyItem, ownerId, seenIds);
            const candidateFp = computeKundliFingerprint(upgraded);
            const sourceId = typeof legacyItem.id === 'string' ? legacyItem.id.trim() : '';
            const sameIdStored = sourceId ? scopedRecords.find(existing => existing.id === sourceId) : undefined;
            if (sameIdStored && computeKundliFingerprint(sameIdStored) !== candidateFp) {
              // Same ID but different birth details: preserve the conflicting
              // original for deliberate review, never silently discard it.
              remainingLegacy.push(legacyItem);
              continue;
            }

            // Avoid duplicating the same stable ID or complete birth fingerprint.
            const alreadyExists = scopedRecords.some(
              existing =>
                existing.id === upgraded.id ||
                computeKundliFingerprint(existing) === candidateFp
            );

            if (!alreadyExists) {
              scopedRecords.push(upgraded);
              migratedCount += 1;
              needsWrite = true;
            }
            consumedLegacyCount += 1;
          } catch {
            // Keep an unconvertible legacy record byte-for-byte in the old key.
            remainingLegacy.push(legacyItem);
          }
        }

        if (consumedLegacyCount > 0) {
          remainingLegacyAfterCommit = remainingLegacy;
        }
      }
    }
  } catch {
    // Ignore malformed legacy payload
  }

  if (needsWrite) {
    try {
      storage.setItem(scopedKey, JSON.stringify(scopedRecords));
      bumpStorageRevision();
    } catch {
      // The old key has not yet been changed: storage/quota failure cannot
      // consume legacy charts or pretend that their migration succeeded.
      return { migratedCount: 0, records: originalScopedRecords };
    }
  }

  // Commit removal only AFTER the destination write has succeeded (or the
  // record already exists there). If this fails, safe deduping retries later.
  if (remainingLegacyAfterCommit) {
    try {
      if (remainingLegacyAfterCommit.length > 0) {
        storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, JSON.stringify(remainingLegacyAfterCommit));
      } else {
        storage.removeItem(LEGACY_UNSCOPED_KUNDLI_KEY);
      }
    } catch {
      // Keep legacy data for a safe retry; scoped records were written first.
    }
  }

  return { migratedCount, records: scopedRecords };
}

/** Call ONLY after a visible user confirmation of ownership. */
export function recoverUnassignedLegacySavedKundlis(): { migratedCount: number; records: SavedKundli[] } {
  return migrateLegacySavedKundlis(undefined, { claimUnassigned: true });
}

/**
 * Get all saved Kundlis for the currently authenticated user (or guest scope when logged out).
 * Strictly prevents cross-user reads: if requestedUserId does not match the active user, returns [].
 */
export function getSavedKundlis(requestedUserId?: string): SavedKundli[] {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) {
    return [];
  }

  const { records } = migrateLegacySavedKundlis(ownerId);
  // Return deep-cloned copies so UI mutations cannot corrupt cached records
  return records
    .filter(r => r.userId === ownerId)
    .map(r => ({
      ...r,
      city: { ...r.city },
      coordinates: { ...r.coordinates },
      calculationSettings: { ...r.calculationSettings }
    }));
}

/**
 * Retrieve a single saved Kundli by its stable ID for the active user.
 * Always reads fresh from storage to avoid stale cache bugs.
 */
export function getSavedKundliById(id: string, requestedUserId?: string): SavedKundli | null {
  if (!id) return null;
  const list = getSavedKundlis(requestedUserId);
  return list.find(k => k.id === id) || null;
}

/**
 * Save or update a Kundli record in the current user's isolated storage.
 * - If `options.existingId` or `input.id` matches an existing record owned by the user,
 *   updates that record in-place (preserving `id` and `createdAt`, updating `updatedAt`).
 * - Otherwise, checks full multi-attribute fingerprint (name + birthDate + exact birthTime +
 *   coordinates + IANA timezone + ayanamsha + calculationSettings). Only if ALL attributes match
 *   and `forceCreateNew` is false does it update in-place; otherwise creates a new record with a
 *   new stable ID.
 */
export function saveKundliRecord(
  input: SaveKundliInput,
  options?: SaveKundliOptions
): { success: boolean; kundli?: SavedKundli; isUpdate?: boolean; list: SavedKundli[]; error?: string } {
  const ownerId = resolveAuthorizedOwnerScope(options?.userId);
  if (!ownerId) {
    return {
      success: false,
      list: [],
      error: 'अनधिकृत प्रयास: आप अन्य उपयोगकर्ता के कुण्डली अभिलेखों में परिवर्तन नहीं कर सकते।'
    };
  }

  const storageSafety = inspectActiveKundliStorageSafety(ownerId);
  if (!storageSafety.canWrite) return {
    success: false, list: [], error: storageSafety.error
  };

  const birthFacts = validateKundliBirthFacts(input.birthDate, input.birthTime);
  if (birthFacts.valid === false) return {
    success: false, list: getSavedKundlis(ownerId), error: birthFacts.error
  };
  if (!validateKundliLocationFacts(input)) return {
    success: false, list: getSavedKundlis(ownerId),
    error: 'जन्मस्थान के वास्तविक निर्देशांक या समय-क्षेत्र की जानकारी अमान्य/अधूरी है। कृपया स्थान की पुष्टि करें।'
  };
  const birthInstant = resolveBirthTimeUTC({
    date: birthFacts.birthDate,
    time: birthFacts.birthTime,
    latitude: input.coordinates?.latitude ?? input.city.latitude,
    longitude: input.coordinates?.longitude ?? input.city.longitude,
    timezoneId: input.timezoneId?.trim() || input.city.timezoneId?.trim() || undefined,
    utcOffset: input.timezoneOffset ?? input.city.timezone
  });
  if (birthInstant.status !== 'RESOLVED') return {
    success: false, list: getSavedKundlis(ownerId),
    error: birthInstant.status === 'AMBIGUOUS_LOCAL_TIME'
      ? 'जन्मसमय DST के कारण दो बार आता है; वास्तविक UTC offset की पुष्टि आवश्यक है।'
      : birthInstant.status === 'NONEXISTENT_LOCAL_TIME'
        ? 'दर्ज किया गया जन्मसमय DST परिवर्तन के कारण अस्तित्व में नहीं था।'
        : 'जन्मतिथि, समय या समय-क्षेत्र की जानकारी से सही UTC क्षण नहीं मिला।'
  };

  const existingRecords = getSavedKundlis(ownerId);
  const { city, locationId, coordinates, timezoneId, timezoneOffset } = normalizeCityAndTimezone(
    input.city,
    input.coordinates,
    input.timezoneId,
    input.timezoneOffset,
    input.locationId || input.city?.locationId
  );

  const calculationSettings: KundliCalculationSettings = {
    houseSystem: input.calculationSettings?.houseSystem || DEFAULT_KUNDLI_CALCULATION_SETTINGS.houseSystem,
    nodeType: input.calculationSettings?.nodeType || DEFAULT_KUNDLI_CALCULATION_SETTINGS.nodeType,
    defaultDivision: input.calculationSettings?.defaultDivision ?? DEFAULT_KUNDLI_CALCULATION_SETTINGS.defaultDivision
  };

  const ayanamsha: 'Lahiri' | 'Raman' | 'KP' =
    input.ayanamsha === 'Raman' || input.ayanamsha === 'KP' || input.ayanamsha === 'Lahiri'
      ? input.ayanamsha
      : 'Lahiri';

  const normalizedName = (input.personName || '').trim() || 'अनाम जातक';
  const normalizedDate = birthFacts.birthDate;
  const normalizedTime = birthFacts.birthTime;

  const targetId = options?.existingId || input.id;
  // A deleted ID cannot be reused while the durable cloud removal is pending.
  // Prevent local restore/save from silently cancelling a user's offline deletion.
  if (targetId) {
    try {
      if (hasPendingLocalDeletion(ownerId, targetId) || isKundliDeletionProtected(getEffectiveStorage(), ownerId, targetId)) return {
        success: false, list: existingRecords,
        error: 'इस रिकॉर्ड का cloud deletion लंबित है; वही ID दोबारा उपयोग नहीं की जा सकती।'
      };
    } catch (error) {
      return { success: false, list: existingRecords,
        error: error instanceof Error ? error.message : 'Pending deletion जाँच असफल' };
    }
  }
  const nowIso = new Date().toISOString();

  let existingIndex = -1;
  if (!options?.forceCreateNew && targetId) {
    existingIndex = existingRecords.findIndex(k => k.id === targetId && k.userId === ownerId);
  }

  const candidateFingerprint = computeKundliFingerprint({
    personName: normalizedName,
    birthDate: normalizedDate,
    birthTime: normalizedTime,
    coordinates,
    timezoneId,
    ayanamsha,
    calculationSettings
  });

  if (!options?.forceCreateNew && existingIndex === -1 && !targetId) {
    existingIndex = existingRecords.findIndex(
      k => k.userId === ownerId && computeKundliFingerprint(k) === candidateFingerprint
    );
  }

  let savedRecord: SavedKundli;
  let updatedList: SavedKundli[];
  let isUpdate = false;

  if (existingIndex >= 0) {
    const previous = existingRecords[existingIndex];
    // Ensure updatedAt strictly advances even within the same millisecond
    const prevTimeMs = Date.parse(previous.updatedAt || previous.createdAt);
    const nowMs = Date.parse(nowIso);
    const effectiveUpdatedIso =
      !Number.isNaN(prevTimeMs) && nowMs <= prevTimeMs
        ? new Date(prevTimeMs + 1).toISOString()
        : nowIso;

    savedRecord = {
      id: previous.id, // Stable ID strictly preserved
      userId: ownerId,
      schemaVersion: KUNDLI_SCHEMA_VERSION,
      personName: normalizedName,
      gender: input.gender ?? previous.gender,
      birthDate: normalizedDate,
      birthTime: normalizedTime,
      locationId,
      city,
      coordinates,
      timezoneId,
      timezoneOffset,
      ayanamsha,
      calculationSettings,
      notes: input.notes !== undefined ? input.notes : previous.notes,
      createdAt: previous.createdAt, // Original createdAt strictly preserved
      updatedAt: effectiveUpdatedIso,
      savedAt: effectiveUpdatedIso
    };

    updatedList = [...existingRecords];
    updatedList[existingIndex] = savedRecord;
    isUpdate = true;
  } else {
    let newId = targetId && !existingRecords.some(k => k.id === targetId) ? targetId : generateStableKundliId();
    while (existingRecords.some(k => k.id === newId)) {
      newId = generateStableKundliId();
    }

    savedRecord = {
      id: newId,
      userId: ownerId,
      schemaVersion: KUNDLI_SCHEMA_VERSION,
      personName: normalizedName,
      gender: input.gender,
      birthDate: normalizedDate,
      birthTime: normalizedTime,
      locationId,
      city,
      coordinates,
      timezoneId,
      timezoneOffset,
      ayanamsha,
      calculationSettings,
      notes: input.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
      savedAt: nowIso
    };

    updatedList = [savedRecord, ...existingRecords];
  }

  const storage = getEffectiveStorage();
  try {
    const latestSafety = inspectActiveKundliStorageSafety(ownerId);
    if (!latestSafety.canWrite) throw new Error(latestSafety.error);
    const scopedKey = getKundliStorageKeyForUser(ownerId);
    storage.setItem(scopedKey, JSON.stringify(updatedList));
    bumpStorageRevision();
  } catch (err) {
    return {
      success: false,
      list: existingRecords,
      error: err instanceof Error ? err.message : 'Storage write failed'
    };
  }

  // Mirror saved/updated Kundli into IndexedDB offline cache for instant offline access
  void cacheKundliToIndexedDb(savedRecord, { userId: ownerId, bumpAccess: true });
  if (cloudSyncHooks?.onSave) {
    try {
      cloudSyncHooks.onSave(savedRecord);
    } catch {
      // Ignore non-fatal cloud hook errors
    }
  }

  return {
    success: true,
    kundli: {
      ...savedRecord,
      city: { ...savedRecord.city },
      coordinates: { ...savedRecord.coordinates },
      calculationSettings: { ...savedRecord.calculationSettings }
    },
    isUpdate,
    list: getSavedKundlis(ownerId)
  };
}

let cloudSyncHooks: {
  onSave?: (kundli: SavedKundli) => void;
  onDelete?: (kundliId: string, localOwnerId: string) => void;
} | null = null;

export function registerCloudSyncHooks(hooks: {
  onSave?: (kundli: SavedKundli) => void;
  onDelete?: (kundliId: string, localOwnerId: string) => void;
} | null): void {
  cloudSyncHooks = hooks;
}

/**
 * Export only the active owner's Kundli records for encrypted backups.
 * Never include credentials, sessions, cloud tokens, other account charts,
 * or unrelated application keys. Caller MUST encrypt before download.
 */
/** The only owner-scoped chart key this authenticated session may restore. */
export function getAuthorizedKundliRestoreKey(): string {
  const ownerId = resolveAuthorizedOwnerScope();
  if (!ownerId) throw new Error('सक्रिय खाता सत्यापित नहीं हो सका।');
  return getKundliStorageKeyForUser(ownerId);
}

export function collectActiveOwnerKundliBackupEntries(): Record<string, string> {
  const ownerId = resolveAuthorizedOwnerScope();
  if (!ownerId) throw new Error('सक्रिय खाता सत्यापित नहीं हो सका।');
  const safety = inspectActiveKundliStorageSafety(ownerId);
  if (!safety.canWrite) throw new Error(safety.error || 'कुंडली संग्रह सत्यापित नहीं है।');
  const records = getSavedKundlis(ownerId);
  if (records.some(record => record.userId !== ownerId)) {
    throw new Error('ग्राहक बैकअप में किसी अन्य खाते का रिकॉर्ड मिला।');
  }
  return { [getKundliStorageKeyForUser(ownerId)]: JSON.stringify(records) };
}

/**
 * Update only a client note without recalculating birth data. This avoids
 * silently overwriting an edit made from another tab/device. Never mutate
 * the original record or any other user's records on a failed operation.
 */
export function updateSavedKundliClientNotes(
  id: string,
  notes: string,
  expectedUpdatedAt: string,
  requestedUserId?: string
): { success: boolean; list: SavedKundli[]; error?: string } {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) return { success: false, list: [], error: 'अनधिकृत ग्राहक रिकॉर्ड।' };
  const safety = inspectActiveKundliStorageSafety(ownerId);
  if (!safety.canWrite) return { success: false, list: [], error: safety.error };
  const list = getSavedKundlis(ownerId);
  const existing = list.find(record => record.id === id);
  if (!existing) return { success: false, list, error: 'ग्राहक रिकॉर्ड नहीं मिला।' };
  if (!expectedUpdatedAt || existing.updatedAt !== expectedUpdatedAt) {
    return { success: false, list, error: 'रिकॉर्ड कहीं और बदल चुका है। नया विवरण पढ़कर दोबारा संपादित करें।' };
  }
  if (typeof notes !== 'string' || notes.length > 4000) {
    return { success: false, list, error: 'ग्राहक नोट अधिकतम 4,000 अक्षर के हो सकते हैं।' };
  }
  const now = new Date().toISOString();
  const previousMs = Date.parse(existing.updatedAt);
  const updatedAt = Number.isFinite(previousMs) && Date.parse(now) <= previousMs
    ? new Date(previousMs + 1).toISOString() : now;
  const next = { ...existing, notes: notes.trim(), updatedAt, savedAt: updatedAt };
  const updated = list.map(record => record.id === id ? next : record);
  try {
    const latestSafety = inspectActiveKundliStorageSafety(ownerId);
    if (!latestSafety.canWrite) throw new Error(latestSafety.error);
    // Re-read immediately before writing: never overwrite a concurrent edit.
    const key = getKundliStorageKeyForUser(ownerId);
    const raw = getEffectiveStorage().getItem(key);
    if (!raw) throw new Error('रिकॉर्ड संग्रह उपलब्ध नहीं है।');
    const latest: unknown = JSON.parse(raw);
    if (!Array.isArray(latest)) throw new Error('रिकॉर्ड संग्रह अमान्य है।');
    const inStorage = latest.find((record: SavedKundli) => record.id === id);
    if (!inStorage || inStorage.updatedAt !== expectedUpdatedAt) {
      throw new Error('रिकॉर्ड बदल चुका है। कृपया सूची फिर से खोलें।');
    }
    getEffectiveStorage().setItem(key, JSON.stringify(updated));
    bumpStorageRevision();
  } catch (err) {
    return { success: false, list: getSavedKundlis(ownerId), error: err instanceof Error ? err.message : 'नोट सुरक्षित नहीं हुआ।' };
  }
  void cacheKundliToIndexedDb(next, { userId: ownerId, bumpAccess: false });
  try { cloudSyncHooks?.onSave?.(next); } catch { /* Cloud sync is best-effort. */ }
  return { success: true, list: getSavedKundlis(ownerId) };
}

/** Cloud-confirmed deletion: remove only an unchanged record owned by the
 * current authenticated local account. Never trigger a cloud delete hook,
 * otherwise a snapshot could recursively issue more Firestore writes. */
export function removeKundliRecordFromCloud(
  id: string,
  requestedUserId: string,
  expectedUpdatedAt: string,
): { success: boolean; error?: string } {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId || ownerId !== requestedUserId || !expectedUpdatedAt) {
    return { success: false, error: 'क्लाउड हटाने के लिए सही स्थानीय खाता और revision आवश्यक हैं।' };
  }
  const storage = getEffectiveStorage();
  const safety = inspectActiveKundliStorageSafety(ownerId);
  if (!safety.canWrite) return { success: false, error: safety.error };
  try {
    const key = getKundliStorageKeyForUser(ownerId);
    const raw = storage.getItem(key);
    if (!raw) return { success: false, error: 'कुंडली रिकॉर्ड अब उपलब्ध नहीं है।' };
    const records: SavedKundli[] = JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error('अमान्य कुंडली सूची');
    const match = records.find((row) => row.id === id && row.userId === ownerId);
    if (!match || match.updatedAt !== expectedUpdatedAt) {
      return { success: false, error: 'स्थानीय कुंडली बदल चुकी है; इसे स्वतः नहीं हटाया गया।' };
    }
    // Persist local deletion barrier before removing a Cloud-tombstoned chart.
    const localIntent = prepareLocalKundliDeletion(storage, ownerId, id);
    try {
      storage.setItem(key, JSON.stringify(records.filter((row) => row.id !== id)));
    } catch (error) {
      if (localIntent.created) rollbackLocalKundliDeletion(storage, localIntent);
      throw error;
    }
    bumpStorageRevision();
    void removeKundliFromIndexedDb(id, ownerId);
    return { success: true };
  } catch {
    return { success: false, error: 'क्लाउड deletion स्थानीय संग्रह में लागू नहीं हो सका।' };
  }
}

/** Server-confirmed tombstone for an ID absent from localStorage but potentially
 * still present in asynchronous IndexedDB history. Verified Cloud identity is
 * checked by the caller and active local auth is checked again here. */
export function markConfirmedRemoteKundliDeletion(ownerId: string, id: string): boolean {
  const verifiedOwner = resolveAuthorizedOwnerScope(ownerId);
  if (!verifiedOwner || verifiedOwner !== ownerId) return false;
  if (!inspectActiveKundliStorageSafety(ownerId).canWrite) return false;
  if (getSavedKundlis(ownerId).some(row => row.id === id)) return false;
  try {
    prepareLocalKundliDeletion(getEffectiveStorage(), ownerId, id);
    void removeKundliFromIndexedDb(id, ownerId);
    return true;
  } catch { return false; }
}

/**
 * Delete a saved Kundli by ID from the active user's isolated storage.
 * Prevents deleting another user's Kundli record.
 */
export function deleteKundliRecord(
  id: string,
  requestedUserId?: string
): { success: boolean; list: SavedKundli[]; error?: string } {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) {
    return {
      success: false,
      list: [],
      error: 'अनधिकृत प्रयास: अन्य उपयोगकर्ता की कुण्डली हटाना वर्जित है।'
    };
  }

  const storageSafety = inspectActiveKundliStorageSafety(ownerId);
  if (!storageSafety.canWrite) return {
    success: false, list: [], error: storageSafety.error
  };

  const existingRecords = getSavedKundlis(ownerId);
  const exists = existingRecords.some(k => k.id === id && k.userId === ownerId);
  if (!exists) {
    return {
      success: false,
      list: existingRecords,
      error: 'कुण्डली अभिलेख नहीं मिला।'
    };
  }

  const updatedList = existingRecords.filter(k => !(k.id === id && k.userId === ownerId));
  const storage = getEffectiveStorage();
  let pendingDeletion: PreparedCloudDeletion | null = null;
  let localDeletion: PreparedLocalDeletion | null = null;
  try {
    const latestSafety = inspectActiveKundliStorageSafety(ownerId);
    if (!latestSafety.canWrite) throw new Error(latestSafety.error);
    // Two-step crash safety: persist the intent first. A crash after this write
    // leaves a pending entry; recovery checks that the chart is actually absent
    // before touching Firestore. If the intent write fails, keep the chart.
    const deletedRecord = existingRecords.find(k => k.id === id && k.userId === ownerId)!;
    pendingDeletion = preparePendingCloudDeletion(ownerId, deletedRecord);
    localDeletion = prepareLocalKundliDeletion(storage, ownerId, id);
    const scopedKey = getKundliStorageKeyForUser(ownerId);
    storage.setItem(scopedKey, JSON.stringify(updatedList));
    bumpStorageRevision();
  } catch (err) {
    // Roll back this exact new intent when the chart removal failed. Failure to
    // clear the intent is safe: replay refuses while the chart still exists.
    if (pendingDeletion?.created) {
      try { acknowledgePendingCloudDeletion(pendingDeletion.entry); } catch { /* retain safe intent */ }
    }
    if (localDeletion?.created) {
      try { rollbackLocalKundliDeletion(storage, localDeletion); } catch { /* retain safe barrier */ }
    }
    return {
      success: false,
      list: existingRecords,
      error: err instanceof Error ? err.message : 'Delete failed'
    };
  }

  void removeKundliFromIndexedDb(id, ownerId);
  if (cloudSyncHooks?.onDelete) {
    try {
      cloudSyncHooks.onDelete(id, ownerId);
    } catch {
      // Ignore non-fatal cloud hook errors
    }
  }

  return {
    success: true,
    list: getSavedKundlis(ownerId)
  };
}

/**
 * Records a viewed/generated Kundli and its optional computed chart snapshot in IndexedDB,
 * strictly scoped to the currently authorized user.
 */
export async function recordKundliViewedInIndexedDb(
  kundli: SavedKundli,
  options: Omit<CacheKundliOptions, 'userId'> = {}
): Promise<IndexedDbKundliHistoryEntry | null> {
  const ownerId = resolveAuthorizedOwnerScope(kundli.userId);
  if (!ownerId) return null;
  if (isKundliDeletionProtected(getEffectiveStorage(), ownerId, kundli.id)) return null;
  return cacheKundliToIndexedDb({ ...kundli, userId: ownerId }, { ...options, userId: ownerId, bumpAccess: true });
}

/**
 * Synchronously returns the active user's recently viewed Kundlis from the hydrated IndexedDB cache.
 * Blocks cross-user reads if `requestedUserId` does not match the active user.
 */
export function getRecentlyViewedKundlisForActiveUserSync(
  limit = 25,
  requestedUserId?: string
): IndexedDbKundliHistoryEntry[] {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) return [];
  const history = getRecentlyViewedKundlisSync(ownerId, limit);
  try {
    const storage = getEffectiveStorage();
    return history.filter(entry => !isKundliDeletionProtected(storage, ownerId, entry.kundliId));
  } catch {
    // Never show stale cached birth details when deletion state is unreadable.
    return [];
  }
}

/**
 * Synchronizes the active user's `localStorage` Kundli records with IndexedDB:
 * 1. Ensures all `localStorage` Kundlis for the user are backed up in IndexedDB.
 * 2. Restores any Kundlis present in IndexedDB for this user that are missing in `localStorage`
 *    (so offline cache survives even if transient storage was cleared).
 */
export async function syncSavedKundlisWithIndexedDb(
  requestedUserId?: string
): Promise<SavedKundli[]> {
  const ownerId = resolveAuthorizedOwnerScope(requestedUserId);
  if (!ownerId) return [];
  if (!inspectActiveKundliStorageSafety(ownerId).canWrite) return [];

  const storage = getEffectiveStorage();
  const localRecords = getSavedKundlis(ownerId);
  const idbEntries = await getRecentlyViewedKundlisFromIndexedDb(ownerId, 100);
  // Reading an invalid marker/journal must abort recovery instead of treating
  // an unknown deletion state as an empty queue.
  for (const entry of idbEntries) {
    if (entry.userId === ownerId && entry.kundliId) {
      isKundliDeletionProtected(storage, ownerId, entry.kundliId);
    }
  }

  const localIds = new Set(localRecords.map(r => r.id));
  const localFingerprints = new Set(localRecords.map(r => computeKundliFingerprint(r)));

  // Mirror any local records missing in IndexedDB
  const idbIds = new Set(idbEntries.map(e => e.kundliId));
  for (const rec of localRecords) {
    if (!idbIds.has(rec.id) && !isKundliDeletionProtected(storage, ownerId, rec.id)) {
      await cacheKundliToIndexedDb(rec, { userId: ownerId, bumpAccess: false });
    }
  }

  // Restore any IndexedDB records missing in localStorage for this user
  const restoredFromIdb: SavedKundli[] = [];
  for (const entry of idbEntries) {
    if (!entry.kundli || entry.userId !== ownerId || entry.kundli.userId !== ownerId || entry.kundliId !== entry.kundli.id) continue;
    if (isKundliDeletionProtected(storage, ownerId, entry.kundliId)) continue;
    const fp = computeKundliFingerprint(entry.kundli);
    if (!localIds.has(entry.kundli.id) && !localFingerprints.has(fp)) {
      restoredFromIdb.push({ ...entry.kundli, userId: ownerId });
      localIds.add(entry.kundli.id);
      localFingerprints.add(fp);
    }
  }

  if (restoredFromIdb.length > 0) {
    try {
      const latestSafety = inspectActiveKundliStorageSafety(ownerId);
      if (!latestSafety.canWrite) return [];
      const scopedKey = getKundliStorageKeyForUser(ownerId);
      // Re-read after async IndexedDB operations. Do not overwrite a chart
      // saved/deleted by another screen while recovery was in flight.
      const latestRaw = storage.getItem(scopedKey);
      const latestRecords: SavedKundli[] = latestRaw === null ? [] : JSON.parse(latestRaw);
      if (!Array.isArray(latestRecords)) throw new Error('Recovery से पहले कुंडली सूची अमान्य हो गई।');
      const latestIds = new Set(latestRecords.map(r => r.id));
      const latestFingerprints = new Set(latestRecords.map(r => computeKundliFingerprint(r)));
      const additions = restoredFromIdb.filter(rec => {
        if (isKundliDeletionProtected(storage, ownerId, rec.id)) return false;
        if (latestIds.has(rec.id) || latestFingerprints.has(computeKundliFingerprint(rec))) return false;
        latestIds.add(rec.id);
        latestFingerprints.add(computeKundliFingerprint(rec));
        return true;
      });
      if (!additions.length) return getSavedKundlis(ownerId);
      storage.setItem(scopedKey, JSON.stringify([...latestRecords, ...additions]));
      bumpStorageRevision();
    } catch (error) {
      // Never silently claim that recovery succeeded after a failed read/write.
      throw error;
    }
  }

  return getSavedKundlis(ownerId);
}

/**
 * Filter saved Kundli records by person name (supports Hindi Devanagari & Latin case-insensitive search).
 */
export function filterSavedKundlisByName(
  kundlis: SavedKundli[],
  searchQuery: string
): SavedKundli[] {
  if (!Array.isArray(kundlis)) return [];
  const normalizedQuery = (searchQuery || '').normalize('NFC').trim().toLowerCase();
  if (!normalizedQuery) return kundlis;

  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);

  return kundlis.filter((item) => {
    const nameNorm = (item.personName || '').normalize('NFC').toLowerCase();
    if (nameNorm.includes(normalizedQuery)) {
      return true;
    }
    return queryTokens.every((token) => nameNorm.includes(token));
  });
}


