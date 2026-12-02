/** Offline deterministic integration harness: executes the real transpiled cloudSyncEngine
 * with in-memory Firebase, local-auth and storage mocks. No live accounts or network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as policy from '../engine/cloudSyncIdentityPolicy.ts';
import * as conflictPolicy from '../engine/cloudKundliConflictPolicy.ts';

const require = createRequire(import.meta.url);
let ts;
for (const candidate of ['typescript-compiler-api', 'typescript', process.env.JGB_TS_COMPILER_PATH].filter(Boolean)) {
  try {
    const compiler = require(candidate);
    if (/^5\./.test(compiler.version) && compiler.transpileModule) { ts = compiler; break; }
  } catch { /* try the next compiler */ }
}
if (!ts) throw Error('TypeScript 5.8/5.9 compiler required for cloud-sync runtime isolation tests');
const source = readFileSync(new URL('../engine/cloudSyncEngine.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}}).outputText;

const firebaseA = { uid: 'firebase_uid_A', email: 'person.a@example.com', emailVerified: true, displayName: 'Person A' };
const firebaseB = { uid: 'firebase_uid_B', email: 'person.b@example.com', emailVerified: true, displayName: 'Person B' };
const localA = { id: 'local_a', email: 'person.a@example.com' };
const localB = { id: 'local_b', email: 'person.b@example.com' };

function createHarness({ login = 'success', registration = 'fail', initialLocal = localB } = {}) {
  const storageData = new Map();
  const localStorageMock = {
    getItem: (key) => storageData.get(key) ?? null,
    setItem: (key, value) => storageData.set(key, String(value)),
    removeItem: (key) => storageData.delete(key),
    get length() { return storageData.size; },
    key: (i) => [...storageData.keys()][i] ?? null,
  };
  const state = {
    storageData, localStorage: localStorageMock,
    activeLocal: initialLocal, auth: { currentUser: firebaseA },
    writes: [], loginCalls: 0, registerCalls: 0, saveCalls: 0,
    removeCalls: 0, remoteDocs: new Map(), failServerRead: false, beforeServerRead: null,
    hooks: null, snapshotHandler: null, callback: null, records: [],
    beforeTransactionRead: null,
  };
  const firestore = {
    collection: (_db, ...path) => ({ path }),
    doc: (_db, ...path) => ({ path }),
    query: (collectionRef) => collectionRef,
    where: () => ({}),
    serverTimestamp: () => 'SERVER_TIMESTAMP',
    getDoc: async (ref) => ({ exists: () => false, data: () => null }),
    getDocFromServer: async (ref) => {
      if (state.beforeServerRead) await state.beforeServerRead();
      if (state.failServerRead) throw new Error('OFFLINE');
      const row = state.remoteDocs.get(ref.path.at(-1));
      return { exists: () => Boolean(row), data: () => row };
    },
    getDocs: async () => ({ size: state.remoteDocs.size,
      docs: [...state.remoteDocs.values()].map(row => ({ data: () => row })) }),
    setDoc: async (ref, data) => { state.writes.push({ op: 'setDoc', path: ref.path, data }); },
    updateDoc: async (ref, data) => { state.writes.push({ op: 'updateDoc', path: ref.path, data }); },
    deleteDoc: async (ref) => { state.writes.push({ op: 'deleteDoc', path: ref.path }); },
    runTransaction: async (_db, callback) => callback({
      get: async (ref) => {
        if (state.beforeTransactionRead) await state.beforeTransactionRead();
        const row = state.remoteDocs.get(ref.path.at(-1));
        return { exists: () => Boolean(row), data: () => row };
      },
      set: (ref, data) => {
        state.writes.push({ op: 'tx-set', path: ref.path, data });
        state.remoteDocs.set(ref.path.at(-1), data);
      },
      update: (ref, data) => {
        state.writes.push({ op: 'tx-update', path: ref.path, data });
        state.remoteDocs.set(ref.path.at(-1), { ...state.remoteDocs.get(ref.path.at(-1)), ...data });
      },
      delete: (ref) => {
        state.writes.push({ op: 'tx-delete', path: ref.path });
        state.remoteDocs.delete(ref.path.at(-1));
      },
    }),
    onSnapshot: (_query, fn) => {
      state.snapshotHandler = fn;
      return () => { state.snapshotHandler = null; };
    },
  };
  const modules = {
    'firebase/auth': {
      onAuthStateChanged: (_auth, cb) => { state.callback = cb; return () => {}; },
      signInWithPopup: async () => ({ user: state.auth.currentUser }),
      signOut: async () => { state.auth.currentUser = null; },
    },
    'firebase/firestore': firestore,
    '../firebase.ts': { auth: state.auth, db: {}, googleProvider: {}, handleFirestoreError: () => {}, OperationType: {GET: 'GET', WRITE: 'WRITE', LIST: 'LIST', UPDATE: 'UPDATE', CREATE: 'CREATE', DELETE: 'DELETE'} },
    './authSystem.ts': {
      getActiveUser: () => state.activeLocal,
      loginUserSecure: async (email, password) => {
        state.loginCalls++;
        if (login === 'uid-locked' &&
            (email !== firebaseA.email || password !== `CloudAuth#${firebaseA.uid.slice(0, 12)}!9`)) {
          return { success: false, error: 'गलत पासवर्ड' };
        }
        if (login === 'success' || login === 'uid-locked') {
          state.activeLocal = email === firebaseB.email ? localB : localA;
          return { success: true, user: state.activeLocal };
        }
        return { success: false, error: login === 'not-found' ? 'इस ईमेल से कोई खाता नहीं मिला' : 'गलत पासवर्ड' };
      },
      registerUserSecure: async () => {
        state.registerCalls++;
        if (registration === 'success') { state.activeLocal = localA; return { success: true, user: localA }; }
        return { success: false, error: 'registration unavailable' };
      },
      updateUserProfile: () => ({ success: true }),
    },
    './kundliStorageEngine.ts': { markConfirmedRemoteKundliDeletion: () => true, 
      getSavedKundlis: (owner) => owner === state.activeLocal?.id ? state.records.filter(row => row.userId === owner) : [],
      registerCloudSyncHooks: hooks => { state.hooks = hooks; },
      removeKundliRecordFromCloud: (id, owner, expectedUpdatedAt) => {
        state.removeCalls++;
        if (state.activeLocal?.id !== owner) return { success: false };
        const chart = state.records.find(row => row.id === id && row.userId === owner);
        if (!chart || chart.updatedAt !== expectedUpdatedAt) return { success: false };
        state.records = state.records.filter(row => !(row.id === id && row.userId === owner));
        return { success: true };
      },
      saveKundliRecord: () => { state.saveCalls++; return { success: true, kundli: { id: 'remote', userId: state.activeLocal?.id } }; },
    },
    './citiesData.ts': { OFFLINE_CITIES: [] },
    './cloudKundliConflictPolicy.ts': {
      ...conflictPolicy,
    },
    './backgroundCloudPolicy.ts': { rememberCloudBackgroundResume: () => {} },
    './cloudSyncIdentityPolicy.ts': policy,
    './cloudPendingDeletionQueue.ts': {
      rememberVerifiedCloudAccountLink: () => {}, listPendingCloudDeletions: () => [],
      hasPendingCloudDeletion: () => false, hasPendingLocalDeletion: () => false, acknowledgePendingCloudDeletion: () => {},
    },
  };
  const exports = {};
  const ctx = { exports, require: (name) => {
    if (!(name in modules)) throw Error(`unexpected module: ${name}`);
    return modules[name];
  }, window: { localStorage: localStorageMock }, console, setTimeout, Date };
  vm.runInNewContext(js, ctx, { filename: 'cloudSyncEngine.transpiled.cjs' });
  return { state, engine: exports };
}

const errorMatch = /सुरक्षा कारणों से क्लाउड सिंक रोका गया/;

test('wrong-password bridge never returns existing B, registers fallback or writes B records', async () => {
  const { state, engine } = createHarness({ login: 'wrong-password' });
  await assert.rejects(engine.signInWithGoogleCloud(), errorMatch);
  assert.equal(state.activeLocal.id, localB.id);
  assert.equal(state.registerCalls, 0);
  assert.equal(state.writes.length, 0);
  assert.equal(engine.getCloudSyncState().isConnected, false);
});

test('registration failure when Google local account not found never falls back to active B', async () => {
  const { state, engine } = createHarness({ login: 'not-found', registration: 'fail' });
  await assert.rejects(engine.signInWithGoogleCloud(), errorMatch);
  assert.equal(state.activeLocal.id, localB.id);
  assert.equal(state.registerCalls, 1);
  assert.equal(state.writes.length, 0);
});

test('successful verified local login scopes parent/private and kundli uploads to A, not B', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  assert.equal(state.activeLocal.id, localA.id);
  assert.ok(state.writes.length >= 2);
  assert.ok(state.writes.every(x => x.path[1] === firebaseA.uid));
  assert.equal(engine.getCloudSyncState().errorMessage, null);
});

test('local A->B session switch after valid bridge blocks manual sync, save, delete and all remote writes', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  const before = state.writes.length;
  state.activeLocal = localB;
  await assert.rejects(engine.syncAllLocalDataToCloud(), errorMatch);
  await assert.rejects(engine.syncSingleKundliToCloud({ id: 'chart', userId: localB.id }), errorMatch);
  await assert.rejects(engine.deleteSingleKundliFromCloud('chart', localB.id), errorMatch);
  assert.equal(state.writes.length, before);
});

