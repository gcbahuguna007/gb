import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateVedicPlanets,
  getAyanamsha,
  getJulianDay,
  ZODIAC_SIGNS
} from '../engine/astronomy.ts';
import {
  VERIFIED_SHODASHAVARGA_DIVISIONS,
  getVargaSignIndex,
  getVargaDegreeInSign,
  getVargaPartNumber,
  calculateDivisionalChart,
  calculateAllVerifiedVargas
} from '../engine/vargaEngine.ts';
import {
  DASHA_LORDS,
  YOGINI_LORDS,
  TOTAL_DASHA_YEARS,
  TOTAL_YOGINI_YEARS,
  getVimshottariBalance,
  getYoginiBalance,
  calculateVimshottariDasha,
  calculateYoginiDasha,
  computeYoginiSubPeriods
} from '../engine/dashaEngine.ts';
import { computeVimshottariSubPeriods } from '../components/KundliManagerView.tsx';
import { queryLocations } from '../engine/locationDatabase.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';

describe('1. Navamsha (D9) & Underlying Sidereal Longitude Accuracy', () => {
  it('cancels Earth nutation in longitude (dpsi) so sidereal longitudes and Ascendant match Swiss Ephemeris / AstroSage', () => {
    // 1947-08-15 00:00:00 IST (1947-08-14 18:30:00 UTC), New Delhi (28.6139°N, 77.2090°E)
    const utcDate = localTimeToUtc('1947-08-15', '00:00:00', {
      timezoneId: 'Asia/Kolkata',
      timezone: 5.5
    });
    const chart = calculateVedicPlanets(utcDate, 28.6139, 77.2090, 'Lahiri', {
      nodeMode: 'Mean',
      houseSystem: 'WholeSign'
    });

    // Lahiri Mean Ayanamsha on 15 Aug 1947 is ~23° 07' 33.2" (23.1259°)
    assert.ok(Math.abs(chart.ayanamsha - 23.1259) < 0.001, `Expected Lahiri ~23.1259°, got ${chart.ayanamsha}`);

    // Ascendant: Taurus (signIndex 1) ~7° 43' 54" (longitude ~37.7317°)
    assert.equal(chart.ascendant.signIndex, 1, '1947 Independence Ascendant must be Taurus');
    assert.ok(
      Math.abs(chart.ascendant.degreeInSign - (7 + 43 / 60 + 54 / 3600)) < 0.02,
      `Expected Taurus Ascendant ~7°43'54", got ${chart.ascendant.degFormatted}`
    );

    // Sun: Cancer (signIndex 3) ~27° 59' 17"
    const sun = chart.planets.find(p => p.id === 'sun')!;
    assert.equal(sun.signIndex, 3);
    assert.ok(
      Math.abs(sun.degreeInSign - (27 + 59 / 60 + 17 / 3600)) < 0.01,
      `Expected Sun ~27°59'17" Cancer, got ${sun.degFormatted}`
    );

    // Moon: Cancer (signIndex 3) ~3° 58' 59"
    const moon = chart.planets.find(p => p.id === 'moon')!;
    assert.equal(moon.signIndex, 3);
    assert.ok(
      Math.abs(moon.degreeInSign - (3 + 58 / 60 + 59 / 3600)) < 0.01,
      `Expected Moon ~3°58'59" Cancer, got ${moon.degFormatted}`
    );
  });

  it('verifies 15/08/1985 06:30 IST Bulandshahr D1 & D9 planetary and Ascendant placements', () => {
    // Bulandshahr: 28.4070°N, 77.8498°E, IST (+05:30)
    const utcDate = localTimeToUtc('1985-08-15', '06:30:00', {
      timezoneId: 'Asia/Kolkata',
      timezone: 5.5
    });
    const d1 = calculateVedicPlanets(utcDate, 28.4070, 77.8498, 'Lahiri', {
      nodeMode: 'Mean',
      houseSystem: 'WholeSign'
    });
    const d9 = calculateDivisionalChart(d1.planets, d1.ascendant, 9);

    // D1 Ascendant: Leo (signIndex 4), ~6° 44' -> 3rd Navamsha of Leo (6°40' to 10°00') = Gemini (signIndex 2)
    assert.equal(d1.ascendant.signIndex, 4, 'D1 Ascendant must be Leo (Simha)');
    assert.ok(
      d1.ascendant.degreeInSign >= 6.6667 && d1.ascendant.degreeInSign < 10.0,
      `D1 Ascendant in Bulandshahr should be in 3rd Navamsha (6°40'–10°00'), got ${d1.ascendant.degFormatted}`
    );
    assert.equal(d9.ascendant.signIndex, 2, 'D9 Ascendant in Bulandshahr must be Gemini (Mithuna)');
    assert.equal(d9.ascendant.vargaPartNumber, 3, 'D9 Ascendant must be in 3rd Navamsha');
    assert.equal(d9.ascendant.d1SignIndex, 4, 'D9 Ascendant must record natal D1 sign Leo');

    // Verify every planet's D9 sign and Whole-Sign house relative to Gemini D9 Lagna
    const expectedD9: Record<string, { d1Sign: number; d9Sign: number; d9House: number; part: number }> = {
      sun:     { d1Sign: 3, d9Sign: 11, d9House: 10, part: 9 }, // Cancer 28°29' -> 9th Navamsha -> Pisces (H10)
      moon:    { d1Sign: 3, d9Sign: 6,  d9House: 5,  part: 4 }, // Cancer 12°26' -> 4th Navamsha -> Libra (H5)
      mars:    { d1Sign: 3, d9Sign: 8,  d9House: 7,  part: 6 }, // Cancer 17°02' -> 6th Navamsha -> Sagittarius (H7)
      mercury: { d1Sign: 3, d9Sign: 9,  d9House: 8,  part: 7 }, // Cancer 20°+ (R) -> 7th Navamsha -> Capricorn (H8)
      jupiter: { d1Sign: 9, d9Sign: 2,  d9House: 1,  part: 6 }, // Capricorn 16°51' (R) -> 6th Navamsha -> Gemini (H1)
      venus:   { d1Sign: 2, d9Sign: 0,  d9House: 11, part: 7 }, // Gemini 21°+ -> 7th Navamsha -> Aries (H11)
      saturn:  { d1Sign: 6, d9Sign: 2,  d9House: 1,  part: 9 }, // Libra 28°33' -> 9th Navamsha -> Gemini (H1)
      rahu:    { d1Sign: 0, d9Sign: 5,  d9House: 4,  part: 6 }, // Aries 16°41' -> 6th Navamsha -> Virgo (H4)
      ketu:    { d1Sign: 6, d9Sign: 11, d9House: 10, part: 6 }  // Libra 16°41' -> 6th Navamsha -> Pisces (H10)
    };

    for (const p of d9.planets) {
      const exp = expectedD9[p.id];
      assert.ok(exp, `Unexpected planet ${p.id}`);
      assert.equal(p.d1SignIndex, exp.d1Sign, `${p.id} D1 sign mismatch`);
      assert.equal(p.signIndex, exp.d9Sign, `${p.id} D9 sign mismatch (got ${ZODIAC_SIGNS[p.signIndex].name})`);
      assert.equal(p.house, exp.d9House, `${p.id} D9 house mismatch`);
      assert.equal(p.vargaPartNumber, exp.part, `${p.id} D9 part number mismatch`);
      assert.ok(p.d1DegFormatted && p.d1SignHindiName, `${p.id} should include natal D1 traceability fields`);
    }
  });

  it('resolves Devanagari half-nasal ("बुलन्दशहर") and English ("Bulandshahar") spelling variants to Bulandshahr', () => {
    const queries = ['बुलंदशहर', 'बुलन्दशहर', 'Bulandshahr', 'Bulandshahar', 'बुलन्दशहर, उत्तर प्रदेश'];
    for (const q of queries) {
      const results = queryLocations(q, 5);
      assert.ok(results.length > 0, `Query "${q}" returned no location matches`);
      assert.equal(
        results[0].name,
        'Bulandshahr',
        `Query "${q}" should rank Bulandshahr first, got ${results[0].name}`
      );
      assert.ok(Math.abs(results[0].latitude - 28.4070) < 0.01);
      assert.ok(Math.abs(results[0].longitude - 77.8498) < 0.01);
    }
  });

  it('validates all 108 Navamsha padas and exact 3°20\'00" sign boundaries', () => {
    // Classical Navamsha starting signs: Fire (0,4,8) -> Aries(0), Earth (1,5,9) -> Capricorn(9), Air (2,6,10) -> Libra(6), Water (3,7,11) -> Cancer(3)
    const startSignByMod4 = [0, 9, 6, 3];
    for (let signIdx = 0; signIdx < 12; signIdx++) {
      const startSign = startSignByMod4[signIdx % 4];
      for (let pada = 0; pada < 9; pada++) {
        const expectedD9Sign = (startSign + pada) % 12;
        const padaStartDeg = pada * (30 / 9);
        const padaEndDeg = (pada + 1) * (30 / 9);

        // Just inside start of pada (+0.001 arcsec)
        const lonStart = signIdx * 30 + padaStartDeg + 0.001 / 3600;
        assert.equal(
          getVargaSignIndex(lonStart, 9),
          expectedD9Sign,
          `Sign ${signIdx} pada ${pada + 1} start failed`
        );
        assert.equal(getVargaPartNumber(lonStart, 9), pada + 1);

        // Just inside end of pada (-0.001 arcsec)
        const lonEnd = signIdx * 30 + padaEndDeg - 0.001 / 3600;
        assert.equal(
          getVargaSignIndex(lonEnd, 9),
          expectedD9Sign,
          `Sign ${signIdx} pada ${pada + 1} end failed`
        );
        assert.equal(getVargaPartNumber(lonEnd, 9), pada + 1);
      }
    }
  });
});

