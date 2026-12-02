import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import {
  collectBackupEntries, planLocalBackupRestore, restoreLocalBackupAtomically,
  exportEncryptedLocalBackup, inspectEncryptedLocalBackup
} from '../engine/backupStorageAdapter.ts';
import { selectClientBackupRestoreEntries, assertClientBackupRestoreScope } from '../engine/clientBackupScope.ts';
import { restoreZipEntriesToStorage, readZipArchive, buildPortableAppBackupZip, inspectRestorableEntriesFromZip } from '../engine/zipArchiveEngine.ts';

if (!globalThis.crypto?.subtle) globalThis.crypto = webcrypto;

function memoryStorage(seed = {}) {
  const state = new Map(Object.entries(seed));
  return {
    get length() { return state.size; },
    key(i) { return [...state.keys()][i] ?? null; },
    getItem(k) { return state.get(k) ?? null; },
    setItem(k, v) { state.set(k, v); },
    removeItem(k) { state.delete(k); },
    clear() { state.clear(); }
  };
}
const KEY_A = 'jyotish_kundlis_v2_usr_account_a';
const KEY_B = 'jyotish_kundlis_v2_usr_account_b';
const CHART_A = { id: 'a-1', userId: 'usr_account_a', personName: 'व्यक्ति-A', birthDate: '1990-01-01', birthTime: '12:00' };
const CHART_B = { id: 'b-1', userId: 'usr_account_b', personName: 'व्यक्ति-B', birthDate: '1991-01-01', birthTime: '13:00' };
function multiAccountArchive() {
  return {
    [KEY_A]: JSON.stringify([CHART_A]),
    [KEY_B]: JSON.stringify([CHART_B]),
    jyotish_posters_usr_account_a: '["poster A"]',
    jyotish_posters_usr_account_b: '["poster B"]',
    jyotish_vaidik_sankalp_edit_v2_user_usr_account_a: '{"isEdited":true,"editedMantra":"A"}',
    jyotish_vaidik_sankalp_edit_v2_user_usr_account_b: '{"isEdited":true,"editedMantra":"B"}',
    jyotish_user_guest_local: '{"name":"guest"}',
    jyotish_settings_theme: 'dark'
  };
}
function selectRestore(archive, key, store, mode = 'merge') {
  const selected = selectClientBackupRestoreEntries(archive, key);
  assertClientBackupRestoreScope(selected.entries, key);
  const plan = planLocalBackupRestore(store, selected.entries, mode);
  const applied = restoreLocalBackupAtomically(store, selected.entries, mode);
  return {selected, plan, applied};
}

test('multi-account export retains both account Kundli sets and excludes authentication secrets', () => {
  const archive = collectBackupEntries(memoryStorage({
    ...multiAccountArchive(), jyotish_auth_session_v2: 'SECRET',
    jyotish_auth_cred_usr_account_a: 'HASH'
  }));
  assert.deepEqual(JSON.parse(archive[KEY_A]), [CHART_A]);
  assert.deepEqual(JSON.parse(archive[KEY_B]), [CHART_B]);
  assert.equal(archive.jyotish_auth_session_v2, undefined);
  assert.equal(archive.jyotish_auth_cred_usr_account_a, undefined);
});

test('restore on owner A imports A only and preserves existing B across Kundlis and private editor data', () => {
  const store = memoryStorage({
    [KEY_B]: '[{"id":"existing-private-B"}]',
    jyotish_posters_usr_account_b: '["private-current-B"]',
    jyotish_vaidik_sankalp_edit_v2_user_usr_account_b: '{"isEdited":true,"editedMantra":"UNCHANGED"}'
  });
  const {selected, plan} = selectRestore(multiAccountArchive(), KEY_A, store);
  assert.equal(selected.ownerKundliKeys, 1);
  assert.equal(selected.otherAccountKundliKeys, 1);
  assert.equal(selected.excludedOtherAccountKeys, 4);
  assert.equal(plan.conflictedKundlis, 0);
  assert.deepEqual(JSON.parse(store.getItem(KEY_A)), [CHART_A]);
  assert.equal(store.getItem(KEY_B), '[{"id":"existing-private-B"}]');
  assert.equal(store.getItem('jyotish_posters_usr_account_b'), '["private-current-B"]');
  assert.equal(store.getItem('jyotish_vaidik_sankalp_edit_v2_user_usr_account_b'), '{"isEdited":true,"editedMantra":"UNCHANGED"}');
  assert.equal(store.getItem('jyotish_user_guest_local'), null);
  assert.equal(store.getItem('jyotish_settings_theme'), 'dark');
  assert.equal(store.getItem('jyotish_posters_usr_account_a'), '["poster A"]');
});

test('same portable archive can be restored later on original owner B, without touching A', () => {
  const archive = multiAccountArchive();
  const store = memoryStorage();
  selectRestore(archive, KEY_A, store);
  const ownerABytes = store.getItem(KEY_A);
  const b = selectRestore(archive, KEY_B, store);
  assert.equal(b.selected.excludedOtherAccountKeys, 4);
  assert.deepEqual(JSON.parse(store.getItem(KEY_B)), [CHART_B]);
  assert.equal(store.getItem(KEY_A), ownerABytes);
  assert.equal(selectRestore(archive, KEY_A, store).applied, 0);
  assert.equal(selectRestore(archive, KEY_B, store).applied, 0);
});

