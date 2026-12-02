/**
 * Phase333: dependency-free Android source and Windows build-prerequisite audit.
 * This script never modifies astrology calculations, UI, app data, or Android SDK.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (root, name) => readFileSync(join(root, name), 'utf8');
const exists = (root, name) => existsSync(join(root, name));
const check = (id, ok, detail) => ({id, ok: Boolean(ok), detail});

export function majorFromJava(text) {
  const match = /(?:openjdk\s+)?version\s+"(?:1\.)?(\d+)(?:[.\-"])/i.exec(String(text));
  return match ? Number(match[1]) : null;
}
export function validNode(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version));
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major > 24 || (major === 24 && (minor > 12 || (minor === 12 && patch >= 0)));
}
export function findSdk(env = process.env, platform = process.platform, root = ROOT) {
  let local = '';
  const path = join(root, 'android', 'local.properties');
  if (existsSync(path)) {
    const line = readFileSync(path, 'utf8').split(/\r?\n/).find(x => /^\s*sdk\.dir\s*=/.test(x));
    if (line) local = line.replace(/^\s*sdk\.dir\s*=/, '').trim().replace(/\\:/g, ':').replace(/\\\\/g, '\\');
  }
  const candidates = [local, env.ANDROID_HOME, env.ANDROID_SDK_ROOT];
  if (platform === 'win32' && env.LOCALAPPDATA) candidates.push(join(env.LOCALAPPDATA, 'Android', 'Sdk'));
  if (platform === 'darwin' && env.HOME) candidates.push(join(env.HOME, 'Library', 'Android', 'sdk'));
  if (platform === 'linux' && env.HOME) candidates.push(join(env.HOME, 'Android', 'Sdk'));
  return [...new Set(candidates.filter(Boolean))].find(sdk => existsSync(join(sdk, 'platforms', 'android-36', 'android.jar'))) || null;
}

/** Structural checks: no npm packages, Android SDK, network, or Gradle needed. */
export function inspectAndroidSource(root = ROOT) {
  const results = [];
  const required = [
    'package.json', 'package-lock.json', '.nvmrc', 'capacitor.config.ts',
    'android/settings.gradle', 'android/build.gradle', 'android/variables.gradle',
    'android/capacitor.settings.gradle', 'android/gradle.properties',
    'android/gradlew', 'android/gradlew.bat',
    'android/gradle/wrapper/gradle-wrapper.jar', 'android/gradle/wrapper/gradle-wrapper.properties',
    'android/capacitor-cordova-android-plugins/build.gradle',
    'android/app/build.gradle', 'android/app/capacitor.build.gradle',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java',
    'android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java',
    'android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/VastuCompassSensorPlugin.java',
    'android/app/src/main/assets/capacitor.config.json',
    'android/app/src/main/assets/capacitor.plugins.json',
    'android/app/src/main/res/xml/file_paths.xml',
    'android/app/src/main/res/mipmap-hdpi/ic_launcher.png',
    'android/app/src/main/res/drawable-port-hdpi/splash.png',
    'scripts/android-apk-builder.mjs', 'scripts/prepare-phase294-all-fonts.mjs'
  ];
  const missing = required.filter(path => !exists(root, path));
  results.push(check('required_source_files', missing.length === 0, missing.length ? 'Missing: '+missing.join(', ') : `${required.length} project/native files present`));
  if (missing.length) return results;
  let packageJson, lock, nativeCfg;
  try {
    packageJson = JSON.parse(read(root, 'package.json'));
    lock = JSON.parse(read(root, 'package-lock.json'));
    nativeCfg = JSON.parse(read(root, 'android/app/src/main/assets/capacitor.config.json'));
    results.push(check('json_parsing', true, 'package, lock and Capacitor native config parse'));
  } catch (error) {
    return [...results, check('json_parsing', false, String(error))];
  }
  const rootLocked = lock.packages?.[''];
  const depsMatch = Boolean(rootLocked) && ['dependencies','devDependencies'].every(group => {
    const a=packageJson[group]||{}, b=rootLocked[group]||{};
    return JSON.stringify(Object.keys(a).sort().map(k=>[k,a[k]])) === JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));
  });
  results.push(check('npm_lock_consistency', lock.lockfileVersion === 3 && depsMatch, 'package-lock root dependencies match package.json for reproducible npm ci'));
  const capacitorId = /appId\s*:\s*['"]([^'"]+)['"]/.exec(read(root, 'capacitor.config.ts'))?.[1];
  const gradleId = /applicationId\s+["']([^"']+)["']/.exec(read(root, 'android/app/build.gradle'))?.[1];
  const androidNamespace = /namespace\s*=\s*["']([^"']+)["']/.exec(read(root, 'android/app/build.gradle'))?.[1];
  const idOk = capacitorId && capacitorId === nativeCfg.appId && capacitorId === gradleId && capacitorId === androidNamespace;
  results.push(check('android_application_id', idOk, 'Capacitor, native config, applicationId and namespace use the same package ID'));
  const varTxt = read(root, 'android/variables.gradle');
  const gradleTxt = read(root, 'android/build.gradle');
  const wrapperTxt = read(root, 'android/gradle/wrapper/gradle-wrapper.properties');
  const javaTxt = read(root, 'android/app/capacitor.build.gradle');
  results.push(check('sdk_api_versions', /minSdkVersion\s*=\s*24\b/.test(varTxt) && /compileSdkVersion\s*=\s*36\b/.test(varTxt) && /targetSdkVersion\s*=\s*36\b/.test(varTxt), 'Android API 24 minimum, API 36 compile/target'));
  results.push(check('gradle_compatibility', /com\.android\.tools\.build:gradle:8\.13\.0/.test(gradleTxt) && /gradle-8\.14\.3-(?:all|bin)\.zip/.test(wrapperTxt), 'AGP 8.13.0 with Gradle 8.14.3 wrapper'));
  results.push(check('java_source_target', /sourceCompatibility\s+JavaVersion\.VERSION_21/.test(javaTxt) && /targetCompatibility\s+JavaVersion\.VERSION_21/.test(javaTxt), 'Native Java source and target level 21'));
  const wrapper = readFileSync(join(root, 'android/gradle/wrapper/gradle-wrapper.jar'));
  results.push(check('gradle_wrapper_archive', wrapper.length > 20000 && wrapper[0]===0x50 && wrapper[1]===0x4b, 'Gradle wrapper JAR present and archive signature valid'));
  const manifest = read(root, 'android/app/src/main/AndroidManifest.xml');
  results.push(check('android_manifest', /android:exported="true"/.test(manifest) && /android:usesCleartextTraffic="false"/.test(manifest) && /android:allowBackup="false"/.test(manifest) && /android\.permission\.INTERNET/.test(manifest), 'Launcher, TLS-only network access, data backup restriction and internet permission'));
  const main = read(root, 'android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java');
  results.push(check('native_plugins', /registerPlugin\(NativePdfPrintPlugin\.class\)/.test(main) && /registerPlugin\(VastuCompassSensorPlugin\.class\)/.test(main), 'Native PDF and compass plugins remain registered'));
  const flags=read(root, '.nvmrc').trim();
  results.push(check('node_pinned', flags==='24.12.0' && packageJson.engines?.node === '>=24.12.0', 'Node.js release baseline pinned to 24.12.0+'));
  const assets = join(root, 'android/app/src/main/assets/public/index.html');
  results.push(check('web_assets_build_required', true, existsSync(assets) ? 'Synced web index exists; rebuild to guarantee freshness' : 'Web index not packaged by source: generated by npm run build && npm run android:sync'));
  return results;
}

