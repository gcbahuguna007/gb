import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EXTRA_BODY_REGISTRY, EXTRA_BODY_VISIBILITY_KEY, LEGACY_EXTRA_BODY_KEY,
  DEFAULT_EXTRA_BODY_VISIBILITY, parseExtraBodyVisibility, migrateLegacyExtraVisibility,
  getScopedExtraBodyVisibilityKey, recoverSharedExtraBodyVisibilityWithConsent, hasRecoverableSharedExtraBodyVisibility,
  loadExtraBodyVisibility, saveExtraBodyVisibility, filterVisibleExtraBodies, isVisibleExtraBody
} from '../engine/extraBodyVisibility.ts';
import { loadLagnaExtras, saveLagnaExtras, saveLagnaExtrasCalculationMethods, recoverSharedLagnaCalculationMethodsWithConsent, DEFAULT_LAGNA_EXTRAS } from '../engine/lagnaExtrasPreferences.ts';
import { isBackupEligibleKey, isAdditionalDurableBackupKey } from '../engine/backupStorageAdapter.ts';

const data = new Map();
globalThis.localStorage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, String(value)),
  removeItem: key => data.delete(key)
};
const clear = () => data.clear();
const originalNine = ['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu'].map(id=>({id,longitude:0}));
const allExtras = ['uranus','neptune','pluto','gulika','mandi','dhuma','kala','upaketu'].map((id,index)=>({id,longitude:index*25}));

test('phase458: exactly five registered IDs, Pluto and यम same identity',()=>{
  assert.deepEqual(Object.keys(EXTRA_BODY_REGISTRY),['uranus','neptune','pluto','gulika','mandi']);
  assert.equal(EXTRA_BODY_REGISTRY.pluto.hindi,'यम');
  assert.equal(EXTRA_BODY_REGISTRY.pluto.english,'Pluto');
  assert.deepEqual(DEFAULT_EXTRA_BODY_VISIBILITY,{extraPlanetsVisible:false,upagrahasVisible:false});
});

test('phase458: four independent visibility states preserve nine-graha baseline',()=>{
  const cases=[
    [false,false,[]],
    [true,false,['uranus','neptune','pluto']],
    [false,true,['gulika','mandi']],
    [true,true,['uranus','neptune','pluto','gulika','mandi']]
  ];
  for(const [p,u,expected] of cases){
    const state={extraPlanetsVisible:p,upagrahasVisible:u};
    assert.deepEqual(filterVisibleExtraBodies(allExtras,state).map(pt=>pt.id),expected);
    for (const pt of allExtras) assert.equal(isVisibleExtraBody(pt.id,state),expected.includes(pt.id));
    assert.deepEqual(originalNine.map(pt=>pt.id),['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu']);
  }
});

test('phase458: default OFF, durable storage, persisted reload',()=>{
  clear();
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:false});
  saveExtraBodyVisibility({extraPlanetsVisible:true,upagrahasVisible:false});
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:true,upagrahasVisible:false});
  assert.equal(JSON.parse(data.get(getScopedExtraBodyVisibilityKey(null))).upagrahasVisible,false);
  clear();
});

test('phase458: legacy Master gate migrated without deletion, old calculation methods preserved',()=>{
  for(const [legacy,expected] of [
    [{enabled:false,outerPlanets:true,upagrahas:true},[false,false]],
    [{enabled:true,outerPlanets:true,upagrahas:false},[true,false]],
    [{enabled:true,outerPlanets:false,upagrahas:true},[false,true]],
    [{enabled:true,outerPlanets:true,upagrahas:true},[true,true]],
    [{enabled:true,outerPlanets:'yes',upagrahas:true},[false,true]],
    [{enabled:true},[true,true]],
  ]) {
    clear();
    const raw={...legacy,sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'};
    data.set(LEGACY_EXTRA_BODY_KEY,JSON.stringify(raw));
    // Unowned historical settings are quarantined until the active owner opts in.
    assert.deepEqual(loadExtraBodyVisibility(),DEFAULT_EXTRA_BODY_VISIBILITY);
    assert.equal(hasRecoverableSharedExtraBodyVisibility(),true);
    const migrated=recoverSharedExtraBodyVisibilityWithConsent(true);
    assert.deepEqual([migrated.extraPlanetsVisible,migrated.upagrahasVisible],expected);
    assert.equal(data.get(LEGACY_EXTRA_BODY_KEY),JSON.stringify(raw));
    assert.equal(loadLagnaExtras().sunriseMethod,'hinduCenter'); // legacy method is quarantined
    recoverSharedLagnaCalculationMethodsWithConsent(true);
    assert.equal(loadLagnaExtras().sunriseMethod,'apparentUpperLimb');
    assert.equal(loadLagnaExtras().mandiMethod,'middle');
  }
  clear();
});

test('phase458: invalid v2 fails closed even if legacy enabled; invalid storage never guesses',()=>{
  clear();data.set(LEGACY_EXTRA_BODY_KEY,JSON.stringify({enabled:true,outerPlanets:true,upagrahas:true}));
  for(const invalid of ['{bad}',JSON.stringify({extraPlanetsVisible:'on',upagrahasVisible:true})]){
    data.set(EXTRA_BODY_VISIBILITY_KEY,invalid);
    assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:false});
  }
  assert.equal(parseExtraBodyVisibility({extraPlanetsVisible:true}),null);
  assert.deepEqual(migrateLegacyExtraVisibility(null),DEFAULT_EXTRA_BODY_VISIBILITY);
  clear();
});

