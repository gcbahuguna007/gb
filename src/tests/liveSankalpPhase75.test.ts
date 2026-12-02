import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateLiveSankalpPanchang, calculateSankalpInstantAngas } from '../engine/liveSankalpPanchang.ts';
import { getMoonSunDifference, getSiderealMoonLongitude, getSiderealSunMoonSum, formatLocalTimeWithDayOffset } from '../engine/astronomy.ts';
import { utcToLocalDetails } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const newDelhi = OFFLINE_CITIES.find(x => x.name === 'New Delhi') || OFFLINE_CITIES[0];

describe('कार्य 75 — वर्तमान संकल्प और सूर्योदय पंचांग', () => {
  it('at-moment tithi, nakshatra, pada, yoga and karana agree with astronomical longitudes', () => {
    const instant = new Date('2026-11-08T11:13:45Z');
    const { atMoment, civilDay } = calculateLiveSankalpPanchang(instant, newDelhi);
    const elongation = getMoonSunDifference(instant);
    const moonLongitude = getSiderealMoonLongitude(instant);
    const yogaLongitude = getSiderealSunMoonSum(instant);
    assert.equal(atMoment.tithi.number, Math.floor(elongation / 12) + 1);
    assert.equal(atMoment.nakshatra.index, Math.floor(moonLongitude / (360/27)));
    assert.equal(atMoment.nakshatra.pada, Math.floor((moonLongitude % (360/27)) / (360/27) * 4) + 1);
    assert.equal(atMoment.yoga.index, Math.floor(yogaLongitude / (360/27)));
    assert.equal(atMoment.karana.index, Math.floor(elongation / 6));
    assert.equal(atMoment.sunrise, civilDay.sunrise);
    assert.ok(atMoment.nakshatra.endTime.length > 0);
  });

  it('the sunrise five angas match independently re-evaluated positions across India and overseas', () => {
    for (const placeName of ['New Delhi', 'Toronto', 'Sydney']) {
      const city = OFFLINE_CITIES.find(city => city.name === placeName);
      assert.ok(city, `${placeName} missing from core offline directory`);
      const day = calculateLiveSankalpPanchang(new Date('2026-06-15T12:00:00Z'), city).civilDay;
      const sunriseMs = day.astronomicalTimestamps?.sunriseMs;
      assert.ok(Number.isFinite(sunriseMs));
      const atSunrise = calculateSankalpInstantAngas(new Date(Number(sunriseMs)), day);
      assert.equal(day.tithi.number, atSunrise.tithi.number, `${placeName} tithi`);
      assert.equal(day.nakshatra.index, atSunrise.nakshatra.index, `${placeName} nakshatra`);
      assert.equal(day.nakshatra.pada, atSunrise.nakshatra.pada, `${placeName} nakshatra pada`);
      assert.equal(day.yoga.index, atSunrise.yoga.index, `${placeName} yoga`);
      assert.equal(day.karana.index, atSunrise.karana.index, `${placeName} karana`);
    }
  });

  it('before the local sunrise, uses previous sunrise-based lunar month and vara', () => {
    const instant = new Date('2026-11-08T00:00:00Z'); // 05:30 IST before Delhi sunrise
    const result = calculateLiveSankalpPanchang(instant, newDelhi);
    assert.equal(result.beforeTodaySunrise, true);
    assert.notEqual(result.sunriseDay.civilDate, result.civilDay.civilDate);
    assert.equal(result.atMoment.samvat.masaPurnimanta, result.sunriseDay.samvat.masaPurnimanta);
    assert.equal(result.atMoment.vara.hindiName, result.sunriseDay.vara.hindiName);
  });

  it('after local sunrise, uses same calendar day for sunrise-based elements', () => {
    const instant = new Date('2026-11-08T08:00:00Z');
    const result = calculateLiveSankalpPanchang(instant, newDelhi);
    assert.equal(result.beforeTodaySunrise, false);
    assert.strictEqual(result.sunriseDay, result.civilDay);
  });

  it('never carries an unrelated sunrise nakshatra Bhukta/Bhogya to a changed instant nakshatra', () => {
    const instant = new Date('2026-11-08T20:00:00Z');
    const result = calculateLiveSankalpPanchang(instant, newDelhi);
    if (result.sunriseDay.nakshatra.index !== result.atMoment.nakshatra.index) {
      assert.equal(result.atMoment.nakshatra.bhoga, undefined);
    }
  });

  it('local-day logic respects DST in Vancouver without using the host timezone', () => {
    const city = OFFLINE_CITIES.find(x => x.name === 'Vancouver')!;
    assert.ok(city);
    const instant = new Date('2026-11-01T08:30:00Z'); // repeated local hour
    const local = utcToLocalDetails(instant, city.timezoneId, city.timezone);
    assert.equal(local.day, 1);
    const result = calculateLiveSankalpPanchang(instant, city);
    assert.equal(result.beforeTodaySunrise, true);
    assert.equal(result.atMoment.tithi.number, Math.floor(getMoonSunDifference(instant) / 12) + 1);
  });

  it('does not mutate original daily Panchang values while deriving a moment', () => {
    const instant = new Date('2026-11-08T11:00:00Z');
    const { civilDay } = calculateLiveSankalpPanchang(instant, newDelhi);
    const prior = civilDay.nakshatra.index;
    const atMoment = calculateSankalpInstantAngas(new Date(instant.getTime() + 3600000), civilDay);
    assert.equal(civilDay.nakshatra.index, prior);
    assert.notStrictEqual(civilDay.nakshatra, atMoment.nakshatra);
  });

  it('does not mislabel DST 23-hour and 25-hour civil-day event times as another day', () => {
    const zone = 'America/New_York';
    const fallMidnightUtc = Date.parse('2026-11-01T04:00:00Z');
    assert.doesNotMatch(formatLocalTimeWithDayOffset(new Date('2026-11-02T04:30:00Z'), fallMidnightUtc, -4, zone), /\+1 दिन/);
    assert.match(formatLocalTimeWithDayOffset(new Date('2026-11-02T05:30:00Z'), fallMidnightUtc, -4, zone), /\+1 दिन/);
    const springMidnightUtc = Date.parse('2026-03-08T05:00:00Z');
    assert.doesNotMatch(formatLocalTimeWithDayOffset(new Date('2026-03-09T03:30:00Z'), springMidnightUtc, -5, zone), /\+1 दिन/);
    assert.match(formatLocalTimeWithDayOffset(new Date('2026-03-09T04:30:00Z'), springMidnightUtc, -5, zone), /\+1 दिन/);
  });

  it('does not silently certify a fabricated sunrise at polar latitudes', () => {
    const arctic = { ...newDelhi, name: 'Arctic test', latitude: 78.2, longitude: 15.63, timezone: 1, timezoneId: 'Arctic/Longyearbyen' };
    const result = calculateLiveSankalpPanchang(new Date('2026-12-21T12:00:00Z'), arctic);
    assert.equal(result.sunriseUnavailable, true);
  });

  it('shows visible live clock, location selection, date/time edit and now button', () => {
    const source = readFileSync('src/components/SankalpViewer.tsx', 'utf8');
    for (const key of ['sankalp-live-context','sankalp-date-input','sankalp-time-input','sankalp-location-trigger','sankalp-live-now']) {
      assert.ok(source.includes(key), `${key} control missing`);
    }
    assert.ok(source.includes('setLiveUtcMs(now.getTime())'));
    assert.ok(source.includes('isLiveMode ?'));
    assert.ok(source.includes("locationCity: (selectedCity.hindiName || selectedCity.name).split('(')[0].trim()"));
  });
});
