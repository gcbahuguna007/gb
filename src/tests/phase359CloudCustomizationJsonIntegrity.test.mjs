import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as identity from '../engine/cloudSyncIdentityPolicy.ts';
import * as deletionQueue from '../engine/cloudPendingDeletionQueue.ts';
import * as conflict from '../engine/cloudKundliConflictPolicy.ts';

const require = createRequire(import.meta.url);
let ts;
for (const candidate of ['typescript-compiler-api', 'typescript', process.env.JGB_TS_COMPILER_PATH].filter(Boolean)) {
  try {
    const compiler = require(candidate);
    if (/^5\./.test(compiler.version)) { ts = compiler; break; }
  } catch { /* Try the next compatible compiler. */ }
}
if (!ts) throw new Error('TypeScript 5.x compiler API is required for this test.');
const cloudSource = readFileSync(new URL('../engine/cloudSyncEngine.ts', import.meta.url), 'utf8');
const cloudJs = ts.transpileModule(cloudSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const CUSTOMIZATION_KEY = 'jyotish_app_customization_v1';

function harness(customization, { existingParent = false } = {}) {
  const db = new Map();
  if (customization !== undefined) db.set(CUSTOMIZATION_KEY, customization);
  const storage = {
    get length() { return db.size; }, key: (i) => [...db.keys()][i] ?? null,
    getItem: (k) => db.get(k) ?? null,
    setItem: (k, v) => db.set(k, String(v)),
    removeItem: (k) => db.delete(k), clear: () => db.clear(),
  };
  const fb = { uid: 'phase359_uid', email: 'phase359@example.com', emailVerified: true,
    displayName: 'User', photoURL: null };
  const local = { id: 'phase359_owner', email: fb.email, professionalName: 'User' };
  const writes = [];
  const auth = { currentUser: fb };
  const firestore = {
    doc: (_db, ...path) => ({ path }),
    collection: (_db, ...path) => ({ path }),
    query: (ref) => ref, where: () => ({}),
    getDoc: async (ref) => ({
      exists: () => existingParent && ref.path.join('/') === 'users/phase359_uid',
      data: () => existingParent ? {
        brandingTitle: 'Existing Branding', specialization: 'Astrology', locationName: 'India',
        customizationJson: JSON.stringify({ keep: 'cloud original' }),
      } : undefined,
    }),
    getDocs: async () => ({ docs: [], size: 0 }),
    setDoc: async (ref, payload) => { writes.push({ type: 'set', ref, payload }); },
    updateDoc: async (ref, payload) => { writes.push({ type: 'update', ref, payload }); },
    onSnapshot: () => () => {}, serverTimestamp: () => 'SERVER_TIMESTAMP',
    getDocFromServer: async () => ({ exists: () => false }),
    runTransaction: async (_db, fn) => fn({ get: async () => ({ exists: () => false }) }),
  };
  const localAuth = {
    getActiveUser: () => local,
    loginUserSecure: async () => ({ success: true, user: local }),
    registerUserSecure: async () => ({ success: false }),
    updateUserProfile: () => ({ success: true }),
  };
  const modules = {
    'firebase/auth': { onAuthStateChanged: () => () => {}, signInWithPopup: async () => ({ user: fb }),
      signOut: async () => {} },
    'firebase/firestore': firestore,
    '../firebase.ts': { auth, db: {}, googleProvider: {}, handleFirestoreError: () => {},
      OperationType: { GET: 'GET', CREATE: 'CREATE', UPDATE: 'UPDATE', LIST: 'LIST' } },
    './authSystem.ts': localAuth,
    './kundliStorageEngine.ts': { markConfirmedRemoteKundliDeletion: () => true,  getSavedKundlis: () => [],
      registerCloudSyncHooks: () => {}, saveKundliRecord: () => {}, removeKundliRecordFromCloud: () => {} },
    './citiesData.ts': { OFFLINE_CITIES: [] },
    './cloudKundliConflictPolicy.ts': conflict,
    './backgroundCloudPolicy.ts': { rememberCloudBackgroundResume: () => {} },
    './cloudSyncIdentityPolicy.ts': identity,
    './cloudPendingDeletionQueue.ts': deletionQueue,
  };
  const exports = {};
  vm.runInNewContext(cloudJs, {
    exports, require: (key) => {
      if (!(key in modules)) throw Error(`Missing mock: ${key}`);
      return modules[key];
    }, window: { localStorage: storage }, localStorage: storage, console, Date, TextEncoder,
  }, { filename: 'phase359-cloud-sync-runtime.cjs' });
  return { cloud: exports, writes, storage };
}

test('Phase359: valid customization JSON is preserved as a parseable object without slicing', () => {
  const { cloud } = harness();
  const valid = JSON.stringify({ theme: 'vedic', data: 'A'.repeat(19_900) });
  const result = cloud.buildValidatedUserProfilePublicPayload('phase359_uid', null, null, valid);
  assert.deepEqual(JSON.parse(result.customizationJson), JSON.parse(valid));
  assert.ok(result.customizationJson.length <= cloud.MAX_CUSTOMIZATION_JSON_LENGTH);
});

test('Phase359: exact 20,000-byte boundary passes, 20,001-byte boundary fails without truncation', () => {
  const { cloud } = harness();
  const prefix = '{"name":"';
  const suffix = '"}';
  const bytes = cloud.MAX_CUSTOMIZATION_JSON_LENGTH;
  const exact = prefix + 'a'.repeat(bytes - prefix.length - suffix.length) + suffix;
  assert.equal(cloud.validateCloudCustomizationJson(exact), exact);
  assert.throws(() => cloud.validateCloudCustomizationJson(exact.slice(0, -2) + 'a"}'), /20,001|20001|अधिकतम/);
});

test('Phase359: whitespace-rich JSON is compacted losslessly before applying Firestore size limit', () => {
  const { cloud } = harness();
  const raw = ' '.repeat(15_000) + '{ "theme" : "vedic", "sizes" : [ 1, 2, 3 ] }' + ' '.repeat(15_000);
  assert.deepEqual(JSON.parse(cloud.validateCloudCustomizationJson(raw)), JSON.parse(raw));
  assert.ok(cloud.validateCloudCustomizationJson(raw).length < 100);
});

test('Phase359: valid oversized JSON fails closed, never sends broken JSON or silently substitutes defaults', () => {
  const { cloud } = harness();
  const tooLarge = JSON.stringify({ layouts: ['entry'.repeat(5_000)] });
  assert.doesNotThrow(() => JSON.parse(tooLarge));
  assert.throws(() => cloud.buildValidatedUserProfilePublicPayload('phase359_uid', null, null, tooLarge),
    /कस्टमाइजेशन JSON.*अधिकतम.*क्लाउड अपडेट रोका गया/);
});

test('Phase359: invalid JSON, scalar JSON, arrays, nonfinite number or nonstring fail closed', () => {
  const { cloud } = harness();
  for (const raw of ['{"bad":', '', 'null', '42', 'true', '[]', '{"a":1e999}', 12]) {
    assert.throws(() => cloud.validateCloudCustomizationJson(raw), /JSON|settings object/);
  }
  assert.equal(cloud.buildValidatedUserProfilePublicPayload('phase359_uid', null, null).customizationJson, '{}');
});

test('Phase359: UTF-8 payload length is enforced conservatively (Hindi and astral characters)', () => {
  const { cloud } = harness();
  const str = JSON.stringify({ text: 'देवनागरी'.repeat(1_500), emoji: '🔆'.repeat(500) });
  assert.ok(str.length < 20_000, 'JS code-unit count is less than the rules cap');
  assert.throws(() => cloud.validateCloudCustomizationJson(str), /UTF-8 bytes/);
});

test('Phase359: oversize local customization prevents all Cloud writes and preserves local JSON', async () => {
  const raw = JSON.stringify({ preferences: 'x'.repeat(25_000) });
  const { cloud, writes, storage } = harness(raw);
  await assert.rejects(() => cloud.signInWithGoogleCloud(), /कस्टमाइजेशन JSON.*अधिकतम/);
  assert.equal(writes.length, 0, 'No user profile, contact or Kundli write may occur after validation fails');
  assert.equal(storage.getItem(CUSTOMIZATION_KEY), raw);
  assert.match(cloud.getCloudSyncState().errorMessage, /कस्टमाइजेशन JSON.*अधिकतम/);
});


test('Phase359: oversized local JSON never overwrites an existing valid Cloud profile', async () => {
  const raw = JSON.stringify({ preferences: '🔆'.repeat(7_000) });
  const { cloud, writes, storage } = harness(raw, { existingParent: true });
  await assert.rejects(() => cloud.signInWithGoogleCloud(), /कस्टमाइजेशन JSON.*अधिकतम/);
  assert.equal(writes.length, 0, 'Existing cloud profile and private document must not change');
  assert.equal(storage.getItem(CUSTOMIZATION_KEY), raw, 'User customization is retained unchanged');
});

test('Phase359: valid local customization creates a parseable profile and leaves local data intact', async () => {
  const raw = JSON.stringify({ theme: 'dark', fontSize: 15 });
  const { cloud, writes, storage } = harness(raw);
  await cloud.signInWithGoogleCloud();
  const profile = writes.find((w) => w.ref.path.join('/') === 'users/phase359_uid');
  assert.ok(profile, 'Expected parent profile Firestore write');
  assert.deepEqual(JSON.parse(profile.payload.customizationJson), JSON.parse(raw));
  assert.equal(storage.getItem(CUSTOMIZATION_KEY), raw);
});

test('Phase359: Firestore schema remains unchanged; no deployment for this specific validator', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const blueprint = JSON.parse(readFileSync(new URL('../../firebase-blueprint.json', import.meta.url), 'utf8'));
  assert.match(rules, /data\.customizationJson is string && data\.customizationJson\.size\(\) <= 20000/);
  assert.equal(blueprint.entities.UserProfilePublic.properties.customizationJson.maxLength, 20000);
});
