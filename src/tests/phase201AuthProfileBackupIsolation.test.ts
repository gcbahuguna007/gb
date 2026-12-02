import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  collectBackupEntries,
  inspectEncryptedLocalBackup,
  isBackupEligibleKey,
  planLocalBackupRestore,
  sanitizeLegacyBackupProfiles,
  validateBackupEntries
} from '../engine/backupStorageAdapter.ts';
import { createEncryptedBackup } from '../engine/secureBackupEngine.ts';

function storageFixture(initial: Record<string, string>) {
  const rows = new Map(Object.entries(initial));
  return {
    get length() { return rows.size; },
    key(index: number): string | null { return [...rows.keys()][index] ?? null; },
    getItem(key: string): string | null { return rows.get(key) ?? null; }
  };
}

const PROFILE = 'jyotish_user_usr_1790991234_a1b2c3d4';
const GUEST_LEGACY_PREFERENCES = 'jyotish_user_guest_local';
const KUNDLI = 'jyotish_kundlis_v2_usr_1790991234_a1b2c3d4';

test('Phase201: registered login profiles cannot enter new portable backup exports', () => {
  const profileData = JSON.stringify({ id:'usr_1790991234_a1b2c3d4', email:'private@example.test', phone:'SECRET' });
  const entries = collectBackupEntries(storageFixture({
    [PROFILE]: profileData,
    [GUEST_LEGACY_PREFERENCES]: JSON.stringify({ name:'legacy guest preference' }),
    [KUNDLI]: '[{"id":"chart-1"}]',
    jyotish_auth_cred_usr_1790991234_a1b2c3d4: 'PBKDF2_HASH',
    jyotish_settings_theme: 'dark'
  }));
  assert.equal(entries[PROFILE], undefined);
  assert.equal(entries.jyotish_auth_cred_usr_1790991234_a1b2c3d4, undefined);
  assert.equal(entries[GUEST_LEGACY_PREFERENCES] !== undefined, true);
  assert.equal(entries[KUNDLI], '[{"id":"chart-1"}]');
  assert.equal(entries.jyotish_settings_theme, 'dark');
  assert.equal(isBackupEligibleKey(PROFILE), false);
  assert.equal(isBackupEligibleKey('jyotish_user_usr_ganesh_demo_001'), false);
  assert.equal(isBackupEligibleKey('jyotish_user_123'), false);
  assert.equal(isBackupEligibleKey(GUEST_LEGACY_PREFERENCES), true);
});

test('Phase201: importing a legacy backup strips account profiles but preserves charts/settings', () => {
  const legacy = {
    [PROFILE]: JSON.stringify({ email:'old@example.test', role:'admin' }),
    [GUEST_LEGACY_PREFERENCES]: '{"name":"old guest"}',
    [KUNDLI]: '[{"id":"chart-1"}]',
    jyotish_settings_theme: 'light'
  };
  const cleaned = sanitizeLegacyBackupProfiles(legacy);
  assert.equal(cleaned[PROFILE], undefined);
  assert.equal(cleaned[KUNDLI], legacy[KUNDLI]);
  assert.equal(cleaned[GUEST_LEGACY_PREFERENCES], legacy[GUEST_LEGACY_PREFERENCES]);
  assert.equal(cleaned.jyotish_settings_theme, 'light');
  assert.deepEqual(Object.keys(legacy).length, 4, 'original legacy archive remains untouched');
  assert.throws(() => validateBackupEntries(legacy), /असुरक्षित/);
  const plan = planLocalBackupRestore(storageFixture({}), cleaned);
  assert.equal(plan.writes[PROFILE], undefined);
  assert.equal(plan.writes[KUNDLI], legacy[KUNDLI]);
});

test('Phase201: old encrypted backups still decrypt without restoring profiles', async () => {
  const password = 'SecureArchive!2026';
  const previous = {
    [PROFILE]: '{"email":"private@example.test","role":"admin"}',
    jyotish_settings_theme: 'saffron',
    [KUNDLI]: '[{"id":"existing"}]'
  };
  const envelope = await createEncryptedBackup(previous, password);
  const inspected = await inspectEncryptedLocalBackup(envelope, password);
  assert.equal(inspected.entries[PROFILE], undefined);
  assert.equal(inspected.entries[KUNDLI], previous[KUNDLI]);
  assert.equal(inspected.entries.jyotish_settings_theme, 'saffron');
  assert.equal(inspected.keys.includes(PROFILE), false);
});

test('Phase201: credentials, sessions, unknown keys and malformed payloads still fail closed', () => {
  assert.throws(() => sanitizeLegacyBackupProfiles({
    [PROFILE]: '{"role":"admin"}',
    jyotish_auth_session_v2: 'FORGED_SESSION'
  }), /असुरक्षित/);
  assert.throws(() => sanitizeLegacyBackupProfiles({ [PROFILE]: '{}', unrelated_site: 'x' }), /असुरक्षित/);
  assert.throws(() => sanitizeLegacyBackupProfiles({ [KUNDLI]: 42 as unknown as string }), /असुरक्षित/);
  assert.throws(() => sanitizeLegacyBackupProfiles([] as unknown as Record<string,string>), /अमान्य/);
  assert.equal(isBackupEligibleKey('jyotish_user_api_token'), false);
});

test('Phase201: file-upload JSON path also sanitizes legacy profiles before preview', () => {
  const ui = readFileSync(new URL('../components/BackupRestoreCenter.tsx', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(ui, /const rawEntries = sanitizeLegacyBackupProfiles\(/);
  assert.match(ui, /setPreview\(\{/);
  assert.match(ui, /data-testid="backup-auth-profile-safety-notice"/);
  assert.match(gradle, /versionCode (?:2[2-9]|[3-9][0-9])/);
  assert.match(gradle, /versionName "1\.(?:2[1-9]|[3-9][0-9])\.0"/);
});
