import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  cleanupLegacyNativeOffline,shouldEnablePwaUpdates
} from '../engine/nativeOfflineCleanup.ts';
import {
  PWA_UPDATE_RELOAD_WINDOW_MS,claimPwaUpdateReload
} from '../engine/pwaUpdateGuard.ts';
import { isCriticalNativeBackupKey } from '../engine/capacitorBridge.ts';

const origin='https://app.jyotishacharyaganeshbahuguna.in';
const nativeRecovery=fs.readFileSync('android/app/src/main/assets/native-sw-recovery.js','utf8');

function nativeHarness(options:{foreignOnly?:boolean;failedUnregister?:boolean}={}){
  const calls:{unregister:number;removed:string[];reloads:number}={unregister:0,removed:[],reloads:0};
  const caches=['jyotish-offline-old','other-app-cache','jyotish-offline-previous'];
  const session=new Map<string,string>();
  const ownRegistration={
    scope:`${origin}/`,active:{scriptURL:`${origin}/sw.js`},waiting:null,installing:null,
    unregister:async()=>{calls.unregister++;return !options.failedUnregister;}
  };
  const foreignRegistration={
    scope:'https://other.example/',active:{scriptURL:'https://other.example/sw.js'},waiting:null,installing:null,
    unregister:async()=>{throw new Error('Other registration must never be touched');}
  };
  const window={
    location:{origin,href:`${origin}/`,replace:(_url:string)=>{calls.reloads++;}},
    sessionStorage:{getItem:(key:string)=>session.get(key)??null,setItem:(key:string,value:string)=>{session.set(key,value);}},
    caches:{keys:async()=>caches,delete:async(name:string)=>{calls.removed.push(name);return true;}}
  };
  const navigator={serviceWorker:{getRegistrations:async()=>options.foreignOnly?[foreignRegistration]:[ownRegistration,foreignRegistration]}};
  return {calls,run:async()=>await vm.runInNewContext(nativeRecovery,{window,navigator,URL}) as Promise<void>};
}

describe('Phase 72 — Android startup, update, and safe storage recovery',()=>{
  it('native APK recovers only its old /sw.js and app cache; retains everything else',async()=>{
    const mock=nativeHarness();
    await mock.run();
    assert.equal(mock.calls.unregister,1);
    assert.deepEqual(mock.calls.removed,['jyotish-offline-old','jyotish-offline-previous']);
    assert.equal(mock.calls.reloads,1);
    await mock.run();
    assert.equal(mock.calls.reloads,1,'must never enter a reload loop');
    assert.doesNotMatch(nativeRecovery,/localStorage\.(?:clear|removeItem)|indexedDB\.deleteDatabase|WebStorage/);
  });

  it('does not touch unrelated workers or caches',async()=>{
    const mock=nativeHarness({foreignOnly:true});
    await mock.run();
    assert.deepEqual(mock.calls,{unregister:0,removed:[],reloads:0});
  });

  it('if worker unregistration fails, caches and startup page remain intact',async()=>{
    const mock=nativeHarness({failedUnregister:true});
    await mock.run();
    assert.equal(mock.calls.unregister,1);
    assert.deepEqual(mock.calls.removed,[]);
    assert.equal(mock.calls.reloads,0);
  });

  it('existing in-app cleanup fails closed instead of erasing caches after registration error',async()=>{
    let deleted=0;
    const result=await cleanupLegacyNativeOffline(origin,
      {getRegistrations:async()=>{throw new Error('WebView worker API unavailable');}},
      {keys:async()=>['jyotish-offline-previous'],delete:async()=>{deleted++;return true;}});
    assert.equal(result.registrationCheckFailed,true);
    assert.equal(result.cachesDeleted,0);
    assert.equal(deleted,0);
  });

  it('PWA update guard allows first reload but blocks immediate reload loops',()=>{
    const records=new Map<string,string>();
    const storage={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);}};
    assert.equal(claimPwaUpdateReload(storage,100000),true);
    assert.equal(claimPwaUpdateReload(storage,100200),false);
    assert.equal(claimPwaUpdateReload(storage,100000+PWA_UPDATE_RELOAD_WINDOW_MS+1),true);
    assert.equal(shouldEnablePwaUpdates(true,true,true),false,'No web updates in APK');
    assert.equal(shouldEnablePwaUpdates(false,true,true),true,'PWA site can still update');
  });

  it('native backup includes Kundlis, profile index, legacy data, posters, but excludes transient sessions',()=>{
    for(const key of ['jyotish_kundlis_v2_guest_local','jyotish_user_123','jyotish_auth_cred_123',
      'jyotish_registered_users_index','jyotish_saved_kundlis','jyotish_posters_123',
      'jyotish_active_location_v2','jyotish_official_brand_logo']){
      assert.equal(isCriticalNativeBackupKey(key),true,key);
    }
    for(const key of ['jyotish_auth_session_v2','jyotish_active_session_user_id',
      'jyotish_auth_lifecycle_state','unrelated_storage_key']){
      assert.equal(isCriticalNativeBackupKey(key),false,key);
    }
  });

  it('native Java repair runs from the APK before relying on a cached React app',()=>{
    const java=fs.readFileSync('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java','utf8');
    assert.match(java,/registerPlugin\(VastuCompassSensorPlugin\.class\)/);
    assert.match(java,/getAssets\(\)\.open\("native-sw-recovery\.js"\)/);
    assert.match(java,/view\.evaluateJavascript\(recoveryScript, null\)/);
    assert.doesNotMatch(java,/WebStorage\.getInstance\(\)\.deleteAllData|\.clearCache\(true\)/);
    const entry=fs.readFileSync('src/main.tsx','utf8');
    assert.match(entry,/await Promise\.race\(\[/);
    assert.match(entry,/restoreCriticalStorageFromNativePreferences\(\{throwOnFailure:true\}\)/);
    assert.match(entry,/\.catch\(\(\)=>false\)/);
    assert.match(entry,/15000/);
    const app=fs.readFileSync('src/App.tsx','utf8');
    assert.match(app,/addEventListener\('jyotish_kundlis_updated', queueNativeBackup\)/);
  });

  it('APK versionCode advances and appId stays unchanged so updates preserve installed data',()=>{
    const gradle=fs.readFileSync('android/app/build.gradle','utf8');
    // Phase 79 increments the release; Phase 72's version remains the verified baseline.
    const code = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
    assert.ok(code >= 3, 'Android versionCode must not regress below the Phase 72 release');
    const name=gradle.match(/versionName "(\d+)\.(\d+)\.(\d+)"/);
    assert.ok(name,'Android semantic versionName is required');
    assert.equal(Number(name[1]),1);
    assert.ok(Number(name[2])>=2,'a later 1.x release must retain or advance its minor version');
    assert.match(gradle,/applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
    const manifest=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');
    assert.match(manifest,/android:allowBackup="false"/);
  });
});
