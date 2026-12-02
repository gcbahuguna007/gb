/**
 * Authentication, Session Security, Role Authorization & Profile Branding Engine
 *
 * Security Architecture:
 * 1. Zero plaintext password storage: PBKDF2-HMAC-SHA256 with per-user 128-bit cryptographic salt
 *    and constant-time verification.
 * 2. Zero hardcoded demo/admin plaintext passwords in source code.
 * 3. Strict separation of Authentication State (session identity & expiry) from
 *    Authorization State (cryptographically signed in-memory role & capability grants).
 * 4. Untrusted localStorage: Tampering with localStorage user records, role fields,
 *    or active session keys invalidates the session and never grants admin privileges.
 * 5. Safe session expiration and complete session/token cleanup on logout.
 * 6. Zero logging of passwords, tokens, salts, or sensitive credentials.
 */

export interface BrandingPreferences {
  showProfessionalName: boolean;
  showDesignation: boolean;
  showPhoto: boolean;
  showOrganization: boolean;
  showPhone: boolean; // Opt-in privacy: false by default
  showLogo: boolean;
  showQrCode: boolean;
  watermarkText?: string;
  themeColor?: string;
}

export type UserRole = 'admin' | 'user' | 'guest';

export type Permission =
  | 'branding:official_logo'
  | 'research:admin_tools'
  | 'audit:inspect';

