import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {
  collectBackupEntries,
  isBackupEligibleKey,
  restoreLocalBackupAtomically
} from '../engine/backupStorageAdapter.ts';
import { isCriticalNativeBackupKey } from '../engine/capacitorBridge.ts';
import { getVargaSignIndex } from '../engine/vargaEngine.ts';
import { d9Sign, nakshatraPada } from '../engine/tenMethodFormulaEngine.ts';
import { auditLocalStorageKeys } from '../engine/kundliStorageEngine.ts';

function memoryStorage(records: Record<string,string>): Storage {
  const data=new Map(Object.entries(records));
  return {
    get length(){return data.size;},
    key(i:number){return [...data.keys()][i]??null;},
    getItem(key:string){return data.get(key)??null;},
    setItem(key:string,value:string){data.set(key,value);},
    removeItem(key:string){data.delete(key);},
    clear(){data.clear();}
  };
}

const realNonSecretKeys = [
  'jyotish_app_customization_v1',
  'jyotish_recent_birthplaces_v1',
  'jyotish_favorite_birthplaces_v1',
  'jyotish_default_location_v1',
  'vedic_active_location',
  'jyotish_vaidik_sankalp_edit_v1',
  'jgb.pdf.brand.profiles.v1',
  'jgb.pdf.brand.active.v1'
];

test('Program 80 — every actual offline editor record is eligible for portable and native backups', () => {
  const items=Object.fromEntries(realNonSecretKeys.map(key=>[key,JSON.stringify({saved:true})]));
  const entries=collectBackupEntries(memoryStorage(items));
  assert.deepEqual(Object.keys(entries).sort(),realNonSecretKeys.slice().sort());
  for(const key of realNonSecretKeys){
    assert.equal(isBackupEligibleKey(key),true,`portable: ${key}`);
    assert.equal(isCriticalNativeBackupKey(key),true,`native: ${key}`);
  }
  const restored=memoryStorage({});
  assert.equal(restoreLocalBackupAtomically(restored,entries,'merge'),realNonSecretKeys.length);
  for(const key of realNonSecretKeys)assert.equal(restored.getItem(key),items[key]);
});

test('Program 80 — secret keys remain strictly excluded despite expanded backup coverage', () => {
  for(const key of ['jyotish_auth_session_v2','jyotish_auth_cred_guest',
    'jyotish_user_api_token','jgb.pdf.brand.password','jwt_token']){
    assert.equal(isBackupEligibleKey(key),false,key);
  }
  // Old prediction and custom-sutra keys must never be returned by new backups.
  assert.equal(isBackupEligibleKey('jgb-personal-prediction-v1:old'),false);
  assert.equal(isBackupEligibleKey('jyotish_custom_sutras_v1_guest_local'),false);
});

test('Program 80 — data audit no longer mislabels official saved editor keys as unknown', () => {
  const former=globalThis.localStorage;
  try {
    Object.defineProperty(globalThis,'localStorage',{value:memoryStorage({
      jyotish_app_customization_v1:'{}',
      'jgb.pdf.brand.profiles.v1':'[]',
      jyotish_vaidik_sankalp_edit_v1:'{}',
      unrelated_external_key:'untouched'
    }),configurable:true});
    const result=auditLocalStorageKeys();
    assert.ok(result.systemKeys.includes('jyotish_app_customization_v1'),JSON.stringify(result));
    assert.ok(result.systemKeys.includes('jgb.pdf.brand.profiles.v1'));
    assert.ok(result.systemKeys.includes('jyotish_vaidik_sankalp_edit_v1'));
    assert.deepEqual(result.unrecognizedKeys,['unrelated_external_key']);
  } finally {
    Object.defineProperty(globalThis,'localStorage',{value:former,configurable:true});
  }
});

test('Program 80 — home and advanced buttons retain working handlers instead of placeholder clicks', () => {
  const raw=execFileSync(process.execPath,['scripts/audit-ui-interactions.mjs'],{encoding:'utf8'});
  const audit=JSON.parse(raw) as {suspicious:number;entries:Array<{file:string;line:number}>};
  assert.equal(audit.suspicious,0,JSON.stringify(audit.entries.slice(0,10)));
  const app=fs.readFileSync('src/App.tsx','utf8');
  for(const route of ['kundli','matching','panchang','muhurat','disha','sankalp','post-studio','backup','pdf','eclipse']){
    assert.ok(app.includes(`${route}:`) || app.includes(`'${route}':`),`missing destination ${route}`);
  }
});

test('Program 80 — old advanced diagnostics, research and chakra screens are actually reachable', () => {
  const home=fs.readFileSync('src/components/HomePageHub.tsx','utf8');
  const app=fs.readFileSync('src/App.tsx','utf8');
  for(const route of ['special-chakra','omni-engine','performance']){
    assert.match(home,new RegExp(`id: '${route}'`),`hidden tool ${route}`);
    assert.ok(home.includes(`onSelectModule('${route}')`),`inert tool ${route}`);
    assert.ok(app.includes(`currentScreen === '${route}'`),`missing screen ${route}`);
  }
  // Previously this calculation ran inside useMemo and could set React state
  // while rendering. It must now be driven only by an explicit user action.
  const synthesis=fs.readFileSync('src/components/OmniEngineSynthesisView.tsx','utf8');
  assert.match(synthesis,/setComputedReport\(calculation\)/);
  assert.match(synthesis,/disabled=\{!report\}/);
  assert.match(synthesis,/hasUncommittedChanges \? null : computedReport/);
  assert.doesNotMatch(synthesis,/useMemo\(\(\) => \{[\s\S]*?setErrorMessage/);
});

test('Program 80 — independent D9 and nakshatra-pada arithmetic agrees at every mid-segment', () => {
  for(let sign=0;sign<12;sign++){
    for(let part=0;part<9;part++){
      const longitude=sign*30+(part+0.5)*(30/9);
      const expected=(sign*9+part)%12;
      assert.equal(getVargaSignIndex(longitude,9),expected,`D9 longitude ${longitude}`);
      assert.equal(d9Sign(longitude),expected,`independent D9 longitude ${longitude}`);
    }
  }
  for(let index=0;index<108;index++){
    const longitude=(index+0.5)*(360/108);
    const result=nakshatraPada(longitude);
    assert.deepEqual(result,{nakshatraIndex:Math.floor(index/4),pada:index%4+1});
  }
});
