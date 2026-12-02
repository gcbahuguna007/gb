/**
 * Phase296: truthful, read-only Android release audit.
 * An offline source-only environment is BLOCKED, not silently reported as a pass.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { inspectToolchain } from './check-phase287-toolchain.mjs';
import { verifyCompleteFonts } from './verify-phase294-complete-fonts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const requiredModules = ['typescript', 'tsx', 'vite', '@vitejs/plugin-react', 'react', 'react-dom', '@capacitor/core', 'firebase/app', 'firebase/auth', 'firebase/firestore', 'astronomy-engine'];

export function checkpoint(name, passed, details, required = true) {
  return { name, status: passed ? 'pass' : required ? 'blocked' : 'unverified', details, required };
}

export function summarizeChecks(checks) {
  const blocked = checks.filter(x => x.required && x.status !== 'pass');
  return { ready: blocked.length === 0, blocked: blocked.map(x => x.name), checked: checks.length, passed: checks.filter(x => x.status === 'pass').length };
}

export function parseJavaVersion(text) {
  const match = String(text).match(/version\s+"(?:1\.)?(\d+)/);
  return match ? Number(match[1]) : null;
}

export function inspectBuiltAssets(basePath) {
  const assetsDir = join(basePath, 'assets');
  const index = join(basePath, 'index.html');
  if (!existsSync(index) || !existsSync(assetsDir)) return { ok: false, detail: 'index.html / assets directory not present' };
  const files = readdirSync(assetsDir);
  const js = files.filter(f => f.endsWith('.js') && statSync(join(assetsDir, f)).size > 0);
  const css = files.filter(f => f.endsWith('.css') && statSync(join(assetsDir, f)).size > 0);
  if (!js.length || !css.length) return { ok: false, detail: `nonempty JS files=${js.length}, CSS files=${css.length}` };
  const html = readFileSync(index, 'utf8');
  if (!html.includes('<html') || !html.includes('</html>')) return { ok: false, detail: 'invalid index.html structure' };
  // Vite puts hashed JS/CSS paths into HTML; a stale HTML referencing missing
  // files is an invalid release even if other unrelated assets exist.
  const refs = [...html.matchAll(/(?:src|href)=["'](?:\.\/|\/)?assets\/([^"'?#]+\.(?:js|css))["']/g)].map(m => m[1]);
  const missing = refs.filter(file => file.includes('..') || !existsSync(join(assetsDir, file)));
  if (missing.length) return { ok: false, detail: `index.html references missing/unsafe assets: ${missing.join(', ')}` };
  if (!refs.length) return { ok: false, detail: 'index.html does not reference any JS/CSS bundle' };
  return { ok: true, detail: `${js.length} JS and ${css.length} CSS files; ${refs.length} HTML asset references verified` };
}

export function compareSyncedWebAssets(distPath, androidPath) {
  const dist = inspectBuiltAssets(distPath);
  const android = inspectBuiltAssets(androidPath);
  if (!dist.ok || !android.ok) return { ok: false, detail: `dist: ${dist.detail}; Android: ${android.detail}` };
  const original = readFileSync(join(distPath, 'index.html'));
  const copied = readFileSync(join(androidPath, 'index.html'));
  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  if (sha(original) !== sha(copied)) return { ok: false, detail: 'Android index.html differs from dist/index.html' };
  const files = [...original.toString('utf8').matchAll(/(?:src|href)=["'](?:\.\/|\/)?assets\/([^"'?#]+\.(?:js|css))["']/g)].map(m => m[1]);
  for (const file of files) {
    const output = join(distPath, 'assets', file), androidOutput = join(androidPath, 'assets', file);
    if (!existsSync(androidOutput) || sha(readFileSync(output)) !== sha(readFileSync(androidOutput)))
      return { ok: false, detail: `Android asset missing/stale: ${file}` };
  }
  return { ok: true, detail: `Android index and ${files.length} referenced bundles match production bytes` };
}
export function inspectRelease({ projectRoot = root, nodeVersion = process.versions.node, resolver = require.resolve,
  fontVerifier = verifyCompleteFonts, javaOutput, sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT } = {}) {
  const checks = [];
  const packageJson = join(projectRoot, 'package.json');
  checks.push(checkpoint('source-package', existsSync(packageJson) && existsSync(join(projectRoot, 'package-lock.json')), 'package.json and lockfile'));
  const toolchainIssues = inspectToolchain({ version: nodeVersion, resolver });
  checks.push(checkpoint('node-and-primary-dependencies', toolchainIssues.length === 0, toolchainIssues.length ? toolchainIssues : 'Node >=24.12.0; 8 core dependencies resolved'));
  const missingModules = requiredModules.filter(m => { try { resolver(m, { paths: [projectRoot] }); return false; } catch { return true; } });
  checks.push(checkpoint('full-test-build-dependencies', missingModules.length === 0, missingModules.length ? missingModules : `${requiredModules.length} packages resolved`));
  let fontResult;
  try { fontResult = fontVerifier(); }
  catch (error) { fontResult = { ok: false, validated: 0, problems: [String(error)] }; }
  checks.push(checkpoint('nine-local-font-assets', Boolean(fontResult.ok && fontResult.validated === 9), fontResult.ok ? `${fontResult.validated}/9 valid` : fontResult.problems));
  const dist = inspectBuiltAssets(join(projectRoot, 'dist'));
  checks.push(checkpoint('production-build-assets', dist.ok, dist.detail));
  const androidWeb = inspectBuiltAssets(join(projectRoot, 'android/app/src/main/assets/public'));
  checks.push(checkpoint('android-synced-web-assets', androidWeb.ok, androidWeb.detail));
  const copied = compareSyncedWebAssets(join(projectRoot, 'dist'), join(projectRoot, 'android/app/src/main/assets/public'));
  checks.push(checkpoint('android-bundles-byte-identical', copied.ok, copied.detail));
  const gradle = existsSync(join(projectRoot, 'android/gradle/wrapper/gradle-wrapper.jar')) && existsSync(join(projectRoot, 'android/gradlew'));
  checks.push(checkpoint('gradle-wrapper', gradle, gradle ? 'Gradle wrapper present' : 'Gradle wrapper missing'));
  const detectedJava = javaOutput ?? (() => { try { const out = spawnSync('java', ['-version'], { encoding: 'utf8', timeout: 5000 }); return (out.stderr ?? '') + (out.stdout ?? ''); } catch { return ''; } })();
  const jdkMajor = parseJavaVersion(detectedJava);
  checks.push(checkpoint('java-jdk-17-plus', jdkMajor !== null && jdkMajor >= 17, jdkMajor === null ? 'Java executable/version unavailable' : `JDK ${jdkMajor}`));
  const sdkReady = Boolean(sdkPath && existsSync(join(sdkPath, 'platforms/android-36/android.jar')));
  checks.push(checkpoint('android-sdk-api-36', sdkReady, sdkReady ? 'Android API 36 installed' : 'Set ANDROID_HOME to an SDK with platforms/android-36/android.jar'));
  const apk = join(projectRoot, 'android/app/build/outputs/apk/debug/app-debug.apk');
  const apkReady = existsSync(apk) && statSync(apk).size > 0;
  checks.push(checkpoint('debug-apk-produced', apkReady, apkReady ? `APK ${statSync(apk).size} bytes` : 'No built APK available'));
  return {
    schema: 'jgb-phase296-release-readiness-v1',
    scope: 'local source/toolchain/artifacts; NOT a real Android device test',
    ...summarizeChecks(checks), checks,
    external_verification: { full_typecheck: 'not_run_by_this_audit', full_ts_tsx_tests: 'not_run_by_this_audit', real_device: 'not_tested' },
    distribution_note: 'Source ZIP excludes font binaries; locally passing font gate does not mean ZIP contains fonts.'
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const result = inspectRelease();
  const argIndex = process.argv.indexOf('--json');
  if (argIndex !== -1 && process.argv[argIndex + 1]) writeFileSync(resolve(process.argv[argIndex + 1]), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (!result.ready && !process.argv.includes('--report-only')) process.exitCode = 1;
}
