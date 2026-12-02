import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import {
  calculateMonthlyHinduCalendar,
  getEkadashiCivilDateOverlap,
  includeEkadashiNumberInCalendarLabel
} from '../engine/hinduCalendarPanchangEngine.ts';

describe('Phase 60 — Ekadashi 11 on every civil date touched by the Tithi', () => {
  it('adds 11 after Dashami when Ekadashi starts after midnight/sunrise', () => {
    const span = getEkadashiCivilDateOverlap(119, 123);
    assert.deepEqual(span, { overlaps: true, atStart: false });
    assert.equal(includeEkadashiNumberInCalendarLabel('10', span), '10,11');
  });

  it('puts 11 before Dwadashi when Ekadashi is present before sunrise', () => {
    const span = getEkadashiCivilDateOverlap(129, 138);
    assert.deepEqual(span, { overlaps: true, atStart: true });
    assert.equal(includeEkadashiNumberInCalendarLabel('12', span), '11,12');
    assert.equal(includeEkadashiNumberInCalendarLabel('11', span), '11');
  });

  it('supports both Shukla 11 and Krishna 26 without duplicating the number', () => {
    assert.equal(getEkadashiCivilDateOverlap(299, 303).overlaps, true);
    assert.equal(getEkadashiCivilDateOverlap(308, 315).overlaps, true);
    assert.equal(includeEkadashiNumberInCalendarLabel('10,11', { overlaps: true, atStart: false }), '10,11');
  });

  it('does not mark a date where Ekadashi ended exactly at its midnight boundary', () => {
    assert.equal(getEkadashiCivilDateOverlap(132, 145).overlaps, false);
    assert.equal(getEkadashiCivilDateOverlap(100, 120).overlaps, false);
    assert.equal(getEkadashiCivilDateOverlap(358, 5).overlaps, false);
    assert.equal(includeEkadashiNumberInCalendarLabel('12', { overlaps: false, atStart: false }), '12');
  });

  it('Nov 20–21, 2026 both display 11, matching the two local dates in Drik Panchang Tithi window', () => {
    // Source: Drik Panchang, New Delhi, Devutthana Ekadashi, begins Nov 20 07:15;
    // ends Nov 21 06:31. Fasting dates are a separate festival decision.
    const delhi = OFFLINE_CITIES.find(city => city.name === 'New Delhi')!;
    const calendar = calculateMonthlyHinduCalendar(2026, 11, delhi);
    const day = (dateStr: string) => calendar.cells.find(cell => cell.dateStr === dateStr)!;
    assert.equal(day('2026-11-19').ekadashiTithiOverlapsDate, false);
    assert.equal(day('2026-11-20').ekadashiTithiOverlapsDate, true);
    assert.equal(day('2026-11-21').ekadashiTithiOverlapsDate, true);
    assert.equal(day('2026-11-22').ekadashiTithiOverlapsDate, false);
    assert.equal(day('2026-11-20').tithiNumbersLabel, '10,11');
    assert.equal(day('2026-11-21').tithiNumbersLabel, '11,12');
    assert.ok(day('2026-11-20').markers.some(marker => marker.type === 'ekadashi'));
    assert.ok(day('2026-11-21').markers.some(marker => marker.type === 'ekadashi'));
  });

  it('Nov 4–5 Rama Ekadashi also displays 11 on both dates without adding an invented previous-day Vrat', () => {
    const delhi = OFFLINE_CITIES.find(city => city.name === 'New Delhi')!;
    const calendar = calculateMonthlyHinduCalendar(2026, 11, delhi);
    const day4 = calendar.cells.find(cell => cell.dateStr === '2026-11-04')!;
    const day5 = calendar.cells.find(cell => cell.dateStr === '2026-11-05')!;
    assert.equal(day4.tithiNumbersLabel, '10,11');
    assert.equal(day5.tithiNumbersLabel, '11');
    assert.equal(day4.festivalNamesHindi.some(name => name.includes('रमा एकादशी')), false);
    assert.equal(day5.festivalNamesHindi.some(name => name.includes('रमा एकादशी')), true);
  });

  it('keeps calendar numerals visible and makes dual-date presence clear to screen readers', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'), 'utf8');
    assert.match(source, /\{cell\.tithiNumbersLabel\}/);
    assert.match(source, /calendar-tithi-numbers-\$\{cell\.dateStr\}/);
    assert.match(source, /cell\.ekadashiTithiOverlapsDate \? ', इस तारीख में एकादशी तिथि 11 भी है'/);
  });
});
