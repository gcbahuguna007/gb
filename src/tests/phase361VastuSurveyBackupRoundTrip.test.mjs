import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  collectBackupEntries, exportEncryptedLocalBackup, inspectEncryptedLocalBackup,
  isBackupEligibleKey, isAdditionalDurableBackupKey, parseVastuSurveyBackupPayload,
  planLocalBackupRestore, restoreLocalBackupAtomically, validateBackupEntries
} from '../engine/backupStorageAdapter.ts';
import { assertClientBackupRestoreScope, selectClientBackupRestoreEntries } from '../engine/clientBackupScope.ts';
import { readSurveyList, writeSurveyList } from '../engine/vastuHouseSurveyEngine.ts';
import { buildPortableAppBackupZip, inspectRestorableEntriesFromZip, readZipArchive, restoreZipEntriesToStorage } from '../engine/zipArchiveEngine.ts';

if (!globalThis.crypto?.subtle) globalThis.crypto = webcrypto;
const A = 'usr_account_a';
const B = 'usr_account_b';
const KA = `jgb_vastu_survey_v1_${A}`;
const KB = `jgb_vastu_survey_v1_${B}`;
const KundliA = `jyotish_kundlis_v2_${A}`;
const KundliB = `jyotish_kundlis_v2_${B}`;
const house = (id, title, extras = {}) => ({
  id, title, clientName: 'ग्राहक', centerDescription: 'मुख्य केंद्र', centerConfirmed: true,
  northVerified: true, createdAt: '2026-11-16T00:00:00.000Z',
  updatedAt: '2026-11-16T00:00:00.000Z',
  placements: [{id:`room-${id}`,floor:'भूतल',label:'मुख्य द्वार',type:'main_entrance',
    angleDeg:90,method:'manual_8',northReference:'unspecified',notes:'पूर्वमुखी',
    photoDataUrl: 'data:image/png;base64,aGVsbG8=',savedAt:'2026-11-16'}], ...extras
});
function storage(seed={}) {
  const state = new Map(Object.entries(seed));
  return {
    get length() { return state.size; },
    key(i) { return [...state.keys()][i] ?? null; },
    getItem(k) { return state.get(k) ?? null; },
    setItem(k,v) { state.set(k,v); },
    removeItem(k) { state.delete(k); }
  };
}
const build = (key, surveys) => {
  const s=storage();
  writeSurveyList(s,key,surveys);
  return s.getItem(key);
};
const archive = () => ({
  [KA]:build(KA,[house('a1','घर A')]),
  [KB]:build(KB,[house('b1','घर B')]),
  [KundliA]: JSON.stringify([{id:'k-a',userId:A}]),
  [KundliB]: JSON.stringify([{id:'k-b',userId:B}]),
  jyotish_settings_theme:'dark'
});

test('the actual VastuHouseSurveyView account-scoped key is portable-backup eligible',()=>{
  const component = readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
  assert.match(component,/jgb_vastu_survey_v1_\$\{userScope\}/);
  assert.equal(isBackupEligibleKey(KA),true);
  assert.equal(isAdditionalDurableBackupKey(KB),true);
  assert.equal(isBackupEligibleKey('jgb_vastu_survey_v1_guest-local'),true);
  assert.equal(isBackupEligibleKey('jgb_vastu_survey_v1_usr_invalid/scope'),false);
  assert.equal(isBackupEligibleKey('jgb_vastu_survey_v1_'),false);
});

test('normal app backup collects both owners surveys including room/photo details',()=>{
  const saved=collectBackupEntries(storage({...archive(), jyotish_auth_session_v2:'SECRET'}));
  assert.ok(KA in saved && KB in saved);
  assert.equal(JSON.parse(saved[KA]).surveys[0].placements[0].photoDataUrl,'data:image/png;base64,aGVsbG8=');
  assert.equal(saved.jyotish_auth_session_v2,undefined);
});

test('encrypted app backup round-trip can restore each survey only into its own owner',async()=>{
  const encrypted=await exportEncryptedLocalBackup(storage(archive()),'VastuSurvey!Strong2026');
  const inspected=await inspectEncryptedLocalBackup(encrypted,'VastuSurvey!Strong2026');
  assert.ok(inspected.keys.includes(KA) && inspected.keys.includes(KB));
  const destination=storage();
  for (const [owner,key,other] of [[A,KA,KB],[B,KB,KA]]) {
    const selected=selectClientBackupRestoreEntries(inspected.entries,`jyotish_kundlis_v2_${owner}`);
    assertClientBackupRestoreScope(selected.entries,`jyotish_kundlis_v2_${owner}`);
    assert.equal(selected.entries[other],undefined);
    restoreLocalBackupAtomically(destination,selected.entries,'merge');
    assert.equal(readSurveyList(destination,key)[0].title,owner===A?'घर A':'घर B');
  }
  assert.equal(readSurveyList(destination,KA)[0].placements[0].notes,'पूर्वमुखी');
});

