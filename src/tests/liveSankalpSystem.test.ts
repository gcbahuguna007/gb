/**
 * Unit & Integration Tests for Live Panchang & Live Sankalp Auto-Refresh System
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPanchang } from '../engine/astronomy.ts';
import { generateVedicSankalp } from '../engine/sankalpEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import fs from 'node:fs';
import path from 'node:path';
const NEW_DELHI = OFFLINE_CITIES[0];

describe('Live Panchang & Sankalp System', () => {
  it('refreshes live Sankalp when the document becomes visible again', () => {
    const source = fs.readFileSync(path.resolve('src/components/SankalpViewer.tsx'), 'utf8');
    assert.match(source, /document\.addEventListener\('visibilitychange', handleAppResumeOrFocus\)/);
    assert.match(source, /document\.removeEventListener\('visibilitychange', handleAppResumeOrFocus\)/);
    assert.match(source, /window\.addEventListener\('focus', handleAppResumeOrFocus\)/);
    assert.match(source, /setInterval\(\(\) => \{/);
  });
  it('should generate Sankalp directly from PanchangInfo as Single Source of Truth', () => {
    const testDate = new Date('2026-11-05T12:00:00Z');
    const panchang = calculateDailyPanchang(
      testDate,
      NEW_DELHI.latitude,
      NEW_DELHI.longitude,
      NEW_DELHI.timezone,
      NEW_DELHI.timezoneId
    );

    const sankalp = generateVedicSankalp(
      {
        name: 'रमेश शर्मा',
        gotra: 'कश्यप',
        locationCity: 'नई दिल्ली',
        locationStateOrCountry: 'दिल्ली',
        ritualPurpose: 'Sarva Karya Siddhi',
        date: testDate,
        latitude: NEW_DELHI.latitude,
        longitude: NEW_DELHI.longitude
      },
      panchang
    );

    // Verify Panchang sequence values match PanchangInfo exactly
    assert.ok(sankalp.sanskritMantra.includes('वीर विक्रमादित्यनृपते'), 'Mantra must include Vikram Samvat');
    assert.ok(sankalp.sanskritMantra.includes(String(panchang.samvat.vikramSamvat)), 'Must match Vikram Samvat year from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.samvat.samvatsaraHindiName), 'Must match Samvatsara name from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.tithi.hindiName), 'Must match Tithi from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.vara.hindiName), 'Must match Vara from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.nakshatra.hindiName), 'Must match Nakshatra from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.yoga.hindiName), 'Must match Yoga from PanchangInfo');
    assert.ok(sankalp.sanskritMantra.includes(panchang.karana.hindiName), 'Must match Karana from PanchangInfo');

    // Check cosmic breakdown table
    assert.equal(sankalp.cosmicBreakdown.tithi, panchang.tithi.hindiName);
    assert.equal(sankalp.cosmicBreakdown.vara, panchang.vara.hindiName);
    assert.equal(sankalp.cosmicBreakdown.yoga, panchang.yoga.hindiName);
    assert.equal(sankalp.cosmicBreakdown.karana, panchang.karana.hindiName);
  });

  it('should handle missing values gracefully without guessing or crashing', () => {
    const minimalPanchang: any = {
      tithi: { hindiName: 'एकादशी', pakshaHindi: 'शुक्ल पक्ष', paksha: 'Shukla' },
      vara: { hindiName: 'गुरुवार' },
      nakshatra: { hindiName: 'पुनर्वसु', pada: 2 },
      yoga: { hindiName: 'सिद्धि' },
      karana: { hindiName: 'बव' },
      samvat: { vikramSamvat: 2083, samvatsaraHindiName: 'सिद्धार्थी', shakaSamvat: 1948, rituHindi: 'हेमन्त', masaPurnimanta: 'मार्गशीर्ष' },
      sauraVivaran: { ayanaHindi: 'उत्तरायण', golaHindi: 'उत्तर गोल', sauraPravishtaFormatted: '15 प्रविष्टे' },
      sunSign: { hindiName: 'वृश्चिक', degFormatted: '10°12\'00"' },
      moonSign: { hindiName: 'मिथुन', degFormatted: '18°45\'00"' },
      jupiterSign: { hindiName: 'कर्क', degFormatted: '05°30\'00"' }
    };

    const sankalp = generateVedicSankalp(
      {
        name: 'अमुक',
        gotra: 'कश्यप',
        locationCity: 'उज्जैन',
        locationStateOrCountry: 'मध्य प्रदेश',
        ritualPurpose: 'Vrat Sankalp',
        date: new Date()
      },
      minimalPanchang
    );

    assert.ok(sankalp.sanskritMantra.includes('एकादशी'), 'Must render एकादशी');
    assert.ok(sankalp.sanskritMantra.includes('गुरुवार'), 'Must render गुरुवार');
    assert.ok(sankalp.sanskritMantra.includes('पुनर्वसु'), 'Must render पुनर्वसु');
  });
});