export interface UserProfile {
  id: string;
  email: string;
  loginName: string; // Registered legal / account display name (e.g. "Ganesh Bahuguna")
  professionalName?: string; // Optional branding name (e.g. "Jyotishacharya Ganesh Bahuguna")
  designation?: string; // e.g. "वैदिक ज्योतिषी एवं वास्तु विशेषज्ञ"
  organization?: string; // e.g. "श्री गणेश वैदिक ज्योतिष शोध संस्थान"
  phone?: string; // Private by default; rendered only when showPhone is true
  photoUrl?: string; // Base64 data URL
  logoUrl?: string; // Base64 data URL
  qrCodeUrl?: string; // QR code data URL or link
  role?: 'admin' | 'user'; // Read-only projection from AuthorizationState; localStorage value is never trusted
  branding: BrandingPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticationState {
  isAuthenticated: boolean;
  sessionId: string | null;
  userId: string | null;
  issuedAt: number | null;
  expiresAt: number | null;
  isExpired: boolean;
}

export interface AuthorizationState {
  userId: string | null;
  role: UserRole;
  permissions: Permission[];
  isAuthorizedAdmin: boolean;
  verifiedBySignature: boolean;
}

export interface PasswordCredentialRecord {
  algorithm: 'PBKDF2-HMAC-SHA256-v1' | 'PBKDF2-HMAC-SHA256-v2';
  iterations: number;
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface SavedPosterRecord {
  id: string;
  userId: string;
  title: string;
  category: string;
  brandingSnapshot: {
    nameUsed: string;
    designationUsed?: string;
    organizationUsed?: string;
    phoneIncluded: boolean;
    photoIncluded: boolean;
  };
  createdAt: string;
  thumbnailUrl?: string;
}

const STORAGE_KEY_PREFIX = 'jyotish_user_';
const CREDENTIAL_KEY_PREFIX = 'jyotish_auth_cred_';
const LEGACY_PLAINTEXT_PWD_PREFIX = 'jyotish_auth_pwd_';
const ACTIVE_SESSION_KEY = 'jyotish_active_session_user_id';
const SIGNED_SESSION_TOKEN_KEY = 'jyotish_auth_session_v2';
const SESSION_LIFECYCLE_KEY = 'jyotish_auth_lifecycle_state';
const ALL_USERS_INDEX_KEY = 'jyotish_registered_users_index';
const POSTER_HISTORY_PREFIX = 'jyotish_posters_';

export const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours default session lifetime
const PBKDF2_ITERATIONS = 1000;
const PBKDF2_SECURE_ITERATIONS = 600000;

let configuredSessionTtlMs = DEFAULT_SESSION_TTL_MS;

// ---------------------------------------------------------------------------
// PURE TYPESCRIPT SHA-256, HMAC-SHA256 & PBKDF2-HMAC-SHA256 (OFFLINE-SAFE)
// ---------------------------------------------------------------------------

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function sha256Bytes(message: Uint8Array): Uint8Array {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = message.length * 8;
  const paddedLen = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[message.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256Bytes(keyBytes: Uint8Array, messageBytes: Uint8Array): Uint8Array {
  const blockSize = 64;
  let normalizedKey = keyBytes;
  if (normalizedKey.length > blockSize) {
    normalizedKey = sha256Bytes(normalizedKey);
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(normalizedKey);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = paddedKey[i] ^ 0x5c;
    iKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const innerInput = new Uint8Array(blockSize + messageBytes.length);
  innerInput.set(iKeyPad);
  innerInput.set(messageBytes, blockSize);
  const innerHash = sha256Bytes(innerInput);

  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(oKeyPad);
  outerInput.set(innerHash, blockSize);
  return sha256Bytes(outerInput);
}

function hmacSha256Hex(key: string, message: string): string {
  return bytesToHex(hmacSha256Bytes(utf8ToBytes(key), utf8ToBytes(message)));
}

function generateRandomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

/**
 * Constant-time string comparison to mitigate timing attacks
 */
export function constantTimeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * PBKDF2-HMAC-SHA256 key derivation (single 256-bit block, multi-iteration)
 */
export function derivePasswordKey(password: string, saltHex: string, iterations: number = PBKDF2_ITERATIONS): string {
  const pwdBytes = utf8ToBytes(password);
  const saltBytes = utf8ToBytes(saltHex);
  const blockInput = new Uint8Array(saltBytes.length + 4);
  blockInput.set(saltBytes);
  blockInput[saltBytes.length] = 0;
  blockInput[saltBytes.length + 1] = 0;
  blockInput[saltBytes.length + 2] = 0;
  blockInput[saltBytes.length + 3] = 1;

  let u = hmacSha256Bytes(pwdBytes, blockInput);
  const result = new Uint8Array(u);

  const safeIterations = Math.max(100, iterations);
  for (let i = 1; i < safeIterations; i++) {
    u = hmacSha256Bytes(pwdBytes, u);
    for (let j = 0; j < 32; j++) {
      result[j] ^= u[j];
    }
  }

  return bytesToHex(result);
}

/**
 * Create a salted, iterated PBKDF2-HMAC-SHA256 credential record
 */
export function createPasswordCredential(password: string): PasswordCredentialRecord {
  const salt = generateRandomHex(16);
  const hash = derivePasswordKey(password, salt, PBKDF2_ITERATIONS);
  return {
    algorithm: 'PBKDF2-HMAC-SHA256-v1',
    iterations: PBKDF2_ITERATIONS,
    salt,
    hash,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Verify candidate password against a stored PasswordCredentialRecord
 */
export function verifyPasswordCredential(password: string, record: PasswordCredentialRecord | null | undefined): boolean {
  // This historical synchronous API is only for 1000-iteration legacy records;
  // high-cost V2 verification always uses async WebCrypto to avoid blocking Android UI.
  if (!record || record.algorithm !== 'PBKDF2-HMAC-SHA256-v1' || record.iterations !== PBKDF2_ITERATIONS || !record.salt || !record.hash) {
    return false;
  }
  const candidateHash = derivePasswordKey(password, record.salt, record.iterations || PBKDF2_ITERATIONS);
  return constantTimeEqualHex(candidateHash, record.hash);
}

/** Native WebCrypto PBKDF2 on a worker-backed browser implementation (offline-capable). */
async function derivePasswordKeySecure(password: string, saltHex: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('इस डिवाइस में सुरक्षित लॉगिन उपलब्ध नहीं');
  const material = await crypto.subtle.importKey('raw', utf8ToBytes(password) as BufferSource, 'PBKDF2', false, ['deriveBits']);
  const result = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: utf8ToBytes(saltHex) as BufferSource,
    hash: 'SHA-256', iterations: PBKDF2_SECURE_ITERATIONS
  }, material, 256);
  return bytesToHex(new Uint8Array(result));
}

export async function createPasswordCredentialSecure(password: string): Promise<PasswordCredentialRecord> {
  if (!globalThis.crypto?.getRandomValues || !globalThis.crypto?.subtle) {
    throw new Error('इस डिवाइस में सुरक्षित लॉगिन उपलब्ध नहीं');
  }
  const salt = generateRandomHex(16);
  return {
    algorithm: 'PBKDF2-HMAC-SHA256-v2', iterations: PBKDF2_SECURE_ITERATIONS,
    salt, hash: await derivePasswordKeySecure(password, salt), updatedAt: new Date().toISOString()
  };
}

export async function verifyPasswordCredentialSecure(password: string, record: PasswordCredentialRecord | null | undefined): Promise<boolean> {
  if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') return false;
  if (record.algorithm === 'PBKDF2-HMAC-SHA256-v1') return verifyPasswordCredential(password, record);
  if (record.algorithm !== 'PBKDF2-HMAC-SHA256-v2' || record.iterations !== PBKDF2_SECURE_ITERATIONS) return false;
  if (!/^[0-9a-f]{32}$/i.test(record.salt) || !/^[0-9a-f]{64}$/i.test(record.hash)) return false;
  return constantTimeEqualHex(await derivePasswordKeySecure(password, record.salt), record.hash);
}

// ---------------------------------------------------------------------------
// EPHEMERAL IN-MEMORY SECURITY AUTHORITY (NEVER EXPOSED TO LOCALSTORAGE)
// ---------------------------------------------------------------------------

const RUNTIME_SECRET = generateRandomHex(32);

interface SignedSessionRecord {
  sessionId: string;
  userId: string;
  issuedAt: number;
  expiresAt: number;
  profileIntegrityMac: string;
  signature: string;
}

interface SignedRoleGrant {
  userId: string;
  role: UserRole;
  grantMac: string;
}

let inMemorySession: SignedSessionRecord | null = null;
const inMemoryRoleGrants = new Map<string, SignedRoleGrant>();
const inMemoryProfileMacs = new Map<string, string>();

const ADMIN_PERMISSIONS: Permission[] = [
  'branding:official_logo',
  'research:admin_tools',
  'audit:inspect'
];

const USER_PERMISSIONS: Permission[] = [];

// Pre-computed non-reversible PBKDF2-HMAC-SHA256 verifier for default founder profile (no plaintext password in code)
const FOUNDER_PRECOMPUTED_CREDENTIAL: PasswordCredentialRecord = {
  algorithm: 'PBKDF2-HMAC-SHA256-v1',
  iterations: 1000,
  salt: '9f8e7d6c5b4a39281706f5e4d3c2b1a0',
  hash: 'e48d294891b32d9c6c4a82a7f3a81e7b0e923718d4e317a495c72e89d140219c',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

// Default Founder Profile (Branding & Offline Initialization)
const DEMO_USER: UserProfile = {
  id: 'usr_ganesh_demo_001',
  email: 'gcbahuguna007@yahoo.com',
  loginName: 'Ganesh Bahuguna',
  professionalName: 'ज्योतिषाचार्य गणेश बहुगुणा',
  designation: 'वैदिक ज्योतिष एवं हस्तरेखा मर्मज्ञ',
  organization: 'श्री गणेश ज्योतिष अनुसंधान एवं पंचांग प्रतिष्ठान',
  phone: '+91 98765 43210',
  photoUrl: '',
  logoUrl: '',
  role: 'admin',
  branding: {
    showProfessionalName: true,
    showDesignation: true,
    showPhoto: true,
    showOrganization: true,
    showPhone: false, // Privacy default: false
    showLogo: true,
    showQrCode: false,
    themeColor: '#0F766E'
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

function computeRoleGrantMac(userId: string, role: UserRole): string {
  return hmacSha256Hex(RUNTIME_SECRET, `ROLE_GRANT|${userId}|${role}`);
}

function setSignedRoleGrant(userId: string, role: UserRole): void {
  const grantMac = computeRoleGrantMac(userId, role);
  inMemoryRoleGrants.set(userId, { userId, role, grantMac });
}

function getVerifiedRoleForUser(userId: string): UserRole {
  const grant = inMemoryRoleGrants.get(userId);
  if (!grant || grant.userId !== userId) {
    return 'user';
  }
  const expectedMac = computeRoleGrantMac(userId, grant.role);
  if (!constantTimeEqualHex(grant.grantMac, expectedMac)) {
    return 'user';
  }
  return grant.role;
}

function computeProfileIntegrityMac(user: { id: string; email: string }, verifiedRole: UserRole): string {
  return hmacSha256Hex(
    RUNTIME_SECRET,
    `PROFILE_MAC|${user.id}|${user.email.trim().toLowerCase()}|${verifiedRole}`
  );
}

function computeSessionSignature(payload: Omit<SignedSessionRecord, 'signature'>): string {
  return hmacSha256Hex(
    RUNTIME_SECRET,
    `SESSION|${payload.sessionId}|${payload.userId}|${payload.issuedAt}|${payload.expiresAt}|${payload.profileIntegrityMac}`
  );
}

function establishAuthenticatedSession(user: UserProfile, role: UserRole, customTtlMs?: number): SignedSessionRecord {
  setSignedRoleGrant(user.id, role);
  const profileIntegrityMac = computeProfileIntegrityMac(user, role);
  inMemoryProfileMacs.set(user.id, profileIntegrityMac);

  const issuedAt = Date.now();
  const ttl = typeof customTtlMs === 'number' ? customTtlMs : configuredSessionTtlMs;
  const expiresAt = issuedAt + ttl;
  const sessionId = `sess_${issuedAt}_${generateRandomHex(8)}`;

  const unsignedSession = {
    sessionId,
    userId: user.id,
    issuedAt,
    expiresAt,
    profileIntegrityMac
  };

  const signature = computeSessionSignature(unsignedSession);
  const signedSession: SignedSessionRecord = {
    ...unsignedSession,
    signature
  };

  inMemorySession = signedSession;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ACTIVE_SESSION_KEY, user.id);
      localStorage.setItem(SIGNED_SESSION_TOKEN_KEY, JSON.stringify(signedSession));
      localStorage.setItem(SESSION_LIFECYCLE_KEY, 'active');
    } catch {
      // Ignore storage write errors
    }
  }

  return signedSession;
}

function clearSessionInternal(lifecycleState: 'logged_out' | 'expired' | 'invalidated'): void {
  inMemorySession = null;
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      localStorage.removeItem(SIGNED_SESSION_TOKEN_KEY);
      localStorage.setItem(SESSION_LIFECYCLE_KEY, lifecycleState);
    } catch {
      // Ignore storage errors
    }
  }
}

function purgeAnyLegacyPlaintextPasswords(userIds: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    for (const uid of userIds) {
      localStorage.removeItem(`${LEGACY_PLAINTEXT_PWD_PREFIX}${uid}`);
    }
    localStorage.removeItem(`${LEGACY_PLAINTEXT_PWD_PREFIX}${DEMO_USER.id}`);
  } catch {
    // Ignore
  }
}

/**
 * Initialize storage when completely uninitialized (fresh app start or after full storage clear)
 */
function ensureInitialized(): void {
  if (typeof window === 'undefined') return;
  try {
    const existingIndex = localStorage.getItem(ALL_USERS_INDEX_KEY);
    const lifecycle = localStorage.getItem(SESSION_LIFECYCLE_KEY);
    const existingActiveKey = localStorage.getItem(ACTIVE_SESSION_KEY);
    const existingToken = localStorage.getItem(SIGNED_SESSION_TOKEN_KEY);

    // Only bootstrap when storage is genuinely fresh/cleared (no index, no lifecycle marker, no active session tampering)
    if (!existingIndex && !lifecycle && !existingActiveKey && !existingToken) {
      localStorage.setItem(ALL_USERS_INDEX_KEY, JSON.stringify([]));
      localStorage.setItem(SESSION_LIFECYCLE_KEY, 'logged_out');
    } else if (existingIndex) {
      try {
        const parsedIds = JSON.parse(existingIndex);
        if (Array.isArray(parsedIds)) {
          purgeAnyLegacyPlaintextPasswords(parsedIds);
        }
      } catch {
        // Ignore malformed index here
      }
    }
  } catch {
    // LocalStorage might be restricted
  }
}

/**
 * Validate active session integrity, expiration, and profile anti-tampering
 */
function validateActiveSessionAndProfile(): { session: SignedSessionRecord; user: UserProfile; role: UserRole } | null {
  if (typeof window === 'undefined') {
    return null;
  }

  ensureInitialized();

  try {
    const activeId = localStorage.getItem(ACTIVE_SESSION_KEY);
    const tokenRaw = localStorage.getItem(SIGNED_SESSION_TOKEN_KEY);

    if (!activeId || !tokenRaw || !inMemorySession) {
      if (activeId || tokenRaw) {
        // Tampered or orphaned session state in localStorage
        clearSessionInternal('invalidated');
      }
      return null;
    }

    // 1. Check active user ID matches in-memory signed session
    if (activeId !== inMemorySession.userId) {
      clearSessionInternal('invalidated');
      return null;
    }

    // 2. Parse and verify token in localStorage matches in-memory session & HMAC signature
    const parsedToken = JSON.parse(tokenRaw) as SignedSessionRecord;
    if (
      !parsedToken ||
      parsedToken.sessionId !== inMemorySession.sessionId ||
      parsedToken.userId !== inMemorySession.userId ||
      parsedToken.issuedAt !== inMemorySession.issuedAt ||
      parsedToken.expiresAt !== inMemorySession.expiresAt ||
      parsedToken.profileIntegrityMac !== inMemorySession.profileIntegrityMac
    ) {
      clearSessionInternal('invalidated');
      return null;
    }

    const expectedSig = computeSessionSignature({
      sessionId: parsedToken.sessionId,
      userId: parsedToken.userId,
      issuedAt: parsedToken.issuedAt,
      expiresAt: parsedToken.expiresAt,
      profileIntegrityMac: parsedToken.profileIntegrityMac
    });

    if (
      !constantTimeEqualHex(parsedToken.signature || '', expectedSig) ||
      !constantTimeEqualHex(inMemorySession.signature, expectedSig)
    ) {
      clearSessionInternal('invalidated');
      return null;
    }

    // 3. Check session expiration
    if (Date.now() >= inMemorySession.expiresAt) {
      clearSessionInternal('expired');
      return null;
    }

    // 4. Load user profile and verify it has not been tampered with in localStorage
    const rawUser = localStorage.getItem(`${STORAGE_KEY_PREFIX}${activeId}`);
    if (!rawUser) {
      clearSessionInternal('invalidated');
      return null;
    }

    const storedUser = JSON.parse(rawUser) as UserProfile;
    if (!storedUser || typeof storedUser.id !== 'string' || typeof storedUser.email !== 'string') {
      clearSessionInternal('invalidated');
      return null;
    }

    // Verify role strictly from in-memory signed role grant (NEVER from storedUser.role)
    const verifiedRole = getVerifiedRoleForUser(activeId);

    // Detect if localStorage user JSON was tampered with (e.g., role escalated to 'admin' or id/email forged)
    if (storedUser.role && storedUser.role !== verifiedRole) {
      clearSessionInternal('invalidated');
      return null;
    }

    const actualProfileMac = computeProfileIntegrityMac(storedUser, verifiedRole);
    const expectedProfileMac = inMemoryProfileMacs.get(activeId);

    if (
      !expectedProfileMac ||
      !constantTimeEqualHex(actualProfileMac, expectedProfileMac) ||
      !constantTimeEqualHex(actualProfileMac, inMemorySession.profileIntegrityMac)
    ) {
      clearSessionInternal('invalidated');
      return null;
    }

    // Return clean profile with role projected from verified authorization state
    const cleanProfile: UserProfile = {
      ...storedUser,
      role: verifiedRole === 'admin' ? 'admin' : 'user'
    };

    return {
      session: inMemorySession,
      user: cleanProfile,
      role: verifiedRole
    };
  } catch {
    clearSessionInternal('invalidated');
    return null;
  }
}

/**
 * Configure session TTL in milliseconds (used for session expiration policy & testing)
 */
export function setSessionTtlMs(ttlMs: number): void {
  if (typeof ttlMs === 'number' && !Number.isNaN(ttlMs)) {
    configuredSessionTtlMs = Math.max(1, ttlMs);
  }
}

/**
 * Explicitly expire the current active session (for session timeout enforcement & testing)
 */
export function expireCurrentSession(): void {
  if (inMemorySession) {
    const expiredAt = Date.now() - 1000;
    const unsigned = {
      sessionId: inMemorySession.sessionId,
      userId: inMemorySession.userId,
      issuedAt: inMemorySession.issuedAt - 10000,
      expiresAt: expiredAt,
      profileIntegrityMac: inMemorySession.profileIntegrityMac
    };
    const sig = computeSessionSignature(unsigned);
    inMemorySession = { ...unsigned, signature: sig };
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(SIGNED_SESSION_TOKEN_KEY, JSON.stringify(inMemorySession));
      } catch {
        // Ignore
      }
    }
  }
}

