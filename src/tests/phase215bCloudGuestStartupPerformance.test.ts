import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CLOUD_BACKGROUND_RESUME_KEY,
  rememberCloudBackgroundResume,
  shouldAttemptBackgroundCloudResume
} from '../engine/backgroundCloudPolicy.ts';

test('Guest skips large optional Cloud bundle after confirmed sign-out; legacy status still migrates safely', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); }
  };
  assert.equal(shouldAttemptBackgroundCloudResume(storage), true, 'Unknown previous-version users must keep auto-sync');
  rememberCloudBackgroundResume(false, storage);
  assert.equal(values.get(CLOUD_BACKGROUND_RESUME_KEY), 'disabled');
  assert.equal(shouldAttemptBackgroundCloudResume(storage), false);
  rememberCloudBackgroundResume(true, storage);
  assert.equal(values.get(CLOUD_BACKGROUND_RESUME_KEY), 'enabled');
  assert.equal(shouldAttemptBackgroundCloudResume(storage), true);
  assert.equal(values.size, 1, 'No email or token is written');
});

test('Cloud preference storage failures cannot block local app launch or Cloud login', () => {
  const denied = { getItem: (_: string): string => { throw Error('denied'); }, setItem: (_: string, __: string): void => { throw Error('denied'); } };
  assert.equal(shouldAttemptBackgroundCloudResume(denied), true);
  assert.doesNotThrow(() => rememberCloudBackgroundResume(false, denied));
});

test('Cloud UI remains on-demand and returning Firebase users still resume', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const sync = readFileSync('src/engine/cloudSyncEngine.ts', 'utf8');
  assert.match(app, /shouldAttemptBackgroundCloudResume\(\)/);
  assert.match(app, /window\.addEventListener\('online', startCloudWhenOnline\)/);
  assert.match(sync, /onAuthStateChanged\(auth/);
  assert.match(sync, /rememberCloudBackgroundResume\(true\)/);
  assert.match(sync, /rememberCloudBackgroundResume\(false\)/);
  assert.match(readFileSync('src/components/AuthProfileModal.tsx', 'utf8'), /signInWithGoogleCloud/);
});
