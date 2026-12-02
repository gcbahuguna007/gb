import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = process.cwd();
const file = name => readFileSync(resolve(root, 'src/components', name), 'utf8');

test('retired location selector and birth-progress modules are actually deleted', () => {
  for (const name of ['LocationSelectorModal.tsx', 'BirthFormProgress.tsx']) {
    assert.equal(existsSync(resolve(root,'src/components',name)), false, `${name} remains`);
  }
});
test('live unified birthplace picker retained and verified coordinates are required', () => {
  const src=file('SmartBirthplaceSearch.tsx');
  assert.match(src, /const handleChooseCity = \(city: CityLocation\)/);
  assert.match(src, /verifyAndResolveCoordinates\(city\)/);
  assert.match(src, /onSelectCity\(finalCity\)/);
  assert.match(src, /validateCoordinates\(latNum, lonNum\)/);
  assert.match(src, /handlePunjabAdminWithoutCoordinates/);
});
test('all existing birthplace routes still point to the one active picker', () => {
  for (const view of ['HomePageHub.tsx','KundliManagerView.tsx','KundliMatchmakingView.tsx','DailyPanchangView.tsx','PrashnaViewer.tsx','SankalpViewer.tsx','BTRViewer.tsx','ShubhMuhuratViewer.tsx']) {
    assert.match(file(view), /SmartBirthplaceSearch/, `${view} lost its picker`);
  }
});
test('removed form progress guide did not remove birth-data validation', () => {
  const kundli=file('KundliManagerView.tsx');
  const couple=file('KundliMatchmakingView.tsx');
  assert.match(kundli, /validateKundliBirthEntry\(/);
  assert.match(couple, /validateMatchmakingBirthDetails\(groomName/);
  assert.match(couple, /validateMatchmakingBirthDetails\(brideName/);
});
test('legacy modal-only styles are deleted; current picker retains an opaque background', () => {
  assert.doesNotMatch(readFileSync(resolve(root,'src/index.css'),'utf8'), /jgb-birthplace-dialog-panel/);
  assert.match(file('SmartBirthplaceSearch.tsx'), /bg-\[#F4FBF9\]/);
});
test('module usage and exact duplicate audit succeeds without build dependencies', () => {
  const r = spawnSync(process.execPath, ['scripts/phase467-audit-duplicate-modules.mjs','--json'], {cwd:root,encoding:'utf8'});
  assert.equal(r.status,0, (r.stderr||'')+'\n'+(r.stdout||''));
  const report=JSON.parse(r.stdout);
  assert.equal(report.unreferencedActiveComponents.length,0);
  assert.equal(report.exactDuplicateProductionModuleGroups.length,0);
  assert.equal(report.obsoleteProductionImports.length,0);
  assert.equal(report.activeUnifiedPickerScreens.length,8);
});