/** Honor Android Studio's bundled JBR, just as the existing APK builder does. */
export function findJavaExecutable(env=process.env, platform=process.platform) {
  if (env.JAVA_HOME) return join(env.JAVA_HOME,'bin',platform==='win32'?'java.exe':'java');
  if (platform === 'win32') {
    const locations = [env.ProgramFiles,env['ProgramFiles(x86)']].filter(Boolean);
    for (const base of locations) {
      const java = join(base,'Android','Android Studio','jbr','bin','java.exe');
      if (existsSync(java)) return java;
    }
  }
  return 'java';
}

/** Environment audit intended for the target Windows build PC. */
export function inspectAndroidEnvironment({env=process.env, platform=process.platform, nodeVersion=process.versions.node, root=ROOT, javaOutput}={}) {
  const results = [check('node_24',validNode(nodeVersion),`Node.js ${nodeVersion}; require >=24.12.0`)];
  const executable = findJavaExecutable(env,platform);
  const java = javaOutput ?? spawnSync(executable, ['-version'], {encoding:'utf8', timeout:10000, env});
  const raw = typeof java === 'string' ? java : ((java.stderr || '')+'\n'+(java.stdout || ''));
  const major = majorFromJava(raw);
  results.push(check('java_21', major===21 && (typeof java==='string' || java.status===0), major ? `JDK ${major}; this Gradle 8.14.3 build is pinned to JDK 21 (set JAVA_HOME to JDK 21 if a newer unsupported Java is selected)` : 'JDK 21 unavailable')); 
  const sdk=findSdk(env,platform,root);
  results.push(check('sdk_api36', !!sdk, sdk ? `Android SDK API 36: ${sdk}` : 'Install Android Studio + SDK Platform Android API 36'));
  const tools=sdk && join(sdk,'build-tools');
  const toolsPresent=Boolean(tools && existsSync(tools) && readdirSync(tools,{withFileTypes:true}).some(e => e.isDirectory() && /^36(?:\.|$)/.test(e.name)));
  results.push(check('sdk_buildtools36', toolsPresent, toolsPresent ? 'Android SDK Build-Tools 36.x available' : 'Install Android SDK Build-Tools 36.x in SDK Manager'));
  return results;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const source = inspectAndroidSource();
  const environment = process.argv.includes('--environment') ? inspectAndroidEnvironment() : [];
  const report={phase:333,checkType:environment.length?'source+environment':'source',checks:[...source,...environment],ok:[...source,...environment].every(item=>item.ok)};
  if (process.argv.includes('--json')) console.log(JSON.stringify(report,null,2));
  else {
    console.log('JGB PHASE333 · ANDROID SOURCE AND BUILD READINESS');
    for(const item of report.checks) console.log(`${item.ok?'[OK]  ':'[FAIL]'} ${item.id}: ${item.detail}`);
    console.log(report.ok?'PASS: all requested checks':'NOT READY: resolve FAIL checks before building APK');
  }
  if (!report.ok) process.exitCode=1;
}
