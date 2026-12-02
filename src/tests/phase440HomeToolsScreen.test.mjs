import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
const read = (p) => readFileSync(p, 'utf8');

test('Home offers a distinct visible Tool card with a working route', () => {
  const hub = read('src/components/HomePageHub.tsx');
  assert.match(hub, /id: 'tools',\s*title: 'टूल'/);
  assert.match(hub, /onClick: \(\) => onSelectModule\('tools'\)/);
  assert.match(hub, /data-testid=\{`home-card-\$\{item\.id\}`\}/);
  assert.match(hub, /data-testid="home-card-setting"/);
});

test('Tools screen lists specified tool pages with no invented calculations', () => {
  assert.ok(existsSync('src/components/ToolsView.tsx'));
  const screen = read('src/components/ToolsView.tsx');
  assert.match(screen, /data-testid="tools-screen"/);
  assert.match(screen, /<h1[^>]*>टूल<\/h1>/);
  assert.match(screen, /TOOL_PAGE_ITEMS\.map/);
  assert.match(screen, /onClick=\{\(\) => onOpenTool\(item\.id\)\}/);
  assert.match(screen, /ToolEmptyScreen/);
});

test('Tools is a first-class app route including deep links and back navigation', () => {
  const app = read('src/App.tsx');
  assert.match(app, /const ToolsView = lazy/);
  assert.match(app, /\| 'tools'/);
  assert.match(app, /tools: 'टूल'/);
  assert.match(app, /currentScreen === 'tools'/);
  assert.match(app, /<ToolsView onOpenTool=\{navigateToScreen\} \/>/);
  assert.match(app, /resolveRestrictedScreen\(screenId, SCREEN_TITLES_HINDI\)/);
  assert.match(app, /navigateToScreen\('home'\)/);
});

test('Tools can be ordered via Home customization; other navigation is preserved', () => {
  const config = read('src/engine/customizationEngine.ts');
  assert.match(config, /DEFAULT_HOME_PRIMARY_CARDS_ORDER:[\s\S]*?'post-studio',[\s\S]*?'tools'/);
  assert.match(config, /id: 'tools', labelHindi: 'टूल \(Tools\)'/);
  assert.match(read('src/App.tsx'), /<BottomNavigationBar/);
});

test('Phase440 version and Windows build entry match', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const gradle = read('android/app/build.gradle');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  const [major,minor,patch] = pkg.version.split('.').map(Number);
  assert.ok(major > 1 || (major === 1 && (minor > 46 || (minor === 46 && patch >= 97))));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.ok(gradle.includes(`versionName "${pkg.version}"`));
  assert.ok(Number(gradle.match(/versionCode (\d+)/)?.[1]) >= 144);
  assert.ok(existsSync('BUILD_PHASE441_ANDROID_DEBUG_WINDOWS.cmd') || existsSync('BUILD_PHASE440_ANDROID_DEBUG_WINDOWS.cmd'));
});
