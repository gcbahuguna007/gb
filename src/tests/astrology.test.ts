import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  getLahiriAyanamsha,
  getJulianDay,
  formatDMS,
  normalizeDeg
} from '../engine/astronomy.ts';

import {
  calculateVedicCosmicTime,
  KALI_YUGA_YEARS,
  MAHAYUGA_YEARS,
  KALPA_YEARS,
  BRAHMA_LIFESPAN_YEARS
} from '../engine/vedicCosmicTime.ts';

import {
  calculateDivisionalChart,
  getVargaSignIndex
} from '../engine/vargaEngine.ts';

import {
  calculateKundliMatching
} from '../engine/matchmakingEngine.ts';

import {
  calculateBirthTimeRectification
} from '../engine/btrEngine.ts';

import {
  calculateAshtakavarga
} from '../engine/ashtakavargaEngine.ts';

test('Astronomical math: normalizeDeg and formatDMS', () => {
  assert.equal(normalizeDeg(370), 10);
  assert.equal(normalizeDeg(-30), 330);
  assert.equal(formatDMS(15.5), "15° 30' 00\"");
});

test('Astronomical calculations: Julian Day & Lahiri Ayanamsha', () => {
  // J2000.0: 2000-01-01 12:00 UTC = JD 2451545.0
  const jdJ2000 = getJulianDay(2000, 1, 1, 12);
  assert.equal(jdJ2000, 2451545.0);

  // Lahiri Ayanamsha around year 2000 is ~23.85°
  const aya2000 = getLahiriAyanamsha(jdJ2000);
  assert.ok(aya2000 > 23.8 && aya2000 < 24.0, `Ayanamsha ${aya2000} should be around 23.85°`);
});

test('Panchang: Tithi, Vara, Nakshatra, Yoga, Karana are within valid ranges', () => {
  const testDate = new Date('2026-10-18T06:00:00Z');
  const panchang = calculateDailyPanchang(testDate, 23.1765, 75.7885); // Ujjain

  assert.ok(panchang.tithi.number >= 1 && panchang.tithi.number <= 30, 'Tithi must be between 1 and 30');
  assert.ok(panchang.nakshatra.index >= 0 && panchang.nakshatra.index <= 26, 'Nakshatra index must be 0 to 26');
  assert.ok(panchang.yoga.index >= 0 && panchang.yoga.index <= 26, 'Yoga index must be 0 to 26');
  assert.ok(panchang.karana.index >= 0 && panchang.karana.index <= 59, 'Karana index must be valid');
  assert.ok(panchang.sunSign.index >= 0 && panchang.sunSign.index <= 11, 'Sun sign must be 0 to 11');
  assert.ok(panchang.moonSign.index >= 0 && panchang.moonSign.index <= 11, 'Moon sign must be 0 to 11');
});

test('Vedic Cosmic Time: BigInt accuracy and 14 Manus chronology', () => {
  const cosmic = calculateVedicCosmicTime(new Date('2026-10-18'));

  // 1. Durations
  assert.equal(cosmic.kaliYugaDuration, 432000n);
  assert.equal(cosmic.mahayugaDuration, 4320000n);
  assert.equal(cosmic.kalpaDuration, 4320000000n);
  assert.equal(cosmic.brahmaLifespanDuration, 311040000000000n);

  // 2. Kali Yuga elapsed must be around ~5,127 years in 2026
  assert.ok(cosmic.kaliYugaElapsedYears > 5100n && cosmic.kaliYugaElapsedYears < 5200n);
  assert.equal(cosmic.kaliYugaElapsedYears + cosmic.kaliYugaRemainingYears, 432000n);

  // 3. Kalpa elapsed must be ~1.972 billion years
  assert.ok(cosmic.kalpaElapsedYears > 1900000000n && cosmic.kalpaElapsedYears < 2000000000n);
  assert.equal(cosmic.kalpaElapsedYears + cosmic.kalpaRemainingYears, 4320000000n);

  // 4. Brahma 51st year (2nd Parardha)
  assert.equal(cosmic.currentBrahmaYear, 51);
  assert.equal(cosmic.currentParardha, 2);
  assert.equal(cosmic.currentMahayugaNumber, 28);
  assert.equal(cosmic.currentManu.index, 7);
  assert.equal(cosmic.all14Manus.length, 14);
});

test('Varga Engine: D1, D9 Navamsha, and D60 Shashtiamsha calculations', () => {
  // 0° Aries: D1=Aries (0), D9=Aries (0)
  assert.equal(getVargaSignIndex(0, 1), 0);
  assert.equal(getVargaSignIndex(0, 9), 0);

  // 10° Taurus (40° absolute): D1=Taurus (1). Earth sign starts at Capricorn (9). 10° is in 4th navamsha -> 9+3 = 12 mod 12 = 0 (Aries)
  assert.equal(getVargaSignIndex(40, 1), 1);
  assert.equal(getVargaSignIndex(40, 9), 0);

  // Check complete divisional chart generates 9 planets
  const testDate = new Date('2026-10-18T10:00:00Z');
  const { planets, ascendant } = calculateVedicPlanets(testDate, 28.6139, 77.209);
  const d9Chart = calculateDivisionalChart(planets, ascendant, 9);

  assert.equal(d9Chart.planets.length, 9);
  assert.equal(d9Chart.varga.code, 'D9');
  assert.ok(d9Chart.ascendant.signIndex >= 0 && d9Chart.ascendant.signIndex <= 11);
});

test('Kundli Matching: 36 Guna Milan scoring and boundaries', () => {
  // Test case with identical Moon longitudes (perfect match)
  const result = calculateKundliMatching(45.0, 45.0, 0, 10.0, 0, 10.0);

  assert.equal(result.maxPossiblePoints, 36);
  assert.ok(result.totalPointsObtained >= 18, 'Identical Moon match should have high score');
  assert.equal(result.gunas.length, 8, 'Must calculate all 8 Kootas');

  // Verify Varna is 1 point
  const varna = result.gunas.find(g => g.name === 'Varna')!;
  assert.equal(varna.maxPoints, 1);

  // Verify Nadi is 8 points
  const nadi = result.gunas.find(g => g.name === 'Nadi')!;
  assert.equal(nadi.maxPoints, 8);
});

test('Ashtakavarga: Sarvashtakavarga totals exactly 337 bindus', () => {
  const testDate = new Date('2026-10-18T12:00:00Z');
  const { planets, ascendant } = calculateVedicPlanets(testDate, 23.1765, 75.7885);
  const av = calculateAshtakavarga(planets, ascendant);

  assert.equal(av.totalBindus, 337, 'SAV total must equal the classical 337 bindus');
  assert.equal(av.bav.length, 7, 'Must have 7 planetary BAV tables');
  assert.equal(av.houseBindus.length, 12, 'Must evaluate all 12 houses');
});

test('BTR Engine: Tattva Shodhana verification', () => {
  const btr = calculateBirthTimeRectification({
    date: new Date('2026-10-18T08:30:00'),
    gender: 'Male',
    latitude: 23.1765,
    longitude: 75.7885
  });

  assert.ok(btr.originalTimeFormatted.length > 0);
  assert.ok(btr.suggestedRectifiedTimeFormatted.length > 0);
  assert.ok(btr.kundaResult.kundaNakshatra.length > 0);
});
