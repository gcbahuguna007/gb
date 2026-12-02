import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTodayDateString } from '../engine/timezoneEngine.ts';

test('Phase194: India after midnight uses the local civil date, not the preceding UTC date', () => {
  const utc = new Date('2026-11-10T19:00:00Z'); // 00:30 on 11 November in India
  assert.equal(utc.toISOString().slice(0, 10), '2026-11-10');
  assert.equal(getTodayDateString('Asia/Kolkata', 5.5, utc), '2026-11-11');
  assert.equal(getTodayDateString('America/Los_Angeles', -8, utc), '2026-11-10');
});

test('Phase194: numerology and cosmic-time defaults follow the active city, never UTC toISOString()', () => {
  const numerology = readFileSync('src/components/AdvancedNumerologyView.tsx', 'utf8');
  const cosmic = readFileSync('src/components/VedicCosmicTimeView.tsx', 'utf8');
  assert.match(numerology, /const getCurrentNumerologyDate[\s\S]*?getTodayDateString\(city\.timezoneId, city\.timezone\)/);
  assert.match(numerology, /useState<string>\(getCurrentNumerologyDate\)/);
  assert.match(numerology, /getCurrentNumerologyDate\(\)\.slice\(0, 4\)/);
  assert.match(cosmic, /useState<string>\(\(\) => \{[\s\S]*?getTodayDateString\(city\.timezoneId, city\.timezone\)/);
  assert.doesNotMatch(numerology, /new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
  assert.doesNotMatch(cosmic, /new Date\(\)\.toISOString\(\)\.split\('T'\)/);
});

test('Phase194: BNN automatic local today resumes without overriding a manually selected day', () => {
  const bnn = readFileSync('src/components/BhriguNandiNadiView.tsx', 'utf8');
  assert.match(bnn, /useState\(\(\) => getTodayDateString\(active\.timezoneId, active\.timezone\)\)/);
  assert.match(bnn, /document\.addEventListener\('visibilitychange', syncLocalToday\)/);
  assert.match(bnn, /window\.addEventListener\('focus', syncLocalToday\)/);
  assert.match(bnn, /setInterval\(syncLocalToday, 30000\)/);
  assert.match(bnn, /if \(!followToday\) return;/);
  assert.match(bnn, /setFollowToday\(false\);setTargetDate\(e\.target\.value\)/);
  assert.match(bnn, /setFollowToday\(true\);setTargetDate\(getTodayDateString\(/);
  assert.match(bnn, /subscribeToDefaultLocation\(setActive\)/);
});

test('Phase194: BNN never displays cached results after birth, transit, city, or rule inputs change', () => {
  const bnn = readFileSync('src/components/BhriguNandiNadiView.tsx', 'utf8');
  assert.match(bnn, /const inputKey = `\$\{date\}\|\$\{time\}\|\$\{targetDate\}\|\$\{rules\}/);
  assert.match(bnn, /\$\{city\?\.latitude\}\|\$\{city\?\.longitude\}\|\$\{city\?\.timezoneId\}\|\$\{city\?\.timezone\}/);
  assert.match(bnn, /setResult\(\{\s*inputKey,/);
  assert.match(bnn, /\{result && result\.inputKey === inputKey && \(\(\)=>\{/);
  assert.match(bnn, /useEffect\(\(\) => \{\s*setResult\(null\);\s*setError\(''\);\s*\}, \[inputKey\]\)/);
});

test('Phase194: Android upgrade version advances without changing the installed application identity', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 15);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
