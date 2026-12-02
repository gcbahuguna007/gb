import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatIsoToDdMmYyyy,
  parseDdMmYyyyToIso,
  formatBirthPlaceCleanLabel,
  filterSavedKundlisByName,
  SavedKundli
} from '../components/KundliManagerView.tsx';
import { queryLocations } from '../engine/locationDatabase.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';

describe('PART 1 — KUNDLI FIRST SCREEN STRICT UI', () => {
  const kundliViewSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
    'utf-8'
  );

  it('1. First screen (!isKundliGenerated) renders ONLY the 5 required birth-detail fields (नाम, जन्म तारीख, जन्म समय, लिंग, जन्म स्थान)', () => {
    const firstScreenStart = kundliViewSource.indexOf("if (!isKundliGenerated || natalTimeResolution.status !== 'RESOLVED')");
    const firstScreenEnd = kundliViewSource.indexOf('data-testid="kundli-result-screen"');
    assert.ok(firstScreenStart > 0 && firstScreenEnd > firstScreenStart, 'First screen block must precede the generated Kundli view');

    const firstScreenBlock = kundliViewSource.slice(firstScreenStart, firstScreenEnd);

    // Must contain all 5 required field labels and testids
    assert.ok(firstScreenBlock.includes('data-testid="kundli-first-screen"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-name"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-dob"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-tob"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-gender"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-pob"'));

    const requiredLabels = ['नाम', 'जन्म तारीख', 'जन्म समय', 'लिंग', 'जन्म स्थान'];
    for (const label of requiredLabels) {
      assert.ok(firstScreenBlock.includes(label), `First screen must clearly display label: ${label}`);
    }

    // Must NOT show any forbidden fields or sections on the first screen
    const forbiddenTerms = [
      'गोत्र',
      'दादा जी का नाम',
      'पिता का नाम',
      'माता का नाम',
      'जाति',
      'पता',
      'मोबाइल नंबर',
      'ईमेल',
      'ग्राहक',
      'क्लाइंट',
      'अक्षांश',
      'रेखांश',
      'देशान्तर',
      'समय-क्षेत्र',
      'अयनांश',
      'KundliChart',
      'PDF पत्रिका',
      'सहेजी गई',
      'विंशोत्तरी',
      'महादशा',
      'पंचांग'
    ];
    for (const term of forbiddenTerms) {
      assert.ok(
        !firstScreenBlock.includes(term),
        `First screen must NOT contain forbidden term/section: ${term}`
      );
    }
  });

  it('2. Date format uses DD/MM/YYYY (e.g. 15/08/1985) on UI while preserving internal YYYY-MM-DD format for calculations', () => {
    assert.equal(formatIsoToDdMmYyyy('1985-08-15'), '15/08/1985');
    assert.equal(formatIsoToDdMmYyyy('1990-01-05'), '05/01/1990');

    assert.equal(parseDdMmYyyyToIso('15/08/1985'), '1985-08-15');
    assert.equal(parseDdMmYyyyToIso('29/02/2024'), '2024-02-29'); // valid leap year
    assert.equal(parseDdMmYyyyToIso('29/02/2023'), null); // invalid non-leap year
    assert.equal(parseDdMmYyyyToIso('32/08/1985'), null);
    assert.equal(parseDdMmYyyyToIso('1985-08-15'), null);

    // Internal calculation engine still receives YYYY-MM-DD
    const iso = parseDdMmYyyyToIso('15/08/1985')!;
    const city = queryLocations('Varanasi', { limit: 1 })[0];
    const utcDate = localTimeToUtc(iso, '06:30', city);
    assert.ok(utcDate instanceof Date && !isNaN(utcDate.getTime()));
  });

  it('3. Birth Place resolves latitude, longitude, and IANA timezone internally via location-search without exposing coordinates on UI', () => {
    const results = queryLocations('Chamoli', { limit: 5 });
    assert.ok(results.length > 0);
    const chamoli = results[0];
    assert.equal(typeof chamoli.latitude, 'number');
    assert.equal(typeof chamoli.longitude, 'number');
    assert.equal(chamoli.timezoneId, 'Asia/Kolkata');

    const cleanLabel = formatBirthPlaceCleanLabel(chamoli);
    assert.ok(cleanLabel.includes('चमोली'));
    assert.ok(!cleanLabel.includes('UTC'));
    assert.ok(!cleanLabel.includes('°'));
    assert.ok(!cleanLabel.includes('Asia/Kolkata'));
  });

  it('4. कुंडली खोलें tab provides a search bar to quickly filter saved Kundlis by name', () => {
    assert.ok(kundliViewSource.includes('data-testid="kundli-tab-open"'), 'Must render कुंडली खोलें tab');
    assert.ok(kundliViewSource.includes('कुंडली खोलें'), 'Must display कुंडली खोलें tab label');
    assert.ok(kundliViewSource.includes('data-testid="saved-kundli-search-input"'), 'Must render search bar input inside कुंडली खोलें tab');

    const city = queryLocations('Varanasi', { limit: 1 })[0];
    const sampleKundlis: SavedKundli[] = [
      {
        id: 'k1',
        userId: 'guest_local',
        schemaVersion: 2,
        personName: 'गणेश बहुगुणा',
        birthDate: '1985-08-15',
        birthTime: '06:30',
        city,
        coordinates: { latitude: city.latitude, longitude: city.longitude },
        timezoneId: 'Asia/Kolkata',
        timezoneOffset: 5.5,
        ayanamsha: 'Lahiri',
        calculationSettings: { houseSystem: 'WholeSign', nodeType: 'Mean', defaultDivision: 1 },
        createdAt: '2026-10-20T00:00:00.000Z',
        updatedAt: '2026-10-20T00:00:00.000Z',
        savedAt: '2026-10-20T00:00:00.000Z'
      },
      {
        id: 'k2',
        userId: 'guest_local',
        schemaVersion: 2,
        personName: 'राधिका शर्मा',
        birthDate: '1992-04-10',
        birthTime: '14:20',
        city,
        coordinates: { latitude: city.latitude, longitude: city.longitude },
        timezoneId: 'Asia/Kolkata',
        timezoneOffset: 5.5,
        ayanamsha: 'Lahiri',
        calculationSettings: { houseSystem: 'WholeSign', nodeType: 'Mean', defaultDivision: 1 },
        createdAt: '2026-10-21T00:00:00.000Z',
        updatedAt: '2026-10-21T00:00:00.000Z',
        savedAt: '2026-10-21T00:00:00.000Z'
      },
      {
        id: 'k3',
        userId: 'guest_local',
        schemaVersion: 2,
        personName: 'Aditya Joshi',
        birthDate: '1998-11-05',
        birthTime: '09:15',
        city,
        coordinates: { latitude: city.latitude, longitude: city.longitude },
        timezoneId: 'Asia/Kolkata',
        timezoneOffset: 5.5,
        ayanamsha: 'Lahiri',
        calculationSettings: { houseSystem: 'WholeSign', nodeType: 'Mean', defaultDivision: 1 },
        createdAt: '2026-10-22T00:00:00.000Z',
        updatedAt: '2026-10-22T00:00:00.000Z',
        savedAt: '2026-10-22T00:00:00.000Z'
      }
    ];

    assert.equal(filterSavedKundlisByName(sampleKundlis, '').length, 3, 'Empty query returns all saved Kundlis');
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'गणेश').length, 1);
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'गणेश')[0].id, 'k1');
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'राधिका').length, 1);
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'राधिका')[0].id, 'k2');
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'aditya').length, 1, 'Case-insensitive Latin name match');
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'JOSHI')[0].id, 'k3');
    assert.equal(filterSavedKundlisByName(sampleKundlis, 'अज्ञात नाम').length, 0, 'Non-matching name returns empty list');
  });
});

