import test from 'node:test';
import assert from 'node:assert/strict';
import {registerUser,loginUser,logoutUser,getAuthenticationState} from '../engine/authSystem.ts';
import {loadExtraBodyVisibility,saveExtraBodyVisibility,getActiveExtraBodyVisibilityKey,
  getScopedExtraBodyVisibilityKey,EXTRA_BODY_VISIBILITY_KEY,recoverSharedExtraBodyVisibilityWithConsent} from '../engine/extraBodyVisibility.ts';
import {collectBackupEntries} from '../engine/backupStorageAdapter.ts';
import {readPdfExtraVisibilitySnapshot} from '../engine/pdfExtraVisibilitySafety.ts';

const makeStorage=()=>{
  const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),
    key:i=>[...m.keys()][i]??null,get length(){return m.size;},m};
};
const OFF={extraPlanetsVisible:false,upagrahasVisible:false};
const ONP={extraPlanetsVisible:true,upagrahasVisible:false};
const ONU={extraPlanetsVisible:false,upagrahasVisible:true};
const ONB={extraPlanetsVisible:true,upagrahasVisible:true};

test('phase463 runtime: REAL verified auth registration/login/logout isolates Guest, A and B plus PDF snapshot and backup',()=>{
  const oldStorage=globalThis.localStorage,oldWindow=globalThis.window;
  const s=makeStorage();globalThis.localStorage=s;globalThis.window=new EventTarget();
  try {
    assert.equal(getAuthenticationState().isAuthenticated,false);
    assert.deepEqual(loadExtraBodyVisibility(),OFF);
    saveExtraBodyVisibility(ONU); // Guest
    const guestKey=getScopedExtraBodyVisibilityKey(null);
    const guestSnapshot=readPdfExtraVisibilitySnapshot().key;
    const a=registerUser({loginName:'A',email:'a@phase463.invalid',password:'testPass123'});
    assert.equal(a.success,true,a.error);
    assert.equal(getAuthenticationState().userId,a.user.id);
    const aKey=getActiveExtraBodyVisibilityKey();
    assert.notEqual(aKey,guestKey);
    assert.deepEqual(loadExtraBodyVisibility(),OFF);
    saveExtraBodyVisibility(ONP);
    const aSnapshot=readPdfExtraVisibilitySnapshot().key;
    assert.notEqual(aSnapshot,guestSnapshot);
    const exportedA=collectBackupEntries(s);
    assert.equal(exportedA[aKey],JSON.stringify(ONP));
    assert.equal(exportedA[guestKey],undefined);
    logoutUser();
    assert.deepEqual(loadExtraBodyVisibility(),ONU);
    const b=registerUser({loginName:'B',email:'b@phase463.invalid',password:'anotherPass123'});
    assert.equal(b.success,true,b.error);
    const bKey=getActiveExtraBodyVisibilityKey();
    assert.notEqual(bKey,aKey);
    assert.deepEqual(loadExtraBodyVisibility(),OFF);
    saveExtraBodyVisibility(ONB);
    assert.equal(collectBackupEntries(s)[aKey],undefined);
    assert.equal(collectBackupEntries(s)[bKey],JSON.stringify(ONB));
    logoutUser();
    assert.deepEqual(loadExtraBodyVisibility(),ONU);
    assert.equal(loginUser('a@phase463.invalid','testPass123').success,true);
    assert.equal(getActiveExtraBodyVisibilityKey(),aKey);
    assert.deepEqual(loadExtraBodyVisibility(),ONP);
    assert.equal(readPdfExtraVisibilitySnapshot().key,aSnapshot);
    logoutUser();
    assert.equal(loginUser('b@phase463.invalid','anotherPass123').success,true);
    assert.equal(getActiveExtraBodyVisibilityKey(),bKey);
    assert.deepEqual(loadExtraBodyVisibility(),ONB);
    logoutUser();
    assert.deepEqual(loadExtraBodyVisibility(),ONU);
  } finally {
    try {logoutUser();} catch {}
    globalThis.localStorage=oldStorage;globalThis.window=oldWindow;
  }
});

test('phase463 runtime: old shared v2 does not leak into two REAL authenticated accounts without owner opt-in',()=>{
  const oldStorage=globalThis.localStorage,oldWindow=globalThis.window;
  const s=makeStorage();globalThis.localStorage=s;globalThis.window=new EventTarget();
  try {
    s.setItem(EXTRA_BODY_VISIBILITY_KEY,JSON.stringify(ONB));
    const one=registerUser({loginName:'C',email:'c@phase463.invalid',password:'testPass123'});
    assert.equal(one.success,true,one.error);
    assert.deepEqual(loadExtraBodyVisibility(),OFF);
    const cKey=getActiveExtraBodyVisibilityKey();
    recoverSharedExtraBodyVisibilityWithConsent(true);
    assert.deepEqual(loadExtraBodyVisibility(),ONB);
    logoutUser();
    const two=registerUser({loginName:'D',email:'d@phase463.invalid',password:'testPass123'});
    assert.equal(two.success,true,two.error);
    const dKey=getActiveExtraBodyVisibilityKey();
    assert.notEqual(cKey,dKey);
    assert.deepEqual(loadExtraBodyVisibility(),OFF);
    assert.equal(s.getItem(EXTRA_BODY_VISIBILITY_KEY),JSON.stringify(ONB));
  } finally {
    try {logoutUser();} catch {}
    globalThis.localStorage=oldStorage;globalThis.window=oldWindow;
  }
});
