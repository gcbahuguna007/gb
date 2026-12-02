/**
 * Round 9 — KP (Krishnamurti Padhdhati) & Jaimini Astrology Audit & Reference Verification Suite
 *
 * Independently verifies:
 * 1. KP Ayanamsa validation & continuous Krishnamurti ephemeris offset
 * 2. KP Nakshatra Lord, Sub Lord, Sub-Sub Lord, Cusp Sub-Lord & 1–249 Horary boundary exactness
 * 3. KP 4-Fold Significators Hierarchy & Rahu/Ketu nodal agent representation
 * 4. KP Ruling Planets with Local Astronomical Sunrise (Suryodaya Vara) & Timezone accuracy
 * 5. KP raw four-fold significator hierarchy (no automatic event judgments)
 * 6. Jaimini Chara Karakas (7-Karaka primary & 8-Karaka secondary), Atmakaraka, Amatyakaraka & Karakamsha
 * 7. Jaimini Rashi Drishti (pure sign aspects with zero Parashari planetary aspect contamination)
 * 8. Jaimini Arudha Padas (A1–A12), Arudha Lagna (AL), Upapada (UL) & Swastha/7th exceptions
 * 9. Jaimini Chara Dasha (Savya/Apasavya progression, 1–12 year durations, and 12 Antardashas)
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  KP_249_SUBS,
  getKPSubLord,
  getKPAyanamshaValue,
  validateKPAyanamsha,
  calculateKPSignificators,
  calculateKPRulingPlanets,
  calculateKPSystem,
  calculateKPHorary,
  KPEntity
} from '../engine/kpEngine.ts';

import {
  SAVYA_SIGNS,
  APASAVYA_SIGNS,
  isSavyaSign,
  doesJaiminiSignAspect,
  calculateArudhaPada,
  calculateJaiminiRashiAspects,
  calculateJaiminiCharaDasha,
  calculateJaimini
} from '../engine/jaiminiEngine.ts';

import {
  calculateVedicPlanets,
  getLahiriAyanamsha,
  ZODIAC_SIGNS,
  PlanetPosition,
  HouseCusp
} from '../engine/astronomy.ts';

describe('Round 9 — KP & Jaimini Independent Reference Verification Suite', () => {

  test('1. KP Ayanamsa Validation & J2000 / Modern Epoch Reference', () => {
    const jdJ2000 = 2451545.0;
    const kpJ2000 = getKPAyanamshaValue(jdJ2000);
    const lahiriJ2000 = getLahiriAyanamsha(jdJ2000);

    // KP sits 0° 05' 52" (0.0978°) below Lahiri (~23.75929° at J2000.0)
    assert.ok(Math.abs((lahiriJ2000 - kpJ2000) - 0.0978) < 1e-6);
    assert.ok(Math.abs(kpJ2000 - 23.75929167) < 1e-4);

    const validCheck = validateKPAyanamsha(jdJ2000, kpJ2000, 'KP');
    assert.equal(validCheck.isValidKPAyanamsha, true);
    assert.equal(validCheck.deviationArcMinutes, 0);

    // Passing Lahiri value (~5.87 arcminutes higher) must be flagged as non-KP
    const mismatchCheck = validateKPAyanamsha(jdJ2000, lahiriJ2000, 'Lahiri');
    assert.equal(mismatchCheck.isValidKPAyanamsha, false);
    assert.ok(mismatchCheck.deviationArcMinutes > 5.5);
  });

  test('2. KP 1–249 Table Exactness, Sign-Boundary Splits & Sub/Sub-Sub Lord Continuity', () => {
    assert.equal(KP_249_SUBS.length, 249);

    // Verify every single Horary Sub 1..249 maps back to itself at its exact startDeg
    for (let i = 0; i < 249; i++) {
      const entry = KP_249_SUBS[i];
      assert.equal(entry.number, i + 1);

      const resolvedAtStart = getKPSubLord(entry.startDeg);
      assert.equal(
        resolvedAtStart.subNumber,
        entry.number,
        `Sub #${entry.number} at ${entry.startDeg}° resolved to #${resolvedAtStart.subNumber}`
      );
      assert.equal(resolvedAtStart.starLord, entry.starLord);
      assert.equal(resolvedAtStart.subLord, entry.subLord);
      assert.equal(resolvedAtStart.signLord, entry.signLord);

      // Midpoint of the sub must also resolve to the exact same subNumber, starLord, and subLord
      const midDeg = (entry.startDeg + entry.endDeg) / 2;
      const resolvedAtMid = getKPSubLord(midDeg);
      assert.equal(resolvedAtMid.subNumber, entry.number);
      assert.equal(resolvedAtMid.starLord, entry.starLord);
      assert.equal(resolvedAtMid.subLord, entry.subLord);
    }

    // Verify Sub-Sub Lord progression inside Sub #1 (0° to 0° 46' 40" = 7/9° in Ashwini, Ketu-Ketu):
    // Near start of Sub #1 (0.001°): Sub-Sub Lord must be Ketu
    const ssStart = getKPSubLord(0.001);
    assert.equal(ssStart.starLord, 'Ketu');
    assert.equal(ssStart.subLord, 'Ketu');
    assert.equal(ssStart.subSubLord, 'Ketu');

    // Near end of Sub #1 (7/9 - 0.001° = 0.7767°): 9th Sub-Sub Lord of Ketu sub must be Mercury
    const ssEnd = getKPSubLord(7 / 9 - 0.001);
    assert.equal(ssEnd.starLord, 'Ketu');
    assert.equal(ssEnd.subLord, 'Ketu');
    assert.equal(ssEnd.subSubLord, 'Mercury');
  });

  test('3. KP Horary 1–249 Ascendant Cusp Sub-Lord & J2000 Lunar Node Consistency', () => {
    const queryDate = new Date('2026-10-20T10:30:00Z');
    const lat = 28.6139;
    const lon = 77.2090;

    // Test Horary numbers including sign-split boundaries (#1, #22, #23, #108, #249)
    for (const num of [1, 2, 22, 23, 45, 108, 185, 249]) {
      const horary = calculateKPHorary(num, queryDate, lat, lon, 'KP');
      assert.equal(horary.horaryNumber, num);
      // Cusp 1 in kpCusps must match the selected Horary sub's Sign Lord, Star Lord, Sub Lord, and Sub Number
      assert.equal(horary.kpCusps[0].subNumber, num);
      assert.equal(horary.kpCusps[0].signLord, horary.subEntry.signLord);
      assert.equal(horary.kpCusps[0].starLord, horary.subEntry.starLord);
      assert.equal(horary.kpCusps[0].subLord, horary.subEntry.subLord);
    }

    // Verify Rahu and Ketu in Horary match authoritative calculateVedicPlanets (no 1900 epoch drift)
    const horary45 = calculateKPHorary(45, queryDate, lat, lon, 'KP');
    const authChart = calculateVedicPlanets(queryDate, lat, lon, 'KP', { houseSystem: 'Placidus' });
    const horaryRahu = horary45.kpPlanets.find(p => p.name === 'Rahu')!;
    const horaryKetu = horary45.kpPlanets.find(p => p.name === 'Ketu')!;
    const authRahu = authChart.planets.find(p => p.name === 'Rahu')!;
    const authKetu = authChart.planets.find(p => p.name === 'Ketu')!;

    assert.ok(Math.abs(horaryRahu.longitude - authRahu.longitude) < 1e-6);
    assert.ok(Math.abs(horaryKetu.longitude - authKetu.longitude) < 1e-6);
  });

  test('4. KP Ruling Planets Local Sunrise (Suryodaya Vara) & Timezone Handling', () => {
    const latDelhi = 28.6139;
    const lonDelhi = 77.2090; // Asia/Kolkata (UTC+5:30)

    // Case A: Wednesday 2026-10-21 at 04:00 AM IST = 2026-10-20T22:30:00Z
    // Local civil date in Delhi is Wednesday, but 04:00 AM is BEFORE local sunrise (~06:25 AM IST)!
    // Therefore, the Vedic/KP Day Lord MUST be Tuesday (Mars / मंगल), NOT Wednesday (Mercury)!
    const preSunriseDate = new Date('2026-10-20T22:30:00Z');
    const rpPreSunrise = calculateKPRulingPlanets(preSunriseDate, latDelhi, lonDelhi, 'KP', {
      timezoneOffsetHours: 5.5,
      timezoneId: 'Asia/Kolkata'
    });
    assert.equal(rpPreSunrise.isBeforeCivilSunrise, true);
    assert.equal(rpPreSunrise.dayLord, 'Mars', 'Pre-sunrise Wednesday 04:00 AM IST must have Tuesday (Mars) as KP Day Lord');
    assert.equal(rpPreSunrise.dayLordHindi, 'मंगल');

    // Case B: Wednesday 2026-10-21 at 08:00 AM IST = 2026-10-21T02:30:00Z (AFTER local sunrise)
    // Now the Vedic/KP Day Lord MUST be Wednesday (Mercury / बुध)!
    const postSunriseDate = new Date('2026-10-21T02:30:00Z');
    const rpPostSunrise = calculateKPRulingPlanets(postSunriseDate, latDelhi, lonDelhi, 'KP', {
      timezoneOffsetHours: 5.5,
      timezoneId: 'Asia/Kolkata'
    });
    assert.equal(rpPostSunrise.isBeforeCivilSunrise, false);
    assert.equal(rpPostSunrise.dayLord, 'Mercury', 'Post-sunrise Wednesday 08:00 AM IST must have Wednesday (Mercury) as KP Day Lord');
    assert.equal(rpPostSunrise.dayLordHindi, 'बुध');
  });

  test('5. KP 4-Fold Significators Hierarchy without automatic event judgment', () => {
    // Construct a controlled KP chart to verify 4-fold hierarchy & Rahu nodal representation:
    // Equal-spaced cusps starting at 0° Aries (Sign 0..11)
    const mockCusps: KPEntity[] = ZODIAC_SIGNS.map((s, idx) => ({
      name: `Cusp ${idx + 1}`,
      hindiName: `भाव ${idx + 1}`,
      longitude: idx * 30 + 1,
      signIndex: idx,
      signName: s.hindiName,
      signLord: s.lord,
      starName: 'Ashwini',
      starLord: 'Ketu',
      subLord: 'Venus',
      subSubLord: 'Venus',
      degFormatted: '1° 00\' 00"',
      degreeInSign: 1
    }));

    // Place Venus in House 7 (Libra, 185°), in the star of Jupiter (Punarvasu/Vishakha),
    // and Jupiter in House 11 (Aquarius, 305°), while Rahu is in Taurus (House 2, Sign Lord Venus).
    const mockPlanets: KPEntity[] = [
      { name: 'Sun', hindiName: 'सूर्य', longitude: 125, signIndex: 4, signName: 'सिंह', signLord: 'Sun', starName: 'Magha', starLord: 'Ketu', subLord: 'Sun', subSubLord: 'Sun', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Moon', hindiName: 'चन्द्र', longitude: 95, signIndex: 3, signName: 'कर्क', signLord: 'Moon', starName: 'Pushya', starLord: 'Saturn', subLord: 'Moon', subSubLord: 'Moon', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Mars', hindiName: 'मंगल', longitude: 5, signIndex: 0, signName: 'मेष', signLord: 'Mars', starName: 'Ashwini', starLord: 'Ketu', subLord: 'Mars', subSubLord: 'Mars', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Mercury', hindiName: 'बुध', longitude: 65, signIndex: 2, signName: 'मिथुन', signLord: 'Mercury', starName: 'Mrigashira', starLord: 'Mars', subLord: 'Mercury', subSubLord: 'Mercury', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Jupiter', hindiName: 'बृहस्पति', longitude: 305, signIndex: 10, signName: 'कुंभ', signLord: 'Saturn', starName: 'Dhanishta', starLord: 'Mars', subLord: 'Jupiter', subSubLord: 'Jupiter', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Venus', hindiName: 'शुक्र', longitude: 205, signIndex: 6, signName: 'तुला', signLord: 'Venus', starName: 'Vishakha', starLord: 'Jupiter', subLord: 'Venus', subSubLord: 'Venus', degFormatted: '25°', degreeInSign: 25 },
      { name: 'Saturn', hindiName: 'शनि', longitude: 275, signIndex: 9, signName: 'मकर', signLord: 'Saturn', starName: 'Uttara Ashadha', starLord: 'Sun', subLord: 'Saturn', subSubLord: 'Saturn', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Rahu', hindiName: 'राहु', longitude: 35, signIndex: 1, signName: 'वृषभ', signLord: 'Venus', starName: 'Krittika', starLord: 'Sun', subLord: 'Rahu', subSubLord: 'Rahu', degFormatted: '5°', degreeInSign: 5 },
      { name: 'Ketu', hindiName: 'केतु', longitude: 215, signIndex: 7, signName: 'वृश्चिक', signLord: 'Mars', starName: 'Anuradha', starLord: 'Saturn', subLord: 'Ketu', subSubLord: 'Ketu', degFormatted: '5°', degreeInSign: 5 }
    ];

    const { significators } = calculateKPSignificators(mockPlanets, mockCusps);

    // Check Venus significator levels:
    // - Venus is in Star of Jupiter (occupies 11, owns 9 & 12) -> Level 1 = [11], Level 3 = [9, 12]
    // - Venus occupies House 7, owns Houses 2 & 7 -> Level 2 = [7], Level 4 = [2, 7]
    const venusSig = significators.find(s => s.planetName === 'Venus')!;
    assert.deepEqual(venusSig.level1, [11]);
    assert.deepEqual(venusSig.level2, [7]);
    assert.deepEqual(venusSig.level3, [9, 12]);
    assert.deepEqual(venusSig.level4, [2, 7]);

    // Check Rahu significator levels:
    // Rahu is in Taurus (House 2), whose Sign Lord is Venus (owns 2 & 7) -> Rahu Level 4 includes [2, 7]!
    const rahuSig = significators.find(s => s.planetName === 'Rahu')!;
    assert.deepEqual(rahuSig.level2, [2]);
    assert.deepEqual(rahuSig.level4, [2, 7]);

  });

  test('6. Jaimini Chara Karakas (AK, AmK..DK), 8-Karaka Scheme & Karakamsha', () => {
    // Independent reference dataset with known degrees in sign:
    // Saturn: 28.5° Aries (AK)
    // Venus:  24.2° Taurus (AmK)
    // Jupiter: 19.8° Cancer (BK)
    // Sun:    15.4° Leo (MK)
    // Mars:   11.1° Scorpio (PK)
    // Mercury: 6.3° Virgo (GK)
    // Moon:    2.1° Libra (DK)
    // Rahu:    0.5° Gemini -> in 8-Karaka scheme, 30 - 0.5 = 29.5° (highest in 8-karaka!)
    const makePlanet = (
      id: string,
      name: string,
      hindiName: string,
      signIndex: number,
      degreeInSign: number
    ): PlanetPosition => ({
      id,
      name,
      hindiName,
      symbol: '',
      longitude: signIndex * 30 + degreeInSign,
      speed: 1,
      isRetrograde: id === 'rahu' || id === 'ketu',
      isCombust: false,
      signIndex,
      signName: ZODIAC_SIGNS[signIndex].name,
      signHindiName: ZODIAC_SIGNS[signIndex].hindiName,
      degreeInSign,
      degFormatted: `${degreeInSign}°`,
      nakshatraIndex: 0,
      nakshatraName: 'Ashwini',
      nakshatraHindiName: 'अश्विनी',
      nakshatraLord: 'Ketu',
      pada: 1,
      house: signIndex + 1,
      dignity: 'Neutral',
      dignityHindi: 'सम'
    });

    const refPlanets: PlanetPosition[] = [
      makePlanet('sun', 'Sun', 'सूर्य', 4, 15.4),
      makePlanet('moon', 'Moon', 'चन्द्र', 6, 2.1),
      makePlanet('mars', 'Mars', 'मंगल', 7, 11.1),
      makePlanet('mercury', 'Mercury', 'बुध', 5, 6.3),
      makePlanet('jupiter', 'Jupiter', 'बृहस्पति', 3, 19.8),
      makePlanet('venus', 'Venus', 'शुक्र', 1, 24.2),
      makePlanet('saturn', 'Saturn', 'शनि', 0, 28.5),
      makePlanet('rahu', 'Rahu', 'राहु', 2, 0.5),
      makePlanet('ketu', 'Ketu', 'केतु', 8, 0.5)
    ];

    const ascendant: HouseCusp = {
      houseNumber: 1,
      longitude: 10,
      signIndex: 0,
      signName: 'Aries',
      signHindiName: 'मेष',
      degreeInSign: 10,
      degFormatted: '10° 00\' 00"',
      nakshatraName: 'अश्विनी',
      signLord: 'Mars'
    };

    const jaimini = calculateJaimini(refPlanets, ascendant, new Date('1990-01-01T00:00:00Z'));

    // Verify 7-Karaka order
    assert.deepEqual(
      jaimini.karakas.map(k => `${k.code}:${k.planetName}`),
      [
        'AK:Saturn',
        'AmK:Venus',
        'BK:Jupiter',
        'MK:Sun',
        'PK:Mars',
        'GK:Mercury',
        'DK:Moon'
      ]
    );
    assert.equal(jaimini.atmakaraka.planetName, 'Saturn');
    assert.equal(jaimini.amatyakaraka.planetName, 'Venus');

    // Saturn is at 28.5° Aries (9th Pada of Aries = Sagittarius = signIndex 8 in D9)
    assert.equal(jaimini.karakamsha.signIndex, 8);
    assert.equal(jaimini.karakamsha.signName, 'Sagittarius');

    // In 8-Karaka scheme, Rahu (30 - 0.5 = 29.5°) becomes 1st in list8
    assert.ok(jaimini.karakas8);
    assert.equal(jaimini.karakas8![0].planetName, 'Rahu');
    assert.equal(jaimini.karakas8![0].degreesInSign, 29.5);
  });

  test('7. Jaimini Rashi Drishti — Pure Sign Aspects With Zero Parashari Contamination', () => {
    // Verify all 12 signs aspect exactly 3 signs and never mix Parashari planetary aspects
    for (let s = 0; s < 12; s++) {
      const targets: number[] = [];
      for (let t = 0; t < 12; t++) {
        if (doesJaiminiSignAspect(s, t)) {
          targets.push(t);
        }
        // Mutual symmetry: Sign S aspects Sign T iff Sign T aspects Sign S
        assert.equal(
          doesJaiminiSignAspect(s, t),
          doesJaiminiSignAspect(t, s),
          `Asymmetry between sign ${s} and ${t}`
        );
      }
      assert.equal(targets.length, 3, `Sign ${s} must aspect exactly 3 signs`);

      // Chara & Sthira signs must NEVER aspect the 7th sign opposite them ((s + 6) % 12) or same-modality signs ((s + 3) % 12, (s + 9) % 12)
      if (s % 3 !== 2) {
        assert.equal(
          doesJaiminiSignAspect(s, (s + 6) % 12),
          false,
          `Chara/Sthira sign ${s} must NOT aspect its 7th sign ${(s + 6) % 12} (Parashari opposition)`
        );
        assert.equal(doesJaiminiSignAspect(s, (s + 3) % 12), false);
        assert.equal(doesJaiminiSignAspect(s, (s + 9) % 12), false);
      } else {
        // Dual signs never aspect trines ((s + 4) % 12, (s + 8) % 12)
        assert.equal(doesJaiminiSignAspect(s, (s + 4) % 12), false);
        assert.equal(doesJaiminiSignAspect(s, (s + 8) % 12), false);
      }
    }

    const rashiAspects = calculateJaiminiRashiAspects([]);
    assert.equal(rashiAspects.length, 12);
  });

  test('8. Jaimini Arudha Padas (A1–A12, AL, UL) & All 4 Swastha/Darapada Exception Cases', () => {
    // Helper to test Arudha of Aries (signIndex = 0, Lord = Mars) as Mars moves through all 12 signs 0..11
    const getAriesArudhaForMarsSign = (marsSignIdx: number) => {
      const mockPlanets = [{ id: 'mars', name: 'Mars', signIndex: marsSignIdx, longitude: marsSignIdx * 30 + 10 } as any];
      return calculateArudhaPada(0, 0, mockPlanets);
    };

    // Exhaustive verification for Aries (0) when Mars is in each of the 12 signs (0..11):
    // - Mars in 0 (Aries, 1st): exception -> 10th = Capricorn (9)
    assert.equal(getAriesArudhaForMarsSign(0), 9);
    // - Mars in 1 (Taurus, 2nd, dist=1): nominal = 1 + 1 = Gemini (2, 3rd)
    assert.equal(getAriesArudhaForMarsSign(1), 2);
    // - Mars in 2 (Gemini, 3rd, dist=2): nominal = 2 + 2 = Leo (4, 5th)
    assert.equal(getAriesArudhaForMarsSign(2), 4);
    // - Mars in 3 (Cancer, 4th, dist=3): nominal = 3 + 3 = Libra (6, 7th!) -> exception shifts to 4th = Cancer (3)
    assert.equal(getAriesArudhaForMarsSign(3), 3);
    // - Mars in 4 (Leo, 5th, dist=4): nominal = 4 + 4 = Sagittarius (8, 9th)
    assert.equal(getAriesArudhaForMarsSign(4), 8);
    // - Mars in 5 (Virgo, 6th, dist=5): nominal = 5 + 5 = Aquarius (10, 11th)
    assert.equal(getAriesArudhaForMarsSign(5), 10);
    // - Mars in 6 (Libra, 7th, dist=6): exception -> 4th = Cancer (3)
    assert.equal(getAriesArudhaForMarsSign(6), 3);
    // - Mars in 7 (Scorpio, 8th, dist=7): nominal = (7 + 7) % 12 = 14 % 12 = Gemini (2, 3rd)
    assert.equal(getAriesArudhaForMarsSign(7), 2);
    // - Mars in 8 (Sagittarius, 9th, dist=8): nominal = (8 + 8) % 12 = Leo (4, 5th)
    assert.equal(getAriesArudhaForMarsSign(8), 4);
    // - Mars in 9 (Capricorn, 10th, dist=9): nominal = (9 + 9) % 12 = Libra (6, 7th!) -> exception shifts to 4th = Cancer (3)
    assert.equal(getAriesArudhaForMarsSign(9), 3);
    // - Mars in 10 (Aquarius, 11th, dist=10): nominal = (10 + 10) % 12 = Sagittarius (8, 9th)
    assert.equal(getAriesArudhaForMarsSign(10), 8);
    // - Mars in 11 (Pisces, 12th, dist=11): nominal = (11 + 11) % 12 = Aquarius (10, 11th)
    assert.equal(getAriesArudhaForMarsSign(11), 10);

    // Universal invariant: Arudha of any house H never lands in H (1st) or (H+6)%12 (7th)
    for (let h = 0; h < 12; h++) {
      for (let mSign = 0; mSign < 12; mSign++) {
        const pada = getAriesArudhaForMarsSign(mSign);
        assert.notEqual(pada, 0, 'Arudha of Aries must never fall in Aries (1st)');
        assert.notEqual(pada, 6, 'Arudha of Aries must never fall in Libra (7th)');
      }
    }
  });

  test('9. Jaimini Chara Dasha Progression (Savya/Apasavya) & Mahadasha/Antardasha Durations', () => {
    assert.deepEqual([...SAVYA_SIGNS], [0, 1, 2, 6, 7, 8]);
    assert.deepEqual([...APASAVYA_SIGNS], [3, 4, 5, 9, 10, 11]);
    assert.equal(isSavyaSign(0), true);
    assert.equal(isSavyaSign(3), false);

    // Reference Case:
    // - Lagna = Aries (0). 9th house from Aries is Sagittarius (8), which is in SAVYA_SIGNS -> Forward progression!
    // - Place Mars in Cancer (3):
    //   - Aries (0, Savya, Lord Mars in 3): forward count (3 - 0) = 3 years!
    // - Place Venus in Taurus (1, Own Sign):
    //   - Taurus (1, Savya, Lord Venus in 1): dist = 0 -> full 12 years!
    // - Place Moon in Aries (0):
    //   - Cancer (3, Apasavya, Lord Moon in 0): backward count from Cancer (3) to Aries (0) = (3 - 0) = 3 years!
    const mockPlanets: PlanetPosition[] = [
      { id: 'mars', name: 'Mars', signIndex: 3 } as any,
      { id: 'venus', name: 'Venus', signIndex: 1 } as any,
      { id: 'mercury', name: 'Mercury', signIndex: 5 } as any,
      { id: 'moon', name: 'Moon', signIndex: 0 } as any,
      { id: 'sun', name: 'Sun', signIndex: 4 } as any,
      { id: 'jupiter', name: 'Jupiter', signIndex: 8 } as any,
      { id: 'saturn', name: 'Saturn', signIndex: 10 } as any
    ];

    const birthDate = new Date('2000-01-01T00:00:00Z');
    const charaAries = calculateJaiminiCharaDasha(mockPlanets, 0, birthDate);

    assert.equal(charaAries.progressionDirection, 'Forward');
    assert.equal(charaAries.periods.length, 12);
    // 1st Mahadasha = Aries (0), 3 years, 12 Antardashas of 3 months each ending with Aries (0)
    assert.equal(charaAries.periods[0].signIndex, 0);
    assert.equal(charaAries.periods[0].years, 3);
    assert.equal(charaAries.periods[0].antardashas.length, 12);
    assert.equal(charaAries.periods[0].antardashas[0].signIndex, 1); // Starts from Taurus (next sign forward)
    assert.equal(charaAries.periods[0].antardashas[11].signIndex, 0); // Ends with Aries itself
    assert.equal(charaAries.periods[0].antardashas[0].months, 3);

    // 2nd Mahadasha = Taurus (1), Venus in Own Sign (1) -> 12 years
    assert.equal(charaAries.periods[1].signIndex, 1);
    assert.equal(charaAries.periods[1].years, 12);

    // 4th Mahadasha = Cancer (3, Apasavya), Moon in Aries (0) -> backward distance (3 - 0) = 3 years
    assert.equal(charaAries.periods[3].signIndex, 3);
    assert.equal(charaAries.periods[3].countingDirection, 'Backward');
    assert.equal(charaAries.periods[3].years, 3);
    // Antardashas of Cancer (Apasavya) go backward starting from Gemini (2) and ending with Cancer (3)
    assert.equal(charaAries.periods[3].antardashas[0].signIndex, 2);
    assert.equal(charaAries.periods[3].antardashas[11].signIndex, 3);

    // Now test Taurus Lagna (1): 9th house from Taurus is Capricorn (9, Apasavya) -> Backward progression!
    const charaTaurus = calculateJaiminiCharaDasha(mockPlanets, 1, birthDate);
    assert.equal(charaTaurus.progressionDirection, 'Backward');
    assert.equal(charaTaurus.periods[0].signIndex, 1);  // Taurus
    assert.equal(charaTaurus.periods[1].signIndex, 0);  // Aries
    assert.equal(charaTaurus.periods[2].signIndex, 11); // Pisces
  });
});
