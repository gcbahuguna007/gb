import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidBtrIanaZone, historicalBtrOffsetHours, resolveBtrTimezoneEvidence
} from '../engine/btrTimezoneEvidence.ts';

const at = (iso) => new Date(iso);

test('phase404: no timezone / no explicitly provided offset fails, never derives longitude/15', () => {
  assert.throws(() => resolveBtrTimezoneEvidence({ date: at('2020-01-01T00:00:00Z') }), /IANA.*UTC ऑफसेट.*देशांतर/);
});

test('phase404: invalid IANA must not silently fall back to explicit fixed offset', () => {
  assert.equal(isValidBtrIanaZone('Moon/Base'), false);
  assert.throws(() => resolveBtrTimezoneEvidence({
    date: at('2000-01-01T00:00:00Z'), timezoneId: 'Moon/Base', timezoneOffsetHours: 5.5
  }), /अमान्य IANA/);
});

test('phase404: India historical seconds differ from current offset when zone data supports it', () => {
  const old = resolveBtrTimezoneEvidence({ date: at('1900-01-01T00:00:00Z'), timezoneId: 'Asia/Kolkata', timezoneOffsetHours: 5.5 });
  const modern = resolveBtrTimezoneEvidence({ date: at('2020-01-01T00:00:00Z'), timezoneId: 'Asia/Kolkata', timezoneOffsetHours: 5.5 });
  assert.equal(old.method, 'IANA_HISTORICAL');
  assert.equal(old.historicalRulesVerified, true);
  assert.equal(modern.offsetHours, 5.5);
  // The IANA tzdata records historical India offsets with sub-minute seconds.
  assert.ok(Math.abs(old.offsetHours - 5.5) > 0.1, `got ${old.offsetHours}`);
  assert.ok(old.warningsHindi.some(w => w.includes('ऐतिहासिक')));
});

test('phase404: US DST spring/summer/winter IANA offsets use the birth UTC instant', () => {
  assert.equal(historicalBtrOffsetHours(at('2024-01-15T12:00:00Z'), 'America/New_York'), -5);
  assert.equal(historicalBtrOffsetHours(at('2024-07-15T12:00:00Z'), 'America/New_York'), -4);
  assert.equal(historicalBtrOffsetHours(at('2024-03-10T06:59:59Z'), 'America/New_York'), -5);
  assert.equal(historicalBtrOffsetHours(at('2024-03-10T07:00:00Z'), 'America/New_York'), -4);
});

test('phase404: UK winter/summer and Nepal quarter-hour zones preserved', () => {
  assert.equal(historicalBtrOffsetHours(at('2024-01-15T12:00:00Z'), 'Europe/London'), 0);
  assert.equal(historicalBtrOffsetHours(at('2024-07-15T12:00:00Z'), 'Europe/London'), 1);
  assert.equal(historicalBtrOffsetHours(at('2024-07-15T12:00:00Z'), 'Asia/Kathmandu'), 5.75);
});

test('phase404: explicit fixed UTC offset is accepted but cannot attest historical IANA rules', () => {
  const result = resolveBtrTimezoneEvidence({ date: at('2002-09-03T12:00:00Z'), timezoneOffsetHours: -3.5 });
  assert.equal(result.method, 'EXPLICIT_FIXED_OFFSET');
  assert.equal(result.offsetHours, -3.5);
  assert.equal(result.historicalRulesVerified, false);
  assert.ok(result.warningsHindi.some(w => /DST/.test(w)));
});

test('phase404: mismatched present-day offset is ignored in favor of historical IANA', () => {
  const result = resolveBtrTimezoneEvidence({ date: at('2024-07-15T12:00:00Z'), timezoneId: 'America/New_York', timezoneOffsetHours: -5 });
  assert.equal(result.offsetHours, -4);
  assert.equal(result.warningsHindi.length, 1);
});

test('phase404: reject offset, date, timezone injection and invalid historical input', () => {
  for (const offset of [NaN, Infinity, -15, 15]) {
    assert.throws(() => resolveBtrTimezoneEvidence({ date: at('2000-01-01Z'), timezoneOffsetHours: offset }), /अमान्य समय क्षेत्र/);
  }
  assert.throws(() => resolveBtrTimezoneEvidence({ date: new Date(NaN), timezoneId: 'UTC' }), /अमान्य UTC/);
  assert.throws(() => historicalBtrOffsetHours(at('2000-01-01Z'), 'invalid-name'), /अमान्य IANA/);
  assert.equal(isValidBtrIanaZone('  Asia/Kolkata  '), true);
});
