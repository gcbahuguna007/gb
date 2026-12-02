import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  collectBackupEntries,
  isBackupEligibleKey,
  planLocalBackupRestore,
  restoreLocalBackupAtomically,
  validateBackupEntries
} from '../engine/backupStorageAdapter.ts';
import {
  buildPortableAppBackupZip,
  readZipArchive,
  inspectRestorableEntriesFromZip
} from '../engine/zipArchiveEngine.ts';
import { saveZipBackupToAndroidStorage, readSavedAndroidFileBytes } from '../engine/capacitorBridge.ts';

function storageFixture(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    key(index: number) { return Array.from(data.keys())[index] ?? null; },
    getItem(key: string) { return data.get(key) ?? null; },
    setItem(key: string, value: string) { data.set(key, value); },
    removeItem(key: string) { data.delete(key); },
    clear() { data.clear(); }
  };
}

const KUNDLI_KEY = 'jyotish_kundlis_v2_guest_local';
const kundli = (id: string, personName: string) => ({
  id, userId: 'guest_local', personName, birthDate: '1992-01-02', birthTime: '06:15'
});

test('Phase 78: allowlisted offline backup includes saved charts and non-auth profile/posters only', () => {
  const store = storageFixture({
    [KUNDLI_KEY]: JSON.stringify([kundli('1', 'गणेश')]),
    jyotish_user_guest_local: '{"name":"Ganesh"}',
    jyotish_posters_guest_local: '[]',
    jyotish_official_brand_logo: 'data:image/png;base64,AAAA',
    jyotish_settings_theme: 'night',
    jyotish_auth_cred_guest_local: 'HASH',
    jyotish_active_session_user_id: 'guest_local',
    jyotish_auth_session_v2: 'SECRET',
    unrelated_site_key: 'NOT-OURS'
  });
  const entries = collectBackupEntries(store);
  assert.deepEqual(Object.keys(entries).sort(), [
    KUNDLI_KEY, 'jyotish_official_brand_logo', 'jyotish_posters_guest_local',
    'jyotish_settings_theme', 'jyotish_user_guest_local'
  ].sort());
  assert.equal(isBackupEligibleKey('jyotish_user_api_token'), false);
  assert.equal(isBackupEligibleKey('jyotish_auth_pwd_guest_local'), false);
  assert.throws(() => validateBackupEntries({'jyotish_auth_session_v2':'x'}), /असुरक्षित/);
});

test('Phase 78: safe import merges new chart IDs without replacing existing chart data or settings', () => {
  const old = kundli('1', 'पुराना नाम');
  const store = storageFixture({
    [KUNDLI_KEY]: JSON.stringify([old]),
    jyotish_settings_theme: 'night'
  });
  const incoming = {
    [KUNDLI_KEY]: JSON.stringify([kundli('1', 'बैकअप वाला नाम'), kundli('2', 'नया जातक')]),
    jyotish_settings_theme: 'light',
    jyotish_birth_custom_field: 'new'
  };
  const plan = planLocalBackupRestore(store, incoming);
  assert.equal(plan.addedKundlis, 1);
  assert.equal(plan.conflictedKundlis, 1);
  assert.equal(plan.preservedKeys, 1);
  assert.equal(plan.newKeys, 1);
  const count = restoreLocalBackupAtomically(store, incoming, 'merge');
  assert.equal(count, 2);
  assert.deepEqual(JSON.parse(store.getItem(KUNDLI_KEY)!), [old, kundli('2', 'नया जातक')]);
  assert.equal(store.getItem('jyotish_settings_theme'), 'night');
  assert.equal(store.getItem('jyotish_birth_custom_field'), 'new');
  assert.equal(restoreLocalBackupAtomically(store, incoming, 'merge'), 0, 'repeat import must not duplicate records');
});

test('Phase 78: full-replace stays opt-in and does not delete unrelated local data', () => {
  const store = storageFixture({jyotish_settings_theme:'night', unrelated:'untouched'});
  const entries = {jyotish_settings_theme:'light'};
  assert.equal(planLocalBackupRestore(store, entries).preservedKeys, 1);
  assert.equal(restoreLocalBackupAtomically(store, entries, 'replace'), 1);
  assert.equal(store.getItem('jyotish_settings_theme'), 'light');
  assert.equal(store.getItem('unrelated'), 'untouched');
});

