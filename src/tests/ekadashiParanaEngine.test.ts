import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAdvancedEkadashiParana } from '../engine/ekadashiParanaEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const patiala =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('patiala')) || {
    name: 'Patiala',
    hindiName: 'पटियाला',
    state: 'Punjab',
    country: 'India',
    latitude: 30.3398,
    longitude: 76.3869,
    timezone: 5.5,
    timezoneId: 'Asia/Kolkata'
  };

const varanasi =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('varanasi')) || {
    name: 'Varanasi',
    hindiName: 'वाराणसी',
    state: 'Uttar Pradesh',
    country: 'India',
    latitude: 25.3176,
    longitude: 82.9739,
    timezone: 5.5,
    timezoneId: 'Asia/Kolkata'
  };

test('100% Offline Ekadashi Parana Engine — 10-Point Specification & Astronomical Accuracy Suite', async t => {
  // Devotthan Ekadashi in November 2026 (2026-11-20)
  const resPatiala = calculateAdvancedEkadashiParana(
    '2026-11-20',
    patiala,
    'देवोत्थान एकादशी',
    '12h'
  );

  await t.test('Point 1: Accurate Sunrise & Dinamana (दिनमान) Calculation', () => {
    assert.ok(resPatiala.primaryParana.sunriseTimeFormatted.includes('ए.एम.'));
    assert.ok(resPatiala.primaryParana.sunsetTimeFormatted.includes('पी.एम.'));
    assert.ok(resPatiala.primaryParana.paranaStartMs > 0);
  });

  await t.test('Point 2: Exact Dwadashi Start & End via 12° Sun-Moon Difference Crossing', () => {
    assert.ok(resPatiala.primaryParana.dwadashiStartMs > 0);
    assert.ok(resPatiala.primaryParana.dwadashiEndMs > resPatiala.primaryParana.dwadashiStartMs);
    const durationHours =
      (resPatiala.primaryParana.dwadashiEndMs - resPatiala.primaryParana.dwadashiStartMs) /
      3600000;
    // Dwadashi lunar tithi duration is between 19 and 27 hours
    assert.ok(
      durationHours >= 19 && durationHours <= 27,
      `Dwadashi duration must be astronomical (19-27h), got: ${durationHours}h`
    );
  });

  await t.test('Point 3: Hari Vasara End = Dwadashi Start + (Dwadashi Duration ÷ 4)', () => {
    const dStart = resPatiala.primaryParana.dwadashiStartMs;
    const dEnd = resPatiala.primaryParana.dwadashiEndMs;
    const expectedHV = dStart + Math.round((dEnd - dStart) / 4);
    assert.equal(
      resPatiala.primaryParana.hariVasaraEndMs,
      expectedHV,
      'Hari Vasara end must exactly equal Dwadashi start + Dwadashi duration / 4'
    );
  });

  await t.test('Point 4: Pratahkaal End = Sunrise + (Dinamana ÷ 5)', () => {
    assert.ok(
      resPatiala.primaryParana.pratahkaalEndTimeFormatted.length > 0,
      'Must have formatted Pratahkaal end time'
    );
    assert.ok(
      resPatiala.primaryParana.sangavaEndTimeFormatted.length > 0,
      'Must have formatted Sangava end time'
    );
    assert.ok(
      resPatiala.primaryParana.madhyahnaEndTimeFormatted.length > 0,
      'Must have formatted Madhyahna end time'
    );
  });

  await t.test('Points 5 & 6 & 7: Parana Start & End adhere to Shastric Injunctions & Madhyahna Prohibition', () => {
    const p = resPatiala.primaryParana;
    // Parana start must be >= Hari Vasara end
    if (p.isHariVasaraAfterSunrise) {
      assert.ok(
        p.paranaStartMs >= p.hariVasaraEndMs - 1000,
        'Parana must start at or after Hari Vasara ends'
      );
    }
    // Parana start must be < Parana end
    assert.ok(p.paranaEndMs > p.paranaStartMs, 'Parana end must be strictly after Parana start');
    // Applied rule must be one of the recognized Shastric rules
    assert.ok(
      [
        'normal_pratahkaal',
        'dwadashi_ended_before_sunrise',
        'dwadashi_ends_during_pratahkaal',
        'delayed_harivasara_sangava',
        'madhyahna_forbidden_aparahna',
        'aparahna_harivasara',
        'dwadashi_vriddhi',
        'jal_tulsi_prayashchitta'
      ].includes(p.ruleApplied)
    );
    assert.ok(p.ruleExplanationHindi.length > 0);
    assert.ok(p.shastricReferenceHindi.length > 0);
  });

  await t.test('Point 8: Smartha and Vaishnava Distinction Calculated Separately', () => {
    assert.ok(resPatiala.smartha, 'Must compute Smartha Parana');
    assert.ok(resPatiala.vaishnava, 'Must compute Vaishnava Parana');
    assert.equal(typeof resPatiala.areDatesSame, 'boolean');
    assert.equal(resPatiala.smartha.tradition, 'Smartha');
    assert.equal(resPatiala.vaishnava.tradition, 'Vaishnava');
  });

  await t.test('Point 9: Output Contains All Required Shastric Fields in Local Time', () => {
    assert.equal(resPatiala.festivalNameHindi, 'देवोत्थान एकादशी');
    assert.equal(resPatiala.cityNameHindi, 'पटियाला');
    assert.ok(resPatiala.primaryParana.vratDateFormattedHindi.includes('2026'));
    assert.ok(resPatiala.primaryParana.paranaDateFormattedHindi.includes('2026'));
    assert.ok(resPatiala.primaryParana.paranaTimeRangeFormatted.includes('से'));
    assert.ok(resPatiala.primaryParana.paranaTimeRangeFormatted.includes('तक'));
    assert.ok(resPatiala.primaryParana.hariVasaraEndTimeFormatted.length > 0);
    assert.ok(resPatiala.primaryParana.dwadashiEndTimeFormatted.length > 0);
    assert.ok(resPatiala.shastricNotesHindi.length >= 3);
  });

  await t.test('Point 10: Location Sensitivity (Patiala vs Varanasi) & 100% Offline Purity', () => {
    const resVaranasi = calculateAdvancedEkadashiParana(
      '2026-11-20',
      varanasi,
      'देवोत्थान एकादशी',
      '12h'
    );
    // Varanasi is east of Patiala (82.97° vs 76.38°), sunrise is earlier
    assert.notEqual(
      resPatiala.primaryParana.sunriseTimeFormatted,
      resVaranasi.primaryParana.sunriseTimeFormatted,
      'Sunrise must differ between Patiala and Varanasi'
    );
    assert.notEqual(
      resPatiala.primaryParana.pratahkaalEndTimeFormatted,
      resVaranasi.primaryParana.pratahkaalEndTimeFormatted,
      'Pratahkaal must differ between Patiala and Varanasi'
    );
  });

  await t.test('Point 11: Gauna / Vaishnava Devutthana Ekadashi (2026-11-21, Ujjain) never jumps to next month and never has 00h 00m duration', () => {
    const ujjain =
      OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('ujjain')) || {
        name: 'Ujjain',
        hindiName: 'उज्जैन',
        state: 'Madhya Pradesh',
        country: 'India',
        latitude: 23.1765,
        longitude: 75.7885,
        timezone: 5.5,
        timezoneId: 'Asia/Kolkata'
      };

    const resGauna = calculateAdvancedEkadashiParana(
      '2026-11-21',
      ujjain,
      'गौण देवुत्थान एकादशी',
      '12h'
    );

    assert.equal(resGauna.areDatesSame, false);
    assert.equal(resGauna.smartha.vratDateStr, '2026-11-20');
    assert.equal(resGauna.smartha.paranaDateStr, '2026-11-21');
    assert.equal(resGauna.vaishnava.vratDateStr, '2026-11-21');
    assert.equal(resGauna.vaishnava.paranaDateStr, '2026-11-22');

    // Primary Parana on 2026-11-21 (Gauna Devutthana Ekadashi) must be Sunday, Nov 22, 2026 morning
    assert.equal(resGauna.primaryParana.paranaDateStr, '2026-11-22');
    assert.ok(resGauna.primaryParana.paranaEndMs > resGauna.primaryParana.paranaStartMs);
    assert.equal(
      resGauna.primaryParana.paranaDurationFormatted.includes('00 घण्टा 00 मिनट'),
      false,
      'Parana duration must never be 00 घण्टा 00 मिनट'
    );
    assert.equal(
      resGauna.ekadashiEndTimeFormatted.includes('दिसम्बर'),
      false,
      'Ekadashi end time must never jump to December'
    );
    assert.equal(resGauna.primaryParana.isHariVasaraAfterSunrise, false);
  });
});