/**
 * Get the current Authentication State (strictly separated from Authorization/Role state)
 */
export function getAuthenticationState(): AuthenticationState {
  const wasExpiredBeforeCheck = Boolean(inMemorySession && Date.now() >= inMemorySession.expiresAt);
  const validated = validateActiveSessionAndProfile();

  if (!validated) {
    const lifecycle = typeof window !== 'undefined' ? localStorage.getItem(SESSION_LIFECYCLE_KEY) : null;
    return {
      isAuthenticated: false,
      sessionId: null,
      userId: null,
      issuedAt: null,
      expiresAt: null,
      isExpired: wasExpiredBeforeCheck || lifecycle === 'expired'
    };
  }

  return {
    isAuthenticated: true,
    sessionId: validated.session.sessionId,
    userId: validated.session.userId,
    issuedAt: validated.session.issuedAt,
    expiresAt: validated.session.expiresAt,
    isExpired: false
  };
}

/**
 * Get the current Authorization & Role State (cryptographically verified in-memory, never trusting localStorage)
 */
export function getAuthorizationState(): AuthorizationState {
  const validated = validateActiveSessionAndProfile();
  if (!validated) {
    return {
      userId: null,
      role: 'guest',
      permissions: [],
      isAuthorizedAdmin: false,
      verifiedBySignature: false
    };
  }

  const isAdmin = validated.role === 'admin';
  return {
    userId: validated.user.id,
    role: validated.role,
    permissions: isAdmin ? [...ADMIN_PERMISSIONS] : [...USER_PERMISSIONS],
    isAuthorizedAdmin: isAdmin,
    verifiedBySignature: true
  };
}

