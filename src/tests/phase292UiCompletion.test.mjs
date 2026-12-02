import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = path => readFileSync(path, 'utf8');
const app = src('src/App.tsx');
const matching = src('src/components/KundliMatchmakingView.tsx');
const menu = src('src/components/ScreenExportMenu.tsx');
const nav = src('src/components/BottomNavigationBar.tsx');
const css = src('src/index.css');
const packageJSON = JSON.parse(src('package.json'));

test('Phase292: only result overlay owns matching export menu when open', () => {
  assert.match(app, /isMatchingResultOverlayOpen/);
  assert.match(app, /allowsChartExportMenu\(currentScreen\) && !\(currentScreen === 'matching' && isMatchingResultOverlayOpen\)/);
  assert.match(app, /addEventListener\(MATCHING_RESULT_VISIBILITY_EVENT, onVisibility\)/);
  assert.match(matching, /detail: \{ open: isMatchingResultVisible \}/);
  assert.match(matching, /detail: \{ open: false \}/);
  assert.match(matching, /<ScreenExportMenu screen="matching"/);
  assert.match(menu, /export const MATCHING_RESULT_VISIBILITY_EVENT/);
  assert.match(src('src/hooks/useFullscreenDialogFocus.ts'), /exportRoot\?\.querySelector\('\[aria-expanded=\"true\"\]'\)/);
});

test('Phase292: matching modal returns focus to its submit button', () => {
  assert.match(matching, /ref=\{matchSubmitRef\}/);
  assert.match(matching, /useFullscreenDialogFocus\(\s*isMatchingResultVisible,\s*resultsRef,\s*\(\) => setIsResultPageOpen\(false\),\s*matchSubmitRef/);
});

test('Phase292: 5-tab nav measures dynamic height and reserves space for larger Hindi labels', () => {
  assert.match(nav, /ref=\{navRef\}/);
  assert.match(nav, /new ResizeObserver\(update\)/);
  assert.match(nav, /--jgb-bottom-nav-height/);
  assert.match(nav, /jyotish_appearance_updated/);
  assert.match(css, /#main-content \{ padding-bottom: calc\(var\(--jgb-bottom-nav-height, 86px\) \+ 16px\); \}/);
  assert.doesNotMatch(css, /#main-content \{ padding-bottom: calc\(102px/);
});

test('Phase292: all four appearance tokens affect visible nav and export menu UI', () => {
  assert.match(css, /\.jgb-export-trigger\s*\{[^}]*var\(--appearance-accent/s);
  assert.match(css, /\.jgb-export-popover\s*\{[^}]*var\(--appearance-ink/s);
  assert.match(css, /\.jgb-export-item:is\(:hover, :focus-visible\)\s*\{[^}]*var\(--appearance-active/s);
  assert.match(css, /\[data-testid="bottom-navigation-bar"\] button:not\(\[aria-current="page"\]\) :is\(svg, span:not\(\[data-testid\]\)\)\s*\{/);
  assert.match(css, /\[data-testid="app-main-header"\] \[data-testid="app-header-profile-btn"\] > div:first-child/);
});

test('Phase292: 44px header targets and narrow-screen title spacing', () => {
  assert.match(css, /app-main-header"\] button \{ min-width: 44px; min-height: 44px;/);
  assert.match(css, /max-width: 359px/);
  assert.match(css, /brand-logo-emblem-frame"\] \{ display: none/);
  assert.match(menu, /jgb-export-item w-full min-h-11/);
});

test('Phase292: strict release font checks for Noto + optional Vesper and Sumana', () => {
  assert.match(packageJSON.scripts['verify:release-fonts'], /verify:fonts:all/);
  assert.match(packageJSON.scripts['verify:release-preflight'], /verify:release-fonts/);
  assert.match(src('scripts/verify-phase290-user-fonts.mjs'), /verifyUserFonts/);
  assert.match(src('scripts/verify-phase285-fonts.mjs'), /verifyFonts/);
});
