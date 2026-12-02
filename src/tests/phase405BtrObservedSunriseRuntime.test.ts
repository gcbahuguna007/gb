/**
 * Phase405 end-to-end BTR sunrise integration. Requires actual astronomy-engine
 * and tsx dependencies, never counted as a passed .mjs/unit test offline.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPanchang } from '../engine/astronomy.ts';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';

const city = { latitude: 28.6139, longitude: 77.2090, timezoneId: 'Asia/Kolkata', timezoneOffsetHours: 5.5 };
const baseInput = {
  date: new Date('2026-11-16T04:30:12.500Z'), gender: 'Male' as const,
  ...city, sunriseMinutes: 360, uncertaintyMinutes: 2,
  stepSeconds: 120, knownLifeEvents: []
};

test('Phase405 real BTR uses geometric UTC sunrise, ignoring obsolete 06:00 caller value', () => {
  const panchang = calculateDailyPanchang('2026-11-16', city.latitude, city.longitude, city.timezoneOffsetHours, city.timezoneId);
  const ts = panchang.astronomicalTimestamps;
  assert.equal(ts?.hinduSunriseObserved, true);
  assert.ok(Number.isFinite(ts?.hinduSunriseMs));
  const result = calculateBirthTimeRectification(baseInput);
  assert.equal(result.sunriseEvidence.baselineReferenceUtcMs, ts!.hinduSunriseMs);
  assert.equal(result.sunriseEvidence.baselineElapsedSeconds,
    (baseInput.date.getTime() - ts!.hinduSunriseMs!) / 1000);
  assert.ok(result.warnings.some(w => w.includes('अनुमानित सूर्योदय-मिनट उपयोग नहीं')));
  assert.ok(result.candidates.every(c => Number.isFinite(c.sunriseReferenceUtcMs)));
});

test('Phase405 real BTR candidate sweep across sunrise independently switches previous/current day', () => {
  const panchang = calculateDailyPanchang('2026-11-16', city.latitude, city.longitude, city.timezoneOffsetHours, city.timezoneId);
  const ts = panchang.astronomicalTimestamps;
  assert.equal(ts?.hinduSunriseObserved, true);
  assert.equal(ts?.previousHinduSunriseObserved, true);
  const birth = new Date(ts!.hinduSunriseMs! + 15_000);
  const result = calculateBirthTimeRectification({ ...baseInput, date: birth, sunriseMinutes: undefined });
  assert.equal(result.sunriseEvidence.baselineReferenceUtcMs, ts!.hinduSunriseMs);
  assert.equal(result.sunriseEvidence.baselineElapsedSeconds, 15);
  assert.equal(result.sunriseEvidence.crossedSunriseBoundary, true);
  assert.ok(result.candidates.some(c => c.sunriseReferenceUtcMs === ts!.previousHinduSunriseMs));
  assert.ok(result.candidates.some(c => c.sunriseReferenceUtcMs === ts!.hinduSunriseMs));
});
