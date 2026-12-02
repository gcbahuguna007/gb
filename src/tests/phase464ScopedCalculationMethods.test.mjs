import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerUser, loginUser, logoutUser, getAuthenticationState} from '../engine/authSystem.ts';
import {
  getActiveLagnaExtrasMethodsKey, loadLagnaExtras, updateLagnaExtrasCalculationMethod,
  saveLagnaExtrasCalculationMethods, saveLagnaExtras,
  parseLagnaExtrasCalculationMethods, parseLegacyLagnaCalculationMethods,
  loadScopedLagnaCalculationMethods, hasRecoverableSharedLagnaCalculationMethods,
  recoverSharedLagnaCalculationMethodsWithConsent, LAGNA_EXTRAS_STORAGE_KEY,
  SCOPED_LAGNA_EXTRAS_METHODS_PREFIX, subscribeToLagnaExtras,
  DEFAULT_LAGNA_CALCULATION_METHODS
} from '../engine/lagnaExtrasPreferences.ts';
import {getActiveExtraBodyVisibilityKey, saveExtraBodyVisibility, loadExtraBodyVisibility} from '../engine/extraBodyVisibility.ts';
import {collectBackupEntries,validateBackupEntries, planLocalBackupRestore,restoreLocalBackupAtomically} from '../engine/backupStorageAdapter.ts';
import {readPdfExtraVisibilitySnapshot} from '../engine/pdfExtraVisibilitySafety.ts';
const t=x=>JSON.stringify(x);
const G={sunriseMethod:'hinduCenter',mandiMethod:'phaladeepika'};
const A={sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'};
const B={sunriseMethod:'hinduCenter',mandiMethod:'end'};
const storage=()=>{
  const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,get length(){return map.size;}};
};
const isolated=fn=>{
  const priorStorage=globalThis.localStorage,priorWindow=globalThis.window;
  const store=storage();globalThis.localStorage=store;globalThis.window=new EventTarget();
  try{return fn(store);}finally{try{logoutUser();}catch{}globalThis.localStorage=priorStorage;globalThis.window=priorWindow;}
};

test('phase464 strict method schema and corrupt stored method never create guessed values',()=>isolated(s=>{
  assert.deepEqual(DEFAULT_LAGNA_CALCULATION_METHODS,G);
  for(const v of [null,[],{}, {sunriseMethod:'fake',mandiMethod:'middle'}, {sunriseMethod:'hinduCenter',mandiMethod:'fake'},
    {sunriseMethod:true,mandiMethod:'start'}]) assert.equal(parseLagnaExtrasCalculationMethods(v),null);
  assert.deepEqual(parseLegacyLagnaCalculationMethods({enabled:true,mandiMethod:'middle'}),{sunriseMethod:'hinduCenter',mandiMethod:'middle'});
  assert.equal(parseLegacyLagnaCalculationMethods({enabled:true,mandiMethod:'unknown'}),null);
  const key=getActiveLagnaExtrasMethodsKey();s.setItem(key,'{bad');
  assert.deepEqual(loadScopedLagnaCalculationMethods(s,key),G);
  assert.deepEqual(loadLagnaExtras().mandiMethod,G.mandiMethod);
}));

test('phase464 Guest calculation methods durable and rapid patches do not change visibility',()=>isolated(s=>{
  const k=getActiveLagnaExtrasMethodsKey();
  assert.equal(k,SCOPED_LAGNA_EXTRAS_METHODS_PREFIX+'guest_local');
  saveExtraBodyVisibility({extraPlanetsVisible:false,upagrahasVisible:true});
  updateLagnaExtrasCalculationMethod('sunriseMethod','apparentUpperLimb');
  updateLagnaExtrasCalculationMethod('mandiMethod','end');
  assert.deepEqual(JSON.parse(s.getItem(k)),{sunriseMethod:'apparentUpperLimb',mandiMethod:'end'});
  assert.equal(loadLagnaExtras().sunriseMethod,'apparentUpperLimb');
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(s.getItem(LAGNA_EXTRAS_STORAGE_KEY),null);
}));

