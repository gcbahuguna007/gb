import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = process.cwd();
const engine = readFileSync(`${root}/src/engine/brandWatermark.ts`, 'utf8');
const css = readFileSync(`${root}/src/index.css`, 'utf8');
const layer = readFileSync(`${root}/src/components/GlobalAppWatermark.tsx`, 'utf8');
const charts = readFileSync(`${root}/src/components/SvgBrandWatermark.tsx`, 'utf8');

test('Phase442: screen watermark visibly increases without going beyond safe opacity', () => {
  assert.match(engine, /pageOpacity:\s*0\.10,/);
  assert.match(css, /--brand-screen-opacity:\s*0\.10;/);
  assert.match(engine, /Math\.min\(0\.12, value\)/);
  assert.match(layer, /opacity: settings\.pageOpacity/);
});
test('Phase442: chart watermark rises gently while the PDF print opacity remains unchanged', () => {
  assert.match(engine, /kundliOpacity:\s*0\.07,/);
  assert.match(engine, /pdfOpacity:\s*0\.05,/);
  assert.match(charts, /settings\.kundliOpacity \* opacityScale/);
  assert.match(css, /--brand-print-opacity:\s*0\.055;/);
});
test('Phase442: old default configuration is migrated once, and personal settings are preserved', () => {
  assert.match(engine, /saved\.pageOpacity === 0\.075 && saved\.kundliOpacity === 0\.06/);
  assert.match(engine, /BRAND_WATERMARK_VISIBILITY_MIGRATION_KEY/);
  assert.match(engine, /store\.setItem\(BRAND_WATERMARK_STORAGE_KEY, JSON\.stringify\(saved\)\)/);
});
test('Phase442: background watermark remains non-interactive', () => {
  assert.match(layer, /pointer-events-none/);
  assert.match(css, /\.page-hub-watermark-surface::before[\s\S]*?pointer-events: none;/);
});
