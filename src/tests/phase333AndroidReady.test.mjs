import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ROOT, inspectAndroidSource, inspectAndroidEnvironment, findSdk, findJavaExecutable, majorFromJava, validNode} from '../../scripts/phase333-android-readiness.mjs';

test('Phase333: original Android source structure passes all 12 checks',()=>{
  const results=inspectAndroidSource(ROOT);
  assert.equal(results.length,12);
  assert.deepEqual(results.filter(x=>!x.ok),[]);
});
test('Phase333: source check requires no installed npm packages or Android SDK',()=>{
  const results=inspectAndroidSource(ROOT);
  assert.equal(results.find(x=>x.id==='npm_lock_consistency')?.ok,true);
  assert.equal(results.find(x=>x.id==='native_plugins')?.ok,true);
});
test('Phase333: Node.js 24.12.0+ threshold is strict',()=>{
  for(const v of ['22.16.0','24.11.99','24.12','invalid']) assert.equal(validNode(v),false);
  for(const v of ['24.12.0','24.13.0','25.0.0','26.0.0']) assert.equal(validNode(v),true);
});
test('Phase333: Java 21 version parsing supports BellSoft OpenJDK output',()=>{
  assert.equal(majorFromJava('openjdk version "21.0.12.1" 2026-08-18'),21);
  assert.equal(majorFromJava('java version "17.0.13"'),17);
  assert.equal(majorFromJava('java version "1.8.0_441"'),8);
  assert.equal(majorFromJava('unavailable'),null);
});
test('Phase333: SDK API36 and build-tools36 are both mandatory',()=>{
  const root=mkdtempSync(join(tmpdir(),'jgb-phase333-sdk-'));
  try{
    const sdk=join(root,'Sdk');
    mkdirSync(join(sdk,'platforms','android-36'),{recursive:true});
    writeFileSync(join(sdk,'platforms','android-36','android.jar'),'fake test fixture');
    assert.equal(findSdk({ANDROID_HOME:sdk},'linux',root),sdk);
    let r=inspectAndroidEnvironment({env:{ANDROID_HOME:sdk}, platform:'linux', nodeVersion:'24.12.0', root,javaOutput:'openjdk version "21.0.12"'});
    assert.equal(r.find(x=>x.id==='sdk_api36').ok,true);
    assert.equal(r.find(x=>x.id==='sdk_buildtools36').ok,false);
    mkdirSync(join(sdk,'build-tools','36.0.0'),{recursive:true});
    r=inspectAndroidEnvironment({env:{ANDROID_HOME:sdk}, platform:'linux', nodeVersion:'24.12.0', root,javaOutput:'openjdk version "21.0.12"'});
    assert.equal(r.every(x=>x.ok),true);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('Phase333: Windows Android Studio embedded JBR is accepted when JAVA_HOME is absent',()=>{
  const dir=mkdtempSync(join(tmpdir(),'jgb-phase333-jbr-'));
  try {
    const java=join(dir,'Android','Android Studio','jbr','bin','java.exe');
    mkdirSync(join(dir,'Android','Android Studio','jbr','bin'),{recursive:true});
    writeFileSync(java,'dummy');
    assert.equal(findJavaExecutable({ProgramFiles:dir},'win32'),java);
    assert.equal(findJavaExecutable({JAVA_HOME:join(dir,'myjdk'),ProgramFiles:dir},'win32'),join(dir,'myjdk','bin','java.exe'));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('Phase333: Java 17 is rejected because native Java source targets 21',()=>{
  const r=inspectAndroidEnvironment({env:{},platform:'linux',nodeVersion:'24.12.0', javaOutput:'openjdk version "17.0.12"'});
  assert.equal(r.find(x=>x.id==='java_21')?.ok,false);
});
test('Phase333: native application package and namespace remain unchanged',()=>{
  const result=inspectAndroidSource(ROOT);
  assert.equal(result.find(x=>x.id==='android_application_id')?.ok,true);
});
test('Phase333: native PDF and compass registrations remain present',()=>{
  const result=inspectAndroidSource(ROOT);
  assert.equal(result.find(x=>x.id==='native_plugins')?.ok,true);
});
test('Phase333: Android 36, Gradle and Java 21 compatibility remain aligned',()=>{
  const result=inspectAndroidSource(ROOT);
  for(const id of ['sdk_api_versions','gradle_compatibility','java_source_target','gradle_wrapper_archive']) {
    assert.equal(result.find(x=>x.id===id)?.ok,true,id);
  }
});
test('Phase333: release ZIP intentionally produces web assets from npm build, not stale WebView files',()=>{
  const result=inspectAndroidSource(ROOT);
  const row=result.find(x=>x.id==='web_assets_build_required');
  assert.equal(row.ok,true);
});
