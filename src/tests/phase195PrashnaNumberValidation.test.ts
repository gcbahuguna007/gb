import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseKpHoraryNumber } from '../engine/horaryInputValidation.ts';

test('Phase195: KP 1–249 accepts exactly the intended positive whole number', () => {
  for (const number of [1, 2, 9, 10, 45, 99, 100, 199, 200, 248, 249]) {
    assert.equal(parseKpHoraryNumber(String(number)), number);
  }
  assert.equal(parseKpHoraryNumber(' 45 '), 45);
});

test('Phase195: invalid input must never be silently changed to another horary number', () => {
  for (const input of ['', ' ', '0', '-1', '250', '999', '001', '045', '1.5', '2e2', '3abc', 'NaN', 'Infinity', '24 9']) {
    assert.equal(parseKpHoraryNumber(input), null, `${JSON.stringify(input)} must be rejected`);
  }
});

test('Phase195: invalid horary input blocks calculation and all dependent results', () => {
  const source = readFileSync('src/components/PrashnaViewer.tsx', 'utf8');
  assert.match(source, /validPrashnaNumber = parseKpHoraryNumber\(prashnaNumberInput\)/);
  assert.match(source, /if \(!confirmedPrashna\) return \{ result: null, error: null \}/);
  assert.match(source, /result: calculateKPHorary\(/);
  assert.match(source, /aria-invalid=\{prashnaNumberInput\.trim\(\) !== '' && validPrashnaNumber === null\}/);
  assert.match(source, /data-testid="prashna-invalid-horary-number" role="alert"/);
  assert.match(source, /\{horary && \(<>/);
  assert.match(source, /\{horary && \(\s*<div className="p-3 bg-\[#F6FBF9\]/);
  assert.doesNotMatch(source, /Math\.min\(249, Math\.max\(1, parsedNum\)\)/);
});

test('Phase195: KP computations use committed inputs and do not recalculate on unconfirmed question text', () => {
  const source = readFileSync('src/components/PrashnaViewer.tsx', 'utf8');
  assert.match(source, /\[confirmedPrashna\]/);
  assert.doesNotMatch(source, /\[confirmedPrashna, questionText\]/);
  assert.match(source, /setConfirmedPrashna\(null\)/);
});

test('Phase195: primary mobile horary controls have comfortable 44px touch targets', () => {
  const source = readFileSync('src/components/PrashnaViewer.tsx', 'utf8');
  assert.match(source, /data-testid="prashna-back-btn"[\s\S]*?className="w-11 h-11/);
  assert.match(source, /className="min-h-11 bg-\[#F6FBF9\]/);
  assert.match(source, /className="min-h-11 bg-\[#0F766E\]/);
  assert.match(source, /className=\{`min-h-11 px-3\.5/);
  assert.match(source, /className="w-full min-h-11 px-3 py-1\.5/);
});

test('Phase195: Android version increases without changing the application identity', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 16);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
