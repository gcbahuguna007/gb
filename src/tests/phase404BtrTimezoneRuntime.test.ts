/** Phase404 integration gate — requires installed astronomy-engine + tsx dependencies. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';

const base = {
  date: new Date('1992-10-24T03:12:00Z'), gender: 'Male' as const,
  latitude: 23.1765, longitude: 75.7885,
  sunriseMinutes: 365, uncertaintyMinutes: 2, stepSeconds: 120,
  knownLifeEvents: []
};

test('Phase404 full BTR engine refuses unavailable and invalid timezones before astronomy', () => {
  assert.throws(() => calculateBirthTimeRectification(base), /देशांतर से समय-क्षेत्र नहीं निकाला जाएगा/);
  assert.throws(() => calculateBirthTimeRectification({
    ...base, timezoneId: 'Wrong/Invalid', timezoneOffsetHours: 5.5
  }), /अमान्य IANA/);
});

test('Phase404 full BTR engine flags fixed-only offset and cannot claim exact time', () => {
  const result = calculateBirthTimeRectification({ ...base, timezoneOffsetHours: 5.5 });
  assert.equal(result.isExactClaimAllowed, false);
  assert.ok(result.warnings.some(w => w.includes('ऐतिहासिक DST')));
});

test('Phase404 local birth conversion rejects DST gaps and folds instead of picking a guessed time', () => {
  assert.throws(() => localTimeToUtc('2024-03-10', '02:30:00', { timezoneId: 'America/New_York' }), /NONEXISTENT_LOCAL_TIME/);
  assert.throws(() => localTimeToUtc('2024-11-03', '01:30:00', { timezoneId: 'America/New_York' }), /AMBIGUOUS_LOCAL_TIME/);
  const resolved = localTimeToUtc('1900-01-01', '05:21:10', { timezoneId: 'Asia/Kolkata' });
  assert.equal(resolved.toISOString(), '1900-01-01T00:00:00.000Z');
});
