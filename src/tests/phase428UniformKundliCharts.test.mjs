import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getKundliOverlayVisibility, KUNDLI_OVERLAY_MODE } from '../engine/kundliChartOverlayPolicy.mjs';

const read = (file) => readFileSync(`src/${file}`, 'utf8');
const full = read('components/KundliChart.tsx');
const frame = read('components/KundliSaffronFrame.tsx');
const manager = read('components/KundliManagerView.tsx');
const small = read('components/Kundli46SvgCharts.tsx');
const pdfMap = read('engine/kundli46PageEngine.ts');
const match = read('components/KundliMatchmakingView.tsx');

test('Phase428: chart overlay policy is explicit and keeps ordinary charts uncluttered', () => {
  assert.deepEqual(getKundliOverlayVisibility(), { showAshtakavarga: false, showHouseActivation: false });
  assert.deepEqual(getKundliOverlayVisibility(KUNDLI_OVERLAY_MODE.STANDARD), { showAshtakavarga: false, showHouseActivation: false });
  assert.deepEqual(getKundliOverlayVisibility(KUNDLI_OVERLAY_MODE.NATAL_LAGNA), { showAshtakavarga: true, showHouseActivation: true });
  assert.deepEqual(getKundliOverlayVisibility(KUNDLI_OVERLAY_MODE.ASHTAKAVARGA), { showAshtakavarga: true, showHouseActivation: false });
  assert.deepEqual(getKundliOverlayVisibility('unexpected'), { showAshtakavarga: false, showHouseActivation: false });
});

test('Phase428: shared North Indian saffron frame is thin and transparent', () => {
  assert.match(frame, /KUNDLI_FRAME_STYLE = 'saffron-thin-unified-v2'/);
  assert.match(frame, /strokeWidth="1\.85"/);
  assert.match(frame, /strokeWidth="2\.9"/);
  assert.doesNotMatch(frame, /strokeWidth="6\.5"/);
  assert.doesNotMatch(frame, /stroke=\{KUNDLI_SAFFRON\} strokeWidth="7"/);
  assert.match(frame, /fill="#FFF8F4" fillOpacity="0\.12"/);
  assert.match(full, /data-chart-design="saffron-thin-unified-v2"/);
  assert.match(small, /data-chart-design="saffron-thin-unified-v2"/);
  assert.match(full, /<KundliSaffronFrame>/);
  assert.match(small, /<KundliSaffronFrame size=\{200\}>/);
});

test('Phase428: only original D1 Lagna requests KP actives plus AV points; rotated/non-D1 charts are plain', () => {
  assert.match(manager, /overlayMode=\{activeChartTab === 'lagna' && !displayedChart\.isRotated \? 'natal-lagna' : 'standard'\}/);
  assert.match(manager, /ashtakavarga=\{activeChartTab === 'lagna' && !displayedChart\.isRotated \? d1Ashtakavarga : undefined\}/);
  assert.match(manager, /showHouseActivation=\{activeChartTab === 'lagna' && showHouseActivationPercent\}/);
  assert.match(full, /overlayMode = 'standard'/);
  assert.match(full, /if \(!overlayVisibility\.showAshtakavarga \|\| !ashtakavarga\) return null/);
  assert.match(full, /overlayVisibility\.showHouseActivation && showHouseActivation && houseActivations \? houseActivations\[h\]/);
  assert.match(full, /overlayVisibility\.showHouseActivation && selectedHouseNumber === h/);
  assert.match(full, /data-testid=\{`d1-chart-av-house-\$\{h\}`\}/);
  assert.match(full, /data-testid=\{`kundli-house-kp-badge-\$\{h\}`\}/);
});

test('Phase428: dedicated SAV/BAV chart keeps bindu numbers; no active-house shading', () => {
  assert.equal((manager.match(/overlayMode="ashtakavarga"/g) || []).length, 3);
  assert.match(manager, /ashtakavarga=\{ashtakavarga\}/);
  assert.match(manager, /ashtakavarga=\{buildBavKundliAshtakavarga/);
});

test('Phase428: matching retains both charts without active house shading; Manglik calculations untouched', () => {
  assert.match(match, /data-testid="groom-lagna-chart"/);
  assert.match(match, /data-testid="bride-lagna-chart"/);
  assert.doesNotMatch(match, /highlightManglikMarsHouse=\{true\}/);
});

test('Phase429: vakri/asta signs use * and ^ consistently on full and compact charts', () => {
  assert.match(full, /p\.isCombust && !displayLabel\.includes\('\^'\)/);
  assert.match(full, /\^ = अस्त ग्रह/);
  assert.match(full, /\* = वक्री ग्रह/);
  // Phase461: the small-chart layout delegates label construction to a pure
  // helper so an overflowing A4 house never pushes text into adjacent houses.
  const printLabelHelper = read('engine/chartLabelPresentation.mjs');
  assert.match(small, /compactPrintableHouseLabels\(planets\)/);
  assert.match(printLabelHelper, /point\.retro \? '\*' : ''/);
  assert.match(printLabelHelper, /point\.combust \? '\^' : ''/);
  assert.match(printLabelHelper, /point\.retro \? ' \(वक्री \*\)' : ''/);
  assert.match(printLabelHelper, /point\.combust \? ' \(अस्त \^\)' : ''/);
  assert.match(pdfMap, /combust: Boolean\(p\.isCombust\)/);
  assert.match(read('engine/pdfGeneratorEngine.ts'), /p\.isCombust && !label\.includes\('\^'\)/);
  assert.match(frame, /SvgBrandWatermark|\{children\}/);
});


test('Phase428: alternate PDF vector/canvas kundlis use thin saffron lines without AV/KP overlays', () => {
  const vector = read('engine/pdfGeneratorEngine.ts');
  const canvas = read('engine/personalityCanvasPdf.ts');
  assert.match(vector, /cmds\.push\('1\.25 w'\)/);
  assert.match(vector, /cmds\.push\('0\.85 w'\)/);
  assert.match(canvas, /ctx!\.strokeStyle='#FF6716';ctx!\.lineWidth=1\.15\*scale/);
  assert.match(canvas, /ctx!\.strokeStyle='#FF6716';ctx!\.lineWidth=\.9\*scale/);
});
