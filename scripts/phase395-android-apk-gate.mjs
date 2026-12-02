/** Phase395: fail-closed Android Debug APK provenance and device-readiness gate.
 * Never generates release signing material, installs an app, clears app data,
 * captures screen content, or marks an unexecuted APK/device test as PASS.
 */
import { existsSync, readFileSync, statSync, mkdirSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectAndroidSource, inspectAndroidEnvironment, findSdk } from './phase333-android-readiness.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE = 'in.jyotishacharyaganeshbahuguna.app';
const REPORT = 'validation/PHASE395_ANDROID_APK_EVIDENCE.json';
const APK_PATH = 'android/app/build/outputs/apk/debug/app-debug.apk';
const IS_WINDOWS = process.platform === 'win32';

function sha256File(path) { return createHash('sha256').update(readFileSync(path)).digest('hex'); }
function safeInfo(path) { try { return existsSync(path) && statSync(path).isFile() && statSync(path).size > 0; } catch { return false; } }
export function sourceVersions(root = ROOT) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const gradle = readFileSync(join(root, 'android/app/build.gradle'), 'utf8');
  const nativeName = gradle.match(/\bversionName\s+["']([^"']+)["']/)?.[1] ?? null;
  const code = Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]);
  const appId = gradle.match(/\bapplicationId\s+["']([^"']+)["']/)?.[1] ?? null;
  return { packageVersion: pkg.version, nativeName, code: Number.isSafeInteger(code) ? code : null, appId,
    ok: pkg.version === nativeName && code > 0 && appId === PACKAGE };
}

/** A source ZIP legitimately has no generated web output; do not call it a valid APK. */
export function inspectSyncedAssets(root = ROOT) {
  const pairs = [
    ['index.html', 'dist/index.html', 'android/app/src/main/assets/public/index.html'],
    ['sw.js', 'dist/sw.js', 'android/app/src/main/assets/public/sw.js'],
  ];
  const files = pairs.map(([label, web, native]) => {
    const source = join(root, web), copy = join(root, native);
    const present = safeInfo(source) && safeInfo(copy);
    return { label, status: present && sha256File(source) === sha256File(copy) ? 'PASS' : 'BLOCKED',
      detail: !present ? 'Web/Android generated asset missing' : sha256File(source) === sha256File(copy) ? 'Byte-identical web + Android asset' : 'Stale Capacitor assets: file digests disagree' };
  });
  const config = safeInfo(join(root, 'android/app/src/main/assets/capacitor.config.json'));
  const plugins = safeInfo(join(root, 'android/app/src/main/assets/capacitor.plugins.json'));
  files.push({label:'native_capacitor_config',status:config && plugins ? 'PASS':'BLOCKED',detail:config&&plugins?'Native Capacitor generated configuration found':'Capacitor configuration missing'});
  return {ok:files.every(e=>e.status==='PASS'),files};
}

export function parseAaptBadging(output) {
  const m = String(output).match(/^package:\s+name='([^']+)'\s+versionCode='(\d+)'\s+versionName='([^']+)'/m);
  if (!m) return null;
  const min = String(output).match(/^sdkVersion:'(\d+)'/m);
  const target = String(output).match(/^targetSdkVersion:'(\d+)'/m);
  return {appId:m[1],code:Number(m[2]),version:m[3],minSdk:min?Number(min[1]):null,targetSdk:target?Number(target[1]):null};
}

