/**
 * Keep the web package, npm lockfile root and Android app version in sync.
 * --check : read-only release gate (also validates versionCode minimum).
 * --bump  : advance SemVer patch and Android versionCode exactly once.
 * Does not touch dependencies, native modules or unrelated source.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const pkgPath=join(root,'package.json');
const lockPath=join(root,'package-lock.json');
const gradlePath=join(root,'android/app/build.gradle');
const mode=process.argv[2]??'--check';
if (!['--check','--bump'].includes(mode) || process.argv.length>3) {
  throw new Error('Usage: node scripts/sync-app-version.mjs [--check|--bump]');
}
const pkgSource=readFileSync(pkgPath,'utf8');
const lockSource=readFileSync(lockPath,'utf8');
const gradleSource=readFileSync(gradlePath,'utf8');
const pkg=JSON.parse(pkgSource),lock=JSON.parse(lockSource);
const nativeName=gradleSource.match(/\bversionName\s+"([^"]+)"/g)??[];
const nativeCode=gradleSource.match(/\bversionCode\s+(\d+)/g)??[];
if (nativeName.length!==1||nativeCode.length!==1) throw new Error('Android versionCode/versionName unique declarations required.');
const versionName=nativeName[0].match(/"([^"]+)"/)[1];
const versionCode=Number(nativeCode[0].match(/(\d+)$/)[1]);
const semantic=/^(\d+)\.(\d+)\.(\d+)$/;
const match=semantic.exec(pkg.version);
if (!match || !Number.isSafeInteger(versionCode) || versionCode<1) throw new Error('Invalid app version.');
if (lock.version!==pkg.version||lock.packages?.['']?.version!==pkg.version||versionName!==pkg.version) {
  throw new Error(`Version mismatch: package=${pkg.version}, lock=${lock.version}, root=${lock.packages?.['']?.version}, android=${versionName}`);
}
if (mode==='--check') {
  console.log(`App version synced: ${pkg.version}, Android versionCode ${versionCode}`);
} else {
  const nextVersion=`${match[1]}.${match[2]}.${Number(match[3])+1}`;
  const nextCode=versionCode+1;
  if (!Number.isSafeInteger(nextCode)||nextCode>2147483647) throw new Error('Android versionCode overflow.');
  const pkgNext={...pkg,version:nextVersion};
  const lockNext={...lock,version:nextVersion,packages:{...lock.packages,'':{...lock.packages[''],version:nextVersion}}};
  // Preserve JSON formatting and all dependency subtrees, changing version fields only.
  const packageText=JSON.stringify(pkgNext,null,2)+'\n';
  const lockText=JSON.stringify(lockNext,null,2)+'\n';
  const gradleText=gradleSource.replace(/\bversionCode\s+\d+/,`versionCode ${nextCode}`)
    .replace(/\bversionName\s+"[^"]+"/,`versionName "${nextVersion}"`);
  writeFileSync(pkgPath,packageText);
  writeFileSync(lockPath,lockText);
  writeFileSync(gradlePath,gradleText);
  console.log(`App version bumped: ${pkg.version} -> ${nextVersion}; Android ${versionCode} -> ${nextCode}`);
}
