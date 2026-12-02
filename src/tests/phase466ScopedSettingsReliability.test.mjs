import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerUser, logoutUser} from '../engine/authSystem.ts';
import {
  getActiveExtraBodyVisibilityKey, loadExtraBodyVisibility, saveExtraBodyVisibility,
  inspectActiveExtraBodyVisibility, updateExtraBodyVisibilityGroupSafely
} from '../engine/extraBodyVisibility.ts';
import {
  getActiveLagnaExtrasMethodsKey, inspectActiveLagnaMethods, loadLagnaExtras,
  saveLagnaExtras, saveLagnaExtrasCalculationMethods, updateLagnaExtrasCalculationMethodSafely
} from '../engine/lagnaExtrasPreferences.ts';
import {
  SCOPED_EXTRA_SETTINGS_TX_PREFIX, scopedExtraSettingsTransactionKey,
  recoverPendingScopedExtraSettingsTransaction, saveCombinedScopedExtraSettingsRecoverably
} from '../engine/scopedSettingsTransaction.ts';

const text=x=>JSON.stringify(x);
const OFF={extraPlanetsVisible:false,upagrahasVisible:false};
const ON={extraPlanetsVisible:true,upagrahasVisible:true};
const OLD={sunriseMethod:'hinduCenter',mandiMethod:'phaladeepika'};
const NEW={sunriseMethod:'apparentUpperLimb',mandiMethod:'end'};
const storage=()=>{
  const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,get length(){return map.size;}};
};
const withStore=async fn=>{
  const oldS=globalThis.localStorage,oldW=globalThis.window,oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const s=storage();globalThis.localStorage=s;globalThis.window=new EventTarget();
  try { return await fn(s); }
  finally { try{logoutUser();}catch{} globalThis.localStorage=oldS;globalThis.window=oldW;
    if(oldNav)Object.defineProperty(globalThis,'navigator',oldNav);else delete globalThis.navigator; }
};
const setLocks=locks=>Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks}});

test('phase466 corrupt visibility/method settings are reported, fail closed, never silently overwritten',()=>withStore(async s=>{
  const vis=getActiveExtraBodyVisibilityKey(),methods=getActiveLagnaExtrasMethodsKey();
  assert.equal(inspectActiveExtraBodyVisibility(),'missing');assert.equal(inspectActiveLagnaMethods(),'missing');
  s.setItem(vis,'{bad');s.setItem(methods,'{bad');
  assert.equal(inspectActiveExtraBodyVisibility(),'corrupt');assert.equal(inspectActiveLagnaMethods(),'corrupt');
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  assert.equal(s.getItem(vis),'{bad');assert.equal(s.getItem(methods),'{bad');
  s.setItem(vis,text({extraPlanetsVisible:'yes',upagrahasVisible:false}));
  s.setItem(methods,text({sunriseMethod:'wrong',mandiMethod:'start'}));
  assert.equal(inspectActiveExtraBodyVisibility(),'corrupt');assert.equal(inspectActiveLagnaMethods(),'corrupt');
  saveExtraBodyVisibility(ON);saveLagnaExtrasCalculationMethods(NEW);
  assert.equal(inspectActiveExtraBodyVisibility(),'ok');assert.equal(inspectActiveLagnaMethods(),'ok');
}));

test('phase466 Web Locks serialize concurrent Main Settings visibility changes',()=>withStore(async s=>{
  let tail=Promise.resolve(),calls=0;
  setLocks({request:(name,opts,callback)=>{
    assert.match(name,/^jgb:visibility:jgb_extra_body_visibility_v3_guest_local$/);
    assert.equal(opts.mode,'exclusive');calls++;
    const next=tail.then(()=>callback());tail=next.catch(()=>{});return next;
  }});
  await Promise.all([
    updateExtraBodyVisibilityGroupSafely('extraPlanetsVisible',true),
    updateExtraBodyVisibilityGroupSafely('upagrahasVisible',true)
  ]);
  assert.equal(calls,2);assert.deepEqual(loadExtraBodyVisibility(),ON);
}));