test('Google Firebase A->B switch after valid bridge blocks every write', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  const before = state.writes.length;
  state.auth.currentUser = firebaseB;
  await assert.rejects(engine.syncAllLocalDataToCloud(), errorMatch);
  await assert.rejects(engine.deleteSingleKundliFromCloud('chart'), errorMatch);
  assert.equal(state.writes.length, before);
});

test('local account changes during Firestore transaction read prevent write before commit', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  state.records = [{ id: 'chart_1', userId: localA.id, personName: 'A', birthDate: '1990-01-01', birthTime: '12:00', city: { name: 'Delhi', state: 'Delhi', country: 'India', latitude: 28.6, longitude: 77.2 }, coordinates: { latitude: 28.6, longitude: 77.2 }, calculationSettings: { defaultDivision: 1 }, notes: '' }];
  const before = state.writes.length;
  state.beforeTransactionRead = async () => { state.activeLocal = localB; };
  await assert.rejects(engine.syncSingleKundliToCloud(state.records[0]), errorMatch);
  assert.equal(state.writes.length, before);
});

test('stale listener after local switch does not import remotely delivered kundli', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  assert.equal(typeof state.snapshotHandler, 'function');
  const snapshot = { size: 1, docChanges: () => [{ type: 'added', doc: {
    id: 'remote', data: () => ({ id: 'remote', ownerUid: firebaseA.uid, latitude: 28.6, longitude: 77.2, timezoneOffset: 5.5, timezoneId: 'Asia/Kolkata', birthDate: '1990-01-01', birthTime: '12:00', cityName: 'Delhi' }),
  }}] };
  const listener = state.snapshotHandler;
  state.activeLocal = localB;
  listener(snapshot);
  assert.equal(state.saveCalls, 0);
});


