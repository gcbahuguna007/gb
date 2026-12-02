import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {parseAaptBadging, inspectApkMetadata, inspectSyncedAssets, stageRunner,
  parseAdbDevices, findBuildTool, sourceVersions} from '../../scripts/phase395-android-apk-gate.mjs';
import {inspectSyncedAssetPairs} from '../../scripts/android-apk-builder.mjs';

const baseVersion={packageVersion:'1.46.71',nativeName:'1.46.71',appId:'in.jyotishacharyaganeshbahuguna.app',code:118,ok:true};
const badging="package: name='in.jyotishacharyaganeshbahuguna.app' versionCode='118' versionName='1.46.71' platformBuildVersionName=''\nsdkVersion:'24'\ntargetSdkVersion:'36'\n";
const entries=['AndroidManifest.xml','classes.dex','assets/public/index.html','assets/public/sw.js','assets/capacitor.config.json','res/a.png'].join('\n');
const input={badging,entriesText:entries,signingOutput:'Verifies\nVerified using v2 scheme (APK Signature Scheme v2): true\nSigner #1 certificate SHA-256 digest: abcdef',signatureExitCode:0,version:baseVersion,apkBytes:10240,apkSignature:'504b'};
const fixture=()=>{const root=mkdtempSync(join(tmpdir(),'jgb395-'));return {root,clean:()=>rmSync(root,{recursive:true,force:true})};};

function writeAsset(root,name,web,native) {
  const src=join(root,'dist',name),dst=join(root,'android/app/src/main/assets/public',name);
  mkdirSync(join(root,'dist'),{recursive:true});
  mkdirSync(join(root,'android/app/src/main/assets/public'),{recursive:true});
  writeFileSync(src,web);writeFileSync(dst,native);
}

test('phase395 badging parses exact version, Android SDK floor and target',()=>{
  assert.deepEqual(parseAaptBadging(badging),{appId:baseVersion.appId,code:118,version:'1.46.71',minSdk:24,targetSdk:36});
  assert.equal(parseAaptBadging('unexpected badging'),null);
});
test('phase395 complete valid mocked APK metadata passes all required gates',()=>{
  const x=inspectApkMetadata(input);assert.equal(x.ok,true);assert.equal(x.checks.signature_verified,true);
  assert.equal(x.signerFingerprint,'abcdef');
});
test('phase395 rejects stale package name, version and Android versionCode',()=>{
  for(const changed of [badging.replace('versionCode=\'118\'','versionCode=\'112\''),badging.replace('1.46.71','1.46.65'),badging.replace(baseVersion.appId,'com.other.app')])
    assert.equal(inspectApkMetadata({...input,badging:changed}).checks.package_version,false);
});
test('phase395 rejects missing web assets, duplicates and unsafe APK paths',()=>{
  const missing=inspectApkMetadata({...input,entriesText:entries.replace('assets/public/sw.js','other')});
  assert.equal(missing.checks.bundled_assets,false);
  const duplicates=inspectApkMetadata({...input,entriesText:entries+'\nclasses.dex'});
  assert.equal(duplicates.checks.entries_unique_and_safe,false);
  const traversal=inspectApkMetadata({...input,entriesText:entries+'\nassets/../evil'});
  assert.equal(traversal.checks.entries_unique_and_safe,false);
});
test('phase395 never treats malformed APK, bad signature or wrong SDK as PASS',()=>{
  assert.equal(inspectApkMetadata({...input,signatureExitCode:1}).ok,false);
  assert.equal(inspectApkMetadata({...input,signingOutput:'Verifies'}).checks.signature_verified,false);
  assert.equal(inspectApkMetadata({...input,apkSignature:'0000'}).ok,false);
  assert.equal(inspectApkMetadata({...input,badging:badging.replace("targetSdkVersion:'36'","targetSdkVersion:'34'")}).ok,false);
});
test('phase395 Gradle run halts on failing stage and records downstream NOT_RUN',t=>{
  const {root,clean}=fixture();t.after(clean);
  let count=0;
  const out=stageRunner([{id:'phase394_web_build',command:'npm',args:[]},{id:'capacitor_sync',command:'npm',args:[]},{id:'gradle_debug_apk',command:'sh',args:[]}],
    {root,runner:()=>{count++;return {status:count===2?1:0,stdout:'',stderr:''}}});
  assert.equal(count,2);assert.equal(out.phase394_web_build.status,'PASS');
  assert.equal(out.capacitor_sync.status,'FAIL');assert.equal(out.gradle_debug_apk.status,'NOT_RUN');
});
test('phase395 compares generated WebView index/sw byte-for-byte with dist before APK',t=>{
  const {root,clean}=fixture();t.after(clean);
  writeAsset(root,'index.html','HTML good','HTML old');
  writeAsset(root,'sw.js','SW good','SW good');
  mkdirSync(join(root,'android/app/src/main/assets'),{recursive:true});
  writeFileSync(join(root,'android/app/src/main/assets/capacitor.config.json'),'{}');
  writeFileSync(join(root,'android/app/src/main/assets/capacitor.plugins.json'),'[]');
  assert.equal(inspectSyncedAssets(root).ok,false);
  assert.equal(inspectSyncedAssetPairs(root).find(item=>item.name==='index.html').ok,false);
  writeAsset(root,'index.html','HTML good','HTML good');
  assert.equal(inspectSyncedAssets(root).ok,true);
  assert.equal(inspectSyncedAssetPairs(root).every(item=>item.ok),true);
});
test('phase395 Windows apksigner resolves .bat, aapt resolves .exe',t=>{
  const {root,clean}=fixture();t.after(clean);
  mkdirSync(join(root,'build-tools','36.0.0'),{recursive:true});
  const signer=join(root,'build-tools','36.0.0','apksigner.bat');
  const aapt=join(root,'build-tools','36.0.0','aapt.exe');
  writeFileSync(signer,'echo apksigner');writeFileSync(aapt,'bin');
  assert.equal(findBuildTool(root,'apksigner','win32'),signer);
  assert.equal(findBuildTool(root,'aapt','win32'),aapt);
});
test('phase395 connected device parser excludes offline, unauthorized and empty',()=>{
  const d=parseAdbDevices('List of devices attached\nABC device product:test\nBAD unauthorized\nOFF offline\n');
  assert.equal(d.length,3);assert.equal(d.filter(x=>x.state==='device').length,1);
});
test('phase395 phase392 version sync remains intact',()=>{
  assert.equal(sourceVersions().ok,true);
  assert.ok(sourceVersions().code >= 118);
});
