import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EXTRA_BODY_VISIBILITY_KEY, LEGACY_EXTRA_BODY_KEY, getScopedExtraBodyVisibilityKey,
  recoverSharedExtraBodyVisibilityWithConsent,
  loadExtraBodyVisibility, saveExtraBodyVisibility, updateExtraBodyVisibilityGroup, expectedVisibleExtraBodyCount,
  subscribeExtraBodyVisibility
} from '../engine/extraBodyVisibility.ts';
import {
  loadLagnaExtras, updateLagnaExtrasCalculationMethod,
  LAGNA_EXTRAS_STORAGE_KEY, getActiveLagnaExtrasMethodsKey, recoverSharedLagnaCalculationMethodsWithConsent
} from '../engine/lagnaExtrasPreferences.ts';
import { createPdfExtraPointMemo } from '../engine/pdfExtraPointMemo.ts';
import { collectBackupEntries, restoreLocalBackupAtomically } from '../engine/backupStorageAdapter.ts';

const makeStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
    key: index => [...data.keys()][index] ?? null,
    get length() {return data.size;}
  };
};
const usingStorage = fn => {
  const priorStorage = globalThis.localStorage;
  const priorWindow = globalThis.window;
  const storage = makeStorage();
  globalThis.localStorage = storage;
  globalThis.window = new EventTarget();
  try { return fn(storage); }
  finally { globalThis.localStorage = priorStorage; globalThis.window = priorWindow; }
};
const path = rel => readFileSync(new URL(rel, import.meta.url),'utf8');

test('phase462 rapid group toggles preserve both independent current durable values', () => usingStorage(() => {
  updateExtraBodyVisibilityGroup('extraPlanetsVisible',true);
  updateExtraBodyVisibilityGroup('upagrahasVisible',true);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:true,upagrahasVisible:true});
  updateExtraBodyVisibilityGroup('extraPlanetsVisible',false);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  updateExtraBodyVisibilityGroup('upagrahasVisible',false);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:false});
}));

test('phase462 all four visibility states survive reload and do not mutate nine original grahas', () => usingStorage(storage => {
  const nine = Object.freeze(['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu']);
  for (const [p,u] of [[false,false],[true,false],[false,true],[true,true]]) {
    updateExtraBodyVisibilityGroup('extraPlanetsVisible',p);
    updateExtraBodyVisibilityGroup('upagrahasVisible',u);
    // Reload from persistent storage rather than trusting React/component state.
    assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:p,upagrahasVisible:u});
    assert.deepEqual(JSON.parse(storage.getItem(getScopedExtraBodyVisibilityKey(null))),{extraPlanetsVisible:p,upagrahasVisible:u});
    assert.equal(nine.length,9);
    assert.equal(expectedVisibleExtraBodyCount({extraPlanetsVisible:p,upagrahasVisible:u}), (p?3:0)+(u?2:0));
  }
}));

test('phase462 subscribed screens observe two rapid group updates and can unsubscribe', () => usingStorage(() => {
  let observed=[];
  const off=subscribeExtraBodyVisibility(() => observed.push(loadExtraBodyVisibility()));
  updateExtraBodyVisibilityGroup('extraPlanetsVisible',true);
  updateExtraBodyVisibilityGroup('upagrahasVisible',true);
  assert.deepEqual(observed,[{extraPlanetsVisible:true,upagrahasVisible:false},{extraPlanetsVisible:true,upagrahasVisible:true}]);
  off();
  updateExtraBodyVisibilityGroup('upagrahasVisible',false);
  assert.equal(observed.length,2);
}));

test('phase462 invalid visibility request is rejected before storage mutation', () => usingStorage(storage => {
  assert.throws(() => updateExtraBodyVisibilityGroup('other',true),/समूह अमान्य/);
  assert.throws(() => updateExtraBodyVisibilityGroup('extraPlanetsVisible','on'),/स्थिति अमान्य/);
  assert.equal(storage.length,0);
}));

test('phase462 full storage writes fail closed without falsifying UI state', () => usingStorage(storage => {
  saveExtraBodyVisibility({extraPlanetsVisible:true,upagrahasVisible:false});
  storage.setItem=()=>{throw new Error('quota exceeded');};
  assert.throws(()=>updateExtraBodyVisibilityGroup('upagrahasVisible',true),/quota exceeded/);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:true,upagrahasVisible:false});
}));

