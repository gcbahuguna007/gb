/** Safe Android debug APK preparation for source ZIPs without node_modules/dist. */
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,copyFileSync,readFileSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {compareNodeVersions} from './stage2-preflight.mjs';

const projectRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const androidDir=join(projectRoot,'android');
const isWindows=process.platform==='win32';

export function parseJavaMajor(versionText){
  const match=String(versionText).match(/version\s+"(?:1\.)?(\d+)/);
  return match?Number(match[1]):null;
}

export function sdkCandidates(env=process.env,platform=process.platform){
  const values=[env.ANDROID_HOME,env.ANDROID_SDK_ROOT];
  if(platform==='win32'&&env.LOCALAPPDATA)
    values.push(join(env.LOCALAPPDATA,'Android','Sdk'));
  if(platform==='darwin'&&env.HOME)
    values.push(join(env.HOME,'Library','Android','sdk'));
  if(platform==='linux'&&env.HOME)
    values.push(join(env.HOME,'Android','Sdk'));
  return [...new Set(values.filter(Boolean))];
}

export function parseSdkDirProperty(contents){
  const line=String(contents).split(/\r?\n/).find(s=>/^\s*sdk\.dir\s*=/.test(s));
  if(!line)return null;
  const raw=line.replace(/^\s*sdk\.dir\s*=/,'').trim();
  return raw.replace(/\\:/g,':').replace(/\\\\/g,'\\')||null;
}

function configureAndroidSdk(env){
  const properties=join(androidDir,'local.properties');
  const local=existsSync(properties)?parseSdkDirProperty(readFileSync(properties,'utf8')):null;
  const found=[local,...sdkCandidates(env)].filter(Boolean).find(path=>
    existsSync(join(path,'platforms','android-36','android.jar')));
  if(found){env.ANDROID_HOME=found;return {ok:true,message:`Android SDK API 36: ${found}`};}
  return {ok:false,message:'Android SDK API 36 नहीं मिला। Android Studio > Tools > SDK Manager में Android API 36, SDK Build-Tools 36.x और Platform-Tools इंस्टॉल करें। SDK अलग स्थान पर हो तो ANDROID_HOME सेट करें।'};
}

function configureJava(env){
  if(isWindows&&!env.JAVA_HOME){
    const locations=[env.ProgramFiles,env['ProgramFiles(x86)']].filter(Boolean)
      .map(dir=>join(dir,'Android','Android Studio','jbr'));
    const bundled=locations.find(dir=>existsSync(join(dir,'bin','java.exe')));
    if(bundled){env.JAVA_HOME=bundled;env.PATH=join(bundled,'bin')+';'+(env.PATH??'');}
  }
  const executable=env.JAVA_HOME?
    join(env.JAVA_HOME,'bin',isWindows?'java.exe':'java'):'java';
  const r=spawnSync(executable,['-version'],{encoding:'utf8',env,timeout:10000});
  const version=parseJavaMajor((r.stderr??'')+'\n'+(r.stdout??''));
  return version===21&&r.status===0?
    {ok:true,message:`Java JDK ${version} मिला (Gradle 8.14.3 के लिए JDK 21 चुना गया)।`}:
    {ok:false,message:'इस JGB Gradle 8.14.3 बिल्ड में JDK 21 का चयन करें (Java 27 नहीं)। JAVA_HOME को JDK 21 पर सेट करें, या Android Studio के JBR 21 का उपयोग करें।'};
}

export function requiredProjectFiles(root=projectRoot){
  return [
    'package.json','package-lock.json','capacitor.config.ts',
    'android/settings.gradle','android/build.gradle','android/gradle.properties',
    'android/variables.gradle','android/capacitor.settings.gradle',
    'android/capacitor-cordova-android-plugins/build.gradle',
    'android/gradle/wrapper/gradle-wrapper.jar',
    'android/gradle/wrapper/gradle-wrapper.properties',
    'android/gradlew','android/gradlew.bat',
    'android/app/build.gradle','android/app/capacitor.build.gradle',
    'android/app/src/main/AndroidManifest.xml'
  ].filter(name=>!existsSync(join(root,name)));
}

function run(label,executable,args,cwd=projectRoot,env=process.env){
  console.log(`\n========== ${label} ==========`);
  const r=spawnSync(executable,args,{
    cwd,env,stdio:'inherit',shell:isWindows,windowsHide:false
  });
  if(r.error)throw new Error(label+': '+r.error.message);
  if(r.status!==0)throw new Error(`${label} असफल (exit ${r.status??'unknown'})। ऊपर दिखी त्रुटि ठीक करें।`);
}

/** Verify the complete entry page and service worker match the current web build.
 * Especially important with --assemble-only, where npm build/cap copy are skipped. */
export function inspectSyncedAssetPairs(root=projectRoot) {
  const pairs=[
    ['index.html','dist/index.html','android/app/src/main/assets/public/index.html'],
    ['sw.js','dist/sw.js','android/app/src/main/assets/public/sw.js']
  ];
  return pairs.map(([name,web,native])=>{
    const a=join(root,web),b=join(root,native);
    const exists=existsSync(a)&&existsSync(b)&&statSync(a).size>0&&statSync(b).size>0;
    const same=exists&&createHash('sha256').update(readFileSync(a)).digest('hex')===createHash('sha256').update(readFileSync(b)).digest('hex');
    return {name,ok:Boolean(same),problem:exists?(same?null:'Web and Android hashes differ'):'Required build/sync asset missing'};
  });
}

async function main(){
  const checkOnly=process.argv.includes('--check');
  const assembleOnly=process.argv.includes('--assemble-only');
  const env={...process.env};
  const missing=requiredProjectFiles();
  const nodeOk=compareNodeVersions(process.versions.node,'24.12.0');
  const node={ok:nodeOk,message:nodeOk?
    `Node.js ${process.versions.node} मिला।`:'Node.js 24.12.0 या नया संस्करण इंस्टॉल करें।'};
  const java=configureJava(env),sdk=configureAndroidSdk(env);
  const records=[node,java,sdk,{
    ok:missing.length===0,
    message:missing.length?`प्रोजेक्ट फ़ाइलें नहीं मिलीं: ${missing.join(', ')}`:'Gradle Wrapper, Capacitor और मूल स्रोत उपलब्ध।'
  }];
  console.log('ज्योतिषाचार्य गणेश बहुगुणा · Android तैयारी-जाँच');
  for(const item of records)console.log((item.ok?'[OK] ':'[NEED] ')+item.message);
  if(records.some(item=>!item.ok)){
    console.error('Android Studio/SDK और Node की आवश्यकता पहले पूरी करें।');
    process.exitCode=1;return;
  }
  if(checkOnly){
    console.log('सभी स्थानीय SDK/स्रोत आवश्यकताएँ मौजूद। Web assets build/sync के बाद जाँची जाएँगी।');
    return;
  }

  const npm=isWindows?'npm.cmd':'npm';
  const gradle=isWindows?'gradlew.bat':'./gradlew';
  if(!assembleOnly){
    run('1/5 · Dependencies',npm,['ci'],projectRoot,env);
    run('2/5 · React production build',npm,['run','build'],projectRoot,env);
    run('3/5 · Capacitor Android assets',npm,['run','android:sync'],projectRoot,env);
  }
  // This is a GENERATED file, not a source prerequisite. Its absence before
  // npm build + Capacitor copy is normal. Never assemble stale/missing assets.
  const syncedIndex=join(androidDir,'app','src','main','assets','public','index.html');
  if(!existsSync(syncedIndex)||statSync(syncedIndex).size===0)
    throw new Error('Android WebView index.html नहीं मिली; पहले npm run build और npm run android:sync चलाएँ।');
  const assetResults=inspectSyncedAssetPairs();
  if(assetResults.some(item=>!item.ok))
    throw new Error('Android में पुराने/अधूरे Web assets हैं: '+assetResults.filter(item=>!item.ok).map(item=>item.name+' ('+item.problem+')').join(', '));
  run('4/5 · स्रोत और Android byte-level verification',npm,
    ['run','verify:release-phase183'],projectRoot,env);
  run('5/5 · Android debug APK',gradle,[':app:assembleDebug','--no-daemon'],androidDir,env);

  const built=join(androidDir,'app','build','outputs','apk','debug','app-debug.apk');
  if(!existsSync(built)||statSync(built).size===0)
    throw new Error('Gradle सफल हुआ लेकिन app-debug.apk नहीं मिली। Build Output जाँचें।');
  const deliver=join(projectRoot,'APK_READY');
  mkdirSync(deliver,{recursive:true});
  const target=join(deliver,'Jyotishacharya_Ganesh_Bahuguna_Debug.apk');
  copyFileSync(built,target);
  console.log('\nSUCCESS: '+target);
  console.log('यह debug APK परीक्षण के लिए है। सार्वजनिक वितरण के लिए अपनी release signing key से Signed APK/AAB बनाना होगा।');
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(error=>{
    console.error('Android APK Build Error:',error instanceof Error?error.message:error);
    process.exitCode=1;
  });
}
