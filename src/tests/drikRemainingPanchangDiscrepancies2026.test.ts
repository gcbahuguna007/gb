import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPanchang, calculateEraSamvatsara, calculateTraditionalSamvatsara } from '../engine/astronomy.ts';
import { calculateCompleteDailyPanchangDetail, getSolarDegreePanchabana } from '../engine/hinduCalendarPanchangEngine.ts';

// Independently copied public reference observations, NOT runtime fetches:
// https://www.drikpanchang.com/panchang/day-panchang.html?date=06/11/2026
// ... analogous 07, 08, 09, 10 November 2026, New Delhi, Asia/Kolkata.
// The lunar model was separately checked against Swiss Ephemeris 2.10.03:
// SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION, topocentric 0 m horizon.
const delhi = {
  name: 'New Delhi', hindiName: 'नई दिल्ली', latitude: 28.6139, longitude: 77.209,
  timezone: 5.5, timezoneId: 'Asia/Kolkata'
};

function minuteOfDay(local: string): number {
  const match = local.match(/(\d{1,2}):(\d{2})\s*(AM|PM|ए\.एम\.|पी\.एम\.)/i);
  assert.ok(match, `Expected local time: ${local}`);
  return (Number(match[1]) % 12 + (/PM|पी/i.test(match[3]) ? 12 : 0)) * 60 + Number(match[2]);
}

