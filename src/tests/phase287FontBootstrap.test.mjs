import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVariableFontUrls, fetchBounded, CSS_URL, TTF_URL } from '../../scripts/setup-phase287-official-noto-fonts.mjs';
import { FONT_ASSETS, validateFontBuffer } from '../../scripts/verify-phase285-fonts.mjs';

const css = `/* devanagari */\n@font-face {font-family: 'Noto Sans Devanagari';font-style: normal;font-weight: 100 900;src: url(https://fonts.gstatic.com/s/deva.woff2) format('woff2');unicode-range: U+0900-097F;}\n/* latin */\n@font-face {font-family: 'Noto Sans Devanagari';font-style: normal;font-weight: 100 900;src: url(https://fonts.gstatic.com/s/latin.woff2) format('woff2');unicode-range: U+0000-00FF;}`;

describe('Phase287 official Noto asset setup', () => {
  it('knows exactly three required PDF/WebView assets', () => {
    assert.deepEqual(FONT_ASSETS, [
      'public/fonts/NotoSansDevanagari-Regular.ttf',
      'public/assets/fonts/NotoSansDevanagari-Variable.woff2',
      'public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2',
    ]);
    assert.equal(new URL(CSS_URL).hostname, 'fonts.googleapis.com');
    assert.equal(new URL(TTF_URL).hostname, 'raw.githubusercontent.com');
  });
  it('extracts Devanagari and Latin variable WOFF2 subsets', () => {
    assert.deepEqual(getVariableFontUrls(css), {
      devanagari: 'https://fonts.gstatic.com/s/deva.woff2',
      latin: 'https://fonts.gstatic.com/s/latin.woff2',
    });
  });
  it('rejects missing subsets, static weights and unknown remote fonts', () => {
    assert.throws(() => getVariableFontUrls(css.replace('/* latin */', '/* unknown */')), /both variable/);
    assert.throws(() => getVariableFontUrls(css.replaceAll('100 900', '400')), /both variable/);
    assert.throws(() => getVariableFontUrls(css.replaceAll('fonts.gstatic.com', 'evil.example')), /both variable/);
  });
  it('does not accept forged font data', () => {
    assert.match(validateFontBuffer(FONT_ASSETS[0], Buffer.alloc(9000)), /signature/);
    assert.match(validateFontBuffer(FONT_ASSETS[1], Buffer.alloc(9000)), /signature/);
  });
  it('rejects nonallowlisted network hosts before any request', async () => {
    let called = false;
    await assert.rejects(fetchBounded('https://example.org/font.woff2', 1000, () => { called = true; }), /Untrusted font host/);
    assert.equal(called, false);
  });
  it('rejects redirects to untrusted domains and too-large payloads', async () => {
    const from = 'https://fonts.gstatic.com/s/safe.woff2';
    await assert.rejects(fetchBounded(from, 2000, async () => ({ url: 'https://evil.example/path', ok:true, headers: new Headers(), body:null })), /redirect/);
    await assert.rejects(fetchBounded(from, 100, async () => ({ url:from, ok:true, headers: new Headers({'content-length': '101'}), body:null })), /too large/);
  });
});
