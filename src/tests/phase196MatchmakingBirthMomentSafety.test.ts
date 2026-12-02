import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import {
  validateMatchmakingBirthDetails,
  validateConfirmedMatchmakingBirthplace
} from '../components/KundliMatchmakingView.tsx';

const india = OFFLINE_CITIES[0];
const newYork = {
  ...india,
  name: 'New York', hindiName: 'न्यूयॉर्क',
  latitude: 40.7128, longitude: -74.006,
  timezone: -5, timezoneId: 'America/New_York'
};

test('Phase196: spring DST gap is rejected with an explicit birth-time error', () => {
  const error = validateMatchmakingBirthDetails('वर', '2024-03-10', '02:30', newYork);
  assert.ok(error);
  assert.match(error, /समय|DST|NONEXISTENT_LOCAL_TIME/);
  assert.equal(validateMatchmakingBirthDetails('वर', '2024-03-10', '03:30', newYork), null);
});

test('Phase196: fall DST overlap is rejected instead of accepting a guessed UTC instant', () => {
  const error = validateMatchmakingBirthDetails('कन्या', '2024-11-03', '01:30', newYork);
  assert.ok(error);
  assert.match(error, /DST|AMBIGUOUS_LOCAL_TIME/);
  assert.equal(validateMatchmakingBirthDetails('कन्या', '2024-11-03', '02:30', newYork), null);
});

test('Phase196: valid historic years and exact times remain supported', () => {
  assert.equal(validateMatchmakingBirthDetails('वर', '0008-02-29', '00:00:00', india), null);
  assert.equal(validateMatchmakingBirthDetails('कन्या', '2026-11-11', '23:59:59', india), null);
  assert.ok(validateMatchmakingBirthDetails('कन्या', '2026-02-30', '10:00', india));
});

test('Phase196: unconfirmed birthplace labels are rejected, without auto-selecting a different city', () => {
  const placeName = (india.hindiName || india.name).split(' (')[0].trim();
  const region = india.stateHindi || india.state || india.countryHindi || india.country || '';
  const label = region ? `${placeName}, ${region}` : placeName;
  assert.equal(validateConfirmedMatchmakingBirthplace(label, india, 'वर'), null);
  assert.match(validateConfirmedMatchmakingBirthplace('दिल्ली', india, 'वर')!, /वर.*चुनकर/);
  assert.match(validateConfirmedMatchmakingBirthplace('', india, 'कन्या')!, /कन्या.*चुनकर/);
});

test('Phase196: the matching screen contains a guarded calculation and no silent top-result substitution', () => {
  const source = readFileSync(new URL('../components/KundliMatchmakingView.tsx', import.meta.url), 'utf8');
  assert.match(source, /const matchingCalculation = useMemo/);
  assert.match(source, /मिलान गणना में समस्या/);
  assert.match(source, /validateConfirmedMatchmakingBirthplace\(groomPlaceSearch/);
  assert.match(source, /validateConfirmedMatchmakingBirthplace\(bridePlaceSearch/);
  assert.doesNotMatch(source, /effectiveGroomCity|effectiveBrideCity|groomPlaceResults\[0\]|bridePlaceResults\[0\]/);
});

test('Phase196: Android version increments without changing app identity', () => {
  const gradle = readFileSync(new URL('../../android/app/build.gradle', import.meta.url), 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 17);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
