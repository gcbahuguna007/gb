/**
 * Phase 55: Mathematical invariants across zodiac/Varga, Jaimini, and Ashtakavarga.
 * These tests protect exact identities and failure modes; they are not a substitute
 * for independent textual and historical-ephemeris verification of all traditions.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateVedicPlanets, ZODIAC_SIGNS } from '../engine/astronomy.ts';
import {
  VERIFIED_SHODASHAVARGA_DIVISIONS, getVargaSignIndex,
  getVargaDegreeInSign, getVargaPartNumber, getEqualVargaPart,
  calculateDivisionalChart, decomposeSiderealLongitude
} from '../engine/vargaEngine.ts';
import {
  calculateArudhaPada, calculateJaimini,
  calculateJaiminiCharaDasha, doesJaiminiSignAspect
} from '../engine/jaiminiEngine.ts';
import {
  calculateAshtakavarga, applyTrikonaShodhana, applyEkadhipatyaShodhana,
  calculateShodhyaPinda, calculatePlanetBAV
} from '../engine/ashtakavargaEngine.ts';
import { calculateKalaBala } from '../engine/shadbalaEngine.ts';

const birth = new Date('1996-03-21T08:14:00Z');
const chart = calculateVedicPlanets(birth, 28.6139, 77.2090, 'Lahiri');
const seven = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

describe('Phase 55 — chart arithmetic integrity', () => {
  it('all 16 verified Vargas: 12 signs × every segment center have valid signs, parts, and 360° periodicity', () => {
    for (const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
      const segmentCount = div === 30 ? 5 : div;
      for (let sign = 0; sign < 12; sign++) {
        for (let part = 0; part < segmentCount; part++) {
          // D30 has five unequal-sized sections; test its dedicated boundaries separately.
          const deg = div === 30
            ? (sign % 2 === 0 ? [2.5, 7.5, 14, 21.5, 27.5] : [2.5, 8.5, 16, 22.5, 27.5])[part]
            : (part + 0.5) * 30 / div;
          const longitude = sign * 30 + deg;
          const signResult = getVargaSignIndex(longitude, div);
          const partResult = getVargaPartNumber(longitude, div);
          const degrees = getVargaDegreeInSign(longitude, div);
          assert.ok(Number.isInteger(signResult) && signResult >= 0 && signResult < 12, `D${div} sign`);
          assert.equal(partResult, part + 1, `D${div} segment ${part + 1}, natal sign ${sign}`);
          assert.ok(Number.isFinite(degrees) && degrees >= 0 && degrees < 30, `D${div} degrees`);
          for (const shift of [-720, -360, 360, 720]) {
            assert.equal(getVargaSignIndex(longitude + shift, div), signResult);
            assert.equal(getVargaPartNumber(longitude + shift, div), partResult);
            assert.ok(Math.abs(getVargaDegreeInSign(longitude + shift, div) - degrees) < 1e-7);
          }
        }
      }
    }
  });

  it('D9: all 108 padas distribute into exactly nine occurrences of each Navamsha sign', () => {
    const counts = Array(12).fill(0);
    for (let sign = 0; sign < 12; sign++) {
      const row = new Set<number>();
      for (let part = 0; part < 9; part++) {
        const output = getVargaSignIndex(sign * 30 + (part + 0.5) * 30 / 9, 9);
        counts[output]++;
        row.add(output);
      }
      assert.equal(row.size, 9);
    }
    assert.deepEqual(counts, Array(12).fill(9));
  });

  it('Varga rejects non-numeric input, NaN and absent division rather than reporting a false D1', () => {
    for (const invalid of [NaN, Infinity, -Infinity]) {
      assert.throws(() => decomposeSiderealLongitude(invalid));
      assert.throws(() => getVargaSignIndex(invalid, 9));
    }
    assert.throws(() => getEqualVargaPart(NaN, 9));
    assert.throws(() => getEqualVargaPart(10, 0));
    assert.throws(() => getVargaDegreeInSign(20, 13));
    assert.throws(() => getVargaPartNumber(20, 13));
    for (const bad of ['not-a-division', 'D0', 0, -9, 9.5]) {
      assert.throws(() => calculateDivisionalChart(chart.planets, chart.ascendant, bad));
    }
  });

  it('Jaimini: 12 houses × 12 lord positions never yields Arudha in the same or seventh sign', () => {
    for (let houseSign = 0; houseSign < 12; houseSign++) {
      const lord = ZODIAC_SIGNS[houseSign].lord;
      for (let lordSign = 0; lordSign < 12; lordSign++) {
        const minimalLord = [{ id: lord.toLowerCase(), name: lord, signIndex: lordSign }] as any;
        const arudha = calculateArudhaPada(0, houseSign, minimalLord);
        const offset = (lordSign - houseSign + 12) % 12;
        const nominal = (houseSign + 2 * offset) % 12;
        const expected = offset === 0 ? (houseSign + 9) % 12
          : offset === 6 ? (houseSign + 3) % 12
          : nominal === houseSign ? (houseSign + 9) % 12
          : nominal === (houseSign + 6) % 12 ? (houseSign + 3) % 12 : nominal;
        assert.equal(arudha, expected);
        assert.notEqual(arudha, houseSign);
        assert.notEqual(arudha, (houseSign + 6) % 12);
      }
    }
  });

  it('Jaimini: all 12 signs aspect precisely 3 signs, symmetrically, without invalid sign coercion', () => {
    for (let from = 0; from < 12; from++) {
      let count = 0;
      for (let to = 0; to < 12; to++) {
        const relationship = doesJaiminiSignAspect(from, to);
        if (relationship) count++;
        assert.equal(relationship, doesJaiminiSignAspect(to, from));
      }
      assert.equal(count, 3);
    }
    assert.throws(() => doesJaiminiSignAspect(NaN, 0));
    assert.throws(() => doesJaiminiSignAspect(0, 12));
  });

  it('Jaimini Chara Dasha: all ascendants preserve contiguous 12×12 periods and exclusive boundaries', () => {
    const atBoundary = new Date(birth.getTime() + 5 * 365.2425 * 86400000);
    for (let lagna = 0; lagna < 12; lagna++) {
      const result = calculateJaiminiCharaDasha(chart.planets, lagna, birth, atBoundary);
      assert.equal(result.periods.length, 12);
      for (let index = 0; index < 12; index++) {
        const period = result.periods[index];
        assert.ok(period.years >= 1 && period.years <= 12);
        assert.equal(period.antardashas.length, 12);
        assert.equal(period.antardashas[0].startDate.getTime(), period.startDate.getTime());
        assert.equal(period.antardashas[11].endDate.getTime(), period.endDate.getTime());
        for (let antar = 1; antar < 12; antar++) {
          assert.equal(period.antardashas[antar].startDate.getTime(),
            period.antardashas[antar - 1].endDate.getTime());
        }
        if (index) {
          assert.equal(period.startDate.getTime(), result.periods[index - 1].endDate.getTime());
        }
      }
      const boundary = result.periods[0].endDate;
      const atExactBoundary = calculateJaiminiCharaDasha(chart.planets, lagna, birth, boundary);
      assert.equal(atExactBoundary.periods[0].isCurrent, false);
      assert.equal(atExactBoundary.periods[1].isCurrent, true);
    }
  });

  it('Jaimini must not invent missing lord, birth date, or duplicate grahas; transit overlays never distort natal values', () => {
    assert.throws(() => calculateArudhaPada(0, 0, []));
    assert.throws(() => calculateJaiminiCharaDasha(chart.planets.slice(0, 2), 0, birth));
    assert.throws(() => calculateJaiminiCharaDasha(chart.planets, 0, undefined as any));
    assert.throws(() => calculateJaiminiCharaDasha(chart.planets, 0, new Date(NaN)));
    const base = calculateJaimini(chart.planets, chart.ascendant, birth);
    const sun = chart.planets.find(p => p.id === 'sun')!;
    const fakeTransit = { ...sun, isTransitOverlay: true, longitude: 250, signIndex: 8 };
    const withTransit = calculateJaimini([...chart.planets, fakeTransit], chart.ascendant, birth);
    assert.deepEqual(withTransit.karakas, base.karakas);
    assert.deepEqual(withTransit.charaDasha.periods.map(p => p.years), base.charaDasha.periods.map(p => p.years));
    assert.throws(() => calculateJaimini([...chart.planets, { ...sun }], chart.ascendant, birth));
  });

  it('Ashtakavarga reductions never raise bindus and reject incomplete fractional arrays', () => {
    const original = calculateAshtakavarga(chart.planets, chart.ascendant);
    for (const bav of original.bav) {
      const before = bav.bindus;
      const tri = applyTrikonaShodhana(before);
      const occupied = Object.fromEntries(chart.planets.filter(p => seven.includes(p.id))
        .map(p => [p.signIndex, true]));
      const eka = applyEkadhipatyaShodhana(tri, occupied);
      for (let i = 0; i < 12; i++) {
        assert.ok(tri[i] >= 0 && tri[i] <= before[i]);
        assert.ok(eka[i] >= 0 && eka[i] <= tri[i]);
      }
      const pinda = calculateShodhyaPinda(eka, chart.planets);
      assert.equal(pinda.shodhyaPinda, pinda.rashiPinda + pinda.grahaPinda);
      assert.ok(pinda.shodhyaPinda >= 0);
    }
    assert.equal(original.totalBindus, 337);
    assert.throws(() => applyTrikonaShodhana(Array(11).fill(3)));
    assert.throws(() => applyTrikonaShodhana(Array(12).fill(1.5)));
    assert.throws(() => applyEkadhipatyaShodhana([NaN, ...Array(11).fill(1)], {}));
    assert.throws(() => calculateShodhyaPinda(Array(12).fill(1), chart.planets.slice(0, 2)));
    assert.throws(() => calculatePlanetBAV('sun', { sun: 0 }));
  });

  it('Kala Bala cannot silently invent Sun, Moon, or New Delhi when birthplace is unavailable', () => {
    const sun = chart.planets.find(p => p.id === 'sun')!;
    assert.throws(() => calculateKalaBala(sun, chart.planets, birth, {}));
    assert.throws(() => calculateKalaBala(sun, [sun], birth, { latitude: 28.6139, longitude: 77.2090 }));
    const valid = calculateKalaBala(sun, chart.planets, birth,
      { latitude: 28.6139, longitude: 77.2090 });
    assert.ok(Number.isFinite(valid.total));
  });
});
