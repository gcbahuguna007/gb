import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPanchang } from '../engine/astronomy.ts';
import { calculateDailyFestivals } from '../engine/festivalsEngine.ts';
import { calculateMonthlyHinduCalendar, calculateCompleteDailyPanchangDetail } from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateAuspiciousMuhurats } from '../engine/muhuratEngine.ts';

/**
 * Independently transcribed from the public Drik Panchang NEW DELHI pages,
 * captured 2026-11-07. The comparison is offline; it never scrapes Drik or
 * treats a website value as a substitute for the local ephemeris calculation.
 * URLs, timezone and source conventions are pinned for an auditable baseline.
 *
 * https://www.drikpanchang.com/panchang/day-panchang.html?date=06/11/2026&lang=en
 * https://www.drikpanchang.com/panchang/day-panchang.html?date=07/11/2026&lang=en
 * https://www.drikpanchang.com/panchang/day-panchang.html?date=08/11/2026&lang=en
 * https://www.drikpanchang.com/panchang/sunrise/panchang-sunrise.html?lang=en
 */
const delhi = {
  name: 'New Delhi', hindiName: 'नई दिल्ली', state: 'NCT', country: 'India',
  latitude: 28.6139, longitude: 77.209, timezone: 5.5, timezoneId: 'Asia/Kolkata'
};

const newYork = {
  name: 'New York', hindiName: 'न्यूयॉर्क', state: 'NY', country: 'USA',
  latitude: 40.7128, longitude: -74.006, timezone: -5, timezoneId: 'America/New_York'
};

