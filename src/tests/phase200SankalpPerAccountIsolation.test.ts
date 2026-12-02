import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEGACY_SANKALP_EDIT_KEY,
  getSankalpEditStorageKey,
  hasLegacySankalpEdit,
  loadLegacySankalpEdit,
  loadSankalpEdit,
  saveSankalpEdit
} from '../engine/sankalpEditStorage.ts';
import { collectBackupEntries, isAdditionalDurableBackupKey, isBackupEligibleKey } from '../engine/backupStorageAdapter.ts';

function makeStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string): string | null => entries.get(key) ?? null,
    setItem: (key: string, value: string): void => { entries.set(key, value); },
    get length() { return entries.size; },
    key: (index: number): string | null => [...entries.keys()][index] ?? null
  };
}

test('Phase200: authenticated accounts and guests receive distinct validated local keys', () => {
  const userA = getSankalpEditStorageKey('usr_123_abc');
  const userB = getSankalpEditStorageKey('usr_456_def');
  const guest = getSankalpEditStorageKey(null);
  assert.ok(userA && userB && guest);
  assert.notEqual(userA, userB);
  assert.notEqual(userA, guest);
  assert.notEqual(userB, guest);
  assert.equal(getSankalpEditStorageKey(''), null);
  assert.equal(getSankalpEditStorageKey('bad/account'), null);
  assert.equal(getSankalpEditStorageKey('x'.repeat(97)), null);
});

test('Phase200: one account or guest cannot automatically read another saved Sankalp', () => {
  const storage = makeStorage();
  const userA = getSankalpEditStorageKey('usr_123_abc');
  const userB = getSankalpEditStorageKey('usr_456_def');
  const guest = getSankalpEditStorageKey(null);
  assert.equal(saveSankalpEdit(storage, userA, { isEdited: true, editedMantra: 'गोपनीय मंत्र A' }), true);
  assert.deepEqual(loadSankalpEdit(storage, userA)?.editedMantra, 'गोपनीय मंत्र A');
  assert.equal(loadSankalpEdit(storage, userB), null);
  assert.equal(loadSankalpEdit(storage, guest), null);
  assert.equal(saveSankalpEdit(storage, userB, { isEdited: true, editedMantra: 'मंत्र B' }), true);
  assert.equal(loadSankalpEdit(storage, userA)?.editedMantra, 'गोपनीय मंत्र A');
  assert.equal(loadSankalpEdit(storage, userB)?.editedMantra, 'मंत्र B');
  assert.equal(saveSankalpEdit(storage, null, { isEdited: true, editedMantra: 'गलत' }), false);
});

test('Phase200: shared legacy data stays untouched and cannot silently appear in ANY scope', () => {
  const storage = makeStorage();
  const legacy = JSON.stringify({ isEdited: true, editedMantra: 'पुराना व्यक्तिगत मंत्र', selectedTime: '12:34' });
  storage.setItem(LEGACY_SANKALP_EDIT_KEY, legacy);
  assert.equal(hasLegacySankalpEdit(storage), true);
  assert.equal(loadSankalpEdit(storage, getSankalpEditStorageKey(null)), null);
  assert.equal(loadSankalpEdit(storage, getSankalpEditStorageKey('usr_test')), null);
  assert.equal(loadLegacySankalpEdit(storage)?.editedMantra, 'पुराना व्यक्तिगत मंत्र');
  saveSankalpEdit(storage, getSankalpEditStorageKey('usr_test'), { isEdited: true, editedMantra: 'नया मंत्र' });
  assert.equal(storage.getItem(LEGACY_SANKALP_EDIT_KEY), legacy);
});

test('Phase200: corrupted, oversized or unavailable local data fails closed', () => {
  const storage = makeStorage();
  const key = getSankalpEditStorageKey('usr_test');
  assert.ok(key);
  storage.setItem(key, '{bad-json');
  assert.equal(loadSankalpEdit(storage, key), null);
  storage.setItem(key, JSON.stringify({ isEdited: true, editedMantra: 'x'.repeat(100_001) }));
  assert.equal(loadSankalpEdit(storage, key), null);
  assert.equal(loadSankalpEdit(null, key), null);
  assert.equal(loadSankalpEdit(storage, LEGACY_SANKALP_EDIT_KEY), null);
  assert.equal(hasLegacySankalpEdit(null), false);
});

test('Phase200: both legacy and account-scoped edits are included in encrypted and native backup', () => {
  const storage = makeStorage();
  const accountKey = getSankalpEditStorageKey('usr_123_abc')!;
  const guestKey = getSankalpEditStorageKey(null)!;
  for (const key of [LEGACY_SANKALP_EDIT_KEY, accountKey, guestKey]) {
    assert.equal(isBackupEligibleKey(key), true, key);
    assert.equal(isAdditionalDurableBackupKey(key), true, key);
    storage.setItem(key, '{}');
  }
  const entries = collectBackupEntries(storage);
  assert.equal(Object.keys(entries).length, 3);
  assert.equal(isBackupEligibleKey('jyotish_vaidik_sankalp_edit_v2_user_bad/session'), false);
});

test('Phase200: React screen remounts on account switch and guards in-memory edits', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const viewer = readFileSync(new URL('../components/SankalpViewer.tsx', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(app, /<SankalpViewer key=\{currentUser\?\.id \?\? 'guest_local'\}/);
  assert.match(viewer, /if \(loadedEditKey !== currentEditKey\) return null;/);
  assert.match(viewer, /if \(loadedEditKey !== currentEditKey\) return;/);
  assert.match(viewer, /getActiveUser\(\)\?\.id/);
  assert.match(viewer, /data-testid="sankalp-recover-legacy-edit"/);
  assert.match(viewer, /window\.confirm\(/);
  assert.match(gradle, /versionCode (?:2[1-9]|[3-9][0-9])/);
  assert.match(gradle, /versionName "1\.(?:2[0-9]|[3-9][0-9])\.0"/);
});