test('Phase 78: a partial quota/storage failure rolls back writes and preserves previous data', () => {
  const store = storageFixture({jyotish_settings_theme:'night'});
  const originalSet = store.setItem.bind(store);
  let attempts = 0;
  store.setItem = (key: string, value: string) => {
    originalSet(key, value);
    attempts++;
    if (attempts === 2) throw new Error('quota unavailable after write');
  };
  assert.throws(() => restoreLocalBackupAtomically(store, {
    jyotish_settings_theme:'light', jyotish_birth_custom_field:'new'
  }, 'replace'), /रिस्टोर असफल/);
  assert.equal(store.getItem('jyotish_settings_theme'), 'night');
  assert.equal(store.getItem('jyotish_birth_custom_field'), null);
});

test('Phase 188: encrypted ZIP contains no plain personal Kundli data, decrypts offline, bad passphrase fails', async () => {
  const secretName = 'जन्मजातक-विशिष्ट-निजी-नाम-9302';
  const store = storageFixture({[KUNDLI_KEY]: JSON.stringify([kundli('secret', secretName)])});
  const {zipBytes, fileName} = await buildPortableAppBackupZip(store, 'Ganesh!Secure2026');
  const archive = await readZipArchive(zipBytes, fileName);
  const paths = archive.entries.map(e => e.fileName);
  assert.deepEqual(paths.sort(), ['manifest.json','encrypted-backup.json','README-RESTORE.txt'].sort());
  assert.equal(new TextDecoder().decode(zipBytes).includes(secretName), false);
  assert.equal(await inspectRestorableEntriesFromZip(archive), null);
  await assert.rejects(() => inspectRestorableEntriesFromZip(archive, 'Wrong!Secure2026'));
  const restored = await inspectRestorableEntriesFromZip(archive, 'Ganesh!Secure2026');
  assert.ok(restored);
  assert.equal(restored.entries[KUNDLI_KEY], store.getItem(KUNDLI_KEY));
});

test('Phase 78: older unencrypted ZIP and plain backup imports remain readable', async () => {
  const store = storageFixture({[KUNDLI_KEY]: JSON.stringify([kundli('a', 'पुराना बैकअप')])});
  const {zipBytes} = await buildPortableAppBackupZip(store);
  const archive = await readZipArchive(zipBytes);
  assert.equal(archive.entries.some(e => e.fileName === 'local-storage-backup.json'), true);
  const inspected = await inspectRestorableEntriesFromZip(archive);
  assert.equal(inspected?.entries[KUNDLI_KEY], store.getItem(KUNDLI_KEY));
});

test('Phase 78: portable ZIP can be persisted for Android native backup with byte-for-byte recovery', async () => {
  const original = Uint8Array.from([0x50,0x4b,0x03,0x04,0x00,0xff,0x42]);
  const result = await saveZipBackupToAndroidStorage(original, 'phase78-safe-backup.zip');
  assert.equal(result.saved, true);
  assert.equal(result.filename, 'phase78-safe-backup.zip');
  assert.deepEqual(await readSavedAndroidFileBytes(result.filename), original);
});

test('Phase 78: UI gates plaintext export, previews conflicts and syncs Android after import', () => {
  const ui = fs.readFileSync(path.resolve('src/components/BackupRestoreCenter.tsx'), 'utf8');
  const bridge = fs.readFileSync(path.resolve('src/engine/capacitorBridge.ts'), 'utf8');
  assert.match(ui, /backup-allow-plain-zip-checkbox/);
  assert.match(ui, /backup-restore-policy/);
  assert.match(ui, /planLocalBackupRestore\(localStorage, preview.entries, restoreMode\)/);
  assert.match(ui, /syncCriticalStorageToNativePreferences\(\{throwOnFailure: true\}\)/);
  assert.match(ui, /saveZipBackupToAndroidStorage\(zipBytes, fileName\)/);
  assert.match(bridge, /if \(options.throwOnFailure\) throw error/);
});
