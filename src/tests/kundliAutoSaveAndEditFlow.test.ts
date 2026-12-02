import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  saveKundliRecord,
  getSavedKundlis,
  SavedKundli
} from '../engine/kundliStorageEngine.ts';
import { queryLocations } from '../engine/locationDatabase.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';

describe('“कुंडली देखें” Auto-Save, Back Navigation & In-Place Update (No Duplicates) Suite', () => {
  const kundliViewSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
    'utf-8'
  );

  beforeEach(() => {
    // Clear storage before each test
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.clear();
    }
  });

  it('1. KundliManagerView source code enforces Auto-Save on "कुंडली देखें" submission', () => {
    // Must call saveKundliRecord inside handleFirstScreenSubmit
    const submitStart = kundliViewSource.indexOf('const handleFirstScreenSubmit');
    const submitEnd = kundliViewSource.indexOf('const refreshSavedKundlis');
    assert.ok(submitStart > 0 && submitEnd > submitStart, 'Must locate handleFirstScreenSubmit block');

    const submitBlock = kundliViewSource.slice(submitStart, submitEnd);
    assert.ok(submitBlock.includes('saveKundliRecord('), 'handleFirstScreenSubmit must call saveKundliRecord for auto-save');
    assert.ok(submitBlock.includes('setActiveKundliId('), 'handleFirstScreenSubmit must store the activeKundliId');
    assert.ok(submitBlock.includes('existingId: activeKundliId'), 'handleFirstScreenSubmit must pass existingId to avoid duplicates');
    assert.ok(submitBlock.includes('refreshAllCalculations()'), 'handleFirstScreenSubmit must refresh calculations');
    assert.ok(submitBlock.includes('setIsKundliGenerated(true)'), 'handleFirstScreenSubmit must show generated Kundli');
  });

  it('2. KundliManagerView source code enforces returning to edit mode on Back navigation', () => {
    // returnToBirthDetails must reset isKundliGenerated and set mode to new
    assert.ok(
      kundliViewSource.includes('setIsKundliGenerated(false)'),
      'returnToBirthDetails must set isKundliGenerated to false'
    );
    assert.ok(
      kundliViewSource.includes("setFirstScreenMode('new')"),
      'returnToBirthDetails must set firstScreenMode to new so details are editable'
    );
    assert.ok(
      kundliViewSource.includes('jyotish_kundli_back'),
      'Must listen to jyotish_kundli_back for seamless header back navigation'
    );
    assert.ok(
      kundliViewSource.includes('popstate'),
      'Must listen to popstate for browser/hardware back button'
    );
    // Explicit removal of top banner elements as requested by user
    assert.equal(
      kundliViewSource.includes('data-testid="kundli-edit-birth-details"'),
      false,
      'kundli-edit-birth-details button must be removed from the UI'
    );
    assert.equal(
      kundliViewSource.includes('data-testid="kundli-refresh-calculations"'),
      false,
      'kundli-refresh-calculations button must be removed from the UI'
    );
    assert.equal(
      kundliViewSource.includes('data-testid="kundli-autosave-badge"'),
      false,
      'kundli-autosave-badge must be removed from the UI'
    );
    // The unavailable-option menu has a local return control. It does not
    // reopen the birth form or duplicate the global Kundli back navigation.
    assert.ok(
      kundliViewSource.includes('data-testid="paramparik-back-to-lagna-btn"') &&
        kundliViewSource.includes('onClick={() => setUnavailableOption(null)}'),
      'Unavailable option must return to the chart without discarding birth details'
    );
  });

  it('3. Functional auto-save workflow: Initial click saves Kundli, second click with updated details updates in-place with NO duplicate', () => {
    const varanasi = queryLocations('Varanasi', { limit: 1 })[0];
    assert.ok(varanasi, 'Varanasi location must resolve');

    // Step 1: User enters birth details and clicks "कुंडली देखें"
    const initialName = 'सुनील कुमार';
    const initialDate = '1990-05-10';
    const initialTime = '06:30';

    const firstSubmitResult = saveKundliRecord(
      {
        personName: initialName,
        birthDate: initialDate,
        birthTime: initialTime,
        city: varanasi,
        locationId: varanasi.locationId,
        coordinates: { latitude: varanasi.latitude, longitude: varanasi.longitude },
        timezoneId: varanasi.timezoneId,
        timezoneOffset: varanasi.timezone,
        ayanamsha: 'Lahiri'
      },
      { existingId: undefined }
    );

    assert.equal(firstSubmitResult.success, true);
    assert.ok(firstSubmitResult.kundli?.id, 'A stable unique ID must be generated');
    const savedRecordId = firstSubmitResult.kundli!.id;

    // Verify 1 record exists in storage
    let savedList = getSavedKundlis();
    assert.equal(savedList.length, 1, 'Only 1 record should be saved');
    assert.equal(savedList[0].personName, initialName);
    assert.equal(savedList[0].birthTime, '06:30');

    // Step 2: User clicks Back -> fields remain populated with Sunil Kumar, 1990-05-10, 06:30
    // User modifies birth time to 07:15 and clicks "कुंडली देखें" again
    const updatedTime = '07:15';
    const secondSubmitResult = saveKundliRecord(
      {
        id: savedRecordId,
        personName: initialName,
        birthDate: initialDate,
        birthTime: updatedTime,
        city: varanasi,
        locationId: varanasi.locationId,
        coordinates: { latitude: varanasi.latitude, longitude: varanasi.longitude },
        timezoneId: varanasi.timezoneId,
        timezoneOffset: varanasi.timezone,
        ayanamsha: 'Lahiri'
      },
      { existingId: savedRecordId }
    );

    assert.equal(secondSubmitResult.success, true);
    assert.equal(secondSubmitResult.isUpdate, true, 'Must be an in-place update');
    assert.equal(secondSubmitResult.kundli?.id, savedRecordId, 'Must preserve identical stable ID');

    // CRITICAL: Ensure NO DUPLICATE record is created in storage!
    savedList = getSavedKundlis();
    assert.equal(savedList.length, 1, 'Storage count must remain strictly 1 (NO duplicate created)');
    assert.equal(savedList[0].id, savedRecordId);
    assert.equal(savedList[0].birthTime, '07:15', 'Birth time must be updated to 07:15');

    // Step 3: User also updates name to "सुनील कुमार शर्मा" and clicks "कुंडली देखें"
    const updatedName = 'सुनील कुमार शर्मा';
    const thirdSubmitResult = saveKundliRecord(
      {
        id: savedRecordId,
        personName: updatedName,
        birthDate: initialDate,
        birthTime: updatedTime,
        city: varanasi,
        locationId: varanasi.locationId,
        coordinates: { latitude: varanasi.latitude, longitude: varanasi.longitude },
        timezoneId: varanasi.timezoneId,
        timezoneOffset: varanasi.timezone,
        ayanamsha: 'Lahiri'
      },
      { existingId: savedRecordId }
    );

    assert.equal(thirdSubmitResult.success, true);
    assert.equal(thirdSubmitResult.isUpdate, true);
    assert.equal(thirdSubmitResult.kundli?.id, savedRecordId);

    // Still exactly 1 record with updated name
    savedList = getSavedKundlis();
    assert.equal(savedList.length, 1, 'Still strictly 1 record (zero duplicates)');
    assert.equal(savedList[0].personName, 'सुनील कुमार शर्मा');
  });

  it('4. Calculations accurately update when birth details are modified', () => {
    const varanasi = queryLocations('Varanasi', { limit: 1 })[0];
    const date = '1990-05-10';

    // Calculation 1 at 06:30
    const utc1 = localTimeToUtc(date, '06:30', varanasi);
    const chart1 = calculateVedicPlanets(utc1, varanasi.latitude, varanasi.longitude, 'Lahiri');

    // Calculation 2 at 18:30 (12 hours later)
    const utc2 = localTimeToUtc(date, '18:30', varanasi);
    const chart2 = calculateVedicPlanets(utc2, varanasi.latitude, varanasi.longitude, 'Lahiri');

    // Ascendant (Lagna) sign index and degree change with time
    assert.notEqual(
      chart1.ascendant.longitude,
      chart2.ascendant.longitude,
      'Ascendant degree must change with different birth time'
    );
    assert.notEqual(
      chart1.planets.find(p => p.id === 'moon')?.longitude,
      chart2.planets.find(p => p.id === 'moon')?.longitude,
      'Moon degree must advance with time'
    );
  });
});