test('all owner-scoped prefixes are filtered, including guest-only preferences and edits', () => {
  const archive = multiAccountArchive();
  archive.jyotish_kundlis_v2_guest_local = JSON.stringify([{id:'g1',userId:'guest_local'}]);
  archive.jyotish_vaidik_sankalp_edit_v2_guest_local = '{"isEdited":true,"editedMantra":"guest"}';
  archive.jyotish_posters_guest_local = '["guest poster"]';
  const guest = selectClientBackupRestoreEntries(archive, 'jyotish_kundlis_v2_guest_local');
  assert.equal(guest.entries.jyotish_user_guest_local, archive.jyotish_user_guest_local);
  assert.equal(guest.entries.jyotish_posters_guest_local, archive.jyotish_posters_guest_local);
  assert.equal(guest.entries.jyotish_vaidik_sankalp_edit_v2_guest_local, archive.jyotish_vaidik_sankalp_edit_v2_guest_local);
  assert.equal(guest.entries[KEY_A], undefined);
  assert.equal(guest.entries[KEY_B], undefined);
});

test('other-owner-only archive is blocked rather than applying misleading shared settings', () => {
  assert.throws(() => selectClientBackupRestoreEntries({ [KEY_B]: JSON.stringify([CHART_B]), jyotish_settings_theme:'light' }, KEY_A), /वर्तमान खाते की कुंडली नहीं मिली/);
  const globalOnly = selectClientBackupRestoreEntries({jyotish_settings_theme:'light'}, KEY_A);
  assert.equal(globalOnly.entries.jyotish_settings_theme, 'light');
});

test('a chart inside the active key with a foreign owner is blocked before any write', () => {
  const entries = multiAccountArchive();
  entries[KEY_A] = JSON.stringify([{...CHART_A,userId:'usr_account_b'}]);
  const store = memoryStorage({jyotish_settings_theme:'before'});
  assert.throws(() => selectRestore(entries, KEY_A, store), /मालिक/);
  assert.equal(store.getItem(KEY_A), null);
  assert.equal(store.getItem('jyotish_settings_theme'), 'before');
});

test('duplicate chart IDs and corrupt JSON in the active owner key still fail closed', () => {
  const entries = multiAccountArchive();
  entries[KEY_A] = JSON.stringify([CHART_A,CHART_A]);
  assert.throws(() => selectClientBackupRestoreEntries(entries, KEY_A), /डुप्लिकेट/);
  entries[KEY_A] = '{broken';
  assert.throws(() => selectClientBackupRestoreEntries(entries, KEY_A), /JSON/);
});

test('foreign-owner malformed JSON cannot be interpreted as the active owner\'s records', () => {
  const entries = multiAccountArchive();
  entries[KEY_B] = '{broken';
  const selected = selectClientBackupRestoreEntries(entries, KEY_A);
  assert.deepEqual(JSON.parse(selected.entries[KEY_A]), [CHART_A]);
  assert.equal(selected.entries[KEY_B], undefined);
});

test('legacy unscoped records are excluded, but verified current-owner charts still restore', () => {
  const entries = {...multiAccountArchive(), jyotish_saved_kundlis: JSON.stringify([CHART_A])};
  const selection = selectClientBackupRestoreEntries(entries, KEY_A);
  assert.equal(selection.excludedLegacyKundliKeys, 1);
  assert.equal(selection.entries.jyotish_saved_kundlis, undefined);
  const store = memoryStorage({jyotish_saved_kundlis: 'original legacy records'});
  restoreLocalBackupAtomically(store, selection.entries, 'replace');
  assert.equal(store.getItem('jyotish_saved_kundlis'), 'original legacy records');
  assert.deepEqual(JSON.parse(store.getItem(KEY_A)), [CHART_A]);
});

test('legacy-only archive requires explicit ownership recovery', () => {
  assert.throws(() => selectClientBackupRestoreEntries({jyotish_saved_kundlis:'[]',jyotish_settings_theme:'dark'}, KEY_A), /पुरानी साझा/);
});

test('owner-specific editor data can be restored when owner has no Kundli key in multi-account backup', () => {
  const entries = {[KEY_B]:JSON.stringify([CHART_B]), jyotish_posters_usr_account_a:'["poster A"]'};
  const selected = selectClientBackupRestoreEntries(entries, KEY_A);
  assert.equal(selected.entries[KEY_B],undefined);
  assert.equal(selected.entries.jyotish_posters_usr_account_a,'["poster A"]');
});

test('missing and malformed authorized account identity fail closed', () => {
  for (const key of [undefined, null, '', 'jyotish_kundlis_v2_', 'jyotish_kundlis_v2_usr/a']) {
    assert.throws(() => selectClientBackupRestoreEntries(multiAccountArchive(), key), /सक्रिय/);
  }
});