test('phase458: legacy Mandi/sunrise update does not toggle visibility',()=>{
  clear();
  saveExtraBodyVisibility({extraPlanetsVisible:false,upagrahasVisible:true});
  saveLagnaExtras({...DEFAULT_LAGNA_EXTRAS,enabled:true,outerPlanets:false,upagrahas:true,mandiMethod:'end'});
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(loadLagnaExtras().mandiMethod,'end');
  saveLagnaExtrasCalculationMethods({sunriseMethod:'apparentUpperLimb',mandiMethod:'middle'});
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:false,upagrahasVisible:true});
  assert.equal(loadLagnaExtras().mandiMethod,'middle');
  clear();
});

test('phase458: presentation-only integration, no secondary UI writers, PDF gets visibility at export',()=>{
  const get=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  const settings=get('../components/LagnaExtrasSettings.tsx');
  const view=get('../components/KundliManagerView.tsx');
  const pdfStudio=get('../components/AdminPDFStudio.tsx');
  const pdfPage=get('../components/Kundli46PageDocument.tsx');
  const unicode=get('../engine/vedicUnicodePdfEngine.ts');
  const adapter=get('../engine/extraBodyPdfOverlay.ts');
  const native=get('../engine/capacitorBridge.ts');
  const backup=get('../engine/backupStorageAdapter.ts');
  assert.match(settings,/settings-show-outer-planets/);
  assert.match(settings,/settings-show-upagrahas/);
  assert.doesNotMatch(settings,/settings-show-lagna-extras/);
  assert.doesNotMatch(view,/lagna-extras-quick-toggle|saveLagnaExtras\(/);
  assert.match(view,/filterVisibleExtraBodies\(/);
  assert.match(pdfStudio,/loadExtraBodyVisibility\(\)/);
  assert.match(pdfStudio,/visibleExtraPoints=\{visibleExtras\}/);
  assert.match(pdfPage,/pdf-visible-extra-bodies/);
  assert.match(unicode,/visibleExtraPoints/);
  assert.match(adapter,/selectVerifiedPdfExtraPoints/);
  assert.match(backup,/jgb_extra_body_visibility_v3_/);
  assert.match(native,/isAdditionalDurableBackupKey/);
});

test('phase458: malformed positional data excluded, no fabricated locations',()=>{
  assert.deepEqual(filterVisibleExtraBodies([{id:'uranus',longitude:NaN},{id:'pluto',longitude:102}],{extraPlanetsVisible:true,upagrahasVisible:false}),[{id:'pluto',longitude:102}]);
});

test('phase458: portable backup allowlist retains old migration source and new v2 setting',()=>{
  for (const key of [EXTRA_BODY_VISIBILITY_KEY,LEGACY_EXTRA_BODY_KEY,getScopedExtraBodyVisibilityKey(null)]) {
    assert.equal(isBackupEligibleKey(key),true);
    assert.equal(isAdditionalDurableBackupKey(key),true);
  }
  assert.equal(isBackupEligibleKey('jgb_steal_session_token'),false);
});

test('phase458: PDF cache is keyed on visibility AND existing Mandi/sunrise methods',()=>{
  const pdf = readFileSync(new URL('../components/AdminPDFStudio.tsx',import.meta.url),'utf8');
  const guard = readFileSync(new URL('../engine/pdfExtraVisibilitySafety.ts',import.meta.url),'utf8');
  assert.match(guard,/methods\.mandiMethod/);
  assert.match(guard,/methods\.sunriseMethod/);
  assert.match(pdf,/generateWithStablePdfExtraVisibility/);
  assert.match(pdf,/generatedPdfRef\.current\s*=\s*null/);
  assert.match(pdf,/subscribeToLagnaExtras/);
  assert.match(pdf,/readPdfExtraVisibilitySnapshot\(\)/);
});
