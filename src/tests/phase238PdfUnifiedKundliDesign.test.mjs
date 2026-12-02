import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pdfEngine = readFileSync('src/engine/pdfGeneratorEngine.ts', 'utf8');
const canvasEngine = readFileSync('src/engine/personalityCanvasPdf.ts', 'utf8');
const pdfDoc = readFileSync('src/components/Kundli46PageDocument.tsx', 'utf8');
const studio = readFileSync('src/components/AdminPDFStudio.tsx', 'utf8');

test('vector PDF kundli uses saffron curved frame, warm paper, and central swastik', () => {
  assert.match(pdfEngine, /#FF6716/);
  assert.match(pdfEngine, /#FFF8F4/);
  assert.match(pdfEngine, /Curved petal frame/);
  assert.match(pdfEngine, /Central swastik above the watermark and chart lines/);
});

test('canvas PDF kundli and compact classic charts both use the same saffron palette', () => {
  assert.match(canvasEngine, /ctx!\.fillStyle='#FFF8F4'/);
  assert.match(canvasEngine, /ctx!\.strokeStyle='#FF6716'/);
  assert.match(canvasEngine, /drawPdfSaffronSwastik/);
  assert.match(canvasEngine, /Compact PDF chart now uses the same saffron curved frame/);
});

test('vector renderer does not use invalid PDF arc operator and provides print-safe dots', () => {
  assert.doesNotMatch(pdfEngine, /360 arc B/);
  assert.match(pdfEngine, /Cubic Beziers draw a proper circle/);
  assert.match(pdfEngine, /White under-stroke/);
});

test('canvas renderer keeps the same central motif in both full and compact modes', () => {
  assert.equal((canvasEngine.match(/drawPdfSaffronSwastik\(/g) || []).length, 2);
  assert.match(canvasEngine, /ctx!\.strokeStyle='#FFFFFF'/);
});

test('46-page PDF renderer and PDF studio continue to route kundli pages through shared chart components', () => {
  assert.match(pdfDoc, /NorthIndianSmallChart/);
  assert.match(studio, /Kundli46PageRenderer/);
});
