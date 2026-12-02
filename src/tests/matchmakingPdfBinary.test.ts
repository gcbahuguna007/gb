import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateKundliMatchingFromProfiles } from '../engine/matchmakingEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { buildMatchmakingPdfSnapshot } from '../engine/matchmakingPdfReport.ts';
import { renderPersonalityCanvasPdf } from '../engine/personalityCanvasPdf.ts';

// Genuine 1px JPEG fixture. The Canvas interface is stubbed only in the
// headless test: production draws shaped Hindi via the actual browser canvas.
const JPEG='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==';

test('offline Canvas PDF binary is a real PDF with pages, embedded font and local-only resources',async()=>{
  const oldDocument=globalThis.document,oldFetch=globalThis.fetch,oldFace=globalThis.FontFace;
  const loaded:string[]=[];
  try {
    const context={fillStyle:'',font:'',fillRect:()=>{},fillText:()=>{},measureText:(value:string)=>({width:value.length*9})};
    const canvas={width:0,height:0,getContext:()=>context,toDataURL:()=>JPEG};
    globalThis.document={createElement:()=>canvas,fonts:{ready:Promise.resolve(),add:()=>{}}} as unknown as Document;
    globalThis.FontFace=class {load=async()=>this;} as unknown as typeof FontFace;
    globalThis.fetch=(async(path:RequestInfo|URL)=>{
      loaded.push(String(path));
      assert.equal(String(path),'/fonts/NotoSansDevanagari-Regular.ttf');
      const file=readFileSync(resolve('public/fonts/NotoSansDevanagari-Regular.ttf'));
      return {ok:true,arrayBuffer:async()=>file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength)} as Response;
    }) as typeof fetch;
    const result=calculateKundliMatchingFromProfiles({name:'वर',birthDate:'1995-03-21',birthTime:'12:34',city:OFFLINE_CITIES[4]},
      {name:'वधू',birthDate:'1997-07-18',birthTime:'09:26',city:OFFLINE_CITIES[3]});
    const report=buildMatchmakingPdfSnapshot(result,'2026-11-07T10:30:00.000Z');
    const bytes=await renderPersonalityCanvasPdf(report.input);
    const doc=new TextDecoder('latin1').decode(bytes);
    assert.ok(doc.startsWith('%PDF-1.4'));
    assert.ok(doc.includes('/Type /Catalog'));
    assert.ok(doc.includes('/Subtype /Image'));
    assert.ok(doc.includes('/FontFile2'));
    assert.ok(doc.includes('/ToUnicode'));
    assert.ok(doc.includes('%%EOF'));
    assert.ok(bytes.length>100000);
    assert.deepEqual(loaded,['/fonts/NotoSansDevanagari-Regular.ttf']);
  } finally {
    globalThis.document=oldDocument;
    globalThis.fetch=oldFetch;
    globalThis.FontFace=oldFace;
  }
});