describe('2. Complete Shodashavarga (16 Classical Divisional Charts) Verification', () => {
  it('verifies all 16 canonical Parashari Shodashavarga divisions and classical BPHS rules', () => {
    assert.deepEqual(
      [...VERIFIED_SHODASHAVARGA_DIVISIONS],
      [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60]
    );

    // Verify D2 (Hora), D3 (Drekkana), D4 (Chaturthamsha), D7 (Saptamsha), D10 (Dashamsha), D12 (Dwadashamsha), D30 (Trimshamsha)
    // Aries (odd, movable, fire) at 2°00' (part 1 of all equal Vargas, Mars segment in D30)
    assert.equal(getVargaSignIndex(2.0, 2), 4);  // Odd first half -> Leo (4)
    assert.equal(getVargaSignIndex(17.0, 2), 3); // Odd second half -> Cancer (3)
    assert.equal(getVargaSignIndex(32.0, 2), 3); // Even first half (Taurus 2°) -> Cancer (3)
    assert.equal(getVargaSignIndex(47.0, 2), 4); // Even second half (Taurus 17°) -> Leo (4)

    // D30 Trimshamsha unequal segments in Odd (Aries) vs Even (Taurus)
    assert.equal(getVargaSignIndex(2.0, 30), 0);   // Odd 0-5° -> Aries (0)
    assert.equal(getVargaSignIndex(7.0, 30), 10);  // Odd 5-10° -> Aquarius (10)
    assert.equal(getVargaSignIndex(14.0, 30), 8);  // Odd 10-18° -> Sagittarius (8)
    assert.equal(getVargaSignIndex(21.0, 30), 2);  // Odd 18-25° -> Gemini (2)
    assert.equal(getVargaSignIndex(27.0, 30), 6);  // Odd 25-30° -> Libra (6)

    assert.equal(getVargaSignIndex(32.0, 30), 1);  // Even 0-5° -> Taurus (1)
    assert.equal(getVargaSignIndex(38.0, 30), 5);  // Even 5-12° -> Virgo (5)
    assert.equal(getVargaSignIndex(45.0, 30), 11); // Even 12-20° -> Pisces (11)
    assert.equal(getVargaSignIndex(52.0, 30), 9);  // Even 20-25° -> Capricorn (9)
    assert.equal(getVargaSignIndex(57.0, 30), 7);  // Even 25-30° -> Scorpio (7)
  });

  it('maintains Whole-Sign house consistency and retrograde flags across all 16 Shodashavarga charts', () => {
    const utcDate = localTimeToUtc('1985-08-15', '06:30:00', {
      timezoneId: 'Asia/Kolkata',
      timezone: 5.5
    });
    const natal = calculateVedicPlanets(utcDate, 28.4070, 77.8498, 'Lahiri');
    const allVargas = calculateAllVerifiedVargas(natal.planets, natal.ascendant);

    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const vChart = allVargas[div];
      assert.equal(vChart.isVerified, true, `D${div} should be marked verified`);
      assert.equal(vChart.isShodashavarga, true, `D${div} should be marked Shodashavarga`);
      assert.equal(vChart.houses.length, 12, `D${div} must have 12 houses`);
      assert.equal(vChart.houses[0].signIndex, vChart.ascendant.signIndex);

      for (const p of vChart.planets) {
        const expectedHouse = ((p.signIndex - vChart.ascendant.signIndex + 12) % 12) + 1;
        assert.equal(p.house, expectedHouse, `D${div} ${p.id} house mismatch`);
        const natalP = natal.planets.find(np => np.id === p.id)!;
        assert.equal(p.isRetrograde, natalP.isRetrograde, `D${div} ${p.id} retrograde flag mismatch`);
        assert.equal(p.isVargottama, p.signIndex === natalP.signIndex, `D${div} ${p.id} Vargottama mismatch`);
        assert.ok(p.degreeInSign >= 0 && p.degreeInSign < 30, `D${div} ${p.id} degreeInSign out of range`);
        if (div === 60) {
          assert.ok(p.shashtiamshaDeity, 'D60 planet must include Shashtiamsha deity');
          assert.ok(p.shashtiamshaDeity.amshaNumber >= 1 && p.shashtiamshaDeity.amshaNumber <= 60);
        }
      }
    }
  });
});

