import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CloudAccountMismatchError,
  assertVerifiedCloudLocalBinding,
  createVerifiedCloudLocalBinding,
} from '../engine/cloudSyncIdentityPolicy.ts';

const firebaseA = { uid: 'firebase_uid_A', email: 'Owner.A@example.com', emailVerified: true };
const firebaseB = { uid: 'firebase_uid_B', email: 'owner.b@example.com', emailVerified: true };
const localA = { id: 'local_owner_A', email: 'owner.a@example.com' };
const localB = { id: 'local_owner_B', email: 'owner.b@example.com' };
const denied = (fn) => assert.throws(fn, CloudAccountMismatchError);

const cloudSource = readFileSync(new URL('../engine/cloudSyncEngine.ts', import.meta.url), 'utf8');
const storageSource = readFileSync(new URL('../engine/kundliStorageEngine.ts', import.meta.url), 'utf8');

const bindingA = createVerifiedCloudLocalBinding(firebaseA, localA, localA);

test('verified Google A + credential-authenticated local A permits a runtime-only binding', () => {
  assert.deepEqual(bindingA, { firebaseUid: firebaseA.uid, firebaseEmail: 'owner.a@example.com', localUserId: localA.id });
  assert.equal(Object.isFrozen(bindingA), true);
  assert.equal(assertVerifiedCloudLocalBinding(bindingA, firebaseA, localA), bindingA);
});

test('failed login/registration must never authorize the previous active local B, even with Google A', () => {
  denied(() => createVerifiedCloudLocalBinding(firebaseA, null, localB));
  denied(() => createVerifiedCloudLocalBinding(firebaseA, localA, localB));
});

test('matching email alone cannot bridge two different local user identities', () => {
  denied(() => createVerifiedCloudLocalBinding(firebaseA, localA, { id: 'another_local_id', email: localA.email }));
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseA, { id: 'another_local_id', email: localA.email }));
});

test('cross-account Google switch A->B blocks every use of A runtime binding', () => {
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseB, localB));
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseB, localA));
});

test('local A->B switch while Google A remains logged in blocks operations', () => {
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseA, localB));
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseA, null));
});

test('missing/unverified Google email/UID and malformed UIDs are denied (never silently sanitized)', () => {
  denied(() => createVerifiedCloudLocalBinding({ ...firebaseA, emailVerified: false }, localA, localA));
  denied(() => createVerifiedCloudLocalBinding({ ...firebaseA, email: null }, localA, localA));
  denied(() => createVerifiedCloudLocalBinding({ ...firebaseA, uid: '' }, localA, localA));
  denied(() => createVerifiedCloudLocalBinding({ ...firebaseA, uid: 'a/b' }, localA, localA));
  denied(() => assertVerifiedCloudLocalBinding(bindingA, { ...firebaseA, emailVerified: false }, localA));
});

test('changed active account email cannot pass a valid local ID', () => {
  denied(() => assertVerifiedCloudLocalBinding(bindingA, firebaseA, { ...localA, email: localB.email }));
  denied(() => createVerifiedCloudLocalBinding(firebaseA, { ...localA, email: localB.email }, localA));
});

test('re-bridging same identity cannot authorize stale async operations from an earlier binding', () => {
  const next = createVerifiedCloudLocalBinding(firebaseA, localA, localA);
  assert.notEqual(next, bindingA);
  denied(() => assertVerifiedCloudLocalBinding(next, firebaseA, localA, bindingA));
  assert.equal(assertVerifiedCloudLocalBinding(next, firebaseA, localA, next), next);
});

test('cloud engine never falls back to getActiveUser or accepts existing email as proof', () => {
  const bridge = cloudSource.slice(cloudSource.indexOf('async function bridgeFirebaseUserToLocalAuth('), cloudSource.indexOf('function attachRealTimeKundliSync('));
  assert.doesNotMatch(bridge, /regAttempt\.user\s*\|\|\s*getActiveUser\(\)/);
  assert.doesNotMatch(bridge, /existing\s*&&\s*existing\.email/);
  assert.match(bridge, /loginAttempt\.success\s*&&\s*loginAttempt\.user/);
  assert.match(bridge, /if\s*\(!registration\.success\s*\|\|\s*!registration\.user\)\s*throw/);
  assert.match(bridge, /createVerifiedCloudLocalBinding\(/);
});

test('all sync entry points require matching identity before reading or mutating cloud/local records', () => {
  for (const functionName of [
    'ensureParentUserProfileSynced', 'syncSingleKundliToCloud', 'deleteSingleKundliFromCloud',
    'syncAllLocalDataToCloud', 'attachRealTimeKundliSync',
  ]) {
    const start = cloudSource.indexOf(`function ${functionName}(`);
    assert.ok(start !== -1, functionName);
    const slice = cloudSource.slice(start, start + 1700);
    assert.match(slice, /requireVerifiedCloudIdentity\(/, functionName);
  }
  assert.match(cloudSource, /getSavedKundlis\(expected\.localUserId\)/);
  assert.match(cloudSource, /kundli\.userId\s*!==\s*expected\.localUserId/);
});

test('async Firestore transaction re-checks local + Firebase identity after remote read, before write/delete', () => {
  assert.match(cloudSource, /transaction\.get\(kundliRef\);\s*requireVerifiedCloudIdentity\(fbUser, expected\)/);
  assert.match(cloudSource, /transaction\.get\(ref\);\s*requireVerifiedCloudIdentity\(fbUser, expected\)/);
  assert.match(cloudSource, /requireVerifiedCloudIdentity\(fbUser, expected\);[\s\S]{0,400}transaction\.set\(ref, \{/);
  assert.match(cloudSource, /if \(decision === 'create' \|\| decision === 'push'\)/);
  assert.match(cloudSource, /sameCloudKundliFacts\(buildValidatedCloudKundliPayload\(uid, row\), payload\)/);
  assert.match(cloudSource, /transaction\.set\(kundliRef/);
  assert.match(cloudSource, /transaction\.update\(kundliRef/);
});

test('Kundli deletion hooks include original local owner and refuse stale owner on cloud delete', () => {
  assert.match(storageSource, /cloudSyncHooks\.onDelete\(id, ownerId\)/);
  assert.match(cloudSource, /deleteSingleKundliFromCloud\(kundliId, localOwnerId\)/);
  assert.match(cloudSource, /deletedLocalOwnerId\s*!==\s*expected\.localUserId/);
});

test('listener and account changes clear stale binding and unsubscribe prior remote snapshots', () => {
  assert.match(cloudSource, /clearVerifiedCloudIdentity\(\)/);
  assert.match(cloudSource, /verifiedCloudLocalBinding\s*=\s*null/);
  assert.match(cloudSource, /activeKundliSnapshotUnsub\?\.\(\)/);
  assert.match(cloudSource, /function importVerifiedRemoteKundli\(/);
  assert.match(cloudSource, /importVerifiedRemoteKundli\(fbUser, expected, docId, d\)/);
  const importBody = cloudSource.slice(
    cloudSource.indexOf('function importVerifiedRemoteKundli('),
    cloudSource.indexOf('/** Apply deletion only if the local copy')
  );
  assert.match(importBody, /requireVerifiedCloudIdentity\(fbUser, expected\)/);
  assert.match(importBody, /saveKundliRecord\(\{/);
});
