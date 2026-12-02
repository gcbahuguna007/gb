import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatPdfCoordinate, lagnaNakshatraPada } from '../engine/pdfPrintDisplayUtils.mjs';

const studio = readFileSync('src/components/AdminPDFStudio.tsx', 'utf8');
const preview = readFileSync('src/components/Kundli46PageDocument.tsx', 'utf8');

test('Southern/Western coordinates are normalized with correct hemisphere and carry', () => {
  assert.equal(formatPdfCoordinate(30.9, 'latitude'), '30° 54′ N');
  assert.equal(formatPdfCoordinate(-33.8688, 'latitude'), '33° 52′ S');
  assert.equal(formatPdfCoordinate(-73.9352, 'longitude'), '73° 56′ W');
  assert.equal(formatPdfCoordinate(77.9999, 'longitude'), '78° 00′ E');
  assert.equal(formatPdfCoordinate(NaN, 'latitude'), '—');
  assert.equal(formatPdfCoordinate(-100, 'latitude'), '100° 00′ S');
  assert.equal(formatPdfCoordinate(77, 'other'), '—');
});

test('Lagna nakshatra pada is calculated from longitude rather than constant 2', () => {
  assert.equal(lagnaNakshatraPada(0), '1');
  assert.equal(lagnaNakshatraPada(3.3), '1');
  assert.equal(lagnaNakshatraPada(3.5), '2');
  assert.equal(lagnaNakshatraPada(6.7), '3');
  assert.equal(lagnaNakshatraPada(13.2), '4');
  assert.equal(lagnaNakshatraPada(360), '1');
  assert.equal(lagnaNakshatraPada(NaN), '—');
});

test('preview does not invent missing varga D9 or D60 charts', () => {
  assert.match(preview, /A missing D-chart must never silently duplicate D1/);
  assert.match(preview, /return null;/);
  assert.match(preview, /d9 \? <NorthIndianSmallChart/);
  assert.match(preview, /vData \? \(/);
  assert.match(preview, /इस वर्ग की गणना उपलब्ध नहीं है/);
  assert.doesNotMatch(preview, /map: buildHousePlanetsMap\(ascendant\.signIndex, planets\)\s*\};\s*\};/);
});

test('updated family details are visible in both HTML preview and PDF export', () => {
  assert.match(studio, /familyDetails: Object\.values\(birthPageFamily\)/);
  assert.match(studio, /familyDetails:filledFamily\|\|precalculatedReport\.familyDetails/);
  assert.match(preview, /input\.familyDetails\.fatherName/);
  assert.match(preview, /input\.familyDetails\.gotra/);
});

test('print via browser Ctrl+P synchronously expands all active pages', () => {
  assert.match(studio, /window\.addEventListener\('beforeprint', beforePrint\)/);
  assert.match(studio, /flushSync\(\(\) => setViewAllPages\(true\)\)/);
  assert.match(studio, /window\.removeEventListener\('beforeprint', beforePrint\)/);
  assert.match(studio, /Array\.from\(\{ length: activeTotalPages \}/);
});

test('cover only shows provided branding contact; saved report timestamp cannot masquerade as live transit', () => {
  assert.match(preview, /input\.branding\?\.phone &&/);
  assert.doesNotMatch(preview, /\+919717734992/);
  assert.match(studio, /phone: selectedProfile\.showPhone \? selectedProfile\.phone : ''/);
  assert.match(studio, /disabled=\{Boolean\(precalculatedReport\)\}/);
  assert.match(studio, /generatedAtIso: precalculatedReport\.generatedAtIso \|\| reportAsOfUtc/);
});


test('saved source report values are prioritized and Sripati Bhava planets use computed houses', () => {
  const engine = readFileSync('src/engine/kundli46PageEngine.ts', 'utf8');
  assert.match(engine, /sourceReport\?\.planets/);
  assert.match(engine, /sourceReport\?\.dasha/);
  assert.match(engine, /sourceReport\?\.shadbala/);
  assert.match(engine, /sourceReport\?\.vargaCharts/);
  assert.match(studio, /\}, precalculatedReport\);/);
  assert.match(engine, /const sripatiPlanets = sripatiChart\.planets/);
  assert.match(preview, /buildBhavaPlanetsMap\(data\.sripatiPlanets/);
  assert.match(engine, /map\[p\.house\]\.push/);
});

test('PDF UI explains the binary PDF is not a 46-page clone of the HTML print preview', () => {
  assert.match(studio, /data-testid="pdf-renderer-difference-note"/);
  assert.match(studio, /सटीक 46-पृष्ठीय PDF के लिए सिस्टम प्रिंट/);
  assert.match(studio, /वैकल्पिक गणना PDF/);
});