function localMinutes(text: string): number {
  const match = text.replace(/ए\.एम\./g, 'AM').replace(/पी\.एम\./g, 'PM')
    .match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  assert.ok(match, `Local 12-hour time is required: ${text}`);
  return (Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(match[2]);
}

function assertWithinMinutes(label: string, actual: string, expectedMinutes: number, tolerance: number): void {
  const difference = Math.abs(localMinutes(actual) - expectedMinutes);
  assert.ok(difference <= tolerance,
    `${label}: app ${actual}, published ${String(Math.floor(expectedMinutes / 60)).padStart(2, '0')}:${String(expectedMinutes % 60).padStart(2, '0')}, difference ${difference} min (> ${tolerance})`);
}

test('Drik original published Panchang – New Delhi 6–8 Nov 2026, independent numerical samples', () => {
  const samples = [
    { date: '2026-11-06', tithi: 27, nak: 'हस्त', yoga: 'विष्कम्भ', karana: 'तैतिल',
      sunrise: 397, sunset: 1053, tithiEnd: 630, nakEnd: 283, yogaEnd: 250, karana2End: 1356 },
    { date: '2026-11-07', tithi: 28, nak: 'चित्रा', yoga: 'प्रीति', karana: 'वणिज',
      sunrise: 397, sunset: 1052, tithiEnd: 647, nakEnd: 352, yogaEnd: 208, karana2End: 1384 },
    { date: '2026-11-08', tithi: 29, nak: 'स्वाति', yoga: 'आयुष्मान', karana: 'शकुनि',
      sunrise: 398, sunset: 1051, tithiEnd: 687, nakEnd: 0, yogaEnd: 183, karana2End: 1436 }
  ] as const;

  for (const ref of samples) {
    const p = calculateDailyPanchang(ref.date, delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
    assert.equal(p.tithi.number, ref.tithi, ref.date);
    assert.equal(p.nakshatra.hindiName, ref.nak, ref.date);
    assert.equal(p.yoga.hindiName, ref.yoga, ref.date);
    assert.equal(p.karana.hindiName, ref.karana, ref.date);
    assertWithinMinutes(`${ref.date} sunrise`, p.sunrise, ref.sunrise, 2);
    assertWithinMinutes(`${ref.date} sunset`, p.sunset, ref.sunset, 2);
    assertWithinMinutes(`${ref.date} tithi end`, p.tithi.endTime, ref.tithiEnd, 2);
    if (ref.nakEnd !== 0) {
      assertWithinMinutes(`${ref.date} nakshatra end (+1 day)`, p.nakshatra.endTime, ref.nakEnd, 2);
      assert.match(p.nakshatra.endTime, /\+1 दिन/);
    }
    assertWithinMinutes(`${ref.date} yoga end (+1 day)`, p.yoga.endTime, ref.yogaEnd, 2);
    assertWithinMinutes(`${ref.date} second karana end`, p.karana.secondKarana!.endTime, ref.karana2End, 2);
  }
});

test('Drik published 7 Nov 2026 Muhurta timings follow variable local night-muhurta', () => {
  const d = calculateCompleteDailyPanchangDetail('2026-11-07', delhi);
  const shubh = (label: string) => {
    const row = d.shubhSamayList.find(x => x.labelHindi === label);
    assert.ok(row, label);
    return row.timeRangeHindi.split(' से ');
  };
  // From Drik 7 Nov: Brahma 04:53–05:45, Pratah 05:19–06:37,
  // Godhuli 17:32–17:58, Abhijit 11:43–12:26.
  const cases: [string, number, number][] = [
    ['ब्रह्म मुहूर्त', 293, 345],
    ['प्रातः सन्ध्या', 319, 397],
    ['गोधूलि मुहूर्त', 1052, 1078],
    ['अभिजित मुहूर्त', 703, 746]
  ];
  for (const [label, start, end] of cases) {
    const [actualStart, actualEnd] = shubh(label);
    assertWithinMinutes(`${label} start`, actualStart, start, 2);
    assertWithinMinutes(`${label} end`, actualEnd, end, 2);
  }
  const derived = calculateAuspiciousMuhurats(d.panchang);
  assertWithinMinutes('derived Brahma Muhurta', derived.brahmaMuhurat, 293, 2);
  assertWithinMinutes('derived Godhuli', derived.godhuliMuhurat, 1052, 2);
});

test('Drik public Delhi festival dates are not duplicated on subsequent sunrise dates', () => {
  const month = calculateMonthlyHinduCalendar(2026, 11, delhi, 'Purnimanta');
  const lookup = (date: string) => {
    const cell = month.cells.find(c => c.dateStr === date);
    assert.ok(cell);
    return cell;
  };
  const d6 = lookup('2026-11-06');
  const d7 = lookup('2026-11-07');
  const d8 = lookup('2026-11-08');
  const d9 = lookup('2026-11-09');

  assert.ok(d6.festivals.some(f => f.id === 'dhanteras'));
  assert.ok(d6.festivals.some(f => f.id === 'pradosh_28'));
  assert.ok(!d7.festivals.some(f => f.id === 'dhanteras' || f.id === 'pradosh_28'));
  assert.ok(d7.festivals.some(f => f.id === 'masik_shivaratri'));
  assert.ok(d7.festivals.some(f => f.id === 'kali_chaudas_nishita'));
  assert.ok(!d8.festivals.some(f => f.id === 'masik_shivaratri'));
  assert.ok(d8.festivals.some(f => f.id === 'diwali_mahalakshmi_puja'));
  assert.ok(d8.festivals.some(f => f.id === 'naraka_chaturdashi'));
  assert.ok(!d9.festivals.some(f => f.id === 'diwali_mahalakshmi_puja'));

  for (const d of [d6, d7, d8, d9]) {
    const p = calculateDailyPanchang(d.dateStr, delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
    const daily = calculateDailyFestivals(p, d.dateStr, delhi);
    assert.deepEqual(d.festivals.map(f => f.id), daily.map(f => f.id), `${d.dateStr}: month and day must agree`);
    assert.ok(d.festivalNamesHindi.length > 0);
  }
});

test('No hardcoded New Delhi November festival-name overrides for New York', () => {
  const indian = calculateMonthlyHinduCalendar(2026, 11, delhi);
  const american = calculateMonthlyHinduCalendar(2026, 11, newYork);
  const date = '2026-11-07';
  const india = indian.cells.find(c => c.dateStr === date)!;
  const usa = american.cells.find(c => c.dateStr === date)!;
  assert.notDeepEqual(india.festivalNamesHindi, usa.festivalNamesHindi);
  assert.ok(india.festivalNamesHindi.includes('काली चौदस'));
  assert.ok(!usa.festivalNamesHindi.includes('काली चौदस'));
});

test('Solar Pravishte is explicitly convention-dependent, not a fabricated exact match', () => {
  const p = calculateDailyPanchang('2026-11-07', delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
  assert.equal(p.sauraVivaran.conventions.BengalMidnight.dayOfMonth, 22);
  assert.equal(p.sauraVivaran.conventions.NorthIndiaPravishte.dayOfMonth, 21);
  // Drik's published date shows 22. Do not silently change the app's selected
  // North Indian sunset-based tradition, nor present the two as identical.
});
