import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkLockSync, runStages, makePlan } from '../../scripts/phase394-build-gate.mjs';

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'jgb-phase394-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'jgb', version: '1.2.3', engines: { node: '>=24.12.0' }, dependencies: { react: '^19.0.0' } }));
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ name: 'jgb', version: '1.2.3', lockfileVersion: 3, packages: { '': { name: 'jgb', version: '1.2.3', engines: { node: '>=24.12.0' }, dependencies: { react: '^19.0.0' } } } }));
  return root;
}

test('phase394 matched package + lock passes', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(checkLockSync(root).ok, true);
});
test('phase394 version drift fails closed', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  pkg.version = '1.2.4'; writeFileSync(join(root, 'package.json'), JSON.stringify(pkg));
  assert.equal(checkLockSync(root).ok, false);
});
test('phase394 dependency lock drift fails closed', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  pkg.dependencies.react = '^20.0.0'; writeFileSync(join(root, 'package.json'), JSON.stringify(pkg));
  assert.match(checkLockSync(root).issues.join(), /lockfile drift/);
});
test('phase394 stages stop on npm failure; later builds are NOT_RUN', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  const stages = makePlan();
  let calls = 0;
  const results = runStages(root, stages, { executor: () => { calls++; return { status: 1, stdout: '', stderr: 'ENOTCACHED' }; } });
  assert.equal(calls, 1);
  assert.equal(results.npm_ci.status, 'FAIL');
  assert.equal(results.typescript.status, 'NOT_RUN');
  assert.equal(results.web_build.status, 'NOT_RUN');
});
test('phase394 successful command exit but absent dist/index.html is FAIL', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  const stages = makePlan();
  const results = runStages(root, stages, { executor: () => ({ status: 0, stdout: '', stderr: '' }) });
  assert.equal(results.web_build.status, 'PASS');
  assert.equal(results.dist_output.status, 'FAIL');
  mkdirSync(join(root, 'dist'));
  writeFileSync(join(root, 'dist', 'index.html'), '<!doctype html>');
  const passed = runStages(root, stages, { executor: () => ({ status: 0, stdout: '', stderr: '' }) });
  assert.equal(passed.dist_output.status, 'PASS');
});
test('phase394 executor errors mark FAIL, not PASS', t => {
  const root = fixture(); t.after(() => rmSync(root, { recursive: true, force: true }));
  const results = runStages(root, makePlan(), { executor: () => ({ status: null, error: new Error('npm not found') }) });
  assert.equal(results.npm_ci.status, 'FAIL');
});
