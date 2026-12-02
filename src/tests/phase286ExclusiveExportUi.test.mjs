import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');

test('Phase286: Kundli and Milan retain the only approved PDF/AI overflow action menu', () => {
  const menu = read('../components/ScreenExportMenu.tsx');
  const app = read('../App.tsx');
  const matching = read('../components/KundliMatchmakingView.tsx');
  assert.match(menu, /data-approved-export-menu="true"/);
  assert.match(menu, /action: 'pdf-18'/);
  assert.match(menu, /action: 'pdf-46'/);
  assert.match(menu, /action: 'ai-copy'/);
  assert.match(menu, /action: 'pdf'/);
  assert.match(app, /allowsChartExportMenu\(currentScreen\)/);
  assert.match(matching, /<ScreenExportMenu screen="matching"/);
});

test('Phase286: no alternate AI Copy in Kundli share modal or old PDF Studio action bar', () => {
  const manager = read('../components/KundliManagerView.tsx');
  const studio = read('../components/AdminPDFStudio.tsx');
  assert.doesNotMatch(manager, /data-testid="kundli-share-ai-quick-copy"/);
  assert.doesNotMatch(manager, /data-testid="kundli-near-pdf-ai-copy"/);
  assert.doesNotMatch(studio, /data-testid="pdf-complete-kundli-ai-copy"/);
  assert.doesNotMatch(studio, /data-testid="pdf-export-selected-a4"/);
  assert.match(studio, /await printHtmlPreviewWithAndroidSystem\(\)/);
  assert.doesNotMatch(studio, /await saveHtmlPreviewPdfToAndroidDownloads/);
});

test('Phase286: release checks prevent reintroducing extra UI and raw HTML PDF buttons', () => {
  const packageJson = JSON.parse(read('../../package.json'));
  const workflow = read('../../.github/workflows/stage2-source-android-validation.yml');
  const html = read('../engine/numerologyResearch.ts');
  assert.match(packageJson.scripts['verify:release-preflight'], /verify:exclusive-export-ui/);
  assert.match(packageJson.scripts['verify:exclusive-export-ui'], /verify-phase286-exclusive-export-ui/);
  assert.match(workflow, /npm run verify:exclusive-export-ui/);
  assert.doesNotMatch(html, /<button[^>]*onclick=["']window\.print\(\)/);
});
