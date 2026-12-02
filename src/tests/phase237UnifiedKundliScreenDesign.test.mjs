import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const component = name => readFileSync(join('src/components', name), 'utf8');
const frame = component('KundliSaffronFrame.tsx');
const full = component('KundliChart.tsx');
const small = component('Kundli46SvgCharts.tsx');

test('both interactive and compact kundli use exactly one shared frame artwork', () => {
  assert.match(full, /<KundliSaffronFrame>/);
  assert.match(small, /<KundliSaffronFrame size=\{200\}>/);
  assert.match(full, /data-chart-design="saffron-thin-unified-v2"/);
  assert.match(small, /data-chart-design="saffron-thin-unified-v2"/);
  assert.match(frame, /data-kundli-frame=\{KUNDLI_FRAME_STYLE\}/);
  assert.equal((full.match(/<KundliSaffronFrame>/g) || []).length, 1);
  assert.equal((small.match(/<KundliSaffronFrame size=\{200\}>/g) || []).length, 1);
});

test('reference artwork has curved petals, crossing lines, orange border and central swastika', () => {
  assert.match(frame, /export const KUNDLI_SAFFRON = '#FF6716'/);
  assert.match(frame, /<path d="M 18 18 L 382 382 M 382 18 L 18 382"/);
  assert.match(frame, /C 204 66 280 80 286 124/);
  assert.match(frame, /rx="15" fill="none" stroke=\{KUNDLI_SAFFRON\}/);
  assert.match(frame, /translate\(200 200\)/);
  assert.match(frame, /\[\[-9,-9\],\[9,-9\],\[-9,9\],\[9,9\]\]/);
  assert.ok(frame.indexOf('{children}') < frame.indexOf('Auspicious center'), 'logo must be behind swastika');
});

test('400px main and 200px compact charts preserve identical normalized geometry', () => {
  assert.match(frame, /const scale = size \/ 400/);
  assert.match(frame, /transform=\{`scale\(\$\{scale\}\)`\}/);
  assert.match(full, /viewBox="0 0 400 400"/);
  assert.match(small, /viewBox="0 0 200 200"/);
  assert.match(full, /<SvgBrandWatermark centerX=\{200\} centerY=\{200\}/);
  assert.match(small, /<SvgBrandWatermark centerX=\{200\} centerY=\{200\}/);
});

test('planet/sign calculations and all twelve interactive house hit areas are still present', () => {
  assert.match(full, /const h = \(\(p\.signIndex - ascSignIdx \+ 12\) % 12\) \+ 1/);
  assert.match(full, /houseActivations\[h\]/);
  assert.match(full, /ashtakavarga\.sav/);
  assert.match(full, /onHouseClick\(h, sIdx\)/);
  assert.match(full, /const housePolygons: Record<number, string>/);
  assert.match(small, /const rashiNum = \(\(ascendantSignIndex \+ h - 1\) % 12\) \+ 1/);
  assert.match(small, /\[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12\]\.map/);
});

test('all actual kundli UI call sites use the same two screen renderers', () => {
  const files = readdirSync('src/components').filter(name => name.endsWith('.tsx'));
  const callers = files.filter(name => /<KundliChart\b|<NorthIndianSmallChart\b/.test(component(name)));
  assert.ok(callers.length >= 6, `expected 6+ kundli screens, found ${callers.length}`);
  for (const required of ['KundliManagerView.tsx','KundliMatchmakingView.tsx','PrashnaViewer.tsx','VarshphalView.tsx','BhriguNandiNadiView.tsx','Kundli46PageDocument.tsx']) {
    assert.ok(callers.includes(required), `${required} should use shared renderer`);
  }
  assert.ok(!callers.includes('KundliPanchangVivaranPanel.tsx'), 'Phase371 removes the Nakshatra tab charts from Birth Panchang only');
});

test('Sudarshan chakra remains a circular diagram, not distorted into a 12-house diamond', () => {
  assert.match(small, /export const SudarshanChakraSvg/);
  assert.match(small, /Concentric Circles/);
});
