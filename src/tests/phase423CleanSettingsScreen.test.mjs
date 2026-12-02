import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hub = readFileSync('src/components/HomePageHub.tsx', 'utf8');
const appearance = readFileSync('src/components/MainSettingsAppearance.tsx', 'utf8');
const toolsBlock = hub.slice(hub.indexOf('const SETTING_TOOLS = useMemo('), hub.indexOf('const orderedPrimaryModules'));

test('Phase423: seven primary services stay on Home without duplicate Settings directory shortcuts', () => {
  for (const id of ['kundli','matching','panchang','muhurat','disha','sankalp','post-studio']) {
    assert.ok(hub.includes(`id: '${id}'`), `${id} primary service lost`);
  }
  assert.doesNotMatch(toolsBlock, /\.\.\.PRIMARY_MODULES\.map/);
  assert.doesNotMatch(hub, /setting-cat-filter-|setting-tools-category-scroll/);
  assert.doesNotMatch(hub, /सभी सेवाएँ और उपकरण/);
});

test('Phase423: essential tools and advanced research routes are preserved, but cleanly grouped', () => {
  for (const id of ['customize','btr','audit','backup','eclipse','special-chakra','omni-engine','performance','cosmic-time','prashna','bnn','numerology']) {
    assert.ok(toolsBlock.includes(`id: '${id}'`), `${id} module route lost`);
  }
  assert.match(hub, /QUICK_TOOL_IDS = new Set\(\['prashna', 'btr', 'backup', 'customize'\]\)/);
  assert.match(hub, /data-testid="settings-quick-tools"/);
  assert.match(hub, /data-testid=\{`settings-group-toggle-\$\{group.id\}`\}/);
  assert.match(hub, /\{expanded && \(/);
  assert.match(hub, /hasSearch \|\| Boolean\(expandedToolGroups\[group.id\]\)/);
});

test('Phase423: normal settings remain accessible and potentially sensitive actions are collapsed by default', () => {
  assert.match(hub, /data-testid="settings-default-location-btn"/);
  assert.match(hub, /<SmartBirthplaceSearch/);
  assert.match(hub, /const \[appearanceExpanded, setAppearanceExpanded\] = useState\(false\)/);
  assert.match(hub, /const \[advancedExpanded, setAdvancedExpanded\] = useState\(false\)/);
  assert.match(hub, /\{appearanceExpanded && \(\s*<div[\s\S]*?<MainSettingsAppearance/);
  assert.match(hub, /\{advancedExpanded && \([\s\S]*?<LagnaExtrasSettings \/>[\s\S]*?<CalculationCacheMaintenance \/>/);
  assert.match(hub, /setAppearanceExpanded\(false\)/);
  assert.match(hub, /setAdvancedExpanded\(false\)/);
});

test('Phase423: remove unnecessary sample-card and lengthy repeat text, not theme persistence', () => {
  assert.doesNotMatch(appearance, /settings-theme-live-preview|थीम का लाइव नमूना/);
  assert.match(appearance, /saveAppearance\(draftRef.current\)/);
  assert.match(appearance, /settings-theme-save/);
  assert.match(appearance, /settings-theme-cancel/);
  assert.match(hub, /aria-label="उपकरण खोजें"/);
  assert.doesNotMatch(hub, /जन्मकुंडली की <strong>अयनांश और दशा-गणना सेटिंग्स/);
  assert.doesNotMatch(hub, /setting-tools-count/);
});

test('Phase423: Settings header and essential touch controls are mobile sized, and Android version is synchronized', () => {
  // Phase441 intentionally replaced the visible back button with a 44px Close control.
  assert.match(hub, /data-testid="setting-fullscreen-close-btn"[\s\S]*?w-11 h-11/);
  assert.doesNotMatch(hub, /data-testid="setting-fullscreen-back-btn"/);
  assert.match(hub, /data-testid="settings-default-location-btn"[\s\S]*?min-h-12/);
  assert.match(hub, /data-testid="settings-advanced-toggle"[\s\S]*?min-h-12/);
  assert.match(hub, /paddingTop: 'env\(safe-area-inset-top, 0px\)'/);
  const pkg = JSON.parse(readFileSync('package.json','utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json','utf8'));
  const gradle = readFileSync('android/app/build.gradle','utf8');
  assert.ok(Number(pkg.version.split('.').at(-1)) >= 81, 'Phase423 baseline or newer');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.ok(gradle.includes(`versionName "${pkg.version}"`));
  assert.ok(Number(gradle.match(/versionCode\s+(\d+)/)?.[1]) >= 128);
});