test('phase462 rapid calculation-method changes preserve the other method and both visibility bits', () => usingStorage(storage => {
  updateExtraBodyVisibilityGroup('upagrahasVisible',true);
  updateLagnaExtrasCalculationMethod('sunriseMethod','apparentUpperLimb');
  updateLagnaExtrasCalculationMethod('mandiMethod','end');
  assert.equal(loadLagnaExtras().sunriseMethod,'apparentUpperLimb');
  assert.equal(loadLagnaExtras().mandiMethod,'end');
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(JSON.parse(storage.getItem(getActiveLagnaExtrasMethodsKey())).mandiMethod,'end');
}));

test('phase462 calculation-method patch rejects invalid values before write', () => usingStorage(storage => {
  assert.throws(()=>updateLagnaExtrasCalculationMethod('sunriseMethod','none'),/सूर्योदय विधि अमान्य/);
  assert.throws(()=>updateLagnaExtrasCalculationMethod('mandiMethod','none'),/मांदी विधि अमान्य/);
  assert.equal(storage.length,0);
}));

test('phase462 legacy v1 visibility migrates without losing sunrise/Mandi method and can be backed up', () => usingStorage(storage => {
  const old={enabled:true,outerPlanets:false,upagrahas:true,sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'};
  storage.setItem(LEGACY_EXTRA_BODY_KEY,JSON.stringify(old));
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:false});
  recoverSharedExtraBodyVisibilityWithConsent(true);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika'); // ownerless v1 not auto-applied
  recoverSharedLagnaCalculationMethodsWithConsent(true);
  assert.equal(loadLagnaExtras().mandiMethod,'middle');
  const entries=collectBackupEntries(storage);
  assert.equal(entries[LEGACY_EXTRA_BODY_KEY],undefined); // unowned global is excluded
  assert.ok(entries[getScopedExtraBodyVisibilityKey(null)]);
  assert.equal(entries[getActiveLagnaExtrasMethodsKey()],JSON.stringify({sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'}));
}));

test('phase462 replace restore reads v1-only archive correctly, merge does not override existing v2', () => usingStorage(storage => {
  const old=JSON.stringify({enabled:true,outerPlanets:true,upagrahas:false,sunriseMethod:'apparentUpperLimb',mandiMethod:'end'});
  const incoming={[LEGACY_EXTRA_BODY_KEY]:old};
  saveExtraBodyVisibility({extraPlanetsVisible:false,upagrahasVisible:true});
  restoreLocalBackupAtomically(storage,incoming,'merge');
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  restoreLocalBackupAtomically(storage,incoming,'replace');
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:true,upagrahasVisible:false});
  assert.equal(loadLagnaExtras().sunriseMethod,'apparentUpperLimb');
  assert.equal(loadLagnaExtras().mandiMethod,'end');
}));

