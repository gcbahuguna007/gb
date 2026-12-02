import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(file, 'utf8');
const css = read('src/index.css');
const home = read('src/components/HomePageHub.tsx');
const layout = read('src/engine/customizationEngine.ts');
const app = read('src/App.tsx');

test('Phase289: responsive home cards are aligned and retain saved order and actions', () => {
  assert.match(home, /data-testid="home-primary-grid"/);
  assert.match(home, /orderedPrimaryModules\.map/);
  assert.match(home, /jgb-service-card/);
  assert.match(home, /jgb-service-icon/);
  assert.match(home, /jgb-service-label/);
  assert.match(home, /onClick=\{item\.onClick\}/);
  assert.match(home, /homePrimaryCardsOrder/);
  assert.match(layout, /grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4/);
  assert.match(css, /\[data-testid="home-primary-grid"\] \.jgb-service-card\s*\{[^}]*width: 100%/);
  assert.match(css, /\[data-testid="home-primary-grid"\] \.jgb-service-card\s*\{[^}]*align-self: stretch/);
});

test('Phase289: card sizes, corners and density inherit live appearance preferences', () => {
  assert.match(home, /Math\.max\(102, cardTokens\.heightPx\)/);
  assert.match(home, /cardTokens\.cornerRadiusPx/);
  assert.match(css, /--appearance-radius/);
  assert.match(css, /--cust-card-padding/);
  assert.match(css, /--appearance-density/);
  assert.match(css, /--appearance-border-width/);
  assert.match(css, /var\(--jgb-card-fill\)/);
  assert.match(css, /var\(--appearance-accent\)/);
});

test('Phase289: the all-tools grid provides one column on mobile, more on tablet and desktop', () => {
  assert.match(layout, /case 'row':/);
  assert.match(layout, /case 'list':/);
  assert.match(layout, /context === 'home-secondary'[\s\S]*?grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3/);
  assert.match(home, /data-testid="setting-tools-search-input"/);
  assert.match(home, /data-testid=\{`home-tool-\$\{tool\.id\}`\}/);
  assert.doesNotMatch(home, /jgb-tool-card__description/); // Phase423 removed verbose tool descriptions
  assert.match(css, /\[data-testid="setting-fullscreen-page"\] \.jgb-tool-card\s*\{[^}]*min-height: 74px/);
  assert.match(home, /aria-modal="true"/);
});

test('Phase413: home no longer displays Panchang overview, while the Panchang service stays accessible', () => {
  assert.doesNotMatch(home, /home-overview jgb-overview-card/);
  assert.doesNotMatch(home, /jgb-overview-metric/);
  assert.doesNotMatch(home, /आज का पंचांग/);
  assert.match(home, /id: 'panchang',[\s\S]*?title: 'दैनिक पंचांग'/);
  assert.match(home, /onSelectModule\('panchang'\)/);
});

test('Phase289: removes broad opacity rules while safeguarding PDF, chart and compass rendering', () => {
  assert.doesNotMatch(css, /:is\(section, article\)\[class\*="bg-white"\]/);
  assert.doesNotMatch(css, /:not\(:has\(input, select, textarea, canvas\)\)/);
  assert.match(css, /\.kundli-document-page:not\(\[data-brand-cover-page\]\)::before/);
  assert.match(css, /@media print\s*\{[\s\S]*?\.brand-global-watermark \{ display: none !important; \}/);
  assert.match(app, /<GlobalAppWatermark\s*\/>/);
  assert.match(home, /page-hub-watermark-surface/);
});

test('Phase289: touch, focus, scroll and reduced motion remain accessible', () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media screen and \(max-width: 359px\)/);
  assert.match(css, /@media screen and \(max-width: 639px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\[data-testid="bottom-navigation-bar"\] button:focus-visible/);
  assert.match(home, /aria-expanded=\{isSettingOpen\}/);
});

test('Phase289: only Kundli and Matching have dedicated PDF/AI copy overflow routes', () => {
  const menu = read('src/components/ScreenExportMenu.tsx');
  assert.match(menu, /PDF|pdf/);
  assert.match(menu, /AI Copy|ai.copy|aiCopy/i);
  assert.doesNotMatch(home, /id: 'pdf'/);
  assert.match(css, /\[data-export-restricted="true"\] \{ display: none !important; \}/);
});

test('Phase289: key Muhurat, Sankalp and Matchmaking panels share one non-destructive card system', () => {
  const muhurat = read('src/components/ShubhMuhuratViewer.tsx');
  const sankalp = read('src/components/SankalpViewer.tsx');
  const matching = read('src/components/KundliMatchmakingView.tsx');
  for (const module of [muhurat, sankalp, matching]) assert.match(module, /jgb-module-card/);
  for (const key of ['matchmaking-groom-card', 'matchmaking-bride-card']) assert.match(matching, new RegExp(`data-testid="${key}"`));
  assert.match(css, /#main-content \.jgb-module-card\s*\{[^}]*border-color: var\(--jgb-card-border\) !important;/);
  assert.match(css, /#main-content \.jgb-module-card\s*\{[^}]*background-color: var\(--jgb-card-fill\) !important;/);
  // Explicitly scoped to selected cards: no bulk scaling of kundli/panchang SVG.
  assert.doesNotMatch(css, /\.kundli-document-page[^{]*\{[^}]*transform: scale/);
});
