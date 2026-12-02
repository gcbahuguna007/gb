import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EXTRA_BODY_VISIBILITY_EVENT, EXTRA_BODY_VISIBILITY_KEY, LEGACY_EXTRA_BODY_KEY, getScopedExtraBodyVisibilityKey,
  loadExtraBodyVisibility, saveExtraBodyVisibility, subscribeExtraBodyVisibility
} from '../engine/extraBodyVisibility.ts';
import { LAGNA_EXTRAS_CHANGED_EVENT, loadLagnaExtras, saveLagnaExtrasCalculationMethods, getActiveLagnaExtrasMethodsKey } from '../engine/lagnaExtrasPreferences.ts';
import { readPdfExtraVisibilitySnapshot, generateWithStablePdfExtraVisibility } from '../engine/pdfExtraVisibilitySafety.ts';
import { validateBackupEntries, planLocalBackupRestore, restoreLocalBackupAtomically } from '../engine/backupStorageAdapter.ts';

const makeStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
    key: index => [...map.keys()][index] ?? null,
    get length() { return map.size; }
  };
};
const OFF = JSON.stringify({extraPlanetsVisible:false,upagrahasVisible:false});
const SCOPE = getScopedExtraBodyVisibilityKey(null);
const ONP = JSON.stringify({extraPlanetsVisible:true,upagrahasVisible:false});
const legacyOnP = JSON.stringify({enabled:true,outerPlanets:true,upagrahas:false,mandiMethod:'middle'});

const source = rel => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('phase459 PDF: async renderer discards stale visibility and retries with current setting', async () => {
  const first = {key:'false:false:hinduCenter:phaladeepika',visibility:{extraPlanetsVisible:false,upagrahasVisible:false}};
  const second = {key:'true:false:hinduCenter:phaladeepika',visibility:{extraPlanetsVisible:true,upagrahasVisible:false}};
  let state = first;
  const calls = [];
  const result = await generateWithStablePdfExtraVisibility(async snap => {
    calls.push(snap.key);
    if (calls.length === 1) state = second;
    return `generated:${snap.key}`;
  }, () => state);
  assert.deepEqual(calls,[first.key,second.key]);
  assert.equal(result.value,`generated:${second.key}`);
  assert.equal(result.snapshot.key, second.key);
});

test('phase459 PDF: continually changing settings fail closed instead of exporting stale PDF', async () => {
  const keys=['off','on','off'];
  let position=0;
  await assert.rejects(() => generateWithStablePdfExtraVisibility(async () => {
    position++;
    return Uint8Array.of(position);
  }, () => ({key:keys[position]})), /दृश्यता.*बदली/);
  assert.equal(position, 2);
});

