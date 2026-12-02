import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { registerUser, logoutUser, getActiveUser } from '../engine/authSystem.ts';
import {
  LEGACY_UNSCOPED_KUNDLI_KEY,
  getKundliStorageKeyForUser,
  countUnassignedLegacySavedKundlis,
  getSavedKundlis,
  recoverUnassignedLegacySavedKundlis
} from '../engine/kundliStorageEngine.ts';
import {
  clearAllTabSessions,
  getKundliSessionState,
  saveKundliSessionState,
  type KundliTabSessionState
} from '../engine/tabSessionStore.ts';

const data = new Map<string, string>();
let failScopedWrite = false;
const storage: Storage = {
  get length() { return data.size; },
  key(index: number) { return [...data.keys()][index] ?? null; },
  getItem(key: string) { return data.get(key) ?? null; },
  setItem(key: string, value: string) {
    if (failScopedWrite && key.startsWith('jyotish_kundlis_v2_')) throw new Error('QUOTA_EXCEEDED');
    data.set(key, value);
  },
  removeItem(key: string) { data.delete(key); },
  clear() { data.clear(); }
};
Object.assign(globalThis, { window: globalThis, localStorage: storage });

const makeLegacy = (name: string, userId?: string) => ({
  id: `legacy-${name}`,
  personName: name,
  birthDate: '1988-08-16',
  birthTime: '13:24',
  city: OFFLINE_CITIES[0],
  ayanamsha: 'Lahiri',
  ...(userId ? { userId } : {})
});

function createUser(email: string) {
  const registered = registerUser({ loginName: email, email, password:'Phase202Password!2026' });
  assert.equal(registered.success, true);
  assert.ok(registered.user?.id);
  return registered.user.id;
}

function resetAuth() {
  logoutUser();
  storage.clear();
  failScopedWrite = false;
  clearAllTabSessions();
}

test('Phase202: unknown-owner legacy charts are never auto-claimed by the first account', () => {
  resetAuth();
  const legacy = [makeLegacy('गोपनीय पुरानी कुंडली')];
  const original = JSON.stringify(legacy);
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, original);
  createUser('phase202-first@example.test');
  assert.equal(countUnassignedLegacySavedKundlis(), 1);
  assert.equal(getSavedKundlis().length, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), original);
  logoutUser();
  createUser('phase202-second@example.test');
  assert.equal(getSavedKundlis().length, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), original);
});

test('Phase202: explicit recovery adopts only unassigned charts for the confirmed account', () => {
  resetAuth();
  const owner = createUser('phase202-recover@example.test');
  const otherOwner = 'usr_different_owner';
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, JSON.stringify([
    makeLegacy('स्वामित्व अज्ञात'), makeLegacy('अन्य का रिकॉर्ड', otherOwner)
  ]));
  assert.equal(getSavedKundlis().length, 0);
  const recovered = recoverUnassignedLegacySavedKundlis();
  assert.equal(recovered.migratedCount, 1);
  assert.equal(getSavedKundlis().length, 1);
  assert.equal(getSavedKundlis()[0].userId, owner);
  assert.equal(countUnassignedLegacySavedKundlis(), 0);
  const remaining = JSON.parse(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY)!);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].userId, otherOwner);
  logoutUser();
  createUser('phase202-after@example.test');
  assert.equal(getSavedKundlis().length, 0);
});

test('Phase202: scoped-write failure never deletes legacy originals or reports a successful transfer', () => {
  resetAuth();
  const owner = createUser('phase202-quota@example.test');
  const original = JSON.stringify([makeLegacy('मेरा पुराना जन्मपत्र')]);
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, original);
  failScopedWrite = true;
  const blocked = recoverUnassignedLegacySavedKundlis();
  assert.equal(blocked.migratedCount, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), original);
  assert.equal(storage.getItem(getKundliStorageKeyForUser(owner)), null);
  failScopedWrite = false;
  assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount, 1);
  assert.equal(getSavedKundlis().length, 1);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), null);
});

test('Phase202: corrupted/unconvertible old data remains untouched instead of being deleted', () => {
  resetAuth();
  createUser('phase202-malformed@example.test');
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, '{broken-json');
  assert.equal(getSavedKundlis().length, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), '{broken-json');
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, '{"wrong":"shape"}');
  assert.equal(getSavedKundlis().length, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), '{"wrong":"shape"}');
});

test('Phase202: conflicting birth details under the same old ID are never silently discarded', () => {
  resetAuth();
  createUser('phase202-conflict@example.test');
  const first = makeLegacy('पुराना रिकॉर्ड');
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, JSON.stringify([first]));
  assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount, 1);
  const conflict = {...first, birthTime: '21:59'};
  const original = JSON.stringify([conflict]);
  storage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, original);
  assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount, 0);
  assert.equal(storage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), original);
  assert.equal(getSavedKundlis().length, 1);
});

test('Phase202: the in-memory Kundli session is isolated when login account changes', () => {
  resetAuth();
  const first = createUser('phase202-session-a@example.test');
  const session = {
    isKundliGenerated:true, personName:'निजी जन्म विवरण', birthDate:'1988-08-16',
    birthDateDisplay:'16/08/1988', birthTime:'13:24', gender:'पुरुष' as const,
    selectedCity:OFFLINE_CITIES[0], placeSearchText:OFFLINE_CITIES[0].name,
    ayanamsha:'Lahiri' as const, firstScreenMode:'open' as const,
    savedKundliSearchQuery:'', activeKundliId:'saved-id', activeTab:'Charts',
    activeChartTab:'paramparik', selectedDivision:1, activeDashaSystem:'Vimshottari' as const
  } satisfies KundliTabSessionState;
  saveKundliSessionState(session);
  assert.equal(getKundliSessionState()?.personName, 'निजी जन्म विवरण');
  logoutUser();
  assert.equal(getKundliSessionState(), null, 'guest cannot read previous user session');
  const second = createUser('phase202-session-b@example.test');
  assert.notEqual(first, second);
  assert.equal(getKundliSessionState(), null, 'second user cannot read previous user session');
  saveKundliSessionState({...session, personName:'दूसरे की कुंडली'});
  assert.equal(getKundliSessionState()?.personName, 'दूसरे की कुंडली');
});

test('Phase202: every live Kundli consumer remounts when the account changes', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(app, /key=\{`\$\{currentUser\?\.id \?\? 'guest_local'\}:\$\{kundliFreshEntryRevision\}`\}/);
  assert.match(app, /<OmniEngineSynthesisView key=\{currentUser\?\.id \?\? 'guest_local'\}/);
  assert.match(app, /<SpecialChakraView key=\{currentUser\?\.id \?\? 'guest_local'\}/);
  assert.match(ui, /data-testid="kundli-legacy-recovery-button"/);
  assert.match(ui, /window\.confirm\(/);
  assert.match(gradle, /versionCode (?:2[3-9]|[3-9][0-9])/);
  assert.match(gradle, /versionName "1\.(?:2[2-9]|[3-9][0-9])\.0"/);
});