test('old A sync failure cannot clear a newer, valid B Google/local binding', async () => {
  const { state, engine } = createHarness();
  await engine.signInWithGoogleCloud();
  state.records = [{ id: 'chart_1', userId: localA.id, personName: 'A', birthDate: '1990-01-01', birthTime: '12:00', city: { name: 'Delhi', latitude: 28.6, longitude: 77.2 }, coordinates: { latitude: 28.6, longitude: 77.2 }, calculationSettings: { defaultDivision: 1 } }];
  let releaseOldRead;
  state.beforeTransactionRead = () => new Promise(resolve => { releaseOldRead = resolve; });
  const oldOperation = engine.syncSingleKundliToCloud(state.records[0]);
  for (let i = 0; i < 20 && !releaseOldRead; i++) await Promise.resolve();
  assert.equal(typeof releaseOldRead, 'function');
  state.beforeTransactionRead = null;
  state.auth.currentUser = firebaseB;
  await engine.signInWithGoogleCloud();
  releaseOldRead();
  await assert.rejects(oldOperation, errorMatch);
  assert.equal(state.auth.currentUser.uid, firebaseB.uid);
  assert.equal(state.activeLocal.id, localB.id);
  await assert.doesNotReject(engine.syncAllLocalDataToCloud());
});


test('Google UID change with the same email cannot reuse a different UID-derived local credential', async () => {
  const { state, engine } = createHarness({ login: 'uid-locked' });
  await engine.signInWithGoogleCloud();
  const writes = state.writes.length;
  state.auth.currentUser = { ...firebaseA, uid: 'different_firebase_uid' };
  await assert.rejects(engine.signInWithGoogleCloud(), errorMatch);
  assert.equal(state.writes.length, writes);
  assert.equal(state.registerCalls, 0);
});

