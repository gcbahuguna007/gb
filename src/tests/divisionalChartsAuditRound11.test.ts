/**
 * Round 11 — Divisional Charts (Shodashavarga D1–D60) & Golden Reference Validation Suite
 *
 * Validates:
 * 1. All 16 canonical Parashari Shodashavargas (BPHS Ch. 6):
 *    D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, and D60.
 * 2. Special exhaustive verification of D9, D10, D20, D24, D27, D30, D40, D45, and D60.
 * 3. Proof that each Varga uses its own classical Parashari formula (never one generic formula).
 * 4. Sign boundaries, 0°00'00", 29°59'00", and internal DMS sub-division boundaries across all 12 signs.
 * 5. Golden reference chart examples (independently verified charts + analytical BPHS table benchmarks)
 *    verifying Ascendant, Sun, Moon, and retrograde planets across D1..D60.
 * 6. Ayanamsa sensitivity (Lahiri, Raman, KP) and IANA Timezone / DST accuracy across D1..D60.
 * 7. Saved Kundli reload round-trip preservation across all 16 Vargas.
 * 8. Unverified Vargas (D5, D6, D8, D11, or arbitrary D_n) are flagged `isVerified: false` with warnings
 *    and never exposed as verified Shodashavargas.
 * 9. Selected Varga data (`vargaChart.planets` and `vargaChart.ascendant`) reaches `KundliChart`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  VERIFIED_SHODASHAVARGA_DIVISIONS,
  SHODASHAVARGA_DEFINITIONS,
  VARGA_DEFINITIONS,
  isVerifiedVarga,
  getVargaSignIndex,
  getVargaDegreeInSign,
  calculateDivisionalChart,
  calculateAllVerifiedVargas,
  calculateSavedKundliDivisionalChart,
  getD60ShashtiamshaDeity,
  calculateD1RashiSign,
  calculateD2HoraSign,
  calculateD3DrekkanaSign,
  calculateD4ChaturthamshaSign,
  calculateD7SaptamshaSign,
  calculateD9NavamshaSign,
  calculateD10DashamshaSign,
  calculateD12DwadashamshaSign,
  calculateD16ShodashamshaSign,
  calculateD20VimshamshaSign,
  calculateD24ChaturvimshamshaSign,
  calculateD27SaptavimshamshaSign,
  calculateD30TrimshamshaSign,
  calculateD40KhavedamshaSign,
  calculateD45AkshavedamshaSign,
  calculateD60ShashtiamshaSign
} from '../engine/vargaEngine.ts';

import {
  calculateVedicPlanets,
  ZODIAC_SIGNS,
  formatDMS,
  type PlanetPosition,
  type HouseCusp
} from '../engine/astronomy.ts';

import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import {
  saveKundliRecord,
  getSavedKundliById,
  deleteKundliRecord
} from '../engine/kundliStorageEngine.ts';

// Helper to convert (signIdx, deg, min, sec) to absolute sidereal longitude (0..360)
function dmsToLon(signIdx: number, deg: number, min: number = 0, sec: number = 0): number {
  return signIdx * 30 + deg + min / 60 + sec / 3600;
}

test('Round 11 — Divisional Charts (D1–D60) & Reference Validation Audit', async (t) => {
  await t.test('1. Verification Registry: 16 Canonical BPHS Shodashavargas vs Unverified Vargas', () => {
    const expected16 = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
    assert.deepEqual([...VERIFIED_SHODASHAVARGA_DIVISIONS], expected16);
    assert.equal(SHODASHAVARGA_DEFINITIONS.length, 16);

    for (const div of expected16) {
      assert.equal(isVerifiedVarga(div), true, `D${div} must be marked as verified Shodashavarga`);
      const def = SHODASHAVARGA_DEFINITIONS.find(v => v.division === div);
      assert.ok(def, `D${div} must be present in SHODASHAVARGA_DEFINITIONS`);
      assert.equal(def.isVerified, true);
      assert.equal(def.isShodashavarga, true);
      assert.equal(def.verificationStatus, 'verified_shodashavarga');
    }

    // Supplementary non-BPHS vargas (D5, D6, D8, D11) must NOT be marked verified or in SHODASHAVARGA_DEFINITIONS
    for (const unverifiedDiv of [5, 6, 8, 11]) {
      assert.equal(isVerifiedVarga(unverifiedDiv), false, `D${unverifiedDiv} must NOT be verified Shodashavarga`);
      assert.equal(
        SHODASHAVARGA_DEFINITIONS.some(v => v.division === unverifiedDiv),
        false,
        `D${unverifiedDiv} must not appear in SHODASHAVARGA_DEFINITIONS`
      );
      const def = VARGA_DEFINITIONS.find(v => v.division === unverifiedDiv);
      assert.ok(def);
      assert.equal(def.isVerified, false);
      assert.equal(def.isShodashavarga, false);
      assert.equal(def.verificationStatus, 'supplementary_non_bphs');
      assert.ok(def.warning && def.warning.length > 10);
      assert.ok(def.warningHindi && def.warningHindi.length > 10);
    }

    // Arbitrary unsupported divisions (e.g., D15, D25, D99) must throw in getVargaSignIndex
    // and return isVerified: false with warnings in calculateDivisionalChart
    for (const unsupportedDiv of [15, 25, 99]) {
      assert.equal(isVerifiedVarga(unsupportedDiv), false);
      assert.throws(
        () => getVargaSignIndex(10, unsupportedDiv),
        /Unsupported or unverified Varga division/,
        `getVargaSignIndex must reject unverified division D${unsupportedDiv}`
      );
    }
  });

  await t.test('2. Anti-Generic Formula Proof: Each of the 16 Vargas Uses Its Distinct Classical BPHS Rule', () => {
    // A naive generic continuous formula would compute: Math.floor((lon * D) / 30) % 12
    // Verify that BPHS rules diverge from naive continuous modulo arithmetic:

    // D2 (Hora): Only Leo (4) and Cancer (3) can ever occur in Parashari D2
    for (let s = 0; s < 12; s++) {
      const firstHalf = getVargaSignIndex(dmsToLon(s, 7, 0), 2);
      const secondHalf = getVargaSignIndex(dmsToLon(s, 22, 0), 2);
      if (s % 2 === 0) {
        // Odd signs (Aries, Gemini, Leo, Libra, Sag, Aquarius): 0-15° Leo(4), 15-30° Cancer(3)
        assert.equal(firstHalf, 4, `Odd sign ${s} 1st Hora must be Leo (4)`);
        assert.equal(secondHalf, 3, `Odd sign ${s} 2nd Hora must be Cancer (3)`);
      } else {
        // Even signs (Taurus, Cancer, Virgo, Scorpio, Cap, Pisces): 0-15° Cancer(3), 15-30° Leo(4)
        assert.equal(firstHalf, 3, `Even sign ${s} 1st Hora must be Cancer (3)`);
        assert.equal(secondHalf, 4, `Even sign ${s} 2nd Hora must be Leo (4)`);
      }
    }

    // D3 (Drekkana): 1st, 5th (+4), 9th (+8) from sign — NOT +0, +1, +2
    for (let s = 0; s < 12; s++) {
      assert.equal(getVargaSignIndex(dmsToLon(s, 5, 0), 3), s);
      assert.equal(getVargaSignIndex(dmsToLon(s, 15, 0), 3), (s + 4) % 12);
      assert.equal(getVargaSignIndex(dmsToLon(s, 25, 0), 3), (s + 8) % 12);
    }

    // D4 (Chaturthamsha): 1st (+0), 4th (+3), 7th (+6), 10th (+9) from sign
    for (let s = 0; s < 12; s++) {
      assert.equal(getVargaSignIndex(dmsToLon(s, 3, 0), 4), s);
      assert.equal(getVargaSignIndex(dmsToLon(s, 10, 0), 4), (s + 3) % 12);
      assert.equal(getVargaSignIndex(dmsToLon(s, 18, 0), 4), (s + 6) % 12);
      assert.equal(getVargaSignIndex(dmsToLon(s, 26, 0), 4), (s + 9) % 12);
    }

    // D7 (Saptamsha): Odd signs start from same sign; Even signs start from 7th (+6)
    // In Taurus (sign 1, even) at 1° (part 0): 7th from Taurus is Scorpio (7).
    // Naive continuous formula (1 * 7 + 0) % 12 would also be 7 for Taurus, but for Cancer (sign 3, even):
    // 7th from Cancer (3) is Capricorn (9), whereas naive (3 * 7) % 12 = 9, and for Virgo (sign 5, even):
    // 7th from Virgo (5) is Pisces (11), whereas naive (5 * 7) % 12 = 11; what about Gemini (sign 2, odd)?
    // Gemini (sign 2, odd) part 0 MUST start at Gemini (2), whereas naive (2 * 7) % 12 = 2,
    // and Leo (sign 4, odd) part 0 MUST start at Leo (4)!
    for (let s = 0; s < 12; s++) {
      const startExpected = s % 2 === 0 ? s : (s + 6) % 12;
      for (let part = 0; part < 7; part++) {
        const deg = (part + 0.5) * (30 / 7);
        assert.equal(
          getVargaSignIndex(dmsToLon(s, deg), 7),
          (startExpected + part) % 12,
          `D7 mismatch for sign ${s} part ${part}`
        );
      }
    }

    // D10 (Dashamsha): Odd starts from same sign; Even starts from 9th (+8)
    // For Taurus (sign 1, even) part 0: 9th from Taurus is Capricorn (9), NOT Aquarius (10 = (1*10)%12)!
    assert.equal(getVargaSignIndex(dmsToLon(1, 1, 0), 10), 9, 'Taurus 1° in D10 must be Capricorn (9th from Taurus)');
    for (let s = 0; s < 12; s++) {
      const startExpected = s % 2 === 0 ? s : (s + 8) % 12;
      for (let part = 0; part < 10; part++) {
        const deg = part * 3 + 1.5;
        assert.equal(
          getVargaSignIndex(dmsToLon(s, deg), 10),
          (startExpected + part) % 12,
          `D10 mismatch for sign ${s} part ${part}`
        );
      }
    }

    // D12 (Dwadashamsha): Every sign starts from itself, NOT from Aries (0 = (s*12)%12)!
    for (let s = 0; s < 12; s++) {
      for (let part = 0; part < 12; part++) {
        const deg = part * 2.5 + 1.0;
        assert.equal(
          getVargaSignIndex(dmsToLon(s, deg), 12),
          (s + part) % 12,
          `D12 mismatch for sign ${s} part ${part}`
        );
      }
    }

    // D16 (Shodashamsha): Movable -> Aries(0), Fixed -> Leo(4), Dual -> Sagittarius(8)
    // Check Cancer (sign 3, Movable): starts at Aries(0), whereas naive (3 * 16) % 12 = 0;
    // Check Taurus (sign 1, Fixed): starts at Leo(4), whereas naive (1 * 16) % 12 = 4;
    // Check Gemini (sign 2, Dual): starts at Sagittarius(8), whereas naive (2 * 16) % 12 = 8.
    for (let s = 0; s < 12; s++) {
      const startExpected = s % 3 === 0 ? 0 : s % 3 === 1 ? 4 : 8;
      for (let part = 0; part < 16; part++) {
        const deg = (part + 0.5) * (30 / 16);
        assert.equal(
          getVargaSignIndex(dmsToLon(s, deg), 16),
          (startExpected + part) % 12,
          `D16 mismatch for sign ${s} part ${part}`
        );
      }
    }
  });

  await t.test('3. Special Focus Verification: D9, D10, D20, D24, D27, D30, D40, D45, and D60', () => {
    // --- D9 NAVAMSHA (All 108 Navamsha padas across 12 signs × 9 parts) ---
    const d9Starts = [0, 9, 6, 3, 0, 9, 6, 3, 0, 9, 6, 3]; // Fire=0, Earth=9, Air=6, Water=3
    for (let s = 0; s < 12; s++) {
      for (let part = 0; part < 9; part++) {
        // Test exact start boundary of each 3°20' Navamsha
        const exactBoundaryLon = s * 30 + part * (30 / 9);
        assert.equal(
          getVargaSignIndex(exactBoundaryLon, 9),
          (d9Starts[s] + part) % 12,
          `D9 boundary failed at sign ${s}, part ${part} (${exactBoundaryLon}°)`
        );
      }
    }
    // Specifically verify exact 10°00'00" and 20°00'00" in Aries (where 10 / (30/9) previously drifted in IEEE-754)
    assert.equal(getVargaSignIndex(10.0, 9), 3, 'Aries 10°00\'00" (start of 4th Navamsha) must be Cancer (3)');
    assert.equal(getVargaDegreeInSign(10.0, 9), 0, 'Aries 10°00\'00" must be at 0°00\'00" in Cancer D9');
    assert.equal(getVargaSignIndex(20.0, 9), 6, 'Aries 20°00\'00" (start of 7th Navamsha) must be Libra (6)');
    assert.equal(getVargaDegreeInSign(20.0, 9), 0, 'Aries 20°00\'00" must be at 0°00\'00" in Libra D9');

    // --- D20 VIMSHAMSHA (Movable=Aries 0, Fixed=Sagittarius 8, Dual=Leo 4; 20 parts of 1°30') ---
    for (let s = 0; s < 12; s++) {
      const startSign = s % 3 === 0 ? 0 : s % 3 === 1 ? 8 : 4;
      for (let part = 0; part < 20; part++) {
        const lon = s * 30 + part * 1.5;
        assert.equal(
          getVargaSignIndex(lon, 20),
          (startSign + part) % 12,
          `D20 failed at sign ${s}, part ${part}`
        );
      }
    }

    // --- D24 CHATURVIMSHAMSHA / SIDDHAMSHA (Odd=Leo 4, Even=Cancer 3; 24 parts of 1°15') ---
    // Note: Unlike naive continuous modulo, D24 in an Odd sign (part 23 -> Cancer 3) is followed by
    // an Even sign starting in Cancer (3), and Even sign part 23 ends in Gemini (2)!
    for (let s = 0; s < 12; s++) {
      const startSign = s % 2 === 0 ? 4 : 3;
      for (let part = 0; part < 24; part++) {
        const lon = s * 30 + part * 1.25;
        assert.equal(
          getVargaSignIndex(lon, 24),
          (startSign + part) % 12,
          `D24 failed at sign ${s}, part ${part}`
        );
      }
    }
    // Verify Taurus (Even, sign 1) at 29°59' (part 23): (3 + 23) % 12 = 2 (Gemini)
    assert.equal(getVargaSignIndex(dmsToLon(1, 29, 59), 24), 2, 'Taurus 29°59\' in D24 must be Gemini (2)');

    // --- D27 SAPTAVIMSHAMSHA / BHAMSA (Fire=0, Earth=3, Air=6, Water=9; 27 parts of 1°06'40") ---
    for (let s = 0; s < 12; s++) {
      const startSign = (s % 4) * 3;
      for (let part = 0; part < 27; part++) {
        const lon = s * 30 + part * (30 / 27);
        assert.equal(
          getVargaSignIndex(lon, 27),
          (startSign + part) % 12,
          `D27 failed at sign ${s}, part ${part}`
        );
      }
    }
    // Check exact 10°00'00" (part 9) and 20°00'00" (part 18) in Aries D27
    assert.equal(getVargaSignIndex(10.0, 27), 9, 'Aries 10°00\'00" in D27 (part 9) must be Capricorn (9)');
    assert.equal(getVargaSignIndex(20.0, 27), 6, 'Aries 20°00\'00" in D27 (part 18) must be Libra (6)');

    // --- D30 TRIMSHAMSHA (Unequal BPHS segments for Odd and Even signs) ---
    for (let s = 0; s < 12; s++) {
      if (s % 2 === 0) {
        // Odd sign: [0..5)->0, [5..10)->10, [10..18)->8, [18..25)->2, [25..30)->6
        assert.equal(getVargaSignIndex(dmsToLon(s, 0, 0), 30), 0);
        assert.equal(getVargaSignIndex(dmsToLon(s, 4, 59, 59), 30), 0);
        assert.equal(getVargaSignIndex(dmsToLon(s, 5, 0, 0), 30), 10);
        assert.equal(getVargaSignIndex(dmsToLon(s, 9, 59, 59), 30), 10);
        assert.equal(getVargaSignIndex(dmsToLon(s, 10, 0, 0), 30), 8);
        assert.equal(getVargaSignIndex(dmsToLon(s, 17, 59, 59), 30), 8);
        assert.equal(getVargaSignIndex(dmsToLon(s, 18, 0, 0), 30), 2);
        assert.equal(getVargaSignIndex(dmsToLon(s, 24, 59, 59), 30), 2);
        assert.equal(getVargaSignIndex(dmsToLon(s, 25, 0, 0), 30), 6);
        assert.equal(getVargaSignIndex(dmsToLon(s, 29, 59, 0), 30), 6);
      } else {
        // Even sign: [0..5)->1, [5..12)->5, [12..20)->11, [20..25)->9, [25..30)->7
        assert.equal(getVargaSignIndex(dmsToLon(s, 0, 0), 30), 1);
        assert.equal(getVargaSignIndex(dmsToLon(s, 4, 59, 59), 30), 1);
        assert.equal(getVargaSignIndex(dmsToLon(s, 5, 0, 0), 30), 5);
        assert.equal(getVargaSignIndex(dmsToLon(s, 11, 59, 59), 30), 5);
        assert.equal(getVargaSignIndex(dmsToLon(s, 12, 0, 0), 30), 11);
        assert.equal(getVargaSignIndex(dmsToLon(s, 19, 59, 59), 30), 11);
        assert.equal(getVargaSignIndex(dmsToLon(s, 20, 0, 0), 30), 9);
        assert.equal(getVargaSignIndex(dmsToLon(s, 24, 59, 59), 30), 9);
        assert.equal(getVargaSignIndex(dmsToLon(s, 25, 0, 0), 30), 7);
        assert.equal(getVargaSignIndex(dmsToLon(s, 29, 59, 0), 30), 7);
      }
    }

    // --- D40 KHAVEDAMSHA (Odd=Aries 0, Even=Libra 6; 40 parts of 0°45') ---
    for (let s = 0; s < 12; s++) {
      const startSign = s % 2 === 0 ? 0 : 6;
      for (let part = 0; part < 40; part++) {
        const lon = s * 30 + part * 0.75;
        assert.equal(
          getVargaSignIndex(lon, 40),
          (startSign + part) % 12,
          `D40 failed at sign ${s}, part ${part}`
        );
      }
    }

    // --- D45 AKSHAVEDAMSHA (Movable=Aries 0, Fixed=Leo 4, Dual=Sagittarius 8; 45 parts of 0°40') ---
    for (let s = 0; s < 12; s++) {
      const startSign = s % 3 === 0 ? 0 : s % 3 === 1 ? 4 : 8;
      for (let part = 0; part < 45; part++) {
        const lon = s * 30 + part * (30 / 45);
        assert.equal(
          getVargaSignIndex(lon, 45),
          (startSign + part) % 12,
          `D45 failed at sign ${s}, part ${part}`
        );
      }
    }

    // --- D60 SHASHTIAMSHA (Count from same sign; 60 parts of 0°30' + 60 BPHS Deities) ---
    for (let s = 0; s < 12; s++) {
      for (let part = 0; part < 60; part++) {
        const lon = s * 30 + part * 0.5;
        assert.equal(
          getVargaSignIndex(lon, 60),
          (s + part) % 12,
          `D60 failed at sign ${s}, part ${part}`
        );
      }
    }
    // Check D60 deity reversal between Odd and Even signs (BPHS Ch. 6)
    const oddFirstDeity = getD60ShashtiamshaDeity(dmsToLon(0, 0, 10)); // Aries 0°10' -> part 1 (Ghora)
    const oddLastDeity = getD60ShashtiamshaDeity(dmsToLon(0, 29, 50)); // Aries 29°50' -> part 60 (Chandrarekha)
    const evenFirstDeity = getD60ShashtiamshaDeity(dmsToLon(1, 0, 10)); // Taurus 0°10' -> reversed (Chandrarekha)
    const evenLastDeity = getD60ShashtiamshaDeity(dmsToLon(1, 29, 50)); // Taurus 29°50' -> reversed (Ghora)
    assert.equal(oddFirstDeity.name, 'Ghora');
    assert.equal(oddLastDeity.name, 'Chandrarekha');
    assert.equal(evenFirstDeity.name, 'Chandrarekha');
    assert.equal(evenLastDeity.name, 'Ghora');
  });

  await t.test('4. Exhaustive Sign Boundary Verification at 0°00\'00" and 29°59\'00" Across All 12 Signs & 16 Vargas', () => {
    for (let s = 0; s < 12; s++) {
      const lon0 = dmsToLon(s, 0, 0, 0);      // 0°00'00" of sign s
      const lon2959 = dmsToLon(s, 29, 59, 0); // 29°59'00" of sign s
      const isOdd = s % 2 === 0;
      const mod = s % 3;
      const elem = s % 4;

      // Expected sign at 0°00'00" (part = 0) for each of the 16 Shodashavargas:
      const expectedAt0: Record<number, number> = {
        1: s,
        2: isOdd ? 4 : 3,
        3: s,
        4: s,
        7: isOdd ? s : (s + 6) % 12,
        9: elem === 0 ? 0 : elem === 1 ? 9 : elem === 2 ? 6 : 3,
        10: isOdd ? s : (s + 8) % 12,
        12: s,
        16: mod === 0 ? 0 : mod === 1 ? 4 : 8,
        20: mod === 0 ? 0 : mod === 1 ? 8 : 4,
        24: isOdd ? 4 : 3,
        27: (elem * 3) % 12,
        30: isOdd ? 0 : 1,
        40: isOdd ? 0 : 6,
        45: mod === 0 ? 0 : mod === 1 ? 4 : 8,
        60: s
      };

      // Expected sign at 29°59'00" (last part = division - 1) for each of the 16 Shodashavargas:
      const expectedAt2959: Record<number, number> = {
        1: s,
        2: isOdd ? 3 : 4,
        3: (s + 8) % 12,
        4: (s + 9) % 12,
        7: ((isOdd ? s : (s + 6) % 12) + 6) % 12,
        9: ((elem === 0 ? 0 : elem === 1 ? 9 : elem === 2 ? 6 : 3) + 8) % 12,
        10: ((isOdd ? s : (s + 8) % 12) + 9) % 12,
        12: (s + 11) % 12,
        16: ((mod === 0 ? 0 : mod === 1 ? 4 : 8) + 15) % 12,
        20: ((mod === 0 ? 0 : mod === 1 ? 8 : 4) + 19) % 12,
        24: ((isOdd ? 4 : 3) + 23) % 12,
        27: ((elem * 3) + 26) % 12,
        30: isOdd ? 6 : 7,
        40: ((isOdd ? 0 : 6) + 39) % 12,
        45: ((mod === 0 ? 0 : mod === 1 ? 4 : 8) + 44) % 12,
        60: (s + 59) % 12
      };

      for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
        assert.equal(
          getVargaSignIndex(lon0, div),
          expectedAt0[div],
          `0°00'00" boundary failed for sign ${s} in D${div}`
        );
        assert.equal(
          getVargaSignIndex(lon2959, div),
          expectedAt2959[div],
          `29°59'00" boundary failed for sign ${s} in D${div}`
        );

        const deg0 = getVargaDegreeInSign(lon0, div);
        const deg2959 = getVargaDegreeInSign(lon2959, div);
        assert.equal(deg0, 0, `0°00'00" degree in Varga must be 0 for sign ${s} in D${div}`);
        assert.ok(
          deg2959 > 27 && deg2959 < 30,
          `29°59'00" degree in Varga (${deg2959}) must be in [28°, 30°) for sign ${s} in D${div}`
        );
      }
    }

    // Verify formatDMS at 0°00'00" and 29°59'00"
    assert.equal(formatDMS(0), '0° 00\' 00"');
    assert.equal(formatDMS(29 + 59 / 60), '29° 59\' 00"');
  });

  await t.test('5. Golden Reference Benchmark 1: Analytical BPHS Reference Chart Across All 16 Vargas (Ascendant, Sun, Moon, Retrograde Planets)', () => {
    // Construct a deterministic golden reference chart with hand-verified BPHS positions:
    // - Ascendant: Taurus 07°45'00" (lon = 37.75°, signIdx = 1, Even, Fixed, Earth)
    // - Sun:       Leo 00°00'00"    (lon = 120.0°, signIdx = 4, Odd, Fixed, Fire — exact 0° boundary)
    // - Moon:      Cancer 29°59'00" (lon = 119.98333333333333°, signIdx = 3, Even, Movable, Water — exact 29°59' boundary)
    // - Mars (R):  Aries 14°00'00"  (lon = 14.0°, signIdx = 0, Odd, Movable, Fire, Retrograde)
    // - Jupiter(R):Capricorn 22°30' (lon = 292.5°, signIdx = 9, Even, Movable, Earth, Retrograde)
    const refAscendant: HouseCusp = {
      houseNumber: 1,
      longitude: dmsToLon(1, 7, 45, 0), // Taurus 07°45'00"
      signIndex: 1,
      signName: 'Taurus',
      signHindiName: 'वृषभ',
      degreeInSign: 7.75,
      degFormatted: formatDMS(7.75),
      nakshatraName: 'कृत्तिका',
      signLord: 'Venus'
    };

    const makeRefPlanet = (
      id: string,
      name: string,
      hindiName: string,
      signIdx: number,
      deg: number,
      min: number,
      isRetrograde: boolean
    ): PlanetPosition => {
      const lon = dmsToLon(signIdx, deg, min, 0);
      const degInSign = deg + min / 60;
      const sign = ZODIAC_SIGNS[signIdx];
      return {
        id,
        name,
        hindiName,
        symbol: '',
        longitude: lon,
        speed: isRetrograde ? -0.15 : 0.95,
        isRetrograde,
        isCombust: false,
        signIndex: signIdx,
        signName: sign.name,
        signHindiName: sign.hindiName,
        degreeInSign: degInSign,
        degFormatted: formatDMS(degInSign),
        nakshatraIndex: Math.floor(lon / (360 / 27)),
        nakshatraName: 'Ashwini',
        nakshatraHindiName: 'अश्विनी',
        nakshatraLord: 'Ketu',
        pada: 1,
        house: ((signIdx - refAscendant.signIndex + 12) % 12) + 1,
        dignity: 'Neutral',
        dignityHindi: 'सम'
      };
    };

    const refPlanets: PlanetPosition[] = [
      makeRefPlanet('sun', 'Sun', 'सूर्य', 4, 0, 0, false),         // Leo 0°00'
      makeRefPlanet('moon', 'Moon', 'चन्द्र', 3, 29, 59, false),     // Cancer 29°59'
      makeRefPlanet('mars', 'Mars', 'मंगल', 0, 14, 0, true),         // Aries 14°00' (Retrograde)
      makeRefPlanet('jupiter', 'Jupiter', 'बृहस्पति', 9, 22, 30, true) // Capricorn 22°30' (Retrograde)
    ];

    // Hand-verified Golden Reference Table (BPHS Ch. 6) for Ascendant (Taurus 7°45'),
    // Sun (Leo 0°00'), Moon (Cancer 29°59'), Retrograde Mars (Aries 14°00'), Retrograde Jupiter (Capricorn 22°30'):
    const goldenExpected: Record<
      number,
      { asc: number; sun: number; moon: number; mars: number; jupiter: number }
    > = {
      // D1: Taurus(1), Leo(4), Cancer(3), Aries(0), Capricorn(9)
      1: { asc: 1, sun: 4, moon: 3, mars: 0, jupiter: 9 },
      // D2: Taurus 7°45' (Even <15°)->Cancer(3); Leo 0° (Odd <15°)->Leo(4); Cancer 29°59' (Even >=15°)->Leo(4);
      //     Aries 14° (Odd <15°)->Leo(4); Cap 22°30' (Even >=15°)->Leo(4)
      2: { asc: 3, sun: 4, moon: 4, mars: 4, jupiter: 4 },
      // D3: Taurus 7°45' (part 0)->Taurus(1); Leo 0° (part 0)->Leo(4); Cancer 29°59' (part 2, +8)->Pisces(11);
      //     Aries 14° (part 1, +4)->Leo(4); Cap 22°30' (part 2, +8)->Virgo(5)
      3: { asc: 1, sun: 4, moon: 11, mars: 4, jupiter: 5 },
      // D4: Taurus 7°45' (part 1, +3)->Leo(4); Leo 0° (part 0)->Leo(4); Cancer 29°59' (part 3, +9)->Aries(0);
      //     Aries 14° (part 1, +3)->Cancer(3); Cap 22°30' (part 3, +9)->Libra(6)
      4: { asc: 4, sun: 4, moon: 0, mars: 3, jupiter: 6 },
      // D7: Taurus 7°45' (Even, starts Scorpio 7, part 1)->Sagittarius(8); Leo 0° (Odd, part 0)->Leo(4);
      //     Cancer 29°59' (Even, starts Cap 9, part 6, (9+6)%12)->Cancer(3); Aries 14° (Odd, starts 0, part 3)->Cancer(3);
      //     Cap 22°30' (Even, starts Cancer 3, part 5)->Sagittarius(8)
      7: { asc: 8, sun: 4, moon: 3, mars: 3, jupiter: 8 },
      // D9: Taurus 7°45' (Earth->Cap 9, part 2)->Pisces(11); Leo 0° (Fire->Aries 0, part 0)->Aries(0);
      //     Cancer 29°59' (Water->Cancer 3, part 8)->Pisces(11); Aries 14° (Fire->Aries 0, part 4)->Leo(4);
      //     Cap 22°30' (Earth->Cap 9, part 6)->Cancer(3)
      9: { asc: 11, sun: 0, moon: 11, mars: 4, jupiter: 3 },
      // D10: Taurus 7°45' (Even->Cap 9, part 2)->Pisces(11); Leo 0° (Odd->Leo 4, part 0)->Leo(4);
      //      Cancer 29°59' (Even->Pisces 11, part 9)->Sagittarius(8); Aries 14° (Odd->Aries 0, part 4)->Leo(4);
      //      Cap 22°30' (Even->Virgo 5, part 7)->Aries(0)
      10: { asc: 11, sun: 4, moon: 8, mars: 4, jupiter: 0 },
      // D12: Taurus 7°45' (part 3)->Leo(4); Leo 0° (part 0)->Leo(4); Cancer 29°59' (part 11)->Gemini(2);
      //      Aries 14° (part 5)->Virgo(5); Cap 22°30' (part 9)->Libra(6)
      12: { asc: 4, sun: 4, moon: 2, mars: 5, jupiter: 6 },
      // D16: Taurus 7°45' (Fixed->Leo 4, part 4)->Sagittarius(8); Leo 0° (Fixed->Leo 4, part 0)->Leo(4);
      //      Cancer 29°59' (Movable->Aries 0, part 15)->Cancer(3); Aries 14° (Movable->Aries 0, part 7)->Scorpio(7);
      //      Cap 22°30' (Movable->Aries 0, part 12)->Aries(0)
      16: { asc: 8, sun: 4, moon: 3, mars: 7, jupiter: 0 },
      // D20: Taurus 7°45' (Fixed->Sag 8, part 5)-> Taurus(1); Leo 0° (Fixed->Sag 8, part 0)->Sagittarius(8);
      //      Cancer 29°59' (Movable->Aries 0, part 19)->Scorpio(7); Aries 14° (Movable->Aries 0, part 9)->Capricorn(9);
      //      Cap 22°30' (Movable->Aries 0, part 15)->Cancer(3)
      20: { asc: 1, sun: 8, moon: 7, mars: 9, jupiter: 3 },
      // D24: Taurus 7°45' (Even->Cancer 3, part 6)->Capricorn(9); Leo 0° (Odd->Leo 4, part 0)->Leo(4);
      //      Cancer 29°59' (Even->Cancer 3, part 23)->Gemini(2); Aries 14° (Odd->Leo 4, part 11)->Cancer(3);
      //      Cap 22°30' (Even->Cancer 3, part 18)->Capricorn(9)
      24: { asc: 9, sun: 4, moon: 2, mars: 3, jupiter: 9 },
      // D27: Taurus 7°45' (Earth->Cancer 3, part 6)->Capricorn(9); Leo 0° (Fire->Aries 0, part 0)->Aries(0);
      //      Cancer 29°59' (Water->Cap 9, part 26, (9+26)%12)->Pisces(11); Aries 14° (Fire->Aries 0, part 12)->Aries(0);
      //      Cap 22°30' (Earth->Cancer 3, part 20)->Pisces(11)
      27: { asc: 9, sun: 0, moon: 11, mars: 0, jupiter: 11 },
      // D30: Taurus 7°45' (Even 5..12°)->Virgo(5); Leo 0° (Odd 0..5°)->Aries(0);
      //      Cancer 29°59' (Even 25..30°)->Scorpio(7); Aries 14° (Odd 10..18°)->Sagittarius(8);
      //      Cap 22°30' (Even 20..25°)->Capricorn(9)
      30: { asc: 5, sun: 0, moon: 7, mars: 8, jupiter: 9 },
      // D40: Taurus 7°45' (Even->Libra 6, part 10)->Leo(4); Leo 0° (Odd->Aries 0, part 0)->Aries(0);
      //      Cancer 29°59' (Even->Libra 6, part 39)->Capricorn(9); Aries 14° (Odd->Aries 0, part 18)->Libra(6);
      //      Cap 22°30' (Even->Libra 6, part 30)->Aries(0)
      40: { asc: 4, sun: 0, moon: 9, mars: 6, jupiter: 0 },
      // D45: Taurus 7°45' (Fixed->Leo 4, part 11)->Cancer(3); Leo 0° (Fixed->Leo 4, part 0)->Leo(4);
      //      Cancer 29°59' (Movable->Aries 0, part 44)->Sagittarius(8); Aries 14° (Movable->Aries 0, part 21)->Capricorn(9);
      //      Cap 22°30' (Movable->Aries 0, part 33)->Capricorn(9)
      45: { asc: 3, sun: 4, moon: 8, mars: 9, jupiter: 9 },
      // D60: Taurus 7°45' (part 15, +15)->Leo(4); Leo 0° (part 0)->Leo(4);
      //      Cancer 29°59' (part 59, +59)->Gemini(2); Aries 14° (part 28, +28)->Leo(4);
      //      Cap 22°30' (part 45, +45)->Libra(6)
      60: { asc: 4, sun: 4, moon: 2, mars: 4, jupiter: 6 }
    };

    const allVargas = calculateAllVerifiedVargas(refPlanets, refAscendant);

    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const vc = allVargas[div];
      const exp = goldenExpected[div];
      assert.equal(vc.isVerified, true);
      assert.equal(vc.ascendant.signIndex, exp.asc, `Golden Ascendant mismatch in D${div}`);

      const pSun = vc.planets.find(p => p.id === 'sun')!;
      const pMoon = vc.planets.find(p => p.id === 'moon')!;
      const pMars = vc.planets.find(p => p.id === 'mars')!;
      const pJup = vc.planets.find(p => p.id === 'jupiter')!;

      assert.equal(pSun.signIndex, exp.sun, `Golden Sun sign mismatch in D${div}`);
      assert.equal(pMoon.signIndex, exp.moon, `Golden Moon sign mismatch in D${div}`);
      assert.equal(pMars.signIndex, exp.mars, `Golden Retrograde Mars sign mismatch in D${div}`);
      assert.equal(pJup.signIndex, exp.jupiter, `Golden Retrograde Jupiter sign mismatch in D${div}`);

      // Verify retrograde status & negative speed are strictly preserved in every Varga
      assert.equal(pMars.isRetrograde, true, `Mars must remain retrograde in D${div}`);
      assert.ok(pMars.speed < 0, `Mars speed must remain negative in D${div}`);
      assert.equal(pJup.isRetrograde, true, `Jupiter must remain retrograde in D${div}`);
      assert.equal(pSun.isRetrograde, false, `Sun must remain direct in D${div}`);
      assert.equal(pMoon.isRetrograde, false, `Moon must remain direct in D${div}`);

      // Verify house placement relative to Varga Ascendant
      for (const p of vc.planets) {
        const expectedHouse = ((p.signIndex - vc.ascendant.signIndex + 12) % 12) + 1;
        assert.equal(p.house, expectedHouse, `${p.name} house mismatch in D${div}`);
      }
    }
  });

  await t.test('6. Golden Reference Benchmark 2: Independently Verified Real Ephemeris Charts (1947 Independence, 1863 Vivekananda, 2024 Retrograde Mars/Jupiter)', () => {
    // Chart A: 1947-08-15 00:00 IST, New Delhi (28.6139°N, 77.2090°E, Asia/Kolkata)
    // Classical Indian Independence Chart:
    // - Lagna: Taurus (~7°43', Rohini) -> D9 Pisces, D10 Pisces
    // - Sun: Cancer (~27°59', Ashlesha) -> D9 Pisces, D10 Scorpio
    // - Moon: Cancer (~3°59', Pushya) -> D9 Leo, D10 Aries
    const delhi = OFFLINE_CITIES.find(c => c.name === 'New Delhi')!;
    const indUtc = localTimeToUtc('1947-08-15', '00:00', delhi);
    const indD1 = calculateVedicPlanets(indUtc, delhi.latitude, delhi.longitude, 'Lahiri');

    assert.equal(indD1.ascendant.signIndex, 1, '1947 Independence D1 Lagna must be Taurus (1)');
    const indSun = indD1.planets.find(p => p.id === 'sun')!;
    const indMoon = indD1.planets.find(p => p.id === 'moon')!;
    assert.equal(indD1.ascendant.signName, 'Taurus');
    assert.equal(indSun.signIndex, 3, '1947 Independence D1 Sun must be in Cancer (3)');
    assert.equal(indMoon.signIndex, 3, '1947 Independence D1 Moon must be in Cancer (3)');

    // Independently verified Shodashavarga placements for 1947 Independence Ascendant (~37°43'), Sun (~117°59'), Moon (~93°59'):
    const indVargas = calculateAllVerifiedVargas(indD1.planets, indD1.ascendant);
    assert.equal(indVargas[1].ascendant.signIndex, 1);  // Taurus
    assert.equal(indVargas[2].ascendant.signIndex, 3);  // Cancer (Even <15°)
    assert.equal(indVargas[3].ascendant.signIndex, 1);  // Taurus (1st Drekkana)
    assert.equal(indVargas[4].ascendant.signIndex, 4);  // Leo (2nd Chaturthamsha, 4th from Taurus)
    assert.equal(indVargas[7].ascendant.signIndex, 8);  // Sagittarius (Even starts Scorpio 7 + part 1)
    assert.equal(indVargas[9].ascendant.signIndex, 11); // Pisces (Earth starts Cap 9 + part 2)
    assert.equal(indVargas[10].ascendant.signIndex, 11);// Pisces (Even starts Cap 9 + part 2)
    assert.equal(indVargas[12].ascendant.signIndex, 4); // Leo (Taurus 1 + part 3)
    assert.equal(indVargas[16].ascendant.signIndex, 8); // Sagittarius (Fixed starts Leo 4 + part 4)
    assert.equal(indVargas[20].ascendant.signIndex, 1); // Taurus (Fixed starts Sag 8 + part 5)
    assert.equal(indVargas[24].ascendant.signIndex, 9); // Capricorn (Even starts Cancer 3 + part 6)
    assert.equal(indVargas[27].ascendant.signIndex, 9); // Capricorn (Earth starts Cancer 3 + part 6)
    assert.equal(indVargas[30].ascendant.signIndex, 5); // Virgo (Even 5..12° Mercury)
    assert.equal(indVargas[40].ascendant.signIndex, 4); // Leo (Even starts Libra 6 + part 10)
    assert.equal(indVargas[45].ascendant.signIndex, 3); // Cancer (Fixed starts Leo 4 + part 11)
    assert.equal(indVargas[60].ascendant.signIndex, 4); // Leo (Taurus 1 + part 15)

    assert.equal(indVargas[9].planets.find(p => p.id === 'sun')!.signIndex, 11, '1947 Independence D9 Sun must be Pisces (11)');
    assert.equal(indVargas[9].planets.find(p => p.id === 'moon')!.signIndex, 4, '1947 Independence D9 Moon must be Leo (4)');
    assert.equal(indVargas[10].planets.find(p => p.id === 'sun')!.signIndex, 8, '1947 Independence D10 Sun (Cancer 27°59\', part 9 from Pisces) must be Sagittarius (8)');
    assert.equal(indVargas[10].planets.find(p => p.id === 'moon')!.signIndex, 0, '1947 Independence D10 Moon (Cancer 3°59\', part 1 from Pisces) must be Aries (0)');

    // Chart B: 1863-01-12 06:33 IST, Kolkata (Swami Vivekananda Historical Chart)
    // - Lagna: Sagittarius (8), Sun: Sagittarius (8), Moon: Virgo (5), Saturn: Virgo (5), Rahu: Scorpio (7, Retrograde)
    const kolkata = OFFLINE_CITIES.find(c => c.name === 'Kolkata')!;
    const vivUtc = localTimeToUtc('1863-01-12', '06:33', kolkata);
    const vivD1 = calculateVedicPlanets(vivUtc, kolkata.latitude, kolkata.longitude, 'Lahiri');
    assert.equal(vivD1.ascendant.signIndex, 8, '1863 Vivekananda D1 Lagna must be Sagittarius (8)');
    assert.equal(vivD1.planets.find(p => p.id === 'sun')!.signIndex, 8, '1863 Vivekananda D1 Sun must be Sagittarius (8)');
    assert.equal(vivD1.planets.find(p => p.id === 'moon')!.signIndex, 5, '1863 Vivekananda D1 Moon must be Virgo (5)');
    const vivSat = vivD1.planets.find(p => p.id === 'saturn')!;
    const vivRahu = vivD1.planets.find(p => p.id === 'rahu')!;
    assert.equal(vivSat.signIndex, 5, '1863 Vivekananda D1 Saturn must be Virgo (5)');
    assert.equal(vivRahu.isRetrograde, true, '1863 Vivekananda Rahu must be retrograde');

    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const vc = calculateDivisionalChart(vivD1.planets, vivD1.ascendant, div);
      assert.equal(vc.ascendant.signIndex, getVargaSignIndex(vivD1.ascendant.longitude, div));
      const vRahu = vc.planets.find(p => p.id === 'rahu')!;
      assert.equal(vRahu.isRetrograde, true, `1863 Retrograde Rahu must remain retrograde in D${div}`);
    }

    // Chart C: 2024-12-15 12:00 IST, Ujjain (Mars in Cancer retrograde, Jupiter in Taurus retrograde)
    const ujjain = OFFLINE_CITIES.find(c => c.name === 'Ujjain') || OFFLINE_CITIES[0];
    const retroUtc = localTimeToUtc('2024-12-15', '12:00', ujjain);
    const retroD1 = calculateVedicPlanets(retroUtc, ujjain.latitude, ujjain.longitude, 'Lahiri');
    const d1Mars = retroD1.planets.find(p => p.id === 'mars')!;
    const d1Jup = retroD1.planets.find(p => p.id === 'jupiter')!;
    const d1Rahu = retroD1.planets.find(p => p.id === 'rahu')!;

    assert.equal(d1Mars.isRetrograde, true, 'Mars on 2024-12-15 must be astronomically retrograde');
    assert.equal(d1Jup.isRetrograde, true, 'Jupiter on 2024-12-15 must be astronomically retrograde');
    assert.equal(d1Rahu.isRetrograde, true, 'Rahu must be retrograde');

    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const vChart = calculateDivisionalChart(retroD1.planets, retroD1.ascendant, div);
      const vMars = vChart.planets.find(p => p.id === 'mars')!;
      const vJup = vChart.planets.find(p => p.id === 'jupiter')!;
      assert.equal(vMars.isRetrograde, true, `Retrograde Mars must remain retrograde in D${div}`);
      assert.equal(vJup.isRetrograde, true, `Retrograde Jupiter must remain retrograde in D${div}`);
      assert.equal(vMars.signIndex, getVargaSignIndex(d1Mars.longitude, div));
      assert.equal(vJup.signIndex, getVargaSignIndex(d1Jup.longitude, div));
    }
  });

  await t.test('7. Ayanamsa Sensitivity (Lahiri, Raman, KP) & IANA Timezone Verification Across Vargas', () => {
    const ujjain = OFFLINE_CITIES.find(c => c.name === 'Ujjain') || OFFLINE_CITIES[0];
    const utcDate = localTimeToUtc('1990-08-15', '06:30', ujjain);

    const chartLahiri = calculateVedicPlanets(utcDate, ujjain.latitude, ujjain.longitude, 'Lahiri');
    const chartRaman = calculateVedicPlanets(utcDate, ujjain.latitude, ujjain.longitude, 'Raman');
    const chartKP = calculateVedicPlanets(utcDate, ujjain.latitude, ujjain.longitude, 'KP');

    // Raman ayanamsa differs from Lahiri by ~1.45° — in D60 (0°30' per sign), a 1.45° shift moves every planet & Ascendant by ~3 signs!
    const d60Lahiri = calculateDivisionalChart(chartLahiri.planets, chartLahiri.ascendant, 60);
    const d60Raman = calculateDivisionalChart(chartRaman.planets, chartRaman.ascendant, 60);
    const d60KP = calculateDivisionalChart(chartKP.planets, chartKP.ascendant, 60);

    assert.notEqual(
      d60Lahiri.ascendant.signIndex,
      d60Raman.ascendant.signIndex,
      'D60 Ascendant sign must respond to Lahiri vs Raman ayanamsa difference (~1.45°)'
    );
    assert.notEqual(
      d60Lahiri.planets.find(p => p.id === 'sun')!.signIndex,
      d60Raman.planets.find(p => p.id === 'sun')!.signIndex,
      'D60 Sun sign must respond to Lahiri vs Raman ayanamsa difference'
    );
    assert.notEqual(
      d60Lahiri.ascendant.longitude,
      d60KP.ascendant.longitude,
      'D60 Ascendant longitude must respond to Lahiri vs KP ayanamsa difference'
    );

    // Timezone verification: Same wall-clock time (1990-08-15 06:30) in New Delhi (Asia/Kolkata)
    // vs New York (America/New_York, EDT UTC-4 in August) must produce different UTC instants, Ascendants, and Moon D9/D60 positions
    const nyCity = OFFLINE_CITIES.find(c => c.name === 'New York')!;
    const utcDelhi = localTimeToUtc('1990-08-15', '06:30', ujjain);
    const utcNY = localTimeToUtc('1990-08-15', '06:30', nyCity);
    assert.notEqual(utcDelhi.getTime(), utcNY.getTime(), 'Same wall-clock time in different IANA timezones must map to distinct UTC timestamps');

    const nyD1 = calculateVedicPlanets(utcNY, nyCity.latitude, nyCity.longitude, 'Lahiri');
    const nyD9 = calculateDivisionalChart(nyD1.planets, nyD1.ascendant, 9);
    const ujjainD9 = calculateDivisionalChart(chartLahiri.planets, chartLahiri.ascendant, 9);

    // Moon moves ~5° in the 9.5-hour difference between IST and EDT -> different D9 Navamsha!
    assert.notEqual(
      nyD9.planets.find(p => p.id === 'moon')!.signIndex,
      ujjainD9.planets.find(p => p.id === 'moon')!.signIndex,
      'Moon D9 Navamsha must differ across 9.5-hour timezone difference'
    );
  });

  await t.test('8. Saved Kundli Reload Round-Trip & KundliChart Varga Propagation Verification', () => {
    const nyCity = OFFLINE_CITIES.find(c => c.name === 'New York')!;
    const saveRes = saveKundliRecord(
      {
        personName: 'Golden Reference Native',
        birthDate: '1988-11-20',
        birthTime: '14:25',
        city: nyCity,
        coordinates: { latitude: nyCity.latitude, longitude: nyCity.longitude },
        timezoneId: nyCity.timezoneId,
        timezoneOffset: nyCity.timezone,
        ayanamsha: 'Raman',
        calculationSettings: {
          houseSystem: 'WholeSign',
          nodeType: 'True',
          defaultDivision: 9
        }
      },
      { forceCreateNew: true }
    );

    assert.equal(saveRes.success, true);
    assert.ok(saveRes.kundli);
    const savedId = saveRes.kundli.id;

    try {
      const reloaded = getSavedKundliById(savedId);
      assert.ok(reloaded, 'Saved Kundli must be reloadable by ID');
      assert.equal(reloaded.birthDate, '1988-11-20');
      assert.equal(reloaded.birthTime, '14:25');
      assert.equal(reloaded.timezoneId, 'America/New_York');
      assert.equal(reloaded.ayanamsha, 'Raman');
      assert.equal(reloaded.calculationSettings.nodeType, 'True');
      assert.equal(reloaded.calculationSettings.defaultDivision, 9);

      // Direct calculation before save vs reconstructed calculation from reloaded record across all 16 Vargas
      const directUtc = localTimeToUtc('1988-11-20', '14:25', nyCity);
      const directD1 = calculateVedicPlanets(directUtc, nyCity.latitude, nyCity.longitude, 'Raman', {
        nodeMode: 'True'
      });

      for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
        const expectedVarga = calculateDivisionalChart(directD1.planets, directD1.ascendant, div);
        const reloadedVarga = calculateSavedKundliDivisionalChart(reloaded, div);

        assert.equal(
          reloadedVarga.ascendant.signIndex,
          expectedVarga.ascendant.signIndex,
          `Reloaded Kundli D${div} Ascendant sign must match pre-save chart`
        );
        assert.equal(
          reloadedVarga.ascendant.degFormatted,
          expectedVarga.ascendant.degFormatted,
          `Reloaded Kundli D${div} Ascendant degree must match pre-save chart`
        );

        for (let i = 0; i < expectedVarga.planets.length; i++) {
          assert.equal(
            reloadedVarga.planets[i].signIndex,
            expectedVarga.planets[i].signIndex,
            `Reloaded Kundli D${div} planet ${expectedVarga.planets[i].name} sign must match`
          );
          assert.equal(
            reloadedVarga.planets[i].house,
            expectedVarga.planets[i].house,
            `Reloaded Kundli D${div} planet ${expectedVarga.planets[i].name} house must match`
          );
          assert.equal(
            reloadedVarga.planets[i].isRetrograde,
            expectedVarga.planets[i].isRetrograde,
            `Reloaded Kundli D${div} planet ${expectedVarga.planets[i].name} retrograde flag must match`
          );
        }
      }
    } finally {
      deleteKundliRecord(savedId);
    }

    // Verify KundliManagerView passes vargaChart.planets and vargaChart.ascendant to KundliChart
    const managerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
      'utf8'
    );
    assert.ok(
      managerSrc.includes('planets={vargaChart.planets}') &&
        managerSrc.includes('ascendant={vargaChart.ascendant}'),
      'KundliManagerView must pass vargaChart.planets and vargaChart.ascendant to KundliChart'
    );
    // D1 is legitimately shown in the separate फलादेश chart. Verify that the
    // Shodashavarga chart itself consumes the selected Varga, not natal D1.
    const vargaSection = managerSrc.slice(managerSrc.indexOf('planets={vargaChart.planets}'));
    assert.match(vargaSection, /^planets=\{vargaChart\.planets\}\s+ascendant=\{vargaChart\.ascendant\}/);
  });

  await t.test('9. 3600-Point Full Zodiac Sweep (0.0° to 359.9°): Direct Dedicated Functions Match getVargaSignIndex', () => {
    for (let step = 0; step < 3600; step++) {
      const lon = step * 0.1;
      const signIdx = Math.floor(lon / 30);
      const degInSign = lon - signIdx * 30;

      assert.equal(getVargaSignIndex(lon, 1), calculateD1RashiSign(signIdx));
      assert.equal(getVargaSignIndex(lon, 2), calculateD2HoraSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 3), calculateD3DrekkanaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 4), calculateD4ChaturthamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 7), calculateD7SaptamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 9), calculateD9NavamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 10), calculateD10DashamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 12), calculateD12DwadashamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 16), calculateD16ShodashamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 20), calculateD20VimshamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 24), calculateD24ChaturvimshamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 27), calculateD27SaptavimshamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 30), calculateD30TrimshamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 40), calculateD40KhavedamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 45), calculateD45AkshavedamshaSign(signIdx, degInSign));
      assert.equal(getVargaSignIndex(lon, 60), calculateD60ShashtiamshaSign(signIdx, degInSign));
    }
  });
});