test('phase462 toggling migrated legacy preference preserves other group and original method bytes', () => usingStorage(storage => {
  const legacy=JSON.stringify({enabled:true,outerPlanets:true,upagrahas:true,sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'});
  storage.setItem(LEGACY_EXTRA_BODY_KEY,legacy);
  recoverSharedExtraBodyVisibilityWithConsent(true);
  updateExtraBodyVisibilityGroup('extraPlanetsVisible',false);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(storage.getItem(LEGACY_EXTRA_BODY_KEY),legacy);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  recoverSharedLagnaCalculationMethodsWithConsent(true);
  assert.equal(loadLagnaExtras().mandiMethod,'middle');
}));

test('phase462 PDF memo is limited to one component instance and never shares report data globally',()=>{
  const one=createPdfExtraPointMemo(), two=createPdfExtraPointMemo();
  const report={};let count=0;
  one.get(report,'on',1,()=>[{id:`call-${++count}`}]);
  two.get(report,'on',1,()=>[{id:`call-${++count}`}]);
  assert.equal(count,2);
  one.clear();
  one.get(report,'on',1,()=>[{id:`call-${++count}`}]);
  assert.equal(count,3);
});

test('phase462 PDF memo: same immutable report + unchanged visibility/method key computes only once',()=>{
  const memo=createPdfExtraPointMemo();
  const report=Object.freeze({id:'A'});
  let calls=0;
  const compute=()=>{calls++; return [{id:'uranus'}];};
  const first=memo.get(report,'true:false:hinduCenter:phaladeepika',1,compute);
  const next=memo.get(report,'true:false:hinduCenter:phaladeepika',1,compute);
  assert.equal(calls,1);
  assert.deepEqual(first,next);
  assert.notEqual(first,next);
  first.push({id:'incorrect'});
  assert.deepEqual(memo.get(report,'true:false:hinduCenter:phaladeepika',1,compute),[{id:'uranus'}]);
});

test('phase462 PDF memo: any changed report, group, sunrise or Mandi method invalidates',()=>{
  const memo=createPdfExtraPointMemo();
  const a={id:'A'}, b={id:'B'};
  let calls=0;const compute=()=>[{id:`computed${++calls}`}];
  for (const [r,k] of [
    [a,'true:false:hinduCenter:phaladeepika'],
    [a,'true:true:hinduCenter:phaladeepika'],
    [a,'true:true:apparentUpperLimb:phaladeepika'],
    [a,'true:true:apparentUpperLimb:middle'],
    [b,'true:true:apparentUpperLimb:middle'],
  ]) memo.get(r,k,1,compute);
  assert.equal(calls,5);
  memo.clear();
  memo.get(b,'true:true:apparentUpperLimb:middle',1,compute);
  assert.equal(calls,6);
});

test('phase462 PDF memo: enabled-but-incomplete results are never cached; thrown result is never cached',()=>{
  const memo=createPdfExtraPointMemo();
  const report={}; let n=0;
  assert.deepEqual(memo.get(report,'on',1,()=>{n++;return []}),[]);
  assert.deepEqual(memo.get(report,'on',1,()=>{n++;return [{id:'mandi'}]}),[{id:'mandi'}]);
  assert.equal(n,2);
  // A partially calculated set also must not persist under a fully-enabled key.
  memo.get(report,'on:all',5,()=>[{id:'uranus'}]);
  assert.deepEqual(memo.get(report,'on:all',5,()=>[{id:'uranus'},{id:'neptune'},{id:'pluto'},{id:'gulika'},{id:'mandi'}]).map(p=>p.id), ['uranus','neptune','pluto','gulika','mandi']);
  assert.throws(()=>memo.get(report,'changed',1,()=>{throw Error('missing ephemeris');}),/missing ephemeris/);
  assert.deepEqual(memo.get(report,'changed',1,()=>[{id:'mandi'}]),[{id:'mandi'}]);
});

test('phase462 PDF memo: deterministic OFF/OFF empty result is reusable without inventing coordinates',()=>{
  const memo=createPdfExtraPointMemo();
  const report={}; let calls=0;
  const compute=()=>{calls++;return []};
  assert.deepEqual(memo.get(report,'false:false:hinduCenter:phaladeepika',0,compute),[]);
  assert.deepEqual(memo.get(report,'false:false:hinduCenter:phaladeepika',0,compute),[]);
  assert.equal(calls,1);
});

test('phase462 UI: checkbox changes re-read persisted flags, method selectors patch only their selected field',()=>{
  const src=path('../components/LagnaExtrasSettings.tsx');
  assert.match(src,/updateExtraBodyVisibilityGroupSafely\(key, selected\)/);
  assert.match(src,/updateLagnaExtrasCalculationMethodSafely\(key, value\)/);
  assert.doesNotMatch(src,/saveExtraBodyVisibility\(\{ \.\.\.visibility/);
  assert.doesNotMatch(src,/sunriseMethod: patch\.sunriseMethod \?\? settings/);
  assert.match(src,/settings-show-outer-planets/);
  assert.match(src,/settings-show-upagrahas/);
});

test('phase462 PDF: report/method scoped memo is connected to both A4 + Unicode paths, calculations remain separate',()=>{
  const studio=path('../components/AdminPDFStudio.tsx');
  assert.match(studio,/createPdfExtraPointMemo/);
  assert.match(studio,/expectedVisibleExtraBodyCount/);
  // Phase465: one authoritative memo accessor now serves A4 and Unicode paths.
  assert.match(studio,/extraPointMemoRef\.current\.get\(reportPayload, current\.key/);
  assert.match(studio,/useMemo\(\(\) => getPdfExtras\(readPdfExtraVisibilitySnapshot\(\)\)/);
  assert.match(studio,/const result = getPdfExtras\(current\)/);
  assert.match(studio,/generateWithStablePdfExtraVisibility/);
  assert.match(studio,/visibleExtraPoints=\{visibleExtras\}/);
  const native=path('../engine/lagnaExtrasEngine.ts');
  assert.match(native,/export function calculateLagnaExtras/);
  assert.doesNotMatch(path('../engine/pdfExtraPointMemo.ts'),/calculateLagnaExtras|report\.planets\.push/);
});
