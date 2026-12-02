import {readFileSync,writeFileSync} from 'node:fs';
import {renderPersonalityCanvasPdf} from '../src/engine/personalityCanvasPdf.ts';
const font=readFileSync(new URL('../public/fonts/NotoSansDevanagari-Regular.ttf',import.meta.url));
// Inline 1x1 JPEG test pixel; no bundled photograph or screenshot is required.
const base64='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAKAAoDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==';
globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>font.buffer.slice(font.byteOffset,font.byteOffset+font.byteLength)});
globalThis.FontFace=class{async load(){return this;}};
globalThis.document={fonts:{add(){},ready:Promise.resolve()},createElement(){return {width:0,height:0,getContext(){return {fillStyle:'',font:'',fillRect(){},fillText(){},measureText(t){return {width:t.length*8}}}},toDataURL(){return 'data:image/jpeg;base64,'+base64}}}};
const bytes=await renderPersonalityCanvasPdf({title:'ज्योतिष रिपोर्ट',lines:['ग्रह दशा गोचर प्रमाण', 'कुंडली मिलान', 'हिंदी Unicode searchable']});
writeFileSync('/mnt/data/phase12_pdf_sample.pdf',bytes);
const str=Buffer.from(bytes).toString('latin1');
for(const needle of ['/FontFile2','/ToUnicode','/CIDToGIDMap','/Subtype /Type0'])if(!str.includes(needle))throw Error('Missing '+needle);
console.log('PDF font embedding and Unicode mappings structurally present; bytes',bytes.length);