test('unverified Firebase identity never enters local login or writes a customer record', async () => {
  const { state, engine } = createHarness();
  state.auth.currentUser = { ...firebaseA, emailVerified: false };
  await assert.rejects(engine.signInWithGoogleCloud(), errorMatch);
  assert.equal(state.loginCalls, 0);
  assert.equal(state.writes.length, 0);
});


// Phase355: deterministic tombstone + legacy hard-delete reconciliation.
const chartA = (notes = '') => ({
  id: 'chart_A', userId: localA.id, schemaVersion: 2, personName: 'Person A',
  birthDate: '1990-01-01', birthTime: '12:00',
  city: { name: 'Delhi', state: 'Delhi', country: 'India', latitude: 28.6, longitude: 77.2 },
  coordinates: { latitude: 28.6, longitude: 77.2 }, timezoneId: 'Asia/Kolkata',
  timezoneOffset: 5.5, ayanamsha: 'Lahiri',
  calculationSettings: { houseSystem: 'WholeSign', nodeType: 'Mean', defaultDivision: 1 },
  notes, updatedAt: '2026-11-16T10:00:00.000Z', savedAt: '2026-11-16T10:00:00.000Z',
});
async function tombstoneFor(engine, chart) {
  const facts = engine.buildValidatedCloudKundliPayload(firebaseA.uid, chart);
  return { id: chart.id, ownerUid: firebaseA.uid,
    deletedDigest: await conflictPolicy.fingerprintCloudKundli(facts),
    deletedAt: '2026-11-16T12:00:00Z', createdAt: 'CREATED', updatedAt: 'UPDATED' };
}
const event = (type, id, row, metadata = {}) => ({
  type, doc: { id, data: () => row, metadata: { hasPendingWrites: false } },
});
const snapshot = (changes, fromCache = false) => ({
  docChanges: () => changes, metadata: { fromCache }, size: changes.length,
  docs: changes.filter(c => c.type !== 'removed').map(c => c.doc),
});
async function tick() {
  // WebCrypto digest may complete in a later I/O turn, not a microtask.
  await new Promise(resolve => setTimeout(resolve, 15));
}

test('Phase355: a local deletion updates a permanent cloud tombstone, never hard-deletes a document', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  state.records = [chart];
  await engine.signInWithGoogleCloud();
  assert.equal(state.remoteDocs.get(chart.id)?.id, chart.id);
  state.records = []; // local delete completed, onDelete now calls cloud
  await engine.deleteSingleKundliFromCloud(chart.id, localA.id);
  const tombstone = state.remoteDocs.get(chart.id);
  assert.equal(tombstone.deletedAt, 'SERVER_TIMESTAMP');
  assert.equal(tombstone.ownerUid, firebaseA.uid);
  assert.equal('personName' in tombstone, false, 'tombstone must not retain client PII');
  assert.equal('birthDate' in tombstone, false);
  assert.equal('notes' in tombstone, false);
  assert.match(tombstone.deletedDigest, /^[a-f0-9]{64}$/);
  assert.equal(state.writes.filter(w => w.op === 'tx-delete').length, 0);
  assert.ok(state.writes.some(w => w.op === 'tx-set' && w.path.at(-1) === chart.id && w.data.deletedAt));
});

test('Phase355: offline B reconnects after deletion; startup sync removes old local copy instead of recreating cloud ID', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  state.records = [chart];
  state.remoteDocs.set(chart.id, await tombstoneFor(engine, chart));
  await engine.signInWithGoogleCloud();
  assert.equal(state.removeCalls, 1);
  assert.equal(state.records.length, 0);
  assert.equal(state.remoteDocs.get(chart.id).deletedAt, '2026-11-16T12:00:00Z');
  assert.equal(state.writes.filter(w => ['tx-set','tx-update'].includes(w.op) && w.path.at(-1) === chart.id).length, 0);
});