test('phase466 Web Locks serialize concurrent sunrise + Mandi edits without lost selection',()=>withStore(async s=>{
  let tail=Promise.resolve();
  setLocks({request:(name,opts,callback)=>{
    assert.match(name,/^jgb:methods:jgb_lagna_extras_methods_v2_guest_local$/);
    const next=tail.then(()=>callback());tail=next.catch(()=>{});return next;
  }});
  await Promise.all([
    updateLagnaExtrasCalculationMethodSafely('sunriseMethod','apparentUpperLimb'),
    updateLagnaExtrasCalculationMethodSafely('mandiMethod','end')
  ]);
  assert.equal(loadLagnaExtras().sunriseMethod,'apparentUpperLimb');
  assert.equal(loadLagnaExtras().mandiMethod,'end');
}));

test('phase466 account switch while waiting for Web Lock rejects stale-owner edit',()=>withStore(async s=>{
  let release=()=>{};
  setLocks({request:(_name,_opts,callback)=>new Promise((resolve,reject)=>{
    release=()=>Promise.resolve().then(callback).then(resolve,reject);
  })});
  const task=updateExtraBodyVisibilityGroupSafely('extraPlanetsVisible',true);
  const guest=getActiveExtraBodyVisibilityKey();
  const created=registerUser({loginName:'Phase466Switch',email:'switch@phase466.invalid',password:'phase466secret'});
  assert.equal(created.success,true,created.error);
  const other=getActiveExtraBodyVisibilityKey();
  release();await assert.rejects(task,/खाता बदल गया/);
  assert.equal(s.getItem(guest),null);assert.equal(s.getItem(other),null);
}));

test('phase466 no Web Locks fallback remains compatible with legacy synchronous state APIs',()=>withStore(async s=>{
  setLocks(undefined);
  await updateExtraBodyVisibilityGroupSafely('upagrahasVisible',true);
  await updateLagnaExtrasCalculationMethodSafely('mandiMethod','middle');
  assert.equal(loadExtraBodyVisibility().upagrahasVisible,true);
  assert.equal(loadLagnaExtras().mandiMethod,'middle');
}));

test('phase466 journal binds exactly one owner and rejects unrelated keys',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  assert.equal(scopedExtraSettingsTransactionKey(v,m),SCOPED_EXTRA_SETTINGS_TX_PREFIX+'guest_local');
  assert.equal(scopedExtraSettingsTransactionKey(v,'jgb_lagna_extras_methods_v2_user_other'),null);
  assert.equal(scopedExtraSettingsTransactionKey('../bad',m),null);
  assert.equal(recoverPendingScopedExtraSettingsTransaction(s,v,m),'none');
}));

test('phase466 crash after only methods write rolls back both via read-side recovery',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  s.setItem(v,text(OFF));s.setItem(m,text(OLD));
  s.setItem(scopedExtraSettingsTransactionKey(v,m),text({visibilityKey:v,methodKey:m,
    previousVisibility:text(OFF),previousMethods:text(OLD),nextVisibility:text(ON),nextMethods:text(NEW)}));
  s.setItem(m,text(NEW));
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  assert.equal(s.getItem(scopedExtraSettingsTransactionKey(v,m)),null);
  assert.equal(s.getItem(m),text(OLD));
}));

test('phase466 completed combined commit with orphan journal cleans marker without undoing committed changes',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  s.setItem(v,text(ON));s.setItem(m,text(NEW));
  s.setItem(scopedExtraSettingsTransactionKey(v,m),text({visibilityKey:v,methodKey:m,
    previousVisibility:text(OFF),previousMethods:text(OLD),nextVisibility:text(ON),nextMethods:text(NEW)}));
  assert.deepEqual(loadExtraBodyVisibility(),ON);
  assert.equal(loadLagnaExtras().mandiMethod,'end');
  assert.equal(s.getItem(scopedExtraSettingsTransactionKey(v,m)),null);
}));

test('phase466 malicious journal for another owner does not change scoped values',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  s.setItem(v,text(ON));s.setItem(m,text(NEW));
  s.setItem(scopedExtraSettingsTransactionKey(v,m),text({visibilityKey:v,methodKey:'jgb_lagna_extras_methods_v2_user_other',
    previousVisibility:text(OFF),previousMethods:null,nextVisibility:text(OFF),nextMethods:text(OLD)}));
  assert.equal(inspectActiveExtraBodyVisibility(),'unresolved');
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(s.getItem(v),text(ON));assert.equal(s.getItem(m),text(NEW));
}));

