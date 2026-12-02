import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { renderPersonalityCanvasPdf } from '../engine/personalityCanvasPdf.ts';
import { KUNDLI_COVER_GANESHA_URL } from '../engine/kundliPdfCoverAssets.ts';
import { BRAND_WATERMARK_LOGO_URL } from '../engine/brandWatermark.ts';

const read = (path) => readFileSync(path, 'utf8');

test('Phase337: uploaded transparent Ganesha PNG is bundled without changing the official logo', () => {
  assert.ok(existsSync('public' + KUNDLI_COVER_GANESHA_URL));
  assert.ok(existsSync('public' + BRAND_WATERMARK_LOGO_URL));
  assert.notEqual(KUNDLI_COVER_GANESHA_URL, BRAND_WATERMARK_LOGO_URL);
  const bundled = readFileSync('public' + KUNDLI_COVER_GANESHA_URL);
  const sha = (x) => createHash('sha256').update(x).digest('hex');
  assert.equal(sha(bundled), '8226a6513c63ba876cc351ed6b96df024f8b8ac5c86be22d9990e82f67ff5eac', 'user image preserved byte for byte');
  assert.equal(bundled.subarray(1,4).toString(), 'PNG');
});

test('Phase337: A4 WebView/HTML cover uses supplied image; page 2+ keep official logo CSS watermark', () => {
  const doc = read('src/components/Kundli46PageDocument.tsx');
  const css = read('src/index.css');
  const app = read('src/components/AdminPDFStudio.tsx');
  assert.match(doc, /data-brand-cover-page="true"/);
  assert.match(doc, /data-testid="jgb-first-page-ganesha"/);
  assert.match(doc, /src=\{KUNDLI_COVER_GANESHA_URL\}/);
  assert.match(doc, /object-contain/);
  assert.doesNotMatch(doc, /src=\{input\.branding\?\.logoUrl \|\| '\/assets\/aistudio\//);
  assert.match(css, /\.kundli-document-page:not\(\[data-brand-cover-page\]\)::before/);
  assert.match(css, /background: url\('\/assets\/aistudio\/IMG_20261019_200609_b2560f1b.png'\) center center \/ contain no-repeat/);
  assert.match(css, /opacity: var\(--brand-print-opacity\)/);
  assert.match(app, /await printHtmlPreviewWithAndroidSystem\(\)/);
});

test('Phase337: actual Canvas PDF draws Ganesha on page 1 only and official logo once on each later sheet', async (t) => {
  const systemTestFont='/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf';
  if(!existsSync(systemTestFont)){t.skip('Devanagari font test fixture unavailable on this OS');return;}
  const original = { document: globalThis.document, Image:globalThis.Image, FontFace:globalThis.FontFace, fetch:globalThis.fetch };
  const drawings = [];
  let canvasIndex = -1;
  try {
    class FakeImage {
      onload = null;
      onerror = null;
      naturalWidth = 0;
      naturalHeight = 0;
      width = 0;
      height = 0;
      set src(value) {
        this.asset = value;
        this.naturalWidth = this.width = value === KUNDLI_COVER_GANESHA_URL ? 1254 : 1356;
        this.naturalHeight = this.height = value === KUNDLI_COVER_GANESHA_URL ? 1254 : 1024;
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = FakeImage;
    globalThis.FontFace = class { load = async () => this; };
    globalThis.fetch = async () => {
      // Test fixture from system fonts only; never bundle or deliver font bytes.
      const font = readFileSync(systemTestFont);
      return {ok:true,arrayBuffer:async()=>font.buffer.slice(font.byteOffset,font.byteOffset+font.byteLength)};
    };
    globalThis.document = {
      fonts: {ready: Promise.resolve(),add:()=>{}},
      createElement:()=>{
        const current = ++canvasIndex;
        const stack=[];
        const core = {
          globalAlpha:1, textAlign:'start', fillStyle:'#fff', strokeStyle:'#000', font:'10px sans-serif',
          save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop()??1;},
          measureText(text){return {width:text.length*5};},
          drawImage(img,x,y,w,h){drawings.push({page:current,asset:img.asset,alpha:this.globalAlpha,x,y,w,h});},
        };
        const ctx=new Proxy(core,{get(target,key){return key in target?target[key]:()=>{};},set(target,key,value){target[key]=value;return true;}});
        return {width:0,height:0,getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,/9j/2Q=='};
      }
    };
    const report={
      title:'श्री जन्मकुंडली',lines:['## जन्म विवरण','सत्यापित गणनात्मक विवरण'],bodyStartIndex:0,
      cover:{name:'परीक्षण जन्मकुंडली',date:'2026-11-15',time:'09:45',place:'भारत',ayanamsha:'लाहिड़ी'},
      format:'referenceKundli',
    };
    const result=await renderPersonalityCanvasPdf(report);
    assert.ok(result.length>1000,'real PDF bytes generated');
    assert.equal(drawings.filter(x=>x.page===0&&x.asset===KUNDLI_COVER_GANESHA_URL).length,1);
    assert.equal(drawings.filter(x=>x.page===0&&x.asset===BRAND_WATERMARK_LOGO_URL).length,0);
    const cover=drawings.find(x=>x.page===0&&x.asset===KUNDLI_COVER_GANESHA_URL);
    assert.ok(Math.abs(cover.x+cover.w/2-612)<.01,'horizontal page center');
    assert.ok(Math.abs(cover.y+cover.h/2-792)<.01,'vertical page center');
    assert.ok(Math.abs(cover.w-cover.h)<.01,'PNG retains aspect ratio');
    const later=[...new Set(drawings.filter(x=>x.page>0).map(x=>x.page))];
    assert.ok(later.length>=2,'multi-sheet reference report');
    for(const page of later) {
      const events=drawings.filter(x=>x.page===page);
      assert.equal(events.length,1,`one logo per later page ${page}`);
      assert.equal(events[0].asset,BRAND_WATERMARK_LOGO_URL);
      assert.equal(events[0].alpha,.055);
    }
  } finally {
    for (const [name,value] of Object.entries(original)) {
      if(value===undefined)delete globalThis[name]; else globalThis[name]=value;
    }
  }
});

test('Phase337: Windows entrypoints build the updated project without changing existing scripts', () => {
  const check=read('CHECK_JGB_PHASE337_WINDOWS.cmd');
  const build=read('BUILD_JGB_ANDROID_PHASE337_WINDOWS.cmd');
  assert.match(check,/CHECK_JGB_PHASE336_WINDOWS\.cmd/);
  assert.match(build,/BUILD_JGB_ANDROID_PHASE336_WINDOWS\.cmd/);
  assert.match(check,/cd \/d "%~dp0"/);
  assert.match(build,/cd \/d "%~dp0"/);
});