describe('3. Vimshottari Dasha 5-Level Hierarchy & Zero-Drift Verification', () => {
  it('computes exact Moon Nakshatra balance and normalizes Y/M/D carry-over at boundaries', () => {
    // At exact start of Ashwini (0°): Ketu full 7 years, 0 months, 0 days
    const bal0 = getVimshottariBalance(0);
    assert.equal(bal0.lord, 'Ketu');
    assert.equal(bal0.yearsPart, 7);
    assert.equal(bal0.monthsPart, 0);
    assert.equal(bal0.daysPart, 0);

    // Very close to start of Rohini (40.00001° -> Moon 10 years, remaining ~9.9999925 years)
    // Verify daysPart never equals 30 and monthsPart never equals 12
    const balNearFull = getVimshottariBalance(40.00001);
    assert.equal(balNearFull.lord, 'Moon');
    assert.equal(balNearFull.yearsPart, 10);
    assert.equal(balNearFull.monthsPart, 0);
    assert.equal(balNearFull.daysPart, 0);
    assert.ok(balNearFull.daysPart < 30 && balNearFull.monthsPart < 12);
  });

  it('derives all 5 Vimshottari levels (Maha -> Antar -> Pratyantar -> Sookshma -> Prana) with zero date drift', () => {
    const birthDate = localTimeToUtc('1985-08-15', '06:30:00', {
      timezoneId: 'Asia/Kolkata',
      timezone: 5.5
    });
    const natal = calculateVedicPlanets(birthDate, 28.4070, 77.8498, 'Lahiri');
    const moonLon = natal.planets.find(p => p.id === 'moon')!.longitude;

    const mahadashas = calculateVimshottariDasha(moonLon, birthDate, 3);
    assert.equal(mahadashas.length, 9);

    // Check continuity across all 9 Mahadashas
    assert.equal(mahadashas[0].startDate.getTime(), birthDate.getTime());
    for (let i = 0; i < mahadashas.length; i++) {
      const maha = mahadashas[i];
      if (i > 0) {
        assert.equal(maha.startDate.getTime(), mahadashas[i - 1].endDate.getTime());
      }
      const antars = maha.subPeriods!;
      assert.ok(antars.length >= 1 && antars.length <= 9);
      // Last Antardasha must end at exact Mahadasha endDate
      assert.equal(
        antars[antars.length - 1].endDate.getTime(),
        maha.endDate.getTime(),
        `Maha ${maha.lord} last Antardasha endDate drifted`
      );

      // Check Level 3 (Pratyantar), Level 4 (Sookshma), and Level 5 (Prana) on a full Mahadasha
      if (i === 1) {
        assert.equal(antars.length, 9);
        for (let j = 0; j < antars.length; j++) {
          const antar = antars[j];
          if (j > 0) {
            assert.equal(antar.startDate.getTime(), antars[j - 1].endDate.getTime());
          }
          const pratyantars = computeVimshottariSubPeriods(antar, [maha], birthDate);
          assert.equal(pratyantars.length, 9);
          assert.equal(pratyantars[0].startDate.getTime(), antar.startDate.getTime());
          assert.equal(pratyantars[8].endDate.getTime(), antar.endDate.getTime());

          // Drill into Level 4 (Sookshma) and Level 5 (Prana)
          const p0 = pratyantars[0];
          const sookshmas = computeVimshottariSubPeriods(p0, [maha, antar], birthDate);
          assert.equal(sookshmas.length, 9);
          assert.equal(sookshmas[0].level, 4);
          assert.equal(sookshmas[0].startDate.getTime(), p0.startDate.getTime());
          assert.equal(sookshmas[8].endDate.getTime(), p0.endDate.getTime());

          const s0 = sookshmas[0];
          const pranas = computeVimshottariSubPeriods(s0, [maha, antar, p0], birthDate);
          assert.equal(pranas.length, 9);
          assert.equal(pranas[0].level, 5);
          assert.equal(pranas[0].startDate.getTime(), s0.startDate.getTime());
          assert.equal(pranas[8].endDate.getTime(), s0.endDate.getTime());
        }
      }
    }
  });
});