test('unknown/credential keys and bad values are refused even inside excluded foreign-owner archive', () => {
  const archive = multiAccountArchive();
  assert.throws(() => selectClientBackupRestoreEntries({...archive, jyotish_auth_session_v2:'SECRET'}, KEY_A), /असुरक्षित/);
  assert.throws(() => selectClientBackupRestoreEntries({...archive, [KEY_B]: 123}, KEY_A), /असुरक्षित/);
  assert.throws(() => selectClientBackupRestoreEntries({...archive, unknown_foreign_key:'data'}, KEY_A), /असुरक्षित/);
});

test('replace mode updates only A and leaves B untouched', () => {
  const store = memoryStorage({
    [KEY_A]: JSON.stringify([{...CHART_A,personName:'oldA'}]),
    [KEY_B]: JSON.stringify([{...CHART_B,personName:'oldB'}])
  });
  selectRestore(multiAccountArchive(), KEY_A, store, 'replace');
  assert.deepEqual(JSON.parse(store.getItem(KEY_A)), [CHART_A]);
  assert.deepEqual(JSON.parse(store.getItem(KEY_B)), [{...CHART_B,personName:'oldB'}]);
});

test('a quota error rolls back selected A entries and never alters B entries', () => {
  const archive = multiAccountArchive();
  const store = memoryStorage({ [KEY_B]: JSON.stringify([CHART_B]), jyotish_settings_theme:'light' });
  const set = store.setItem.bind(store);
  let calls = 0;
  store.setItem = (k,v) => { set(k,v); calls++; if (calls === 2) throw new Error('quota'); };
  const selected = selectClientBackupRestoreEntries(archive, KEY_A);
  assert.throws(() => restoreLocalBackupAtomically(store, selected.entries, 'replace'), /रिस्टोर असफल/);
  assert.equal(store.getItem(KEY_A), null);
  assert.equal(store.getItem(KEY_B), JSON.stringify([CHART_B]));
  assert.equal(store.getItem('jyotish_settings_theme'), 'light');
});

test('secondary ZIP restore API rejects owner omission and handles mixed-owner entries safely', () => {
  const store = memoryStorage({[KEY_B]:'private-existing'});
  assert.throws(() => restoreZipEntriesToStorage(store, multiAccountArchive()), /सक्रिय/);
  const count = restoreZipEntriesToStorage(store, multiAccountArchive(), KEY_A);
  assert.ok(count > 0);
  assert.equal(store.getItem(KEY_B), 'private-existing');
  assert.deepEqual(JSON.parse(store.getItem(KEY_A)), [CHART_A]);
});

test('encrypted multi-account backup can decrypt and be restored separately under each owner', async () => {
  const seed = memoryStorage(multiAccountArchive());
  const envelope = await exportEncryptedLocalBackup(seed, 'MultiAccount!Archive2026');
  const inspected = await inspectEncryptedLocalBackup(envelope, 'MultiAccount!Archive2026');
  assert.ok(inspected.keys.includes(KEY_A) && inspected.keys.includes(KEY_B));
  const store = memoryStorage();
  const a = selectRestore(inspected.entries, KEY_A, store);
  assert.ok(a.applied > 0);
  assert.equal(store.getItem(KEY_B), null);
  const b = selectRestore(inspected.entries, KEY_B, store);
  assert.ok(b.applied > 0);
  assert.deepEqual(JSON.parse(store.getItem(KEY_A)), [CHART_A]);
  assert.deepEqual(JSON.parse(store.getItem(KEY_B)), [CHART_B]);
});

test('portable encrypted ZIP retains all owner keys, but restore helper writes only active owner', async () => {
  const {zipBytes,fileName} = await buildPortableAppBackupZip(memoryStorage(multiAccountArchive()), 'MultiAccount!Zip2026');
  const zip = await readZipArchive(zipBytes,fileName);
  const inspected = await inspectRestorableEntriesFromZip(zip,'MultiAccount!Zip2026');
  assert.ok(inspected.keys.includes(KEY_A) && inspected.keys.includes(KEY_B));
  const store = memoryStorage();
  restoreZipEntriesToStorage(store,inspected.entries,KEY_B);
  assert.equal(store.getItem(KEY_A),null);
  assert.deepEqual(JSON.parse(store.getItem(KEY_B)),[CHART_B]);
});

test('UI binds preview/commit to owner-scoped selection and refreshes identity at commit time', () => {
  const ui = readFileSync(new URL('../components/BackupRestoreCenter.tsx',import.meta.url),'utf8');
  assert.equal(ui.match(/selectClientBackupRestoreEntries\(preview\.entries, authorizedKey\)/g)?.length,2);
  assert.equal(ui.match(/assertClientBackupRestoreScope\(selection\.entries, authorizedKey\)/g)?.length,2);
  assert.match(ui,/authorizedKey !== restoreSafety\.authorizedKey/);
  assert.match(ui,/backup-multi-account-scope-preview/);
  assert.match(ui,/restoreLocalBackupAtomically\(localStorage, selection\.entries, restoreMode\)/);
  assert.doesNotMatch(ui,/restoreLocalBackupAtomically\(localStorage, preview\.entries, restoreMode\)/);
});
