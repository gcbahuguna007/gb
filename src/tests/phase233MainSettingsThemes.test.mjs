import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPEARANCE_PALETTES, DEFAULT_APPEARANCE, applyAppearance, loadAppearance, saveAppearance } from '../engine/appearancePreferences.ts';
const text = p => readFileSync(p, 'utf8');

function mockedBrowser(fn) {
  const old = { localStorage: globalThis.localStorage, document: globalThis.document, window: globalThis.window };
  const stored = new Map(); const vars = new Map(); const dataset = {};
  globalThis.localStorage = { getItem: k => stored.get(k) ?? null, setItem: (k,v) => stored.set(k,String(v)), removeItem: k => stored.delete(k) };
  globalThis.document = { documentElement: { style: { setProperty: (k,v) => vars.set(k,v) }, dataset } };
  globalThis.window = { dispatchEvent: () => true };
  try { return fn({stored,vars,dataset}); }
  finally { Object.assign(globalThis,old); }
}

test('Phase233: all four offline themes apply valid, distinct root tokens and restore after reload', () => mockedBrowser(({ vars, dataset }) => {
  const paletteNames = ['classic','royal','indigo','rose'];
  const unique = new Set();
  for (const name of paletteNames) {
    saveAppearance({ ...DEFAULT_APPEARANCE, palette: name, textScale: 120 });
    assert.equal(loadAppearance().palette, name);
    assert.equal(dataset.appearancePalette, name);
    assert.equal(vars.get('--appearance-accent'), APPEARANCE_PALETTES[name].accent);
    assert.equal(vars.get('--appearance-text-scale'), '1.2');
    unique.add(vars.get('--appearance-accent'));
  }
  assert.equal(unique.size, 4);
  applyAppearance({ ...DEFAULT_APPEARANCE, palette: 'indigo', contrast:'high', density:'comfortable', corners:'round', buttonShape:'pill', borders:'strong', motion:'reduced' });
  assert.equal(vars.get('--appearance-border'), APPEARANCE_PALETTES.indigo.accent);
  assert.equal(vars.get('--appearance-density'), '1.15');
  assert.equal(vars.get('--appearance-radius'), '22px');
  assert.equal(vars.get('--appearance-button-radius'), '999px');
  assert.equal(vars.get('--appearance-border-width'), '2px');
  assert.equal(dataset.appearanceMotion, 'reduced');
  // Applying a preview must not modify the persisted choice.
  assert.equal(loadAppearance().palette, 'rose');
}));

test('Phase233: main settings is accessible from all ordinary app screens', () => {
  const app = text('src/App.tsx');
  const hub = text('src/components/HomePageHub.tsx');
  assert.match(app, /data-testid="app-header-main-settings-btn"/);
  assert.match(app, /onClick=\{openMainSettings\}/);
  assert.match(app, /#setting/);
  assert.match(app, /onBack=\{openMainSettings\}/);
  assert.match(hub, /data-testid="setting-fullscreen-page"/);
  assert.match(hub, /data-testid="main-settings-directory-content"/);
  assert.match(hub, /<MainSettingsAppearance/);
});

test('Phase233: directory gives access to every declared app module without losing old tools', () => {
  const hub = text('src/components/HomePageHub.tsx');
  const directory = hub.slice(hub.indexOf('const SETTING_TOOLS = useMemo('),hub.indexOf('const orderedPrimaryModules'));
  const otherIDs = [...directory.matchAll(/\bid: '([^']+)'/g)].map(m=>m[1]);
  assert.equal(new Set(otherIDs).size, otherIDs.length, 'standalone tool IDs must be distinct');
  for (const id of ['customize','btr','audit','backup','eclipse','special-chakra','omni-engine','performance','cosmic-time','prashna','bnn','numerology']) assert.ok(otherIDs.includes(id),id);
  assert.equal(otherIDs.includes('pdf'),false,'PDF is only in Kundli/Matching top-three-dot menus');
  assert.match(text('src/App.tsx'), /<ScreenExportMenu screen=\{currentScreen as 'kundli' \| 'matching'\} \/>/);
  for (const id of ['kundli','matching','panchang','muhurat','disha','sankalp','post-studio']) assert.match(hub,new RegExp(`id: '${id}'`));
  assert.doesNotMatch(directory,/\.\.\.PRIMARY_MODULES\.map/, "Home primary shortcuts must not be duplicated in Settings");
  assert.match(text('src/engine/homeDashboardEngine.ts'), /id: 'main', label: 'मुख्य सेवाएँ'/);
  assert.match(hub, /distinctHomeTools\(orderedSettingTools\)/);
});

test('Phase233: safe preview/save/cancel, advanced settings, and reset confirmation', () => {
  const quick=text('src/components/MainSettingsAppearance.tsx');
  const studio=text('src/components/AppCustomizationStudio.tsx');
  for (const name of ['classic','royal','indigo','rose']) assert.match(quick,new RegExp(`id: '${name}'`));
  for (const id of ['settings-theme-save','settings-theme-cancel','settings-theme-reset','settings-advanced-customization','settings-quick-font','settings-quick-contrast','settings-quick-text-scale']) assert.ok(quick.includes(`data-testid="${id}"`),id);
  assert.match(quick,/applyAppearance\(next\)/);
  assert.match(quick,/saveAppearance\(draftRef\.current\)/);
  assert.match(quick,/if \(JSON\.stringify\(draftRef\.current\) !== JSON\.stringify\(savedRef\.current\)\)/);
  assert.match(quick,/window\.confirm\(/);
  assert.match(studio,/customize-goto-settings-btn/);
  assert.match(studio,/window\.confirm\('क्या आप सभी कस्टम/);
});

test('Phase233: watermark, print exclusions, and responsive typography remain intact', () => {
  const css = text('src/index.css');
  assert.match(css,/\.page-hub-watermark-surface::before/);
  assert.match(css,/\.kundli-document-page/);
  assert.match(css,/@media print/);
  assert.match(css,/--appearance-density/);
  assert.match(css,/--appearance-button-radius/);
  assert.match(css,/--appearance-border-width/);
  assert.match(css,/Phase 232|Tablet\/Desktop: the saved font-size setting/);
});