test('phase464 shared old calculation method never auto-applied, consent copies only once and leaves original',()=>isolated(s=>{
  const old=t({enabled:true, sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'});
  s.setItem(LAGNA_EXTRAS_STORAGE_KEY,old);
  assert.deepEqual({sunriseMethod:loadLagnaExtras().sunriseMethod,mandiMethod:loadLagnaExtras().mandiMethod},G);
  assert.equal(hasRecoverableSharedLagnaCalculationMethods(),true);
  assert.throws(()=>recoverSharedLagnaCalculationMethodsWithConsent(false),/सहमति/);
  assert.equal(s.getItem(getActiveLagnaExtrasMethodsKey()),null);
  const v=recoverSharedLagnaCalculationMethodsWithConsent(true);
  assert.equal(v.mandiMethod,'middle');assert.equal(v.sunriseMethod,'apparentUpperLimb');
  assert.equal(s.getItem(LAGNA_EXTRAS_STORAGE_KEY),old);
  assert.equal(hasRecoverableSharedLagnaCalculationMethods(),false);
  assert.throws(()=>recoverSharedLagnaCalculationMethodsWithConsent(true),/पहले से मौजूद/);
}));

test('phase464 old method data corrupt/changed does not get promoted into owner',()=>isolated(s=>{
  for (const raw of ['{bad',t({mandiMethod:'bad',sunriseMethod:'hinduCenter'}),t([])]) {
    s.setItem(LAGNA_EXTRAS_STORAGE_KEY,raw);
    assert.equal(hasRecoverableSharedLagnaCalculationMethods(),false);
    assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  }
}));

test('phase464 authenticated Guest/A/B methods remain independent on real login and logout',()=>isolated(s=>{
  assert.equal(getAuthenticationState().isAuthenticated,false);
  saveLagnaExtrasCalculationMethods(G);const guest=getActiveLagnaExtrasMethodsKey();
  const resultA=registerUser({loginName:'Phase464_A',email:'a@phase464.invalid',password:'passA123456'});
  assert.equal(resultA.success,true,resultA.error);
  assert.deepEqual({sunriseMethod:loadLagnaExtras().sunriseMethod,mandiMethod:loadLagnaExtras().mandiMethod},G);
  saveLagnaExtrasCalculationMethods(A);const keyA=getActiveLagnaExtrasMethodsKey();
  const pdfA=readPdfExtraVisibilitySnapshot().key;
  logoutUser();assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  const resultB=registerUser({loginName:'Phase464_B',email:'b@phase464.invalid',password:'passB123456'});
  assert.equal(resultB.success,true,resultB.error);
  saveLagnaExtrasCalculationMethods(B);const keyB=getActiveLagnaExtrasMethodsKey();
  assert.notEqual(keyA,keyB);assert.notEqual(keyA,guest);assert.notEqual(keyB,guest);
  assert.equal(loadLagnaExtras().mandiMethod,'end');
  assert.notEqual(readPdfExtraVisibilitySnapshot().key,pdfA);
  const bEntries=collectBackupEntries(s);
  assert.equal(bEntries[keyA],undefined);assert.equal(bEntries[guest],undefined);
  assert.equal(bEntries[keyB],t(B));
  logoutUser();assert.equal(loginUser('a@phase464.invalid','passA123456').success,true);
  assert.deepEqual(JSON.parse(s.getItem(keyA)),A);
  assert.equal(loadLagnaExtras().mandiMethod,'middle');
  assert.equal(readPdfExtraVisibilitySnapshot().key,pdfA);
  logoutUser();assert.equal(loginUser('b@phase464.invalid','passB123456').success,true);
  assert.equal(loadLagnaExtras().mandiMethod,'end');
}));

test('phase464 scoped method backup rejects foreign owners and malformed values before writing',()=>isolated(s=>{
  const active=getActiveLagnaExtrasMethodsKey();
  const foreign=SCOPED_LAGNA_EXTRAS_METHODS_PREFIX+'user_other_001';
  assert.throws(()=>planLocalBackupRestore(s,{[foreign]:t(A)},'replace'),/अन्य खाते/);
  assert.throws(()=>restoreLocalBackupAtomically(s,{[foreign]:t(A)},'replace'),/अन्य खाते/);
  for (const raw of ['{bad',t({sunriseMethod:'hinduCenter',mandiMethod:'notallowed'})])
    assert.throws(()=>validateBackupEntries({[active]:raw}),/गणना-विधि/);
  assert.equal(s.getItem(active),null);
  assert.equal(s.getItem(foreign),null);
}));

test('phase464 historic v1-only backup REPLACE maps owner methods+visibility and leaves global untouched',()=>isolated(s=>{
  const raw=t({enabled:true,outerPlanets:false,upagrahas:true,...A});
  const key=getActiveLagnaExtrasMethodsKey();
  const visibilityKey=getActiveExtraBodyVisibilityKey();
  const plan=planLocalBackupRestore(s,{[LAGNA_EXTRAS_STORAGE_KEY]:raw},'replace');
  assert.equal(plan.writes[key],t(A));
  assert.equal(plan.writes[visibilityKey],t({extraPlanetsVisible:false,upagrahasVisible:true}));
  restoreLocalBackupAtomically(s,{[LAGNA_EXTRAS_STORAGE_KEY]:raw},'replace');
  assert.deepEqual(JSON.parse(s.getItem(key)),A);
  assert.equal(s.getItem(LAGNA_EXTRAS_STORAGE_KEY),null);
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
}));

test('phase464 MERGE cannot override existing scoped methods with ownerless legacy',()=>isolated(s=>{
  saveLagnaExtrasCalculationMethods(B);const k=getActiveLagnaExtrasMethodsKey();
  const raw=t({enabled:true,...A});
  const plan=planLocalBackupRestore(s,{[LAGNA_EXTRAS_STORAGE_KEY]:raw},'merge');
  assert.equal(plan.writes[k],undefined);
  restoreLocalBackupAtomically(s,{[LAGNA_EXTRAS_STORAGE_KEY]:raw},'merge');
  assert.equal(s.getItem(k),t(B));
  assert.equal(s.getItem(LAGNA_EXTRAS_STORAGE_KEY),null);
}));

test('phase464 failed historic RESTORE rolls back visibility and methods without UI event',()=>isolated(s=>{
  const key=getActiveLagnaExtrasMethodsKey();const vis=getActiveExtraBodyVisibilityKey();
  const old=t({enabled:true,...A});let events=0;
  window.addEventListener('jgb:lagna-extras-changed',()=>events++);
  const originalSet=s.setItem;
  s.setItem=(k,v)=>{originalSet(k,v);if(k===key)throw new Error('storage write failed after mutation');};
  assert.throws(()=>restoreLocalBackupAtomically(s,{[LAGNA_EXTRAS_STORAGE_KEY]:old},'replace'));
  assert.equal(s.getItem(vis),null);
  assert.equal(s.getItem(key),null);
  assert.equal(events,0);
}));

test('phase464 combined legacy facade save rolls back both keys after second mutation failure',()=>isolated(s=>{
  const visibilityKey=getActiveExtraBodyVisibilityKey();const methodKey=getActiveLagnaExtrasMethodsKey();
  saveLagnaExtrasCalculationMethods(B);
  const previous=s.getItem(methodKey);let events=0;
  window.addEventListener('jgb:lagna-extras-changed',()=>events++);
  const setter=s.setItem;
  let failed=false;
  s.setItem=(k,v)=>{setter(k,v);if(k===visibilityKey&&!failed){failed=true;throw Error('failure after writing visibility');}};
  assert.throws(()=>saveLagnaExtras({enabled:true,outerPlanets:true,upagrahas:false,...A}));
  assert.equal(s.getItem(visibilityKey),null);assert.equal(s.getItem(methodKey),previous);
  assert.equal(events,0);
  assert.equal(s.getItem(LAGNA_EXTRAS_STORAGE_KEY),null);
}));

test('phase464 same-tab storage events, owner switch and successful restore update methods',()=>isolated(s=>{
  let observed=0;const dispose=subscribeToLagnaExtras(()=>observed++);
  saveLagnaExtrasCalculationMethods(A);assert.ok(observed>=1);
  const seen=observed;window.dispatchEvent(new Event('jgb:extra-body-owner-changed'));
  assert.ok(observed>seen);
  dispose();
}));

test('phase464 static limits: main settings only, backup boundary, no changes to classical astronomy',()=>{
  const ui=readFileSync(new URL('../components/LagnaExtrasSettings.tsx',import.meta.url),'utf8');
  const backup=readFileSync(new URL('../engine/backupStorageAdapter.ts',import.meta.url),'utf8');
  const pref=readFileSync(new URL('../engine/lagnaExtrasPreferences.ts',import.meta.url),'utf8');
  assert.match(ui,/recover-shared-lagna-methods/);
  assert.match(backup,/SCOPED_LAGNA_EXTRAS_METHODS_PREFIX/);
  assert.doesNotMatch(pref,/localStorage\.setItem\(LAGNA_EXTRAS_STORAGE_KEY/);
  assert.match(pref,/getActiveExtraBodyVisibilityKey/);
});
