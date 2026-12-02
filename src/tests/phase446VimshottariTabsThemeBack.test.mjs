/** Fast source integration gates; actual click/mobile/Back UI tests live in validation/phase446. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { planets, cycle, duration } from '../engine/vimshottariReference.mjs';
const read = path => readFileSync(path, 'utf8');
const view = read('src/components/VimshottariToolView.tsx');
const css = read('src/index.css');
const app = read('src/App.tsx');

test('Phase446: 9 real tab controls at each of 3 Vimshottari levels', () => {
  assert.deepEqual(cycle(0).map(i=>planets[i].name), ['सूर्य','चन्द्र','मंगल','राहु','बृहस्पति','शनि','बुध','केतु','शुक्र']);
  for (const marker of ['role="tablist"','role="tab"','aria-selected=','aria-controls=','role="tabpanel"','ArrowRight','ArrowLeft','Home','End','data-testid={`dasha-tabs-${level}`}'])
    assert.ok(view.includes(marker), `missing ${marker}`);
  for (const level of ['maha','antar','pratyantar']) assert.ok(view.includes(`level="${level}"`));
  assert.match(view, /setAntar\(null\);\s*setPratyantar\(null\)/);
  assert.equal(duration([0]), '6 वर्ष');
  assert.equal(duration([0,0]), '3 मास 18 दिन');
});

test('Phase446: all visible dasha colors use dynamic appearance tokens', () => {
  const rules=css.slice(css.indexOf('/* Phase 446:'));
  for (const token of ['--appearance-ink','--appearance-accent','--appearance-panel','--appearance-active','--appearance-muted','--appearance-border','--appearance-border-width','--appearance-button-radius'])
    assert.ok(rules.includes(`var(${token}`), `missing ${token}`);
  assert.doesNotMatch(view, /#[0-9a-f]{3,8}\b/i);
  assert.match(rules, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(rules, /@media screen and \(min-width: 620px\)/);
});

test('Phase446: app gives nested Dasha first refusal of Android Back', () => {
  assert.match(app, /window\.dispatchEvent\(new Event\('jyotish_vimshottari_back', \{ cancelable: true \}\)\)/);
  assert.ok(app.indexOf('jyotish_vimshottari_back') < app.indexOf("if (currentScreen.startsWith('tools-'))"));
  assert.match(view, /window\.addEventListener\('jyotish_vimshottari_back'/);
  assert.match(view, /event\.preventDefault\(\)/);
  assert.ok(existsSync('validation/phase446/e2e_vimshottari_ui.py'));
  assert.ok(existsSync('test-pages/vimshottari.html'));
});
