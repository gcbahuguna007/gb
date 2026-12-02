/** Offline, independent A4 PDF renderer. Canvas text is rasterized for reliable Indic shaping.
 * Limitation: resulting text is visual, not selectable/searchable; this is not a Unicode text-layer PDF.
 */
import { isHarfBuzzPdfReady, shapePdfText } from './harfbuzzPdfBridge.ts';
import { BRAND_WATERMARK_LOGO_URL, getBrandWatermarkSettings } from './brandWatermark.ts';
import { KUNDLI_COVER_GANESHA_URL, KUNDLI_PDF_WATERMARK_OPACITY } from './kundliPdfCoverAssets.ts';
export interface CanvasKundliChart {
 title: string;
 /** North Indian chart, houses 1–12; values are short graha labels. */
 housePlanets: Record<number, string[]>;
 ascendantSignIndex?: number;
}
export interface CanvasPdfTable { headers:string[]; rows:string[][] }
export interface ReferencePrintField { label:string; value:string; emphasis?:boolean }
export interface ReferencePrintSection { heading:string; fields:ReferencePrintField[] }
export interface ReferenceBirthPage {
 birth:ReferencePrintField[];
 placeAndTime:ReferencePrintField[];
 family:ReferencePrintField[];
 avakhada:ReferencePrintField[];
 panchang:ReferencePrintSection[];
}
/** Display-only nesting; all dates and period boundaries come from dashaEngine. */
export interface ReferenceDashaRow {
 lord:string;start:string;end:string;isCurrent:boolean;
 subPeriods?:ReferenceDashaRow[];
}
/** Aries-first source BAV arrays, rotated to houses only while drawing. */
export interface ReferenceAshtakavargaPage {
 ascendantSignIndex:number;
 bav:{title:string;bindus:number[];total:number}[];
 sav:number[];
 totalBindus:number;
}
export interface PersonalityPdfInput {
 title:string;
 lines:string[];
 /** Skip repeated identity lines in print once the premium cover shows them. */
 bodyStartIndex?:number;
 filename?:string;
 /** Premium mode applies only to the calculated Kundli PDF; other exporters keep their layout. */
 format?:'simple'|'professional'|'premiumKundli'|'classicKundli'|'referenceKundli';
 charts?:Record<number,CanvasKundliChart>;
 tables?:Record<number,CanvasPdfTable>;
 cover?:{name:string;date:string;time:string;place:string;ayanamsha:string};
 /** Structured source-like page 2. Values are from the existing calculation
  * engines or the user's explicitly supplied profile, never OCR placeholders. */
 referenceBirthPage?:ReferenceBirthPage;
 referenceDasha?:ReferenceDashaRow[];
 referenceYoginiDasha?:ReferenceDashaRow[];
 referenceAshtakavarga?:ReferenceAshtakavargaPage;
 /** Fail closed until an independent glyph-outline renderer is integrated. */
 requireIndependentShaping?:boolean;
}
const PAGE_W=595.28, PAGE_H=841.89;
const MAX_LINES=5000, MAX_LINE_CHARS=20000, MAX_PAGES=200;
/** Images are bundled as local Vite public assets, including in offline Android WebView. */
async function loadOfflinePdfImage(url:string):Promise<HTMLImageElement|null> {
 if(typeof Image==='undefined')return null; // headless unit-test canvas
 return new Promise(resolve=>{
  const image=new Image();
  image.onload=()=>resolve(image);
  image.onerror=()=>resolve(null);
  image.src=url;
 });
}
const loadPdfWatermarkLogo=()=>loadOfflinePdfImage(BRAND_WATERMARK_LOGO_URL);
/** Never split a Devanagari grapheme cluster (matras, virama and conjuncts). */
export function pdfGraphemes(value:string):string[] {
 const Segmenter=(Intl as unknown as {Segmenter?:new(locale:string,opts:{granularity:'grapheme'})=>{segment:(s:string)=>Iterable<{segment:string}>}}).Segmenter;
 if(!Segmenter) throw Error('Unicode grapheme segmentation unavailable');
 return Array.from(new Segmenter('hi',{granularity:'grapheme'}).segment(value),part=>part.segment);
}
/** Some shipped Devanagari-only fonts lack typographic unit glyphs. Spell out
 * angular units so they never appear as empty boxes in offline Android PDFs. */
export function normalizePdfPrintableText(value:string):string {
 return value.replace(/°/g,' अंश ').replace(/′/g,' कला ').replace(/″/g,' विकला ')
  .replace(/[•·]/g,' | ').replace(/[—–]/g,' - ')
  .replace(/\s+/gu,' ').trim();
}
/** Two compact lines per house; do not shrink an unlimited list across the
 * Kundli boundaries. Overflow remains available in a normal text paragraph. */
export function compactPdfHouseLabels(labels:string[]):{rows:string[];overflow:boolean} {
 const display=labels.length>6?[...labels.slice(0,5),`+${labels.length-5}`]:labels;
 if(display.length===0)return {rows:[],overflow:false};
 if(display.length===1)return {rows:[display[0]],overflow:false};
 const split=Math.ceil(display.length/2);
 return {rows:[display.slice(0,split).join(' '),display.slice(split).join(' ')],overflow:labels.length>6};
}
export function validatePersonalityPdfInput(data:PersonalityPdfInput):void {
 if(!data||typeof data.title!=='string'||!data.title.trim()||!Array.isArray(data.lines)) throw Error('Invalid PDF report input');
 if(data.lines.length>MAX_LINES||data.title.length>MAX_LINE_CHARS)throw Error('PDF report input too large');
 for(const line of data.lines)if(typeof line!=='string'||line.length>MAX_LINE_CHARS)throw Error('Invalid or oversized PDF line');
 if(data.charts)for(const [key,chart] of Object.entries(data.charts)){
  const index=Number(key);
  if(!Number.isInteger(index)||index<0||index>=data.lines.length||!chart||typeof chart.title!=='string'||!chart.housePlanets)throw Error('Invalid PDF chart placement');
 }
 if(data.tables)for(const [key,table] of Object.entries(data.tables)){
  const index=Number(key);
  if(!Number.isInteger(index)||index<0||index>=data.lines.length||!Array.isArray(table.headers)||!Array.isArray(table.rows)||
   table.headers.length===0||table.headers.length>16||table.rows.length>1000||table.headers.some(h=>typeof h!=='string'||h.length>MAX_LINE_CHARS)||
   table.rows.some(row=>!Array.isArray(row)||row.length!==table.headers.length||row.some(cell=>typeof cell!=='string'||cell.length>MAX_LINE_CHARS)))
   throw Error('Invalid PDF table placement');
 }
 if(data.bodyStartIndex!==undefined&&(!Number.isInteger(data.bodyStartIndex)||data.bodyStartIndex<0||data.bodyStartIndex>data.lines.length))
  throw Error('Invalid PDF body start index');
 if(data.referenceDasha&&(!Array.isArray(data.referenceDasha)||data.referenceDasha.length>9||data.referenceDasha.some(row=>
   !row||typeof row.lord!=='string'||typeof row.start!=='string'||typeof row.end!=='string'||
   row.subPeriods?.length&&row.subPeriods.length>9)))throw Error('Invalid PDF Dasha annex');
 if(data.referenceYoginiDasha&&(!Array.isArray(data.referenceYoginiDasha)||data.referenceYoginiDasha.length>24||data.referenceYoginiDasha.some(row=>
   !row||typeof row.lord!=='string'||typeof row.start!=='string'||typeof row.end!=='string'||
   row.subPeriods?.length&&row.subPeriods.length>8)))throw Error('Invalid PDF Yogini Dasha annex');
 if(data.referenceAshtakavarga){
  const av=data.referenceAshtakavarga;
  if(!Number.isInteger(av.ascendantSignIndex)||av.ascendantSignIndex<0||av.ascendantSignIndex>11||
   av.bav.length>8||av.sav.length!==12||!av.sav.every(n=>Number.isInteger(n)&&n>=0&&n<=56)||
   av.bav.some(row=>row.bindus.length!==12||!row.bindus.every(n=>Number.isInteger(n)&&n>=0&&n<=8)))
   throw Error('Invalid PDF Ashtakavarga annex');
 }
}
const enc=new TextEncoder();
const concat=(chunks:Uint8Array[])=>{const out=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0));let at=0;for(const b of chunks){out.set(b,at);at+=b.length;}return out;};
function jpegBytes(dataUrl:string):Uint8Array {
 const base64=dataUrl.split(',')[1];if(!base64)throw Error('JPEG encoding failed');
 const binary=atob(base64),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;
}
/** TrueType cmap reader (Unicode BMP, format 4 or 12). PDF text layer uses
 * unshaped, invisible characters for selection; Canvas supplies shaped visual glyphs. */
