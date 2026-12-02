import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkpoint, summarizeChecks, parseJavaVersion, inspectBuiltAssets, compareSyncedWebAssets, inspectRelease } from '../../scripts/audit-phase296-release-readiness.mjs';

test('Phase296: required failure always blocks release, without hiding evidence', () => {
  const outcome = summarizeChecks([checkpoint('ok', true, 'ok'), checkpoint('missing-dist', false, 'absent')]);
  assert.equal(outcome.ready, false);
  assert.deepEqual(outcome.blocked, ['missing-dist']);
});
test('Phase296: only passing required checks can mark readiness', () => {
  assert.equal(summarizeChecks([checkpoint('node', true, '24.12.0'), checkpoint('fonts', true, '9/9')]).ready, true);
});
test('Phase296: optional unverified check does not masquerade as pass', () => {
  const item = checkpoint('real-device', false, 'not tested', false);
  assert.equal(item.status, 'unverified');
  assert.equal(summarizeChecks([item]).passed, 0);
});
test('Phase296: JDK versions are parsed without guessing', () => {
  assert.equal(parseJavaVersion('openjdk version "21.0.6" 2025-01-21'), 21);
  assert.equal(parseJavaVersion('java version "1.8.0_402"'), 8);
  assert.equal(parseJavaVersion('JAVA_HOME is not set'), null);
});
test('Phase296: missing web build is correctly blocked', () => {
  const base = mkdtempSync(join(tmpdir(), 'jgb-phase296-missing-'));
  try { assert.equal(inspectBuiltAssets(base).ok, false); } finally { rmSync(base, { recursive: true, force: true }); }
});
test('Phase296: real index/JS/CSS files are needed for build evidence', () => {
  const base = mkdtempSync(join(tmpdir(), 'jgb-phase296-built-'));
  try {
    mkdirSync(join(base, 'assets'));
    writeFileSync(join(base, 'index.html'), '<html><head></head><body></body></html>');
    writeFileSync(join(base, 'assets', 'app.js'), 'console.log(1)');
    assert.equal(inspectBuiltAssets(base).ok, false, 'CSS missing');
    writeFileSync(join(base, 'assets', 'app.css'), 'body{margin:0}');
    assert.equal(inspectBuiltAssets(base).ok, false, 'HTML must reference actual bundles');
    writeFileSync(join(base, 'index.html'), '<html><head><link href="./assets/app.css"></head><body><script src="./assets/app.js"></script></body></html>');
    assert.equal(inspectBuiltAssets(base).ok, true);
  } finally { rmSync(base, { recursive: true, force: true }); }
});
test('Phase296: audit blocks missing deps, SDK and release artifacts without claiming APK tested', () => {
  const report = inspectRelease({ nodeVersion: '22.16.0', resolver() { throw Error('unavailable'); }, javaOutput: '', sdkPath: '/not-an-android-sdk', fontVerifier: () => ({ ok: false, validated: 0, problems: ['missing fonts'] }) });
  assert.equal(report.ready, false);
  for (const name of ['node-and-primary-dependencies', 'full-test-build-dependencies', 'android-sdk-api-36', 'debug-apk-produced', 'nine-local-font-assets']) assert.ok(report.blocked.includes(name));
  assert.equal(report.external_verification.real_device, 'not_tested');
});
test('Phase296: screen reader announces route changes, fixed navigation remains accessible', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const nav = readFileSync('src/components/BottomNavigationBar.tsx', 'utf8');
  assert.match(app, /data-testid="app-route-announcement"/);
  assert.match(app, /aria-live="polite"/);
  assert.match(app, /SCREEN_TITLES_HINDI\[currentScreen\]/);
  assert.match(nav, /aria-label="मुख्य नेविगेशन बार"/);
  assert.match(nav, /aria-current=\{isActive \? 'page'/);
});

test('Phase296: Android WebView output must match the exact built bytes', () => {
  const base = mkdtempSync(join(tmpdir(), 'jgb-phase296-copied-'));
  try {
    const dist = join(base, 'dist'), android = join(base, 'android');
    for (const dir of [dist, android]) {
      mkdirSync(join(dir, 'assets'), { recursive: true });
      writeFileSync(join(dir, 'index.html'), '<html><head><link href="assets/a.css"></head><body><script src="assets/a.js"></script></body></html>');
      writeFileSync(join(dir, 'assets/a.js'), 'app');
      writeFileSync(join(dir, 'assets/a.css'), 'body{}');
    }
    assert.equal(compareSyncedWebAssets(dist, android).ok, true);
    writeFileSync(join(android, 'assets/a.js'), 'old-app');
    assert.equal(compareSyncedWebAssets(dist, android).ok, false);
  } finally { rmSync(base, { recursive: true, force: true }); }
});
