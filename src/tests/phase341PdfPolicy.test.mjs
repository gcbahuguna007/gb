import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {KUNDLI_PDF_WATERMARK_OPACITY,KUNDLI_COVER_GANESHA_URL} from '../engine/kundliPdfCoverAssets.ts';
const read = (x)=>readFileSync(x,'utf8');

test('Phase341: PNG cover is bundled and image center specified geometrically',()=>{
 const doc=read('src/components/Kundli46PageDocument.tsx');
 assert.ok(existsSync('public'+KUNDLI_COVER_GANESHA_URL));
 assert.match(doc,/data-brand-cover-page="true"/);
 assert.match(doc,/left: '50%', top: '50%', transform: 'translate\(-50%, -50%\)'/);
 assert.match(doc,/object-contain/);
 assert.match(read('src/index.css'),/:not\(\[data-testid="jgb-cover-centered-image-container"\]\) \{ position: relative; \}/);
});
test('Phase341: WebView/HTML and Canvas always use a single Kundli watermark opacity',()=>{
 const doc=read('src/components/Kundli46PageDocument.tsx');
 const canvas=read('src/engine/personalityCanvasPdf.ts');
 const css=read('src/index.css');
 assert.equal(KUNDLI_PDF_WATERMARK_OPACITY,.055);
 assert.match(doc,/--brand-print-opacity': KUNDLI_PDF_WATERMARK_OPACITY/);
 assert.match(css,/\.kundli-document-page:not\(\[data-brand-cover-page\]\)::before/);
 assert.match(canvas,/if\(isKundliReport&&images.length>=1\)/);
 assert.match(canvas,/drawWatermark\(width\/2,height\/2,Math.min\(width\*\.55,392\*scale\),KUNDLI_PDF_WATERMARK_OPACITY\)/);
 assert.doesNotMatch(doc,/watermark\.pdfEnabled/);
});