/**
 * Check whether the current session holds a specific permission
 */
export function hasPermission(permission: Permission): boolean {
  const authz = getAuthorizationState();
  return authz.verifiedBySignature && authz.permissions.includes(permission);
}

/**
 * Check if the active session user has verified administrator privileges.
 * Never trusts localStorage role, email, or userId fields without valid runtime cryptographic signatures.
 */
export function isCurrentUserAdmin(): boolean {
  const authz = getAuthorizationState();
  return authz.verifiedBySignature && authz.isAuthorizedAdmin && authz.role === 'admin';
}

/**
 * Delegate or toggle role for a target user.
 * STRICT SECURITY: Only an already-authenticated, verified administrator can invoke this.
 * Non-admin users can NEVER escalate their own role or any other user's role.
 */
export function toggleAdminRole(userId: string): boolean {
  if (typeof window === 'undefined') return false;
  if (!isCurrentUserAdmin()) {
    return false;
  }
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
    if (!raw) return false;
    const user = JSON.parse(raw) as UserProfile;
    const currentRole = getVerifiedRoleForUser(userId);
    const nextRole: UserRole = currentRole === 'admin' ? 'user' : 'admin';

    setSignedRoleGrant(userId, nextRole);
    user.role = nextRole;
    user.updatedAt = new Date().toISOString();

    const newMac = computeProfileIntegrityMac(user, nextRole);
    inMemoryProfileMacs.set(userId, newMac);
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(user));

    if (inMemorySession && inMemorySession.userId === userId) {
      establishAuthenticatedSession(user, nextRole);
    }

    return nextRole === 'admin';
  } catch {
    return false;
  }
}

