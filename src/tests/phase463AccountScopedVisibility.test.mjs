import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  getScopedExtraBodyVisibilityKey, getActiveExtraBodyVisibilityKey,
  loadScopedExtraBodyVisibility, loadExtraBodyVisibility, saveExtraBodyVisibility,
  hasRecoverableSharedExtraBodyVisibility, recoverSharedExtraBodyVisibilityWithConsent,
  EXTRA_BODY_VISIBILITY_KEY, LEGACY_EXTRA_BODY_KEY, SCOPED_EXTRA_BODY_VISIBILITY_PREFIX,
  EXTRA_BODY_OWNER_CHANGED_EVENT, subscribeExtraBodyVisibility,
  expectedVisibleExtraBodyCount
} from '../engine/extraBodyVisibility.ts';
import {collectBackupEntries, isBackupEligibleKey, planLocalBackupRestore,
  restoreLocalBackupAtomically, validateBackupEntries} from '../engine/backupStorageAdapter.ts';
import {readPdfExtraVisibilitySnapshot} from '../engine/pdfExtraVisibilitySafety.ts';

const OFF={extraPlanetsVisible:false,upagrahasVisible:false};
const ONP={extraPlanetsVisible:true,upagrahasVisible:false};
const ONU={extraPlanetsVisible:false,upagrahasVisible:true};
const ONB={extraPlanetsVisible:true,upagrahasVisible:true};
const text = x=>JSON.stringify(x);
const store=initial=>{
  const map=new Map(Object.entries(initial??{}));
  return {map, getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k), key:i=>[...map.keys()][i]??null, get length(){return map.size;}};
};
const withStore=fn=>{
  const oldS=globalThis.localStorage,oldW=globalThis.window;
  globalThis.localStorage=store();globalThis.window=new EventTarget();
  try { return fn(globalThis.localStorage); } finally {globalThis.localStorage=oldS;globalThis.window=oldW;}
};
const guest=getScopedExtraBodyVisibilityKey(null);
const alice=getScopedExtraBodyVisibilityKey('usr_alice_001');
const bob=getScopedExtraBodyVisibilityKey('usr_bob_002');

test('phase463: one private key for guest, each validated user ID, never collapse invalid auth to guest',()=>{
  assert.equal(guest,SCOPED_EXTRA_BODY_VISIBILITY_PREFIX+'guest_local');
  assert.equal(alice,SCOPED_EXTRA_BODY_VISIBILITY_PREFIX+'user_usr_alice_001');
  assert.notEqual(alice,bob);
  for(const bad of ['', '../bob', ' with space','x'.repeat(97), 'abc:123'])
    assert.equal(getScopedExtraBodyVisibilityKey(bad),null);
});

test('phase463: guest/Alice/Bob durable visibility never crosses owner boundaries',()=>{
  const s=store({[guest]:text(ONB),[alice]:text(ONP),[bob]:text(ONU)});
  assert.deepEqual(loadScopedExtraBodyVisibility(s,guest),ONB);
  assert.deepEqual(loadScopedExtraBodyVisibility(s,alice),ONP);
  assert.deepEqual(loadScopedExtraBodyVisibility(s,bob),ONU);
  assert.deepEqual(loadScopedExtraBodyVisibility(s,null),OFF);
  s.setItem(alice,text(OFF));
  assert.deepEqual(loadScopedExtraBodyVisibility(s,bob),ONU);
  assert.deepEqual(loadScopedExtraBodyVisibility(s,guest),ONB);
  for(const flags of [OFF,ONP,ONU,ONB]) assert.equal(expectedVisibleExtraBodyCount(flags),(flags.extraPlanetsVisible?3:0)+(flags.upagrahasVisible?2:0));
});

test('phase463: no signed-in account or guest silently inherits unowned v2',()=>withStore(s=>{
  s.setItem(EXTRA_BODY_VISIBILITY_KEY,text(ONB));
  assert.equal(getActiveExtraBodyVisibilityKey(),guest);
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(s.getItem(guest),null);
  assert.equal(hasRecoverableSharedExtraBodyVisibility(),true);
  assert.throws(()=>recoverSharedExtraBodyVisibilityWithConsent(false),/सहमति/);
  assert.equal(s.getItem(guest),null);
}));

test('phase463: explicit v2 recovery copies into current scope and preserves original',()=>withStore(s=>{
  s.setItem(EXTRA_BODY_VISIBILITY_KEY,text(ONU));
  assert.deepEqual(recoverSharedExtraBodyVisibilityWithConsent(true),ONU);
  assert.equal(s.getItem(EXTRA_BODY_VISIBILITY_KEY),text(ONU));
  assert.equal(s.getItem(guest),text(ONU));
  assert.equal(hasRecoverableSharedExtraBodyVisibility(),false);
  assert.throws(()=>recoverSharedExtraBodyVisibilityWithConsent(true),/पहले से सुरक्षित/);
}));

