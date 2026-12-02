import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { assembleAuthoritativePdfPayload, buildReportContentBlocks } from '../engine/pdfGeneratorEngine.ts';
import { buildVedicUnicodePdfInput, renderVedicUnicodePdf, vedicPdfFilename } from '../engine/vedicUnicodePdfEngine.ts';
import { formatKundliPrintText } from '../engine/kundliPdfPrintFormat.ts';

const JPEG='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==';

describe('कार्यक्रम 77 — professional offline Hindi Kundli and Panchang PDF', () => {
  const report = assembleAuthoritativePdfPayload({
    personName: 'परीक्षण जातक', birthDate: '1990-08-15', birthTime: '06:30',
    city: OFFLINE_CITIES[0], ayanamsha: 'Lahiri',
    generatedAtIso: '2026-11-08T10:00:00.000Z',
    includePanchang: true, includeVargas: true, includeShadbala: true
  });

  it('preserves the actual calculation sections and all supplied chart placements', () => {
    const data = buildVedicUnicodePdfInput(report);
    assert.match(data.title, /वैदिक जन्मकुंडली/);
    assert.ok(data.lines.some(line => line.includes('परीक्षण जातक')));
    assert.ok(data.lines.some(line => line.includes('समय क्षेत्र:')));
    assert.ok(data.lines.some(line => line.includes('अयनांश: Lahiri')));
    assert.ok(data.lines.some(line => line.includes('ग्रह') || line.includes('दशा')));
    assert.ok(Object.values(data.charts || {}).length > 0, 'Real calculated D1/varga charts must be retained');
    const charts = Object.values(data.charts || {});
    assert.ok(charts.every(chart => Object.keys(chart.housePlanets).length > 0));
    assert.match(vedicPdfFilename(report), /\.pdf$/);
  });

  it('keeps all generated values in the source-format Letter-page PDF model', () => {
    const data = buildVedicUnicodePdfInput(report);
    const blocks = buildReportContentBlocks(report);
    assert.equal(data.format, 'referenceKundli');
    assert.equal(data.cover?.name, report.birthDetails.personName);
    assert.equal(data.cover?.date, '15 अगस्त 1990');
    assert.equal(data.bodyStartIndex, 6, 'The cover must not duplicate identity lines');
    const sourceTables = blocks.filter(block => block.tableHeaders?.length && block.tableRows?.length);
    const pdfTables = Object.values(data.tables || {});
    assert.equal(pdfTables.length, sourceTables.length);
    for (const [index, block] of sourceTables.entries()) {
      assert.deepEqual(pdfTables[index].headers, block.tableHeaders?.map(formatKundliPrintText));
      assert.deepEqual(pdfTables[index].rows, block.tableRows?.map(row=>row.map(formatKundliPrintText)));
    }
    const originalChartCount=blocks.reduce((count, block) => count + (block.charts?.length || 0), 0);
    const extraVargaCount=report.vargaCharts?.filter(chart=>chart.varga.division!==1&&chart.varga.division!==9).length||0;
    const moonChartCount=report.planets.some(planet=>planet.id==='moon')?1:0;
    assert.equal(Object.keys(data.charts || {}).length, originalChartCount+extraVargaCount+moonChartCount);
    for (const chart of Object.values(data.charts || {})) {
      assert.ok(Number.isInteger(chart.ascendantSignIndex));
    }
    assert.doesNotMatch(JSON.stringify(data),/[०-९]/u,'No Devanagari numeral may remain anywhere in the complete PDF payload');
  });

  it('prints all dates day–Hindi-month–year using English digits, leaving calculation timestamps intact',()=>{
    assert.equal(formatKundliPrintText('जन्म १९९९-०९-१९'), 'जन्म 19 सितम्बर 1999');
    assert.equal(formatKundliPrintText('जन्म १९-०९-१९९९'), 'जन्म 19 सितम्बर 1999');
    assert.equal(formatKundliPrintText('19 Sep 1999'), '19 सितम्बर 1999');
    assert.equal(formatKundliPrintText('03 Apr 2011'), '3 अप्रैल 2011');
    assert.equal(formatKundliPrintText('तिथि १५/०८/१९९० | समय ०६:३०'), 'तिथि 15 अगस्त 1990 | समय 06:30');
    assert.equal(formatKundliPrintText('2026-11-11T06:30:00.000Z'), '2026-11-11T06:30:00.000Z');
    assert.equal(report.birthDetails.birthDate, '1990-08-15', 'Source calculation date must stay immutable');
  });

  it('recreates page 2 with structured birth, family, Avakhada and Panchang columns using real input', () => {
    const data=buildVedicUnicodePdfInput({...report,gender:'स्त्री',familyDetails:{
      grandfatherName:'जाँच दादा',fatherName:'जाँच पिता',motherName:'जाँच माता',
      caste:'परीक्षण',gotra:'परीक्षण गोत्र'
    }});
    const page=data.referenceBirthPage;
    assert.ok(page,'Source-style birth layout must be assembled from existing calculation engines');
    assert.equal(page.birth.find(row=>row.label==='लिंग')?.value,'स्त्री');
    assert.equal(page.family.find(row=>row.label==='दादा का नाम')?.value,'जाँच दादा');
    assert.equal(page.family.find(row=>row.label==='पिता का नाम')?.value,'जाँच पिता');
    assert.equal(page.family.find(row=>row.label==='गोत्र')?.value,'परीक्षण गोत्र');
    for(const label of ['वर्ण','वश्य','नक्षत्र - चरण','योनि','गण','नाड़ी'])
      assert.ok(page.avakhada.some(row=>row.label===label&&row.value!=='अंकित नहीं'));
    assert.ok(page.panchang.flatMap(group=>group.fields).some(row=>row.label==='विक्रम संवत'));
    const absent=buildVedicUnicodePdfInput(report).referenceBirthPage;
    assert.equal(absent?.family.find(row=>row.label==='पिता का नाम')?.value,'अंकित नहीं (ऐच्छिक)');
    const canvas=readFileSync('src/engine/personalityCanvasPdf.ts','utf8');
    assert.match(canvas,/ctx!\.fillText\(':',colon\*scale,cursor\*scale\)/);
  });

  it('uses a genuine bundled Noto font and real PDF-file share instead of a link', () => {
    const studio = readFileSync('src/components/AdminPDFStudio.tsx', 'utf8');
    const engine = readFileSync('src/engine/vedicUnicodePdfEngine.ts', 'utf8');
    const panchang = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');
    assert.match(studio, /renderVedicUnicodePdf/);
    assert.doesNotMatch(studio, /exportAndDownloadVedicPdf/);
    assert.doesNotMatch(studio, /url: window\.location\.href/);
    assert.match(engine, /navigator\.share\(\{ title, files: \[file\] \}\)/);
    assert.match(engine, /savePdfToAndroidStorage/);
    assert.doesNotMatch(panchang, /daily-panchang-download-pdf/); // Phase286: only Kundli/Milan 3-dot PDF actions
    assert.doesNotMatch(panchang, /daily-panchang-share-pdf/);
    assert.match(panchang, /renderPersonalityCanvasPdf/);
    assert.match(readFileSync('src/engine/personalityCanvasPdf.ts', 'utf8'), /NotoSansDevanagari-Regular\.ttf/);
  });

  it('renders a PDF binary with a real embedded TrueType font and chart image objects', async () => {
    const oldDocument = globalThis.document;
    const oldFetch = globalThis.fetch;
    const oldFace = globalThis.FontFace;
    try {
      const ctx = {
        fillStyle:'',strokeStyle:'',font:'',textAlign:'start',lineWidth:0,
        fillRect:()=>{},fillText:()=>{},strokeRect:()=>{},beginPath:()=>{},
        moveTo:()=>{},lineTo:()=>{},closePath:()=>{},stroke:()=>{},
        measureText:(s:string)=>({width:s.length*8})
      };
      const canvas = {width:0,height:0,getContext:()=>ctx,toDataURL:()=>JPEG};
      globalThis.document={createElement:()=>canvas,fonts:{ready:Promise.resolve(),add:()=>{}}} as unknown as Document;
      globalThis.FontFace=class {load=async()=>this;} as unknown as typeof FontFace;
      globalThis.fetch=(async()=>{
        const content=readFileSync('public/fonts/NotoSansDevanagari-Regular.ttf');
        return {ok:true,arrayBuffer:async()=>content.buffer.slice(content.byteOffset,content.byteOffset+content.byteLength)} as Response;
      }) as typeof fetch;
      const bytes=await renderVedicUnicodePdf(report);
      const raw=new TextDecoder('latin1').decode(bytes);
      assert.ok(raw.startsWith('%PDF-1.4'));
      assert.match(raw, /\/FontFile2/);
      assert.match(raw, /\/Subtype \/Image/);
      assert.match(raw, /\/ToUnicode/);
      assert.match(raw, /\/MediaBox \[0 0 612 792\]/, 'Complete Kundli uses original US Letter page dimensions');
      assert.match(raw, /%%EOF/);
      assert.ok(bytes.length>200_000);
    } finally {
      globalThis.document=oldDocument;globalThis.fetch=oldFetch;globalThis.FontFace=oldFace;
    }
  });
});
