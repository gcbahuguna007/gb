import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = (relative: string) => fs.readFileSync(relative, 'utf8');

test('Phase 62: global mobile Devanagari readability and non-overlapping navigation', async t => {
  await t.test('appearance font scale now actually affects the many fixed 10–14px text utilities', () => {
    const css = source('src/index.css');
    assert.match(css, /var\(--appearance-text-scale, 1\)/);
    assert.match(css, /\[class~="text-\[10px\]"\]/);
    assert.match(css, /\[class~="text-\[12px\]"\]/);
    assert.match(css, /:is\(\.app-readable-shell, \.font-devanagari\) \.text-sm/);
    assert.match(css, /@media \(max-width: 639px\)/);
    assert.match(css, /font-family: var\(--font-devanagari/);
    assert.doesNotMatch(css, /\.app-readable-shell\s*\{[^}]*zoom\s*:/);
  });

  await t.test('header grows with logo and long Hindi title instead of clipping', () => {
    const app = source('src/App.tsx');
    assert.match(app, /data-testid="app-readable-shell" className="app-readable-shell[^"]*min-h-\[100dvh\]/);
    assert.match(app, /min-h-\[72px\] py-2/);
    assert.match(app, /line-clamp-2 break-words/);
    assert.doesNotMatch(app, /max-h-\[60px\]/);
  });

  await t.test('both actual official logo variants honor 70–150% slider without a 100% cap', () => {
    const logo = source('src/components/OfficialBrandLogo.tsx');
    assert.match(logo, /safeLogoScale/);
    assert.match(logo, /Math\.round\(46 \* safeLogoScale\)/);
    assert.match(logo, /width: `clamp\(32px,/);
    assert.match(logo, /Math\.round\(46 \* safeLogoScale\)/);
    assert.match(logo, /data-testid="brand-logo-full-frame"/);
    assert.doesNotMatch(logo, /Math\.min\(1, logoScale\)/);
  });

  await t.test('bottom navigation has legible icons, two-line labels and content-safe height', () => {
    const nav = source('src/components/BottomNavigationBar.tsx');
    assert.match(nav, /min-h-\[76px\]/);
    assert.match(nav, /width: '24px', height: '24px'/);
    assert.match(nav, /whitespace-normal break-words/);
    assert.doesNotMatch(nav, /line-clamp-2 truncate/);
  });

  await t.test('Kundli categories allow wider tabs with 2px legibility boost and scroll', () => {
    const kundli = source('src/components/KundliManagerView.tsx');
    assert.match(kundli, /activeConfig\.navigation\.tabFontSizePx \+ 2/);
    assert.match(kundli, /Math\.max\(64, activeConfig\.navigation\.tabMinWidthPx\)/);
    assert.match(kundli, /overflow-x-auto whitespace-nowrap no-scrollbar/);
    assert.doesNotMatch(kundli, /Math\.min\(13, Math\.max\(12, activeConfig\.navigation\.tabFontSizePx\)\)/);
  });

  await t.test('ashtakoota table can scroll without four cramped text columns overlapping', () => {
    const matching = source('src/components/KundliMatchmakingView.tsx');
    assert.match(matching, /min-w-\[440px\] text-left border-collapse/);
    assert.match(matching, /role="region" aria-label="अष्टकूट 36 गुण मिलान/);
    assert.match(matching, /पूरी तालिका देखने के लिए बाएँ-दाएँ सरकाएँ/);
  });

  await t.test('global customization has live logo and before/after type preview', () => {
    const studio = source('src/components/AppCustomizationStudio.tsx');
    const preferences = source('src/engine/appearancePreferences.ts');
    assert.match(studio, /appearance-live-logo-preview/);
    assert.match(studio, /appearance-live-text-preview/);
    assert.match(studio, /type="range" min="90" max="150" step="5" value=\{appearance\.textScale\}/);
    assert.match(preferences, /bounded\('textScale',90,150\)/);
    assert.match(preferences, /logoScale: 110, font: 'noto', textScale: 105/);
  });
});
