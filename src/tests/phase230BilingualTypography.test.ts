import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderPersonalityCanvasPdf } from '../engine/personalityCanvasPdf.ts';

const css = readFileSync('src/index.css', 'utf8');
const preferences = readFileSync('src/engine/appearancePreferences.ts', 'utf8');
const studio = readFileSync('src/components/AppCustomizationStudio.tsx', 'utf8');
const renderer = readFileSync('src/engine/personalityCanvasPdf.ts', 'utf8');

test('offline Devanagari + English face uses existing separate bundled Unicode ranges', () => {
  assert.match(css, /font-family: 'Jyotish Bilingual'/);
  assert.match(css, /U\+0900-097F/);
  assert.match(css, /U\+0000-024F/);
  assert.match(css, /NotoSansDevanagari-Variable\.woff2/);
  assert.match(css, /NotoSansDevanagari-Latin-Variable\.woff2/);
  assert.ok(existsSync('public/assets/fonts/NotoSansDevanagari-Variable.woff2'));
  assert.ok(existsSync('public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2'));
  assert.match(preferences, /noto: "'Jyotish Bilingual'/);
  assert.match(studio, /हिंदी \+ English/);
});

test('preserves the original three and adds two optional UI fonts without changing PDF geometry', () => {
  assert.match(preferences, /font: 'noto' \| 'vesper' \| 'sumana' \| 'serif' \| 'system'/);
  assert.match(preferences, /DEFAULT_APPEARANCE.*font: 'noto'/);
  assert.match(renderer, /reference\?612:PAGE_W,pageHeight=reference\?792:PAGE_H/);
  assert.match(renderer, /const scale=2/);
  assert.match(renderer, /heading\?'700 ':''/);
  assert.match(renderer, /NotoSansDevanagari-Regular\.ttf/);
});

test('real Canvas PDF path loads Hindi + English locally and keeps embedded Unicode layer', async () => {
  const previousDocument=globalThis.document;
  const previousFontFace=globalThis.FontFace;
  const previousFetch=globalThis.fetch;
  const loadedFonts:{name:string;url:string;weight:string|undefined}[]=[];
  const pdfBinary='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==';
  try {
    const context={fillStyle:'',font:'',textAlign:'start',fillRect:()=>{},fillText:()=>{},measureText:(v:string)=>({width:v.length*7}),drawImage:()=>{},save:()=>{},restore:()=>{},strokeStyle:'',lineWidth:1,strokeRect:()=>{},beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},closePath:()=>{},stroke:()=>{}};
    const canvas={width:0,height:0,getContext:()=>context,toDataURL:()=>pdfBinary};
    globalThis.document={createElement:()=>canvas,fonts:{ready:Promise.resolve(),add:()=>{}}} as unknown as Document;
    globalThis.FontFace=class {
      constructor(name:string,url:string,opts?:{weight:string}){
        loadedFonts.push({name,url,weight:opts?.weight});
      }
      load=async()=>this;
    } as unknown as typeof FontFace;
    globalThis.fetch=(async(path:RequestInfo|URL)=>{
      assert.equal(String(path),'/fonts/NotoSansDevanagari-Regular.ttf');
      const data=readFileSync('public/fonts/NotoSansDevanagari-Regular.ttf');
      return {ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)} as Response;
    }) as typeof fetch;
    const output=await renderPersonalityCanvasPdf({
      title:'कुंडली / Kundli', lines:['जन्म विवरण / Birth Details','19 सितम्बर 1999 / 19 September 1999'],
      format:'referenceKundli',cover:{name:'टेस्ट / Test',date:'19 सितम्बर 1999',time:'14:25',place:'भारत / India',ayanamsha:'लाहिड़ी'}
    });
    const bytes=new TextDecoder('latin1').decode(output);
    assert.match(bytes,/^%PDF-1\.4/);
    assert.match(bytes,/\/ToUnicode/);
    assert.match(bytes,/\/FontFile2/);
    assert.match(bytes,/\/MediaBox \[0 0 612 792\]/);
    assert.deepEqual(loadedFonts.map(x=>x.name),['JyotishPdfDevanagari','JyotishPdfLatin']);
    assert.ok(loadedFonts.every(x=>x.weight==='100 900'));
    assert.ok(loadedFonts.every(x=>x.url.includes('/assets/fonts/')));
  } finally {
    globalThis.document=previousDocument;
    globalThis.FontFace=previousFontFace;
    globalThis.fetch=previousFetch;
  }
});
