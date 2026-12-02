import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { registerUser, logoutUser } from '../engine/authSystem.ts';
import {
  deleteKundliRecord,
  getKundliStorageKeyForUser,
  getSavedKundlis,
  inspectActiveKundliStorageSafety,
  saveKundliRecord,
  syncSavedKundlisWithIndexedDb
} from '../engine/kundliStorageEngine.ts';

const rows = new Map<string, string>();
let scopedReadFails = false;
const storage: Storage = {
  get length() { return rows.size; },
  key(index: number) { return [...rows.keys()][index] ?? null; },
  getItem(key: string) {
    if (scopedReadFails && key.startsWith('jyotish_kundlis_v2_')) throw new Error('WEBVIEW_READ_FAILED');
    return rows.get(key) ?? null;
  },
  setItem(key: string, value: string) { rows.set(key, value); },
  removeItem(key: string) { rows.delete(key); },
  clear() { rows.clear(); }
};
Object.assign(globalThis, { window: globalThis, localStorage: storage });

function resetUser(email: string): string {
  logoutUser();
  rows.clear();
  scopedReadFails = false;
  const result = registerUser({ loginName:'Phase203 Test', email, password:'Phase203Password!2026' });
  assert.equal(result.success, true);
  assert.ok(result.user?.id);
  return result.user.id;
}

function validInput() {
  return {
    personName:'स्वामी का सुरक्षित जन्मपत्र',
    birthDate:'1989-03-12',
    birthTime:'13:45',
    city:OFFLINE_CITIES[0],
    ayanamsha:'Lahiri' as const
  };
}

test('Phase203: unreadable JSON can never be overwritten by a new saved Kundli', () => {
  const owner = resetUser('phase203-json@example.test');
  const key = getKundliStorageKeyForUser(owner);
  rows.set(key, '{truncated-customer-birth-data');
  assert.equal(inspectActiveKundliStorageSafety().canWrite, false);
  assert.equal(getSavedKundlis().length, 0);
  const result = saveKundliRecord(validInput());
  assert.equal(result.success, false);
  assert.match(result.error || '', /मूल डेटा सुरक्षित/);
  assert.equal(rows.get(key), '{truncated-customer-birth-data');
});

test('Phase203: malformed arrays and mixed-account records fail closed for both save and delete', () => {
  const owner = resetUser('phase203-mixed@example.test');
  const key = getKundliStorageKeyForUser(owner);
  for (const badRaw of ['null', '{}', '[null]', '[42]', '[{"userId":"usr_other","id":"private"}]']) {
    rows.set(key, badRaw);
    assert.equal(inspectActiveKundliStorageSafety().canWrite, false, badRaw);
    assert.equal(saveKundliRecord(validInput()).success, false, badRaw);
    assert.equal(deleteKundliRecord('private').success, false, badRaw);
    assert.equal(rows.get(key), badRaw, 'original bytes preserved');
  }
});

test('Phase203: a WebView storage read failure blocks writes without replacing data', () => {
  const owner = resetUser('phase203-read-error@example.test');
  const key = getKundliStorageKeyForUser(owner);
  const original = '[{"id":"historical"}]';
  rows.set(key, original);
  scopedReadFails = true;
  assert.equal(inspectActiveKundliStorageSafety().canWrite, false);
  assert.equal(saveKundliRecord(validInput()).success, false);
  scopedReadFails = false;
  assert.equal(rows.get(key), original);
});

test('Phase203: asynchronous offline IndexedDB restoration cannot overwrite damaged local charts', async () => {
  const owner = resetUser('phase203-idb@example.test');
  const key = getKundliStorageKeyForUser(owner);
  rows.set(key, '{corrupted-local-charts');
  const recovered = await syncSavedKundlisWithIndexedDb();
  assert.deepEqual(recovered, []);
  assert.equal(rows.get(key), '{corrupted-local-charts');
});

test('Phase203: valid collections are still fully editable and the owner scope remains enforced', () => {
  const owner = resetUser('phase203-valid@example.test');
  const key = getKundliStorageKeyForUser(owner);
  assert.equal(inspectActiveKundliStorageSafety().canWrite, true);
  const added = saveKundliRecord(validInput());
  assert.equal(added.success, true);
  assert.equal(getSavedKundlis().length, 1);
  assert.equal(inspectActiveKundliStorageSafety('usr_other').canWrite, false);
  const deleted = deleteKundliRecord(added.kundli!.id);
  assert.equal(deleted.success, true);
  assert.equal(JSON.parse(rows.get(key)!).length, 0);
});

test('Phase203: Kundli screen warns visibly and Android version continues forward', () => {
  const ui = readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(ui, /data-testid="kundli-scoped-storage-safety-warning"/);
  assert.match(ui, /data-testid="kundli-save-protection-error"/);
  assert.match(ui, /role="alert"/);
  assert.match(gradle, /versionCode (?:2[4-9]|[3-9][0-9])/);
  assert.match(gradle, /versionName "1\.(?:2[3-9]|[3-9][0-9])\.0"/);
});