test('published lunar rise/set – geometric lunar centre and sunrise-to-sunrise event boundaries', () => {
  const samples = [
    { date: '2026-11-06', rise: 4 * 60 + 43, set: 15 * 60 + 31, next: true },
    { date: '2026-11-07', rise: 5 * 60 + 41, set: 16 * 60 + 2, next: true },
    { date: '2026-11-08', rise: null, set: 16 * 60 + 35, next: false },
    { date: '2026-11-09', rise: 6 * 60 + 40, set: 17 * 60 + 12, next: false },
    { date: '2026-11-10', rise: 7 * 60 + 38, set: 17 * 60 + 52, next: false }
  ] as const;
  for (const { date, rise, set, next } of samples) {
    const p = calculateDailyPanchang(date, delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
    const ts = p.astronomicalTimestamps;
    assert.ok(ts.moonsetMs !== null && ts.moonsetMs >= ts.sunriseMs && ts.moonsetMs < ts.nextSunriseMs, date);
    assert.ok(Math.abs(minuteOfDay(p.moonset) - set) <= 1, `${date}: moonset ${p.moonset}`);
    if (rise === null) {
      assert.equal(ts.moonriseMs, null, date);
      assert.match(p.moonrise, /चन्द्रोदय नहीं/, date);
    } else {
      assert.ok(ts.moonriseMs !== null && ts.moonriseMs >= ts.sunriseMs && ts.moonriseMs < ts.nextSunriseMs, date);
      assert.ok(Math.abs(minuteOfDay(p.moonrise) - rise) <= 1, `${date}: moonrise ${p.moonrise}`);
      assert.equal(p.moonrise.includes('+1 दिन'), next, date);
    }
  }
});

test('numerically independent Swiss Ephemeris lunar-center/no-refraction holdouts', () => {
  // Separately evaluated with pyswisseph 2.10.3.2, MOSEPH, New Delhi 0m:
  // rise_trans(JD_UT, swe.MOON, swe.CALC_{RISE,SET} |
  //   swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION, (77.209,28.6139,0)).
  // These are exact UTC instants rounded to the nearest second, NOT Drik times.
  const references = [
    { date: '2026-11-06', riseUtc: '2026-11-06T23:12:42Z', setUtc: '2026-11-06T10:01:12Z' },
    { date: '2026-11-07', riseUtc: '2026-11-08T00:10:52Z', setUtc: '2026-11-07T10:32:03Z' },
    { date: '2026-11-08', setUtc: '2026-11-08T11:05:08Z' },
    { date: '2026-11-09', riseUtc: '2026-11-09T01:09:36Z', setUtc: '2026-11-09T11:41:38Z' }
  ];
  for (const ref of references) {
    const p = calculateDailyPanchang(ref.date, delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
    assert.ok(p.astronomicalTimestamps.moonsetMs !== null);
    assert.ok(Math.abs(p.astronomicalTimestamps.moonsetMs! - Date.parse(ref.setUtc)) <= 60000,
      `${ref.date} Swiss moonset comparison`);
    if (ref.riseUtc) {
      const rise = p.astronomicalTimestamps.moonriseMs;
      assert.ok(rise !== null, `${ref.date} Swiss lunar event must exist`);
      assert.ok(Math.abs(rise - Date.parse(ref.riseUtc)) <= 60000,
        `${ref.date} Swiss moonrise comparison`);
    }
  }
});

test('era-year names do not overwrite the independently calculated Brihaspatya cycle', () => {
  for (const [year, expected] of [[2082, 'कालयुक्त'], [2083, 'सिद्धार्थी'], [2084, 'रौद्र']] as const) {
    assert.equal(calculateEraSamvatsara('Vikram', year).hindiName, expected);
  }
  for (const [year, expected] of [[1947, 'विश्वावसु'], [1948, 'पराभव'], [1949, 'प्लवंग']] as const) {
    assert.equal(calculateEraSamvatsara('Shaka', year).hindiName, expected);
  }
  assert.equal(calculateEraSamvatsara('Gujarati', 2082).hindiName, 'पिंगल');
  assert.equal(calculateEraSamvatsara('Gujarati', 2083).hindiName, 'कालयुक्त');

  const p = calculateDailyPanchang('2026-11-07', delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
  const details = calculateCompleteDailyPanchangDetail('2026-11-07', delhi);
  assert.equal(p.samvat.brihaspatyaSamvatsara.hindiName, 'रौद्र');
  assert.equal(p.samvat.shalivahanaSamvatsara.hindiName, 'पराभव');
  assert.equal(calculateTraditionalSamvatsara(1948, 2083, 'NorthIndianBrihaspatya').hindiName, 'रौद्र');
  assert.equal(details.samvatSection.vikramSamvat, '2083 सिद्धार्थी');
  assert.equal(details.samvatSection.shakaSamvat, '1948 पराभव');
  assert.equal(details.samvatSection.gujaratiSamvat, '2082 पिंगल');
});

test('source-backed 1-based solar-degree Baana table has intentional empty cells', () => {
  // Muhurta Chintamani (Girish Chand Sharma ed., Marriage Samskaras 206–207)
  // recognises the indicated ordinal degrees; all other cells remain null.
  const table = new Map<number, string>([
    [2, 'मृत्यु बाण'], [3, 'अग्नि बाण'], [5, 'राज बाण'], [7, 'चोर बाण'], [9, 'रोग बाण'],
    [11, 'मृत्यु बाण'], [12, 'अग्नि बाण'], [14, 'राज बाण'], [16, 'चोर बाण'], [18, 'रोग बाण'],
    [20, 'मृत्यु बाण'], [21, 'अग्नि बाण'], [23, 'राज बाण'], [25, 'चोर बाण'], [27, 'रोग बाण'],
    [29, 'मृत्यु बाण'], [30, 'अग्नि बाण']
  ]);
  for (let ordinal = 1; ordinal <= 30; ordinal++) {
    // Longitude n−1+0.5 lies inside the nth degree.
    assert.equal(getSolarDegreePanchabana(180 + ordinal - 0.5), table.get(ordinal) ?? null, `ordinal ${ordinal}`);
  }
});

test('Baana date-boundaries use a solar-longitude numerical root (not fixed daily speed)', () => {
  const expectations = [
    { date: '2026-11-06', must: ['मृत्यु बाण', 'अग्नि बाण'], end: 21 * 60 + 9 },
    { date: '2026-11-07', must: ['अग्नि बाण'], end: 21 * 60 + 4 },
    { date: '2026-11-08', must: ['राज बाण'], end: 20 * 60 + 58 },
    { date: '2026-11-09', must: ['राज बाण'], end: 20 * 60 + 52 },
    { date: '2026-11-10', must: ['चोर बाण'], end: 20 * 60 + 44 }
  ];
  for (const ref of expectations) {
    const d = calculateCompleteDailyPanchangDetail(ref.date, delhi);
    const baana = d.ashubhSamayList.find(x => x.labelHindi === 'बाण');
    assert.ok(baana, ref.date);
    for (const kind of ref.must) assert.ok(baana.timeRangeHindi.includes(kind), `${ref.date}: ${baana.timeRangeHindi}`);
    // Drik and the independently calculated Lahiri solar longitude differ by
    // ~5–6 minutes at these crossings. Do NOT apply a fitted time correction.
    assert.ok(Math.abs(minuteOfDay(baana.timeRangeHindi) - ref.end) <= 7, `${ref.date}: ${baana.timeRangeHindi}`);
  }
});

test('published 22 vs selected sunset-pravishte 21 is a convention difference', () => {
  const p = calculateDailyPanchang('2026-11-07', delhi.latitude, delhi.longitude, delhi.timezone, delhi.timezoneId);
  assert.equal(p.sauraVivaran.conventions.NorthIndiaPravishte.dayOfMonth, 21);
  assert.equal(p.sauraVivaran.conventions.BengalMidnight.dayOfMonth, 22);
});
