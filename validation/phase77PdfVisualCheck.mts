/**
 * Optional local visual QA of the Phase-77 renderer under Codex's Skia Canvas.
 * Run with node --import tsx validation/phase77PdfVisualCheck.mts.
 * This fixture does not ship to end-user PDF workflows.
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OFFLINE_CITIES } from '../src/engine/citiesData.ts';
import { assembleAuthoritativePdfPayload } from '../src/engine/pdfGeneratorEngine.ts';
import { renderVedicUnicodePdf } from '../src/engine/vedicUnicodePdfEngine.ts';

const require = createRequire(import.meta.url);
const skia = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas');
const fontFile = resolve('public/fonts/NotoSansDevanagari-Regular.ttf');
skia.FontLibrary.use('JyotishPdfDevanagari', [fontFile]);

const previousDocument = globalThis.document;
const previousFetch = globalThis.fetch;
const previousFontFace = globalThis.FontFace;
try {
  globalThis.document = {
    createElement: () => {
      const canvas = new skia.Canvas(1, 1);
      const encode = canvas.toDataURL.bind(canvas);
      canvas.toDataURL = (_type: string, quality: number) => encode('jpg', quality);
      return canvas;
    },
    fonts: { ready: Promise.resolve(), add: () => {} }
  } as unknown as Document;
  globalThis.FontFace = class { load = async () => this; } as unknown as typeof FontFace;
  globalThis.fetch = (async (url: RequestInfo | URL) => {
    if (String(url) !== '/fonts/NotoSansDevanagari-Regular.ttf') throw Error(`Unexpected offline PDF asset: ${url}`);
    const bytes = readFileSync(fontFile);
    return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) } as Response;
  }) as typeof fetch;

  const report = assembleAuthoritativePdfPayload({
    personName: 'परीक्षण जातक', birthDate: '1990-08-15', birthTime: '06:30',
    city: OFFLINE_CITIES[0], ayanamsha: 'Lahiri',
    generatedAtIso: '2026-11-08T10:00:00.000Z',
    includeVargas: true, includePanchang: true,
    includeShadbala: true, includeAshtakavarga: true
  });
  const result = await renderVedicUnicodePdf(report);
  const folder = resolve('tmp/pdfs');
  mkdirSync(folder, { recursive: true });
  const destination = resolve(folder, 'phase77_kundli_visual_test.pdf');
  writeFileSync(destination, result);
  process.stdout.write(`Rendered ${result.byteLength} bytes: ${destination}\n`);
} finally {
  globalThis.document = previousDocument;
  globalThis.fetch = previousFetch;
  globalThis.FontFace = previousFontFace;
}