describe('4. Yogini Dasha Classical 36-Year Cycle & 3-Level Verification', () => {
  it('validates classical 8-Yogini sequence, durations (sum = 36), starting formula (nakIndex + 3) % 8, and 3-level subperiods', () => {
    const sumYears = YOGINI_LORDS.reduce((acc, y) => acc + y.years, 0);
    assert.equal(sumYears, 36);
    assert.equal(TOTAL_YOGINI_YEARS, 36);

    // Ashwini (nakIndex = 0) -> (0 + 3) % 8 = 3 -> Bhramari (Mars, 4 years)
    const ashwiniBal = getYoginiBalance(0);
    assert.equal(ashwiniBal.lord, 'Bhramari');
    assert.equal(ashwiniBal.planetLord, 'Mars');
    assert.equal(ashwiniBal.totalYears, 4);

    // Ardra (nakIndex = 5, 66°40' to 80°00') -> (5 + 3) % 8 = 0 -> Mangala (Moon, 1 year)
    const ardraBal = getYoginiBalance(70.0);
    assert.equal(ardraBal.lord, 'Mangala');
    assert.equal(ardraBal.planetLord, 'Moon');
    assert.equal(ardraBal.totalYears, 1);

    // Verify 3-level Yogini Dasha tree and zero drift
    const birthDate = localTimeToUtc('1985-08-15', '06:30:00', {
      timezoneId: 'Asia/Kolkata',
      timezone: 5.5
    });
    const yoginiDashas = calculateYoginiDasha(102.44, birthDate, 3, 3);
    assert.equal(yoginiDashas.length, 24); // 3 cycles * 8 Yoginis = 24 Mahadashas (108 years)

    for (let i = 0; i < yoginiDashas.length; i++) {
      const maha = yoginiDashas[i];
      if (i > 0) {
        assert.equal(maha.startDate.getTime(), yoginiDashas[i - 1].endDate.getTime());
      }
      const antars = maha.subPeriods!;
      assert.ok(antars && antars.length >= 1 && antars.length <= 8);
      assert.equal(antars[antars.length - 1].endDate.getTime(), maha.endDate.getTime());

      if (i === 1) {
        assert.equal(antars.length, 8);
        for (let j = 0; j < antars.length; j++) {
          const antar = antars[j];
          const pratyantars = computeYoginiSubPeriods(antar, [maha], birthDate);
          assert.equal(pratyantars.length, 8);
          assert.equal(pratyantars[0].level, 3);
          assert.equal(pratyantars[0].startDate.getTime(), antar.startDate.getTime());
          assert.equal(pratyantars[7].endDate.getTime(), antar.endDate.getTime());
        }
      }
    }
  });
});
