/**
 * Regression Test Suite: Zero "Invalid argument" / Input Validation & Crash Prevention Audit
 *
 * Verifies:
 * 1. Date, Time, Timezone, Latitude, Longitude, and Calculation Parameters validation in timezoneEngine.ts
 * 2. null, undefined, NaN, out-of-range coordinates, and polar latitude (±90°) handling in astronomy.ts
 * 3. Panchang, Muhurat, Ephemeris, Ekadashi Parana, and Festival Muhurat validation
 * 4. Offline IndexedDB Date serialization safety against Invalid Date instances
 * 5. Vedic Cosmic Time BigInt(NaN) prevention
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  localTimeToUtc,
  utcToLocalDetails,
  validateCoordinates,
  resolveTimezoneOffset,
  getActiveAppLocation,
  setActiveAppLocation,
  parseAndValidateLocalDateParts,
  parseAndValidateLocalTimeParts,
  sanitizeCityLocation
} from '../engine/timezoneEngine.ts';
import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  calculateAscendant,
  findTithiCrossing,
  findNakshatraCrossing,
  findYogaCrossing
} from '../engine/astronomy.ts';
import {
  calculateMonthlyHinduCalendar,
  calculateCompleteDailyPanchangDetail,
  resolveLocalWallParts
} from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateFestivalMuhuratScreenData } from '../engine/festivalMuhuratScreenEngine.ts';
import { calculateAdvancedEkadashiParana } from '../engine/ekadashiParanaEngine.ts';
import { calculateVedicCosmicTime } from '../engine/vedicCosmicTime.ts';
import { serializeForIndexedDb, deserializeFromIndexedDb } from '../engine/indexedDbCacheEngine.ts';
import { OFFLINE_CITIES, type CityLocation } from '../engine/citiesData.ts';

const NEW_DELHI: CityLocation =
  OFFLINE_CITIES.find(c => c.name === 'New Delhi') || {
    name: 'New Delhi',
    hindiName: 'नई दिल्ली',
    state: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 5.5,
    timezoneId: 'Asia/Kolkata'
  };

test('1. timezoneEngine: Date, Time, Timezone, Latitude & Longitude strict validation and normalization', () => {
  // Valid YYYY-MM-DD and DD/MM/YYYY dates
  const d1 = parseAndValidateLocalDateParts('2026-11-08');
  assert.equal(d1.normalizedDateStr, '2026-11-08');
  const d2 = parseAndValidateLocalDateParts('08/11/2026');
  assert.equal(d2.normalizedDateStr, '2026-11-08');

  // Invalid calendar dates (e.g. Feb 30, month 13, empty string, NaN) throw clear error instead of returning NaN Date
  assert.throws(() => parseAndValidateLocalDateParts(''), /अमान्य दिनांक|अमान्य तिथि|Invalid/i);
  assert.throws(() => parseAndValidateLocalDateParts('2026-02-30'), /अमान्य कैलेंडर दिनांक|अमान्य कैलेंडर तिथि|Invalid/i);
  assert.throws(() => parseAndValidateLocalDateParts('2026-13-01'), /अमान्य दिनांक|अमान्य तिथि|Invalid/i);

  // Valid 24-hour and 12-hour AM/PM times
  const t1 = parseAndValidateLocalTimeParts('14:35:20');
  assert.equal(t1.hour, 14);
  assert.equal(t1.minute, 35);
  assert.equal(t1.second, 20);

  const t2 = parseAndValidateLocalTimeParts('02:30 PM');
  assert.equal(t2.hour, 14);
  assert.equal(t2.minute, 30);

  // Invalid times throw clear error
  assert.throws(() => parseAndValidateLocalTimeParts(''), /अमान्य समय|Invalid/i);
  assert.throws(() => parseAndValidateLocalTimeParts('25:00'), /अमान्य समय|Invalid/i);
  assert.throws(() => parseAndValidateLocalTimeParts('12:75'), /अमान्य समय|Invalid/i);

  // localTimeToUtc never returns an Invalid Date (NaN) for valid inputs and throws clear error on invalid inputs
  const utc = localTimeToUtc('2026-11-08', '18:00', NEW_DELHI);
  assert.ok(Number.isFinite(utc.getTime()), 'localTimeToUtc must return a finite Date');
  assert.throws(() => localTimeToUtc('', '12:00', NEW_DELHI), /अमान्य दिनांक|अमान्य तिथि/i);
  assert.throws(() => localTimeToUtc('2026-02-30', '12:00', NEW_DELHI), /अमान्य कैलेंडर दिनांक|अमान्य कैलेंडर तिथि/i);
  assert.throws(() => localTimeToUtc('2026-11-08', '99:99', NEW_DELHI), /अमान्य समय/i);

  // validateCoordinates rejects NaN, Infinity, and out-of-range coordinates
  assert.equal(validateCoordinates(28.6139, 77.209).valid, true);
  assert.equal(validateCoordinates(NaN, 77.209).valid, false);
  assert.equal(validateCoordinates(28.6139, Infinity).valid, false);
  assert.equal(validateCoordinates(95, 77.209).valid, false);
  assert.equal(validateCoordinates(28.6139, -190).valid, false);

  // sanitizeCityLocation repairs corrupted coordinates or timezone
  const sanitized = sanitizeCityLocation({
    name: 'Corrupted',
    hindiName: '',
    state: '',
    latitude: NaN,
    longitude: undefined as unknown as number,
    timezone: NaN
  });
  assert.ok(Number.isFinite(sanitized.latitude));
  assert.ok(Number.isFinite(sanitized.longitude));
  assert.ok(Number.isFinite(sanitized.timezone));
});

test('2. astronomy.ts: Ephemeris, Vedic Planets, Ascendant & Panchang reject invalid inputs cleanly and handle polar latitudes', () => {
  // Valid planetary calculation
  const validDate = new Date('2026-11-08T12:30:00Z');
  const chart = calculateVedicPlanets(validDate, NEW_DELHI.latitude, NEW_DELHI.longitude, 'Lahiri');
  assert.equal(chart.planets.length, 9);
  assert.ok(Number.isFinite(chart.ascendant.longitude));

  // Polar latitude (±90°) does not cause tan(90°) singularity or astronomy-engine Observer error
  const northPoleChart = calculateVedicPlanets(validDate, 90, 0, 'Lahiri');
  assert.ok(Number.isFinite(northPoleChart.ascendant.longitude));
  const southPoleAsc = calculateAscendant(120, -90, 23.439);
  assert.ok(Number.isFinite(southPoleAsc));

  // Invalid Date (new Date(NaN)) or out-of-range coordinates throw clear Hindi/English validation error instead of astronomy-engine internal crash
  assert.throws(
    () => calculateVedicPlanets(new Date(NaN), NEW_DELHI.latitude, NEW_DELHI.longitude),
    /अमान्य तिथि|Invalid Date/i
  );
  assert.throws(
    () => calculateVedicPlanets(validDate, NaN, NEW_DELHI.longitude),
    /अमान्य अक्षांश|Invalid coordinates/i
  );
  assert.throws(
    () => calculateVedicPlanets(validDate, 95, NEW_DELHI.longitude),
    /अमान्य अक्षांश|out of range/i
  );

  // calculateDailyPanchang validates Date/dateStr, latitude, longitude, and timezone
  const panchang = calculateDailyPanchang('2026-11-08', NEW_DELHI.latitude, NEW_DELHI.longitude, 5.5, 'Asia/Kolkata');
  assert.equal(panchang.tithi.number, 29); // Sunrise Tithi is Chaturdashi (29), transitioning to Amavasya (30) at 11:27 AM
  assert.ok(panchang.tithi.endTime.length > 0);

  assert.throws(
    () => calculateDailyPanchang('invalid-date', NEW_DELHI.latitude, NEW_DELHI.longitude, 5.5),
    /अमान्य दिनांक|अमान्य तिथि/i
  );
  assert.throws(
    () => calculateDailyPanchang('2026-11-08', NaN, NEW_DELHI.longitude, 5.5),
    /अमान्य अक्षांश/i
  );

  // Root-finding functions validate startDate and safely normalize target angles
  assert.throws(() => findTithiCrossing(new Date(NaN), 180, true), /अमान्य दिनांक|अमान्य तिथि|Invalid Date/i);
  assert.throws(() => findNakshatraCrossing(new Date(NaN), 40, true), /अमान्य दिनांक|अमान्य तिथि|Invalid Date/i);
  assert.throws(() => findYogaCrossing(new Date(NaN), 40, true), /अमान्य दिनांक|अमान्य तिथि|Invalid Date/i);
  assert.ok(Number.isFinite(findNakshatraCrossing(validDate, NaN, true).getTime()));
  assert.ok(Number.isFinite(findYogaCrossing(validDate, Infinity, true).getTime()));
});

test('3. Panchang, Muhurat, Ekadashi Parana & Cosmic Time Engines validate arguments cleanly', () => {
  // resolveLocalWallParts handles NaN timestamps and invalid timezone strings gracefully
  const wallParts = resolveLocalWallParts(NaN, NaN, 'Invalid/Timezone_Name');
  assert.ok(Number.isFinite(wallParts.year));
  assert.ok(Number.isFinite(wallParts.month));
  assert.ok(Number.isFinite(wallParts.day));

  // calculateMonthlyHinduCalendar rejects NaN year/month
  assert.throws(
    () => calculateMonthlyHinduCalendar(NaN, 11, NEW_DELHI),
    /Invalid year\/month/i
  );

  // calculateCompleteDailyPanchangDetail rejects invalid date strings
  assert.throws(
    () => calculateCompleteDailyPanchangDetail('2026-02-30', NEW_DELHI),
    /अमान्य कैलेंडर दिनांक|अमान्य कैलेंडर तिथि/i
  );

  // calculateFestivalMuhuratScreenData rejects empty/invalid date or NaN city coordinates
  assert.throws(
    () => calculateFestivalMuhuratScreenData('', NEW_DELHI),
    /अमान्य तिथि/i
  );
  assert.throws(
    () =>
      calculateFestivalMuhuratScreenData('2026-11-08', {
        ...NEW_DELHI,
        latitude: NaN
      }),
    /अमान्य स्थान निर्देशांक/i
  );

  // calculateAdvancedEkadashiParana rejects invalid date or NaN coordinates
  assert.throws(
    () => calculateAdvancedEkadashiParana('bad-date', NEW_DELHI),
    /अमान्य तिथि प्रारूप/i
  );

  // calculateVedicCosmicTime handles empty string without BigInt(NaN) crash and throws on invalid Date
  const cosmicDefault = calculateVedicCosmicTime('');
  assert.ok(cosmicDefault.kaliYugaElapsedYears > 5000n);
  assert.throws(() => calculateVedicCosmicTime(new Date(NaN)), /Invalid Date/i);

  // serializeForIndexedDb safely serializes Invalid Date without throwing RangeError: Invalid time value
  const serialized = serializeForIndexedDb({ badDate: new Date(NaN), goodDate: new Date('2026-11-08T00:00:00Z') });
  const revived = deserializeFromIndexedDb<{ badDate: Date; goodDate: Date }>(serialized);
  assert.ok(revived.badDate instanceof Date);
  assert.ok(Number.isFinite(revived.badDate.getTime()));
  assert.equal(revived.goodDate.toISOString(), '2026-11-08T00:00:00.000Z');
});
