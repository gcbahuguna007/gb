import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planets, cycle, duration} from '../engine/vimshottariReference.mjs';
const read = x => readFileSync(x,'utf8');
const tools = read('src/components/ToolsView.tsx');
const vim = read('src/components/VimshottariToolView.tsx');
const app = read('src/App.tsx');
const css = read('src/index.css');
const phase447 = css.slice(css.indexOf('/* Phase 447:'));

test('Phase447: correct and consistent visible naming, while deep-link slug stays stable',()=>{
  assert.match(tools, /id: 'tools-vimshottar-dasha', title: 'विंशोत्तरी दशा'/);
  assert.match(app, /'tools-vimshottar-dasha': 'विंशोत्तरी दशा'/);
  assert.doesNotMatch(tools + app, /विंशोत्तर दशा/);
  assert.equal(planets[4].name, 'बृहस्पति');
  assert.deepEqual(cycle(0).map(i=>planets[i].name), ['सूर्य','चन्द्र','मंगल','राहु','बृहस्पति','शनि','बुध','केतु','शुक्र']);
  assert.equal(planets.reduce((total,p)=>total+p.years,0),120);
  assert.equal(duration([4]),'16 वर्ष');
  assert.match(vim,/बृहस्पति को गुरु भी कहते हैं/);
});

test('Phase447: all Tools landing and empty-screen text/borders follow live theme tokens',()=>{
  assert.doesNotMatch(tools, /#[0-9a-fA-F]{3,8}\b/);
  for (const marker of ['tools-page-heading','tools-list-grid','tools-list-entry','tools-entry-arrow','tools-empty-page']) assert.ok(tools.includes(marker), marker);
  for (const marker of ['--appearance-ink','--appearance-muted','--appearance-accent','--appearance-panel','--appearance-border','--appearance-active','--appearance-border-width','--appearance-button-radius'])
    assert.ok(phase447.includes(`var(${marker}`), marker);
  assert.match(phase447, /\.tools-list-entry:focus-visible/);
  assert.match(phase447, /\.tools-list-entry:active/);
});

test('Phase447: selected reference periods show separately bordered durations, never birth calculations/dates',()=>{
  for (const level of ['maha','antar','pratyantar']) {
    assert.ok(vim.includes(`'${level}'`));
    assert.ok(phase447.includes(`data-level="${level}"`));
  }
  assert.match(vim, /data-testid="dasha-selection-summary"/);
  assert.match(vim, /data-testid=\{`dasha-summary-\$\{level\}`\}/);
  assert.match(vim, /चयनित \$\{LABELS\[level\]\}/);
  for (const style of ['solid', 'double', 'dashed']) assert.ok(phase447.includes(`border-style: ${style};`));
  assert.doesNotMatch(vim + read('src/engine/vimshottariReference.mjs'), /from ['"].*dashaEngine|birthDate|startDate|endDate|new Date\(/i);
  assert.match(vim,/यह केवल ग्रहों की दशा-अवधि जानने की स्वतंत्र सारणी/);
  assert.match(vim,/आरम्भ\/समाप्ति तिथि/);
});

test('Phase447: package version and Android build version are in sync',()=>{
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.ok(Number(pkg.version.split('.')[1]) >= 47, 'minimum supported Phase447+ version');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.ok(Number(read('android/app/build.gradle').match(/versionCode (\d+)/)?.[1])>=151);
  assert.ok(read('android/app/build.gradle').includes(`versionName "${pkg.version}"`));
});
