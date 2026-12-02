import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateMonthlyHinduCalendar } from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateFestivalMuhuratScreenData } from '../engine/festivalMuhuratScreenEngine.ts';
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

const mumbai =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('mumbai')) || {
    name: 'Mumbai',
    hindiName: 'मुंबई',
    state: 'Maharashtra',
    country: 'India',
    latitude: 19.076,
    longitude: 72.8777,
    timezone: 5.5,
    timezoneId: 'Asia/Kolkata'
  };

const newYork =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('new york')) || {
    name: 'New York',
    hindiName: 'न्यूयॉर्क',
    state: 'NY',
    country: 'USA',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: -5,
    timezoneId: 'America/New_York'
  };

test('Festival Muhurat Screen — 3-Section Specification & Astronomical Accuracy Suite', async t => {
  const novCal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');

  await t.test('1. Exact 3 Sections & Required Fields for Lakshmi Puja / Diwali (2026-11-08)', () => {
    const diwaliRow = novCal.monthFestivals.find(r =>
      r.festivalSummaryHindi.includes('लक्ष्मी पूजा') || r.festivalSummaryHindi.includes('दीवाली')
    );
    assert.ok(diwaliRow, 'Diwali / Lakshmi Puja row must exist in November 2026');

    const lakshmiFest = diwaliRow.festivals.find(f => f.hindiName.includes('लक्ष्मी पूजा')) || diwaliRow.festivals[0];
    const screenData = calculateFestivalMuhuratScreenData(
      diwaliRow.dateStr,
      patiala,
      lakshmiFest,
      'लक्ष्मी पूजा',
      '12h'
    );

    // Section 1: प्रदोष काल मुहूर्त
    assert.equal(screenData.pradoshSection.sectionTitleHindi, 'प्रदोष काल मुहूर्त');
    assert.equal(screenData.pradoshSection.festivalTitleHindi, 'लक्ष्मी पूजा');
    assert.equal(screenData.pradoshSection.weekdayAndDateHindi, 'रविवार, नवम्बर 8, 2026');
    assert.equal(screenData.pradoshSection.mainPujaLabelHindi, 'लक्ष्मी पूजा मुहूर्त');
    assert.ok(
      screenData.pradoshSection.mainPujaTimeRangeHindi.includes('से') &&
        screenData.pradoshSection.mainPujaTimeRangeHindi.includes('तक'),
      `Expected time range with से...तक, got: ${screenData.pradoshSection.mainPujaTimeRangeHindi}`
    );
    assert.match(
      screenData.pradoshSection.mainPujaDurationHindi,
      /^अवधि - \d{2} घण्टा \d{2} मिनट$/,
      `Duration must match 'अवधि - XX घण्टा YY मिनट', got: ${screenData.pradoshSection.mainPujaDurationHindi}`
    );
    assert.equal(screenData.pradoshSection.pradoshKaalLabelHindi, 'प्रदोष काल');
    assert.ok(screenData.pradoshSection.pradoshKaalTimeRangeHindi.includes('से'));
    assert.equal(screenData.pradoshSection.vrishabhaKaalLabelHindi, 'वृषभ काल');
    assert.ok(screenData.pradoshSection.vrishabhaKaalTimeRangeHindi.includes('से'));
    assert.equal(screenData.pradoshSection.tithiStartLabelHindi, 'अमावस्या तिथि प्रारम्भ');
    assert.equal(screenData.pradoshSection.tithiEndLabelHindi, 'अमावस्या तिथि समाप्त');
    assert.ok(screenData.pradoshSection.tithiStartTimeHindi.includes('2026 को'));
    assert.ok(screenData.pradoshSection.tithiEndTimeHindi.includes('2026 को'));

    // Section 2: निशीथ काल मुहूर्त
    assert.equal(screenData.nishitaSection.sectionTitleHindi, 'निशीथ काल मुहूर्त');
    assert.equal(screenData.nishitaSection.mainPujaLabelHindi, 'मुख्य पूजा मुहूर्त');
    assert.ok(
      screenData.nishitaSection.mainPujaTimeRangeHindi.includes('से') &&
        screenData.nishitaSection.mainPujaTimeRangeHindi.includes('तक')
    );
    assert.match(
      screenData.nishitaSection.mainPujaDurationHindi,
      /^अवधि - \d{2} घण्टा \d{2} मिनट$/
    );
    assert.equal(screenData.nishitaSection.nishitaKaalLabelHindi, 'निशीथ काल');
    assert.ok(screenData.nishitaSection.nishitaKaalTimeRangeHindi.includes('से'));
    assert.equal(screenData.nishitaSection.simhaLagnaLabelHindi, 'सिंह लग्न');
    assert.ok(screenData.nishitaSection.simhaLagnaTimeRangeHindi.includes('से'));
    assert.equal(screenData.nishitaSection.tithiStartLabelHindi, 'अमावस्या तिथि प्रारम्भ');
    assert.equal(screenData.nishitaSection.tithiEndLabelHindi, 'अमावस्या तिथि समाप्त');

    // Section 3: चौघड़िया पूजा मुहूर्त
    assert.equal(screenData.chaughadiyaSection.sectionTitleHindi, 'चौघड़िया पूजा मुहूर्त');
    assert.equal(
      screenData.chaughadiyaSection.subHeadingHindi,
      'लक्ष्मी पूजा के लिए शुभ चौघड़िया मुहूर्त'
    );
    assert.equal(
      screenData.chaughadiyaSection.rows.length,
      5,
      'Must have all 5 periods: प्रातः, अपराह्न, सायाह्न, रात्रि, उषाकाल'
    );
    const periodKeys = screenData.chaughadiyaSection.rows.map(r => r.periodKey);
    assert.deepEqual(periodKeys, ['pratah', 'aparahna', 'sayahna', 'ratri', 'ushakaal']);
    for (const row of screenData.chaughadiyaSection.rows) {
      assert.ok(row.periodLabelHindi.includes('मुहूर्त ('));
      assert.ok(row.timeRangeHindi.includes('से') && row.timeRangeHindi.includes('तक'));
    }
  });

  await t.test('2. Every Festival in Monthly Calendar Opens Its Own Applicable Muhurat & Tithi', () => {
    assert.ok(novCal.monthFestivals.length >= 12);
    const seenMainLabels = new Set<string>();
    const seenTithiLabels = new Set<string>();

    for (const row of novCal.monthFestivals) {
      for (const fName of row.festivalNames) {
        const matchedFest = row.festivals.find(f => f.hindiName === fName) || row.festivals[0];
        const data = calculateFestivalMuhuratScreenData(
          row.dateStr,
          patiala,
          matchedFest,
          fName
        );

        assert.equal(data.festivalNameHindi, fName);
        assert.equal(data.pradoshSection.festivalTitleHindi, fName);
        assert.ok(data.pradoshSection.mainPujaLabelHindi.includes(fName));
        assert.ok(data.chaughadiyaSection.subHeadingHindi.includes(fName));
        assert.equal(data.chaughadiyaSection.rows.length, 5);

        seenMainLabels.add(data.pradoshSection.mainPujaLabelHindi);
        seenTithiLabels.add(data.pradoshSection.tithiStartLabelHindi);
      }
    }

    assert.ok(seenMainLabels.size >= 10, 'Different festivals must display their own festival-specific Muhurat headings');
    assert.ok(seenTithiLabels.size >= 6, 'Different festivals must calculate their own applicable Tithi start/end');
  });

  await t.test('3. Selected Location Recalculates All Muhurats & Tithi Timings Dynamically', () => {
    const diwaliRow = novCal.monthFestivals.find(r =>
      r.festivalSummaryHindi.includes('लक्ष्मी पूजा') || r.festivalSummaryHindi.includes('दीवाली')
    )!;
    const fest = diwaliRow.festivals[0];

    const patialaData = calculateFestivalMuhuratScreenData(diwaliRow.dateStr, patiala, fest, 'लक्ष्मी पूजा');
    const mumbaiData = calculateFestivalMuhuratScreenData(diwaliRow.dateStr, mumbai, fest, 'लक्ष्मी पूजा');
    const nyData = calculateFestivalMuhuratScreenData(diwaliRow.dateStr, newYork, fest, 'लक्ष्मी पूजा');

    // Patiala vs Mumbai have different sunrise/sunset & Lagna windows
    assert.notEqual(
      patialaData.pradoshSection.pradoshKaalTimeRangeHindi,
      mumbaiData.pradoshSection.pradoshKaalTimeRangeHindi,
      'Pradosh Kaal must change when location changes from Patiala to Mumbai'
    );
    assert.notEqual(
      patialaData.pradoshSection.vrishabhaKaalTimeRangeHindi,
      mumbaiData.pradoshSection.vrishabhaKaalTimeRangeHindi,
      'Vrishabha Kaal must change when location changes from Patiala to Mumbai'
    );

    // Patiala (IST) vs New York (EST) have different local Tithi start/end times
    assert.notEqual(
      patialaData.pradoshSection.tithiStartTimeHindi,
      nyData.pradoshSection.tithiStartTimeHindi,
      'Tithi start time must reflect the selected city timezone'
    );
  });

  await t.test('4. UI Purity: Festival Screen Contains ONLY the 3 Sections & Zero Puja Vidhi/Samagri/Katha', () => {
    const viewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );

    // Must include the dedicated Festival Muhurat Screen and its 3 sections in exact order
    const idxScreen = viewSource.indexOf('data-testid="festival-muhurat-screen"');
    const idxSec1 = viewSource.indexOf('data-testid="festival-section-pradosh-muhurat"');
    const idxSec2 = viewSource.indexOf('data-testid="festival-section-nishita-muhurat"');
    const idxSec3 = viewSource.indexOf('data-testid="festival-section-chaughadiya-muhurat"');

    assert.ok(idxScreen > 0, 'Must render festival-muhurat-screen');
    assert.ok(idxSec1 > idxScreen, 'Section 1 (प्रदोष काल मुहूर्त) must be inside festival-muhurat-screen');
    assert.ok(idxSec2 > idxSec1, 'Section 2 (निशीथ काल मुहूर्त) must follow Section 1');
    assert.ok(idxSec3 > idxSec2, 'Section 3 (चौघड़िया पूजा मुहूर्त) must follow Section 2');

    // Must NEVER render Puja Vidhi, Puja Samagri, or Vrat Katha in DailyPanchangView.tsx
    assert.ok(!viewSource.includes('पूजा सामग्री'), 'Must never display पूजा सामग्री');
    assert.ok(!viewSource.includes('पूजा विधि'), 'Must never display पूजा विधि');
    assert.ok(!viewSource.includes('व्रत कथा'), 'Must never display व्रत कथा');
    assert.ok(!viewSource.includes('resolveFestivalSamagriAndKatha'), 'Must not call resolveFestivalSamagriAndKatha');
  });

  await t.test('5. Ekadashi Classification & Parana Exclusivity: Only Ekadashi Tithi & Parana', () => {
    // Devotthan Ekadashi in Nov 2026
    const ekadashiRow = novCal.monthFestivals.find(r =>
      r.festivalSummaryHindi.includes('देवोत्थान एकादशी') || r.festivalSummaryHindi.includes('एकादशी')
    );
    assert.ok(ekadashiRow, 'Ekadashi row must exist in November 2026');

    const ekadashiFest =
      ekadashiRow.festivals.find(f => f.hindiName.includes('एकादशी')) || ekadashiRow.festivals[0];

    const data = calculateFestivalMuhuratScreenData(
      ekadashiRow.dateStr,
      patiala,
      ekadashiFest,
      ekadashiFest.hindiName
    );

    assert.equal(data.isEkadashi, true, 'Must be classified as Ekadashi');
    assert.equal(data.festivalType, 'ekadashi');
    assert.ok(data.ekadashiSection, 'ekadashiSection must be populated');

    // Must have Tithi start & end
    assert.equal(data.ekadashiSection.tithiStartLabelHindi, 'एकादशी तिथि प्रारम्भ');
    assert.equal(data.ekadashiSection.tithiEndLabelHindi, 'एकादशी तिथि समाप्त');
    assert.ok(data.ekadashiSection.tithiStartTimeHindi.includes('2026 को'));
    assert.ok(data.ekadashiSection.tithiEndTimeHindi.includes('2026 को'));

    // Must have Parana time range & date
    assert.ok(data.ekadashiSection.paranaDateHindi.length > 0);
    assert.ok(data.ekadashiSection.paranaTimeRangeHindi.includes('से'));
    assert.ok(data.ekadashiSection.paranaTimeRangeHindi.includes('तक'));
    assert.ok(data.ekadashiSection.hariVasaraEndHindi.length > 0);
    assert.ok(data.ekadashiSection.dwadashiEndHindi.length > 0);
    assert.ok(data.ekadashiSection.paranaRulesHindi.length > 0);

    // Verify UI view has the dedicated Ekadashi section testids
    const viewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );
    assert.ok(
      viewSource.includes('festival-section-ekadashi-parana'),
      'UI must have festival-section-ekadashi-parana'
    );
    assert.ok(
      viewSource.includes('festival-section-ekadashi-tithi'),
      'UI must have festival-section-ekadashi-tithi'
    );
  });
});
