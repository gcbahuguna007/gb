/**
 * Phase288 regression tests for the current Kundli/Matching export contract.
 * These tests need no npm installation and run alongside the 3,503-sutra suite.
 * They protect meaningful behavior rather than obsolete PDF Studio routes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const read = p => readFileSync(p, 'utf8');

test('Phase288: retired PDF Settings ID is removed from saved-order canonical defaults', () => {
  const engine = read('src/engine/customizationEngine.ts');
  const order = engine.match(/export const DEFAULT_HOME_SECONDARY_TOOLS_ORDER[^=]*= \[([\s\S]*?)\];/);
  assert.ok(order, 'canonical Settings order must remain defined');
  assert.doesNotMatch(order[1], /['"]pdf['"]/);
  for (const id of ['customize', 'btr', 'audit', 'backup', 'eclipse']) {
    assert.match(order[1], new RegExp(`'${id}'`), `must keep ${id} in Settings`);
  }
  assert.match(engine, /homeSecondaryToolsOrder: sanitizeOrderedIds\(obj\.homeSecondaryToolsOrder, DEFAULT_HOME_SECONDARY_TOOLS_ORDER\)/);
});

test('Phase288: PDF and AI Copy remain only on approved Kundli/Milan menus', () => {
  const app = read('src/App.tsx');
  const home = read('src/components/HomePageHub.tsx');
  const match = read('src/components/KundliMatchmakingView.tsx');
  const menu = read('src/components/ScreenExportMenu.tsx');
  assert.doesNotMatch(home, /id: 'pdf'|title: 'पत्रिका मुद्रण'/);
  assert.doesNotMatch(app, /currentScreen === 'pdf'/);
  assert.match(app, /allowsChartExportMenu\(currentScreen\)/);
  assert.match(match, /<ScreenExportMenu screen="matching"/);
  assert.match(menu, /data-approved-export-menu="true"/);
  assert.match(read('src/engine/exportMenuPolicy.ts'), /allowsChartExportMenu/);
});

test('Phase288: Prashna remains accessible through birth-entry and the same research route', () => {
  const home = read('src/components/HomePageHub.tsx');
  const kundli = read('src/components/KundliManagerView.tsx');
  assert.match(home, /id: 'prashna', title: 'प्रश्न ज्योतिष', category: 'research'/);
  assert.match(home, /onSelectModule\('prashna'\)/);
  assert.match(kundli, /data-testid="kundli-prashna-tab-btn"/);
  assert.match(kundli, /<PrashnaViewer/);
});

test('Phase288: strict release artifact runner is wired after Android sync in CI', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts.test, /\.test\.tsx/);
  assert.equal(pkg.scripts['test:release-artifacts'], 'node scripts/run-phase288-release-artifact-tests.mjs');
  const workflow = read('.github/workflows/stage2-source-android-validation.yml');
  assert.match(workflow, /- run: npm run android:sync[\s\S]*?run: npm run test:release-artifacts/);
  const runner = read('scripts/run-phase288-release-artifact-tests.mjs');
  assert.match(runner, /JGB_REQUIRE_BUILD_ARTIFACTS:'1'/);
  assert.match(runner, /phase99OfflineAssetGraph\.test\.ts/);
  assert.match(runner, /indiaBundledBirthplacesPhase68\.test\.ts/);
});

test('Phase288: release artifact runner fails closed without generated files', () => {
  const empty = mkdtempSync(join(tmpdir(), 'jgb-phase288-gate-'));
  try {
    const r = spawnSync(process.execPath, [resolve('scripts/run-phase288-release-artifact-tests.mjs')], {
      cwd: empty, encoding: 'utf8', timeout: 10_000
    });
    assert.equal(r.status, 2, `must fail when build output absent: ${r.stderr}`);
    assert.match(r.stderr, /missing build\/synced assets/);
    assert.match(r.stderr, /npm run android:sync/);
  } finally {
    rmSync(empty, {recursive: true, force: true});
  }
});