test('portable ZIP decrypt+restore path also preserves survey and account isolation',async()=>{
  const {zipBytes,fileName}=await buildPortableAppBackupZip(storage(archive()),'VastuSurvey!Strong2026');
  const zip=await readZipArchive(zipBytes,fileName);
  const decrypted=await inspectRestorableEntriesFromZip(zip,'VastuSurvey!Strong2026');
  assert.ok(decrypted.keys.includes(KA) && decrypted.keys.includes(KB));
  const destination=storage({[KB]:build(KB,[house('old-b','Original B')])});
  restoreZipEntriesToStorage(destination,decrypted.entries,KundliA);
  assert.equal(readSurveyList(destination,KA)[0].title,'घर A');
  assert.equal(readSurveyList(destination,KB)[0].title,'Original B');
});

test('active A restore does not overwrite a preexisting B survey',()=>{
  const dest=storage({[KB]:build(KB,[house('b0','Private B')])});
  const selection=selectClientBackupRestoreEntries(archive(),KundliA);
  assert.equal(selection.entries[KA]!==undefined,true);
  assert.equal(selection.entries[KB],undefined);
  assert.ok(selection.excludedOtherAccountKeys>=2);
  restoreLocalBackupAtomically(dest,selection.entries,'replace');
  assert.equal(readSurveyList(dest,KB)[0].title,'Private B');
});

test('only other owner survey plus shared settings cannot claim a valid backup for A',()=>{
  assert.throws(()=>selectClientBackupRestoreEntries({[KB]:build(KB,[house('b1','B')]),jyotish_settings_theme:'light'},KundliA),/वर्तमान खाते/);
});

test('survey-only owner A backup works without Kundli entries, even when B has surveys',()=>{
  const entries={[KA]:build(KA,[house('a1','A')]),[KB]:build(KB,[house('b1','B')])};
  const selection=selectClientBackupRestoreEntries(entries,KundliA);
  assert.equal(selection.entries[KA],entries[KA]);
  assert.equal(selection.entries[KB],undefined);
});

test('guest-local survey key belongs only to the verified guest_local scope',()=>{
  const guestKey='jgb_vastu_survey_v1_guest-local';
  const input={[guestKey]:build(guestKey,[house('g1','Guest')]),[KA]:build(KA,[house('a1','A')])};
  const guest=selectClientBackupRestoreEntries(input,'jyotish_kundlis_v2_guest_local');
  assert.equal(guest.entries[guestKey],input[guestKey]);
  assert.equal(guest.entries[KA],undefined);
  const owner=selectClientBackupRestoreEntries(input,KundliA);
  assert.equal(owner.entries[guestKey],undefined);
});

test('merge mode adds distinct houses but preserves changed same-ID houses',()=>{
  const dest=storage({[KA]:build(KA,[house('same','Locally Edited'),house('local','Local Only')])});
  const selected=selectClientBackupRestoreEntries({[KA]:build(KA,[house('same','Cloud Variant'),house('remote','New From Backup')])},KundliA);
  const preview=planLocalBackupRestore(dest,selected.entries,'merge');
  assert.equal(preview.addedVastuSurveys,1);
  assert.equal(preview.conflictedVastuSurveys,1);
  restoreLocalBackupAtomically(dest,selected.entries,'merge');
  const result=readSurveyList(dest,KA);
  assert.deepEqual(result.map(s=>s.id),['same','local','remote']);
  assert.equal(result[0].title,'Locally Edited');
});

test('same-ID no-change survey merge does not produce false conflicts',()=>{
  const existing=build(KA,[house('same','Same')]);
  const current=storage({[KA]:existing});
  const plan=planLocalBackupRestore(current,{[KA]:existing},'merge');
  assert.equal(plan.addedVastuSurveys,0);
  assert.equal(plan.conflictedVastuSurveys,0);
  assert.equal(plan.newKeys+plan.changedKeys,0);
});

