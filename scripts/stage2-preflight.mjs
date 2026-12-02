/** Offline, read-only build prerequisites audit for JGB master register.
 * This does NOT install packages, call the internet, create an APK or pretend
 * that real astronomical outputs have been independently compared.
 */
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const defaultRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dependencyNames=['astronomy-engine','tsx','vite','typescript','@capacitor/cli','@capacitor/android','react','react-dom'];

export function compareNodeVersions(found,minimum='24.12.0') {
  const pattern=/^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;
  const a=String(found).match(pattern), b=String(minimum).match(pattern);
  if(!a||!b)return false;
  for(let i=1;i<=3;i++){
    const left=Number(a[i]),right=Number(b[i]);
    if(left!==right)return left>right;
  }
  return !String(found).includes('-');
}
export function lockfileStatus(pkg,lock){
  const problems=[];
  if(pkg?.version!==lock?.version||pkg?.version!==lock?.packages?.['']?.version)
    problems.push('package.json and package-lock.json root versions differ');
  for(const section of ['dependencies','devDependencies']){
    for(const [name,range] of Object.entries(pkg?.[section]??{})){
      if(lock?.packages?.['']?.[section]?.[name]!==range)
        problems.push(`lockfile root declaration differs: ${name}`);
      if(!lock?.packages?.[`node_modules/${name}`]?.version)
        problems.push(`lockfile package entry missing: ${name}`);
    }
  }
  return {ok:problems.length===0,problems};
}
export function detectPreflight({root=defaultRoot,env=process.env,nodeVersion=process.versions.node,
 exists=existsSync, read=readFileSync, list=readdirSync, run=spawnSync}={}){
  const records=[];
  const add=(id,ok,label,detail)=>records.push({id,status:ok?'PASS':'BLOCKED',label,detail});
  let pkg,lock;
  try{pkg=JSON.parse(read(join(root,'package.json'),'utf8'));lock=JSON.parse(read(join(root,'package-lock.json'),'utf8'));}
  catch(err){add('JGB-001',false,'package and lockfile',`Cannot read lock metadata: ${err.message}`);}
  const needed=String(pkg?.engines?.node??'>=24.12.0').replace(/^>=/,'');
  add('JGB-002',compareNodeVersions(nodeVersion,needed),'Node version',
      `Detected ${nodeVersion}; required >=${needed}`);
  if(pkg&&lock){
    const result=lockfileStatus(pkg,lock);
    add('JGB-001',result.ok,'Dependency lock integrity',result.ok?'Direct dependencies and versions are recorded consistently':result.problems.join('; '));
  }
  const missing=dependencyNames.filter(name=>!exists(join(root,'node_modules',name,'package.json')));
  add('JGB-001',missing.length===0,'Installed npm dependencies',missing.length?`Run npm ci (network/cache required): ${missing.join(', ')}`:'Required runtime/build dependencies present');
  const javaExe=env.JAVA_HOME?join(env.JAVA_HOME,'bin',process.platform==='win32'?'java.exe':'java'):'java';
  const java=run(javaExe,['-version'],{encoding:'utf8',timeout:5000});
  const javaText=String(java.stdout??'')+'\n'+String(java.stderr??'');
  const majorMatch=javaText.match(/version\s+"(?:1\.)?(\d+)/);
  const major=majorMatch?Number(majorMatch[1]):NaN;
  add('JGB-005',java.status===0&&major>=17,'Java JDK',`Detected ${Number.isFinite(major)?major:'unknown'}; required >=17`);
  const sdkPaths=[env.ANDROID_HOME,env.ANDROID_SDK_ROOT];
  if(env.HOME)sdkPaths.push(join(env.HOME,'Android','Sdk'));
  if(env.LOCALAPPDATA)sdkPaths.push(join(env.LOCALAPPDATA,'Android','Sdk'));
  const localProperties=join(root,'android','local.properties');
  if(exists(localProperties)){
    const prop=read(localProperties,'utf8').split(/\r?\n/).find(s=>/^\s*sdk\.dir\s*=/.test(s));
    if(prop)sdkPaths.unshift(prop.replace(/^\s*sdk\.dir\s*=/,'').trim().replace(/\\:/g,':').replace(/\\\\/g,'\\'));
  }
  const sdk=sdkPaths.filter(Boolean).find(p=>exists(join(p,'platforms','android-36','android.jar')));
  add('JGB-005',Boolean(sdk),'Android SDK API 36',sdk?`Detected ${sdk}`:'SDK platform android-36/android.jar not found');
  const tools=sdk&&exists(join(sdk,'build-tools'))?list(join(sdk,'build-tools')):[];
  add('JGB-005',tools.length>0,'Android SDK build tools',tools.length?`Installed: ${tools.join(', ')}`:'Build tools not found');
  const wrapper=exists(join(root,'android','gradle','wrapper','gradle-wrapper.jar'))&&
                exists(join(root,'android',process.platform==='win32'?'gradlew.bat':'gradlew'));
  add('JGB-005',wrapper,'Gradle wrapper','Wrapper scripts and JAR '+(wrapper?'present':'missing'));
  records.push({id:'JGB-003',status:'NOT_RUN',label:'TypeScript semantic typecheck',detail:'Run npm run lint after npm ci; package presence is not typecheck evidence'});
  records.push({id:'JGB-004',status:'NOT_RUN',label:'React production build',detail:'Run npm run build after npm ci and lint; package presence is not a build result'});
  const reference=join(root,'validation','STAGE2_SWISS_132_OFFLINE_REFERENCE.json');
  let count=0;
  try{const data=JSON.parse(read(reference,'utf8'));count=data.samples?.length??0;}
  catch{/* no valid baseline */}
  add('JGB-031',count===132,'Independent Swiss fixture',`Found ${count}/132 synthetic charts; this does not compare app outputs`);
  const actual=exists(join(root,'validation','STAGE2_APP_132_ACTUAL_OUTPUT.json'));
  records.push({id:'JGB-031',status:'NOT_RUN',label:'Actual app-Swiss comparison',detail:actual?'App export file exists; run comparator and independently review result':'Actual production export not run; execute npm run verify:stage2-app-swiss after npm ci'});
  const passIds=ids=>records.filter(r=>ids.includes(r.id)&&r.status!=='NOT_RUN').every(r=>r.status==='PASS');
  const readyForSwissExport=passIds(['JGB-001','JGB-002','JGB-031']);
  const readyForAndroidBuild=readyForSwissExport&&passIds(['JGB-005']);
  return {format:'jgb-stage2-prerequisites-v1',readOnly:true,appSwissComparisonPassed:false,
    nodeVersion,referenceChartCount:count,readyForSwissExport,readyForAndroidBuild,ready:readyForAndroidBuild,records};
}

const isEntry=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isEntry){
 const status=detectPreflight();
 if(process.argv.includes('--json'))console.log(JSON.stringify(status,null,2));
 else{
  console.log('JGB Stage 2 prerequisites (read-only; NOT an APK/Swiss app comparison)');
  for(const rec of status.records)console.log(`[${rec.status}] ${rec.id} ${rec.label}: ${rec.detail}`);
  console.log('Ready for all prerequisites:',status.ready?'YES':'NO');
 }
 if(!status.ready)process.exitCode=1;
}