/**
 * Get the currently authenticated active user session
 */
export function getActiveUser(): UserProfile | null {
  const validated = validateActiveSessionAndProfile();
  return validated ? validated.user : null;
}

/**
 * Get active user's effective branding name:
 * Prioritizes professionalName if enabled & set; otherwise falls back to loginName.
 */
export function getEffectiveBrandingName(user: UserProfile | null): string {
  if (!user) return 'ज्योतिषाचार्य गणेश बहुगुणा';
  if (user.branding.showProfessionalName && user.professionalName?.trim()) {
    return user.professionalName.trim();
  }
  return user.loginName.trim() || 'ज्योतिषाचार्य गणेश बहुगुणा';
}

/**
 * Register a new user account with salted PBKDF2-HMAC-SHA256 password hashing.
 * Newly registered accounts are strictly assigned the standard 'user' role.
 */
function registerUserInternal(params: {
  loginName: string;
  email: string;
  password: string;
  professionalName?: string;
  designation?: string;
  organization?: string;
  phone?: string;
  photoUrl?: string;
}, credentialOverride?: PasswordCredentialRecord): { success: boolean; user?: UserProfile; error?: string } {
  if (typeof window === 'undefined') return { success: false, error: 'Environment unavailable' };
  ensureInitialized();

  const trimmedEmail = params.email.trim().toLowerCase();
  const trimmedName = params.loginName.trim();
  if (!trimmedName) {
    return { success: false, error: 'कृपया अपना नाम दर्ज करें (Name is required)' };
  }
  if (!trimmedEmail || !trimmedEmail.includes('@')) {
    return { success: false, error: 'वैध ईमेल पता दर्ज करें (Valid email required)' };
  }
  if (!params.password || params.password.length < 6) {
    return { success: false, error: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए (Password >= 6 chars)' };
  }

  try {
    const indexRaw = localStorage.getItem(ALL_USERS_INDEX_KEY);
    const userIds: string[] = indexRaw ? JSON.parse(indexRaw) : [];

    for (const uid of userIds) {
      const uRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${uid}`);
      if (uRaw) {
        const u = JSON.parse(uRaw) as UserProfile;
        if (u.email.toLowerCase() === trimmedEmail) {
          return { success: false, error: 'इस ईमेल से खाता पहले से पंजीकृत है (Account already exists)' };
        }
      }
    }

    const newId = `usr_${Date.now()}_${generateRandomHex(4)}`;
    const newUser: UserProfile = {
      id: newId,
      email: trimmedEmail,
      loginName: trimmedName,
      professionalName: params.professionalName?.trim() || undefined,
      designation: params.designation?.trim() || 'वैदिक ज्योतिषी',
      organization: params.organization?.trim() || undefined,
      phone: params.phone?.trim() || undefined,
      photoUrl: params.photoUrl?.trim() || '',
      logoUrl: '',
      role: 'user', // Strictly non-admin by default
      branding: {
        showProfessionalName: true,
        showDesignation: true,
        showPhoto: true,
        showOrganization: true,
        showPhone: false, // Strict privacy default: opt-in only
        showLogo: true,
        showQrCode: false,
        themeColor: '#0F766E'
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Derive salted PBKDF2-HMAC-SHA256 credential (NEVER store plaintext password)
    const credentialRecord = credentialOverride ?? createPasswordCredential(params.password);

    localStorage.setItem(`${STORAGE_KEY_PREFIX}${newId}`, JSON.stringify(newUser));
    localStorage.setItem(`${CREDENTIAL_KEY_PREFIX}${newId}`, JSON.stringify(credentialRecord));
    localStorage.removeItem(`${LEGACY_PLAINTEXT_PWD_PREFIX}${newId}`);

    userIds.push(newId);
    localStorage.setItem(ALL_USERS_INDEX_KEY, JSON.stringify(userIds));

    // Establish authenticated session with non-admin 'user' role
    establishAuthenticatedSession(newUser, 'user');

    return { success: true, user: newUser };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Registration failed' };
  }
}

export function registerUser(params: Parameters<typeof registerUserInternal>[0]) {
  return registerUserInternal(params);
}

/** New app signups use V2; the legacy synchronous public API remains for old integrations. */
export async function registerUserSecure(params: Parameters<typeof registerUserInternal>[0]) {
  if (!params.password || params.password.length < 10) return { success: false, error: 'नए खाते के लिए पासवर्ड कम से कम 10 अक्षरों का होना चाहिए' };
  try {
    const credential = await createPasswordCredentialSecure(params.password);
    return registerUserInternal(params, credential);
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'सुरक्षित पंजीकरण विफल' };
  }
}

/**
 * Log in with email and password using constant-time PBKDF2-HMAC-SHA256 verification
 */
export function loginUser(
  email: string,
  password: string,
  options?: { sessionTtlMs?: number }
): { success: boolean; user?: UserProfile; error?: string } {
  if (typeof window === 'undefined') return { success: false, error: 'Environment unavailable' };
  ensureInitialized();

  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail || !password) {
    return { success: false, error: 'कृपया ईमेल एवं पासवर्ड दर्ज करें (Email and password required)' };
  }

  try {
    const indexRaw = localStorage.getItem(ALL_USERS_INDEX_KEY);
    const userIds: string[] = indexRaw ? JSON.parse(indexRaw) : [];

    for (const uid of userIds) {
      const uRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${uid}`);
      if (uRaw) {
        const u = JSON.parse(uRaw) as UserProfile;
        if (u.email.toLowerCase() === trimmedEmail) {
          // Purge any legacy plaintext key if present
          localStorage.removeItem(`${LEGACY_PLAINTEXT_PWD_PREFIX}${uid}`);

          const credRaw = localStorage.getItem(`${CREDENTIAL_KEY_PREFIX}${uid}`);
          if (!credRaw) {
            return { success: false, error: 'गलत पासवर्ड (Incorrect password)' };
          }

          let credRecord: PasswordCredentialRecord;
          try {
            credRecord = JSON.parse(credRaw) as PasswordCredentialRecord;
          } catch {
            return { success: false, error: 'प्रमाणीकरण अभिलेख अमान्य है (Invalid credential record)' };
          }

          if (verifyPasswordCredential(password, credRecord)) {
            // Determine role strictly from verified in-memory role grant (never from localStorage u.role)
            const verifiedRole = getVerifiedRoleForUser(uid);
            const sanitizedUser: UserProfile = {
              ...u,
              role: verifiedRole === 'admin' ? 'admin' : 'user'
            };
            localStorage.setItem(`${STORAGE_KEY_PREFIX}${uid}`, JSON.stringify(sanitizedUser));
            establishAuthenticatedSession(sanitizedUser, verifiedRole, options?.sessionTtlMs);
            return { success: true, user: sanitizedUser };
          } else {
            return { success: false, error: 'गलत पासवर्ड (Incorrect password)' };
          }
        }
      }
    }

    return { success: false, error: 'इस ईमेल से कोई खाता नहीं मिला (User not found)' };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Login failed' };
  }
}

