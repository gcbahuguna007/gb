import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTodayDateString } from '../engine/timezoneEngine.ts';

test('Phase191: Panchang civil date follows the chosen timezone at midnight, not device UTC', () => {
  const justBeforeMidnightInIndia = new Date('2026-11-10T18:29:59.000Z');
  const midnightInIndia = new Date('2026-11-10T18:30:00.000Z');
  assert.equal(getTodayDateString('Asia/Kolkata', 5.5, justBeforeMidnightInIndia), '2026-11-10');
  assert.equal(getTodayDateString('Asia/Kolkata', 5.5, midnightInIndia), '2026-11-11');
  assert.equal(getTodayDateString('America/Los_Angeles', -8, midnightInIndia), '2026-11-10');
  assert.equal(getTodayDateString('Pacific/Auckland', 12, midnightInIndia), '2026-11-11');
});

test('Phase191: invalid IANA timezone keeps the numeric offset fallback', () => {
  assert.equal(getTodayDateString('Invalid/Timezone', 5.5, new Date('2026-11-10T18:30:00Z')), '2026-11-11');
  assert.equal(getTodayDateString('Invalid/Timezone', -8, new Date('2026-11-11T03:00:00Z')), '2026-11-10');
});

test('Phase191: calendar refreshes on document visibility, focus and location change', () => {
  const source = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');
  assert.match(source, /document\.addEventListener\('visibilitychange', handleSyncLiveDate\)/);
  assert.match(source, /document\.removeEventListener\('visibilitychange', handleSyncLiveDate\)/);
  assert.match(source, /window\.addEventListener\('focus', handleSyncLiveDate\)/);
  assert.match(source, /window\.removeEventListener\('focus', handleSyncLiveDate\)/);
  assert.doesNotMatch(source, /window\.addEventListener\('visibilitychange'/);
  assert.match(source, /setInterval\(handleSyncLiveDate, 30000\)/);
  assert.match(source, /\}, \[selectedCity\.timezoneId, selectedCity\.timezone\]\)/);
  assert.match(source, /setTodayDateStr\(previousDate => previousDate === nextDate \? previousDate : nextDate\)/);
});

test('Phase191: a manually chosen date is not silently overwritten at midnight', () => {
  const source = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');
  assert.match(source, /if \(!followToday\) return;[\s\S]*?setSelectedDate\(todayDateStr\)/);
  assert.match(source, /setFollowToday\(false\);\s*setSelectedDate\(dateStr\)/);
  assert.match(source, /setFollowToday\(true\);[\s\S]*?setSelectedDate\(today\)/);
});

test('Phase191: Android update uses a newer version with the original application identity', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 12);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
