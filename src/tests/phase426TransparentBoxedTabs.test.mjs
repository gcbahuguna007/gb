import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(p, 'utf8');
const css = read('src/index.css');
const patch = css.slice(css.indexOf('/* Phase 426 —'));
const app = read('src/App.tsx');
const kundli = read('src/components/KundliManagerView.tsx');
const nav = read('src/components/BottomNavigationBar.tsx');

test('Phase426: all ordinary light input surfaces and Chrome stay fully clear for watermark', () => {
  assert.match(patch, /--jgb-watermark-field-fill: transparent;/);
  assert.match(patch, /--jgb-watermark-chrome-fill: transparent;/);
  assert.match(patch, /#main-content :is\(input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\), select, textarea\)/);
  assert.match(patch, /\[data-testid="app-main-header"\]/);
  assert.match(patch, /\[data-testid="bottom-navigation-bar"\]/);
  assert.match(patch, /background: transparent !important;/);
  assert.match(patch, /--dp-panel: transparent;/);
});

test('Phase426: clear square boxed tabs have strong selected border and visible state', () => {
  assert.match(patch, /\[role="tablist"\] button/);
  assert.match(patch, /border: 1\.5px solid var\(--jgb-square-tab-border\) !important;/);
  assert.match(patch, /border-radius: 7px !important;/);
  assert.match(patch, /\[aria-selected="true"\]/);
  assert.match(patch, /\[data-active="true"\]/);
  assert.match(patch, /border: 2px solid var\(--jgb-square-tab-active, #0f766e\) !important;/);
  assert.match(patch, /inset 0 -3px 0 var\(--jgb-heading-border/);
  assert.match(kundli, /data-testid="kundli-category-paramparik"\s*data-active=\{isParamparikHighlighted\}/);
  assert.match(kundli, /data-testid=\{`kundli-category-\$\{cat.key.toLowerCase\(\)\}`\}\s*data-active=\{isActive\}/);
});

test('Phase426: navigation item boxes are still five columns and active location remains correct', () => {
  assert.match(nav, /gridTemplateColumns: 'repeat\(5, minmax\(0, 1fr\)\)'/);
  assert.match(nav, /aria-current=\{isActive \? 'page' : undefined\}/);
  assert.match(patch, /\[data-testid="bottom-navigation-bar"\] button\[aria-current="page"\]/);
  assert.match(patch, /gap: 3px;/);
});

test('Phase426: section headings are visually distinguished without opaque fill', () => {
  assert.match(patch, /:is\(h1, h2\)/);
  assert.match(patch, /:is\(h3, h4, legend\)/);
  assert.match(patch, /border-inline-start: 4px solid/);
  assert.match(patch, /border-inline-start: 3px solid/);
  assert.match(kundli, /className="jgb-visual-heading/);
});

test('Phase426: all key non-ARIA tab families have stable selectors/active states', () => {
  const panchang = read('src/components/DailyPanchangView.tsx');
  const posters = read('src/components/SanatanPostStudio.tsx');
  const engines = read('src/components/OmniEngineSynthesisView.tsx');
  const numerology = read('src/components/AdvancedNumerologyView.tsx');
  assert.match(panchang, /data-testid="panchang-hora-tablist"/);
  assert.match(panchang, /data-active=\{horaTab === 'day'\}/);
  assert.match(panchang, /data-active=\{horaTab === 'night'\}/);
  assert.match(posters, /data-testid="sanatan-post-tabbar"/);
  assert.match(posters, /data-active=\{activeTab === 'history'\}/);
  assert.match(engines, /data-testid=\{`omni-tab-\$\{t.id\}`\}\s*data-active=\{isActive\}/);
  assert.match(numerology, /numerology-inner-tabs-mulank/);
  for (const item of ['panchang-hora-tablist', 'sanatan-post-tabbar', 'numerology-inner-tabs-', 'numerology-subtab-grid']) {
    assert.ok(patch.includes(item), `Missing tab styling for ${item}`);
  }
});

test('Phase426: print, splash, safety warnings and one app watermark are preserved', () => {
  const w = read('src/components/GlobalAppWatermark.tsx');
  assert.equal(app.match(/<GlobalAppWatermark\s*\/>/g)?.length, 1);
  assert.match(w, /pointer-events-none select-none/);
  assert.match(patch, /@media screen/);
  assert.doesNotMatch(patch, /\b@media print\b|\.kundli-document-page::before/);
  assert.match(patch, /:not\(\[role="alert"\]\)/);
  assert.match(patch, /not\(\.kundli-document-page \*\)/);
  assert.match(app, /if \(showSplash\)\s*\{\s*return <PersonalizedSplashScreen/);
});

test('Phase426: package and Android version consistent', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const gradle = read('android/app/build.gradle');
  // SemVer progresses beyond 1.46.x in Phase457+, without weakening synchronization.
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  const [major, minor] = pkg.version.split('.').map(Number);
  assert.ok(major > 1 || (major === 1 && minor >= 46));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const androidName = gradle.match(/versionName "([^"]+)"/);
  const androidCode = gradle.match(/versionCode (\d+)/);
  assert.equal(androidName?.[1], pkg.version);
  assert.ok(Number(androidCode?.[1]) >= 136);
});