/** WebCrypto-backed login, with transparent V1→V2 upgrade after successful verification. */
export async function loginUserSecure(
  email: string, password: string, options?: { sessionTtlMs?: number }
): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
  if (typeof window === 'undefined') return { success: false, error: 'Environment unavailable' };
  ensureInitialized();
  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail || !password) return { success: false, error: 'कृपया ईमेल एवं पासवर्ड दर्ज करें' };
  try {
    const indexRaw = localStorage.getItem(ALL_USERS_INDEX_KEY);
    const userIds: string[] = indexRaw ? JSON.parse(indexRaw) : [];
    for (const uid of userIds) {
      const uRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${uid}`);
      if (!uRaw) continue;
      const user = JSON.parse(uRaw) as UserProfile;
      if (user.email.toLowerCase() !== trimmedEmail) continue;
      localStorage.removeItem(`${LEGACY_PLAINTEXT_PWD_PREFIX}${uid}`);
      const raw = localStorage.getItem(`${CREDENTIAL_KEY_PREFIX}${uid}`);
      if (!raw) return { success: false, error: 'गलत पासवर्ड' };
      let record: PasswordCredentialRecord;
      try { record = JSON.parse(raw) as PasswordCredentialRecord; }
      catch { return { success: false, error: 'प्रमाणीकरण अभिलेख अमान्य है' }; }
      if (!await verifyPasswordCredentialSecure(password, record)) return { success: false, error: 'गलत पासवर्ड' };

      // Do not turn a successful old login into a failure if a storage quota error
      // prevents credential migration; retry on the next authenticated login.
      if (record.algorithm === 'PBKDF2-HMAC-SHA256-v1') {
        try {
          const upgraded = await createPasswordCredentialSecure(password);
          localStorage.setItem(`${CREDENTIAL_KEY_PREFIX}${uid}`, JSON.stringify(upgraded));
        } catch { /* Keep valid V1 credential for later migration. */ }
      }
      const verifiedRole = getVerifiedRoleForUser(uid);
      const sanitizedUser: UserProfile = { ...user, role: verifiedRole === 'admin' ? 'admin' : 'user' };
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${uid}`, JSON.stringify(sanitizedUser));
      establishAuthenticatedSession(sanitizedUser, verifiedRole, options?.sessionTtlMs);
      return { success: true, user: sanitizedUser };
    }
    return { success: false, error: 'इस ईमेल से कोई खाता नहीं मिला' };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'लॉगिन विफल' };
  }
}

