/**
 * Phase 451 release gate — actual astronomy.ts execution vs independent
 * published 2026 New Delhi panchang samples. Requires npm ci and Node >=24.12.
 * NOT a runtime feature and NOT a source of application output.
 * These tests intentionally fail on an astronomical discrepancy; they are not
 * self-validating synthetic fixtures. No production calculations are modified.
 *
 * Published sources:
 * https://www.drikpanchang.com/panchang/day-panchang.html?date=06/01/2026
 * https://www.drikpanchang.com/panchang/day-panchang.html?date=19/03/2026
 * https://www.drikpanchang.com/sankranti/sankranti.html?year=2026
 * https://www.drikpanchang.com/festivals/gujarati-newyear/gujarati-newyear-date-time.html?year=2026
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPanchang } from '../engine/astronomy.ts';
import { getSankrantiIngressOnLocalDate } from '../engine/panchangDateFinderEngine.ts';

const DELHI_LAT = 28.6139;
const DELHI_LON = 77.2090;
const DELHI_TIMEZONE = 'Asia/Kolkata';
const asDay = (iso: string) => calculateDailyPanchang(
  iso, DELHI_LAT, DELHI_LON, 5.5, DELHI_TIMEZONE
);
const targetDate = (utcMillis: number) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DELHI_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(utcMillis));
  const value = (kind: string) => parts.find(p=>p.type===kind)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
};
const localHour = (utcMillis: number): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DELHI_TIMEZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(utcMillis));
  return Number(parts.find(p => p.type === 'hour')?.value) * 60 +
    Number(parts.find(p => p.type === 'minute')?.value);
};

test('LIVE: published New Delhi kshaya (2026-01-06/07) and vriddhi (2026-01-09/10) at sunrise', () => {
  const observed = ['2026-01-06','2026-01-07','2026-01-09','2026-01-10']
    .map(day => asDay(day).tithi.number);
  assert.deepEqual(observed, [18,20,22,22]);
});

test('LIVE: 2026 Chaitradi festival day may have Amavasya at sunrise; do not equate it to Udaya Pratipada', () => {
  const before = asDay('2026-03-18');
  const start = asDay('2026-03-19');
  const after = asDay('2026-03-20');
  assert.equal(before.samvat?.vikramSamvat,2082);
  assert.equal(start.samvat?.vikramSamvat,2083);
  assert.equal(start.tithi.number,30);
  assert.equal(after.tithi.number,2);
  assert.ok((start.astronomicalTimestamps?.tithiEndMs ?? 0) >
    (start.astronomicalTimestamps?.hinduSunriseMs ?? 0));
});

test('LIVE: 2026 Gujarati Kartikadi sunrise and year boundary', () => {
  const before=asDay('2026-11-09');
  const start=asDay('2026-11-10');
  assert.equal(before.samvat?.gujaratiVikramSamvat,2082);
  assert.equal(start.samvat?.gujaratiVikramSamvat,2083);
  assert.equal(start.tithi.number,1);
});

const ingresses: Array<[number,string,number]> = [
  [270,'2026-01-14',15*60+13], [300,'2026-02-13',4*60+14],
  [330,'2026-03-15',1*60+8], [0,'2026-04-14',9*60+38],
  [30,'2026-05-15',6*60+28], [60,'2026-06-15',12*60+59],
  [90,'2026-07-16',23*60+45], [120,'2026-08-17',8*60+4],
  [150,'2026-09-17',7*60+58], [180,'2026-10-17',19*60+57],
  [210,'2026-11-16',19*60+48], [240,'2026-12-16',10*60+29]
];
test('LIVE: all 12 published Sankranti local civil dates and moments — tolerance 20 minutes', () => {
  for(const [zodiac, day, publishedMinutes] of ingresses){
    const p=asDay(day);
    const actual=getSankrantiIngressOnLocalDate(p,day);
    assert.ok(actual, `No exact entrance moment on published local date ${day} (${zodiac}°)`);
    assert.equal(targetDate(actual.utcMs), day);
    assert.ok(Math.abs(localHour(actual.utcMs)-publishedMinutes)<=20,
      `Sankranti ${zodiac}° ${day}: actual minute ${localHour(actual.utcMs)} vs published ${publishedMinutes}`);
  }
});

test('LIVE: 2026-04-14 Delhi solar day models use distinct solar ingress cutoffs', () => {
  const p=asDay('2026-04-14');
  const next=asDay('2026-04-15');
  assert.equal(p.sauraVivaran?.conventions?.NorthIndiaPravishte.dayOfMonth,1);
  assert.equal(p.sauraVivaran?.conventions?.OdiaSunrise.dayOfMonth,31);
  assert.equal(p.sauraVivaran?.conventions?.TamilAparahna.dayOfMonth,1);
  assert.equal(p.sauraVivaran?.conventions?.BengalMidnight.dayOfMonth,1);
  assert.equal(next.sauraVivaran?.conventions?.OdiaSunrise.dayOfMonth,1);
});
