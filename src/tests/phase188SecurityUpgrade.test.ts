import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEncryptedBackup, readEncryptedBackup, isValidBackupPassword,
  isLegacyBackupPin, type EncryptedBackup
} from '../engine/secureBackupEngine.ts';
import { collectBackupEntries, isBackupEligibleKey } from '../engine/backupStorageAdapter.ts';
import { buildPortableAppBackupZip } from '../engine/zipArchiveEngine.ts';
import {
  registerUser, registerUserSecure, loginUserSecure, logoutUser,
  verifyPasswordCredentialSecure, type PasswordCredentialRecord
} from '../engine/authSystem.ts';

const ENCODE = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

function storageFixture(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); },
    clear() { data.clear(); }
  };
}

test('Phase 188: new AES-GCM backup requires strong passphrase and rejects modified KDF cost', async () => {
  assert.equal(isValidBackupPassword('1234'), false);
  assert.equal(isValidBackupPassword('A-Strong-Phrase#2026'), true);
  assert.equal(isLegacyBackupPin('1234'), true);
  const password = 'A-Strong-Phrase#2026';
  const saved = await createEncryptedBackup({ jyotish_kundli_guest: 'private' }, password);
  assert.equal(saved.version, 2);
  assert.equal(saved.iterations, 600000);
  assert.equal((await readEncryptedBackup(saved, password)).data.jyotish_kundli_guest, 'private');
  await assert.rejects(() => readEncryptedBackup(saved, 'Wrong-Strong-Phrase#2026'));
  await assert.rejects(() => readEncryptedBackup({ ...saved, iterations: 1 } as EncryptedBackup, password), /असमर्थित/);
  await assert.rejects(() => createEncryptedBackup({}, '1234'), /12 अक्षरों/);
});

test('Phase 188: old V1 encrypted backups remain readable with their original four-digit PIN', async () => {
  // Independent legacy fixture generation; no V1 backup-writing API is exposed.
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', ENCODE.encode('1234'), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({
    name: 'PBKDF2', salt: salt as BufferSource, iterations: 250000, hash: 'SHA-256'
  }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = { version: 1, createdAt: '2026-11-01T12:00:00.000Z', data: { jyotish_settings_theme: 'dark' } };
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ENCODE.encode(JSON.stringify(data)));
  const legacy: EncryptedBackup = {
    format: 'jyotish-aes-gcm', version: 1, iterations: 250000,
    salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(encrypted))
  };
  assert.deepEqual(await readEncryptedBackup(legacy, '1234'), data);
  await assert.rejects(() => readEncryptedBackup(legacy, '5678'));
});

test('Phase 188: brand watermark settings are included without exporting auth secrets', () => {
  const store = storageFixture({
    jyotish_brand_watermark_v1: '{"pageEnabled":true}',
    jyotish_auth_cred_123: 'PRIVATE',
    jyotish_settings_theme: 'light'
  });
  assert.equal(isBackupEligibleKey('jyotish_brand_watermark_v1'), true);
  assert.deepEqual(Object.keys(collectBackupEntries(store)).sort(),
    ['jyotish_brand_watermark_v1', 'jyotish_settings_theme'].sort());
});

test('Phase 188: bad ZIP encryption password fails closed instead of creating plain ZIP', async () => {
  const store = storageFixture({ jyotish_kundli_guest: 'sensitive chart' });
  await assert.rejects(() => buildPortableAppBackupZip(store, '1234'), /12 अक्षरों/);
});

test('Phase 188: new signups use async 600k credential and login remains offline', async () => {
  (globalThis as unknown as { window: typeof globalThis }).window = globalThis;
  (globalThis as unknown as { localStorage: Storage }).localStorage = storageFixture();
  const password = 'Vedic#Secure!2026';
  assert.equal((await registerUserSecure({ loginName: 'Weak', email: 'short188@example.com', password: '123456' })).success, false);
  const registered = await registerUserSecure({ loginName: 'Ganesh', email: 'phase188new@example.com', password });
  assert.equal(registered.success, true);
  const record = JSON.parse(localStorage.getItem(`jyotish_auth_cred_${registered.user!.id}`)!) as PasswordCredentialRecord;
  assert.equal(record.algorithm, 'PBKDF2-HMAC-SHA256-v2');
  assert.equal(record.iterations, 600000);
  assert.equal(await verifyPasswordCredentialSecure(password, record), true);
  assert.equal(await verifyPasswordCredentialSecure('not-the-password', record), false);
  assert.equal(localStorage.getItem(`jyotish_auth_pwd_${registered.user!.id}`), null);
  logoutUser();
  assert.equal((await loginUserSecure('phase188new@example.com', password)).success, true);
});

test('Phase 188: legacy accounts are upgraded on successful login without losing profiles', async () => {
  (globalThis as unknown as { window: typeof globalThis }).window = globalThis;
  (globalThis as unknown as { localStorage: Storage }).localStorage = storageFixture();
  const password = 'Legacy-User!2026';
  const registered = registerUser({ loginName: 'Legacy', email: 'legacy188@example.com', password });
  assert.equal(registered.success, true);
  const credentialKey = `jyotish_auth_cred_${registered.user!.id}`;
  assert.equal((JSON.parse(localStorage.getItem(credentialKey)!) as PasswordCredentialRecord).iterations, 1000);
  logoutUser();
  assert.equal((await loginUserSecure('legacy188@example.com', 'wrong')).success, false);
  const loggedIn = await loginUserSecure('legacy188@example.com', password);
  assert.equal(loggedIn.success, true);
  assert.equal(loggedIn.user?.id, registered.user?.id);
  const upgraded = JSON.parse(localStorage.getItem(credentialKey)!) as PasswordCredentialRecord;
  assert.equal(upgraded.iterations, 600000);
  assert.equal(upgraded.algorithm, 'PBKDF2-HMAC-SHA256-v2');
  logoutUser();
  assert.equal((await loginUserSecure('legacy188@example.com', password)).success, true);
});
