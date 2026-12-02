import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getMoonSunDifference, getSiderealMoonLongitude, getSiderealSunMoonSum } from '../engine/astronomy.ts';
import { CEREMONY_SHASTRIC_RULES, checkCeremonyMomentAngas, evaluateDateForCeremony } from '../engine/muhuratEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const delhi = OFFLINE_CITIES.find(city => city.name === 'New Delhi') || OFFLINE_CITIES[0];

describe('कार्य 75 — मुहूर्त नियम एवं समय-अंतराल की सुरक्षा', () => {
  it('checks moment tithi, nakshatra, yoga and karana from the actual instant, not sunrise values', () => {
    const moment = new Date('2026-11-08T13:17:00Z');
    const result = checkCeremonyMomentAngas(moment, CEREMONY_SHASTRIC_RULES.Vivah);
    assert.equal(result.tithiNumber, Math.floor(getMoonSunDifference(moment) / 12) + 1);
    assert.equal(result.nakshatraIndex, Math.floor(getSiderealMoonLongitude(moment) / (360/27)));
    assert.equal(result.yogaIndex, Math.floor(getSiderealSunMoonSum(moment) / (360/27)));
    assert.equal(result.karanaIndex, Math.floor(getMoonSunDifference(moment) / 6));
  });

  it('rejects an instant whose tithi or nakshatra is outside a selected ceremony rule', () => {
    const now = new Date('2026-11-08T13:17:00Z');
    const real = checkCeremonyMomentAngas(now, CEREMONY_SHASTRIC_RULES.Vivah);
    const rule = {
      ...CEREMONY_SHASTRIC_RULES.Vivah,
      allowedTithis: Array.from({ length: 30 }, (_, i) => i+1).filter(t => t !== real.tithiNumber),
      allowedNakshatras: Array.from({ length: 27 }, (_, i) => i).filter(n => n !== real.nakshatraIndex),
      prohibitedNakshatras: []
    };
    const invalid = checkCeremonyMomentAngas(now, rule);
    assert.equal(invalid.valid, false);
    assert.ok(invalid.rejected.includes('तिथि'));
    assert.ok(invalid.rejected.includes('नक्षत्र'));
  });

  it('does not claim final classical certification for marriage or house entry', () => {
    const marriage = evaluateDateForCeremony('2026-11-08', 'Vivah', delhi);
    const house = evaluateDateForCeremony('2026-11-08', 'Griha Pravesh', delhi);
    for (const report of [marriage, house]) {
      assert.equal(report.dateIso, '2026-11-08');
      assert.equal(typeof report.shastricChecks.tithiValid, 'boolean');
      assert.equal(typeof report.shastricChecks.nakshatraValid, 'boolean');
      assert.equal(typeof report.shastricChecks.sankrantiClear, 'boolean');
      if (!report.isEligible) assert.ok(report.rejectionReasons.length > 0);
      if (report.bestMuhurat) {
        assert.ok(['PARTIAL', 'UNVERIFIED'].includes(report.bestMuhurat.classicalSourceValidation || ''));
        assert.ok(report.bestMuhurat.notesHindi.includes('आरंभ, मध्य और अंत'));
      }
    }
  });

  it('rejects a polar winter house-entry muhurat without a real local sunrise', () => {
    const arctic = { ...delhi, latitude: 78.2, longitude: 15.63, timezone: 1, timezoneId: 'Arctic/Longyearbyen' };
    const result = evaluateDateForCeremony('2026-12-21', 'Griha Pravesh', arctic);
    assert.equal(result.isEligible, false);
    assert.ok(result.rejectionReasons.some(reason => reason.includes('सूर्योदय-सूर्यास्त अनुपलब्ध')));
  });

  it('shows a rule-by-rule explanation with rejection reasons on the muhurat screen', () => {
    const source = readFileSync('src/components/ShubhMuhuratViewer.tsx', 'utf8');
    assert.ok(source.includes('ceremony-date-rule-audit'));
    assert.ok(source.includes('ceremony-rule-checks'));
    assert.ok(source.includes('dateRuleAudit.rejectionReasons'));
    assert.ok(source.includes('evaluateDateForCeremony('));
  });
});
