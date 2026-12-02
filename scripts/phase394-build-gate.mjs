/** Phase394: fail-closed evidence for the *real* Node/npm/TypeScript/Web build.
 * No fake success from AST syntax checks or dependency-free regression tests.
 * --probe: inspect installed prerequisites without changing source state.
 * --run: npm ci, provision/verify fonts, tsc, production build, verify dist.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isSupportedNode, REQUIRED_PACKAGES } from './check-phase287-toolchain.mjs';
import { verifyCompleteFonts } from './verify-phase294-complete-fonts.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const REPORT_PATH = 'validation/PHASE394_BUILD_EVIDENCE.json';
const STEP_ORDER = ['npm_ci', 'prepare_fonts', 'verify_fonts', 'typescript', 'web_build', 'dist_output'];

export function checkLockSync(root) {
  try {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    const lock = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));
    const top = lock?.packages?.[''];
    const issues = [];
    if (!top || lock.lockfileVersion !== 3) issues.push('npm lockfileVersion 3 / root package record अनुपस्थित');
    if (pkg.name !== lock.name || pkg.version !== lock.version || pkg.name !== top?.name || pkg.version !== top?.version)
      issues.push('package.json तथा package-lock.json के name/version अलग हैं');
    for (const key of ['dependencies', 'devDependencies', 'optionalDependencies', 'overrides']) {
      const left = pkg[key] || {};
      const right = key === 'overrides' ? (lock.overrides || {}) : (top?.[key] || {});
      // npm lockfile root does not store overrides; npm verifies overrides on installation.
      if (key === 'overrides') continue;
      const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
      for (const name of keys) if (left[name] !== right[name]) issues.push(`lockfile drift: ${key}.${name}`);
    }
    if (pkg.engines?.node !== top?.engines?.node) issues.push('Node engines package तथा lock में अलग');
    return { ok: issues.length === 0, issues, name: pkg.name, version: pkg.version };
  } catch (error) {
    return { ok: false, issues: [`package/lockfile पढ़ने में त्रुटि: ${error.message}`] };
  }
}

export function inspectPrerequisites(root = ROOT, { nodeVersion = process.versions.node, packageResolver } = {}) {
  const requireFromRoot = createRequire(resolve(root, 'package.json'));
  const resolver = packageResolver || ((name) => requireFromRoot.resolve(name));
  const missingDependencies = REQUIRED_PACKAGES.filter(name => {
    try { resolver(name); return false; } catch { return true; }
  });
  const nodeSupported = isSupportedNode(nodeVersion);
  const lock = checkLockSync(root);
  let fonts;
  try { fonts = verifyCompleteFonts(root); }
  catch (error) { fonts = { ok: false, expected: 9, validated: 0, problems: [error.message] }; }
  return {
    nodeVersion,
    nodeSupported,
    lock,
    missingDependencies,
    fonts: { ok: fonts.ok, validated: fonts.validated, expected: fonts.expected, problems: fonts.problems.map(problem => String(problem).replaceAll(root, '.')) },
    ready: nodeSupported && lock.ok && missingDependencies.length === 0 && fonts.ok,
  };
}

export function runStages(root, stages, { executor = spawnSync, outputDir = resolve(root, 'validation') } = {}) {
  mkdirSync(outputDir, { recursive: true });
  const results = {};
  let stopped = false;
  for (const stage of stages) {
    if (stopped) { results[stage.name] = { status: 'NOT_RUN' }; continue; }
    if (stage.name === 'dist_output') {
      const ok = existsSync(resolve(root, 'dist/index.html'));
      results[stage.name] = { status: ok ? 'PASS' : 'FAIL', message: ok ? 'dist/index.html exists' : 'dist/index.html missing' };
      if (!ok) stopped = true;
      continue;
    }
    const result = executor(stage.command, stage.args, {
      cwd: root, shell: process.platform === 'win32', encoding: 'utf8', timeout: stage.timeoutMs ?? 30 * 60 * 1000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, CI: process.env.CI || 'true' },
    });
    const status = result.error || result.status !== 0 ? 'FAIL' : 'PASS';
    results[stage.name] = {
      status, exitCode: typeof result.status === 'number' ? result.status : null,
      error: result.error ? String(result.error.message || result.error) : null,
    };
    // Logs stay LOCAL in validation; never package actual build logs in a source release.
    const cleanedName = stage.name.replace(/[^a-z0-9_-]/gi, '_');
    const combined = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
    writeFileSync(resolve(outputDir, `PHASE394_${cleanedName}.log`), combined, 'utf8');
    if (status === 'FAIL') stopped = true;
  }
  return results;
}

function saveEvidence(root, data) {
  const out = resolve(root, REPORT_PATH);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return out;
}

export function makePlan(npmBinary = process.platform === 'win32' ? 'npm.cmd' : 'npm') {
  return [
    { name: 'npm_ci', command: npmBinary, args: ['ci', '--no-audit', '--no-fund'] },
    { name: 'prepare_fonts', command: npmBinary, args: ['run', 'prepare:fonts'] },
    { name: 'verify_fonts', command: npmBinary, args: ['run', 'verify:fonts:all'] },
    { name: 'typescript', command: npmBinary, args: ['run', 'lint'] },
    { name: 'web_build', command: npmBinary, args: ['run', 'build'] },
    { name: 'dist_output' },
  ];
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const mode = process.argv[2] || '--probe';
  if (!['--probe', '--run'].includes(mode)) {
    console.error('Usage: node scripts/phase394-build-gate.mjs [--probe | --run]');
    process.exitCode = 2;
  } else {
    const before = inspectPrerequisites(ROOT);
    const data = {
      phase: 394, mode, timestamp: new Date().toISOString(),
      sourceVersion: before.lock.version || null,
      toolchain: before,
      steps: Object.fromEntries(STEP_ORDER.map(key => [key, { status: 'NOT_RUN' }])),
      result: 'BLOCKED',
    };
    if (mode === '--run' && before.nodeSupported && before.lock.ok) {
      // npm ci installs missing packages; local font provisioning happens after npm ci.
      data.steps = runStages(ROOT, makePlan());
      data.toolchainAfter = inspectPrerequisites(ROOT);
      data.result = STEP_ORDER.every(key => data.steps[key].status === 'PASS') && data.toolchainAfter.ready
        ? 'PASS' : 'FAIL';
    } else if (mode === '--probe') {
      data.result = before.ready ? 'PREREQUISITES_PASS' : 'BLOCKED';
    }
    const output = saveEvidence(ROOT, data);
    console.log(`Phase394 ${mode} ⇒ ${data.result}; evidence: ${output}`);
    if (!before.nodeSupported) console.error(`BLOCKED: Node.js ${before.nodeVersion} — 24.12.0+ आवश्यक`);
    if (!before.lock.ok) console.error(`BLOCKED: ${before.lock.issues.join('; ')}`);
    if (before.missingDependencies.length) console.error(`Missing npm packages: ${before.missingDependencies.join(', ')}`);
    if (!before.fonts.ok) console.error(`Required fonts: ${before.fonts.validated}/${before.fonts.expected}`);
    if (data.result === 'BLOCKED' || data.result === 'FAIL') process.exitCode = 1;
  }
}
