import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/index.css','utf8');
const view = readFileSync('src/components/DailyPanchangView.tsx','utf8');
const pkg = JSON.parse(readFileSync('package.json','utf8'));
const p297 = css.slice(css.indexOf('Phase297 —'));

test('Phase297: festival heading inherits current appearance but festival result keeps legible contrast', () => {
  assert.match(view, /className="dp-festival-heading /);
  assert.match(view, /className="dp-festival-primary-card /);
  assert.match(p297, /\.dp-festival-hero \.dp-festival-heading\s*\{[^}]*background:\s*var\(--dp-header\)/s);
  assert.match(p297, /\.dp-festival-hero \.dp-festival-primary-card\s*\{[^}]*background:\s*var\(--dp-deep\)/s);
});

test('Phase297: festival format selector exposes named group and pressed states', () => {
  assert.match(view, /data-testid="festival-clock-format-controls" role="group"/);
  assert.match(view, /aria-label="मुहूर्त समय-प्रारूप"/);
  assert.match(view, /aria-pressed=\{timeFormat === id\}/);
});

test('Phase297: primary interactive festival controls meet 44px tap targets', () => {
  assert.match(p297, /\[data-testid="festival-clock-format-controls"\] button\s*\{[^}]*min-height:\s*44px/s);
  assert.match(p297, /\[data-testid="festival-copy-details-btn"\]\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.dp-festival-topbar button\s*\{\s*min-height:\s*44px/);
  assert.match(css, /\.dp-detail \[data-testid\^="time-format-btn-"\]\s*\{\s*min-height:\s*44px/);
});

test('Phase297: selected and unselected time format visibly reflect chosen palette', () => {
  assert.match(p297, /\[data-testid="festival-clock-format-controls"\] button\[aria-pressed="true"\]\s*\{[^}]*var\(--dp-accent\)/s);
  assert.match(p297, /\[data-testid="festival-clock-format-controls"\] button\[aria-pressed="false"\]\s*\{[^}]*var\(--dp-ink\)/s);
  assert.match(p297, /\[data-testid="festival-copy-details-btn"\]\s*\{[^}]*var\(--dp-soft\)/s);
});

test('Phase438: Ekadashi replaces oversized date badges with two accessible tradition buttons', () => {
  assert.match(view, /data-testid="ekadashi-tradition-selector"/);
  assert.match(view, /aria-pressed=\{ekadashiTradition === id\}/);
  assert.match(view, /data-testid="ekadashi-parana-time"/);
});

test('Phase297: truncated festival title still carries its full name', () => {
  assert.match(view, /data-testid="festival-screen-title"\s+title=\{festivalScreenData\.festivalNameHindi\}/);
});

test('Phase297: calculations and pre-existing font/Android release gates remain the same entry points', () => {
  assert.match(view, /calculateFestivalMuhuratScreenData\(/);
  assert.match(pkg.scripts['android:sync'], /verify:fonts:all/);
  assert.ok(pkg.scripts['verify:release-phase296']);
});
