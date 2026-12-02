import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { registerUser, logoutUser } from '../engine/authSystem.ts';
import {
  countUnassignedLegacySavedKundlis,
  getKundliStorageKeyForUser,
  getSavedKundlis,
  inspectActiveKundliStorageSafety,
  recoverUnassignedLegacySavedKundlis,
  saveKundliRecord,
  validateKundliBirthFacts,
  LEGACY_UNSCOPED_KUNDLI_KEY
} from '../engine/kundliStorageEngine.ts';

const rows = new Map<string, string>();
const storage: Storage = {
  get length() { return rows.size; },
  key(index: number) { return [...rows.keys()][index] ?? null; },
  getItem(key: string) { return rows.get(key) ?? null; },
  setItem(key: string, value: string) { rows.set(key, value); },
  removeItem(key: string) { rows.delete(key); },
  clear() { rows.clear(); }
};
Object.assign(globalThis, { window: globalThis, localStorage: storage });

function freshUser(email: string) {
  logoutUser();
  rows.clear();
  const reg = registerUser({ loginName:'Phase204 Tester', email, password:'Phase204SecurePass!' });
  assert.equal(reg.success, true);
  assert.ok(reg.user?.id);
  return reg.user.id;
}

const input = (birthDate: string, birthTime: string) => ({
  personName:'सत्यापित जन्मपत्र', birthDate, birthTime,
  city:OFFLINE_CITIES[0], ayanamsha:'Lahiri' as const
});

test('Phase204: actual valid dates and exact clock times survive normalization', () => {
  assert.deepEqual(validateKundliBirthFacts('1995-03-21','06:05'),
    { valid:true, birthDate:'1995-03-21', birthTime:'06:05' });
  assert.deepEqual(validateKundliBirthFacts('29/02/2000','5:4:7'),
    { valid:true, birthDate:'2000-02-29', birthTime:'05:04:07' });
  assert.deepEqual(validateKundliBirthFacts('2008-12-31','23:59:59'),
    { valid:true, birthDate:'2008-12-31', birthTime:'23:59:59' });
});

test('Phase204: blank or impossible birth dates and times never become invented defaults', () => {
  for (const [date,time] of [
    ['', '06:30'], ['2023-02-29','06:30'], ['2026-13-01','06:30'], ['invalid','12:00'],
    ['2000-01-01',''], ['2000-01-01','24:00'], ['2000-01-01','12:60'],
    ['2000-01-01','12:00:60'], ['2000-01-01','noon'], ['2000-01-01','6']
  ]) {
    assert.equal(validateKundliBirthFacts(date,time).valid, false, `${date} ${time}`);
  }
  assert.equal(validateKundliBirthFacts(undefined, undefined).valid, false);
});

test('Phase204: direct save rejects unknown birth facts without changing existing charts', () => {
  const owner = freshUser('phase204-save@example.test');
  const key = getKundliStorageKeyForUser(owner);
  const valid = saveKundliRecord(input('1990-08-15','07:10'));
  assert.equal(valid.success, true);
  const original = rows.get(key)!;
  for (const [date,time] of [['','07:10'],['not-a-date','07:10'],['1990-08-15','99:99']]) {
    const attempt = saveKundliRecord(input(date,time));
    assert.equal(attempt.success, false);
    assert.equal(rows.get(key), original, 'previous chart must remain byte-for-byte unchanged');
  }
  assert.equal(getSavedKundlis().length, 1);
});

test('Phase204: ownerless legacy charts without real birth facts stay intact after recovery attempt', () => {
  const owner = freshUser('phase204-legacy@example.test');
  const key = getKundliStorageKeyForUser(owner);
  const rawLegacy = [{id:'legacy-no-time',personName:'पुरानी कुंडली',birthDate:'1976-03-04',city:OFFLINE_CITIES[0]}];
  const original = JSON.stringify(rawLegacy);
  rows.set(LEGACY_UNSCOPED_KUNDLI_KEY, original);
  assert.equal(countUnassignedLegacySavedKundlis(), 1);
  assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount, 0);
  assert.equal(rows.get(LEGACY_UNSCOPED_KUNDLI_KEY), original);
  assert.equal(rows.get(key), undefined);
});

test('Phase204: malformed birth facts in already scoped storage prevent destructive writes', () => {
  const owner = freshUser('phase204-scoped@example.test');
  const key = getKundliStorageKeyForUser(owner);
  for (const raw of [
    JSON.stringify([{id:'a',userId:owner,birthDate:'1990-01-01'}]),
    JSON.stringify([{id:'b',userId:owner,birthDate:'2020-02-30',birthTime:'12:00'}]),
    JSON.stringify([{id:'c',userId:owner,birthDate:'2020-02-01',birthTime:'25:00'}])
  ]) {
    rows.set(key, raw);
    assert.equal(inspectActiveKundliStorageSafety().canWrite, false);
    assert.equal(getSavedKundlis().length, 0);
    assert.equal(saveKundliRecord(input('1990-01-01','07:10')).success, false);
    assert.equal(rows.get(key), raw);
  }
});

test('Phase204: valid historical Kundlis still migrate after owner confirms recovery', () => {
  const owner = freshUser('phase204-legacy-valid@example.test');
  rows.set(LEGACY_UNSCOPED_KUNDLI_KEY, JSON.stringify([
    {id:'legacy-valid',personName:'पुरानी वास्तविक कुंडली',birthDate:'01/01/1980',birthTime:'5:9',city:OFFLINE_CITIES[0]}
  ]));
  assert.equal(recoverUnassignedLegacySavedKundlis().migratedCount, 1);
  const charts = getSavedKundlis();
  assert.equal(charts.length, 1);
  assert.equal(charts[0].userId, owner);
  assert.equal(charts[0].birthDate, '1980-01-01');
  assert.equal(charts[0].birthTime, '05:09');
});

test('Phase204: no hardcoded default birth instant remains on save/migration paths', () => {
  const source = readFileSync(new URL('../engine/kundliStorageEngine.ts',import.meta.url),'utf8');
  const ui = readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
  const gradle = readFileSync(new URL('../../android/app/build.gradle',import.meta.url),'utf8');
  assert.match(source,/const birthFacts = validateKundliBirthFacts\(raw\.birthDate, raw\.birthTime\)/);
  assert.match(source,/const birthFacts = validateKundliBirthFacts\(input\.birthDate, input\.birthTime\)/);
  assert.doesNotMatch(source,/normalizeStoredBirthDateToIso\(input\.birthDate, '1990-01-01'\)/);
  assert.match(ui,/जन्मतिथि, जन्मसमय, जन्मस्थान/);
  assert.ok(Number(gradle.match(/versionCode\s+(\d+)/)?.[1]) >= 25);
  assert.ok(Number(gradle.match(/versionName "1\.(\d+)\.0"/)?.[1]) >= 24);
});