function fontGlyphMap(font:Uint8Array, codepoints:Set<number>):Map<number,number> {
 const v=new DataView(font.buffer,font.byteOffset,font.byteLength);
 const u16=(i:number)=>v.getUint16(i), u32=(i:number)=>v.getUint32(i);
 if(font.length<12)throw Error('Invalid embedded TrueType font');
 let cmap=-1;
 for(let i=0;i<u16(4);i++){const o=12+i*16;if(o+16>font.length)throw Error('Invalid font directory');if(String.fromCharCode(...font.slice(o,o+4))==='cmap'){cmap=u32(o+8);break;}}
 if(cmap<0||cmap+4>font.length)throw Error('Font has no cmap');
 let chosen=-1,format=0;
 for(let i=0;i<u16(cmap+2);i++){
  const r=cmap+4+i*8;if(r+8>font.length)break;
  const platform=u16(r),encoding=u16(r+2),off=cmap+u32(r+4);
  if(off+2>font.length)continue;const f=u16(off);
  if((platform===3&&(encoding===1||encoding===10)||platform===0)&&(f===4||f===12)){
   if(chosen<0||f===12){chosen=off;format=f;if(f===12)break;}
  }
 }
 if(chosen<0)throw Error('No supported Unicode cmap');
 const result=new Map<number,number>();
 for(const cp of codepoints){let gid=0;
  if(format===12){const n=u32(chosen+12);for(let i=0;i<n;i++){const o=chosen+16+i*12;if(o+12>font.length)break;const first=u32(o),last=u32(o+4);if(cp>=first&&cp<=last){gid=u32(o+8)+cp-first;break;}}}
  else {const segCount=u16(chosen+6)/2, end=chosen+14,start=end+2*segCount+2,delta=start+2*segCount,range=delta+2*segCount;
   for(let i=0;i<segCount;i++){if(cp>u16(end+i*2))continue;if(cp<u16(start+i*2))break;const ro=u16(range+i*2);gid=ro?u16(range+i*2+ro+2*(cp-u16(start+i*2))):cp; if(gid)gid=(gid+u16(delta+i*2))&65535;break;}
  }
  result.set(cp,gid);
 }
 return result;
}
function makePdf(images:{bytes:Uint8Array;width:number;height:number;lines:{text:string;y:number;size:number}[]}[],fontBytes:Uint8Array,pageWidth=PAGE_W,pageHeight=PAGE_H):Uint8Array {
 const chars=new Set<number>();for(const page of images)for(const line of page.lines)for(const char of line.text){const cp=char.codePointAt(0)!;if(cp<=65535)chars.add(cp);}
 const gids=fontGlyphMap(fontBytes,chars),cidMap=new Uint8Array(65536*2);
 for(const [cp,gid] of gids){cidMap[cp*2]=gid>>8;cidMap[cp*2+1]=gid&255;}
 const cmapEntries=[...chars].sort((a,b)=>a-b).map(cp=>`<${cp.toString(16).padStart(4,'0').toUpperCase()}> <${cp.toString(16).padStart(4,'0').toUpperCase()}>`);
 const cmapParts:string[]=[];for(let i=0;i<cmapEntries.length;i+=100)cmapParts.push(`${Math.min(100,cmapEntries.length-i)} beginbfchar\n${cmapEntries.slice(i,i+100).join('\n')}\nendbfchar`);
 const unicodeMap=`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /JyotishUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${cmapParts.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n`;
 const chunks:Uint8Array[]=[enc.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')],offsets:number[]=[0];let length=chunks[0].length;
 const append=(data:Uint8Array|string)=>{const b=typeof data==='string'?enc.encode(data):data;chunks.push(b);length+=b.length;};
 const add=(id:number,body:()=>void)=>{offsets[id]=length;append(`${id} 0 obj\n`);body();append('\nendobj\n');};
 const count=images.length,first=3,base=first+count*3;
 const font=base,cidFont=base+1,descriptor=base+2,fontFile=base+3,cidToGid=base+4,toUnicode=base+5,total=base+6;
 add(1,()=>append('<< /Type /Catalog /Pages 2 0 R >>'));
 add(2,()=>append(`<< /Type /Pages /Count ${count} /Kids [${images.map((_,i)=>`${first+i*3} 0 R`).join(' ')}] >>`));
 images.forEach((image,i)=>{
  const page=first+i*3,stream=page+1,img=page+2;
  add(page,()=>append(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${font} 0 R >> /XObject << /Im0 ${img} 0 R >> >> /Contents ${stream} 0 R >>`));
  const hidden=image.lines.map((entry)=>{const hex=Array.from(entry.text).filter(ch=>ch.codePointAt(0)!<=65535).map(ch=>ch.codePointAt(0)!.toString(16).padStart(4,'0')).join('');return hex?`/F1 ${entry.size} Tf 1 0 0 1 40 ${(pageHeight-entry.y).toFixed(2)} Tm <${hex}> Tj`:'';}).join('\n');
  const command=`q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\nBT\n/F1 6 Tf\n3 Tr\n${hidden}\nET\n`;
  add(stream,()=>{append(`<< /Length ${enc.encode(command).length} >>\nstream\n`);append(command);append('endstream');});
  add(img,()=>{append(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`);append(image.bytes);append('\nendstream');});
 });
 add(font,()=>append(`<< /Type /Font /Subtype /Type0 /BaseFont /JyotishDevanagari /Encoding /Identity-H /DescendantFonts [${cidFont} 0 R] /ToUnicode ${toUnicode} 0 R >>`));
 add(cidFont,()=>append(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /JyotishDevanagari /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap ${cidToGid} 0 R /DW 1000 >>`));
 add(descriptor,()=>append(`<< /Type /FontDescriptor /FontName /JyotishDevanagari /Flags 4 /FontBBox [-1000 -1000 2000 2000] /ItalicAngle 0 /Ascent 1000 /Descent -300 /CapHeight 700 /StemV 80 /FontFile2 ${fontFile} 0 R >>`));
 const binary=(id:number,data:Uint8Array)=>add(id,()=>{append(`<< /Length ${data.length} >>\nstream\n`);append(data);append('\nendstream');});
 binary(fontFile,fontBytes);binary(cidToGid,cidMap);binary(toUnicode,enc.encode(unicodeMap));
 const xref=length;append(`xref\n0 ${total}\n0000000000 65535 f \n`);
 for(let i=1;i<total;i++)append(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);
 append(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
 return concat(chunks);
}
/** Uses only browser Canvas and Blob APIs; does not invoke print or a remote service. */
export async function renderPersonalityCanvasPdf(data:PersonalityPdfInput):Promise<Uint8Array> {
 validatePersonalityPdfInput(data);
 if(data.requireIndependentShaping)throw Error('Independent HarfBuzz glyph-outline PDF rendering is not yet implemented; refusing Canvas fallback');
 if(typeof document==='undefined')throw Error('PDF rendering requires a browser canvas');
 // Bundle the OFL-licensed Devanagari font locally; never depend on a network font.
 if(typeof FontFace!=='undefined' && document.fonts) {
  // Phase 230: use the existing offline variable font for correctly shaped
  // Devanagari headings and its separate Latin companion for English and 0-9.
  // Keep the old TTF fetch below for the document's invisible Unicode layer.
  const fonts = [
   new FontFace('JyotishPdfDevanagari', "url('/assets/fonts/NotoSansDevanagari-Variable.woff2')", {weight:'100 900'}),
   new FontFace('JyotishPdfLatin', "url('/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2')", {weight:'100 900'}),
  ];
  try {
   await Promise.all(fonts.map(face=>face.load()));
   fonts.forEach(face=>document.fonts.add(face));
  } catch {throw Error('स्थानीय हिंदी-अंग्रेज़ी PDF फ़ॉन्ट लोड नहीं हुए');}
 }
 await document.fonts?.ready;
 // A real shaping adapter is mandatory for independent glyph metrics.
 // This does not yet replace Canvas outlines: the visual renderer remains browser-shaped.
 const fontResponse=await fetch('/fonts/NotoSansDevanagari-Regular.ttf');
 if(!fontResponse.ok)throw Error('स्थानीय PDF फ़ॉन्ट उपलब्ध नहीं है');
 const fontBytes=new Uint8Array(await fontResponse.arrayBuffer());
 const watermarkSettings=getBrandWatermarkSettings();
 // A Kundli cover always has the supplied Ganesha; only subsequent sheets
 // receive the unchanged, official app logo at low opacity.
 const isKundliReport=['referenceKundli','premiumKundli','classicKundli'].includes(data.format||'');
 const watermarkLogo=isKundliReport||watermarkSettings.pdfEnabled||watermarkSettings.kundliEnabled
  ?await loadPdfWatermarkLogo():null;
 const kundliCoverImage=isKundliReport?await loadOfflinePdfImage(KUNDLI_COVER_GANESHA_URL):null;
 if(isKundliReport&&(!watermarkLogo||!kundliCoverImage))
  throw Error('जन्मकुंडली PDF के लिए स्थानीय गणेश कवर चित्र या ऐप लोगो उपलब्ध नहीं है');
 if(isHarfBuzzPdfReady()) {
  for(const text of [data.title,...data.lines]) await shapePdfText(normalizePdfPrintableText(text),fontBytes);
 }
 const reference=data.format==='referenceKundli';
 const pageWidth=reference?612:PAGE_W,pageHeight=reference?792:PAGE_H;
 const scale=2, width=Math.round(pageWidth*scale),height=Math.round(pageHeight*scale);
 const images:{bytes:Uint8Array;width:number;height:number;lines:{text:string;y:number;size:number}[]}[]=[];
 let pageLines:{text:string;y:number;size:number}[]=[];
 let canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 let ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');
 // Both Hindi and English PDF glyphs are browser-shaped with bundled Noto
 // fonts. The OS font is only a final fallback for unsupported characters.
 const font='"JyotishPdfDevanagari", "JyotishPdfLatin", "Nirmala UI", sans-serif';
 const premium=data.format==='premiumKundli';
 // The classic print style follows the restrained white-paper, compact-chart
 // hierarchy of the user's reference. It never changes calculation inputs.
 const classic=data.format==='classicKundli'||reference;
 const professional=data.format==='professional'||premium||classic;
 const drawWatermark=(centerX:number,centerY:number,desiredWidth:number,opacity:number)=>{
  if(!watermarkLogo||!opacity||typeof ctx?.drawImage!=='function')return;
  const intrinsicWidth=watermarkLogo.naturalWidth||watermarkLogo.width||1356;
  const intrinsicHeight=watermarkLogo.naturalHeight||watermarkLogo.height||1024;
  const logoHeight=desiredWidth*intrinsicHeight/intrinsicWidth;
  ctx!.save();ctx!.globalAlpha=opacity;
  ctx!.drawImage(watermarkLogo,centerX-desiredWidth/2,centerY-logoHeight/2,desiredWidth,logoHeight);
  ctx!.restore();
 };
 const drawGaneshaCover=(centerY:number,maxWidth:number,maxHeight:number)=>{
  if(!kundliCoverImage) return;
  const intrinsicWidth=kundliCoverImage.naturalWidth||kundliCoverImage.width||1254;
  const intrinsicHeight=kundliCoverImage.naturalHeight||kundliCoverImage.height||1254;
  const ratio=Math.min(maxWidth/intrinsicWidth,maxHeight/intrinsicHeight);
  const imageWidth=intrinsicWidth*ratio,imageHeight=intrinsicHeight*ratio;
  ctx!.save();ctx!.globalAlpha=1;
  ctx!.drawImage(kundliCoverImage,(width-imageWidth)/2,centerY-imageHeight/2,imageWidth,imageHeight);
  ctx!.restore();
 };
 const init=()=>{
  ctx!.fillStyle='#fff';ctx!.fillRect(0,0,width,height);
  // Non-Kundli documents retain their earlier watermark behavior. For Kundli,
  // add one watermark only AFTER painting each sheet (except the cover), so
  // opaque chart/table backgrounds cannot accidentally conceal it.
  if(!isKundliReport&&watermarkSettings.pdfEnabled)
   drawWatermark(width/2,height/2,Math.min(width*.56,420*scale),watermarkSettings.pdfOpacity);
  if(reference){
   // Page 2 has its own centred red name tab; the running masthead begins on page 3.
   if(images.length>1){
    ctx!.fillStyle='#111827';ctx!.font=`${10.5*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(data.cover?.name||data.title),49*scale,31*scale,width*.48);
    ctx!.textAlign='right';ctx!.fillText('जन्म कुण्डली',width-49*scale,31*scale);
    ctx!.textAlign='center';ctx!.fillStyle='#a51c16';ctx!.font=`${18*scale}px ${font}`;
    ctx!.fillText('ॐ',width/2,35*scale);
    ctx!.textAlign='start';ctx!.fillStyle='#b91c1c';ctx!.fillRect(49*scale,43*scale,width-98*scale,.8*scale);
   }
  }
  else if(classic){
   ctx!.fillStyle='#1f2937';ctx!.font=`${10.5*scale}px ${font}`;
   ctx!.fillText(normalizePdfPrintableText(data.cover?.name||data.title),40*scale,34*scale,width*.57);
   ctx!.textAlign='right';ctx!.fillText('सम्पूर्ण वैदिक जन्मकुंडली',width-40*scale,34*scale,width*.36);
   ctx!.textAlign='start';ctx!.fillStyle='#b91c1c';ctx!.fillRect(40*scale,43*scale,width-80*scale,1.1*scale);
  }
  else if(professional){ctx!.fillStyle='#0f766e';ctx!.fillRect(0,0,width,65*scale);ctx!.fillStyle='#ecfdf5';ctx!.fillRect(25*scale,12*scale,width-50*scale,43*scale);ctx!.fillStyle='#0f766e';ctx!.font=`${14*scale}px ${font}`;ctx!.textAlign='start';ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा  |  वैदिक ज्योतिष परामर्श',40*scale,39*scale);}
  ctx!.fillStyle='#163b39';ctx!.font=`${15*scale}px ${font}`;
 };
 init();let y=(reference?62:classic?72:professional?100:45)*scale;const left=(reference?49:40)*scale,maxWidth=width-2*left,lineHeight=(reference?14:classic?15.5:premium?20:23)*scale;
 const flush=()=>{
  if(images.length>=MAX_PAGES)throw Error('PDF page limit exceeded');
  if(reference){
   if(images.length>1){
    ctx!.fillStyle='#111827';ctx!.font=`${10.5*scale}px ${font}`;ctx!.textAlign='start';
    ctx!.fillText(normalizePdfPrintableText(data.cover?.name||data.title),49*scale,31*scale,width*.48);
    ctx!.textAlign='right';ctx!.fillText('जन्म कुण्डली',width-49*scale,31*scale);
    ctx!.textAlign='center';ctx!.fillStyle='#a51c16';ctx!.font=`${18*scale}px ${font}`;
    ctx!.fillText('ॐ',width/2,35*scale);
    ctx!.textAlign='start';ctx!.fillStyle='#b91c1c';ctx!.fillRect(49*scale,43*scale,width-98*scale,.8*scale);
   }
   ctx!.fillStyle='#a51c16';ctx!.fillRect(49*scale,height-35*scale,width-98*scale,.8*scale);
   ctx!.fillStyle='#111827';ctx!.font=`${7.5*scale}px ${font}`;
   ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा  |  वैदिक ज्योतिष परामर्श',49*scale,height-23*scale);
   ctx!.textAlign='right';ctx!.fillText(`पृष्ठ ${images.length+1}`,width-49*scale,height-23*scale);
   ctx!.textAlign='start';
  }
  else if(classic){
   // Repeat the page header at final composition time to keep it visible on
   // every chart/table continuation page, even after Canvas state changes.
   ctx!.fillStyle='#fff';ctx!.fillRect(0,0,width,55*scale);
   ctx!.fillStyle='#1f2937';ctx!.font=`${10.5*scale}px ${font}`;ctx!.textAlign='start';
   ctx!.fillText(normalizePdfPrintableText(data.cover?.name||data.title),40*scale,34*scale,width*.57);
   ctx!.textAlign='right';ctx!.fillText('सम्पूर्ण वैदिक जन्मकुंडली',width-40*scale,34*scale,width*.36);
   ctx!.textAlign='start';ctx!.fillStyle='#b91c1c';ctx!.fillRect(40*scale,43*scale,width-80*scale,1.1*scale);
   ctx!.fillStyle='#b91c1c';ctx!.fillRect(40*scale,height-36*scale,width-80*scale,scale);
   ctx!.fillStyle='#4b5563';ctx!.font=`${8*scale}px ${font}`;ctx!.textAlign='start';
   ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा  |  गणना-आधारित ज्योतिषीय विवरण',40*scale,height-22*scale);
   ctx!.textAlign='right';ctx!.fillText(`पृष्ठ ${images.length+1}`,width-40*scale,height-22*scale);
   ctx!.textAlign='start';
  }
  else if(professional){
   // Paint the running masthead last as well as on page creation. This keeps
   // every continuation page branded even when a long block is split.
   ctx!.fillStyle='#0f766e';ctx!.fillRect(0,0,width,65*scale);
   ctx!.fillStyle='#ecfdf5';ctx!.fillRect(25*scale,12*scale,width-50*scale,43*scale);
   ctx!.fillStyle='#0f766e';ctx!.font=`${14*scale}px ${font}`;
   ctx!.textAlign='start';
   ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा  |  वैदिक ज्योतिष परामर्श',40*scale,39*scale);
   ctx!.fillStyle='#d8e9e3';ctx!.fillRect(40*scale,height-39*scale,width-80*scale,scale);
   ctx!.fillStyle='#506760';ctx!.font=`${9*scale}px ${font}`;
   ctx!.fillText('परंपरागत ज्योतिषीय विवेचन | व्यक्तिगत निर्णय का एकमात्र आधार नहीं',40*scale,height-24*scale);
   ctx!.fillText(`पृष्ठ ${images.length+1}`,width-83*scale,height-24*scale);
  }
  // The first page has no logo watermark; all subsequent Kundli sheets do.
  // Paint just once per completed page, over any opaque table/chart backing
  // but at 5.5% opacity to preserve readable Devanagari text.
  if(isKundliReport&&images.length>=1)
   drawWatermark(width/2,height/2,Math.min(width*.55,392*scale),KUNDLI_PDF_WATERMARK_OPACITY);
  images.push({bytes:jpegBytes(canvas.toDataURL('image/jpeg',0.92)),width,height,lines:pageLines});
  pageLines=[];canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');
  init();y=(reference?62:classic?72:professional?100:45)*scale;
 };
 const write=(value:string,heading=false,section=false)=>{
  const size=heading?(section?(classic?13:15):21):(classic?10.5:professional?11.5:12);
  if(classic&&section){
   // Keep a section title with its first table or chart, never orphan it at
   // the foot of the preceding page.
   if(y>height-240*scale)flush();y+=5*scale;
   ctx!.fillStyle='#b91c1c';ctx!.fillRect(left,y-15*scale,maxWidth,0.75*scale);
   ctx!.fillStyle='#991b1b';
  }
  else if(professional&&section){if(y>height-110*scale)flush();y+=6*scale;ctx!.fillStyle='#d6eee9';ctx!.fillRect(left-6*scale,y-15*scale,maxWidth+12*scale,27*scale);ctx!.fillStyle='#0b6159';}
  ctx!.font=`${heading?'700 ':''}${size*scale}px ${font}`;
  const words=normalizePdfPrintableText(value).split(/\s+/u);let line='';
  const output=()=>{if(!line)return;if(y>height-(professional?59:55)*scale)flush();ctx!.font=`${heading?'700 ':''}${size*scale}px ${font}`;ctx!.fillText(line,left,y);pageLines.push({text:line,y:y/scale,size});y+=lineHeight;line='';};
  for(const word of words){if(!word)continue;const trial=line?`${line} ${word}`:word;if(ctx!.measureText(trial).width>maxWidth&&line)output();line=line?`${line} ${word}`:word;
   // Hard-wrap long strings to avoid clipping.
   if(ctx!.measureText(line).width>maxWidth){const chars=pdfGraphemes(line);line='';for(const c of chars){if(ctx!.measureText(line+c).width>maxWidth&&line)output();line+=c;}}
  }
  output();if(heading)y+=(section?(classic?6:8):12)*scale;if(professional)ctx!.fillStyle='#163b39';
 };
 /** Vector swastik shared by the big and compact Canvas PDF kundli chart modes.
  * White under-stroke keeps the auspicious mark readable over intersecting
  * saffron chart lines and the brand watermark (if enabled). */
 const drawPdfSaffronSwastik=(cx:number,cy:number,side:number)=>{
  const a=side*0.037;
  ctx!.save();
  ctx!.lineJoin='round';ctx!.lineCap='round';
  ctx!.beginPath();
  ctx!.moveTo(cx,cy-a*1.35);ctx!.lineTo(cx,cy+a*1.35);
  ctx!.moveTo(cx-a*1.35,cy);ctx!.lineTo(cx+a*1.35,cy);
  ctx!.moveTo(cx,cy-a*1.35);ctx!.lineTo(cx+a*1.25,cy-a*1.35);
  ctx!.moveTo(cx+a*1.35,cy);ctx!.lineTo(cx+a*1.35,cy-a*1.25);
  ctx!.moveTo(cx,cy+a*1.35);ctx!.lineTo(cx-a*1.25,cy+a*1.35);
  ctx!.moveTo(cx-a*1.35,cy);ctx!.lineTo(cx-a*1.35,cy+a*1.25);
  ctx!.strokeStyle='#FFFFFF';ctx!.lineWidth=Math.max(2.3*scale,side*0.030);ctx!.stroke();
  ctx!.strokeStyle='#E9360B';ctx!.lineWidth=Math.max(1.45*scale,side*0.016);ctx!.stroke();
  for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
   const px=cx+dx*a*.8,py=cy+dy*a*.8,r=a*.19;
   ctx!.fillStyle='#FFFFFF';ctx!.beginPath();ctx!.arc(px,py,r*1.48,0,Math.PI*2);ctx!.fill();
   ctx!.fillStyle='#E9360B';ctx!.beginPath();ctx!.arc(px,py,r,0,Math.PI*2);ctx!.fill();
  }
  ctx!.restore();
 };
 const drawKundliChart=(chart:CanvasKundliChart)=>{
  const side=(premium?310:250)*scale;
  // Reserve heading, chart and safety padding as a single unbreakable block.
  // The previous calculation could place the title at the bottom of one page
  // and put the chart through the footer of that same page.
  if(y+side+95*scale>height-(professional?59:55)*scale)flush();
  write(chart.title,true,true);
  const leftChart=(width-side)/2,top=y+3*scale;
  // Opaque chart paper masks the page watermark: a chart receives only its
  // own 6% image, never two superimposed logos.
  ctx!.fillStyle='#FFF8F4';ctx!.fillRect(leftChart,top,side,side);
  ctx!.fillStyle='rgba(255,237,227,0.45)';ctx!.fillRect(leftChart+side*0.05,top+side*0.05,side*0.90,side*0.90);
  if(!isKundliReport&&watermarkSettings.kundliEnabled)drawWatermark(leftChart+side/2,top+side/2,side*.39,watermarkSettings.kundliOpacity);
  ctx!.strokeStyle='#FF6716';ctx!.lineWidth=1.15*scale;
  const radius=side*0.038;
  ctx!.beginPath();
  ctx!.moveTo(leftChart+radius,top);
  ctx!.lineTo(leftChart+side-radius,top);
  ctx!.quadraticCurveTo(leftChart+side,top,leftChart+side,top+radius);
  ctx!.lineTo(leftChart+side,top+side-radius);
  ctx!.quadraticCurveTo(leftChart+side,top+side,leftChart+side-radius,top+side);
  ctx!.lineTo(leftChart+radius,top+side);
  ctx!.quadraticCurveTo(leftChart,top+side,leftChart,top+side-radius);
  ctx!.lineTo(leftChart,top+radius);
  ctx!.quadraticCurveTo(leftChart,top,leftChart+radius,top);
  ctx!.stroke();
  ctx!.beginPath();
  ctx!.moveTo(leftChart+side*0.03,top+side*0.03);ctx!.lineTo(leftChart+side*0.47,top+side*0.47);
  ctx!.moveTo(leftChart+side*0.97,top+side*0.03);ctx!.lineTo(leftChart+side*0.53,top+side*0.47);
  ctx!.moveTo(leftChart+side*0.47,top+side*0.53);ctx!.lineTo(leftChart+side*0.03,top+side*0.97);
  ctx!.moveTo(leftChart+side*0.53,top+side*0.53);ctx!.lineTo(leftChart+side*0.97,top+side*0.97);
  ctx!.stroke();
  ctx!.beginPath();
  ctx!.moveTo(leftChart+side*0.50,top+side*0.03);
  ctx!.bezierCurveTo(leftChart+side*0.51,top+side*0.15,leftChart+side*0.70,top+side*0.18,leftChart+side*0.715,top+side*0.31);
  ctx!.bezierCurveTo(leftChart+side*0.84,top+side*0.32,leftChart+side*0.87,top+side*0.47,leftChart+side*0.97,top+side*0.50);
  ctx!.bezierCurveTo(leftChart+side*0.87,top+side*0.53,leftChart+side*0.84,top+side*0.68,leftChart+side*0.715,top+side*0.69);
  ctx!.bezierCurveTo(leftChart+side*0.70,top+side*0.82,leftChart+side*0.51,top+side*0.85,leftChart+side*0.50,top+side*0.97);
  ctx!.bezierCurveTo(leftChart+side*0.49,top+side*0.85,leftChart+side*0.30,top+side*0.82,leftChart+side*0.285,top+side*0.69);
  ctx!.bezierCurveTo(leftChart+side*0.16,top+side*0.68,leftChart+side*0.13,top+side*0.53,leftChart+side*0.03,top+side*0.50);
  ctx!.bezierCurveTo(leftChart+side*0.13,top+side*0.47,leftChart+side*0.16,top+side*0.32,leftChart+side*0.285,top+side*0.31);
  ctx!.bezierCurveTo(leftChart+side*0.30,top+side*0.18,leftChart+side*0.49,top+side*0.15,leftChart+side*0.50,top+side*0.03);
  ctx!.stroke();
  // Twelve conventional North-Indian house labels adapted to the saffron frame.
  const positions:[number,number][]=[
   [.50,.28],[.31,.14],[.17,.30],[.29,.50],[.17,.70],[.31,.86],
   [.50,.72],[.69,.86],[.83,.70],[.71,.50],[.83,.30],[.69,.14]
  ];
  ctx!.textAlign='center';ctx!.fillStyle='#163b39';
  for(let index=0;index<12;index++){
   const [px,py]=positions[index];const centerX=leftChart+px*side,centerY=top+py*side;
   if(Number.isInteger(chart.ascendantSignIndex)){
    const rashi=((chart.ascendantSignIndex!+index)%12)+1;
    ctx!.fillStyle='#B45309';ctx!.font=`${8.2*scale}px ${font}`;
    const signPositions:[number,number][]=
     [[.50,.34],[.35,.20],[.22,.34],[.35,.50],[.22,.66],[.35,.80],[.50,.66],[.65,.80],[.78,.66],[.65,.50],[.78,.34],[.65,.20]];
    const [sx,sy]=signPositions[index];
    ctx!.fillText(String(rashi),leftChart+sx*side,top+sy*side);
    ctx!.fillStyle='#163b39';
   }
   const labels=Array.isArray(chart.housePlanets[index+1])?chart.housePlanets[index+1]:[];
   const compact=compactPdfHouseLabels(labels);
   ctx!.font=`${(premium?9:8)*scale}px ${font}`;
   compact.rows.forEach((row,rowIndex)=>{
    // A maximum width protects the curved cell; never paint through lines.
    ctx!.fillText(normalizePdfPrintableText(row),centerX,centerY+(rowIndex*9+3)*scale,side*.22);
   });
   pageLines.push({text:`भाव ${index+1}: ${labels.join(' ')||'रिक्त'}`,y:centerY/scale,size:8});
  }
  // Central swastik above the watermark and the curved chart frame.
  drawPdfSaffronSwastik(leftChart+side/2,top+side/2,side);
  ctx!.textAlign='start';ctx!.fillStyle='#163b39';
  y=top+side+19*scale;
  for(let house=1;house<=12;house++){
   const labels=chart.housePlanets[house]||[];
   if((premium&&labels.length>0)||labels.length>6)write(`भाव ${house}: ${labels.join(', ')}`);
  }
 };
 /** Browser-shaped text cell lines with grapheme-aware breaks, reused by
  * both true tables and multi-column record cards. */
 const cellLines=(value:string,widthLimit:number,fontSize:number):string[]=>{
  ctx!.font=`${fontSize*scale}px ${font}`;
  const words=normalizePdfPrintableText(value).split(/\s+/u).filter(Boolean);
  if(!words.length)return ['—'];
  const result:string[]=[];let line='';
  const put=(word:string)=>{
   if(!word)return;
   const combined=line?`${line} ${word}`:word;
   if(ctx!.measureText(combined).width<=widthLimit){line=combined;return;}
   if(line){result.push(line);line='';}
   if(ctx!.measureText(word).width<=widthLimit){line=word;return;}
   for(const piece of pdfGraphemes(word)){
    if(line&&ctx!.measureText(line+piece).width>widthLimit){result.push(line);line='';}
    line+=piece;
   }
  };
  for(const word of words)put(word);
  if(line)result.push(line);
  return result;
 };
 const drawCellLines=(lines:string[],x:number,baseline:number,fontSize:number,lineStep=13)=>{
  ctx!.font=`${fontSize*scale}px ${font}`;
  ctx!.fillStyle='#163b39';
  lines.forEach((line,i)=>{
   const currentY=baseline+i*lineStep*scale;
   ctx!.fillText(line,x,currentY);
   pageLines.push({text:line,y:currentY/scale,size:fontSize});
  });
 };
 const drawPremiumTable=(table:CanvasPdfTable)=>{
  const colCount=table.headers.length;
  if(colCount>5){
   // A 6-13-column astrological data row must not be squeezed into A4. Each
   // record becomes a compact two-column labelled panel, preserving all cells.
   for(const [rowIndex,row] of table.rows.entries()){
    const pairWidth=(maxWidth-34*scale)/2;
    const colItems:[{lines:string[];height:number}[],{lines:string[];height:number}[]]=[[],[]];
    for(let i=1;i<colCount;i++){
     const lines=cellLines(`${table.headers[i]}: ${row[i]}`,pairWidth-9*scale,9.25);
     colItems[(i-1)%2].push({lines,height:lines.length*12.5+6});
    }
    const contentHeight=Math.max(...colItems.map(items=>items.reduce((sum,item)=>sum+item.height,0)),0);
    const cardHeight=(40+contentHeight+8)*scale;
    if(y+cardHeight>height-60*scale)flush();
    const top=y;
    ctx!.fillStyle=rowIndex%2?'#f9fbfa':'#f2f8f5';ctx!.fillRect(left,top,maxWidth,cardHeight-6*scale);
    ctx!.fillStyle='#c5dcd4';ctx!.fillRect(left,top,3*scale,cardHeight-6*scale);
    ctx!.font=`${11.5*scale}px ${font}`;ctx!.fillStyle='#075e55';
    const name=normalizePdfPrintableText(`${table.headers[0]}: ${row[0]}`);
    ctx!.fillText(name,left+12*scale,top+21*scale,maxWidth-22*scale);
    pageLines.push({text:name,y:(top+21*scale)/scale,size:11.5});
    colItems.forEach((items,column)=>{
     const x=left+(11+column*(pairWidth/scale+8))*scale;
     let textY=top+38*scale;
     for(const item of items){
      drawCellLines(item.lines,x,textY,9.25,12.5);
      textY+=item.height*scale;
     }
    });
    y=top+cardHeight+5*scale;
   }
   return;
  }
  const columnWidth=maxWidth/colCount;
  const headingRows=table.headers.map(h=>cellLines(h,columnWidth-12*scale,9.4));
  const headerHeight=(16+Math.max(...headingRows.map(x=>x.length))*13)*scale;
  const header=()=>{
   if(y+headerHeight>height-70*scale)flush();
   ctx!.fillStyle='#0f766e';ctx!.fillRect(left,y,maxWidth,headerHeight);
   headingRows.forEach((lines,i)=>{
    ctx!.fillStyle='#fff';ctx!.font=`${9.4*scale}px ${font}`;
    lines.forEach((line,k)=>ctx!.fillText(line,left+i*columnWidth+7*scale,y+(17+k*13)*scale));
   });
   y+=headerHeight;
  };
  header();
  for(const [rowIndex,row] of table.rows.entries()){
   const wrapped=row.map(value=>cellLines(value,columnWidth-12*scale,9.5));
   const rowHeight=(14+Math.max(...wrapped.map(x=>x.length))*13)*scale;
   if(y+rowHeight>height-60*scale){flush();header();}
   const top=y;
   ctx!.fillStyle=rowIndex%2?'#ffffff':'#f2f8f5';ctx!.fillRect(left,top,maxWidth,rowHeight);
   ctx!.fillStyle='#d8e9e3';ctx!.fillRect(left,top+rowHeight-scale,maxWidth,scale);
   wrapped.forEach((lines,i)=>drawCellLines(lines,left+i*columnWidth+7*scale,top+17*scale,9.5));
   y+=rowHeight;
  }
  y+=12*scale;
 };

 /** Compact PDF chart now uses the same saffron curved frame as the on-screen kundli.
  * Small page layouts keep reduced labels while preserving the shared visual identity. */
 const drawClassicChart=(chart:CanvasKundliChart,x:number,top:number,side:number)=>{
  ctx!.fillStyle='#FFF8F4';ctx!.fillRect(x,top,side,side);
  ctx!.fillStyle='rgba(255,237,227,0.40)';ctx!.fillRect(x+side*0.05,top+side*0.05,side*0.90,side*0.90);
  if(!isKundliReport&&watermarkSettings.kundliEnabled)drawWatermark(x+side/2,top+side/2,side*.35,Math.min(.03,watermarkSettings.kundliOpacity));
  ctx!.strokeStyle='#FF6716';ctx!.lineWidth=.9*scale;
  const radius=side*0.038;
  ctx!.beginPath();ctx!.moveTo(x+radius,top);ctx!.lineTo(x+side-radius,top);ctx!.quadraticCurveTo(x+side,top,x+side,top+radius);ctx!.lineTo(x+side,top+side-radius);ctx!.quadraticCurveTo(x+side,top+side,x+side-radius,top+side);ctx!.lineTo(x+radius,top+side);ctx!.quadraticCurveTo(x,top+side,x,top+side-radius);ctx!.lineTo(x,top+radius);ctx!.quadraticCurveTo(x,top,x+radius,top);ctx!.stroke();
  ctx!.beginPath();
  ctx!.moveTo(x+side*0.03,top+side*0.03);ctx!.lineTo(x+side*0.47,top+side*0.47);
  ctx!.moveTo(x+side*0.97,top+side*0.03);ctx!.lineTo(x+side*0.53,top+side*0.47);
  ctx!.moveTo(x+side*0.47,top+side*0.53);ctx!.lineTo(x+side*0.03,top+side*0.97);
  ctx!.moveTo(x+side*0.53,top+side*0.53);ctx!.lineTo(x+side*0.97,top+side*0.97);
  ctx!.stroke();
  ctx!.beginPath();ctx!.moveTo(x+side*0.50,top+side*0.03);ctx!.bezierCurveTo(x+side*0.51,top+side*0.15,x+side*0.70,top+side*0.18,x+side*0.715,top+side*0.31);ctx!.bezierCurveTo(x+side*0.84,top+side*0.32,x+side*0.87,top+side*0.47,x+side*0.97,top+side*0.50);ctx!.bezierCurveTo(x+side*0.87,top+side*0.53,x+side*0.84,top+side*0.68,x+side*0.715,top+side*0.69);ctx!.bezierCurveTo(x+side*0.70,top+side*0.82,x+side*0.51,top+side*0.85,x+side*0.50,top+side*0.97);ctx!.bezierCurveTo(x+side*0.49,top+side*0.85,x+side*0.30,top+side*0.82,x+side*0.285,top+side*0.69);ctx!.bezierCurveTo(x+side*0.16,top+side*0.68,x+side*0.13,top+side*0.53,x+side*0.03,top+side*0.50);ctx!.bezierCurveTo(x+side*0.13,top+side*0.47,x+side*0.16,top+side*0.32,x+side*0.285,top+side*0.31);ctx!.bezierCurveTo(x+side*0.30,top+side*0.18,x+side*0.49,top+side*0.15,x+side*0.50,top+side*0.03);ctx!.stroke();
  const positions:[number,number][]=[
   [.50,.28],[.31,.14],[.17,.30],[.29,.50],[.17,.70],[.31,.86],
   [.50,.72],[.69,.86],[.83,.70],[.71,.50],[.83,.30],[.69,.14]
  ];
  const bodySize=Math.max(6.2,Math.min(8.5,side/scale/28));
  const numSize=Math.max(6.2,bodySize-.5);
  ctx!.textAlign='center';
  for(let i=0;i<12;i++){
   const [u,v]=positions[i],cx=x+u*side,cy=top+v*side;
   if(Number.isInteger(chart.ascendantSignIndex)){
    ctx!.fillStyle='#B45309';ctx!.font=`${numSize*scale}px ${font}`;
    const signPositions:[number,number][]=
     [[.50,.34],[.35,.20],[.22,.34],[.35,.50],[.22,.66],[.35,.80],[.50,.66],[.65,.80],[.78,.66],[.65,.50],[.78,.34],[.65,.20]];
    const [sx,sy]=signPositions[i];
    ctx!.fillText(String((chart.ascendantSignIndex!+i)%12+1),x+sx*side,top+sy*side);
   }
   const planets=chart.housePlanets[i+1]||[];
   const displayed=planets.length>4?[...planets.slice(0,3),`+${planets.length-3}`]:planets;
   const split=Math.ceil(displayed.length/2);
   const rows=[displayed.slice(0,split).join(' '),displayed.slice(split).join(' ')].filter(Boolean);
   for(const [rowIndex,row] of rows.entries()){
    ctx!.fillStyle=/श|राहु|केतु/.test(row)?'#1d4ed8':/बु|गु/.test(row)?'#15803d':/शु/.test(row)?'#a21caf':'#163b39';
    ctx!.font=`${bodySize*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(row),cx,cy+(rowIndex*8+3)*scale,side*.235);
   }
   pageLines.push({text:`भाव ${i+1}: ${planets.join(' ')||'रिक्त'}`,y:cy/scale,size:bodySize});
  }
  drawPdfSaffronSwastik(x+side/2,top+side/2,side);
  ctx!.textAlign='start';ctx!.fillStyle='#163b39';
 };
 const drawClassicChartGroup=(charts:CanvasKundliChart[])=>{
  const count=charts.length,columns=count>=3?3:count===2?2:1;
  const gap=12*scale,side=columns===1?Math.min(205*scale,maxWidth):(maxWidth-gap*(columns-1))/columns;
  const rowHeight=side+31*scale;
  for(let offset=0;offset<count;offset+=columns){
   if(y+rowHeight>height-53*scale)flush();
   const top=y;
   for(let column=0;column<columns&&offset+column<count;column++){
    const chart=charts[offset+column],x=columns===1?(width-side)/2:left+column*(side+gap);
    ctx!.fillStyle='#1f2937';ctx!.font=`${(columns===3?9:10.5)*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(chart.title),x,top,side);
    drawClassicChart(chart,x,top+12*scale,side);
   }
   y=top+rowHeight;
   for(const chart of charts.slice(offset,offset+columns)){
    for(let house=1;house<=12;house++){
     const names=chart.housePlanets[house]||[];
     if(names.length>4)write(`${chart.title} — भाव ${house}: ${names.join(', ')}`);
    }
   }
   y+=5*scale;
  }
 };
 /** Full-width, actual-column ruled table. No tall individual record cards. */
 const drawClassicTable=(table:CanvasPdfTable)=>{
  const count=table.headers.length;
  let weights:number[];
  if(count===8)weights=[.11,.09,.09,.09,.10,.12,.24,.16];
  else if(count===7)weights=[.115,.105,.115,.145,.145,.18,.195];
  else if(count===6&&table.headers[1].includes('१२ राशियों'))weights=[.14,.37,.10,.13,.13,.13];
  else if(count===6)weights=[.14,.12,.15,.23,.10,.26];
  else if(count===5)weights=[.20,.19,.19,.14,.28];
  else weights=Array.from({length:count},()=>1/count);
  const widths=weights.map(weight=>weight*maxWidth);
  const xAt=(column:number)=>left+widths.slice(0,column).reduce((sum,part)=>sum+part,0);
  const fontSize=count===8?7.9:count>=7?8.1:count===6?8.7:9.2;
  const textStep=count===8?9.7:count>=7?10.8:11.8;
  const headerRows=table.headers.map((value,i)=>cellLines(value,widths[i]-9*scale,fontSize));
  const headerHeight=(10+Math.max(...headerRows.map(lines=>lines.length))*textStep)*scale;
  if(table.rows.length){
   const firstLines=table.rows[0].map((value,i)=>cellLines(value,widths[i]-9*scale,fontSize));
   const firstHeight=((count===8?6:9)+Math.max(...firstLines.map(lines=>lines.length))*textStep)*scale;
   if(y+headerHeight+firstHeight>height-54*scale)flush();
  }
  const header=()=>{
   if(y+headerHeight>height-56*scale)flush();
   const start=y;
   ctx!.fillStyle='#fff5d6';ctx!.fillRect(left,start,maxWidth,headerHeight);
   ctx!.fillStyle='#b91c1c';ctx!.fillRect(left,start,maxWidth,1.15*scale);
   headerRows.forEach((lines,i)=>{
    ctx!.font=`${fontSize*scale}px ${font}`;ctx!.fillStyle='#1f2937';
    lines.forEach((line,j)=>ctx!.fillText(line,xAt(i)+4*scale,start+(13+j*textStep)*scale));
   });
   ctx!.fillStyle='#b91c1c';ctx!.fillRect(left,start+headerHeight-scale,maxWidth,scale);
   y+=headerHeight;
  };
  header();
  for(const [index,row] of table.rows.entries()){
   const wrapped=row.map((value,i)=>cellLines(value,widths[i]-9*scale,fontSize));
   const rowHeight=((count===8?6:9)+Math.max(...wrapped.map(lines=>lines.length))*textStep)*scale;
   if(y+rowHeight>height-54*scale){flush();header();}
   const start=y;
   if(index%2===0){ctx!.fillStyle='#fcfcfc';ctx!.fillRect(left,start,maxWidth,rowHeight);}
   wrapped.forEach((lines,i)=>drawCellLines(lines,xAt(i)+4*scale,start+12*scale,fontSize,textStep));
   ctx!.fillStyle='#e5e7eb';ctx!.fillRect(left,start+rowHeight-.6*scale,maxWidth,.6*scale);
   y+=rowHeight;
  }
  y+=12*scale;
 };
 const drawClassicCover=()=>{
  if(!data.cover)return;
  const center=width/2;
  ctx!.textAlign='center';ctx!.fillStyle='#991b1b';ctx!.font=`${13*scale}px ${font}`;
  ctx!.fillText('॥ श्री गणेशाय नमः ॥',center,134*scale);
  ctx!.fillStyle='#1f2937';ctx!.font=`${22*scale}px ${font}`;
  ctx!.fillText('सम्पूर्ण जन्मकुंडली',center,193*scale);
  ctx!.fillStyle='#991b1b';ctx!.font=`${23*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(data.cover.name),center,261*scale,width-90*scale);
  ctx!.font=`${11.5*scale}px ${font}`;
  ctx!.fillText(`जन्म: ${data.cover.date}  |  ${data.cover.time}`,center,290*scale);
  ctx!.fillText(normalizePdfPrintableText(data.cover.place),center,315*scale);
  ctx!.fillStyle='#b91c1c';ctx!.fillRect(100*scale,345*scale,width-200*scale,.85*scale);
  drawGaneshaCover(489*scale,240*scale,240*scale);
  ctx!.fillStyle='#1f2937';ctx!.font=`${13*scale}px ${font}`;
  ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा',center,625*scale);
  ctx!.font=`${10.5*scale}px ${font}`;
  ctx!.fillText('वैदिक ज्योतिष परामर्श',center,650*scale);
  ctx!.fillStyle='#991b1b';ctx!.fillText(`अयनांश: ${data.cover.ayanamsha}`,center,675*scale);
  ctx!.textAlign='start';flush();
 };

 /** Fixed-page visual geometry from the user-supplied Letter-size report.
  * Only calculated app data is inserted; proprietary interpretation text is
  * not included or bundled. */
 const referenceChart=(chart:CanvasKundliChart,x:number,top:number,w:number,h:number,stroke='#111827')=>{
  ctx!.fillStyle='#fff';ctx!.fillRect(x,top,w,h);
  if(!isKundliReport&&watermarkSettings.kundliEnabled)drawWatermark(x+w/2,top+h/2,Math.min(w,h)*.25,Math.min(.018,watermarkSettings.kundliOpacity));
  ctx!.strokeStyle=stroke;ctx!.lineWidth=(stroke==='#111827'?.85:1.05)*scale;ctx!.strokeRect(x,top,w,h);
  ctx!.beginPath();
  ctx!.moveTo(x,top);ctx!.lineTo(x+w,top+h);
  ctx!.moveTo(x+w,top);ctx!.lineTo(x,top+h);
  ctx!.moveTo(x+w/2,top);ctx!.lineTo(x+w,top+h/2);
  ctx!.lineTo(x+w/2,top+h);ctx!.lineTo(x,top+h/2);
  ctx!.closePath();ctx!.stroke();
  const places:[number,number][]=[
   [.5,.28],[.25,.12],[.12,.25],[.28,.5],[.12,.75],[.25,.88],
   [.5,.72],[.75,.88],[.88,.75],[.72,.5],[.88,.25],[.75,.12]
  ];
  const size=Math.max(6.2,Math.min(9,Math.min(w/scale,h/scale)/22));
  ctx!.textAlign='center';
  for(let i=0;i<12;i++){
   const [u,v]=places[i],cx=x+u*w,cy=top+v*h;
   if(Number.isInteger(chart.ascendantSignIndex)){
    ctx!.fillStyle='#111827';ctx!.font=`${Math.max(7,size-.3)*scale}px ${font}`;
    ctx!.fillText(String((chart.ascendantSignIndex!+i)%12+1),cx,cy-8*scale);
   }
   const all=chart.housePlanets[i+1]||[],view=all.length>4?[...all.slice(0,3),`+${all.length-3}`]:all;
   const cut=Math.ceil(view.length/2),lines=[view.slice(0,cut).join(' '),view.slice(cut).join(' ')].filter(Boolean);
   for(const [row,label] of lines.entries()){
    ctx!.font=`${size*scale}px ${font}`;
    ctx!.fillStyle=/श|रा|केतु/.test(label)?'#1d4ed8':/बु/.test(label)?'#15803d':/शु/.test(label)?'#a21caf':/मं|सू/.test(label)?'#b91c1c':'#654321';
    ctx!.fillText(normalizePdfPrintableText(label),cx,cy+(3+row*9)*scale,w*.21);
   }
   pageLines.push({text:`भाव ${i+1}: ${all.join(' ')||'रिक्त'}`,y:cy/scale,size});
  }
  const swCx=x+w/2,swCy=top+h/2,arm=Math.min(w,h)*0.037;
  ctx!.strokeStyle='#E9360B';ctx!.lineWidth=1.45*scale;ctx!.lineCap='round';
  ctx!.beginPath();ctx!.moveTo(swCx,swCy-arm*1.35);ctx!.lineTo(swCx,swCy+arm*1.35);ctx!.moveTo(swCx-arm*1.35,swCy);ctx!.lineTo(swCx+arm*1.35,swCy);ctx!.moveTo(swCx,swCy-arm*1.35);ctx!.lineTo(swCx+arm*1.25,swCy-arm*1.35);ctx!.moveTo(swCx+arm*1.35,swCy);ctx!.lineTo(swCx+arm*1.35,swCy-arm*1.25);ctx!.moveTo(swCx,swCy+arm*1.35);ctx!.lineTo(swCx-arm*1.25,swCy+arm*1.35);ctx!.moveTo(swCx-arm*1.35,swCy);ctx!.lineTo(swCx-arm*1.35,swCy+arm*1.25);ctx!.stroke();
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([dx,dy])=>{ctx!.fillStyle='#E9360B';ctx!.beginPath();ctx!.arc(swCx+dx*arm*.8,swCy+dy*arm*.8,arm*.16,0,Math.PI*2);ctx!.fill();});
  ctx!.textAlign='start';ctx!.fillStyle='#163b39';
 };
 type RefSection={heading:string;lines:string[];charts:CanvasKundliChart[];tables:CanvasPdfTable[]};
 const referenceSections=():RefSection[]=>{
  const sections:RefSection[]=[];let current:RefSection|null=null;
  for(let i=data.bodyStartIndex??0;i<data.lines.length;i++){
   const line=data.lines[i];
   if(line.startsWith('## ')){current={heading:line.slice(3),lines:[],charts:[],tables:[]};sections.push(current);}
   else if(current){
    if(data.charts?.[i])current.charts.push(data.charts[i]);
    else if(data.tables?.[i])current.tables.push(data.tables[i]);
    else if(line.trim())current.lines.push(line);
   }
  }
  return sections;
 };
 const referenceCover=()=>{
  if(!data.cover)return;
  ctx!.textAlign='center';ctx!.fillStyle='#991b1b';ctx!.font=`${20*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(data.cover.name).toUpperCase(),width/2,111*scale,width-90*scale);
  ctx!.font=`${11.5*scale}px ${font}`;
  ctx!.fillText(`${data.cover.date}   *   ${data.cover.time}   *   ${normalizePdfPrintableText(data.cover.place)}`,width/2,137*scale,width-70*scale);
  // Main 18/46-page report: exact horizontal AND vertical page-centering.
  // The 408px square fits cleanly between identity data and courtesy section.
  drawGaneshaCover(height/2,408*scale,408*scale);
  ctx!.font=`${10*scale}px ${font}`;ctx!.fillText('सौजन्य',width/2,627*scale);
  ctx!.fillStyle='#111827';ctx!.font=`${16*scale}px ${font}`;
  ctx!.fillText('ज्योतिषाचार्य गणेश बहुगुणा',width/2,652*scale);
  ctx!.fillStyle='#991b1b';ctx!.font=`${10.5*scale}px ${font}`;
  ctx!.fillText('Vedic Astrologer  |  वैदिक ज्योतिष परामर्श',width/2,673*scale);
  ctx!.fillText(`अयनांश: ${data.cover.ayanamsha}`,width/2,694*scale);
  ctx!.textAlign='start';flush();
 };
 const referenceBirth=(birth:string[],panchang:string[])=>{
  const details=data.referenceBirthPage;
  ctx!.strokeStyle='#ba2924';ctx!.lineWidth=1*scale;
  ctx!.strokeRect(42*scale,50*scale,width-84*scale,695*scale);
  ctx!.fillStyle='#fff';ctx!.fillRect(206*scale,27*scale,200*scale,28*scale);
  ctx!.strokeRect(206*scale,27*scale,200*scale,28*scale);
  ctx!.textAlign='center';ctx!.fillStyle='#111827';ctx!.font=`${15*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(data.cover?.name||''),width/2,46*scale,190*scale);
  ctx!.fillStyle='#a51c16';ctx!.font=`${12*scale}px ${font}`;
  ctx!.fillText('जन्म विवरण',174*scale,80*scale);
  ctx!.fillText('जन्मकालीन पंचांगादि',431*scale,80*scale);
  ctx!.textAlign='start';ctx!.fillStyle='#d43f36';
  ctx!.fillRect(306*scale,94*scale,.65*scale,637*scale);
  // Alignment contract: label / colon / value stay in separate columns.
  // Devanagari shaping is still performed by the existing offline Canvas font.
  const sectionHeading=(heading:string,x:number,center:number,at:number,w:number)=>{
   ctx!.fillStyle='#9f1e19';ctx!.font=`${11.2*scale}px ${font}`;ctx!.textAlign='center';
   ctx!.fillText(heading,center*scale,at*scale,w*scale);
   ctx!.textAlign='start';ctx!.fillStyle='#cc3c34';
   ctx!.fillRect(x*scale,(at+4)*scale,w*scale,.65*scale);
  };
  const drawRows=(rows:ReferencePrintField[],x:number,colon:number,valueX:number,at:number,maxY:number,pt=9.25,extraGap=0)=>{
   const start=at;
   // Fit without replacing original data or changing the content's values.
   const layoutFor=(size:number)=>{
    let cursor=at;
    const layout=rows.map(row=>{
     const available=(x<300?291:553)-valueX;
     const wrapped=cellLines(normalizePdfPrintableText(row.value),available*scale,size);
     const step=Math.max(13,wrapped.length*(size+2.8)+2.2)+extraGap;
     const entry={row,wrapped,cursor};cursor+=step;
     return entry;
    });
    return {layout,end:cursor};
   };
   let size=pt,composed=layoutFor(size);
   while(composed.end>maxY&&size>7.1){size-=.25;composed=layoutFor(size);}
   for(const {row,wrapped,cursor} of composed.layout){
    if(cursor>maxY)continue;
    ctx!.fillStyle=row.emphasis?'#1f2937':'#283331';
    ctx!.font=`${row.emphasis?'bold ':''}${size*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(row.label),x*scale,cursor*scale,(colon-x-5)*scale);
    ctx!.fillText(':',colon*scale,cursor*scale);
    ctx!.fillStyle=row.emphasis?'#111827':'#273a39';
    const safe=wrapped.slice(0,Math.max(0,Math.floor((maxY-cursor)/(size+2.8))+1));
    safe.forEach((line,i)=>ctx!.fillText(line,valueX*scale,(cursor+i*(size+2.8))*scale));
    pageLines.push({text:`${row.label}: ${row.value}`,y:cursor,size});
   }
   return Math.min(maxY,composed.end)-start;
  };
  if(details){
   ctx!.strokeStyle='#d54b44';ctx!.lineWidth=.7*scale;
   ctx!.strokeRect(58*scale,91*scale,230*scale,135*scale);
   drawRows(details.birth,68,170,181,109,222,9.1);
   drawRows(details.placeAndTime,68,170,181,247,385,8.85);
   sectionHeading('पारिवारिक विवरण',66,173,408,225);
   drawRows(details.family,69,170,181,429,505,8.8);
   sectionHeading('अवकहड़ा चक्र',66,173,528,225);
   drawRows(details.avakhada,69,170,181,550,731,8.6);
   let rightY=104;
   for(const [index,section] of details.panchang.entries()){
    if(index>0)rightY+=18;
    ctx!.font=`${9.2*scale}px ${font}`;ctx!.fillStyle='#202525';
    ctx!.fillText(section.heading,326*scale,rightY*scale);
    ctx!.fillStyle='#bb5552';ctx!.fillRect(326*scale,(rightY+4)*scale,221*scale,.38*scale);
    rightY+=20;
    const used=drawRows(section.fields,326,436,447,rightY,732,8.8,1.6);
    rightY+=used;
   }
  }else{
   // Backward-compatible source-layout fallback if a supplemental birth
   // calculation is missing on an offline device; never print invented data.
   const unpack=(values:string[])=>values.flatMap(line=>line.split(/\s*\|\s*/u)).filter(Boolean).map(value=>{
    const split=value.indexOf(':');return split>0?{label:value.slice(0,split),value:value.slice(split+1)}:{label:'विवरण',value};
   });
   drawRows(unpack(birth),68,170,181,110,730);
   drawRows(unpack(panchang),326,436,447,110,730);
  }
  flush();
 };
 const referenceCompactTable=(table:CanvasPdfTable,top:number)=>{
  const n=table.headers.length,weights=n===6?[.14,.13,.16,.22,.10,.25]:Array.from({length:n},()=>1/n);
  const widths=weights.map(part=>part*maxWidth);
  const at=(col:number)=>left+widths.slice(0,col).reduce((sum,w)=>sum+w,0);
  y=top*scale;ctx!.fillStyle='#fff3d2';ctx!.fillRect(left,y,maxWidth,22*scale);
  ctx!.fillStyle='#b91c1c';ctx!.fillRect(left,y,maxWidth,scale);
  table.headers.forEach((text,i)=>{
   ctx!.fillStyle='#111827';ctx!.font=`${8*scale}px ${font}`;
   ctx!.fillText(normalizePdfPrintableText(text),at(i)+3*scale,y+14*scale,widths[i]-5*scale);
  });
  y+=22*scale;
  for(const [rowIndex,row] of table.rows.entries()){
   const wrapped=row.map((value,i)=>cellLines(value,widths[i]-7*scale,8));
   const heightNeeded=(6+Math.max(...wrapped.map(lines=>lines.length))*10.5)*scale;
   if(y+heightNeeded>height-44*scale){flush();y=70*scale;}
   if(rowIndex%2===0){ctx!.fillStyle='#fffaf3';ctx!.fillRect(left,y,maxWidth,heightNeeded);}
   wrapped.forEach((lines,i)=>drawCellLines(lines,at(i)+3*scale,y+12*scale,8,10.5));
   ctx!.fillStyle='#c2410c';ctx!.fillRect(left,y+heightNeeded-.5*scale,maxWidth,.5*scale);
   y+=heightNeeded;
  }
 };
 const referenceHero=(charts:CanvasKundliChart[],table?:CanvasPdfTable)=>{
  const d1=charts.find(c=>/D1|लग्न/.test(c.title))||charts[0];
  const moon=charts.find(c=>/Moon|चन्द्र/.test(c.title));
  const d9=charts.find(c=>/D9|नवांश/.test(c.title));
  ctx!.strokeStyle='#dc2626';ctx!.lineWidth=1.2*scale;
  ctx!.strokeRect(43*scale,50*scale,526*scale,696*scale);
  ctx!.textAlign='center';ctx!.fillStyle='#991b1b';ctx!.font=`${10.5*scale}px ${font}`;
  ctx!.fillText(`${data.cover?.date||''}   *   ${data.cover?.time||''}`,width/2,74*scale);
  ctx!.textAlign='start';if(d1)referenceChart(d1,50*scale,91*scale,512*scale,266*scale,'#1616a9');
  [moon,d9].filter((c):c is CanvasKundliChart=>!!c).forEach((c,i)=>{
   const x=(i===0?50:312)*scale;
   ctx!.fillStyle='#991b1b';ctx!.font=`${11*scale}px ${font}`;
   ctx!.fillText(normalizePdfPrintableText(c.title),x,374*scale,250*scale);
   ctx!.strokeStyle='#ad5617';ctx!.lineWidth=1.3*scale;
   ctx!.strokeRect(x-1.2*scale,383.8*scale,252.4*scale,162.4*scale);
   referenceChart(c,x,385*scale,250*scale,160*scale);
  });
  if(table)referenceCompactTable(table,564);
  flush();
 };
 const referenceVargas=(charts:CanvasKundliChart[],number:number)=>{
  ctx!.strokeStyle='#1f2937';ctx!.lineWidth=.8*scale;
  ctx!.strokeRect(43*scale,51*scale,width-86*scale,692*scale);
  ctx!.fillStyle='#111827';ctx!.font=`${10*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(`${data.cover?.date||''}   ${data.cover?.time||''}   ${data.cover?.place||''}`),59*scale,70*scale,width-118*scale);
  ctx!.fillText(`वर्ग कुण्डलियाँ ${number} (Vargas)`,59*scale,91*scale);
  ctx!.fillRect(59*scale,101*scale,width-118*scale,.7*scale);
  charts.forEach((chart,i)=>{
   const x=(57+i%3*170)*scale,top=(141+Math.floor(i/3)*180)*scale;
   ctx!.font=`${9*scale}px ${font}`;ctx!.fillStyle='#111827';
   ctx!.fillText(normalizePdfPrintableText(chart.title),x,top-8*scale,155*scale);
   referenceChart(chart,x,top,155*scale,143*scale);
  });
  flush();
 };
 const referenceAnnexTitle=(heading:string,subheading:string)=>{
  ctx!.strokeStyle='#b73930';ctx!.lineWidth=.9*scale;
  ctx!.strokeRect(43*scale,55*scale,526*scale,687*scale);
  ctx!.fillStyle='#9f1e19';ctx!.font=`${13*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(heading),59*scale,84*scale,488*scale);
  ctx!.fillStyle='#374151';ctx!.font=`${8.5*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(subheading),59*scale,106*scale,490*scale);
  ctx!.fillStyle='#b73930';ctx!.fillRect(59*scale,116*scale,494*scale,.7*scale);
 };
 const referenceAshtakaCharts=(av:ReferenceAshtakavargaPage)=>{
  referenceAnnexTitle('भिन्नाष्टकवर्ग एवं सर्वाष्टकवर्ग (BAV / SAV)',
   'प्रत्येक घर में पहले राशि संख्या और नीचे उस राशि के वास्तविक बिन्दु हैं।');
  const items=[...av.bav.map(row=>({title:`${row.title} - ${row.total}`,bindus:row.bindus})),
   {title:`सर्वाष्टकवर्ग - ${av.totalBindus}`,bindus:av.sav}];
  items.forEach((item,i)=>{
   const x=(57+i%3*170)*scale,top=(146+Math.floor(i/3)*176)*scale;
   ctx!.fillStyle='#111827';ctx!.font=`${9.2*scale}px ${font}`;
   ctx!.fillText(normalizePdfPrintableText(item.title),x,top-8*scale,155*scale);
   const houses:Record<number,string[]>={};
   for(let house=1;house<=12;house++){
    const sign=(av.ascendantSignIndex+house-1)%12;
    houses[house]=[String(item.bindus[sign])];
   }
   referenceChart({title:item.title,housePlanets:houses,ascendantSignIndex:av.ascendantSignIndex},
    x,top,155*scale,140*scale);
  });
  if(items.length<9){
   const x=(57+(items.length%3)*170)*scale,top=(146+Math.floor(items.length/3)*176)*scale;
   ctx!.fillStyle='#9f1e19';ctx!.font=`${10.5*scale}px ${font}`;
   ctx!.fillText('गणना-सार',x,top+20*scale,155*scale);
   ctx!.fillStyle='#273333';ctx!.font=`${9*scale}px ${font}`;
   ctx!.fillText(`सभी राशियों का कुल: ${av.totalBindus}`,x,top+45*scale,155*scale);
   ctx!.fillText(`लग्न राशि: ${av.ascendantSignIndex+1}`,x,top+65*scale,155*scale);
   ctx!.fillText('राशि 1 = मेष, 12 = मीन',x,top+85*scale,155*scale);
  }
  flush();
 };
 const referenceAshtakaMatrix=(av:ReferenceAshtakavargaPage)=>{
  referenceAnnexTitle('अष्टकवर्ग बिन्दु-सारणी (राशि क्रम 1–12)',
   'मेष से मीन तक 12 राशियाँ; सभी स्तम्भ मूल गणना से लिए गए हैं।');
  const signs=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या',
   'तुला','वृश्चिक','धनु','मकर','कुम्भ','मीन'];
  const columns=[...av.bav.map(row=>row.title),'सर्व'];
  const startX=59,rowWidth=494,labelWidth=100,numberWidth=(rowWidth-labelWidth)/columns.length;
  const rowTop=147,rowHeight=37,headerHeight=27;
  ctx!.fillStyle='#fdf1e4';ctx!.fillRect(startX*scale,rowTop*scale,rowWidth*scale,headerHeight*scale);
  ctx!.textAlign='center';ctx!.fillStyle='#8f2019';ctx!.font=`${8.4*scale}px ${font}`;
  ctx!.fillText('राशि', (startX+labelWidth/2)*scale,(rowTop+17)*scale,labelWidth*scale);
  columns.forEach((name,i)=>ctx!.fillText(normalizePdfPrintableText(name),
   (startX+labelWidth+(i+.5)*numberWidth)*scale,(rowTop+17)*scale,(numberWidth-3)*scale));
  for(let row=0;row<12;row++){
   const yy=rowTop+headerHeight+row*rowHeight;
   if(row%2===0){ctx!.fillStyle='#fff9f4';ctx!.fillRect(startX*scale,yy*scale,rowWidth*scale,rowHeight*scale);}
   ctx!.fillStyle='#1f2937';ctx!.font=`${9.2*scale}px ${font}`;
   ctx!.fillText(`${row+1}. ${signs[row]}`,(startX+labelWidth/2)*scale,(yy+23)*scale,(labelWidth-4)*scale);
   const values=[...av.bav.map(item=>item.bindus[row]),av.sav[row]];
   values.forEach((value,col)=>{
    ctx!.fillStyle=col===columns.length-1?'#991b1b':'#1f2937';
    ctx!.font=`${col===columns.length-1?'bold ':''}${10*scale}px ${font}`;
    ctx!.fillText(String(value),(startX+labelWidth+(col+.5)*numberWidth)*scale,(yy+23)*scale);
   });
   ctx!.fillStyle='#eddbcf';ctx!.fillRect(startX*scale,(yy+rowHeight-.6)*scale,rowWidth*scale,.6*scale);
  }
  const bottom=rowTop+headerHeight+12*rowHeight;
  ctx!.fillStyle='#fdf1e4';ctx!.fillRect(startX*scale,bottom*scale,rowWidth*scale,33*scale);
  ctx!.font=`bold ${9.4*scale}px ${font}`;ctx!.fillStyle='#991b1b';
  ctx!.fillText('कुल', (startX+labelWidth/2)*scale,(bottom+21)*scale);
  [...av.bav.map(row=>row.total),av.totalBindus].forEach((value,col)=>ctx!.fillText(String(value),
   (startX+labelWidth+(col+.5)*numberWidth)*scale,(bottom+21)*scale));
  ctx!.textAlign='start';flush();
 };
 const referenceDashaPages=(periods:ReferenceDashaRow[],system:'vimshottari'|'yogini')=>{
  const isYogini=system==='yogini';
  // Three intact Mahadasha blocks per page; no row can cross a page break.
  for(let offset=0;offset<periods.length;offset+=3){
   referenceAnnexTitle(isYogini?'योगिनी महादशा एवं अन्तर्दशा (36-वर्षीय चक्र)':'विंशोत्तरी महादशा एवं अन्तर्दशा',
    `सारणी ${Math.floor(offset/3)+1} | जन्मस्थान के स्थानीय समय में आरम्भ और समाप्ति तिथियाँ`);
   periods.slice(offset,offset+3).forEach((maha,i)=>{
    const top=133+i*199;
    ctx!.fillStyle='#fef0e7';ctx!.fillRect(59*scale,top*scale,494*scale,27*scale);
    ctx!.fillStyle=maha.isCurrent?'#0e6c58':'#9f1e19';
    ctx!.font=`bold ${10.2*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(`${offset+i+1}. ${maha.lord} महादशा${maha.isCurrent?' (वर्तमान)':''}`),
     64*scale,(top+17)*scale,164*scale);
    ctx!.font=`${8.4*scale}px ${font}`;
    ctx!.fillText(normalizePdfPrintableText(`${maha.start}  से  ${maha.end}`),
     225*scale,(top+17)*scale,322*scale);
    const headings=['अन्तर्दशा','आरम्भ','समाप्ति'];
    [64,194,373].forEach((xx,col)=>{
     ctx!.fillStyle='#7f1d1d';ctx!.font=`${8*scale}px ${font}`;
     ctx!.fillText(headings[col],xx*scale,(top+42)*scale);
    });
    (maha.subPeriods||[]).forEach((antar,j)=>{
     const yy=top+46+j*16.2;
     if(j%2===0){ctx!.fillStyle='#fafafa';ctx!.fillRect(60*scale,yy*scale,491*scale,16.2*scale);}
     ctx!.fillStyle=antar.isCurrent?'#0e6c58':'#273333';
     ctx!.font=`${antar.isCurrent?'bold ':''}${8.8*scale}px ${font}`;
     ctx!.fillText(normalizePdfPrintableText(`${j+1}. ${antar.lord}${antar.isCurrent?' *':''}`),
      65*scale,(yy+11.5)*scale,120*scale);
     ctx!.fillText(normalizePdfPrintableText(antar.start),194*scale,(yy+11.5)*scale,166*scale);
     ctx!.fillText(normalizePdfPrintableText(antar.end),373*scale,(yy+11.5)*scale,169*scale);
    });
    ctx!.strokeStyle='#d4b0a2';ctx!.lineWidth=.65*scale;
    ctx!.strokeRect(59*scale,top*scale,494*scale,188*scale);
   });
   flush();
  }
  // A readable Pratyantardasha subtable for the current Antardasha (or first
  // available one if the reference date is outside the available period range).
  const pairs=periods.flatMap(maha=>(maha.subPeriods||[]).map(antar=>({maha,antar})));
  const selected=pairs.find(pair=>pair.antar.isCurrent&&pair.antar.subPeriods?.length)
   ||pairs.find(pair=>pair.antar.subPeriods?.length);
  if(selected){
   referenceAnnexTitle(isYogini?'योगिनी प्रत्यन्तरदशा - विस्तृत तिथि सारणी':'प्रत्यन्तरदशा - विस्तृत तिथि सारणी',
    `${selected.maha.lord} महादशा / ${selected.antar.lord} अन्तर्दशा | केवल गणना-आधारित अवधि`);
   ctx!.fillStyle='#fef0e7';ctx!.fillRect(59*scale,137*scale,494*scale,34*scale);
   ctx!.font=`${9.5*scale}px ${font}`;ctx!.fillStyle='#9f1e19';
   ctx!.fillText(normalizePdfPrintableText(`${selected.antar.start}  से  ${selected.antar.end}`),
    67*scale,159*scale,470*scale);
   const titles=['प्रत्यन्तर स्वामी','आरम्भ तिथि','समाप्ति तिथि'];
   [69,222,387].forEach((xx,i)=>{
    ctx!.fillStyle='#991b1b';ctx!.font=`bold ${9.5*scale}px ${font}`;
    ctx!.fillText(titles[i],xx*scale,207*scale);
   });
   (selected.antar.subPeriods||[]).forEach((sub,i)=>{
    const top=220+i*39;
    if(i%2===0){ctx!.fillStyle='#fff7f2';ctx!.fillRect(62*scale,top*scale,488*scale,38*scale);}
    ctx!.font=`${sub.isCurrent?'bold ':''}${9.5*scale}px ${font}`;
    ctx!.fillStyle=sub.isCurrent?'#0e6c58':'#25313b';
    ctx!.fillText(normalizePdfPrintableText(`${i+1}. ${sub.lord}${sub.isCurrent?' (वर्तमान)':''}`),
     69*scale,(top+24)*scale,146*scale);
    ctx!.fillText(normalizePdfPrintableText(sub.start),222*scale,(top+24)*scale,160*scale);
    ctx!.fillText(normalizePdfPrintableText(sub.end),387*scale,(top+24)*scale,158*scale);
    ctx!.fillStyle='#eddbcf';ctx!.fillRect(62*scale,(top+37.3)*scale,488*scale,.7*scale);
   });
   flush();
  }
 };
 const renderReferenceKundli=()=>{
  const sections=referenceSections();
  const birth=sections.find(s=>/जन्म विवरण/.test(s.heading));
  const charts=sections.find(s=>/लग्न एवं नवांश/.test(s.heading));
  const vargas=sections.find(s=>/उपलब्ध अन्य वर्ग/.test(s.heading));
  const planets=sections.find(s=>/नवग्रह स्पष्ट/.test(s.heading));
  const panchang=sections.find(s=>/दैनिक वैदिक पंचांग/.test(s.heading));
  referenceCover();
  referenceBirth(birth?.lines||[],panchang?.lines||[]);
  referenceHero(charts?.charts||[],planets?.tables[0]);
  // Page 4 of the supplied sample repeats D1/D9 before the other divisional
  // charts. Repeating those *actual* chart models produces a full 3×3 matrix
  // without inventing D-series calculations missing from this installation.
  const allVargaCharts=[...(charts?.charts.filter(c=>/D1|लग्न|D9|नवांश/.test(c.title))||[]),...(vargas?.charts||[])];
  for(let i=0;i<allVargaCharts.length;i+=9)
   referenceVargas(allVargaCharts.slice(i,i+9),Math.floor(i/9)+1);
  if(data.referenceAshtakavarga){
   referenceAshtakaCharts(data.referenceAshtakavarga);
   referenceAshtakaMatrix(data.referenceAshtakavarga);
  }
  if(data.referenceDasha?.length)referenceDashaPages(data.referenceDasha,'vimshottari');
  if(data.referenceYoginiDasha?.length)referenceDashaPages(data.referenceYoginiDasha,'yogini');
  for(const section of sections){
   if(section===birth||section===charts||section===vargas||section===planets)continue;
   // Dedicated source-like tables above contain the same original rows; don't
   // reprint them later with a different opacity or inconsistent line breaks.
   if(data.referenceDasha?.length&&/विंशोत्तरी महादशा/.test(section.heading))continue;
   if(data.referenceYoginiDasha?.length&&/योगिनी महादशा/.test(section.heading))continue;
   if(data.referenceAshtakavarga&&/अष्टकवर्ग एवं सर्वाष्टकवर्ग/.test(section.heading))continue;
   if(y>height-160*scale)flush();
   write(section.heading,true,true);
   for(const paragraph of section.lines)write(paragraph);
   for(const table of section.tables)drawClassicTable(table);
   if(section.charts.length)drawClassicChartGroup(section.charts);
  }
  flush();
  return makePdf(images,fontBytes,pageWidth,pageHeight);
 };

 const drawPremiumCover=()=>{
  const info=data.cover;
  if(!info)return;
  const center=width/2;
  ctx!.fillStyle='#a4712c';ctx!.fillRect(55*scale,113*scale,width-110*scale,2*scale);
  ctx!.textAlign='center';ctx!.fillStyle='#a4712c';
  ctx!.font=`${17*scale}px ${font}`;
  ctx!.fillText('॥ श्री गणेशाय नमः ॥',center,153*scale);
  ctx!.font=`${27*scale}px ${font}`;ctx!.fillStyle='#163b39';
  ctx!.fillText('सम्पूर्ण जन्मकुंडली',center,202*scale,width-90*scale);
  ctx!.font=`${12*scale}px ${font}`;ctx!.fillStyle='#4a6b68';
  ctx!.fillText('गणनात्मक वैदिक ज्योतिष रिपोर्ट',center,229*scale);
  ctx!.fillStyle='#f0f8f4';ctx!.fillRect(70*scale,258*scale,width-140*scale,98*scale);
  ctx!.fillStyle='#0f766e';ctx!.font=`${23*scale}px ${font}`;
  ctx!.fillText(normalizePdfPrintableText(info.name),center,294*scale,width-170*scale);
  ctx!.font=`${11*scale}px ${font}`;ctx!.fillStyle='#163b39';
  ctx!.fillText(`जन्म: ${normalizePdfPrintableText(info.date)} | ${normalizePdfPrintableText(info.time)}`,center,320*scale);
  ctx!.fillText(normalizePdfPrintableText(info.place),center,339*scale,width-160*scale);
  drawGaneshaCover(495*scale,245*scale,245*scale);
  ctx!.fillStyle='#a4712c';ctx!.fillRect(70*scale,623*scale,width-140*scale,1.5*scale);
  ctx!.font=`${12*scale}px ${font}`;ctx!.fillStyle='#0f766e';
  ctx!.fillText(`अयनांश: ${normalizePdfPrintableText(info.ayanamsha)}`,center,657*scale);
  ctx!.font=`${10*scale}px ${font}`;ctx!.fillStyle='#506760';
  ctx!.fillText('लग्न चक्र | नवांश | ग्रह स्थिति | दशा | गणना सार',center,689*scale,width-100*scale);
  ctx!.fillText('इस रिपोर्ट में उपलब्ध वास्तविक गणना डेटा ही प्रस्तुत है',center,716*scale,width-100*scale);
  ctx!.textAlign='start';
  flush();
 };

 if(reference)return renderReferenceKundli();
 if(premium&&data.cover)drawPremiumCover();
 if(classic&&data.cover)drawClassicCover();
 if(!premium&&!classic)write(data.title,true);
 for(let index=(premium||classic)?(data.bodyStartIndex??0):0;index<data.lines.length;index++){
  const chart=data.charts?.[index];
  if(classic&&chart){
   const chartGroup=[chart];
   while(data.charts?.[index+1])chartGroup.push(data.charts[++index]);
   drawClassicChartGroup(chartGroup);
  }
  else if(chart)drawKundliChart(chart);
  else if(classic&&data.tables?.[index])drawClassicTable(data.tables[index]);
  else if(data.tables?.[index])drawPremiumTable(data.tables[index]);
  else {const line=data.lines[index];professional&&line.startsWith('## ')?write(line.slice(3),true,true):write(line);}
 }
 flush();
 return makePdf(images,fontBytes,pageWidth,pageHeight);
}
export function savePersonalityPdf(bytes:Uint8Array,filename='personality-hindi.pdf'):void {
 const blob=new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download=filename;anchor.style.display='none';
 document.body.appendChild(anchor);
 try{anchor.click();}finally{anchor.remove();}
 // A mobile browser may take a few seconds to start consuming the Blob URL.
 setTimeout(()=>URL.revokeObjectURL(url),15000);
}
