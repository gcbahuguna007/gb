import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');
const css = readFileSync('src/index.css', 'utf8');

// Source-contract tests supplement, but cannot replace, device/browser QA.
test('Phase293: Daily Panchang theme is scoped to the existing module only', () => {
  assert.match(view, /data-testid="daily-panchang-dashboard"\s+className="dp-shell/);
  assert.match(view, /data-testid="hindu-monthly-calendar-screen"[\s\S]*?className=\{`dp-calendar/);
  assert.match(view, /data-testid="daily-panchang-detail-screen"[\s\S]*?className=\{`dp-detail/);
  assert.match(css, /\.dp-shell\s*\{[\s\S]*?--dp-accent:\s*var\(--appearance-accent/);
  assert.doesNotMatch(css.slice(css.indexOf('Phase293 — Daily Panchang')), /\.kundli-document-page\s*\{/);
});

test('Phase293: all four appearance palettes feed the daily calendar without fixed active colour', () => {
  assert.match(css, /--dp-panel:\s*var\(--appearance-panel/);
  assert.match(css, /--dp-ink:\s*var\(--appearance-ink/);
  assert.match(css, /--dp-line:\s*color-mix/);
  assert.match(css, /\.dp-day-cell\[data-selected="true"\]\s*\{[\s\S]*?var\(--dp-accent\)/);
  assert.match(css, /\.dp-calendar-summary,[\s\S]*?\.dp-detail-summary,[\s\S]*?\.dp-festival-topbar/);
});

test('Phase293: month toolbar has exactly five actual interactive actions and five equal columns', () => {
  const b = view.split('data-testid="hindu-calendar-toolbar"')[1].split('{/* 3. OLIVE-GREEN SUMMARY BANNER')[0];
  const actions = [...b.matchAll(/data-testid="(?:panchang-horizontal-btn|panchang-lunar-system-toggle|panchang-finder-btn|panchang-today-btn|open-selected-date-detail-btn)"/g)];
  assert.equal(actions.length, 5);
  assert.match(b, /grid-cols-5/);
  assert.doesNotMatch(b, /grid-cols-6/);
  assert.match(css, /\.dp-calendar-toolbar\s*\{[^}]*grid-template-columns:\s*repeat\(5,minmax\(0,1fr\)\)/s);
  assert.match(css, /\.dp-calendar-toolbar \.dp-toolbar-action\s*\{[^}]*min-height:\s*68px/s);
});

test('Phase293: calendar date cells distinguish today, selected and non-current month accessibly', () => {
  for (const role of ['data-selected={isSelected}', 'data-today={cell.isToday}', 'data-current-month={cell.isCurrentMonth}', 'aria-pressed={isSelected}', "aria-current={cell.isToday ? 'date' : undefined}"]) {
    assert.ok(view.includes(role), role);
  }
  assert.match(css, /\.dp-day-cell\[data-today="true"\]:not\(\[data-selected="true"\]\)/);
});

test('Phase293: calendar header buttons have 44px touch targets', () => {
  assert.match(css, /\.dp-brand-header \.dp-icon-action, \.dp-icon-action\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/s);
  assert.ok((view.match(/className="dp-icon-action/g) || []).length >= 5);
  assert.match(css, /\.dp-brand-header\s*\{[^}]*flex-wrap:\s*wrap/);
});

test('Phase293: festival summary avoids empty rows and supports keyboard interaction', () => {
  assert.match(view, /selectedFestivalsList\.slice\(0, 3\)/);
  assert.match(view, /'संपूर्ण दैनिक पंचांग देखें'/);
  assert.match(view, /onClick=\{\(\) => \{\s*if \(selectedFestivalsList\.length > 0\)/);
  assert.match(view, /className="dp-feature-band/);
  assert.match(view, /role="button"\s+tabIndex=\{0\}\s+aria-label=\{fName\}\s+onKeyDown=/);
});

test('Phase293: festival list remains navigable and its colours follow selected theme', () => {
  assert.match(view, /data-testid="hindu-monthly-festival-list"\s+className="dp-festival-list"/);
  assert.match(view, /className=\{`dp-festival-row/);
  assert.match(view, /data-testid=\{`month-festival-item-/);
  assert.match(css, /\.dp-festival-row:nth-child\(even\)/);
  assert.match(css, /\.dp-festival-link:is\(:hover,:focus-visible\)/);
});

test('Phase293: daily detail and sunrise/moonrise cards can wrap at small sizes', () => {
  assert.match(view, /data-testid="panchang-detail-banner"\s+className="dp-detail-summary/);
  assert.match(view, /className="dp-sunmoon-card/);
  assert.match(css, /\.dp-sunmoon-card > div\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.dp-detail-time\s*\{[^}]*overflow:\s*visible/);
});

test('Phase293: printed Kundli layout is not recolored; reduced motion is respected', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.dp-shell/);
  assert.match(css, /@media print \{\s*\.dp-shell/);
  assert.match(view, /calculateCompleteDailyPanchangDetail/);
});
