import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBirthDashaPlanetChain } from '../engine/dashaBirthChainLabel.mjs';

const root = new URL('../../', import.meta.url);
const view = readFileSync(new URL('src/components/KundliManagerView.tsx', root), 'utf8');
const css = readFileSync(new URL('src/index.css', root), 'utf8');
const engine = readFileSync(new URL('src/engine/dashaEngine.ts', root), 'utf8');
const dashaStart = view.indexOf('{/* TAB 3: दशा (Hierarchical');
const dashaEnd = view.indexOf('{/* TAB 4: गोचर', dashaStart);
const dashaUI = view.slice(dashaStart, dashaEnd);
const birth = new Date('1998-12-15T00:00:00.000Z');
const later = new Date('2000-01-01T00:00:00.000Z');
const far = new Date('2001-01-01T00:00:00.000Z');
const valid = (lord, child) => ({lord, startDate:birth, endDate:later, isCurrent:false, ...(child ? {subPeriods:[child]} : {})});

test('Phase427: birth-time planetary chain uses actual three nested birth lords, not current now', () => {
  const maha = valid('Mars', valid('Saturn', valid('Mercury')));
  const current = {lord:'Sun', startDate:later, endDate:far, isCurrent:true};
  assert.equal(getBirthDashaPlanetChain([maha,current], birth),'मं/श/बु');
  assert.equal(getBirthDashaPlanetChain([current,maha],birth),'मं/श/बु');
});

test('Phase427: Yogini labels use actual associated planets, not their Yogini names', () => {
  const mk = (lord,planetLord,child) => ({...valid(lord,child),planetLord});
  const p = mk('Bhramari','Mars',mk('Ulka','Saturn',mk('Bhadrika','Mercury')));
  assert.equal(getBirthDashaPlanetChain([p],birth),'मं/श/बु');
});

test('Phase427: invalid birth date, missing/ambiguous periods never fabricate lords', () => {
  assert.equal(getBirthDashaPlanetChain([],birth),'—');
  assert.equal(getBirthDashaPlanetChain([valid('Mars')],new Date('invalid')),'—');
  assert.equal(getBirthDashaPlanetChain([valid('Mars')],later),'—');
  assert.equal(getBirthDashaPlanetChain([valid('Mars')],birth),'मं');
  assert.equal(getBirthDashaPlanetChain([valid('unknown')],birth),'—');
});

test('Phase427: no balance display and no initial chart instruction remain in Dasha UI', () => {
  assert.doesNotMatch(dashaUI,/गणितीय शेष|महादशा शेष|dasha-birth-balance-precision|dasha-balance-text/);
  assert.doesNotMatch(dashaUI,/कुंडली देखने के लिए दशा लग्न या जन्म लग्न चुनें/);
  assert.match(dashaUI,/getBirthDashaPlanetChain\(/);
  assert.match(dashaUI,/data-testid="dasha-birth-planet-chain"/);
  assert.match(dashaUI,/data-testid="dasha-chart-mode-dashanath"/);
  assert.match(dashaUI,/data-testid="dasha-chart-mode-lagna"/);
  assert.match(engine,/balanceFormattedHindi/);
  assert.match(engine,/remainingDaysExact/);
});

test('Phase427: distinct active maha and antar special border states survive all systems', () => {
  assert.equal((dashaUI.match(/data-testid="dasha-active-mahadasha"/g)||[]).length,2);
  assert.equal((dashaUI.match(/data-testid="dasha-active-antardasha"/g)||[]).length,2);
  assert.match(dashaUI,/data-current-type=\{period\.isCurrent \? \(currentDashaLevel === 1 \? 'mahadasha' : currentDashaLevel === 2 \? 'antardasha'/);
  assert.match(css,/\[data-current-type="mahadasha"\][\s\S]*border: 2px solid #b1802b !important/);
  assert.match(css,/\[data-current-type="antardasha"\][\s\S]*border: 2px solid #0f9278 !important/);
  assert.match(css,/\.jgb-dasha-maha-emphasis/);
  assert.match(css,/\.jgb-dasha-antar-emphasis/);
});

test('Phase427: smaller square scrollable category tabs and dasha breadcrumb, preserving active tab semantics', () => {
  assert.match(view,/const mainTabH = Math\.min\(48, Math\.max\(44, activeConfig\.navigation\.tabHeightPx\)\)/);
  assert.match(view,/const mainTabFont = Math\.min\(15, Math\.max\(12, activeConfig\.navigation\.tabFontSizePx\)\)/);
  assert.match(view,/jgb-kundli-mobile-tabs[^"\n]*overflow-x-auto/);
  assert.match(dashaUI,/jgb-dasha-swipe-tabs[^"\n]*overflow-x-auto/);
  assert.match(dashaUI,/aria-current=\{currentDashaLevel === 1 \? 'step' : undefined\}/);
  assert.match(css,/touch-action: pan-x/);
  assert.match(css,/overscroll-behavior-x: contain/);
  assert.match(css,/background: transparent !important/);
  assert.match(dashaUI,/min-h-\[44px\]/);
  assert.match(dashaUI,/setDashaChartMode\(prev => prev === 'dashanath' \? null : 'dashanath'\)/);
  assert.match(dashaUI,/setDashaChartMode\(prev => prev === 'lagna' \? null : 'lagna'\)/);
});
