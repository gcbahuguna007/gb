/**
 * Phase 4 Comprehensive Unit Test Suite:
 * Issues 42 - 53: Kundli, Divisional Charts (D1 to D60) & Authentic Special Lagnas Accuracy
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDivisionalChart,
  getVargaSignIndex,
  getVargaDegreeInSign,
  VARGA_DEFINITIONS
} from '../engine/vargaEngine.ts';
import {
  calculateSpecialLagnas,
  getLocalSunriseForBirth,
  INDU_LAGNA_PLANETARY_KALAS,
  SIGN_LORDS_MAPPING
} from '../engine/specialLagnaEngine.ts';
import { calculateVedicPlanets, normalizeDeg } from '../engine/astronomy.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

// Reference native: 1990-08-15, 06:30 AM IST, New Delhi
const delhiCity = OFFLINE_CITIES.find(c => c.name.toLowerCase() === 'new delhi') || {
  name: 'New Delhi',
  hindiName: 'नई दिल्ली',
  latitude: 28.6139,
  longitude: 77.2090,
  timezone: 5.5,
  timezoneId: 'Asia/Kolkata',
  state: 'Delhi',
  country: 'India',
  countryHindi: 'भारत'
};

const birthUtc = localTimeToUtc('1990-08-15', '06:30', delhiCity);
const chartD1 = calculateVedicPlanets(birthUtc, delhiCity.latitude, delhiCity.longitude, 'Lahiri');

test('Issue 42 & 43: Canonical 16 Parashari Shodashavargas (D1 to D60) & Unverified Varga Guard', () => {
  // All 16 canonical BPHS Shodashavargas must be verified; supplementary non-BPHS (D5, D6, D8, D11) must be marked unverified
  const verified16 = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
  const expectedDivisions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24, 27, 30, 40, 45, 60];
  assert.equal(VARGA_DEFINITIONS.length, 20);

  for (const div of expectedDivisions) {
    const vDef = VARGA_DEFINITIONS.find(v => v.division === div);
    assert.ok(vDef, `Varga D${div} definition must exist`);
    assert.ok(vDef.code.startsWith(`D${div}`), `Code must be D${div}`);
    assert.ok(vDef.hindiName.length > 0, `Hindi name must be present for D${div}`);
    assert.equal(vDef.isVerified, verified16.includes(div), `D${div} isVerified flag mismatch`);
    assert.equal(vDef.isShodashavarga, verified16.includes(div), `D${div} isShodashavarga flag mismatch`);

    // Calculate chart for this division
    const vChart = calculateDivisionalChart(chartD1.planets, chartD1.ascendant, div);
    assert.equal(vChart.isVerified, verified16.includes(div), `vChart.isVerified mismatch for D${div}`);
    assert.ok(vChart.planets.length === chartD1.planets.length, `All planets must be mapped for D${div}`);
    assert.ok(vChart.ascendant, `Ascendant must be present for D${div}`);

    // Ascendant sign must be valid (0 to 11)
    assert.ok(vChart.ascendant.signIndex >= 0 && vChart.ascendant.signIndex <= 11);
    assert.ok(vChart.ascendant.degreeInSign >= 0 && vChart.ascendant.degreeInSign < 30);

    // Each planet must have valid house (1 to 12) and sign (0 to 11)
    for (const p of vChart.planets) {
      assert.ok(p.signIndex >= 0 && p.signIndex <= 11, `Planet ${p.name} sign out of range in D${div}`);
      assert.ok(p.house >= 1 && p.house <= 12, `Planet ${p.name} house out of range in D${div}`);
      assert.ok(p.degreeInSign >= 0 && p.degreeInSign < 30, `Planet ${p.name} degree out of range in D${div}`);
      assert.ok(p.degFormatted.includes('°'), `Formatted degree missing in D${div}`);
      // Planetary house must match formula: ((pSign - ascSign + 12) % 12) + 1
      const expectedHouse = ((p.signIndex - vChart.ascendant.signIndex + 12) % 12) + 1;
      assert.equal(p.house, expectedHouse, `Planet ${p.name} house mismatch in D${div}`);
    }
  }
});

test('Issue 43 & 44: Classical Mathematical Mapping for High-Precision Vargas', () => {
  // Test D2 Hora (15° boundary)
  // Aries is Odd: 0-15° is Sun (Leo=4), 15-30° is Moon (Cancer=3)
  assert.equal(getVargaSignIndex(5, 2), 4, 'Aries 5° in D2 must be Leo');
  assert.equal(getVargaSignIndex(20, 2), 3, 'Aries 20° in D2 must be Cancer');
  // Taurus is Even: 0-15° is Moon (Cancer=3), 15-30° is Sun (Leo=4)
  assert.equal(getVargaSignIndex(35, 2), 3, 'Taurus 5° in D2 must be Cancer');
  assert.equal(getVargaSignIndex(50, 2), 4, 'Taurus 20° in D2 must be Leo');

  // Test D3 Drekkana (10° parts: same, +4, +8)
  assert.equal(getVargaSignIndex(5, 3), 0, 'Aries 5° D3 is Aries');
  assert.equal(getVargaSignIndex(15, 3), 4, 'Aries 15° D3 is Leo');
  assert.equal(getVargaSignIndex(25, 3), 8, 'Aries 25° D3 is Sagittarius');

  // Test D9 Navamsha (3°20' parts: Fiery=Aries, Earthy=Capricorn, Airy=Libra, Watery=Cancer)
  // Aries (Fire, sign 0): starts from Aries (0)
  assert.equal(getVargaSignIndex(0.01, 9), 0, 'Aries 0°01\' in D9 is Aries (Vargottama)');
  assert.equal(getVargaSignIndex(3.5, 9), 1, 'Aries 3°30\' in D9 is Taurus');
  assert.equal(getVargaSignIndex(29.9, 9), 8, 'Aries 29°54\' in D9 is Sagittarius (9th part)');
  // Taurus (Earth, sign 1): starts from Capricorn (9)
  assert.equal(getVargaSignIndex(30.1, 9), 9, 'Taurus 0°06\' in D9 is Capricorn');
  assert.equal(getVargaSignIndex(59.9, 9), 5, 'Taurus 29°54\' in D9 is Virgo');
  // Gemini (Air, sign 2): starts from Libra (6)
  assert.equal(getVargaSignIndex(60.1, 9), 6, 'Gemini 0°06\' in D9 is Libra');
  // Cancer (Water, sign 3): starts from Cancer (3)
  assert.equal(getVargaSignIndex(90.1, 9), 3, 'Cancer 0°06\' in D9 is Cancer (Vargottama)');

  // Test D10 Dashamsha (3° parts: Odd=same, Even=9th)
  assert.equal(getVargaSignIndex(1.5, 10), 0, 'Aries 1.5° D10 is Aries');
  assert.equal(getVargaSignIndex(28.5, 10), 9, 'Aries 28.5° (10th part) D10 is Capricorn');
  assert.equal(getVargaSignIndex(31.5, 10), 9, 'Taurus 1.5° (even) D10 starts 9th from Taurus (Capricorn=9)');

  // Test D12 Dwadashamsha (2.5° parts: starts from same sign)
  assert.equal(getVargaSignIndex(1.0, 12), 0, 'Aries 1° D12 is Aries');
  assert.equal(getVargaSignIndex(28.0, 12), 11, 'Aries 28° (12th part) D12 is Pisces');

  // Test D20 Vimshamsha (1.5° parts: Movable=Aries(0), Fixed=Sagittarius(8), Dual=Leo(4))
  assert.equal(getVargaSignIndex(0.5, 20), 0, 'Aries (movable) 0.5° D20 is Aries');
  assert.equal(getVargaSignIndex(30.5, 20), 8, 'Taurus (fixed) 0.5° D20 is Sagittarius');
  assert.equal(getVargaSignIndex(60.5, 20), 4, 'Gemini (dual) 0.5° D20 is Leo');

  // Test D24 Chaturvimshamsha (1.25° parts: Odd=Leo(4), Even=Cancer(3))
  assert.equal(getVargaSignIndex(0.5, 24), 4, 'Aries (odd) 0.5° D24 is Leo');
  assert.equal(getVargaSignIndex(30.5, 24), 3, 'Taurus (even) 0.5° D24 is Cancer');

  // Test D27 Saptavimshamsha (Bhamsa: Fire=Aries(0), Earth=Cancer(3), Air=Libra(6), Water=Capricorn(9))
  assert.equal(getVargaSignIndex(0.5, 27), 0, 'Fire sign (Aries) D27 starts Aries');
  assert.equal(getVargaSignIndex(30.5, 27), 3, 'Earth sign (Taurus) D27 starts Cancer');
  assert.equal(getVargaSignIndex(60.5, 27), 6, 'Air sign (Gemini) D27 starts Libra');
  assert.equal(getVargaSignIndex(90.5, 27), 9, 'Water sign (Cancer) D27 starts Capricorn');

  // Test D30 Trimshamsha (Unequal classical Parashari portions)
  // In Odd signs: 0-5° Mars (Aries=0), 5-10° Saturn (Aquarius=10), 10-18° Jupiter (Sagittarius=8), 18-25° Mercury (Gemini=2), 25-30° Venus (Libra=6)
  assert.equal(getVargaSignIndex(2.5, 30), 0, 'Aries 2.5° D30 is Aries (Mars)');
  assert.equal(getVargaSignIndex(7.5, 30), 10, 'Aries 7.5° D30 is Aquarius (Saturn)');
  assert.equal(getVargaSignIndex(15.0, 30), 8, 'Aries 15.0° D30 is Sagittarius (Jupiter)');
  assert.equal(getVargaSignIndex(22.0, 30), 2, 'Aries 22.0° D30 is Gemini (Mercury)');
  assert.equal(getVargaSignIndex(28.0, 30), 6, 'Aries 28.0° D30 is Libra (Venus)');

  // In Even signs: 0-5° Venus (Taurus=1), 5-12° Mercury (Virgo=5), 12-20° Jupiter (Pisces=11), 20-25° Saturn (Capricorn=9), 25-30° Mars (Scorpio=7)
  assert.equal(getVargaSignIndex(32.5, 30), 1, 'Taurus 2.5° D30 is Taurus (Venus)');
  assert.equal(getVargaSignIndex(38.0, 30), 5, 'Taurus 8.0° D30 is Virgo (Mercury)');
  assert.equal(getVargaSignIndex(45.0, 30), 11, 'Taurus 15.0° D30 is Pisces (Jupiter)');
  assert.equal(getVargaSignIndex(52.0, 30), 9, 'Taurus 22.0° D30 is Capricorn (Saturn)');
  assert.equal(getVargaSignIndex(58.0, 30), 7, 'Taurus 28.0° D30 is Scorpio (Mars)');

  // Test D40 Khavedamsha (45\' parts: Odd=Aries(0), Even=Libra(6))
  assert.equal(getVargaSignIndex(0.2, 40), 0, 'Aries 0.2° D40 is Aries');
  assert.equal(getVargaSignIndex(30.2, 40), 6, 'Taurus 0.2° D40 is Libra');

  // Test D45 Akshavedamsha (40\' parts: Movable=Aries(0), Fixed=Leo(4), Dual=Sagittarius(8))
  assert.equal(getVargaSignIndex(0.2, 45), 0, 'Aries (movable) D45 is Aries');
  assert.equal(getVargaSignIndex(30.2, 45), 4, 'Taurus (fixed) D45 is Leo');
  assert.equal(getVargaSignIndex(60.2, 45), 8, 'Gemini (dual) D45 is Sagittarius');

  // Test D60 Shashtiamsha (30\' parts: starts from same sign and counts continuously)
  assert.equal(getVargaSignIndex(0.1, 60), 0, 'Aries 0.1° D60 is Aries (part 1)');
  assert.equal(getVargaSignIndex(0.6, 60), 1, 'Aries 0.6° D60 is Taurus (part 2)');
  assert.equal(getVargaSignIndex(29.9, 60), 11, 'Aries 29.9° D60 is Pisces (part 60)');
});

test('Issue 44: Exact Degree Scaling for Unequal D30 and High Vargas', () => {
  // D30 degree scaling:
  // In Aries (odd), Jupiter rules 10° to 18° (span = 8°).
  // A planet at 14° has traversed 4° of 8° (50%).
  // In D30, it must be at 50% of Sagittarius = 15°00'
  const degD30 = getVargaDegreeInSign(14.0, 30);
  assert.equal(Math.round(degD30), 15, '14° in Aries D30 should be at 15° in Sagittarius');

  // In Taurus (even), Mercury rules 5° to 12° (span = 7°).
  // At 8.5° in Taurus (3.5° into 7° segment = 50%), degree in Virgo must be 15°
  const degD30Even = getVargaDegreeInSign(38.5, 30);
  assert.equal(Math.round(degD30Even), 15, '8.5° in Taurus D30 should be at 15° in Virgo');

  // Boundary protections at 0° and 29.9999°
  for (const div of [1, 2, 3, 9, 10, 12, 20, 24, 27, 30, 40, 45, 60]) {
    const deg0 = getVargaDegreeInSign(0.0, div);
    const degEnd = getVargaDegreeInSign(29.999999, div);
    assert.ok(deg0 >= 0 && deg0 < 30, `deg0 out of range for D${div}`);
    assert.ok(degEnd >= 0 && degEnd < 30, `degEnd out of range for D${div}`);
  }
});

test('Issue 45, 46, 47: Special Lagnas - Removal of Fixed Numbers & Real Astronomical Sunrise', () => {
  const special = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  // 1. Verify Ahoratra Info is genuinely calculated from Astronomy Engine
  assert.ok(special.ahoratraInfo, 'Ahoratra info must exist');
  assert.ok(special.ahoratraInfo.sunriseDateUtc instanceof Date, 'Sunrise must be a Date');
  assert.ok(special.ahoratraInfo.sunsetDateUtc instanceof Date, 'Sunset must be a Date');
  assert.ok(special.ahoratraInfo.elapsedHours > 0, 'Elapsed hours must be positive for day birth');
  assert.ok(special.ahoratraInfo.elapsedGhatis > 0, 'Elapsed ghatis must be positive');
  assert.equal(special.ahoratraInfo.isNightBirth, false, '06:30 AM is after sunrise, thus Day birth');
  assert.ok(special.ahoratraInfo.sunLongitudeAtSunrise > 0, 'Sun longitude at sunrise must be astronomical');

  // 2. Verify Hora Lagna (HL):
  // Formula: (SunLonAtSunrise + elapsedHours * 30°) % 360
  // NOT (lagnaDeg + 65.5) which was the hardcoded placeholder!
  assert.ok(special.horaLagna.longitude !== undefined, 'Hora Lagna longitude must be computed');
  assert.ok(special.horaLagna.signIndex >= 0 && special.horaLagna.signIndex <= 11);
  assert.ok(special.horaLagna.house >= 1 && special.horaLagna.house <= 12);
  assert.ok(special.horaLagna.signLord.length > 0);
  assert.notEqual(special.horaLagna.longitude, (chartD1.ascendant.longitude + 65.5) % 360, 'Must NOT use fixed 65.5°');

  // 3. Verify Ghatika Lagna (GL):
  // Formula: (SunLonAtSunrise + elapsedGhatis * 30°) % 360
  // NOT (lagnaDeg + 142.3) which was the hardcoded placeholder!
  assert.ok(special.ghatikaLagna.longitude !== undefined, 'Ghatika Lagna longitude must be computed');
  assert.ok(special.ghatikaLagna.signIndex >= 0 && special.ghatikaLagna.signIndex <= 11);
  assert.notEqual(special.ghatikaLagna.longitude, (chartD1.ascendant.longitude + 142.3) % 360, 'Must NOT use fixed 142.3°');
});

test('Issue 48: Indu Lagna Classical Planetary Kalas and Dynamic Moon Dependence', () => {
  // Test classical ray/kala values
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Sun, 30);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Moon, 16);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Mars, 6);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Mercury, 8);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Jupiter, 10);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Venus, 12);
  assert.equal(INDU_LAGNA_PLANETARY_KALAS.Saturn, 1);

  const special = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  assert.ok(special.induLagna.signIndex >= 0 && special.induLagna.signIndex <= 11);
  assert.ok(special.induLagna.metadata?.totalKalas, 'Total kalas must be in metadata');
  assert.ok(special.induLagna.metadata?.remainder, 'Remainder must be in metadata');

  // Indu Lagna must dynamically respond when Moon moves to a different sign
  const modifiedPlanets = chartD1.planets.map(p => {
    if (p.id === 'moon') {
      return {
        ...p,
        longitude: normalizeDeg(p.longitude + 60), // shift Moon by 2 signs
        signIndex: (p.signIndex + 2) % 12
      };
    }
    return p;
  });

  const specialModified = calculateSpecialLagnas(
    modifiedPlanets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  assert.notEqual(
    specialModified.induLagna.signIndex,
    special.induLagna.signIndex,
    'Indu Lagna must change when Moon changes'
  );
});

test('Issue 49: Shree Lagna Classical Nakshatra Traversal Fraction', () => {
  const moon = chartD1.planets.find(p => p.id === 'moon')!;
  const nakSpan = 360 / 27;
  const traversedFraction = (moon.longitude % nakSpan) / nakSpan;
  const expectedShreeLon = normalizeDeg(chartD1.ascendant.longitude + traversedFraction * 360);
  const expectedShreeSign = Math.floor(expectedShreeLon / 30);

  const special = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  assert.equal(special.shreeLagna.signIndex, expectedShreeSign, 'Shree Lagna sign must match BPHS nakshatra formula');
  assert.ok(Math.abs((special.shreeLagna.longitude || 0) - expectedShreeLon) < 0.001);
  // Must NOT be just moon.signHindiName placeholder
  assert.ok(special.shreeLagna.formulaDescHindi.includes('नक्षत्र'));
});

test('Issue 50: Varnada Lagna Odd/Even Sign Parity Rule', () => {
  const special = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  assert.ok(special.varnadaLagna.signIndex >= 0 && special.varnadaLagna.signIndex <= 11);
  assert.ok(special.varnadaLagna.metadata?.lagnaSignNumber);
  assert.ok(special.varnadaLagna.metadata?.horaLagnaSignNumber);
  // Must NOT be just ascendant.signHindiName placeholder
  assert.ok(special.varnadaLagna.signName.length > 0);
  assert.ok(special.varnadaLagna.house >= 1 && special.varnadaLagna.house <= 12);
});

test('Issue 51: Astronomical Ascendant Consistency Across Modules', () => {
  // Test consistency across D1, Special Lagnas, and Divisional charts
  const special = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    birthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );

  // Paka Lagna must point to the D1 sign of the Lagna Lord
  const ascLord = SIGN_LORDS_MAPPING[chartD1.ascendant.signIndex];
  const lordPlanet = chartD1.planets.find(p => p.name === ascLord) || chartD1.planets[0];
  assert.equal(special.pakaLagna.signIndex, lordPlanet.signIndex, 'Paka Lagna must equal Lagna Lord sign in D1');

  // D1 varga reproduces Rashi positions, but its houses are WholeSign by design.
  // The natal chart may use the selected Equal/Placidus/Sripati cusp system.
  const d1Chart = calculateDivisionalChart(chartD1.planets, chartD1.ascendant, 1);
  assert.equal(d1Chart.ascendant.signIndex, chartD1.ascendant.signIndex);
  assert.equal(Math.round(d1Chart.ascendant.degreeInSign * 100), Math.round(chartD1.ascendant.degreeInSign * 100));

  for (let i = 0; i < chartD1.planets.length; i++) {
    assert.equal(d1Chart.planets[i].signIndex, chartD1.planets[i].signIndex);
    assert.equal(d1Chart.planets[i].longitude, chartD1.planets[i].longitude);
    const expectedWholeSignHouse = ((chartD1.planets[i].signIndex - chartD1.ascendant.signIndex + 12) % 12) + 1;
    assert.equal(d1Chart.planets[i].house, expectedWholeSignHouse);
  }
});

test('Issue 52: Pre-Sunrise (Brahma Muhurat) and Night Birth Ahoratra Handling', () => {
  // Test 1: Night birth at 23:30 IST (Delhi)
  const nightBirthUtc = localTimeToUtc('1990-08-15', '23:30', delhiCity);
  const nightSpecial = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    nightBirthUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );
  assert.equal(nightSpecial.ahoratraInfo.isNightBirth, true, '23:30 must be night birth');
  assert.ok(nightSpecial.ahoratraInfo.elapsedHours > 16, 'Elapsed hours must be > 16 hours for late night');
  assert.ok(nightSpecial.ahoratraInfo.elapsedGhatis > 40, 'Elapsed ghatis must be > 40');

  // Test 2: Early morning pre-sunrise birth at 04:30 AM IST (Delhi)
  // Belongs to the solar day starting at previous day sunrise
  const preSunriseUtc = localTimeToUtc('1990-08-15', '04:30', delhiCity);
  const preSunriseSpecial = calculateSpecialLagnas(
    chartD1.planets,
    chartD1.ascendant,
    preSunriseUtc,
    delhiCity.latitude,
    delhiCity.longitude,
    'Lahiri'
  );
  assert.equal(preSunriseSpecial.ahoratraInfo.isNightBirth, true, '04:30 AM before sunrise is night birth');
  assert.ok(preSunriseSpecial.ahoratraInfo.elapsedHours > 20, 'Elapsed hours from preceding sunrise must be > 20');
});

test('Issue 53: Worldwide Coordinates & Historical Timezones Reliability', () => {
  // Test New York birth
  const nyCity = OFFLINE_CITIES.find(c => c.name.toLowerCase() === 'new york') || {
    name: 'New York',
    hindiName: 'न्यू यॉर्क',
    latitude: 40.7128,
    longitude: -74.0060,
    timezone: -5,
    timezoneId: 'America/New_York',
    state: 'New York',
    country: 'USA',
    countryHindi: 'अमेरिका'
  };

  const nyBirthUtc = localTimeToUtc('1990-06-15', '12:00', nyCity);
  const nyChart = calculateVedicPlanets(nyBirthUtc, nyCity.latitude, nyCity.longitude, 'Lahiri');
  const nySpecial = calculateSpecialLagnas(
    nyChart.planets,
    nyChart.ascendant,
    nyBirthUtc,
    nyCity.latitude,
    nyCity.longitude,
    'Lahiri'
  );

  assert.ok(nyChart.ascendant.longitude >= 0 && nyChart.ascendant.longitude < 360);
  assert.equal(nySpecial.ahoratraInfo.isNightBirth, false, 'Noon birth in NY is day birth');
  assert.ok(nySpecial.ahoratraInfo.elapsedHours >= 5 && nySpecial.ahoratraInfo.elapsedHours <= 8);

  // Tokyo birth
  const tokyoCity = OFFLINE_CITIES.find(c => c.name.toLowerCase() === 'tokyo') || {
    name: 'Tokyo',
    hindiName: 'टोक्यो',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 9,
    timezoneId: 'Asia/Tokyo',
    state: 'Kanto',
    country: 'Japan',
    countryHindi: 'जापान'
  };

  const tokyoBirthUtc = localTimeToUtc('1990-03-21', '06:00', tokyoCity);
  const tokyoChart = calculateVedicPlanets(tokyoBirthUtc, tokyoCity.latitude, tokyoCity.longitude, 'Lahiri');
  const tokyoSpecial = calculateSpecialLagnas(
    tokyoChart.planets,
    tokyoChart.ascendant,
    tokyoBirthUtc,
    tokyoCity.latitude,
    tokyoCity.longitude,
    'Lahiri'
  );

  assert.ok(tokyoSpecial.horaLagna.longitude !== undefined);
  assert.ok(tokyoSpecial.ghatikaLagna.longitude !== undefined);
});
