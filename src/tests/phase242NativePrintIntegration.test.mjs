import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const native = read('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java');
const bridge = read('src/engine/capacitorBridge.ts');
const studio = read('src/components/AdminPDFStudio.tsx');
const activity = read('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java');

test('Native PDF print plugin registered, uses the Android print framework with A4', () => {
  assert.match(activity, /registerPlugin\(NativePdfPrintPlugin\.class\)/);
  assert.match(native, /@CapacitorPlugin\(name = "NativePdfPrint"\)/);
  assert.match(native, /@PluginMethod\s+public void printCachedPdf\(/);
  assert.match(native, /getActivity\(\)\.getSystemService\(Context\.PRINT_SERVICE\)/);
  assert.match(native, /\.setMediaSize\(PrintAttributes\.MediaSize\.ISO_A4\)/);
  assert.match(native, /PrintDocumentAdapter/);
  assert.match(native, /printManager\.print\(/);
  assert.match(native, /view\.createPrintDocumentAdapter\(jobName\)/);
  assert.match(native, /printWebView\(PluginCall call\)/);
});

test('Private cache PDF is checked for safe filename and real PDF header', () => {
  assert.match(native, /fileName\.contains\("\/"\)/);
  assert.match(native, /fileName\.contains\("\\\\"\)/);
  assert.match(native, /getCacheDir\(\)/);
  assert.match(native, /getCanonicalFile\(\)/);
  assert.match(native, /file\.isFile\(\)/);
  assert.match(native, /"%PDF-"/);
  assert.doesNotMatch(native, /android\.permission\.WRITE_EXTERNAL_STORAGE/);
  assert.match(bridge, /bytes\[0\] !== 0x25/);
  assert.match(bridge, /directory: Directory\.Cache/);
  assert.match(bridge, /NativePdfPrint\.printCachedPdf\(\{ fileName: filename \}\)/);
});

test('Native adapter streams bytes off UI thread, supports cancellation and errors', () => {
  assert.match(native, /new Thread\(\(\) ->/);
  assert.match(native, /cancellationSignal\.isCanceled\(\)/);
  assert.match(native, /onWriteCancelled\(\)/);
  assert.match(native, /onWriteFailed\(/);
  assert.match(native, /onWriteFinished\(new PageRange\[\]\{PageRange\.ALL_PAGES\}\)/);
  assert.doesNotMatch(native, /Base64\.decode/);
});

test('Android print does not masquerade as PDF save or completed physical print', () => {
  assert.match(studio, /await printHtmlPreviewWithAndroidSystem\(\)/);
  assert.match(studio, /querySelectorAll\('\.pdf-studio-pages \.print-page-break'\)\.length !== activeTotalPages/);
  assert.match(studio, /await printPdfWithAndroidSystem\(bytes, vedicPdfFilename\(reportPayload\)\)/);
  assert.match(studio, /Android प्रिंट संवाद खोला गया/);
  assert.match(studio, /PDF viewer से प्रिंट करें/);
  // Legacy inline print/PDF controls are removed; the authorized menu owns export.
  assert.doesNotMatch(studio, /data-testid="pdf-export-selected-a4"/);
  assert.match(studio, /Android प्रिंट संवाद में “Save as PDF” चुनें/);
  assert.doesNotMatch(studio, /await saveHtmlPreviewPdfToAndroidDownloads/);
  assert.match(studio, /सटीक 46-पृष्ठीय PDF के लिए सिस्टम प्रिंट/);
  assert.match(bridge, /dialogOpened/);
});

test('PDF receives actual open Kundli snapshot, not a rotated screen chart', () => {
  const manager = read('src/components/KundliManagerView.tsx');
  const app = read('src/App.tsx');
  const engine = read('src/engine/pdfGeneratorEngine.ts');
  assert.match(manager, /precalculatedReport: \{/);
  assert.match(manager, /const fullReport = assembleAuthoritativePdfPayload\(\{/);
  assert.match(manager, /includeVargas: true/);
  assert.match(manager, /includeKP: true/);
  assert.match(manager, /vargaCharts: fullReport\.vargaCharts\?\.map/);
  assert.match(manager, /planets: chartData\.planets/);
  assert.match(manager, /houses: chartData\.houses/);
  assert.match(manager, /dasha: dashaData/);
  assert.match(manager, /ashtakavarga: d1Ashtakavarga/);
  assert.match(manager, /const handleKundliPdfMenuExport = \(requestedPages: 18 \| 46\) => \{/);
  assert.match(manager, /if \(natalTimeResolution\.status !== 'RESOLVED'\)/);
  assert.match(manager, /if \(detail\?\.screen !== 'kundli'\) return;/);
  assert.match(manager, /if \(detail\.action === 'pdf-18'\) handleKundliPdfMenuExport\(18\)/);
  assert.doesNotMatch(manager.slice(manager.indexOf('precalculatedReport: {'), manager.indexOf('precalculatedReport: {') + 1200), /displayedChart\.planets/);
  assert.match(engine, /precalculatedReport\?: VedicPdfReportInput/);
  assert.match(app, /precalculatedReport=\{pdfTargetDetails\.precalculatedReport\}/);
});


test('Partial stored varga source recalculates only verified missing D-charts from preserved D1', () => {
  const engine = read('src/engine/kundli46PageEngine.ts');
  assert.match(engine, /import \{ calculateDivisionalChart, isVerifiedVarga, VargaChartResult \}/);
  assert.match(engine, /else if \(isVerifiedVarga\(div\)\)/);
  assert.match(engine, /calculateDivisionalChart\(planets, ascendant, div\)/);
  assert.doesNotMatch(engine, /else if \(!sourceReport\?\.vargaCharts \|\| div === 1\)/);
});


test('18 A4 pages escape app shell width and owner-approved Ganesha cover is fixed', () => {
  const preview = read('src/components/Kundli46PageDocument.tsx');
  assert.match(studio, /main\[data-app-screen="pdf"\]/);
  assert.match(studio, /overflow: visible !important/);
  assert.match(studio, /width: 210mm !important/);
  assert.match(studio, /height: 297mm !important/);
  assert.match(preview, /src=\{KUNDLI_COVER_GANESHA_URL\}/);
  assert.match(preview, /data-brand-cover-page="true"/);
});

test('APK builder does not require generated assets until AFTER web build and Android sync', () => {
  const builder = read('scripts/android-apk-builder.mjs');
  const verifier = read('VERIFY_PHASE242_WINDOWS.cmd');
  const prerequisites = builder.split('export function requiredProjectFiles(')[1].split('function run(')[0];
  assert.doesNotMatch(prerequisites, /android\/app\/src\/main\/assets\/public\/index\.html/);
  assert.match(builder, /const assembleOnly=process\.argv\.includes\('--assemble-only'\)/);
  assert.match(builder, /const syncedIndex=join\(androidDir/);
  assert.match(builder, /if\(!existsSync\(syncedIndex\)/);
  assert.match(verifier, /android-apk-builder\.mjs --assemble-only/);
});
