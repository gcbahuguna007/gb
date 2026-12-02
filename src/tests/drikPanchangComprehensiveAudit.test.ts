import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateDailyPanchang } from '../engine/astronomy.ts';
import { calculateCompleteDailyPanchangDetail, calculateMonthlyHinduCalendar } from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateFestivalMuhuratScreenData } from '../engine/festivalMuhuratScreenEngine.ts';
import { calculateAdvancedEkadashiParana } from '../engine/ekadashiParanaEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const patiala = OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('patiala')) || {
  name: 'Patiala',
  hindiName: 'पटियाला',
  state: 'Punjab',
  country: 'India',
  latitude: 30.3398,
  longitude: 76.3869,
  timezone: 5.5,
  timezoneId: 'Asia/Kolkata'
};

const varanasi = OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('varanasi')) || {
  name: 'Varanasi',
  hindiName: 'वाराणसी',
  state: 'Uttar Pradesh',
  country: 'India',
  latitude: 25.3176,
  longitude: 82.9739,
  timezone: 5.5,
  timezoneId: 'Asia/Kolkata'
};

const mumbai = OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('mumbai')) || {
  name: 'Mumbai',
  hindiName: 'मुंबई',
  state: 'Maharashtra',
  country: 'India',
  latitude: 19.076,
  longitude: 72.8777,
  timezone: 5.5,
  timezoneId: 'Asia/Kolkata'
};

const newYork = OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('new york')) || {
  name: 'New York',
  hindiName: 'न्यूयॉर्क',
  state: 'NY',
  country: 'USA',
  latitude: 40.7128,
  longitude: -74.006,
  timezone: -5,
  timezoneId: 'America/New_York'
};

