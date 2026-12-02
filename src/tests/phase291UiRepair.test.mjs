import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(name, 'utf8');
const css = read('src/index.css');
const home = read('src/components/HomePageHub.tsx');
const picker = read('src/components/SmartBirthplaceSearch.tsx');
const menu = read('src/components/ScreenExportMenu.tsx');
const matching = read('src/components/KundliMatchmakingView.tsx');
const focus = read('src/hooks/useFullscreenDialogFocus.ts');
const app = read('src/App.tsx');
function rule(selector) {
  const start = css.indexOf(selector + ' {');
  assert.notEqual(start, -1, `missing CSS rule ${selector}`);
  return css.slice(start, css.indexOf('}', start) + 1);
}

test('Phase291: primary card padding and corner radius obey inline customization', () => {
  const block = rule('[data-testid="home-primary-grid"] .jgb-service-card');
  assert.doesNotMatch(block, /(?:padding|border-radius):[^;]*!important/);
  assert.doesNotMatch(css, /\.jgb-service-card\s*\{\s*padding: 9px !important/);
  assert.match(home, /padding: `\$\{cardTokens\.paddingPx\}px`/);
  assert.match(home, /borderRadius: `\$\{cardTokens\.cornerRadiusPx\}px`/);
});

test('Phase291: Settings tools respect custom padding, radius and minHeight', () => {
  const block = rule('[data-testid="setting-fullscreen-page"] .jgb-tool-card');
  assert.doesNotMatch(block, /(?:min-height|padding|border-radius):[^;]*!important/);
  assert.doesNotMatch(css, /\.jgb-tool-card\s*\{\s*min-height: 76px !important/);
  assert.match(home, /minHeight: `\$\{Math\.max\(44, btnTokens\.heightPx\)\}px`/);
  assert.match(home, /borderRadius: `\$\{btnTokens\.cornerRadiusPx\}px`/);
});

test('Phase291: one shared layered focus trap handles Tab, Shift+Tab, Escape, inert and restore', () => {
  for (const invariant of [
    'dialogStack.push(entry)', 'applyDialogIsolation()', "event.key === 'Escape'",
    "event.key === 'Tab'", 'event.shiftKey', 'last.focus()', 'first.focus()',
    "document.addEventListener('focusin'", 'sibling.inert = true',
    "document.body.style.overflow = 'hidden'", 'destination.focus({ preventScroll: true })'
  ]) assert.ok(focus.includes(invariant), `missing ${invariant}`);
  assert.match(focus, /closest\('\[role="menu"\]'\)/);
});

test('Phase291: Settings dialog uses shared hook and initial focus on back button', () => {
  assert.match(home, /useFullscreenDialogFocus\(isSettingOpen, settingDialogRef, handleCloseSettingFullScreen, settingTriggerRef\)/);
  assert.match(home, /ref=\{settingDialogRef\}/);
  assert.match(home, /data-testid="setting-fullscreen-back-btn"\s*data-dialog-initial-focus/);
  assert.match(home, /aria-modal="true"/);
});

test('Phase291: birthplace picker is layered, focus-safe and buttons meet 44px', () => {
  assert.match(picker, /useFullscreenDialogFocus\(isOpen, birthplaceDialogRef/);
  assert.match(picker, /ref=\{birthplaceDialogRef\}/);
  assert.match(picker, /data-testid=\{`\$\{testIdPrefix\}-back-btn`\}\s*data-dialog-initial-focus/);
  assert.match(picker, /className="w-11 h-11/);
  assert.match(picker, /className="absolute right-0 top-1\/2 -translate-y-1\/2 w-11 h-11/);
  assert.match(picker, /min-h-11 px-2.5 py-1.5/);
});

test('Phase291: matching result isolates the duplicate header export menu behind its modal', () => {
  assert.match(matching, /useFullscreenDialogFocus\(/);
  assert.match(matching, /data-testid="matchmaking-fullscreen-result"\s*role="dialog"\s*aria-modal="true"/);
  assert.match(matching, /data-testid="matchmaking-result-back-btn"\s*data-dialog-initial-focus/);
  assert.match(matching, /<ScreenExportMenu screen="matching"/);
});

test('Phase291: PDF and AI overflow menu supports arrow keys, focus restoration and 44px', () => {
  for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Tab']) assert.ok(menu.includes(key));
  assert.match(menu, /aria-haspopup="menu" aria-expanded=\{open\}/);
  assert.match(menu, /ref=\{menuRef\} role="menu"/);
  assert.match(menu, /ref=\{triggerRef\}/);
  assert.match(menu, /className="jgb-export-trigger w-11 h-11/);
  assert.match(menu, /className="jgb-export-item w-full min-h-11/);
  assert.match(menu, /SCREEN_EXPORT_EVENT/);
});

test('Phase291: mobile responsive header, contrast indicator and category scrolling', () => {
  assert.match(app, /data-current-screen=\{currentScreen\}/);
  assert.match(css, /max-width: 359px/);
  assert.match(css, /max-width: 479px/);
  assert.match(css, /\[data-testid="setting-tools-category-scroll"\]::-webkit-scrollbar/);
  assert.match(css, /\[data-testid\$="-active-indicator"\]/);
  assert.match(css, /var\(--appearance-accent, #0F766E\)/);
  assert.match(home, /data-testid="settings-quick-tools"/);
  assert.ok(home.includes("data-testid={`settings-group-toggle-${group.id}`}"));
  assert.doesNotMatch(home, /jgb-tool-card__description[^\n]*line-clamp-2/);
});

test('Phase291: original PDFs keep independent Noto font and export-screen rules', () => {
  assert.match(css, /\.kundli-document-page, \.kundli-document-page \.font-devanagari/);
  assert.match(app, /allowsChartExportMenu\(currentScreen\)/);
  assert.doesNotMatch(home, /id: 'pdf'/);
});
