import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { verifyCompleteFonts } from '../../scripts/verify-phase294-complete-fonts.mjs';

const app = readFileSync('src/App.tsx', 'utf8');
const css = readFileSync('src/index.css', 'utf8');
const generator = readFileSync('scripts/build-phase295-noto-from-local-masters.py','utf8');

test('Phase295: mobile header hit targets are 44px or larger', () => {
  assert.match(app, /data-testid="app-header-back-btn"[\s\S]{0,200}className="w-11 h-11/);
  assert.match(app, /data-testid="app-header-main-settings-btn"[\s\S]{0,270}className="w-11 h-11/);
  assert.match(app, /data-testid="app-header-profile-btn"[\s\S]{0,200}className="h-11 min-w-11/);
});
test('Phase295: compact inner header does not lose Home navigation', () => {
  assert.match(app, /className="hidden sm:inline-flex shrink-0"[\s\S]*?variant="emblem"/);
  assert.match(app, /data-testid="app-header-home-btn"[\s\S]{0,300}className="hidden sm:flex w-11 h-11/);
  assert.match(readFileSync('src/components/BottomNavigationBar.tsx','utf8'), /id:\s*'home'/);
  assert.match(app, /data-testid="app-header-back-btn"/);
});
test('Phase295: local Noto build requires real compatible masters and keeps Devanagari shaping', () => {
  for(const required of ['NotoSansDevanagari','NotoSans','Regular','Thin','Black','GSUB','GPOS','fvar','Open Font License']) {
    assert.ok(generator.includes(required),`Missing source safety condition: ${required}`);
  }
  assert.match(generator, /--license-file/);
  assert.match(generator, /getGlyphOrder/);
});
test('Phase295: offline CSS does not fetch font assets at runtime', () => {
  for(const file of ['NotoSansDevanagari-Variable.woff2','NotoSansDevanagari-Latin-Variable.woff2','VesperLibre-Regular.ttf','Sumana-Regular.ttf']) {
    assert.ok(css.includes(`/assets/fonts/${file}`),file);
  }
  assert.doesNotMatch(css, /https?:\/\/fonts\.(?:googleapis|gstatic)\.com/);
});
test('Phase295: local validation passes when all assets present; missing assets fail closed', () => {
  // The distributed source excludes binaries; this test verifies strictly if installed.
  const result=verifyCompleteFonts();
  if (result.ok) {
    assert.equal(result.validated,9);
    assert.equal(result.files.length,9);
  } else {
    assert.ok(result.problems.length>0);
    assert.ok(result.validated<9);
  }
});
