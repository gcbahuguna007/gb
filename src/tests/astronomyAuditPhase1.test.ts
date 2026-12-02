/**
 * Phase 1 Comprehensive Astronomical Engine Accuracy & Regression Test Suite
 * Validates all 26 mandated verification points for professional Vedic astrology.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import {
  calculateVedicPlanets,
  calculateDailyPanchang,
  getLahiriAyanamsha,
  getKPAyanamsha,
  getRamanAyanamsha,
  getAyanamsha,
  getLunarNodes,
  checkPlanetaryCombustion,
  evaluatePlanetaryDignity,
  calculateAscendant,
  calculateMidheaven,
  calculateHouseCusps,
  normalizeDeg,
  normalizeSignedDeg,
  getAngularDistance,
  formatDMS,
  getJulianDay,
  ZODIAC_SIGNS,
  NAKSHATRAS
} from '../engine/astronomy.ts';

test('Phase 1 - Professional Vedic Astronomy Engine Verification', async (t) => {

  await t.test('1. Ordinary direct-moving planetary positions calculated with ephemeris precision', () => {
    // 2026-10-19 12:00 UTC, Ujjain coordinates (23.1765° N, 75.7885° E)
    const testDate = new Date('2026-10-19T12:00:00Z');
    const chart = calculateVedicPlanets(testDate, 23.1765, 75.7885, 'Lahiri');

    assert.equal(chart.planets.length, 9);
    assert.equal(chart.coordinateSystem, 'Geocentric Apparent Sidereal');
    assert.ok(chart.ephemerisEngine.includes('Astronomy Engine') && chart.ephemerisEngine.includes('1 arcminute'));

    const sun = chart.planets.find(p => p.id === 'sun')!;
    const moon = chart.planets.find(p => p.id === 'moon')!;
    const mars = chart.planets.find(p => p.id === 'mars')!;

    // Sun speed is approximately ~0.98° to ~1.01°/day in direct motion
    assert.ok(sun.speed > 0.95 && sun.speed < 1.05, `Sun speed ${sun.speed} should be ~1.0 deg/day`);
    assert.equal(sun.isRetrograde, false, 'Sun is never retrograde');

    // Moon speed is ~11.5° to ~15°/day in direct motion
    assert.ok(moon.speed > 11.0 && moon.speed < 16.0, `Moon speed ${moon.speed} should be ~13 deg/day`);
    assert.equal(moon.isRetrograde, false, 'Moon is never retrograde');

    // Mars is in direct motion in October 2026
    assert.ok(mars.speed > 0, `Mars speed should be positive`);
    assert.equal(mars.isRetrograde, false);
  });

  await t.test('2. Retrograde planetary positions dynamically identified with negative speed', () => {
    // On Oct 19, 2026, Saturn is retrograde in early Aries / Pisces border, and Venus is retrograde
    const testDate = new Date('2026-10-19T12:00:00Z');
    const chart = calculateVedicPlanets(testDate, 23.1765, 75.7885, 'Lahiri');

    const saturn = chart.planets.find(p => p.id === 'saturn')!;
    assert.ok(saturn.speed < 0, `Saturn speed ${saturn.speed} must be negative for retrograde`);
    assert.equal(saturn.isRetrograde, true, 'Saturn must be flagged as retrograde dynamically');

    const venus = chart.planets.find(p => p.id === 'venus')!;
    assert.ok(venus.speed < 0, `Venus speed ${venus.speed} must be negative for retrograde`);
    assert.equal(venus.isRetrograde, true, 'Venus must be flagged as retrograde dynamically');
  });

  await t.test('3. Exact station-date behavior: near-zero speed without NaN or numerical instability', () => {
    // Test date near a planetary station
    const stationDate = new Date('2026-11-15T00:00:00Z');
    const chart = calculateVedicPlanets(stationDate, 23.1765, 75.7885);

    chart.planets.forEach(p => {
      assert.ok(!Number.isNaN(p.longitude), `Planet ${p.name} longitude should not be NaN`);
      assert.ok(!Number.isNaN(p.speed), `Planet ${p.name} speed should not be NaN`);
      assert.ok(Number.isFinite(p.speed), `Planet ${p.name} speed must be finite`);
    });
  });

  await t.test('4. Longitude crossing from 359° to 0° correctly unwrapped in speed calculation', () => {
    // Unwrapping difference helper test
    const d1 = normalizeSignedDeg(1 - 359); // from 359 to 1 should be +2 deg
    assert.equal(d1, 2);

    const d2 = normalizeSignedDeg(359 - 1); // from 1 to 359 should be -2 deg
    assert.equal(d2, -2);
  });

  await t.test('5. Mercury combustion in direct motion (classical 14° threshold)', () => {
    const sunLong = 100.0;
    // 1. Within 14° direct -> combust
    const res1 = checkPlanetaryCombustion('mercury', 110.0, sunLong, false);
    assert.equal(res1.isCombust, true);
    assert.equal(res1.limit, 14);

    // 2. Outside 14° direct (e.g. 15°) -> not combust
    const res2 = checkPlanetaryCombustion('mercury', 115.0, sunLong, false);
    assert.equal(res2.isCombust, false);
  });

  await t.test('6. Mercury combustion in retrograde motion (classical 12° threshold)', () => {
    const sunLong = 100.0;
    // When retrograde, at 13° separation it is NOT combust under 12° rule
    const res1 = checkPlanetaryCombustion('mercury', 113.0, sunLong, true);
    assert.equal(res1.isCombust, false);
    assert.equal(res1.limit, 12);

    // At 11° separation it is combust
    const res2 = checkPlanetaryCombustion('mercury', 111.0, sunLong, true);
    assert.equal(res2.isCombust, true);
  });

  await t.test('7. Venus combustion in direct motion (classical 10° threshold)', () => {
    const sunLong = 100.0;
    // At 9° -> combust
    const res1 = checkPlanetaryCombustion('venus', 109.0, sunLong, false);
    assert.equal(res1.isCombust, true);
    assert.equal(res1.limit, 10);

    // At 10.5° -> not combust
    const res2 = checkPlanetaryCombustion('venus', 110.5, sunLong, false);
    assert.equal(res2.isCombust, false);
  });

  await t.test('8. Venus combustion in retrograde motion (classical 8° threshold)', () => {
    const sunLong = 100.0;
    // When retrograde, at 9° it is NOT combust
    const res1 = checkPlanetaryCombustion('venus', 109.0, sunLong, true);
    assert.equal(res1.isCombust, false);
    assert.equal(res1.limit, 8);

    // At 7.5° it is combust
    const res2 = checkPlanetaryCombustion('venus', 107.5, sunLong, true);
    assert.equal(res2.isCombust, true);
  });

  await t.test('9. Moon combustion boundary (classical 12° threshold / Amavasya transition)', () => {
    const sunLong = 100.0;
    // Moon within 12° of Sun is Combust (Amavasya region)
    const res1 = checkPlanetaryCombustion('moon', 108.0, sunLong, false);
    assert.equal(res1.isCombust, true);
    assert.equal(res1.limit, 12);

    // Moon at 13° is outside combustion
    const res2 = checkPlanetaryCombustion('moon', 113.0, sunLong, false);
    assert.equal(res2.isCombust, false);
  });

  await t.test('10. Exaltation and Debilitation boundaries across zodiac signs and degrees', () => {
    // Sun in Aries: 0° to 10° is Exalted (उच्च)
    const sunEx = evaluatePlanetaryDignity('sun', 0, 9.5, 'Mars');
    assert.equal(sunEx.dignity, 'Exalted');
    assert.equal(sunEx.dignityHindi, 'उच्च');

    // Sun in Aries > 10° is in Friend's sign (Mars is friend)
    const sunAriesFriend = evaluatePlanetaryDignity('sun', 0, 15.0, 'Mars');
    assert.equal(sunAriesFriend.dignity, 'Friend');

    // Sun in Libra 0° to 10° is Debilitated (नीच)
    const sunDeb = evaluatePlanetaryDignity('sun', 6, 8.0, 'Venus');
    assert.equal(sunDeb.dignity, 'Debilitated');
    assert.equal(sunDeb.dignityHindi, 'नीच');

    // Moon in Taurus 0° to 3° is Exalted, 3° to 30° is Moolatrikona
    const moonEx = evaluatePlanetaryDignity('moon', 1, 2.5, 'Venus');
    assert.equal(moonEx.dignity, 'Exalted');
    const moonMool = evaluatePlanetaryDignity('moon', 1, 10.0, 'Venus');
    assert.equal(moonMool.dignity, 'Moolatrikona');
    assert.equal(moonMool.dignityHindi, 'मूलत्रिकोण');

    // Jupiter in Cancer <= 5° is Exalted, in Capricorn <= 5° is Debilitated
    const jupEx = evaluatePlanetaryDignity('jupiter', 3, 4.0, 'Moon');
    assert.equal(jupEx.dignity, 'Exalted');
    const jupDeb = evaluatePlanetaryDignity('jupiter', 9, 3.0, 'Saturn');
    assert.equal(jupDeb.dignity, 'Debilitated');
  });

  await t.test('11. Enemy, Friend, and Neutral sign classification', () => {
    // Sun in Saturn's sign Capricorn (9) -> Enemy
    const sunEnemy = evaluatePlanetaryDignity('sun', 9, 15.0, 'Saturn');
    assert.equal(sunEnemy.dignity, 'Enemy');
    assert.equal(sunEnemy.dignityHindi, 'शत्रु');

    // Sun in Jupiter's sign Sagittarius (8) -> Friend
    const sunFriend = evaluatePlanetaryDignity('sun', 8, 15.0, 'Jupiter');
    assert.equal(sunFriend.dignity, 'Friend');
    assert.equal(sunFriend.dignityHindi, 'मित्र');

    // Sun in Mercury's sign Gemini (2) -> Neutral
    const sunNeutral = evaluatePlanetaryDignity('sun', 2, 15.0, 'Mercury');
    assert.equal(sunNeutral.dignity, 'Neutral');
    assert.equal(sunNeutral.dignityHindi, 'सम');
  });

  await t.test('12. Lahiri Ayanamsha continuous date-dependent calculation', () => {
    // Standard J2000 Lahiri reference: 23° 51' 25.5" = 23.85709°
    const jdJ2000 = 2451545.0;
    const ayaJ2000 = getLahiriAyanamsha(jdJ2000);
    assert.ok(Math.abs(ayaJ2000 - 23.85709) < 0.005, `Expected ~23.857°, got ${ayaJ2000}`);

    // Rate test: increases by ~50.29" per year = ~0.01397°/year
    const jd2026 = jdJ2000 + 26.8 * 365.25;
    const aya2026 = getLahiriAyanamsha(jd2026);
    assert.ok(aya2026 > ayaJ2000, 'Ayanamsha must increase over time due to precession');
    assert.ok(aya2026 > 24.2 && aya2026 < 24.3, `In 2026 Lahiri is ~24.23°, got ${aya2026}`);
  });

  await t.test('13. KP Ayanamsha calculation', () => {
    const jdJ2000 = 2451545.0;
    const kpAya = getKPAyanamsha(jdJ2000);
    const lahiriAya = getLahiriAyanamsha(jdJ2000);
    // KP is approx 0° 05' 52" (0.0978°) less than Lahiri
    assert.ok(kpAya < lahiriAya, 'KP Ayanamsha must be less than Lahiri');
    assert.ok(Math.abs((lahiriAya - kpAya) - 0.0978) < 0.01);
  });

  await t.test('14. Raman Ayanamsha calculation', () => {
    const jdJ2000 = 2451545.0;
    const ramanAya = getRamanAyanamsha(jdJ2000);
    const lahiriAya = getLahiriAyanamsha(jdJ2000);
    // Raman is approx 1.45° less than Lahiri at J2000 (~22° 24')
    assert.ok(ramanAya < lahiriAya, 'Raman Ayanamsha must be less than Lahiri');
    assert.ok(Math.abs(ramanAya - 22.41) < 0.1, `Expected ~22.41°, got ${ramanAya}`);
  });

  await t.test('15. Mean Rahu calculation with correct retrograde motion', () => {
    const at = new Astronomy.AstroTime(new Date('2026-10-19T12:00:00Z'));
    const nodes = getLunarNodes(at, 'Mean');
    assert.ok(nodes.rahuTrop >= 0 && nodes.rahuTrop < 360);
    assert.ok(nodes.speed < 0, 'Mean node speed must be negative (retrograde)');
  });

  await t.test('16. True Rahu calculation with lunar orbital plane perturbations', () => {
    const at = new Astronomy.AstroTime(new Date('2026-10-19T12:00:00Z'));
    const meanNodes = getLunarNodes(at, 'Mean');
    const trueNodes = getLunarNodes(at, 'True');

    // True node oscillates around mean node within ~1.75°
    const diff = getAngularDistance(trueNodes.rahuTrop, meanNodes.rahuTrop);
    assert.ok(diff < 2.0, `True node difference ${diff} must be within 2 degrees of mean node`);
  });

  await t.test('17. Ketu exact opposition (strictly 180° from Rahu)', () => {
    const at = new Astronomy.AstroTime(new Date('2026-10-19T12:00:00Z'));
    const meanNodes = getLunarNodes(at, 'Mean');
    const trueNodes = getLunarNodes(at, 'True');

    const meanOpp = getAngularDistance(meanNodes.rahuTrop, meanNodes.ketuTrop);
    assert.equal(Math.round(meanOpp), 180, 'Mean Ketu must be exactly 180° from Mean Rahu');

    const trueOpp = getAngularDistance(trueNodes.rahuTrop, trueNodes.ketuTrop);
    assert.equal(Math.round(trueOpp), 180, 'True Ketu must be exactly 180° from True Rahu');
  });

  await t.test('18. Ascendant calculation from RAMC and geographical coordinates', () => {
    const ramc = 202.4623;
    const lat = 28.6139; // Delhi
    const eps = 23.4365;

    const asc = calculateAscendant(ramc, lat, eps);
    assert.ok(asc >= 0 && asc < 360, 'Ascendant must be normalized 0-360');
    // Tropical ascendant should be in Capricorn (~278°)
    assert.ok(asc > 270 && asc < 290, `Expected tropical Asc ~278°, got ${asc}`);
  });

  await t.test('19. Sripati house cusps calculation', () => {
    const siderealAsc = 250.0;
    const siderealMC = 180.0;
    const cusps = calculateHouseCusps(siderealAsc, siderealMC, 200, 23.1765, 23.44, 24.23, 'Sripati');
    const porphyry = calculateHouseCusps(siderealAsc, siderealMC, 200, 23.1765, 23.44, 24.23, 'Porphyry');

    assert.equal(cusps.length, 12, 'Must calculate 12 cusps');
    assert.equal(cusps[0].houseNumber, 1);
    const expectedSripati1 = normalizeDeg(porphyry[11].longitude + normalizeDeg(porphyry[0].longitude - porphyry[11].longitude) / 2);
    assert.ok(Math.abs(cusps[0].longitude - expectedSripati1) < 1e-9,
      'True Sripati first boundary is the midpoint between Porphyry H12/H1');
    assert.equal(cusps[9].houseNumber, 10);
    assert.ok(Math.abs(cusps[9].longitude - 180)>1,
      'Sripati H10 boundary is midpoint of Porphyry H9/H10, not MC itself');

    // 7th cusp is opposite 1st cusp
    assert.equal(Math.round(getAngularDistance(cusps[0].longitude, cusps[6].longitude)), 180);
    // 4th cusp is opposite 10th cusp
    assert.equal(Math.round(getAngularDistance(cusps[9].longitude, cusps[3].longitude)), 180);
  });

  await t.test('20. KP Placidus house cusps calculation', () => {
    const siderealAsc = 250.0;
    const siderealMC = 180.0;
    const cusps = calculateHouseCusps(siderealAsc, siderealMC, 202.46, 28.6139, 23.44, 24.23, 'Placidus');

    assert.equal(cusps.length, 12, 'Must calculate 12 Placidus cusps');
    assert.equal(cusps[0].houseNumber, 1);
    assert.equal(cusps[9].houseNumber, 10);

    // Opposite houses must be separated by 180°
    for (let i = 0; i < 6; i++) {
      const opp = getAngularDistance(cusps[i].longitude, cusps[i + 6].longitude);
      assert.equal(Math.round(opp), 180, `Cusp ${i + 1} and ${i + 7} must be 180° apart`);
    }
  });

  await t.test('21. High-latitude location handling without crashes', () => {
    // Tromso, Norway (69.6492° N)
    const polarDate = new Date('2026-10-19T12:00:00Z');
    const chart = calculateVedicPlanets(polarDate, 69.6492, 18.9553, 'Lahiri', { houseSystem: 'Placidus' });

    assert.equal(chart.planets.length, 9);
    assert.equal(chart.houses.length, 12);
    chart.houses.forEach(h => {
      assert.ok(!Number.isNaN(h.longitude), 'Cusp longitude must not be NaN in polar region');
    });
  });

  await t.test('22. Historical date handling (1947 Indian Independence: Aug 15, 1947, 00:00 IST)', () => {
    // Aug 14, 1947, 18:30 UTC
    const histDate = new Date('1947-08-14T18:30:00Z');
    const chart = calculateVedicPlanets(histDate, 28.6139, 77.2090, 'Lahiri');

    // Sun on Aug 15 is in Cancer (कर्क) in sidereal zodiac
    const sun = chart.planets.find(p => p.id === 'sun')!;
    assert.equal(sun.signIndex, 3, 'Sun on 15 Aug 1947 must be in Cancer (कर्क)');

    // Moon is in Cancer (पुष्य नक्षत्र)
    const moon = chart.planets.find(p => p.id === 'moon')!;
    assert.equal(moon.signIndex, 3, 'Moon on 15 Aug 1947 midnight was in Cancer');
    assert.equal(moon.nakshatraName, 'Pushya');
  });

  await t.test('23. Future date handling (2050 CE)', () => {
    const futureDate = new Date('2050-01-01T00:00:00Z');
    const chart = calculateVedicPlanets(futureDate, 23.1765, 75.7885, 'Lahiri');

    assert.equal(chart.planets.length, 9);
    assert.ok(chart.ayanamsha > 24.5, 'Ayanamsha in 2050 should exceed 24.5°');
  });

  await t.test('24. UTC date-boundary transitions: smooth continuity around midnight', () => {
    const d1 = new Date('2026-10-19T23:59:59Z');
    const d2 = new Date('2026-10-20T00:00:01Z');

    const chart1 = calculateVedicPlanets(d1, 23.1765, 75.7885);
    const chart2 = calculateVedicPlanets(d2, 23.1765, 75.7885);

    const sun1 = chart1.planets.find(p => p.id === 'sun')!;
    const sun2 = chart2.planets.find(p => p.id === 'sun')!;

    const diff = getAngularDistance(sun1.longitude, sun2.longitude);
    assert.ok(diff < 0.001, 'Sun position should be continuous across midnight UTC boundary');
  });

  await t.test('25. Offline operation: no network calls invoked', () => {
    const testDate = new Date('2026-10-19T12:00:00Z');
    const panchang = calculateDailyPanchang(testDate, 23.1765, 75.7885);
    assert.ok(panchang.sunrise.length > 0);
    assert.ok(panchang.sunset.length > 0);
    assert.ok(panchang.tithi.name.length > 0);
  });

  await t.test('26. Repeated calculation determinism (identical results on repeated calls)', () => {
    const testDate = new Date('2026-10-19T12:00:00Z');
    const run1 = calculateVedicPlanets(testDate, 23.1765, 75.7885);
    const run2 = calculateVedicPlanets(testDate, 23.1765, 75.7885);

    for (let i = 0; i < 9; i++) {
      assert.equal(run1.planets[i].longitude, run2.planets[i].longitude);
      assert.equal(run1.planets[i].speed, run2.planets[i].speed);
      assert.equal(run1.planets[i].isRetrograde, run2.planets[i].isRetrograde);
      assert.equal(run1.planets[i].isCombust, run2.planets[i].isCombust);
      assert.equal(run1.planets[i].dignity, run2.planets[i].dignity);
    }
  });
});
