/** Offline AES-GCM encrypted backups. V2 uses a strong passphrase; V1 remains restore-only. */
export type BackupPayload = { version: 1; createdAt: string; data: Record<string, unknown> };
export type EncryptedBackup =
  | { format: 'jyotish-aes-gcm'; version: 1; iterations: 250000; salt: string; iv: string; ciphertext: string }
  | { format: 'jyotish-aes-gcm'; version: 2; iterations: 600000; salt: string; iv: string; ciphertext: string };

export const BACKUP_PASSWORD_LENGTH = 12;
const BACKUP_V2_ITERATIONS = 600000;
const BACKUP_V1_ITERATIONS = 250000;

/** New backups require a passphrase. A legacy four-digit PIN is allowed only for reading V1. */
export function isValidBackupPassword(password: string): boolean {
  const candidate = typeof password === 'string' ? password.trim() : '';
  return candidate.length >= BACKUP_PASSWORD_LENGTH && candidate.length <= 128 && !/^\d+$/.test(candidate);
}

export function isLegacyBackupPin(password: string): boolean {
  return typeof password === 'string' && /^\d{4}$/.test(password.trim());
}

const enc = new TextEncoder();
const dec = new TextDecoder();
function b64(bytes: Uint8Array): string { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function unb64(s: string): Uint8Array { const raw = atob(s); return Uint8Array.from(raw, c => c.charCodeAt(0)); }

async function key(password: string, salt: Uint8Array, iterations: number) {
  const cleaned = typeof password === 'string' ? password.trim() : '';
  const valid = iterations === BACKUP_V1_ITERATIONS ? isLegacyBackupPin(cleaned) : isValidBackupPassword(cleaned);
  if (!valid) throw new Error(iterations === BACKUP_V1_ITERATIONS
    ? 'पुराने बैकअप के लिए सही 4-अंकों का PIN दर्ज करें'
    : 'नए बैकअप के लिए कम से कम 12 अक्षरों का सुरक्षित पासफ़्रेज़ दर्ज करें (केवल अंक नहीं)');
  if (!globalThis.crypto?.subtle) throw new Error('इस डिवाइस में सुरक्षित एन्क्रिप्शन उपलब्ध नहीं');
  const material = await crypto.subtle.importKey('raw', enc.encode(cleaned), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function createEncryptedBackup(data: Record<string, unknown>, password: string): Promise<EncryptedBackup> {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('इस डिवाइस में सुरक्षित एन्क्रिप्शन उपलब्ध नहीं');
  if (!isValidBackupPassword(password)) throw new Error('नए बैकअप के लिए कम से कम 12 अक्षरों का सुरक्षित पासफ़्रेज़ दर्ज करें (केवल अंक नहीं)');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload: BackupPayload = { version: 1, createdAt: new Date().toISOString(), data };
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    await key(password, salt, BACKUP_V2_ITERATIONS), enc.encode(JSON.stringify(payload))
  );
  return {
    format: 'jyotish-aes-gcm', version: 2, iterations: BACKUP_V2_ITERATIONS,
    salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(encrypted))
  };
}

export async function readEncryptedBackup(envelope: EncryptedBackup, password: string): Promise<BackupPayload> {
  if (!envelope || envelope.format !== 'jyotish-aes-gcm' ||
    !((envelope.version === 1 && envelope.iterations === BACKUP_V1_ITERATIONS) ||
      (envelope.version === 2 && envelope.iterations === BACKUP_V2_ITERATIONS))) {
    throw new Error('असमर्थित बैकअप प्रारूप');
  }
  if (typeof envelope.salt !== 'string' || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string') {
    throw new Error('बैकअप डेटा अमान्य');
  }
  const salt = unb64(envelope.salt);
  const iv = unb64(envelope.iv);
  const bytes = unb64(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || bytes.length > 50_000_000 || bytes.length < 16) {
    throw new Error('बैकअप डेटा अमान्य');
  }
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    await key(password, salt, envelope.iterations), bytes as BufferSource
  );
  const payload = JSON.parse(dec.decode(clear)) as BackupPayload;
  if (payload.version !== 1 || !payload.data || typeof payload.data !== 'object' ||
    Array.isArray(payload.data) || !Number.isFinite(Date.parse(payload.createdAt))) {
    throw new Error('बैकअप की संरचना अमान्य');
  }
  return payload;
}

/** Caller must validate the target storage schema and confirm before replacing any existing records. */
export function previewRestore(payload: BackupPayload) {
  return { version: payload.version, createdAt: payload.createdAt, keys: Object.keys(payload.data) };
}
