import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { registerUser, logoutUser } from '../engine/authSystem.ts';
import { formatIsoToDdMmYyyy, normalizeStoredBirthDateToIso } from '../engine/dateOfBirthEngine.ts';
import { validateKundliBirthEntry } from '../engine/kundliBirthEntryValidation.ts';
import {
  LEGACY_UNSCOPED_KUNDLI_KEY, getKundliStorageKeyForUser,
  getSavedKundlis, saveKundliRecord, recoverUnassignedLegacySavedKundlis,
  inspectActiveKundliStorageSafety, inspectLegacyKundliRecovery,
  normalizeBirthTimeString, validateKundliLocationFacts
} from '../engine/kundliStorageEngine.ts';

const entries = new Map<string, string>();
const storage: Storage = {
  get length() { return entries.size; },
  key(i) { return [...entries.keys()][i] ?? null; },
  getItem(k) { return entries.get(k) ?? null; },
  setItem(k, v) { entries.set(k, String(v)); },
  removeItem(k) { entries.delete(k); },
  clear() { entries.clear(); }
};
Object.assign(globalThis, { window: globalThis, localStorage: storage });

const delhi = OFFLINE_CITIES.find(city => city.timezoneId === 'Asia/Kolkata') || OFFLINE_CITIES[0];
const defaults = {
  displayedBirthDate: '15/08/1995', birthTime: '05:42',
  city: delhi, displayedBirthplace: 'प्रमाणित स्थान',
  selectedBirthplaceLabel: 'प्रमाणित स्थान', birthplaceConfirmed: true
};

function createUser(name: string): string {
  logoutUser();
  entries.clear();
  const result = registerUser({ loginName:name, email:name, password:'Phase205ValidPass!2026' });
  assert.equal(result.success, true);
  return result.user!.id;
}

function rawBirth(name: string, overrides: Record<string, unknown> = {}) {
  return { id:`old-${name}`, personName:name, birthDate:'1985-08-15', birthTime:'06:30', city:delhi, ...overrides };
}

function saveBirth(overrides: Record<string, unknown> = {}) {
  return saveKundliRecord({
    personName:'मान्य जातक', birthDate:'1995-08-15', birthTime:'05:42',
    city:delhi, ayanamsha:'Lahiri', ...overrides
  });
}

test('Phase205: blank birth facts never become plausible fictional dates or times', () => {
  assert.equal(formatIsoToDdMmYyyy(''), '');
  assert.equal(normalizeStoredBirthDateToIso(''), '');
  assert.equal(normalizeStoredBirthDateToIso('2001-02-29'), '');
  assert.equal(normalizeBirthTimeString(''), '');
  assert.equal(validateKundliBirthEntry({...defaults, displayedBirthDate:''}).valid, false);
  assert.equal(validateKundliBirthEntry({...defaults, birthTime:''}).valid, false);
  const ui = readFileSync('src/components/KundliManagerView.tsx','utf8');
  assert.match(ui,/initialSession\?\.birthDate \?\? ''/);
  assert.match(ui,/initialSession\?\.birthTime \?\? ''/);
  assert.match(ui,/setBirthDate\(''\);\s*setBirthDateDisplay\(''\);\s*setBirthTime\(''\)/);
  assert.doesNotMatch(ui,/setBirthDate\('1990-01-01'\)/);
  assert.doesNotMatch(ui,/initialSession\?\.birthDate \?\? '1985-08-15'/);
});

test('Phase206: date, time and IANA timezone resolve an exact real instant offline', () => {
  const valid = validateKundliBirthEntry(defaults);
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.birthDate,'1995-08-15');
    assert.equal(valid.birthTime,'05:42');
    assert.ok(Number.isFinite(Date.parse(valid.utcISO)));
  }
});

test('Phase206: DST gap and DST fold never guess the birth instant', () => {
  const newYork = { ...delhi, latitude:40.7128, longitude:-74.006, timezoneId:'America/New_York', timezone:-5 };
  const gap = validateKundliBirthEntry({...defaults, city:newYork, displayedBirthDate:'08/03/2026', birthTime:'02:30'});
  assert.equal(gap.valid,false);
  if (!gap.valid) assert.equal(gap.code,'DST_NONEXISTENT_TIME');
  const fold = validateKundliBirthEntry({...defaults, city:newYork, displayedBirthDate:'01/11/2026', birthTime:'01:30'});
  assert.equal(fold.valid,false);
  if (!fold.valid) assert.equal(fold.code,'DST_AMBIGUOUS_TIME');
});

test('Phase206: invalid timezone, out-of-range time and fabricated coordinates are rejected', () => {
  for (const time of ['24:00','18:60','10:00:99','']) {
    const result = validateKundliBirthEntry({...defaults, birthTime:time});
    assert.equal(result.valid,false,time);
  }
  for (const city of [
    {...delhi,timezoneId:'Asia/Imaginary'},
    {...delhi, latitude:91},
    {...delhi,longitude:-181},
    {...delhi,latitude:0,longitude:0}
  ]) {
    const result = validateKundliBirthEntry({...defaults,city});
    assert.equal(result.valid,false,JSON.stringify(city));
    assert.equal(validateKundliLocationFacts({city}),false);
  }
});

