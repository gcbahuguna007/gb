import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(path, 'utf8');
const items = [
  ['tools-nakshatra-sarani', 'नक्षत्र सारणी'],
  ['tools-gandmool-nakshatra', 'गंडमूल नक्षत्र'],
  ['tools-rashi-namakshar', 'राशिनामक्षर'],
  ['tools-griha-kalash-vastu-nakshatra', 'गृह कलश वास्तु नक्षत्र'],
  ['tools-vimshottar-dasha', 'विंशोत्तरी दशा'],
];

test('Phase443: Tools landing has exactly five user-specified navigable options', () => {
  const source = read('src/components/ToolsView.tsx');
  const definition = source.match(/export const TOOL_PAGE_ITEMS = \[([\s\S]*?)\] as const;/);
  assert.ok(definition);
  assert.equal((definition[1].match(/\{ id: /g) || []).length, 5);
  for (const [id, title] of items) {
    assert.ok(definition[1].includes(`id: '${id}', title: '${title}'`));
  }
  assert.match(source, /onClick=\{\(\) => onOpenTool\(item\.id\)\}/);
  assert.match(source, /data-testid=\{`tool-tab-\$\{item\.id\}`\}/);
});

test('Phase443: each tab navigates to its own deep-linkable screen', () => {
  const app = read('src/App.tsx');
  const view = read('src/components/ToolsView.tsx');
  assert.match(app, /<ToolsView onOpenTool=\{navigateToScreen\} \/>/);
  assert.match(app, /<ToolEmptyScreen title=\{SCREEN_TITLES_HINDI\[currentScreen\]\} \/>/);
  assert.match(app, /window\.history\.pushState\(\{ screen: destination \}, '', hash\)/);
  for (const [id, title] of items) {
    assert.ok(app.includes(`'${id}': '${title}'`), `${id} missing screen title`);
    assert.ok(app.includes(`| '${id}'`), `${id} missing screen type`);
  }
  assert.match(view, /data-testid="tool-empty-screen"/);
  assert.doesNotMatch(view, /Math\.random|mockData|demoData|setInterval|<table|<input/);
});

test('Phase443: system Back returns to Tools, without adding a visible Back arrow', () => {
  const app = read('src/App.tsx');
  assert.match(app, /if \(currentScreen\.startsWith\('tools-'\)\) \{\s*navigateToScreen\('tools'\);\s*return;/);
  assert.match(app, /registerAndroidBackButtonHandler/);
  assert.match(read('src/engine/capacitorBridge.ts'), /if \(ctx\.currentScreen\.startsWith\('tools-'\)\) \{\s*ctx\.navigateBack\(\);/);
  assert.doesNotMatch(read('src/components/ToolsView.tsx'), /ArrowLeft|ChevronLeft|onBack|वापस/);
});

test('Phase443: Android build configuration and package versions align', () => {
  const pkg=JSON.parse(read('package.json'));
  const lock=JSON.parse(read('package-lock.json'));
  assert.ok(Number(pkg.version.split('.')[2]) >= 100, 'must retain Phase443 or newer version');
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert.ok(Number(read('android/app/build.gradle').match(/versionCode (\d+)/)?.[1]) >= 147);
  assert.ok(read('android/app/build.gradle').includes(`versionName "${pkg.version}"`));
  assert.ok(existsSync('BUILD_PHASE443_ANDROID_DEBUG_WINDOWS.cmd'));
});
