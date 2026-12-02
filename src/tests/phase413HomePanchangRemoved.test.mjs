import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync('src/components/HomePageHub.tsx', 'utf8');
const daily = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');

test('Phase413: the entire today Panchang preview and its loading tasks are absent from Home', () => {
  for (const oldFeature of [
    'आज का पंचांग', 'home-overview-title', 'home-overview jgb-overview-card',
    'todayPanchangSummary', 'calculateDailyPanchang', 'getTodayDateString',
    'home-location', 'पंचांग की गणना हो रही है', 'विस्तृत पंचांग देखें'
  ]) {
    assert.ok(!home.includes(oldFeature), `Home still includes removed feature: ${oldFeature}`);
  }
});

test('Phase413: daily Panchang service and its entry in main home cards remain available', () => {
  assert.match(home, /id: 'panchang',[\s\S]*?title: 'दैनिक पंचांग'/);
  assert.match(home, /onClick: \(\) => onSelectModule\('panchang'\)/);
  assert.ok(daily.length > 1000, 'Dedicated Daily Panchang feature must remain intact');
});

test('Phase413: default location choice in settings still works without Home Panchang banner', () => {
  assert.match(home, /settings-default-location-card/);
  assert.match(home, /subscribeToDefaultLocation/);
  assert.match(home, /SmartBirthplaceSearch/);
  assert.match(home, /onSelectCity=\{\(city\) => \{/);
});
