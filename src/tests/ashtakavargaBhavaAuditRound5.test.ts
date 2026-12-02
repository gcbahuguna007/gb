/**
 * Round 5 Comprehensive Ashtakavarga & Bhava Strength Audit Test Suite
 *
 * Audits and independently verifies:
 * 1. Bhinnashtakavarga (BAV) 8-contributor rules & Prastaraka matrices for all 7 Grahas
 * 2. Independently verified reference datasets (Canonical Aries Stellium & Exalted Dispersed Chart)
 *    with exact sign-by-sign BAV and SAV arrays (not relying solely on the 337 sum)
 * 3. Aries (0) / Pisces (11) wrap-around & sign indexing normalization
 * 4. Trikona Shodhana (including the classical zero-in-triad rule: एकस्मिन् शून्यगे तस्य शोधनं नैव कारयेत्)
 * 5. Ekadhipatya Shodhana (all 3 classical occupancy cases + verification that Rahu/Ketu do not pollute sign occupancy)
 * 6. Shodhya Pinda (exact Rashi Pinda + Graha Pinda calculation from reduced bindus)
 * 7. Bhava Bala (12-house Bhava Adhipati, continuous sign-nature Bhava Dig Bala, Bhava Drishti Bala)
 *    using the exact same authoritative planetary positions and house cusps as Kundli.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BAV_RULES,
  EXPECTED_BAV_TOTALS,
  RASHI_PINDA_MULTIPLIERS,
  GRAHA_PINDA_MULTIPLIERS,
  normalizeSignIndex,
  resolveEntitySignIndex,
  calculatePlanetBAV,
  applyTrikonaShodhana,
  applyEkadhipatyaShodhana,
  calculateShodhyaPinda,
  calculateAshtakavarga
} from '../engine/ashtakavargaEngine.ts';
import {
  calculateShadbala,
  calculateBhavaDigBala,
  calculateBhavaBala
} from '../engine/shadbalaEngine.ts';
import { calculateVedicPlanets, normalizeDeg, PlanetPosition, HouseCusp } from '../engine/astronomy.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

describe('Round 5 — Ashtakavarga (BAV, SAV, Shodhana, Pinda) & Bhava Strength Audit', () => {
  const delhi = OFFLINE_CITIES.find(c => c.name === 'New Delhi') || OFFLINE_CITIES[0];
  const sampleDateUtc = localTimeToUtc('1990-08-15', '06:30', delhi);
  const sampleChart = calculateVedicPlanets(sampleDateUtc, delhi.latitude, delhi.longitude, 'Lahiri');

  test('1. Independent Reference Dataset 1: Canonical Aries (0) Configuration — Exact 12-Sign BAV & SAV Arrays', () => {
    // Place all 7 physical planets and Lagna in Aries (signIndex = 0)
    const ariesPlanets: PlanetPosition[] = sampleChart.planets.map(p => ({
      ...p,
      longitude: 10,
      signIndex: 0
    }));
    const ariesAscendant: HouseCusp = {
      ...sampleChart.ascendant,
      longitude: 10,
      signIndex: 0
    };

    const av = calculateAshtakavarga(ariesPlanets, ariesAscendant);

    // Hand-verified classical BPHS sign-by-sign BAV arrays when all 8 contributors are in Aries (0):
    const expectedBavArrays: Record<string, number[]> = {
      sun:     [3, 3, 3, 4, 2, 5, 4, 3, 5, 6, 7, 3], // 48
      moon:    [3, 1, 7, 3, 4, 5, 5, 3, 2, 7, 8, 1], // 49
      mars:    [3, 1, 4, 2, 2, 6, 2, 3, 1, 5, 8, 2], // 39
      mercury: [5, 5, 2, 5, 3, 5, 2, 6, 5, 5, 8, 3], // 54
      jupiter: [5, 7, 3, 5, 5, 4, 5, 3, 5, 6, 7, 1], // 56
      venus:   [3, 3, 6, 4, 7, 2, 0, 6, 7, 3, 8, 3], // 52
      saturn:  [2, 1, 4, 2, 3, 7, 1, 2, 1, 4, 8, 4]  // 39
    };

    for (const entry of av.bav) {
      assert.deepEqual(
        entry.bindus,
        expectedBavArrays[entry.planetId],
        `Exact 12-sign BAV array mismatch for ${entry.planetId} in Reference Dataset 1`
      );
      assert.equal(entry.total, EXPECTED_BAV_TOTALS[entry.planetId]);
    }

    // Hand-verified 12-sign SAV array for Reference Dataset 1:
    const expectedSav = [24, 21, 29, 25, 26, 34, 19, 26, 26, 36, 54, 17];
    assert.deepEqual(av.sav, expectedSav, 'Exact 12-sign SAV array must match Reference Dataset 1');
    assert.equal(av.totalBindus, 337);
  });

  test('2. Independent Reference Dataset 2: Dispersed Exaltation Chart & Prastaraka Contributor Matrix Verification', () => {
    // Sun=Aries(0), Moon=Taurus(1), Mars=Capricorn(9), Mercury=Virgo(5),
    // Jupiter=Cancer(3), Venus=Pisces(11), Saturn=Libra(6), Lagna=Scorpio(7)
    const signMap: Record<string, number> = {
      sun: 0,
      moon: 1,
      mars: 9,
      mercury: 5,
      jupiter: 3,
      venus: 11,
      saturn: 6,
      lagna: 7
    };

    const sunBav = calculatePlanetBAV('sun', signMap);

    // Hand-verified Sun BAV for Dataset 2: [4, 4, 2, 5, 5, 3, 5, 5, 2, 5, 6, 2]
    assert.deepEqual(
      sunBav.bindus,
      [4, 4, 2, 5, 5, 3, 5, 5, 2, 5, 6, 2],
      'Dispersed Dataset 2 Sun BAV 12-sign distribution must match independent manual calculation'
    );
    assert.equal(sunBav.total, 48);

    // Verify Venus contributor row from Pisces (11) with offsets [6, 7, 12] -> signs [4, 5, 10]
    assert.deepEqual(
      sunBav.contributorMatrix.venus,
      [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0],
      'Venus in Pisces (11) contributing to [6, 7, 12] must wrap around to Leo (4), Virgo (5), Aquarius (10)'
    );

    // Verify column-wise sum of all 8 contributor rows equals bindus[s] for every sign
    for (let s = 0; s < 12; s++) {
      const colSum = Object.values(sunBav.contributorMatrix).reduce((acc, row) => acc + row[s], 0);
      assert.equal(colSum, sunBav.bindus[s], `Prastaraka column ${s} sum must equal bindus[${s}]`);
    }
  });

  test('3. Aries (0) / Pisces (11) Wrap-Around & Sign Index Normalization', () => {
    assert.equal(normalizeSignIndex(0), 0);
    assert.equal(normalizeSignIndex(11), 11);
    assert.equal(normalizeSignIndex(12), 0, 'Sign 12 must wrap to Aries (0)');
    assert.equal(normalizeSignIndex(-1), 11, 'Sign -1 must wrap to Pisces (11)');
    assert.equal(normalizeSignIndex(23), 11);

    // Entity with out-of-range signIndex derives canonical signIndex from longitude
    assert.equal(resolveEntitySignIndex({ longitude: 359.9 }), 11, '359.9° must resolve to Pisces (11)');
    assert.equal(resolveEntitySignIndex({ longitude: 0.1 }), 0, '0.1° must resolve to Aries (0)');

    // Cyclic Shift Invariance: Shifting all 8 contributors by +1 sign (so Pisces 11 wraps to Aries 0)
    // must cyclically shift every BAV and SAV array by +1 sign without losing or misplacing any bindu
    const basePositions: Record<string, number> = {
      sun: 11, // Pisces (tests wrap to Aries on +1 shift)
      moon: 0,
      mars: 4,
      mercury: 11,
      jupiter: 8,
      venus: 10,
      saturn: 11,
      lagna: 11
    };
    const shiftedPositions: Record<string, number> = {};
    for (const [k, v] of Object.entries(basePositions)) {
      shiftedPositions[k] = normalizeSignIndex(v + 1);
    }

    for (const pKey of Object.keys(BAV_RULES)) {
      const b1 = calculatePlanetBAV(pKey, basePositions).bindus;
      const b2 = calculatePlanetBAV(pKey, shiftedPositions).bindus;
      for (let s = 0; s < 12; s++) {
        assert.equal(
          b2[(s + 1) % 12],
          b1[s],
          `Cyclic shift across Pisces->Aries boundary failed for ${pKey} at sign ${s}`
        );
      }
    }
  });

  test('4. Trikona Shodhana: Classical Minimum Subtraction & Zero-in-Triad Preservation', () => {
    // Fire triad [0, 4, 8] = [4, 5, 6] -> min=4 -> [0, 1, 2]
    // Earth triad [1, 5, 9] = [0, 5, 3] -> contains 0 -> min=0 -> unchanged [0, 5, 3]
    // Air triad [2, 6, 10] = [3, 3, 3] -> min=3 -> [0, 0, 0]
    // Water triad [3, 7, 11] = [2, 5, 2] -> min=2 -> [0, 3, 0]
    const input = [4, 0, 3, 2, 5, 5, 3, 5, 6, 3, 3, 2];
    const reduced = applyTrikonaShodhana(input);
    assert.deepEqual(reduced, [0, 0, 0, 0, 1, 5, 0, 3, 2, 3, 0, 0]);
  });

  test('5. Ekadhipatya Shodhana & Rahu/Ketu Non-Interference with Sign Occupancy', () => {
    // Test all 3 classical dual-sign cases on Mars pair [0, 7], Venus pair [1, 6], Mercury pair [2, 5],
    // Jupiter pair [8, 11], Saturn pair [9, 10]:
    // - Mars [0, 7]: both unoccupied, unequal (5, 3) -> both become min (3, 3)
    // - Venus [1, 6]: both unoccupied, equal (4, 4) -> both become (0, 0)
    // - Mercury [2, 5]: both occupied (6, 2) -> unchanged (6, 2)
    // - Jupiter [8, 11]: 8 occupied (4), 11 unoccupied (2 <= 4) -> unoccupied becomes 0 -> (4, 0)
    // - Saturn [9, 10]: 9 occupied (3), 10 unoccupied (5 > 3) -> 5 - 3 = 2 -> (3, 2)
    // - Cancer (3) & Leo (4): single-ruled -> unchanged (7, 8)
    const trikonaInput = [5, 4, 6, 7, 8, 2, 4, 3, 4, 3, 5, 2];
    const occupiedMap: Record<number, boolean> = {
      2: true,
      5: true,
      8: true,
      9: true
    };
    const eka = applyEkadhipatyaShodhana(trikonaInput, occupiedMap);
    assert.deepEqual(eka, [3, 0, 6, 7, 8, 2, 0, 3, 4, 3, 2, 0]);

    // Verify Rahu and Ketu in calculateAshtakavarga do NOT mark their signs as occupied for Ekadhipatya Shodhana
    // Put all 7 physical planets in Aries (0), and put Rahu in Taurus (1) and Ketu in Scorpio (7)
    const planetsWithNodesInTaurusScorpio: PlanetPosition[] = sampleChart.planets.map(p => {
      if (p.id === 'rahu') return { ...p, signIndex: 1, longitude: 45 };
      if (p.id === 'ketu') return { ...p, signIndex: 7, longitude: 225 };
      return { ...p, signIndex: 0, longitude: 10 };
    });
    const planetsWithNodesInGeminiSag: PlanetPosition[] = sampleChart.planets.map(p => {
      if (p.id === 'rahu') return { ...p, signIndex: 2, longitude: 75 };
      if (p.id === 'ketu') return { ...p, signIndex: 8, longitude: 255 };
      return { ...p, signIndex: 0, longitude: 10 };
    });
    const asc = { ...sampleChart.ascendant, signIndex: 0, longitude: 10 };

    const av1 = calculateAshtakavarga(planetsWithNodesInTaurusScorpio, asc);
    const av2 = calculateAshtakavarga(planetsWithNodesInGeminiSag, asc);

    for (let i = 0; i < 7; i++) {
      assert.deepEqual(
        av1.bav[i].shodhana.ekadhipatyaReduced,
        av2.bav[i].shodhana.ekadhipatyaReduced,
        `Rahu/Ketu placement must not alter Ekadhipatya Shodhana for ${av1.bav[i].planetId}`
      );
      assert.equal(
        av1.bav[i].shodhana.shodhyaPinda,
        av2.bav[i].shodhana.shodhyaPinda,
        `Rahu/Ketu placement must not alter Shodhya Pinda for ${av1.bav[i].planetId}`
      );
    }
  });

  test('6. Shodhya Pinda: Independent Rashi Pinda & Graha Pinda Verification', () => {
    const reducedBindus = [1, 2, 0, 3, 1, 0, 2, 1, 0, 4, 2, 1];
    const expectedRashiPinda = reducedBindus.reduce(
      (sum, b, idx) => sum + b * RASHI_PINDA_MULTIPLIERS[idx],
      0
    );

    const expectedGrahaPinda = sampleChart.planets.reduce((sum, p) => {
      const mult = GRAHA_PINDA_MULTIPLIERS[p.id] || 0;
      return sum + reducedBindus[p.signIndex] * mult;
    }, 0);

    const pinda = calculateShodhyaPinda(reducedBindus, sampleChart.planets);
    assert.equal(pinda.rashiPinda, expectedRashiPinda);
    assert.equal(pinda.grahaPinda, expectedGrahaPinda);
    assert.equal(pinda.shodhyaPinda, expectedRashiPinda + expectedGrahaPinda);
  });

  test('7. Bhava Bala & Kundli Authoritative Data Alignment', () => {
    const shadbala = calculateShadbala(
      sampleChart.planets,
      sampleChart.houses,
      sampleDateUtc,
      undefined,
      undefined,
      sampleChart.ayanamsha,
      {
        latitude: delhi.latitude,
        longitude: delhi.longitude,
        timezoneOffsetHours: delhi.timezone
      }
    );
    const bhavaBala = calculateBhavaBala(sampleChart.houses, sampleChart.planets, shadbala);
    const av = calculateAshtakavarga(sampleChart.planets, sampleChart.ascendant);

    assert.equal(bhavaBala.houses.length, 12);
    assert.equal(av.houseBindus.length, 12);

    // Verify all 12 houses in Bhava Bala and Ashtakavarga map to the exact same zodiac signs from Kundli
    for (let i = 0; i < 12; i++) {
      const kundliHouse = sampleChart.houses[i];
      const bhavaHouse = bhavaBala.houses[i];
      const avHouse = av.houseBindus[i];

      assert.equal(bhavaHouse.houseNumber, i + 1);
      assert.equal(bhavaHouse.signIndex, kundliHouse.signIndex);
      assert.equal(avHouse.houseNumber, i + 1);
      assert.equal(avHouse.signIndex, kundliHouse.signIndex);

      // Verify Bhava Dig Bala sign-nature peaks
      assert.ok(bhavaHouse.bhavaDigBala >= 0 && bhavaHouse.bhavaDigBala <= 60);
      assert.equal(
        bhavaHouse.totalVirupas,
        Number((bhavaHouse.bhavaAdhipatiBala + bhavaHouse.bhavaDigBala + bhavaHouse.bhavaDrishtiBala).toFixed(2))
      );
    }

    // BPHS 27.26–28: four textual reference cusps; separation / 3, NO +30.
    assert.equal(calculateBhavaDigBala(75, 75), 60, 'Gemini: from 7th reference, peak at Lagna');
    assert.equal(calculateBhavaDigBala(75, 255), 0, 'Gemini: 7th reference coincident -> 0');
    assert.equal(calculateBhavaDigBala(105, 285), 60, 'Cancer: from Lagna reference, opposite -> 60');
    assert.equal(calculateBhavaDigBala(225, 45), 60, 'Scorpio: from Lagna reference, opposite -> 60');
    assert.equal(calculateBhavaDigBala(15, 105), 60, 'Aries: from 4th reference, opposite -> 60');
    assert.equal(calculateBhavaDigBala(295, 205), 60, 'Latter Capricorn: 10th reference -> 60');
    assert.equal(calculateBhavaDigBala(340, 250), 60, 'Pisces: 10th reference -> 60');

  });
});