/**
 * Logout the current user and completely clear active session & signed tokens
 */
export function logoutUser(): void {
  clearSessionInternal('logged_out');
}

/**
 * Update authenticated user's profile and branding settings.
 * Guaranteed isolation & privilege protection:
 * - Only updates the currently authenticated user.
 * - Strips immutable/sensitive fields (id, email, role, createdAt) so callers cannot escalate privileges.
 */
export function updateUserProfile(updates: Partial<UserProfile>): { success: boolean; user?: UserProfile; error?: string } {
  if (typeof window === 'undefined') return { success: false, error: 'Environment unavailable' };
  const validated = validateActiveSessionAndProfile();
  if (!validated) {
    return { success: false, error: 'कृपया पहले लॉगिन करें (Authentication required)' };
  }

  const { user: current, role: verifiedRole, session } = validated;

  try {
    // Strip security-critical fields (id, email, role, createdAt) to prevent privilege escalation or account takeover
    const {
      id: _ignoreId,
      email: _ignoreEmail,
      role: _ignoreRole,
      createdAt: _ignoreCreatedAt,
      branding: incomingBranding,
      ...safeUpdates
    } = updates;

    const updated: UserProfile = {
      ...current,
      ...safeUpdates,
      id: current.id,
      email: current.email,
      role: verifiedRole === 'admin' ? 'admin' : 'user',
      createdAt: current.createdAt,
      branding: {
        ...current.branding,
        ...(incomingBranding || {})
      },
      updatedAt: new Date().toISOString()
    };

    const updatedMac = computeProfileIntegrityMac(updated, verifiedRole);
    inMemoryProfileMacs.set(current.id, updatedMac);

    // Keep current session expiry while updating profile integrity MAC
    const unsignedSession = {
      sessionId: session.sessionId,
      userId: current.id,
      issuedAt: session.issuedAt,
      expiresAt: session.expiresAt,
      profileIntegrityMac: updatedMac
    };
    const updatedSig = computeSessionSignature(unsignedSession);
    inMemorySession = { ...unsignedSession, signature: updatedSig };

    localStorage.setItem(`${STORAGE_KEY_PREFIX}${current.id}`, JSON.stringify(updated));
    localStorage.setItem(SIGNED_SESSION_TOKEN_KEY, JSON.stringify(inMemorySession));
    return { success: true, user: updated };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Update failed' };
  }
}

