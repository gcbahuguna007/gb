import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { PrashnaViewer, validatePrashnaSubmission } from '../components/PrashnaViewer.tsx';
import { utcToLocalDetails } from '../engine/timezoneEngine.ts';

const city = OFFLINE_CITIES[0];

test('Phase198: Prashna opens without a fictional question, chosen number or calculated chart', () => {
  const html=renderToStaticMarkup(React.createElement(PrashnaViewer));
  assert.match(html, /data-testid="prashna-awaiting-confirmation"/);
  assert.match(html, /data-testid="prashna-generate-btn"/);
  assert.doesNotMatch(html, /क्या मेरा नया व्यापार सफल होगा/);
  assert.doesNotMatch(html, /संख्या #45/);
  assert.doesNotMatch(html, /के\.पी\. होरारी प्रश्न कुण्डली/);
});

test('Phase198: question and 1–249 horary number are both required before calculation', () => {
  assert.match(validatePrashnaSubmission('', '45', city)!, /वास्तविक प्रश्न/);
  assert.match(validatePrashnaSubmission('क्या नौकरी मिलेगी?', '', city)!, /1 से 249/);
  for (const invalid of ['0', '250', '999', '1.5', '045']) {
    assert.ok(validatePrashnaSubmission('क्या नौकरी मिलेगी?', invalid, city), invalid);
  }
  assert.equal(validatePrashnaSubmission('क्या नौकरी मिलेगी?', '1', city), null);
  assert.equal(validatePrashnaSubmission('  क्या नौकरी मिलेगी? ', '249', city), null);
});

test('Phase198: invalid question coordinates and timezone are not silently replaced', () => {
  assert.match(validatePrashnaSubmission('प्रश्न', '45', {...city,latitude:NaN})!, /निर्देशांक/);
  assert.match(validatePrashnaSubmission('प्रश्न', '45', {...city,longitude:181})!, /निर्देशांक/);
  assert.match(validatePrashnaSubmission('प्रश्न', '45', {...city,timezone:18})!, /समय क्षेत्र/);
});

test('Phase198: the calculation uses a confirmed snapshot and an exact click-time UTC instant', () => {
  const source=readFileSync(new URL('../components/PrashnaViewer.tsx', import.meta.url), 'utf8');
  assert.match(source, /const \[confirmedPrashna, setConfirmedPrashna\] = useState/);
  assert.match(source, /utcDate: new Date\(\)/);
  assert.match(source, /confirmedPrashna\.number/);
  assert.match(source, /confirmedPrashna\.utcDate/);
  assert.match(source, /confirmedPrashna\.city\.latitude/);
  assert.match(source, /setConfirmedPrashna\(null\)/);
  assert.match(source, /horaryCalculation\.error/);
  assert.doesNotMatch(source, /useState\('क्या मेरा नया व्यापार सफल होगा\?'\)/);
  assert.doesNotMatch(source, /useState<string>\('45'\)/);
});

test('Phase198: displayed event time is resolved in the selected place timezone', () => {
  const london={...city,timezone:0,timezoneId:'Europe/London'};
  const instant=new Date('2026-07-15T12:00:00Z');
  const local=utcToLocalDetails(instant,london.timezoneId,london.timezone);
  assert.equal(local.hour,13);
  assert.match(local.formattedTime,/01:00 PM/);
  const source=readFileSync(new URL('../components/PrashnaViewer.tsx', import.meta.url), 'utf8');
  assert.match(source,/utcToLocalDetails\(confirmedPrashna\.utcDate/);
  assert.match(source,/confirmedLocalTime\?\.formattedDate/);
});

test('Phase198: Android version advances with the same app identifier', () => {
  const gradle=readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 19);
  assert.match(gradle,/versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle,/applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