test('Phase355: realtime modified tombstone deletes unchanged local copy without recursive cloud hook', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  const remote = await tombstoneFor(engine, chart);
  const baselineWrites = state.writes.length;
  state.snapshotHandler(snapshot([event('modified', chart.id, remote)]));
  await tick();
  assert.equal(state.records.length, 0);
  assert.equal(state.removeCalls, 1);
  assert.equal(state.writes.length, baselineWrites);
});

test('Phase355: cached tombstone or pending-write snapshot cannot destroy local Kundli', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  const remote = await tombstoneFor(engine, chart);
  state.snapshotHandler(snapshot([event('modified', chart.id, remote)], true));
  state.snapshotHandler(snapshot([{
    ...event('modified', chart.id, remote), doc: { ...event('modified', chart.id, remote).doc, metadata: { hasPendingWrites: true } },
  }]));
  assert.equal(state.records.length, 1);
  assert.equal(state.removeCalls, 0);
  state.snapshotHandler(snapshot([event('modified', chart.id, remote)]));
  await tick();
  assert.equal(state.records.length, 0);
});

test('Phase355: unsynchronized local edits survive tombstone but never overwrite or resurrect cloud', async () => {
  const { state, engine } = createHarness();
  const oldChart = chartA('old notes');
  const changedChart = chartA('unsynced notes');
  state.records = [changedChart];
  const remote = await tombstoneFor(engine, oldChart);
  state.remoteDocs.set(changedChart.id, remote);
  await engine.signInWithGoogleCloud();
  assert.equal(state.records.length, 1, 'keep unsynced local changes');
  assert.equal(state.removeCalls, 0);
  assert.equal(engine.getCloudSyncState().conflictedKundliCount, 1);
  assert.equal('notes' in state.remoteDocs.get(changedChart.id), false);
  assert.equal(state.writes.filter(w => w.path.at(-1) === changedChart.id).length, 0);
});

test('Phase355: legacy removed event checks server; query removal with existing document is not deletion', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  const remote = engine.buildValidatedCloudKundliPayload(firebaseA.uid, chart);
  state.remoteDocs.set(chart.id, remote);
  state.snapshotHandler(snapshot([event('removed', chart.id, remote)]));
  await tick();
  assert.equal(state.records.length, 1);
  assert.equal(state.removeCalls, 0);
});

test('Phase355: legacy server-confirmed hard delete removes unchanged local chart', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  state.remoteDocs.delete(chart.id);
  state.snapshotHandler(snapshot([event('removed', chart.id, engine.buildValidatedCloudKundliPayload(firebaseA.uid, chart))]));
  await tick();
  assert.equal(state.records.length, 0);
  assert.equal(state.removeCalls, 1);
});

test('Phase355: offline/failed server confirmation of removed never deletes local chart', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  state.failServerRead = true;
  state.snapshotHandler(snapshot([event('removed', chart.id, engine.buildValidatedCloudKundliPayload(firebaseA.uid, chart))]));
  await tick();
  assert.equal(state.records.length, 1);
  assert.equal(state.removeCalls, 0);
});

test('Phase355: account switch while legacy removed verification awaits server blocks delete', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  let resume;
  state.beforeServerRead = () => new Promise(resolve => { resume = resolve; });
  state.snapshotHandler(snapshot([event('removed', chart.id, engine.buildValidatedCloudKundliPayload(firebaseA.uid, chart))]));
  await tick();
  assert.equal(typeof resume, 'function');
  state.activeLocal = localB;
  resume();
  await tick();
  assert.equal(state.records.length, 1);
  assert.equal(state.removeCalls, 0);
});

test('Phase355: remote deletion for another Firebase owner never deletes this user local data', async () => {
  const { state, engine } = createHarness();
  const chart = chartA();
  await engine.signInWithGoogleCloud();
  state.records = [chart];
  state.snapshotHandler(snapshot([event('modified', chart.id, {
    ...(await tombstoneFor(engine, chart)), ownerUid: firebaseB.uid,
  })]));
  assert.equal(state.records.length, 1);
  assert.equal(state.removeCalls, 0);
});