test('phase459 PDF: real snapshot key tracks both group states and Gulika/Mandi methods', () => {
  const original=globalThis.localStorage;
  globalThis.localStorage=makeStorage();
  try {
    const baseline=readPdfExtraVisibilitySnapshot();
    assert.deepEqual(baseline.visibility,{extraPlanetsVisible:false,upagrahasVisible:false});
    saveExtraBodyVisibility({extraPlanetsVisible:true,upagrahasVisible:false});
    const changed=readPdfExtraVisibilitySnapshot();
    assert.notEqual(baseline.key,changed.key);
    saveLagnaExtrasCalculationMethods({sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'});
    const modified=readPdfExtraVisibilitySnapshot();
    assert.notEqual(changed.key,modified.key);
    assert.equal(modified.visibility.extraPlanetsVisible,true);
  } finally {globalThis.localStorage=original;}
});

test('phase459 backup: malformed v2 cannot be exported or restored silently', () => {
  for(const bad of ['{bad}', JSON.stringify({extraPlanetsVisible:'ON',upagrahasVisible:true})]) {
    assert.throws(() => validateBackupEntries({[EXTRA_BODY_VISIBILITY_KEY]:bad}),/दृश्यता.*बैकअप/);
  }
  assert.doesNotThrow(() => validateBackupEntries({[EXTRA_BODY_VISIBILITY_KEY]:ONP}));
});

test('phase459 backup: legacy-only REPLACE derives v2 and overrides stale local v2', () => {
  const storage=makeStorage({[SCOPE]:OFF});
  const incoming={[LEGACY_EXTRA_BODY_KEY]:legacyOnP};
  const plan=planLocalBackupRestore(storage,incoming,'replace');
  assert.equal(plan.totalKeys,3); // v1 now generates scoped visibility AND methods
  assert.deepEqual(JSON.parse(plan.writes[getActiveLagnaExtrasMethodsKey()]),{sunriseMethod:'hinduCenter',mandiMethod:'middle'});
  assert.deepEqual(JSON.parse(plan.writes[SCOPE]),{extraPlanetsVisible:true,upagrahasVisible:false});
  assert.equal(plan.changedKeys,1);
  assert.equal(plan.newKeys,1);
  assert.equal(restoreLocalBackupAtomically(storage,incoming,'replace'),2);
  assert.equal(storage.getItem(SCOPE),ONP);
  assert.equal(storage.getItem(LEGACY_EXTRA_BODY_KEY),null); // no global ownerless writes
});

test('phase459 backup: merge preserves existing v2; modern v2 overrides legacy on explicit replace', () => {
  const storage=makeStorage({[SCOPE]:OFF});
  const legacyOnly={[LEGACY_EXTRA_BODY_KEY]:legacyOnP};
  assert.equal(planLocalBackupRestore(storage,legacyOnly,'merge').writes[SCOPE],undefined);
  restoreLocalBackupAtomically(storage,legacyOnly,'merge');
  assert.equal(storage.getItem(SCOPE),OFF);
  const modern={...legacyOnly,[EXTRA_BODY_VISIBILITY_KEY]:OFF};
  const plan=planLocalBackupRestore(storage,modern,'replace');
  assert.equal(plan.writes[SCOPE],undefined);
  assert.equal(plan.totalKeys,4);
  assert.ok(plan.writes[getActiveLagnaExtrasMethodsKey()]);
});

test('phase459 backup: invalid legacy JSON in replace is rejected with no writes', () => {
  const storage=makeStorage({[SCOPE]:OFF});
  assert.throws(() => restoreLocalBackupAtomically(storage,{[LEGACY_EXTRA_BODY_KEY]:'{bad','jyotish_settings_unrelated':'ok'},'replace'), /पुराने ग्रह/);
  assert.equal(storage.getItem(SCOPE),OFF);
  assert.equal(storage.getItem('jyotish_settings_unrelated'),null);
});

test('phase459 backup: same-tab successful restore notifies visibility AND calculation subscribers only after success', () => {
  const old=globalThis.window;
  const oldStorage=globalThis.localStorage;
  const bus=new EventTarget();
  globalThis.window=bus;
  try {
    const received=[];
    const off=subscribeExtraBodyVisibility(()=>received.push('visibility'));
    bus.addEventListener(LAGNA_EXTRAS_CHANGED_EVENT,()=>received.push('methods'));
    const storage=makeStorage({[SCOPE]:OFF});
    globalThis.localStorage=storage;
    restoreLocalBackupAtomically(storage,{[LEGACY_EXTRA_BODY_KEY]:legacyOnP},'replace');
    assert.deepEqual(received,['visibility','methods']);
    assert.equal(storage.getItem(SCOPE),ONP);
    off();
  } finally {globalThis.window=old; globalThis.localStorage=oldStorage;}
});

test('phase459 backup: rollback does not dispatch premature visibility events', () => {
  const old=globalThis.window;
  const oldStorage=globalThis.localStorage;
  const bus=new EventTarget();
  globalThis.window=bus;
  try {
    const received=[];
    bus.addEventListener(EXTRA_BODY_VISIBILITY_EVENT,()=>received.push('visibility'));
    const storage=makeStorage({[SCOPE]:OFF});
    globalThis.localStorage=storage;
    const normalSet=storage.setItem;
    let failOnce=true;
    storage.setItem=(key,value)=>{
      normalSet(key,value);
      if(key===SCOPE && failOnce){failOnce=false;throw Error('mock failed after write');}
    };
    assert.throws(()=>restoreLocalBackupAtomically(storage,{[LEGACY_EXTRA_BODY_KEY]:legacyOnP},'replace'),/रिस्टोर असफल/);
    assert.equal(storage.getItem(SCOPE),OFF);
    assert.equal(storage.getItem(LEGACY_EXTRA_BODY_KEY),null);
    assert.deepEqual(received,[]);
  } finally {globalThis.window=old; globalThis.localStorage=oldStorage;}
});

test('phase459 safety: A4 print and Canvas PDF check snapshot without modifying classical grahas', () => {
  const studio=source('../components/AdminPDFStudio.tsx');
  const guard=source('../engine/pdfExtraVisibilitySafety.ts');
  assert.match(studio,/generateWithStablePdfExtraVisibility/);
  assert.match(studio,/readPdfExtraVisibilitySnapshot\(\)\.key\s*!==\s*initial\.key/);
  assert.match(studio,/setExtrasMethodRevision\(current => current \+ 1\)/);
  assert.match(studio,/window\.addEventListener\('beforeprint', beforePrint\)/);
  assert.match(studio,/const snapshot = readPdfExtraVisibilitySnapshot\(\)/);
  assert.match(guard,/if \(getSnapshot\(\)\.key === snapshot\.key\)/);
  assert.doesNotMatch(guard,/dashaEngine|calculateKundli|calculateDailyPanchang/);
});
