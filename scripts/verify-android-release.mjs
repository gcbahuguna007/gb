/** Phase 79: read-only final release gate for the offline Capacitor Android project.
 * No APK, keystore, user records, caches or Android preferences are modified.
 */
import {readFile, readdir, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const currentFile = fileURLToPath(import.meta.url);
const defaultRoot = resolve(currentFile, '../..');

async function read(root, file) {return readFile(join(root, file), 'utf8');}
async function exists(path) {try {return (await stat(path)).isFile();} catch {return false;}}
async function totalBytes(dir) {
  let size = 0;
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) size += await totalBytes(full);
    else if (entry.isFile()) size += (await stat(full)).size;
  }
  return size;
}

export async function auditAndroidRelease(root = defaultRoot) {
  const checks = [];
  const add = (name, ok, details) => checks.push({name, ok:Boolean(ok), details});
  const gradle = await read(root, 'android/app/build.gradle');
  const capacitor = await read(root, 'capacitor.config.ts');
  const manifest = await read(root, 'android/app/src/main/AndroidManifest.xml');
  const nativeMain = await read(root, 'android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java');
  const index = await read(root, 'dist/index.html');
  const androidIndex = await read(root, 'android/app/src/main/assets/public/index.html');
  const worker = await read(root, 'dist/sw.js');
  const androidWorker = await read(root, 'android/app/src/main/assets/public/sw.js');
  const versionCode = Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]);
  const versionName = gradle.match(/\bversionName\s+"([^"]+)"/)?.[1] ?? '';
  const appId = 'in.jyotishacharyaganeshbahuguna.app';

  add('स्थिर Android applicationId',
    gradle.includes(`applicationId "${appId}"`) && capacitor.includes(`appId: '${appId}'`), appId);
  add('नया Android versionCode', Number.isInteger(versionCode) && versionCode >= 4,
    `versionCode=${versionCode}, versionName=${versionName}; पुराने इंस्टॉल का कोड इससे छोटा होना चाहिए`);
  add('WebView सुरक्षित और स्थानीय',
    !/\bserver\s*:\s*\{[^}]*\burl\s*:/s.test(capacitor) &&
      /cleartext:\s*false/.test(capacitor) && /webContentsDebuggingEnabled:\s*false/.test(capacitor) &&
      /android:usesCleartextTraffic="false"/.test(manifest),
    'बंडल में remote server.url नहीं, HTTP और WebView debugging बंद');
  add('APK में कुंडली-डेटा-सुरक्षित स्टार्टअप',
    nativeMain.includes('native-sw-recovery.js') &&
      !/WebStorage\.getInstance\(\)\.deleteAllData|\.clearCache\(true\)/.test(nativeMain),
    'कुंडली स्टोरेज के बिना मिटाए पुराने Service Worker की मरम्मत');
  add('Web और Android पेज एक ही बिल्ड के', index === androidIndex && worker === androidWorker,
    'index.html और sw.js दोनों हूबहू समान');

  const manifestMatch = worker.match(/\bconst FILES\s*=\s*(\[[^;]+\]);/);
  let precache = [];
  if (manifestMatch) {
    try {precache = JSON.parse(manifestMatch[1]);} catch { /* validation reports this */ }
  }
  add('ऑफलाइन प्रीकैश सूची',
    Array.isArray(precache) && precache.includes('/index.html') && precache.length > 0,
    `${precache.length} स्थानीय वेब संसाधन सूचीबद्ध`);
  const missing = [];
  for (const item of precache) {
    if (typeof item !== 'string' || !item.startsWith('/') || item.includes('..') ||
      !await exists(join(root,'dist',item.slice(1))) ||
      !await exists(join(root,'android/app/src/main/assets/public',item.slice(1)))) {
      missing.push(item);
    }
  }
  add('हर ऑफलाइन संसाधन APK में शामिल', missing.length === 0,
    missing.length ? `${missing.length} गायब/अमान्य: ${missing.slice(0,3).join(', ')}` : 'वेब और Android दोनों में उपलब्ध');

  const [webAssets, apkAssets] = await Promise.all([
    readdir(join(root, 'dist/assets')), readdir(join(root,'android/app/src/main/assets/public/assets'))
  ]);
  const hashedAsset = /^.+-[A-Za-z0-9_-]{8}\.(?:js|css)$/;
  const webGenerated = new Set(webAssets.filter(name => hashedAsset.test(name)));
  const apkGenerated = apkAssets.filter(name => hashedAsset.test(name));
  const obsolete = apkGenerated.filter(name => !webGenerated.has(name));
  const unsynced = [...webGenerated].filter(name => !apkAssets.includes(name));
  add('APK में कोई पुराना/गायब JS-CSS बंडल नहीं',
    obsolete.length === 0 && unsynced.length === 0,
    `वर्तमान: ${webGenerated.size} • पुराने: ${obsolete.length} • गायब: ${unsynced.length}`);

  add('रिलीज़ लोगो और कम्पास प्लगइन',
    await exists(join(root, 'android/app/src/main/res/mipmap-hdpi/ic_launcher.png')) &&
      nativeMain.includes('registerPlugin(VastuCompassSensorPlugin.class)'),
    'संसाधन और native sensor bridge मौजूद');
  const bytes = await totalBytes(join(root, 'android/app/src/main/assets/public'));
  return {appId, versionCode, versionName, assetBytes: bytes, checks, passed: checks.every(c => c.ok)};
}

if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  const result = await auditAndroidRelease();
  for (const check of result.checks) {
    process.stdout.write(`${check.ok ? '✓' : '✗'} ${check.name}: ${check.details}\n`);
  }
  process.stdout.write(`Android web payload: ${(result.assetBytes / 1024 / 1024).toFixed(2)} MiB\n`);
  process.exitCode = result.passed ? 0 : 1;
}
