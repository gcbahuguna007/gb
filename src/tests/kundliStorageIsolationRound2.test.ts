/**
 * Round 2 Unit & Integration Test Suite:
 * Saved Kundli Per-User Scoping, Cross-User Isolation, Stable Unique IDs,
 * Multi-Parameter Duplicate Detection (Duplicate Names & Changed Birth Times),
 * Full Astronomical Parameter Preservation, Stale-Cache Prevention on Reload,
 * and Non-Destructive Legacy Schema Migration.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

class Round2MockLocalStorage {
  public store: Record<string, string> = {};

  get length(): number {
    return Object.keys(this.store).length;
  }
  key(index: number): string | null {
    const keys = Object.keys(this.store);
    return keys[index] ?? null;
  }
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key: string, val: string): void {
    this.store[key] = String(val);
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
}

const mockStorage = new Round2MockLocalStorage();
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = mockStorage;

import {
  registerUser,
  loginUser,
  logoutUser,
  getActiveUser
} from '../engine/authSystem.ts';

import {
  KUNDLI_SCHEMA_VERSION,
  LEGACY_UNSCOPED_KUNDLI_KEY,
  auditLocalStorageKeys,
  getKundliStorageKeyForUser,
  getSavedKundlis,
  getSavedKundliById,
  saveKundliRecord,
  deleteKundliRecord,
  migrateLegacySavedKundlis,
  countUnassignedLegacySavedKundlis,
  recoverUnassignedLegacySavedKundlis,
  getKundliStorageRevision
} from '../engine/kundliStorageEngine.ts';

import { OFFLINE_CITIES } from '../engine/citiesData.ts';

describe('Round 2 — Saved Kundli, User Profiles & Local Data Isolation Suite', () => {
  const delhiCity = OFFLINE_CITIES.find(c => c.name === 'New Delhi') || OFFLINE_CITIES[0];
  const londonCity = OFFLINE_CITIES.find(c => c.name === 'London') || {
    name: 'London',
    hindiName: 'लन्दन (London)',
    state: 'England',
    country: 'United Kingdom',
    countryHindi: 'यूनाइटेड किंगडम',
    latitude: 51.5074,
    longitude: -0.1278,
    timezone: 0,
    timezoneId: 'Europe/London'
  };

  test('1. Multi-User Scoping & Cross-User Isolation (Prevents User B from reading/deleting User A Kundlis)', () => {
    mockStorage.clear();

    // Register User A
    const regA = registerUser({
      loginName: 'Acharya Vishwanath',
      email: 'vishwanath@jyotish.in',
      password: 'PasswordUserA123'
    });
    assert.equal(regA.success, true);
    const userA = regA.user!;

    // User A saves two Kundlis
    const saveA1 = saveKundliRecord({
      personName: 'आदित्य शर्मा',
      birthDate: '1995-04-12',
      birthTime: '08:15',
      city: delhiCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(saveA1.success, true);
    assert.equal(saveA1.kundli?.userId, userA.id);

    const saveA2 = saveKundliRecord({
      personName: 'राधिका देवी',
      birthDate: '1998-11-23',
      birthTime: '14:45',
      city: londonCity,
      ayanamsha: 'KP'
    });
    assert.equal(saveA2.success, true);
    assert.equal(getSavedKundlis().length, 2);

    // Register User B (switches active session to User B)
    const regB = registerUser({
      loginName: 'Pandit Govind',
      email: 'govind@jyotish.in',
      password: 'PasswordUserB123'
    });
    assert.equal(regB.success, true);
    const userB = regB.user!;

    // User B sees 0 Kundlis initially
    assert.equal(getSavedKundlis().length, 0);

    // User B CANNOT read User A's Kundlis even by passing User A's userId or Kundli ID
    assert.equal(getSavedKundlis(userA.id).length, 0, 'Cross-user read by userId must be blocked');
    assert.equal(getSavedKundliById(saveA1.kundli!.id), null, 'Cross-user read by Kundli ID must return null');
    assert.equal(getSavedKundliById(saveA1.kundli!.id, userA.id), null, 'Cross-user read with explicit userId must return null');

    // User B CANNOT delete or overwrite User A's Kundli
    const crossDelete = deleteKundliRecord(saveA1.kundli!.id, userA.id);
    assert.equal(crossDelete.success, false, 'Cross-user delete must be rejected');
    const crossDeleteImplicit = deleteKundliRecord(saveA1.kundli!.id);
    assert.equal(crossDeleteImplicit.success, false, 'Deleting another user Kundli ID from active scope must fail');

    const crossSave = saveKundliRecord(
      {
        personName: 'Injected',
        birthDate: '2000-01-01',
        birthTime: '10:00',
        city: delhiCity,
        ayanamsha: 'Lahiri'
      },
      { userId: userA.id }
    );
    assert.equal(crossSave.success, false, 'Saving into another user scope must be rejected');

    // User B saves their own Kundli
    const saveB1 = saveKundliRecord({
      personName: 'माधव प्रसाद',
      birthDate: '1988-07-09',
      birthTime: '19:20',
      city: delhiCity,
      ayanamsha: 'Raman'
    });
    assert.equal(saveB1.success, true);
    assert.equal(saveB1.kundli?.userId, userB.id);
    assert.equal(getSavedKundlis().length, 1);

    // Switch back to User A and verify User A's 2 Kundlis are completely intact
    const loginA = loginUser('vishwanath@jyotish.in', 'PasswordUserA123');
    assert.equal(loginA.success, true);
    assert.equal(getActiveUser()?.id, userA.id);

    const listA = getSavedKundlis();
    assert.equal(listA.length, 2, 'User A must still have exactly 2 Kundlis');
    assert.ok(listA.some(k => k.id === saveA1.kundli!.id && k.personName === 'आदित्य शर्मा'));
    assert.ok(listA.some(k => k.id === saveA2.kundli!.id && k.personName === 'राधिका देवी'));

    // Audit localStorage keys
    const audit = auditLocalStorageKeys();
    assert.ok(audit.scopedUserKeys.includes(getKundliStorageKeyForUser(userA.id)));
    assert.ok(audit.scopedUserKeys.includes(getKundliStorageKeyForUser(userB.id)));
    assert.equal(audit.legacyKeys.length, 0);
  });

  test('2. Duplicate Names & Changed Birth Times Are NOT Treated as Duplicates', () => {
    mockStorage.clear();

    registerUser({
      loginName: 'Acharya Twin Tester',
      email: 'twins@jyotish.in',
      password: 'TwinsPassword123'
    });

    // Save first chart: "रोहित कुमार", 1992-05-10, 06:30
    const chart1 = saveKundliRecord({
      personName: 'रोहित कुमार',
      birthDate: '1992-05-10',
      birthTime: '06:30',
      city: delhiCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(chart1.success, true);

    // Save second chart: SAME name ("रोहित कुमार") and SAME birthDate ("1992-05-10"), but CHANGED birthTime ("06:42")
    const chart2 = saveKundliRecord({
      personName: 'रोहित कुमार',
      birthDate: '1992-05-10',
      birthTime: '06:42',
      city: delhiCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(chart2.success, true);
    assert.equal(chart2.isUpdate, false, 'Changed birth time with same name+date must create a distinct record');
    assert.notEqual(chart1.kundli!.id, chart2.kundli!.id, 'Must have distinct stable IDs');

    // Save third chart: SAME name, date, and time, but DIFFERENT city/coordinates (London)
    const chart3 = saveKundliRecord({
      personName: 'रोहित कुमार',
      birthDate: '1992-05-10',
      birthTime: '06:30',
      city: londonCity,
      ayanamsha: 'Lahiri'
    });
    assert.equal(chart3.success, true);
    assert.equal(chart3.isUpdate, false, 'Different coordinates/timezone with same name+date+time must create a distinct record');

    // Save fourth chart: SAME name, date, time, city, but DIFFERENT ayanamsha ('KP')
    const chart4 = saveKundliRecord({
      personName: 'रोहित कुमार',
      birthDate: '1992-05-10',
      birthTime: '06:30',
      city: delhiCity,
      ayanamsha: 'KP'
    });
    assert.equal(chart4.success, true);
    assert.equal(chart4.isUpdate, false, 'Different ayanamsha must create a distinct record');

    const allSaved = getSavedKundlis();
    assert.equal(allSaved.length, 4, 'All 4 distinct Kundli variants for the same name+date must coexist');
  });

  test('3. Stable IDs, Full Parameter Preservation, Editing & Fresh Reload (Zero Stale Cache)', () => {
    mockStorage.clear();

    registerUser({
      loginName: 'Acharya Precision',
      email: 'precision@jyotish.in',
      password: 'PrecisionPass123'
    });

    const initialRev = getKundliStorageRevision();

    // Create initial Kundli with seconds-level birth time, coordinates, IANA timezone, ayanamsha, and calculation settings
    const createdRes = saveKundliRecord({
      personName: 'सिद्धार्थ बहुगुणा',
      birthDate: '1985-10-20',
      birthTime: '05:45:30',
      city: londonCity,
      coordinates: { latitude: 51.5074, longitude: -0.1278 },
      timezoneId: 'Europe/London',
      timezoneOffset: 0,
      ayanamsha: 'Lahiri',
      calculationSettings: {
        houseSystem: 'WholeSign',
        nodeType: 'Mean',
        defaultDivision: 9
      },
      notes: 'प्रारम्भिक जन्मपत्रिका'
    });

    assert.equal(createdRes.success, true);
    const original = createdRes.kundli!;
    assert.ok(original.id.startsWith('kundli_'));
    assert.equal(original.schemaVersion, KUNDLI_SCHEMA_VERSION);
    assert.equal(original.birthDate, '1985-10-20');
    assert.equal(original.birthTime, '05:45:30');
    assert.equal(original.coordinates.latitude, 51.5074);
    assert.equal(original.coordinates.longitude, -0.1278);
    assert.equal(original.timezoneId, 'Europe/London');
    assert.equal(original.timezoneOffset, 0);
    assert.equal(original.ayanamsha, 'Lahiri');
    assert.equal(original.calculationSettings.houseSystem, 'WholeSign');
    assert.equal(original.calculationSettings.nodeType, 'Mean');
    assert.equal(original.calculationSettings.defaultDivision, 9);
    assert.ok(original.createdAt);
    assert.equal(original.createdAt, original.updatedAt);

    // Edit the loaded Kundli in-place using its stable existingId (change birthTime, ayanamsha, calculationSettings)
    const editedRes = saveKundliRecord(
      {
        id: original.id,
        personName: 'सिद्धार्थ बहुगुणा (शोधित)',
        birthDate: '1985-10-20',
        birthTime: '05:48:15',
        city: delhiCity,
        coordinates: { latitude: 28.6139, longitude: 77.2090 },
        timezoneId: 'Asia/Kolkata',
        timezoneOffset: 5.5,
        ayanamsha: 'KP',
        calculationSettings: {
          houseSystem: 'Placidus',
          nodeType: 'True',
          defaultDivision: 10
        },
        notes: 'जन्म समय शोधन के पश्चात् अद्यतन'
      },
      { existingId: original.id }
    );

    assert.equal(editedRes.success, true);
    assert.equal(editedRes.isUpdate, true);
    assert.ok(getKundliStorageRevision() > initialRev, 'Storage revision must increment on edit');

    // Verify stable ID and createdAt are preserved while updatedAt advances
    const updated = editedRes.kundli!;
    assert.equal(updated.id, original.id, 'Stable ID must be preserved across edits');
    assert.equal(updated.createdAt, original.createdAt, 'createdAt must remain immutable across edits');
    assert.notEqual(updated.updatedAt, original.createdAt, 'updatedAt must advance on edit');

    // Reload by ID and from list to verify zero stale cache
    const reloaded = getSavedKundliById(original.id);
    assert.ok(reloaded, 'Reloaded Kundli must be found by stable ID');
    assert.equal(reloaded.personName, 'सिद्धार्थ बहुगुणा (शोधित)');
    assert.equal(reloaded.birthTime, '05:48:15');
    assert.equal(reloaded.coordinates.latitude, 28.6139);
    assert.equal(reloaded.coordinates.longitude, 77.2090);
    assert.equal(reloaded.timezoneId, 'Asia/Kolkata');
    assert.equal(reloaded.timezoneOffset, 5.5);
    assert.equal(reloaded.ayanamsha, 'KP');
    assert.equal(reloaded.calculationSettings.houseSystem, 'Placidus');
    assert.equal(reloaded.calculationSettings.nodeType, 'True');
    assert.equal(reloaded.calculationSettings.defaultDivision, 10);
    assert.equal(reloaded.notes, 'जन्म समय शोधन के पश्चात् अद्यतन');
    assert.equal(getSavedKundlis().length, 1, 'In-place edit must not create duplicate entries');
  });

  test('4. Non-Destructive Migration of Existing Legacy Saved Kundlis (v1 -> v2)', () => {
    mockStorage.clear();

    const reg = registerUser({
      loginName: 'Legacy Migration User',
      email: 'legacy@jyotish.in',
      password: 'LegacyUserPass123'
    });
    const activeUserId = reg.user!.id;

    // Seed legacy unscoped 'jyotish_saved_kundlis' with v1 format records (no schemaVersion, no userId, no coordinates, no timezoneId, no createdAt/updatedAt)
    const legacyV1Records = [
      {
        id: 'kundli_legacy_101',
        personName: 'प्राचीन जातक १',
        birthDate: '1975-03-21',
        birthTime: '11:20',
        city: {
          name: 'Varanasi',
          hindiName: 'वाराणसी (काशी)',
          state: 'Uttar Pradesh',
          country: 'India',
          latitude: 25.3176,
          longitude: 82.9739,
          timezone: 5.5
          // timezoneId intentionally missing to test migration enrichment
        },
        ayanamsha: 'Lahiri',
        savedAt: '2025-12-01T10:00:00.000Z'
      },
      {
        // Legacy record missing id and savedAt
        personName: 'प्राचीन जातक २',
        birthDate: '1982-09-14',
        birthTime: '22:05',
        city: {
          name: 'Ujjain',
          hindiName: 'उज्जैन (अवन्तिका)',
          state: 'Madhya Pradesh',
          country: 'India',
          latitude: 23.1765,
          longitude: 75.7885,
          timezone: 5.5
        },
        ayanamsha: 'Raman'
      }
    ];

    mockStorage.setItem(LEGACY_UNSCOPED_KUNDLI_KEY, JSON.stringify(legacyV1Records));

    // Unassigned personal charts stay in legacy storage until the real owner
    // explicitly confirms recovery; opening another account must not claim them.
    assert.equal(getSavedKundlis().length, 0);
    assert.equal(countUnassignedLegacySavedKundlis(), 2);
    assert.equal(mockStorage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), JSON.stringify(legacyV1Records));
    const recovery = recoverUnassignedLegacySavedKundlis();
    assert.equal(recovery.migratedCount, 2);
    const migratedList = getSavedKundlis();
    assert.equal(migratedList.length, 2, 'Both legacy Kundlis must be preserved and migrated');

    const first = migratedList.find(k => k.personName === 'प्राचीन जातक १')!;
    assert.ok(first);
    assert.equal(first.id, 'kundli_legacy_101', 'Existing legacy ID must be preserved');
    assert.equal(first.userId, activeUserId, 'Migrated record must be scoped to active user');
    assert.equal(first.schemaVersion, KUNDLI_SCHEMA_VERSION, 'Migrated record must have schemaVersion = 2');
    assert.equal(first.createdAt, '2025-12-01T10:00:00.000Z', 'createdAt must be populated from legacy savedAt');
    assert.equal(first.updatedAt, '2025-12-01T10:00:00.000Z');
    assert.equal(first.timezoneId, 'Asia/Kolkata', 'Missing IANA timezoneId must be resolved during migration');
    assert.equal(first.coordinates.latitude, 25.3176);
    assert.equal(first.coordinates.longitude, 82.9739);
    assert.equal(first.calculationSettings.houseSystem, 'WholeSign');

    const second = migratedList.find(k => k.personName === 'प्राचीन जातक २')!;
    assert.ok(second);
    assert.ok(second.id.startsWith('kundli_'), 'Missing legacy ID must be assigned a stable unique ID');
    assert.equal(second.schemaVersion, KUNDLI_SCHEMA_VERSION);
    assert.equal(second.ayanamsha, 'Raman');
    assert.ok(second.createdAt);
    assert.ok(second.updatedAt);

    // Legacy unscoped key must be cleaned up so a subsequent user does not inherit User 1's migrated Kundlis
    assert.equal(mockStorage.getItem(LEGACY_UNSCOPED_KUNDLI_KEY), null, 'Unscoped legacy key must be removed after migration');

    // Verify subsequent user does not receive the already-migrated legacy records
    logoutUser();
    registerUser({
      loginName: 'Second User After Migration',
      email: 'second@jyotish.in',
      password: 'SecondUserPass123'
    });
    assert.equal(getSavedKundlis().length, 0, 'Subsequent user must not inherit another user migrated Kundlis');
  });
});