test('replace mode explicitly replaces only current owners survey, not other owners',()=>{
  const dest=storage({[KA]:build(KA,[house('old-a','Old A')]),[KB]:build(KB,[house('b1','Original B')])});
  const selected=selectClientBackupRestoreEntries(archive(),KundliA);
  restoreLocalBackupAtomically(dest,selected.entries,'replace');
  assert.equal(readSurveyList(dest,KA)[0].title,'घर A');
  assert.equal(readSurveyList(dest,KB)[0].title,'Original B');
});

test('invalid survey JSON, wrong version, invalid records, duplicate houses rejected',()=>{
  for (const payload of ['{bad','{}','[]','{"version":2,"surveys":[]}',
    JSON.stringify({version:1,surveys:[{id:'x'}]}),
    JSON.stringify({version:1,surveys:[house('duplicate','One'),house('duplicate','Two')]})]) {
    assert.throws(()=>validateBackupEntries({[KA]:payload}),/वास्तु/);
  }
});

test('survey payloads beyond its 6m read limit fail rather than silently skip',()=>{
  assert.throws(()=>validateBackupEntries({[KA]:'x'.repeat(6_000_001)}),/बहुत बड़ी/);
  assert.throws(()=>collectBackupEntries(storage({'jgb_vastu_survey_v1_bad/owner':'{}'})),/कुंजी बहुत लंबी/);
  assert.equal(parseVastuSurveyBackupPayload(build(KA,[house('a1','A')])).surveys.length,1);
});

test('an existing corrupt current survey is preserved in merge mode, not overwritten',()=>{
  const dest=storage({[KA]:'{broken'});
  const plan=planLocalBackupRestore(dest,{[KA]:build(KA,[house('a1','A')])},'merge');
  assert.equal(plan.changedKeys,0);
  assert.equal(plan.preservedKeys,1);
  assert.equal(dest.getItem(KA),'{broken');
});

test('if 30-house merged limit exceeded, the existing survey list is preserved',()=>{
  const dest=storage({[KA]:build(KA,Array.from({length:30},(_,i)=>house(`h${i}`,`House${i}`)))});
  const plan=planLocalBackupRestore(dest,{[KA]:build(KA,[house('next','New')])},'merge');
  assert.equal(plan.changedKeys,0);
  assert.equal(readSurveyList(dest,KA).length,30);
});

test('restore with a failing storage adapter rolls back Vastu survey write and unrelated keys',()=>{
  const dest=storage({jyotish_settings_theme:'light'});
  const original=dest.setItem.bind(dest);
  let num=0;
  dest.setItem=(key,value)=>{ original(key,value); if(++num===2) throw Error('quota'); };
  assert.throws(()=>restoreLocalBackupAtomically(dest,{[KA]:build(KA,[house('a1','A')]),jyotish_settings_theme:'dark'},'replace'),/रिस्टोर असफल/);
  assert.equal(dest.getItem(KA),null);
  assert.equal(dest.getItem('jyotish_settings_theme'),'light');
});

test('UI must indicate survey import counts in preview and final result',()=>{
  const ui=readFileSync(new URL('../components/BackupRestoreCenter.tsx',import.meta.url),'utf8');
  assert.match(ui,/actualPlan\.addedVastuSurveys/);
  assert.match(ui,/restorePlan\.conflictedVastuSurveys/);
});


test('large but readable photo-bearing survey (over generic 3.25m limit) is not silently omitted',()=>{
  const base=house('photo-heavy','फोटो सहित सर्वेक्षण');
  base.placements=Array.from({length:11},(_,i)=>({
    ...base.placements[0],id:`photo-${i}`,
    photoDataUrl:'data:image/png;base64,'+'A'.repeat(320000)
  }));
  const big=build(KA,[base]);
  assert.ok(big.length>3_250_000 && big.length<6_000_000);
  const collected=collectBackupEntries(storage({[KA]:big}));
  assert.equal(collected[KA],big);
  assert.equal(parseVastuSurveyBackupPayload(big).surveys.length,1);
});

test('independent owner guard checks current survey payload even without explicit pre-validation',()=>{
  assert.throws(()=>assertClientBackupRestoreScope({[KA]:'{broken'},KundliA),/वास्तु/);
  assert.throws(()=>assertClientBackupRestoreScope({[KB]:build(KB,[house('b1','B')])},KundliA),/दूसरे खाते का वास्तु/);
});

test('native safety allowlist delegates durable survey keys to portable backup adapter',()=>{
  const source=readFileSync(new URL('../engine/capacitorBridge.ts',import.meta.url),'utf8');
  assert.match(source,/isCriticalNativeBackupKey\(key: string\): boolean \{\s*return isAdditionalDurableBackupKey\(key\)/);
  assert.equal(isAdditionalDurableBackupKey(KA),true);
});
