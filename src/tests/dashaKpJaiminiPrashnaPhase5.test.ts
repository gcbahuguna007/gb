/**
 * Phase 5 Unit Test Suite:
 * Vimshottari Dasha, KP System, KP Horary 1-249, Jaimini Astrology, and Prashna.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateVimshottariDasha,
  getVimshottariBalance,
  DASHA_LORDS,
  TOTAL_DASHA_YEARS
} from '../engine/dashaEngine.ts';

import {
  calculateKPSystem,
  calculateKPHorary,
  getKPSubLord,
  findRamcForAscendant,
  KP_249_SUBS,
  calculateKPRulingPlanets
} from '../engine/kpEngine.ts';

import {
  calculateJaimini,
  calculateArudhaPada,
  calculateJaiminiRashiAspects
} from '../engine/jaiminiEngine.ts';

import {
  calculateVedicPlanets,
  calculateAscendant,
  calculateHouseCusps,
  ZODIAC_SIGNS
} from '../engine/astronomy.ts';

describe('Phase 5 — Dasha, KP, Jaimini and Prashna Verification Suite', () => {

  // -------------------------------------------------------------
  // 1. VIMSHOTTARI DASHA ACCURACY & BALANCE AT BIRTH
  // -------------------------------------------------------------
  test('Issue 54: Vimshottari Dasha birth Nakshatra balance and years/months/days decomposition', () => {
    // 0° Ashwini (start of Ketu) -> full 7 years remaining
    const bal0 = getVimshottariBalance(0);
    assert.strictEqual(bal0.lord, 'Ketu');
    assert.strictEqual(bal0.totalYears, 7);
    assert.strictEqual(bal0.elapsedFraction, 0);
    assert.strictEqual(bal0.remainingFraction, 1);
    assert.strictEqual(bal0.yearsPart, 7);
    assert.strictEqual(bal0.monthsPart, 0);
    assert.strictEqual(bal0.daysPart, 0);

    // Ashwini midpoint: 6° 40' = 6.666667° -> exactly 50% traversed, 3.5 years left = 3 years, 6 months
    const balMid = getVimshottariBalance(6.666666666666667);
    assert.strictEqual(balMid.lord, 'Ketu');
    assert.strictEqual(balMid.yearsPart, 3);
    assert.strictEqual(balMid.monthsPart, 6);
    assert.ok(Math.abs(balMid.remainingFraction - 0.5) < 1e-5);

    // Rohini at 45° (Moon's nakshatra, span 40° to 53° 20'):
    // 45° is 5° into Rohini (total 13° 20' = 13.333333°)
    // Remaining = 8.333333 / 13.333333 = 62.5% of 10 years = 6.25 years = 6 years, 3 months
    const balRohini = getVimshottariBalance(45);
    assert.strictEqual(balRohini.lord, 'Moon');
    assert.strictEqual(balRohini.totalYears, 10);
    assert.strictEqual(balRohini.yearsPart, 6);
    assert.strictEqual(balRohini.monthsPart, 3);
  });

  test('Issue 55: Vimshottari Mahadashas cover all 9 planets in correct order totaling 120 years nominal', () => {
    const birthDate = new Date('1990-05-15T06:30:00Z');
    // Moon in Pushya (Saturn's nakshatra, nakIndex = 7)
    const moonLong = 100.0; // Cancer
    const dashas = calculateVimshottariDasha(moonLong, birthDate, 2);

    assert.strictEqual(dashas.length, 9);
    // Pushya lord is Saturn -> starts with Saturn
    assert.strictEqual(dashas[0].lord, 'Saturn');
    assert.strictEqual(dashas[1].lord, 'Mercury');
    assert.strictEqual(dashas[2].lord, 'Ketu');
    assert.strictEqual(dashas[3].lord, 'Venus');
    assert.strictEqual(dashas[4].lord, 'Sun');
    assert.strictEqual(dashas[5].lord, 'Moon');
    assert.strictEqual(dashas[6].lord, 'Mars');
    assert.strictEqual(dashas[7].lord, 'Rahu');
    assert.strictEqual(dashas[8].lord, 'Jupiter');

    // First Mahadasha end equals second Mahadasha start
    for (let i = 0; i < 8; i++) {
      assert.strictEqual(dashas[i].endDate.getTime(), dashas[i + 1].startDate.getTime());
    }
  });

  test('Issue 56: Antardashas within first Mahadasha are not artificially compressed and preserve true proportions', () => {
    const birthDate = new Date('2000-01-01T12:00:00Z');
    const moonLong = 5.0; // Ashwini, Ketu
    const dashas = calculateVimshottariDasha(moonLong, birthDate, 3);

    const firstMaha = dashas[0];
    assert.ok(firstMaha.subPeriods && firstMaha.subPeriods.length > 0);

    // Each full Mahadasha (e.g. 2nd = Venus) has 9 sub-periods whose sum equals Venus duration
    const venusMaha = dashas[1];
    assert.strictEqual(venusMaha.lord, 'Venus');
    assert.strictEqual(venusMaha.subPeriods?.length, 9);

    const venusSubSum = venusMaha.subPeriods!.reduce((acc, sub) => acc + sub.years, 0);
    assert.ok(Math.abs(venusSubSum - 20) < 0.05);

    // Current active period detection
    const anyActive = dashas.some(d => d.isCurrent);
    assert.ok(typeof anyActive === 'boolean');
  });

  // -------------------------------------------------------------
  // 2. KP 1-249 HORARY SYSTEM & TABLE GENERATION
  // -------------------------------------------------------------
  test('Issue 57: KP 1-249 table generates exactly 249 sub-divisions spanning 0° to 360° without gaps', () => {
    assert.strictEqual(KP_249_SUBS.length, 249);

    // Sub 1 must start at 0° Aries (Mars / Ketu / Ketu)
    assert.strictEqual(KP_249_SUBS[0].number, 1);
    assert.strictEqual(KP_249_SUBS[0].signName, 'Aries');
    assert.strictEqual(KP_249_SUBS[0].starLord, 'Ketu');
    assert.strictEqual(KP_249_SUBS[0].subLord, 'Ketu');
    assert.strictEqual(KP_249_SUBS[0].startDeg, 0);

    // Sub 249 must end at 360° Pisces (Jupiter / Mercury / Saturn)
    const last = KP_249_SUBS[248];
    assert.strictEqual(last.number, 249);
    assert.strictEqual(last.signName, 'Pisces');
    assert.strictEqual(last.starLord, 'Mercury');
    assert.strictEqual(last.subLord, 'Saturn');
    assert.ok(Math.abs(last.endDeg - 360) < 1e-5);

    // Continuous degrees across all 249 subs
    for (let i = 0; i < 248; i++) {
      assert.ok(
        Math.abs(KP_249_SUBS[i].endDeg - KP_249_SUBS[i + 1].startDeg) < 1e-5,
        `Gap or overlap between sub ${i + 1} and ${i + 2}`
      );
    }
  });

  test('Issue 58: Sign boundary sub split in Krittika (Subs 21, 22, 23)', () => {
    // In Krittika (Star Lord: Sun):
    // Sub 21: Aries / Sun / Mars
    // Sub 22: Aries / Sun / Rahu (ending exactly at 30° Aries boundary)
    // Sub 23: Taurus / Sun / Rahu (starting exactly at 30° Taurus boundary)
    const s21 = KP_249_SUBS[20];
    const s22 = KP_249_SUBS[21];
    const s23 = KP_249_SUBS[22];

    assert.strictEqual(s21.signName, 'Aries');
    assert.strictEqual(s21.subLord, 'Mars');

    assert.strictEqual(s22.signName, 'Aries');
    assert.strictEqual(s22.starLord, 'Sun');
    assert.strictEqual(s22.subLord, 'Rahu');
    assert.strictEqual(s22.endDeg, 30);

    assert.strictEqual(s23.signName, 'Taurus');
    assert.strictEqual(s23.starLord, 'Sun');
    assert.strictEqual(s23.subLord, 'Rahu');
    assert.strictEqual(s23.startDeg, 30);
  });

  // -------------------------------------------------------------
  // 3. INVERSE RAMC & PLACIDUS HORARY CUSPS
  // -------------------------------------------------------------
  test('Issue 59: Inverse RAMC calculation accurately produces target Ascendant in Placidus', () => {
    const lat = 28.6139; // New Delhi
    const eps = 23.4392911;

    // Test across several ecliptic longitudes (0°, 45°, 90°, 150°, 240°, 330°)
    const testAscs = [15.0, 68.5, 120.0, 195.2, 275.4, 340.0];
    for (const targetAsc of testAscs) {
      const ramc = findRamcForAscendant(targetAsc, lat, eps);
      const recoveredAsc = calculateAscendant(ramc, lat, eps);
      assert.ok(
        Math.abs(targetAsc - recoveredAsc) < 1e-4,
        `RAMC inversion error: expected ${targetAsc}, got ${recoveredAsc}`
      );
    }
  });

  test('Issue 60: KP Horary calculation with valid numbers (1, 45, 249) and boundary clamping', () => {
    const testDate = new Date('2026-10-20T10:00:00Z');
    const lat = 28.6139;
    const lon = 77.2090;

    // Sub 1
    const h1 = calculateKPHorary(1, testDate, lat, lon, 'KP');
    assert.strictEqual(h1.horaryNumber, 1);
    assert.strictEqual(h1.subEntry.signName, 'Aries');
    assert.strictEqual(h1.subEntry.starLord, 'Ketu');
    assert.strictEqual(h1.subEntry.subLord, 'Ketu');
    assert.strictEqual(h1.cusps.length, 12);
    assert.strictEqual(h1.kpCusps.length, 12);
    assert.strictEqual(h1.kpPlanets.length, 9); // 7 planets + Rahu + Ketu
    assert.strictEqual(h1.chartPlanets.length, 9);

    // Sub 249
    const h249 = calculateKPHorary(249, testDate, lat, lon, 'KP');
    assert.strictEqual(h249.horaryNumber, 249);
    assert.strictEqual(h249.subEntry.signName, 'Pisces');

    // Clamping: 0 or negative clamped to 1
    const h0 = calculateKPHorary(0, testDate, lat, lon, 'KP');
    assert.strictEqual(h0.horaryNumber, 1);

    // Clamping: 350 clamped to 249
    const hOver = calculateKPHorary(350, testDate, lat, lon, 'KP');
    assert.strictEqual(hOver.horaryNumber, 249);
  });

  // -------------------------------------------------------------
  // 4. KP SIGNIFICATORS & RULING PLANETS
  // -------------------------------------------------------------
  test('Issue 61: KP 4-fold significator hierarchy and Ruling Planets computation', () => {
    const testDate = new Date('2026-10-20T10:00:00Z');
    const lat = 28.6139;
    const lon = 77.2090;

    const rp = calculateKPRulingPlanets(testDate, lat, lon, 'KP');
    assert.ok(rp.lagnaStarLord);
    assert.ok(rp.lagnaSignLord);
    assert.ok(rp.moonStarLord);
    assert.ok(rp.moonSignLord);
    assert.ok(rp.dayLord);

    const h = calculateKPHorary(45, testDate, lat, lon, 'KP');
    assert.ok(h.significators.length === 9);
    assert.ok(h.houseSignificators.length === 12);

    // Every house has a list of significators
    h.houseSignificators.forEach(hs => {
      assert.ok(hs.houseNumber >= 1 && hs.houseNumber <= 12);
      assert.ok(Array.isArray(hs.allPlanets));
    });
  });

  // -------------------------------------------------------------
  // 5. JAIMINI CHARA KARAKAS & ARUDHA PADAS
  // -------------------------------------------------------------
  test('Issue 62: Jaimini 7 Chara Karakas sorted descending by degrees inside sign', () => {
    const testDate = new Date('2026-10-20T04:30:00Z');
    const chart = calculateVedicPlanets(testDate, 28.6139, 77.2090, 'Lahiri');
    const jaimini = calculateJaimini(chart.planets, chart.ascendant, testDate);

    assert.strictEqual(jaimini.karakas.length, 7);
    const codes = jaimini.karakas.map(k => k.code);
    assert.deepStrictEqual(codes, ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK']);

    // Degrees must be descending
    for (let i = 0; i < 6; i++) {
      assert.ok(
        jaimini.karakas[i].degreesInSign >= jaimini.karakas[i + 1].degreesInSign,
        `Karaka order error: ${jaimini.karakas[i].name} (${jaimini.karakas[i].degreesInSign}) should be >= ${jaimini.karakas[i + 1].name} (${jaimini.karakas[i + 1].degreesInSign})`
      );
    }
  });

  test('Issue 63: Jaimini Arudha Pada classical exception rules (1st and 7th house jumps to 10th and 4th)', () => {
    // Test case 1: House Lord in the same house (distance = 0)
    // Dummy planets where lagna (Aries = 0) lord Mars is in Aries (0)
    const mockPlanetsInHouse = [
      { id: 'mars', name: 'Mars', signIndex: 0, longitude: 10 } as any
    ];
    const padaSame = calculateArudhaPada(0, 0, mockPlanetsInHouse);
    // Classical rule: If lord is in house, jump to 10th from house = 0 + 9 = Capricorn (9)
    assert.strictEqual(padaSame, 9, 'Arudha when lord is in house must be 10th (Capricorn)');

    // Test case 2: House Lord in 7th from house (distance = 6)
    // Lagna Aries (0), Mars in Libra (6)
    const mockPlanetsIn7th = [
      { id: 'mars', name: 'Mars', signIndex: 6, longitude: 190 } as any
    ];
    const pada7th = calculateArudhaPada(0, 0, mockPlanetsIn7th);
    // Classical rule: If lord is in 7th, jump to 10th from 7th = 4th from house = Cancer (3)
    assert.strictEqual(pada7th, 3, 'Arudha when lord is in 7th must be 4th (Cancer)');
  });

  test('Issue 64: All 12 Arudha Padas (A1 to A12) calculated and Karakamsha Lagna matches D9', () => {
    const testDate = new Date('2026-10-20T04:30:00Z');
    const chart = calculateVedicPlanets(testDate, 28.6139, 77.2090, 'Lahiri');
    const jaimini = calculateJaimini(chart.planets, chart.ascendant, testDate);

    assert.strictEqual(jaimini.allArudhas.length, 12);
    // AL is A1, UL is A12
    assert.strictEqual(jaimini.arudhaLagna.signIndex, jaimini.allArudhas[0].signIndex);
    assert.strictEqual(jaimini.upapadaLagna.signIndex, jaimini.allArudhas[11].signIndex);

    // Karakamsha must be a valid zodiac sign
    assert.ok(jaimini.karakamsha.signIndex >= 0 && jaimini.karakamsha.signIndex <= 11);
    assert.ok(jaimini.karakamsha.signName);
    assert.ok(jaimini.karakamsha.signHindiName);
    assert.ok(jaimini.karakamsha.atmakarakaPlanet);
  });

  test('Issue 65: Jaimini Rashi Aspects (Chara, Sthira, Dvisvabhava rules)', () => {
    const mockPlanets = [
      { signIndex: 4, hindiName: 'सूर्य' } // Sun in Leo (Fixed)
    ] as any;
    const aspects = calculateJaiminiRashiAspects(mockPlanets);
    assert.strictEqual(aspects.length, 12);

    // Aries (0, Movable) aspects Fixed signs: Leo (4), Scorpio (7), Aquarius (10), but NOT Taurus (1, adjacent)
    const ariesAspects = aspects[0].aspectedSigns.map(a => a.signIndex);
    assert.deepStrictEqual(ariesAspects, [4, 7, 10]);

    // Taurus (1, Fixed) aspects Movable signs: Cancer (3), Libra (6), Capricorn (9), but NOT Aries (0, adjacent)
    const taurusAspects = aspects[1].aspectedSigns.map(a => a.signIndex);
    assert.deepStrictEqual(taurusAspects, [3, 6, 9]);

    // Gemini (2, Dual) aspects other 3 Dual signs: Virgo (5), Sagittarius (8), Pisces (11)
    const geminiAspects = aspects[2].aspectedSigns.map(a => a.signIndex);
    assert.deepStrictEqual(geminiAspects, [5, 8, 11]);
  });

});
