/** Phase388 regression — matching taxonomy, dasha boundary, BTR cache semantics. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { getVashyaCategoryFromLongitude } from '../engine/matchmakingEngine.ts';
import { resolveCurrentDashaSummary } from '../utils/kundliShareUtils.ts';
import { getBTRCacheKey } from '../engine/workerClient.ts';
import type { DashaPeriod } from '../engine/dashaEngine.ts';
import type { BTRInput } from '../engine/btrEngine.ts';

const period = (lord: string, start: string, end: string, subPeriods?: DashaPeriod[]): DashaPeriod => ({
  lord, hindiLord: lord, years: 1, startDate: new Date(start), endDate: new Date(end),
  startFormatted: start, endFormatted: end, isCurrent: false, subPeriods
});

test('Phase388: AI/Janma Vashya matches 5-type longitude taxonomy at both half-sign boundaries', () => {
  const samples: [number, string][] = [
    [0, 'Chatushpada'], [120, 'Vanachara'], [210, 'Keeta'],
    [240, 'Manava'], [254.999999, 'Manava'], [255, 'Chatushpada'],
    [270, 'Chatushpada'], [284.999999, 'Chatushpada'], [285, 'Jalachara'],
    [359.9999, 'Jalachara']
  ];
  for (const [longitude, expectedCode] of samples) {
    assert.equal(getVashyaCategoryFromLongitude(longitude).code, expectedCode, `${longitude}°`);
  }
});

test('Phase388: exported active dashas ignore stale isCurrent and use half-open boundaries', () => {
  const md1 = period('सूर्य', '2020-01-01T00:00:00Z', '2025-01-01T00:00:00Z', [
    period('चन्द्र', '2020-01-01T00:00:00Z', '2022-01-01T00:00:00Z'),
    period('मंगल', '2022-01-01T00:00:00Z', '2025-01-01T00:00:00Z')
  ]);
  md1.isCurrent = true; md1.subPeriods![0].isCurrent = true;
  const md2 = period('शुक्र', '2025-01-01T00:00:00Z', '2030-01-01T00:00:00Z', [
    period('बुध', '2025-01-01T00:00:00Z', '2030-01-01T00:00:00Z')
  ]);
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('2022-01-01T00:00:00Z'))?.antardashaLordHindi, 'मंगल');
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('2025-01-01T00:00:00Z'))?.mahadashaLordHindi, 'शुक्र');
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('2027-01-01T00:00:00Z'))?.antardashaLordHindi, 'बुध');
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('2030-01-01T00:00:00Z')), null);
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('2019-12-31T23:59:59Z')), null);
  assert.equal(resolveCurrentDashaSummary([md1, md2], new Date('invalid')), null);
});

test('Phase388: BTR cache key separates local seconds, settings, timezone, event day and notes', () => {
  const base: BTRInput = {
    date: new Date('2000-01-01T00:00:01Z'), gender: 'Male', latitude: 28.6139,
    longitude: 77.209, timezoneId: 'Asia/Kolkata', timezoneOffsetHours: 5.5,
    localHour: 5, localMinute: 30, localSecond: 1,
    sunriseMinutes: 420, uncertaintyMinutes: 15, stepSeconds: 60,
    ayanamsha: 'Lahiri', houseSystem: 'Placidus',
    knownLifeEvents: [{ event: 'Career', eventType: 'career', approxYear: 2021, month: 5, day: 10, notes: 'a' }]
  };
  const same = getBTRCacheKey(base);
  const changed: BTRInput[] = [
    { ...base, localSecond: 2 }, { ...base, date: new Date('2000-01-01T00:00:02Z') },
    { ...base, timezoneId: 'Asia/Kathmandu' }, { ...base, ayanamsha: 'Raman' },
    { ...base, houseSystem: 'Equal' }, { ...base, stepSeconds: 30 },
    { ...base, latitude: base.latitude + 0.000001 },
    { ...base, knownLifeEvents: [{ ...base.knownLifeEvents![0], day: 11 }] },
    { ...base, knownLifeEvents: [{ ...base.knownLifeEvents![0], notes: 'b' }] }
  ];
  for (const input of changed) assert.notEqual(getBTRCacheKey(input), same);
  assert.equal(getBTRCacheKey({ ...base }), same);
});