test('phase463: legacy v1-only recovery is opt-in and preserves Mandi method',()=>withStore(s=>{
  const legacy={enabled:true,outerPlanets:true,upagrahas:false,mandiMethod:'middle',sunriseMethod:'hinduCenter'};
  s.setItem(LEGACY_EXTRA_BODY_KEY,text(legacy));
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.deepEqual(recoverSharedExtraBodyVisibilityWithConsent(true),ONP);
  assert.equal(s.getItem(LEGACY_EXTRA_BODY_KEY),text(legacy));
}));

test('phase463: corrupt scoped data fails OFF and is never overridden by shared v2',()=>withStore(s=>{
  s.setItem(guest,'{invalid');s.setItem(EXTRA_BODY_VISIBILITY_KEY,text(ONB));
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(hasRecoverableSharedExtraBodyVisibility(),false);
}));

test('phase463: portable backup exports current scoped key only and never leaks other owner or shared v2',()=>withStore(s=>{
  for(const [key,val] of [[guest,text(ONP)],[alice,text(ONB)],[bob,text(ONU)],[EXTRA_BODY_VISIBILITY_KEY,text(ONB)]]) s.setItem(key,val);
  const exported=collectBackupEntries(s);
  assert.equal(exported[guest],text(ONP));
  assert.equal(exported[alice],undefined);assert.equal(exported[bob],undefined);
  assert.equal(exported[EXTRA_BODY_VISIBILITY_KEY],undefined);
}));

test('phase463: foreign owner backup may be syntactically valid but cannot overwrite current identity',()=>withStore(s=>{
  assert.equal(isBackupEligibleKey(alice),true);
  assert.doesNotThrow(()=>validateBackupEntries({[alice]:text(ONB)}));
  assert.throws(()=>planLocalBackupRestore(s,{[alice]:text(ONB)},'replace'),/अन्य खाते/);
  assert.throws(()=>restoreLocalBackupAtomically(s,{[alice]:text(ONB)},'replace'),/अन्य खाते/);
  assert.equal(s.getItem(alice),null);
}));

test('phase463: explicit historic v2 RESTORE goes only to current scoped owner, never to shared v2',()=>withStore(s=>{
  const incoming={[EXTRA_BODY_VISIBILITY_KEY]:text(ONB)};
  const plan=planLocalBackupRestore(s,incoming,'replace');
  assert.equal(plan.writes[guest],text(ONB));
  assert.equal(plan.writes[EXTRA_BODY_VISIBILITY_KEY],undefined);
  restoreLocalBackupAtomically(s,incoming,'replace');
  assert.equal(s.getItem(guest),text(ONB));
  assert.equal(s.getItem(EXTRA_BODY_VISIBILITY_KEY),null);
}));

test('phase463: untrusted legacy-only backup object fails before any writes',()=>withStore(s=>{
  assert.throws(()=>restoreLocalBackupAtomically(s,{[LEGACY_EXTRA_BODY_KEY]:text({enabled:'yes'})},'replace'),/संरचना अमान्य/);
  assert.equal(s.getItem(LEGACY_EXTRA_BODY_KEY),null);
  assert.equal(s.getItem(guest),null);
}));

test('phase463: same-tab identity-change event refreshes subscribed screens',()=>withStore(()=>{
  let calls=0;
  const unsubscribe=subscribeExtraBodyVisibility(()=>calls++);
  window.dispatchEvent(new Event(EXTRA_BODY_OWNER_CHANGED_EVENT));
  assert.equal(calls,1);
  unsubscribe();window.dispatchEvent(new Event(EXTRA_BODY_OWNER_CHANGED_EVENT));
  assert.equal(calls,1);
}));

test('phase463: PDF snapshot key is owner-scoped, even when booleans are equal',()=>withStore(()=>{
  const current=readPdfExtraVisibilitySnapshot();
  assert.ok(current.key.startsWith(guest+':'));
  saveExtraBodyVisibility(ONB);
  assert.notEqual(readPdfExtraVisibilitySnapshot().key,current.key);
}));

test('phase463: UI offers explicit recovery but no individual switches; main app refreshes after user switch',()=>{
  const settings=readFileSync(new URL('../components/LagnaExtrasSettings.tsx',import.meta.url),'utf8');
  const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
  const pdf=readFileSync(new URL('../engine/pdfExtraVisibilitySafety.ts',import.meta.url),'utf8');
  assert.match(settings,/window\.confirm\(/);assert.match(settings,/settings-show-outer-planets/);
  assert.match(settings,/settings-show-upagrahas/);
  assert.doesNotMatch(settings,/settings-show-lagna-extras|show-uranus|show-mandi/);
  assert.match(app,/\[currentUser\?\.id\]/);
  assert.match(app,/jgb:extra-body-owner-changed/);
  assert.match(pdf,/getActiveExtraBodyVisibilityKey\(\)/);
});
