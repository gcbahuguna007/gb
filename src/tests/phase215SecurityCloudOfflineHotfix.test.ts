import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldInitializeBackgroundCloudSync } from '../engine/backgroundCloudPolicy.ts';
import { handleFirestoreError, OperationType, safeFirebaseErrorCode } from '../firebase.ts';

const file = (path: string) => readFileSync(path, 'utf8');

test('Offline launch defers optional background Cloud bootstrap and connects only once online', () => {
  assert.equal(shouldInitializeBackgroundCloudSync(false, false, false), false);
  assert.equal(shouldInitializeBackgroundCloudSync(true, false, false), true);
  assert.equal(shouldInitializeBackgroundCloudSync(true, true, false), false);
  assert.equal(shouldInitializeBackgroundCloudSync(true, false, true), false);
  const app = file('src/App.tsx');
  assert.match(app, /window\.addEventListener\('online', startCloudWhenOnline\)/);
  assert.match(app, /window\.removeEventListener\('online', startCloudWhenOnline\)/);
  assert.match(app, /shouldInitializeBackgroundCloudSync\(navigator\.onLine !== false/);
  assert.doesNotMatch(file('src/firebase.ts'), /getDocFromServer\(|testConnection\(/);
});

test('Firebase errors cannot disclose private emails, document paths or raw SDK messages', () => {
  assert.equal(safeFirebaseErrorCode({ code: 'permission-denied' }), 'permission-denied');
  assert.equal(safeFirebaseErrorCode({ code: 'private@example.test' }), 'unknown');
  const privateString = 'private@example.test';
  const path = `/users/secret-${privateString}/kundlis/birth-data`;
  const logs: unknown[][] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => { logs.push(args); };
  let message = '';
  try {
    assert.throws(() => handleFirestoreError(
      { code: 'permission-denied', message: `SDK error for ${privateString}: ${path}` },
      OperationType.GET, path
    ), (error: unknown) => {
      message = error instanceof Error ? error.message : String(error);
      return true;
    });
  } finally { console.warn = originalWarn; }
  const combined = message + JSON.stringify(logs);
  assert.ok(combined.includes('permission-denied'));
  assert.ok(!combined.includes(privateString));
  assert.ok(!combined.includes('birth-data'));
});

test('Patched transitive grpc version is pinned while original Firebase dependency remains intact', () => {
  const manifest = JSON.parse(file('package.json'));
  assert.equal(manifest.dependencies.firebase, '^13.2.0');
  assert.equal(manifest.overrides['@grpc/grpc-js'], '1.14.6');
  assert.ok(Number(file('android/app/build.gradle').match(/versionCode\s+(\d+)/)?.[1]) >= 28);
});