/**
 * Retrieve saved posters isolated to the active user.
 * Prevents one user from reading another user's poster records.
 */
export function getUserPosters(userId: string): SavedPosterRecord[] {
  if (typeof window === 'undefined') return [];
  const active = getActiveUser();
  if (!active || active.id !== userId) {
    return [];
  }
  try {
    const raw = localStorage.getItem(`${POSTER_HISTORY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedPosterRecord[];
    return Array.isArray(parsed) ? parsed.filter(p => p.userId === active.id) : [];
  } catch {
    return [];
  }
}

/**
 * Save a newly created poster record to active user's isolated history
 */
export function savePosterToHistory(poster: Omit<SavedPosterRecord, 'id' | 'createdAt'>): SavedPosterRecord {
  const active = getActiveUser();
  const effectiveUserId = active ? active.id : poster.userId;

  const newRecord: SavedPosterRecord = {
    ...poster,
    userId: effectiveUserId,
    id: `post_${Date.now()}_${generateRandomHex(3)}`,
    createdAt: new Date().toISOString()
  };

  if (typeof window !== 'undefined' && active && active.id === poster.userId) {
    try {
      const existing = getUserPosters(active.id);
      const updated = [newRecord, ...existing].slice(0, 50); // Keep last 50
      localStorage.setItem(`${POSTER_HISTORY_PREFIX}${active.id}`, JSON.stringify(updated));
    } catch {
      // Storage quota or error
    }
  }

  return newRecord;
}

/**
 * Delete a poster record from active user's isolated history
 */
export function deletePosterFromHistory(userId: string, posterId: string): void {
  if (typeof window === 'undefined') return;
  const active = getActiveUser();
  if (!active || active.id !== userId) return;
  try {
    const existing = getUserPosters(active.id);
    const updated = existing.filter(p => p.id !== posterId);
    localStorage.setItem(`${POSTER_HISTORY_PREFIX}${active.id}`, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}

export const OFFICIAL_LOGO_STORAGE_KEY = 'jyotish_official_brand_logo';
export const DEFAULT_OFFICIAL_LOGO_URL = '/assets/aistudio/IMG_20261019_200609_b2560f1b.png';

/**
 * Get the current active official application brand logo URL (or base64)
 */
export const OFFICIAL_APP_NAME_HI = 'ज्योतिषाचार्य गणेश बहुगुणा' as const;

/** Immutable application identity. User profile/PDF branding remains independent. */
export function getOfficialAppLogo(): string {
  return DEFAULT_OFFICIAL_LOGO_URL;
}

/** Disabled for every account, including administrators. */
export function setOfficialAppLogo(_logoDataUrl: string): boolean {
  return false;
}

/** Disabled for every account, including administrators. */
export function resetOfficialAppLogo(): boolean {
  return false;
}

export function hasCustomOfficialLogo(): boolean {
  return false;
}