test('phase466 journal write failure causes zero partial writes',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  const journal=scopedExtraSettingsTransactionKey(v,m),setter=s.setItem;
  s.setItem=(k,value)=>{if(k===journal)throw Error('quota');return setter(k,value);};
  assert.throws(()=>saveLagnaExtras({enabled:true,outerPlanets:true,upagrahas:true,...NEW}),/quota/);
  assert.equal(s.getItem(v),null);assert.equal(s.getItem(m),null);
}));

test('phase466 combined facade durable save leaves no journal and respects previous independent fields',()=>withStore(async s=>{
  saveLagnaExtras({enabled:true,outerPlanets:true,upagrahas:false,...NEW});
  assert.deepEqual(loadExtraBodyVisibility(),{extraPlanetsVisible:true,upagrahasVisible:false});
  assert.equal(loadLagnaExtras().mandiMethod,'end');
  assert.equal(s.getItem(scopedExtraSettingsTransactionKey(getActiveExtraBodyVisibilityKey(),getActiveLagnaExtrasMethodsKey())),null);
}));

test('phase466 UI shows actionable corrupt warnings and keeps visibility controls limited to two groups',()=>{
  const s=readFileSync(new URL('../components/LagnaExtrasSettings.tsx',import.meta.url),'utf8');
  assert.match(s,/inspectActiveExtraBodyVisibility/);assert.match(s,/inspectActiveLagnaMethods/);
  assert.match(s,/role="alert"/);assert.match(s,/reset-corrupt-visibility/);
  assert.match(s,/reset-corrupt-lagna-methods/);
  assert.match(s,/updateExtraBodyVisibilityGroupSafely/);
  assert.match(s,/updateLagnaExtrasCalculationMethodSafely/);
  assert.equal((s.match(/data-testid="settings-show-/g)||[]).length,2);
});


test('phase466 unresolved journal also defaults method and prevents all new writes',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  s.setItem(v,text(ON));s.setItem(m,text(NEW));
  s.setItem(scopedExtraSettingsTransactionKey(v,m),'not-json');
  assert.equal(inspectActiveLagnaMethods(),'unresolved');
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  assert.throws(()=>saveExtraBodyVisibility(ON),/अधूरा/);
  assert.throws(()=>saveLagnaExtrasCalculationMethods(NEW),/अधूरा/);
  assert.equal(s.getItem(v),text(ON));assert.equal(s.getItem(m),text(NEW));
}));

test('phase466 interrupted writes that encounter storage failure leave a recoverable journal',()=>withStore(async s=>{
  const v=getActiveExtraBodyVisibilityKey(),m=getActiveLagnaExtrasMethodsKey();
  const setter=s.setItem;const remover=s.removeItem;
  s.setItem=(k,value)=>{if(k===v)throw Error('disk write unavailable');return setter(k,value);};
  s.removeItem=(k)=>{if(k===m)throw Error('disk remove unavailable');return remover(k);};
  assert.throws(()=>saveLagnaExtras({enabled:true,outerPlanets:true,upagrahas:true,...NEW}),/अधूरा|बहाल/);
  // If rollback was interrupted, a journal remains for the next successful boot.
  const journal=scopedExtraSettingsTransactionKey(v,m);
  assert.ok(s.getItem(journal));
  s.setItem=setter;s.removeItem=remover;
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
  assert.equal(s.getItem(journal),null);
}));


test('phase466 inaccessible localStorage is reported as unavailable, not corrupt or safe-to-write',()=>withStore(async s=>{
  s.getItem=()=>{throw Error('storage permission denied');};
  assert.equal(inspectActiveExtraBodyVisibility(),'unavailable');
  assert.equal(inspectActiveLagnaMethods(),'unavailable');
  assert.deepEqual(loadExtraBodyVisibility(),OFF);
  assert.equal(loadLagnaExtras().mandiMethod,'phaladeepika');
}));
