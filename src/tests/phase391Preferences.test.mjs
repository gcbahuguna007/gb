import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_LAGNA_EXTRAS, LAGNA_EXTRAS_STORAGE_KEY, loadLagnaExtras, saveLagnaExtras, recoverSharedLagnaCalculationMethodsWithConsent
} from '../engine/lagnaExtrasPreferences.ts';

const map = new Map();
globalThis.localStorage = {
  getItem: k => map.get(k) ?? null,
  setItem: (k,v) => map.set(k,String(v)),
  removeItem: k => map.delete(k)
};

test('phase391: new preference defaults are source-defined Hindu sunrise and Phaladeepika Mandi', () => {
  assert.equal(DEFAULT_LAGNA_EXTRAS.sunriseMethod,'hinduCenter');
  assert.equal(DEFAULT_LAGNA_EXTRAS.mandiMethod,'phaladeepika');
  assert.equal(DEFAULT_LAGNA_EXTRAS.enabled,false);
});

test('phase391: existing middle-Mandi preference survives migration and switching', () => {
  map.set(LAGNA_EXTRAS_STORAGE_KEY,JSON.stringify({enabled:true,mandiMethod:'middle'}));
  const old=loadLagnaExtras();
  assert.equal(old.mandiMethod,'phaladeepika'); // ownerless legacy must not auto-apply
  assert.equal(old.sunriseMethod,'hinduCenter');
  assert.equal(recoverSharedLagnaCalculationMethodsWithConsent(true).mandiMethod,'middle');
  const next=saveLagnaExtras({...old,mandiMethod:'phaladeepika',sunriseMethod:'apparentUpperLimb'});
  assert.equal(next.sunriseMethod,'apparentUpperLimb');
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  map.clear();
});

test('phase391: invalid stored preferences fail closed to defaults',()=>{
  map.set(LAGNA_EXTRAS_STORAGE_KEY,JSON.stringify({enabled:'true',mandiMethod:'guess',sunriseMethod:'fake'}));
  const read=loadLagnaExtras();
  assert.deepEqual(read,{...DEFAULT_LAGNA_EXTRAS});
  map.clear();
});

test('phase391: source wires two sunrise conventions and displays actual degrees and method in D1',()=>{
  const engine=readFileSync(new URL('../engine/lagnaExtrasEngine.ts',import.meta.url),'utf8');
  const view=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
  const settings=readFileSync(new URL('../components/LagnaExtrasSettings.tsx',import.meta.url),'utf8');
  assert.match(engine,/Astronomy\.SearchAltitude/);
  assert.match(engine,/Astronomy\.SearchRiseSet/);
  assert.match(engine,/getAyanamsha/);
  assert.match(engine,/Astronomy\.Body\.Uranus/);
  assert.match(engine,/Astronomy\.Body\.Neptune/);
  assert.match(engine,/Astronomy\.Body\.Pluto/);
  assert.match(settings,/settings-lagna-extras-sunrise-method/);
  assert.match(view,/lagna-extras-calculation-details/);
  assert.match(view,/point\.calculationBasisHindi/);
});
