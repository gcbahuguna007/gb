import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const css = read('src/index.css');
const hub = read('src/components/HomePageHub.tsx');
const app = read('src/App.tsx');
const screen = read('src/components/GlobalAppWatermark.tsx');
const engine = read('src/engine/brandWatermark.ts');

test('Phase231: centered, scalable watermark stays behind interactive UI', () => {
  assert.match(app, /<GlobalAppWatermark\s*\/>/);
  assert.equal(app.match(/<GlobalAppWatermark\s*\/>/g)?.length, 1);
  assert.match(app, /app-watermark-open-layout/);
  assert.match(screen, /brand-global-watermark fixed inset-0 z-0 flex items-center justify-center pointer-events-none/);
  assert.match(screen, /width: 'min\(94vw, 960px\)'/);
  assert.match(screen, /height: 'min\(82dvh, 860px\)'/);
  assert.match(css, /\.brand-global-watermark img\s*\{[^}]*object-fit: contain/);
  assert.ok(existsSync('public/assets/aistudio/IMG_20261019_200609_b2560f1b.png'));
});

test('Phase231: watermark opacity is more visible but remains low and user-configurable', () => {
  assert.match(engine, /pageOpacity: 0\.10/);
  assert.match(engine, /Math\.max\(0, Math\.min\(0\.12, value\)\)/);
  assert.match(engine, /globalEnabled: typeof settings\.globalEnabled/);
  assert.match(screen, /opacity: settings\.pageOpacity/);
  assert.match(screen, /--brand-screen-opacity/);
  assert.match(css, /:root\s*\{ --brand-screen-opacity: 0\.10; \}/);
});

test('Phase231/289: service and tools cards retain functionality with legible surfaces', () => {
  assert.match(hub, /data-testid={`home-card-\$\{item\.id\}`}/);
  assert.match(hub, /onClick=\{item\.onClick\}/);
  assert.match(hub, /data-testid="home-card-setting"/);
  assert.match(hub, /onClick=\{handleToggleSettingTab\}/);
  assert.match(hub, /data-testid={`home-tool-\$\{tool\.id\}`}/);
  assert.match(hub, /onClick=\{\(\) => \{\s*handleCloseSettingFullScreen\(\);\s*tool\.onClick\(\)/);
  assert.match(hub, /jgb-service-card/);
  assert.doesNotMatch(hub, /className="home-overview jgb-overview-card/);
  assert.match(css, /\.jgb-service-card\s*\{[\s\S]*?background: var\(--jgb-card-fill\) !important;/);
});

test('Phase231: settings hub has its own centered watermark without hiding close/navigation', () => {
  assert.match(hub, /page-hub-watermark-surface fixed inset-0/);
  assert.match(hub, /data-testid="setting-fullscreen-close-btn"/);
  assert.match(hub, /onClick=\{handleCloseSettingFullScreen\}/);
  assert.match(css, /\.page-hub-watermark-surface::before\s*\{[^}]*background-position: center;/);
  assert.match(css, /\.page-hub-watermark-surface::before\s*\{[^}]*pointer-events: none;/);
  assert.match(css, /\.page-hub-watermark-surface::before\s*\{[^}]*opacity: var\(--brand-screen-opacity\);/);
  assert.match(hub, /data-testid="home-secondary-tools"/);
});

test('Phase231: print and safety-critical chart, form and sensor surfaces excluded', () => {
  assert.match(css, /@media print\s*\{[\s\S]*?\.brand-global-watermark \{ display: none !important; \}/);
  assert.doesNotMatch(css, /#main-content:not\(\[data-app-screen="pdf"\]\)[\s\S]{0,180}:is\(section, article\)\[class\*="bg-white"\]/);
  assert.match(css, /never restyle Kundli/);
  assert.match(css, /@media print/);
  assert.match(css, /\.kundli-document-page:not\(\[data-brand-cover-page\]\)::before/);
});

test('Phase231: Android version advances without changing calculation pipeline', () => {
  const android = read('android/app/build.gradle');
  const currentCode = Number(android.match(/versionCode (\d+)/)?.[1]);
  assert.ok(currentCode >= 42, 'Android versionCode must never decrease below Phase231');
  assert.match(android, /versionName "1\.\d+\.\d+"/);
  assert.ok(existsSync('public/india-places/manifest.json'));
  assert.ok(existsSync('public/world-major-places/manifest.json'));
  assert.ok(existsSync('src/engine/personalityCanvasPdf.ts'));
});