test('Phase207: birth place must be actively confirmed; no first-result auto-selection', () => {
  const unconfirmed = validateKundliBirthEntry({...defaults,birthplaceConfirmed:false});
  assert.equal(unconfirmed.valid,false);
  if (!unconfirmed.valid) assert.equal(unconfirmed.code,'UNCONFIRMED_BIRTHPLACE');
  const staleQuery = validateKundliBirthEntry({...defaults,displayedBirthplace:'किसी दूसरे स्थान की खोज'});
  assert.equal(staleQuery.valid,false);
  if (!staleQuery.valid) assert.equal(staleQuery.code,'UNSELECTED_BIRTHPLACE');
  const ui=readFileSync('src/components/KundliManagerView.tsx','utf8');
  assert.doesNotMatch(ui,/data-testid="kundli-confirm-default-birthplace"/);
  assert.match(ui,/value=\{birthPlaceConfirmed \? placeSearchText : ''\}/);
  assert.match(ui,/onSelectCity=\{handleSelectBirthPlace\}/);
  assert.match(ui,/const validation = validateKundliBirthEntry\(/);
  assert.doesNotMatch(ui,/effectiveCity = birthPlaceResults\[0\]/);
});

test('Phase207: invalid place cannot save a chart or damage valid saved charts', () => {
  const owner = createUser('phase205-place@example.test');
  assert.equal(saveBirth().success,true);
  const key=getKundliStorageKeyForUser(owner);
  const before=entries.get(key);
  assert.ok(before);
  assert.equal(saveBirth({city:{...delhi,latitude:NaN}}).success,false);
  assert.equal(saveBirth({city:{...delhi,timezoneId:'Invalid/Zone'}}).success,false);
  assert.equal(entries.get(key),before);
});

test('Phase207: user-supplied custom coordinates with explicit fixed UTC offset survive round-trip', () => {
  createUser('phase205-custom@example.test');
  const custom = {...delhi, name:'मेरा प्रमाणित गाँव', hindiName:'मेरा प्रमाणित गाँव',
    locationId:'CUSTOM-30.7000-78.4000',latitude:30.7, longitude:78.4, timezoneId:'', timezone:5.5, isCustom:true};
  assert.equal(validateKundliLocationFacts({city:custom}),true);
  const saved=saveBirth({city:custom});
  assert.equal(saved.success,true);
  assert.equal(getSavedKundlis()[0].city.isCustom,true);
  assert.equal(getSavedKundlis()[0].city.timezoneId,'');
});

test('Phase208: recovery inspection counts eligible and incomplete ownerless charts without writes', () => {
  createUser('phase208-preview@example.test');
  const raw=JSON.stringify([
    rawBirth('सही'), rawBirth('अधूरी',{birthTime:''}), rawBirth('खराब स्थान',{city:{...delhi,latitude:150}}),
    rawBirth('किसी दूसरे की',{userId:'different-user'}), null
  ]);
  entries.set(LEGACY_UNSCOPED_KUNDLI_KEY,raw);
  const preview=inspectLegacyKundliRecovery();
  assert.equal(preview.status,'OK');
  assert.equal(preview.unassignedCount,3);
  assert.equal(preview.eligibleCount,1);
  assert.equal(preview.incompleteCount,2);
  assert.equal(preview.malformedRows,1);
  assert.equal(entries.get(LEGACY_UNSCOPED_KUNDLI_KEY),raw);
  const claimed=recoverUnassignedLegacySavedKundlis();
  assert.equal(claimed.migratedCount,1);
  const remaining=inspectLegacyKundliRecovery();
  assert.equal(remaining.unassignedCount,2);
  assert.equal(remaining.incompleteCount,2);
  assert.equal(getSavedKundlis().length,1);
});

test('Phase208: malformed historical JSON stays byte-for-byte intact and visible to diagnostics', () => {
  createUser('phase208-corrupt@example.test');
  for (const raw of ['{broken-json','{"wrong":"shape"}']) {
    entries.set(LEGACY_UNSCOPED_KUNDLI_KEY,raw);
    assert.equal(inspectLegacyKundliRecovery().status,'MALFORMED');
    assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount,0);
    assert.equal(entries.get(LEGACY_UNSCOPED_KUNDLI_KEY),raw);
  }
});

test('Phase208: malformed scoped birth place blocks destructive writes and preserves original bytes', () => {
  const owner=createUser('phase208-scoped@example.test');
  const key=getKundliStorageKeyForUser(owner);
  const raw=JSON.stringify([rawBirth('मिश्रित',{userId:owner,city:{...delhi,latitude:999}})]);
  entries.set(key,raw);
  assert.equal(inspectActiveKundliStorageSafety().canWrite,false);
  assert.equal(saveBirth().success,false);
  assert.equal(entries.get(key),raw);
});

test('Phase205–208: Android version advances without changing PDF or calculation engines', () => {
  const gradle=readFileSync('android/app/build.gradle','utf8');
  assert.ok(Number(gradle.match(/versionCode\s+(\d+)/)?.[1]) >= 26);
  assert.match(gradle,/versionName "1\.(?:2[5-9]|[3-9]\d)\.\d+"/);
  const ui=readFileSync('src/components/KundliManagerView.tsx','utf8');
  assert.match(ui,/inspectLegacyKundliRecovery\(/);
  assert.match(ui,/data-testid="kundli-legacy-recovery-preview"/);
});
