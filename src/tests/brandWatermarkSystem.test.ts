import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  BRAND_WATERMARK_LOGO_URL, BRAND_WATERMARK_STORAGE_KEY,
  DEFAULT_BRAND_WATERMARK_SETTINGS,
  getBrandWatermarkSettings, updateBrandWatermarkSettings
} from '../engine/brandWatermark.ts';
import { assembleAuthoritativePdfPayload, generateVedicPdfDocument } from '../engine/pdfGeneratorEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { renderPersonalityCanvasPdf } from '../engine/personalityCanvasPdf.ts';

test('one offline official logo is used for screens and charts with quiet defaults', () => {
  assert.equal(BRAND_WATERMARK_LOGO_URL, '/assets/aistudio/IMG_20261019_200609_b2560f1b.png');
  assert.ok(existsSync('public' + BRAND_WATERMARK_LOGO_URL));
  assert.deepEqual(getBrandWatermarkSettings(), DEFAULT_BRAND_WATERMARK_SETTINGS);
  for (const file of ['src/components/GlobalAppWatermark.tsx', 'src/components/SvgBrandWatermark.tsx']) {
    assert.match(readFileSync(file, 'utf8'), /BRAND_WATERMARK_LOGO_URL/);
    assert.match(readFileSync(file, 'utf8'), /pointer-events-none|pointerEvents="none"/);
  }
  assert.match(readFileSync('src/App.tsx', 'utf8'), /<GlobalAppWatermark \/>/);
});

test('settings persist independently and clamp opacity against illegible values', () => {
  const prior = globalThis.localStorage;
  const saved = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); }
  } as Storage;
  try {
    updateBrandWatermarkSettings({ pageOpacity: 2, kundliOpacity: -1, pdfEnabled: false });
    assert.equal(getBrandWatermarkSettings().pageOpacity, 0.12);
    assert.equal(getBrandWatermarkSettings().kundliOpacity, 0);
    assert.equal(getBrandWatermarkSettings().pdfEnabled, false);
    assert.ok(saved.has(BRAND_WATERMARK_STORAGE_KEY));
  } finally {
    globalThis.localStorage = prior;
  }
});

test('the synchronous multipage PDF embeds exactly one local logo image resource', () => {
  const payload = assembleAuthoritativePdfPayload({
    personName: 'वाटरमार्क परीक्षण', birthDate: '1994-04-06', birthTime: '12:05',
    city: OFFLINE_CITIES[0], ayanamsha: 'Lahiri',
    generatedAtIso: '2026-11-11T10:00:00.000Z'
  });
  const result = generateVedicPdfDocument(payload);
  const raw = new TextDecoder('latin1').decode(result.bytes);
  assert.ok(result.pageCount >= 1);
  assert.equal((raw.match(/\/Subtype \/Image/g) || []).length, 1, 'image object should be reused');
  assert.equal((raw.match(/\/WMPage gs/g) || []).length, result.pageCount);
  assert.equal((raw.match(/\/XObject << \/WLogo/g) || []).length, result.pageCount);
  assert.match(raw, /\/Filter \[\/ASCIIHexDecode \/DCTDecode\]/);
  assert.match(raw, /\/WMChart gs/);
  assert.equal(result.offlineReady, true);
});

test('browser Canvas PDF paints original logo at page and chart opacity without duplication', async () => {
  const previousDocument = globalThis.document;
  const previousFetch = globalThis.fetch;
  const previousImage = globalThis.Image;
  const previousFontFace = globalThis.FontFace;
  const imagePaths: string[] = [];
  const alphas: number[] = [];
  try {
    class LocalImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(path: string) {
        imagePaths.push(path);
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = LocalImage as unknown as typeof Image;
    const context = {
      globalAlpha: 1, fillStyle: '', strokeStyle: '', font: '', lineWidth: 1, textAlign: 'start',
      fillRect: () => {}, fillText: () => {}, strokeRect: () => {}, beginPath: () => {},
      moveTo: () => {}, lineTo: () => {}, closePath: () => {}, stroke: () => {},
      save: () => {}, restore: () => {},
      drawImage: () => { alphas.push(context.globalAlpha); },
      measureText: (text: string) => ({ width: text.length * 8 })
    };
    const canvas = {
      width: 0, height: 0, getContext: () => context,
      toDataURL: () => 'data:image/jpeg;base64,/9j/2Q=='
    };
    globalThis.document = {
      createElement: () => canvas, fonts: { ready: Promise.resolve(), add: () => {} }
    } as unknown as Document;
    globalThis.FontFace = class { load = async () => this; } as unknown as typeof FontFace;
    globalThis.fetch = (async () => {
      const font = readFileSync('public/fonts/NotoSansDevanagari-Regular.ttf');
      return { ok: true, arrayBuffer: async () => font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength) } as Response;
    }) as typeof fetch;
    const bytes = await renderPersonalityCanvasPdf({
      title: 'ब्रांड की जाँच', lines: ['जन्मपत्रिका', ''],
      charts: { 1: { title: 'D1', housePlanets: { 1: ['सू'] } } }
    });
    assert.equal(imagePaths.length, 1, 'one local image load for entire document');
    assert.equal(imagePaths[0], BRAND_WATERMARK_LOGO_URL);
    assert.ok(alphas.includes(0.05), 'one report watermark on each completed page');
    assert.ok(alphas.includes(0.07), 'one chart-specific watermark');
    assert.ok(bytes.byteLength > 10000);
  } finally {
    globalThis.document = previousDocument;
    globalThis.fetch = previousFetch;
    globalThis.Image = previousImage;
    globalThis.FontFace = previousFontFace;
  }
});