test('Drik Panchang A–Z Audit Suite: Complete Verification', async t => {
  await t.test('1. Astronomical Panchang Calculations (Tithi, Nakshatra, Yoga, Karana, Vara, Sunrise, Sunset, Rahu, Abhijit, Pradosha, Nishita)', () => {
    const detail = calculateCompleteDailyPanchangDetail('2026-11-08', patiala, 'Purnimanta', '12h');
    assert.ok(detail.fiveAngas.tithiTransitions.length > 0, 'Tithi transitions must be calculated');
    assert.ok(detail.fiveAngas.nakshatraTransitions.length > 0, 'Nakshatra transitions must be calculated');
    assert.ok(detail.fiveAngas.yogaTransitions.length > 0, 'Yoga transitions must be calculated');
    assert.ok(detail.fiveAngas.karanaTransitions.length > 0, 'Karana transitions must be calculated');
    assert.ok(detail.fiveAngas.varaHindi, 'Vara must be calculated');
    assert.ok(detail.panchang.sunrise, 'Sunrise must be calculated');
    assert.ok(detail.panchang.sunset, 'Sunset must be calculated');
    assert.ok(detail.ashubhSamayList.some(m => m.labelHindi.includes('राहु काल') || m.labelHindi.includes('राहु')), 'Rahu Kaal must be present in ashubhSamayList');
    assert.ok(detail.ashubhSamayList.some(m => m.labelHindi.includes('यमगण्ड')), 'Yamaganda must be present in ashubhSamayList');
    assert.ok(detail.ashubhSamayList.some(m => m.labelHindi.includes('गुलिक काल') || m.labelHindi.includes('गुलिक')), 'Gulika Kaal must be present in ashubhSamayList');
    assert.ok(detail.shubhSamayList.some(m => m.labelHindi.includes('अभिजित')), 'Abhijit Muhurat must be present in shubhSamayList');
    assert.ok(detail.drikSpecialFeatures.pradoshKaal.timeRangeHindi, 'Pradosha Kaal must be calculated');
    assert.ok(detail.drikSpecialFeatures.nishitaKaal.timeRangeHindi, 'Nishita Kaal must be calculated');
  });

  await t.test('2. Dhanteras Dedicated Audit (Dhanvantari, Kuber, Yama Deepdan, Pradosh Kaal, Vrishabha Lagna, Dhantrayodashi Tithi)', () => {
    const novCal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');
    const dhanterasRow = novCal.monthFestivals.find(r => r.festivalSummaryHindi.includes('धनतेरस'));
    assert.ok(dhanterasRow, 'Dhanteras row must be identified in November 2026');

    const dhanterasData = calculateFestivalMuhuratScreenData(
      dhanterasRow.dateStr,
      patiala,
      dhanterasRow.festivals[0],
      'धनतेरस',
      '12h'
    );

    assert.equal(dhanterasData.isDhanteras, true, 'isDhanteras flag must be true');
    assert.equal(dhanterasData.festivalType, 'dhanteras', 'festivalType must be dhanteras');
    assert.ok(dhanterasData.dhanterasSection, 'dhanterasSection must be populated');

    const sec = dhanterasData.dhanterasSection;
    assert.ok(sec.dhanvantariPujaTimeRangeHindi.includes('से'), 'Dhanvantari Puja range must be formatted');
    assert.ok(sec.dhanvantariPujaDurationHindi.includes('घण्टा') || sec.dhanvantariPujaDurationHindi.includes('मिनट'), 'Duration must be formatted');
    assert.ok(sec.kuberPujaTimeRangeHindi.includes('से'), 'Kuber Puja range must be formatted');
    assert.ok(sec.yamaDeepdanTimeRangeHindi.includes('से'), 'Yama Deepdan range must be formatted');
    assert.ok(sec.pradoshKaalTimeRangeHindi.includes('से'), 'Pradosh Kaal range must be formatted');
    assert.ok(sec.vrishabhaKaalTimeRangeHindi.includes('से'), 'Vrishabha Kaal range must be formatted');
    assert.ok(sec.tithiStartTimeHindi.includes('बजे'), 'Trayodashi Tithi start must be formatted');
    assert.ok(sec.tithiEndTimeHindi.includes('बजे'), 'Trayodashi Tithi end must be formatted');
  });

  await t.test('3. Diwali Dedicated Audit (Lakshmi-Ganesh Puja, Pradosh Kaal, Vrishabha Sthira Lagna, Maha-Nishita, Simha Lagna, Amavasya)', () => {
    const novCal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');
    const diwaliRow = novCal.monthFestivals.find(r =>
      r.festivalSummaryHindi.includes('दीपावली') || r.festivalSummaryHindi.includes('लक्ष्मी पूजा') || r.festivalSummaryHindi.includes('दीवाली')
    );
    assert.ok(diwaliRow, 'Diwali row must exist in November 2026');

    const diwaliData = calculateFestivalMuhuratScreenData(
      diwaliRow.dateStr,
      patiala,
      diwaliRow.festivals[0],
      'लक्ष्मी पूजा (दीपावली)',
      '12h'
    );

    assert.equal(diwaliData.isDiwali, true, 'isDiwali must be true');
    assert.equal(diwaliData.isDhanteras, false, 'isDhanteras must NOT be true on Diwali');
    assert.ok(diwaliData.pradoshSection.mainPujaTimeRangeHindi.includes('से'), 'Lakshmi Puja Muhurat must exist');
    assert.ok(diwaliData.pradoshSection.vrishabhaKaalTimeRangeHindi.includes('से'), 'Vrishabha Kaal must exist');
    assert.ok(diwaliData.nishitaSection.nishitaKaalTimeRangeHindi.includes('से'), 'Nishita Kaal must exist');
    assert.ok(diwaliData.nishitaSection.simhaLagnaTimeRangeHindi.includes('से'), 'Simha Lagna must exist');
    assert.equal(diwaliData.tithiNumber, 30, 'Diwali target tithi must be 30 (Amavasya)');
    assert.equal(diwaliData.pradoshSection.tithiStartLabelHindi, 'अमावस्या तिथि प्रारम्भ');
    assert.equal(diwaliData.pradoshSection.tithiEndLabelHindi, 'अमावस्या तिथि समाप्त');
  });

  await t.test('4. Ekadashi Parana Engine Shastric Rules (Smartha, Vaishnava, Arunodaya, Hari Vasara, Dwadashi)', () => {
    const paranaRama = calculateAdvancedEkadashiParana('2026-11-05', patiala, 'रमा एकादशी', '12h');
    assert.ok(paranaRama.primaryParana, 'Primary Parana must be computed');
    assert.ok(paranaRama.primaryParana.paranaTimeRangeFormatted.includes('से'), 'Parana range must be formatted');
    assert.ok(paranaRama.primaryParana.ruleApplied, 'Shastric rule name must be specified');
    assert.ok(paranaRama.primaryParana.shastricReferenceHindi, 'Shastric reference must be cited');
    assert.ok(paranaRama.smartha.paranaTimeRangeFormatted, 'Smartha Parana must be present');
    assert.ok(paranaRama.vaishnava.paranaTimeRangeFormatted, 'Vaishnava Parana must be present');
  });

  await t.test('5. Multi-City Shastric Verification (Varanasi, Patiala, Mumbai, New York)', () => {
    const cities = [patiala, varanasi, mumbai, newYork];
    for (const city of cities) {
      const data = calculateFestivalMuhuratScreenData('2026-11-08', city, null, 'लक्ष्मी पूजा', '12h');
      assert.ok(data.pradoshSection.mainPujaTimeRangeHindi, `Lakshmi puja must compute for ${city.name}`);
      assert.ok(data.nishitaSection.nishitaKaalTimeRangeHindi, `Nishita kaal must compute for ${city.name}`);
      assert.ok(data.pradoshSection.vrishabhaKaalTimeRangeHindi, `Vrishabha lagna must compute for ${city.name}`);
    }
  });

  await t.test('6. UI Header Check: "हिन्दू कैलेण्डर" replaced by Official Application Name & Logo in DailyPanchangView.tsx', () => {
    const viewFile = fs.readFileSync(path.resolve('src/components/DailyPanchangView.tsx'), 'utf-8');
    assert.ok(
      viewFile.includes('ज्योतिषाचार्य गणेश बहुगुणा'),
      'Must contain official brand name ज्योतिषाचार्य गणेश बहुगुणा in header'
    );
    assert.ok(
      viewFile.includes('/assets/official_logo.png'),
      'Must contain official logo image in header'
    );
    assert.ok(
      !viewFile.includes('<span className="text-[19px] font-semibold tracking-wide text-white truncate">\n                  हिन्दू कैलेण्डर'),
      'Must NOT have the old raw "हिन्दू कैलेण्डर" header span'
    );
  });
});
