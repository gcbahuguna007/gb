/** Regression: compiler API resolution fails closed; compatible fallback is real AST inspection. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const gate = path.join(repo, 'scripts/verify-phase286-exclusive-export-ui.cjs');

function runWithPreload(preload) {
  const dir = mkdtempSync(path.join(tmpdir(), 'jgb-compiler-api-resolution-'));
  try {
    const bootstrap = path.join(dir, 'override.cjs');
    writeFileSync(bootstrap, preload);
    return spawnSync(process.execPath, ['--require', bootstrap, gate], {
      cwd: repo, encoding: 'utf8', timeout: 60000,
    });
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

const interceptor = `
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === 'typescript-compiler-api') {
    const error = new Error('intentionally unavailable');
    error.code = 'MODULE_NOT_FOUND';
    throw error;
  }
  if (request === 'typescript') return global.__localCompilerForTest;
  return originalLoad.call(this, request, ...args);
};
`;

test('fallback uses a genuine compatible AST parser when pinned alias is absent', () => {
  // CI resolves the lockfile-pinned TS 5.9.3 alias; source-only diagnostics may
  // resolve a compatible global TS 5.8/5.9. Either must parse actual JSX.
  const result = runWithPreload(`
    global.__localCompilerForTest = (() => {
      try { return require('typescript-compiler-api'); }
      catch { return require('typescript'); }
    })();
    ${interceptor}
  `);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /using compatible local TypeScript 5\.(8|9)/);
  assert.match(result.stdout, /PASS: \d+ TSX files, \d+ link\/button nodes scanned/);
});

test('TypeScript 7 default entry point cannot bypass compiler API validation', () => {
  const result = runWithPreload(`
    global.__localCompilerForTest = {
      version: '7.0.2', versionMajorMinor: '7.0', createSourceFile() {},
      ScriptTarget: { Latest: 99 }, ScriptKind: { TSX: 1 },
      isJsxElement() {}, isJsxAttribute() {}, isStringLiteral() {}, forEachChild() {},
    };
    ${interceptor}
  `);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /compatible TypeScript compiler API/);
  assert.doesNotMatch(result.stdout, /PASS:/);
});

test('missing both compiler modules cannot silently pass the export gate', () => {
  const result = runWithPreload(`
    global.__localCompilerForTest = undefined;
    ${interceptor}
  `);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /compatible TypeScript compiler API/);
  assert.doesNotMatch(result.stdout, /PASS:/);
});
