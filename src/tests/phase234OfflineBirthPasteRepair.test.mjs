import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseOfflineBirthText, resolveOfflineBirthPlace } from '../engine/offlineBirthTextParser.ts';

function expectParsed(text, { name, date, time, place, status }) {
  const parsed = parseOfflineBirthText(text);
  assert.equal(parsed.name, name, 'name');
  assert.equal(parsed.date, date, 'date');
  assert.equal(parsed.time, time, 'time');
  assert.equal(parsed.place, place, 'place');
  assert.equal(parsed.placeResolution?.status, status, 'place status');
  return parsed;
}

test('Phase234: multiline labeled Hindi-English details still parse offline', () => {
  const parsed = expectParsed('नाम: गणेश\nजन्मतिथि: 15/12/1997\nसमय: 02:00 pm\nजन्मस्थान: Uttarkashi', {
    name: 'गणेश', date: '1997-12-15', time: '14:00', place: 'Uttarkashi', status: 'exact_city'
  });
  assert.equal(parsed.isFullyVerified, true);
});

test('Phase234: WhatsApp single-line English labeled birth details split correctly', () => {
  const parsed = expectParsed('Name: Rahul Sharma, DOB: 15/12/1997, Time: 02:00 pm, Place: Delhi', {
    name: 'Rahul Sharma', date: '1997-12-15', time: '14:00', place: 'Delhi', status: 'exact_city'
  });
  assert.equal(parsed.warnings.length, 0);
});

test('Phase234: single-line Hindi with Devanagari digits and afternoon before time', () => {
  const parsed = expectParsed('नाम: राहुल शर्मा, जन्मतिथि: १५/१२/१९९७, जन्म समय: दोपहर २:३०, जन्मस्थान: दिल्ली', {
    name: 'राहुल शर्मा', date: '1997-12-15', time: '14:30', place: 'दिल्ली', status: 'exact_city'
  });
  assert.equal(parsed.isFullyVerified, true);
});

test('Phase234: same-line fields without separating commas and different field order', () => {
  expectParsed('Place: Uttarkashi DOB: 15/12/1997 Name: Ganesh Time: 14:20', {
    name: 'Ganesh', date: '1997-12-15', time: '14:20', place: 'Uttarkashi', status: 'exact_city'
  });
});

test('Phase234: existing unlabeled 4-line paste remains supported', () => {
  expectParsed('Ganesh\n15/12/1997\n02.00 pm\nUttarkashi', {
    name: 'Ganesh', date: '1997-12-15', time: '14:00', place: 'Uttarkashi', status: 'exact_city'
  });
});

test('Phase234: comma within city/country is not split as another birth field', () => {
  expectParsed('Name: Priya, Date of Birth: 19 सितम्बर 1999, Time of Birth: 14:25, Place of Birth: London, UK', {
    name: 'Priya', date: '1999-09-19', time: '14:25', place: 'London, UK', status: 'exact_city'
  });
});

test('Phase234: state-only input cannot silently become an arbitrary city', () => {
  const result = parseOfflineBirthText('नाम: Rahul, DOB: 15/12/1997, Time: 2:00pm, Place: Punjab');
  assert.equal(result.placeResolution?.status, 'state_only');
  assert.equal(result.placeResolution?.matchedCity, undefined);
  assert.equal(result.isFullyVerified, false);
});

test('Phase234: unknown place must not guess a city', () => {
  const res = resolveOfflineBirthPlace('NOT_AN_ACTUAL_TOWN__DOES_NOT_EXIST');
  assert.equal(res.status, 'not_found');
  assert.equal(res.matchedCity, undefined);
});

test('Phase234: invalid date/time never becomes fully verified', () => {
  const res = parseOfflineBirthText('Name: Rahul, DOB: 31/02/1997, Time: 25:99, Place: Delhi');
  assert.equal(res.isFullyVerified, false);
  assert.equal(res.date, undefined);
  assert.equal(res.time, undefined);
});

test('Phase234: paste UI has clipboard attempt, fallback, explicit confirmation and full-width mobile panel', () => {
  const ui = fs.readFileSync(new URL('../components/OfflineBirthPaste.tsx', import.meta.url), 'utf8');
  const manager = fs.readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
  assert.match(ui, /navigator\.clipboard\.readText\(\)/);
  assert.match(ui, /पेस्ट.*विवरण पहचानें/);
  assert.match(ui, /data-testid="offline-birth-paste-panel"/);
  assert.match(ui, /order-last basis-full w-full min-w-0/);
  assert.match(manager, /flex flex-wrap items-center justify-between/);
  const preview = ui.slice(ui.indexOf('const handleIdentify'), ui.indexOf('const handleCitySelectChange'));
  assert.match(preview, /const quickFill = getSingleBirthQuickFill\(fresh\)/);
  assert.match(preview, /if \(quickFill\) \{[\s\S]*?onApply\(quickFill\)/, 'only strictly verified details apply on the first click');
  const citySelection = ui.slice(ui.indexOf('const handleCitySelectChange'), ui.indexOf('const readBirthDetailsFromClipboard'));
  assert.doesNotMatch(citySelection, /onApply\(/, 'manually changing a city must not silently submit the form');
  const apply = ui.slice(ui.indexOf('const apply ='), ui.indexOf('return (', ui.indexOf('const apply =')));
  assert.match(apply, /onApply\(/, 'manual confirmation remains for ambiguous records');
});
