import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/index.css', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
const watermark = readFileSync('src/components/GlobalAppWatermark.tsx', 'utf8');
const kundli = readFileSync('src/components/KundliManagerView.tsx', 'utf8');
const math = readFileSync('src/engine/brandWatermark.ts', 'utf8');
const phase425Start = css.indexOf('/* Phase 425 — remove opaque white UI layers');
const phase426Start = css.indexOf('/* Phase 426 —');
const patch = css.slice(phase425Start, phase426Start === -1 ? undefined : phase426Start);

test('phase425: kundli birth form background is transparent via app-wide, screen-only surface rule', () => {
  assert.match(kundli, /data-smart-search-form=\{isPlaceDropdownOpen/);
  assert.match(kundli, /className="bg-white rounded-2xl p-3 sm:p-4 border border-\[#E2ECE8\] shadow-xs space-y-2"/);
  assert.match(patch, /@media screen\s*\{/);
  assert.match(patch, /#main-content :is\(div, form, section, article, header/);
  assert.match(patch, /\[class~="bg-white"\]/);
  assert.match(patch, /background-color: transparent !important;/);
});

test('phase425: watermark remains a single non-interactive layer and neutral card variables are transparent', () => {
  assert.equal(app.match(/<GlobalAppWatermark\s*\/>/g)?.length, 1);
  assert.match(watermark, /pointer-events-none select-none/);
  assert.match(patch, /--jgb-card-fill: transparent;/);
  assert.match(patch, /--appearance-panel: transparent;/);
  assert.match(patch, /\.jgb-service-card/);
  assert.match(patch, /background: transparent !important;/);
});

test('phase425: inputs, menus and navigation stay readable and tappable', () => {
  assert.match(patch, /--jgb-watermark-field-fill: rgb\(240 249 245 \/ 44%\);/);
  assert.match(patch, /--jgb-watermark-chrome-fill: rgb\(246 251 249 \/ 52%\);/);
  assert.match(patch, /:is\(input, select, textarea, button\)/);
  assert.match(patch, /\[data-testid="bottom-navigation-bar"\]/);
  assert.doesNotMatch(patch, /pointer-events:\s*none/);
  assert.match(app, /id="main-content"/);
});

test('phase425: colored warnings, PDF print pages, splash and chart geometry remain protected', () => {
  assert.match(patch, /not\(\.kundli-document-page\)/);
  assert.match(patch, /@media screen/);
  assert.doesNotMatch(patch, /\.kundli-document-page::before/);
  assert.doesNotMatch(patch, /\bsvg\b/);
  assert.doesNotMatch(patch, /bg-rose-50|bg-amber-50/);
  assert.match(app, /if \(showSplash\)\s*\{\s*return <PersonalizedSplashScreen/);
  assert.match(css, /@media print\s*\{[\s\S]*?\.brand-global-watermark \{ display: none !important; \}/);
  assert.match(math, /pdfOpacity: 0\.05/);
});

test('phase425: Panchang neutral panels are permeable but semantic timing colors are not replaced', () => {
  assert.match(patch, /\.app-readable-shell \.dp-shell/);
  assert.match(patch, /--dp-panel: rgb\(246 251 249 \/ 7%\);/);
  assert.doesNotMatch(patch, /--dp-accent:/);
  assert.doesNotMatch(patch, /--dp-deep:/);
});
