import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { BTRViewer, validateBtrBirthAndEvents } from '../components/BTRViewer.tsx';
import type { BTREventInput } from '../engine/btrEngine.ts';

const city = OFFLINE_CITIES[0];
const lifeEvents: BTREventInput[] = [
  { event: 'वास्तविक नौकरी', eventType: 'career', approxYear: 2015, month: 7 },
  { event: 'वास्तविक विवाह', eventType: 'marriage', approxYear: 2019, month: 11 }
];
const newYork = {
  ...city, name: 'New York', hindiName: 'न्यूयॉर्क',
  latitude: 40.7128, longitude: -74.006, timezone: -5, timezoneId: 'America/New_York'
};

test('Phase197: new BTR page starts with no fabricated birth, life events or score', () => {
  const html = renderToStaticMarkup(React.createElement(BTRViewer));
  assert.match(html, /data-testid="btr-awaiting-real-data"/);
  assert.match(html, /विवरण प्रतीक्षित/);
  assert.match(html, /माह अज्ञात \(केवल वर्ष\)/);
  assert.doesNotMatch(html, /वरीयता सूची \(Ranked Candidate Times\)/);
  assert.doesNotMatch(html, /2015.*2019/);
});

test('Phase197: BTR requires birth date and time and at least two real events', () => {
  assert.match(validateBtrBirthAndEvents('', '', city, [])!, /जन्मतिथि/);
  assert.match(validateBtrBirthAndEvents('2000-01-01', '', city, [])!, /जन्मसमय/);
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city, [])!, /दो वास्तविक/);
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city, lifeEvents.slice(0, 1))!, /दो वास्तविक/);
  assert.equal(validateBtrBirthAndEvents('2000-01-01', '10:15', city, lifeEvents), null);
});

test('Phase197: invalid calendar and DST gap/overlap return errors instead of crashing render', () => {
  assert.ok(validateBtrBirthAndEvents('2024-02-30', '10:15', newYork, lifeEvents));
  assert.match(validateBtrBirthAndEvents('2024-03-10', '02:30', newYork, lifeEvents)!, /NONEXISTENT_LOCAL_TIME/);
  assert.match(validateBtrBirthAndEvents('2024-11-03', '01:30', newYork, lifeEvents)!, /AMBIGUOUS_LOCAL_TIME/);
  assert.equal(validateBtrBirthAndEvents('2000-06-10', '10:15', newYork, lifeEvents), null);
});

test('Phase197: invalid coordinates, future or prebirth events, and invalid months fail closed', () => {
  assert.ok(validateBtrBirthAndEvents('2000-01-01', '10:15', {...city,latitude:NaN}, lifeEvents));
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city,
    [...lifeEvents.slice(0, 1), {...lifeEvents[1],approxYear:1999}])!, /घटना का वर्ष/);
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city,
    [...lifeEvents.slice(0, 1), {...lifeEvents[1],approxYear:2099}])!, /घटना का वर्ष/);
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city,
    [...lifeEvents.slice(0, 1), {...lifeEvents[1],month:13}])!, /माह 1–12/);
});

test('Phase197: duplicated event evidence cannot be counted as two life events', () => {
  assert.match(validateBtrBirthAndEvents('2000-01-01', '10:15', city,
    [lifeEvents[0], {...lifeEvents[0]}])!, /दो अलग-अलग/);
});

test('Phase197: source has no default demo birth/event records and guards both calculation paths', () => {
  const source=readFileSync(new URL('../components/BTRViewer.tsx', import.meta.url), 'utf8');
  assert.match(source, /useState<BTREventInput\[]>\(\[\]\)/);
  assert.match(source, /const btrCalculation = useMemo/);
  assert.match(source, /if \(!btrInput\) return;/);
  assert.match(source, /computeBTRAsync\(btrInput\)\.catch/);
  assert.match(source, /month: newEventMonth \|\| undefined/);
  assert.match(source, /वर्ष के मध्य \(जून\) का अनुमान अब नहीं लगाया जाता/);
  assert.doesNotMatch(source, /useState\('1992-10-24'\)/);
  assert.doesNotMatch(source, /approxYear: 2015, month: 7/);
});

test('Phase197: Android build version advances without changing package identity', () => {
  const gradle=readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 18);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
