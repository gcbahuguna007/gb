import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyA4PdfExportMetadata, verifyA4PdfFileBytes } from '../engine/a4PdfExportValidation.mjs';

const studio = readFileSync('src/components/AdminPDFStudio.tsx','utf8');
const bridge = readFileSync('src/engine/capacitorBridge.ts','utf8');
const java = readFileSync('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java','utf8');
const FILENAME = 'kundli-a4-0bead31a-650f-43aa-abcd-1a4e3f8a9d10.pdf';
const good = pages => ({ fileName:FILENAME, pageCount:pages, byteCount:100, printSource:'web-preview-a4' });

test('18 and 46 pages are accepted only with matching native verified page count', () => {
  assert.equal(verifyA4PdfExportMetadata(good(18),18),FILENAME);
  assert.equal(verifyA4PdfExportMetadata(good(46),46),FILENAME);
  for (const count of [0, 17, 19, 45, 47, 99]) {
    assert.throws(() => verifyA4PdfExportMetadata(good(count),46));
  }
  assert.throws(() => verifyA4PdfExportMetadata(good(46),17));
});

test('Android export metadata rejects path traversal, forged source, size and wrong type', () => {
  for (const change of [
    {fileName:'../report.pdf'}, {fileName:'x.pdf'}, {fileName:'a\\b.pdf'},
    {fileName:FILENAME.replace('.pdf','.txt')}, {printSource:'canvas-pdf'},
    {byteCount:0}, {byteCount:Infinity}, {byteCount:81*1024*1024},
    {pageCount:'46'}, {fileName:123}
  ]) {
    assert.throws(() => verifyA4PdfExportMetadata({...good(46),...change},46));
  }
});

test('PDF byte verification rejects truncation and forged/non-PDF header', () => {
  const bytes = Uint8Array.from([...Buffer.from('%PDF-1.7\n'),1,2,3,4]);
  assert.equal(verifyA4PdfFileBytes(bytes,bytes.byteLength),bytes);
  assert.throws(() => verifyA4PdfFileBytes(bytes,bytes.byteLength+1));
  assert.throws(() => verifyA4PdfFileBytes(Uint8Array.from(Buffer.from('NOT_PDF!')),8));
  assert.throws(() => verifyA4PdfFileBytes(new Uint8Array(5),5));
});

test('Android WebView A4 uses supported print manager, not inaccessible manual callbacks', () => {
  assert.match(java, /@PluginMethod\s+public void exportWebViewPdf\(/);
  assert.match(java, /getActivity\(\)\.getSystemService\(Context\.PRINT_SERVICE\)/);
  assert.match(java, /view\.createPrintDocumentAdapter\(jobName\)/);
  assert.match(java, /manager\.print\(jobName/);
  assert.match(java, /PrintAttributes\.Margins\.NO_MARGINS/);
  assert.match(java, /call\.reject\("Direct WebView PDF bytes are unavailable/);
  assert.doesNotMatch(java, /new PrintDocumentAdapter\.(?:LayoutResultCallback|WriteResultCallback)\(/);
  assert.doesNotMatch(java, /WRITE_EXTERNAL_STORAGE/);
});

test('Studio 3-dot menu export uses the same native printer with mounted 18/46 DOM; Canvas remains alternate', () => {
  assert.match(studio, /handleExportSelectedA4Pdf/);
  assert.doesNotMatch(studio, /data-testid="pdf-export-selected-a4"/);
  assert.match(studio, /if \(action === 'pdf-18'\) setPendingMenuPages\(18\)/);
  assert.match(studio, /if \(action === 'pdf-46'\) setPendingMenuPages\(46\)/);
  assert.match(studio, /await printHtmlPreviewWithAndroidSystem\(\)/);
  assert.doesNotMatch(studio, /await exportHtmlPreviewPdfWithAndroidSystem/);
  assert.doesNotMatch(studio, /await saveHtmlPreviewPdfToAndroidDownloads/);
  assert.match(studio, /await prepareFullA4Preview\(\)/);
  assert.match(studio, /node\.dataset\.printPageNumber/);
  assert.match(studio, /data-print-page-number=\{pNum\}/);
  assert.match(studio, /await document\.fonts\?\.ready/);
  assert.match(studio, /वैकल्पिक गणना PDF/);
  assert.match(studio, /handleExportPdf/);
  assert.match(bridge, /throw new Error\('सीधे A4 PDF बाइट्स निकालना उपलब्ध नहीं है/);
  assert.match(bridge, /throw new Error\('बिना संवाद सीधे A4 PDF सेव उपलब्ध नहीं है/);
  assert.match(studio, /await shareVedicUnicodePdf\(bytes, filename/);
});