export function inspectApkMetadata({badging, entriesText, signingOutput, signatureExitCode, version, apkBytes, apkSignature}) {
  const actual = parseAaptBadging(badging);
  const entries = String(entriesText).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const unique = new Set(entries);
  const required = ['AndroidManifest.xml','classes.dex','assets/public/index.html','assets/public/sw.js','assets/capacitor.config.json'];
  const missing = required.filter(x => !unique.has(x));
  const unsafe = entries.filter(x => x.startsWith('/') || x.includes('\\') || x.split('/').includes('..'));
  const checks = {
    file_nonempty: Number.isFinite(apkBytes) && apkBytes > 1024 && apkSignature === '504b',
    package_version: Boolean(actual) && version.ok && actual.appId === version.appId && actual.version === version.packageVersion && actual.code === version.code,
    apk_sdk: Boolean(actual) && actual.minSdk === 24 && actual.targetSdk === 36,
    bundled_assets: missing.length === 0,
    entries_unique_and_safe: entries.length > 0 && entries.length === unique.size && unsafe.length === 0,
    signature_verified: signatureExitCode === 0 && /Verified using v[23] scheme[^\n]*:\s*true/i.test(String(signingOutput)),
  };
  return { ok: Object.values(checks).every(Boolean), checks, apkMetadata:actual, missingEntries:missing,
    duplicateCount:entries.length-unique.size, unsafeEntries:unsafe,
    signerFingerprint: String(signingOutput).match(/Signer #1 certificate SHA-256 digest:\s*([\da-f]+)/i)?.[1] ?? null };
}

export function findBuildTool(sdk, tool, platform = process.platform) {
  if (!sdk) return null;
  const list = join(sdk, 'build-tools');
  if (!existsSync(list)) return null;
  const versions = readdirSync(list, {withFileTypes:true}).filter(x => x.isDirectory() && /^36(?:\.|$)/.test(x.name))
    .map(x=>x.name).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
  for (const version of versions) {
    const extension = platform === 'win32' ? (tool === 'apksigner' ? '.bat' : '.exe') : '';
    const candidate = join(list,version,tool+extension);
    if (safeInfo(candidate)) return candidate;
  }
  return null;
}

export function parseAdbDevices(output) {
  return String(output).split(/\r?\n/).filter(line=>line && !/^List of devices attached|^\*/.test(line))
    .map(line=>{ const m=line.match(/^([^\s]+)\s+(device|offline|unauthorized)(?:\s|$)/);return m?{serial:m[1],state:m[2]}:null; }).filter(Boolean);
}

export function stageRunner(stages, {runner=spawnSync, root=ROOT, env=process.env}={}) {
  let halted=false; const results={};
  for (const stage of stages) {
    if (halted) {results[stage.id]={status:'NOT_RUN'};continue;}
    const call = runner(stage.command, stage.args, {cwd:stage.cwd ?? root,env,encoding:'utf8',shell:IS_WINDOWS,timeout:stage.timeoutMs ?? 50*60*1000,maxBuffer:20*1024*1024});
    const status = call.error || call.status !== 0 ? 'FAIL':'PASS';
    results[stage.id] = {status,exitCode:call.status ?? null,error:call.error?.message ?? null};
    const logDir=join(root,'validation'); mkdirSync(logDir,{recursive:true});
    writeFileSync(join(logDir,`PHASE395_${stage.id}.log`),String(call.stdout??'')+'\n'+String(call.stderr??''));
    if (status==='FAIL') halted=true;
  }
  return results;
}

function exec(cmd,args, {cwd=ROOT}={}) {return spawnSync(cmd,args,{cwd,encoding:'utf8',timeout:30*1000,maxBuffer:4*1024*1024,shell:IS_WINDOWS});}

export function auditExistingApk(root=ROOT,sdk=findSdk(process.env,process.platform,root), {runner=exec}={}) {
  const apk=join(root,APK_PATH), aapt=findBuildTool(sdk,'aapt'), signer=findBuildTool(sdk,'apksigner');
  const toolInfo={aapt:Boolean(aapt),apksigner:Boolean(signer),sdk:Boolean(sdk)};
  if(!safeInfo(apk)||!aapt||!signer) return {status:'BLOCKED',path:APK_PATH,tools:toolInfo,
    reasons:[!safeInfo(apk)?'app-debug.apk not generated':null,!aapt?'aapt 36.x missing':null,!signer?'apksigner 36.x missing':null].filter(Boolean)};
  const badging=runner(aapt,['dump','badging',apk]);
  const contents=runner(aapt,['list',apk]);
  const signature=runner(signer,['verify','--verbose','--print-certs',apk]);
  const bytes=readFileSync(apk);
  const result=inspectApkMetadata({badging:badging.stdout,entriesText:contents.stdout,signingOutput:signature.stdout+'\n'+signature.stderr,
    signatureExitCode:signature.status,version:sourceVersions(root),apkBytes:bytes.length,apkSignature:bytes.subarray(0,2).toString('hex')});
  return {status:badging.status===0 && contents.status===0 && result.ok?'PASS':'FAIL',
    path:APK_PATH,sha256:createHash('sha256').update(bytes).digest('hex'),checks:result.checks,
    metadata:result.apkMetadata,missingEntries:result.missingEntries,
    duplicateCount:result.duplicateCount,unsafeEntries:result.unsafeEntries,signerFingerprint:result.signerFingerprint,
    commandExitCodes:{aaptBadging:badging.status,aaptList:contents.status,apksignerVerify:signature.status},
    type:'DEBUG APK ONLY; not a release-signed APK'};
}

function deviceReadOnlyCheck(root=ROOT,sdk=findSdk(process.env,process.platform,root)) {
  const adb = sdk? join(sdk,'platform-tools',IS_WINDOWS?'adb.exe':'adb'): 'adb';
  const result=exec(adb,['devices','-l']);
  if(result.error || result.status!==0) return {status:'BLOCKED',reason:'adb tool unavailable or failed; no connected-device test was run'};
  const devices=parseAdbDevices(result.stdout);
  const online=devices.filter(d=>d.state==='device');
  if(online.length!==1 || devices.length!==1) return {status:'BLOCKED',reason:'Exactly one authorized Android device required',deviceCount:devices.length,authorized:online.length};
  const sdkInfo=exec(adb,['-s',online[0].serial,'shell','getprop','ro.build.version.sdk']);
  const packageInfo=exec(adb,['-s',online[0].serial,'shell','pm','path',PACKAGE]);
  return {status:sdkInfo.status===0?'DEVICE_CONNECTED':'BLOCKED',androidApi: Number(String(sdkInfo.stdout).trim())||null,
    packageInstalled:packageInfo.status===0 && /package:/.test(packageInfo.stdout),
    note:'Read-only connectivity check; installation, UI, WebView, and PDF have NOT been tested'};
}

function emit(report) {
  mkdirSync(join(ROOT,'validation'),{recursive:true});
  const output=join(ROOT,REPORT);
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(`Phase395: ${report.result}; evidence ${REPORT}`);
  return report.result==='PASS' ? 0:1;
}

function main() {
  const mode=process.argv[2]??'--probe';
  if(!['--probe','--run','--verify-apk','--device-check'].includes(mode)) {
    console.error('Usage: node scripts/phase395-android-apk-gate.mjs [--probe | --run | --verify-apk | --device-check]');return 2;
  }
  const src=inspectAndroidSource(ROOT);
  const environment=inspectAndroidEnvironment({root:ROOT});
  const versions=sourceVersions(ROOT);
  const synced=inspectSyncedAssets(ROOT);
  const sourceOk=src.every(x=>x.ok) && versions.ok;
  const report={phase:395,mode,timestamp:new Date().toISOString(),versions,
    sourceChecks:src,environmentChecks:environment,syncedAssets:synced,
    apkAudit:{status:'NOT_RUN'},deviceTest:{status:'NOT_RUN'},stages:{},result:'BLOCKED'};
  if(mode==='--probe') {
    report.apkAudit=auditExistingApk();
    report.result=sourceOk && environment.every(x=>x.ok) && synced.ok && report.apkAudit.status==='PASS' ? 'PASS':'BLOCKED';
  } else if (mode==='--verify-apk') {
    report.apkAudit=auditExistingApk();
    report.result=sourceOk && synced.ok && report.apkAudit.status==='PASS'?'PASS': 'BLOCKED';
  } else if (mode==='--device-check') {
    report.deviceTest=deviceReadOnlyCheck();
    // A connected device is not proof that any test was run.
    report.result='BLOCKED';
  } else {
    const ready=sourceOk && environment.every(x=>x.ok);
    const npm=IS_WINDOWS?'npm.cmd':'npm';
    const gradle=IS_WINDOWS?'gradlew.bat':'sh';
    const plan=[
      {id:'phase394_web_build',command:npm,args:['run','verify:phase394:full']},
      {id:'capacitor_sync',command:npm,args:['run','android:sync']},
      {id:'gradle_debug_apk',command:gradle,args:IS_WINDOWS?[':app:assembleDebug','--no-daemon']:['./gradlew',':app:assembleDebug','--no-daemon'],cwd:join(ROOT,'android')},
    ];
    if(ready) {
      report.stages=stageRunner(plan);
      const complete=plan.every(step=>report.stages[step.id].status==='PASS');
      report.syncedAssets=inspectSyncedAssets(ROOT);
      if(complete && report.syncedAssets.ok) report.apkAudit=auditExistingApk();
      else report.apkAudit={status:'NOT_RUN',reason:'Gradle or assets verification did not pass'};
      report.result=complete && report.syncedAssets.ok && report.apkAudit.status==='PASS'?'PASS':'FAIL';
      if(report.result==='PASS') {
        const srcApk=join(ROOT,APK_PATH);
        const outputDir=join(ROOT,'APK_READY');mkdirSync(outputDir,{recursive:true});
        copyFileSync(srcApk,join(outputDir,'Jyotishacharya_Ganesh_Bahuguna_Phase395_Debug.apk'));
      }
    } else {
      for(const stage of plan) report.stages[stage.id]={status:'NOT_RUN'};
      report.result='BLOCKED';
    }
  }
  return emit(report);
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {process.exitCode=main();}
  catch(error){console.error('Phase395 fail-closed:',error.message);process.exitCode=1;}
}
