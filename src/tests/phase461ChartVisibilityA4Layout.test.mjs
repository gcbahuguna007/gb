import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chartPointDisplayLabel, compactPrintableHouseLabels } from '../engine/chartLabelPresentation.mjs';
import { selectVerifiedPdfExtraPoints } from '../engine/extraPointPresentation.ts';

const file = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const examples = [
  ['uranus','Uranus','अरुण','outer',0,'मेष',1],
  ['neptune','Neptune','वरुण','outer',30,'वृषभ',1],
  ['pluto','Pluto','यम','outer',60,'मिथुन',1],
  ['gulika','Gulika','गुलिक','upagraha',90,'कर्क',1],
  ['mandi','Mandi','मांदी','upagraha',120,'सिंह',1],
].map(([id,name,hindiName,extraGroup,longitude,signHindiName,degreeInSign]) => ({
  id,name,hindiName,extraGroup,longitude:longitude+1,signIndex:Math.floor(longitude/30),signHindiName,
  degreeInSign,degFormatted:'01°00\'00"', calculationBasisHindi:'सत्यापित परीक्षण गणना'
}));
const vis = (p,u) => ({extraPlanetsVisible:p,upagrahasVisible:u});
const GRAHA_ABBR = { Sun:'सू', Moon:'चं',Mars:'मं',Mercury:'बु',Jupiter:'गु',Venus:'शु',Saturn:'श',Rahu:'रा',Ketu:'के' };

test('phase461 all four Main Settings states produce exactly the canonical A4 display abbreviations',()=>{
  for(const [p,u,expected] of [
    [false,false,[]], [true,false,['अरु','वरु','यम']],
    [false,true,['गुलि','मां']], [true,true,['अरु','वरु','यम','गुलि','मां']]
  ]){
    const points=selectVerifiedPdfExtraPoints(examples,vis(p,u));
    assert.deepEqual(points.map(point=>chartPointDisplayLabel(point,GRAHA_ABBR)),expected);
    assert.equal(points.length,expected.length);
  }
});

test('phase461 print chart honors supplied verified extra label instead of ASCII Uranus/Ura or truncated Hindi',()=>{
  const code=file('../engine/kundli46PageEngine.ts');
  assert.match(code,/chartPointDisplayLabel\(p, GRAHA_ABBR\)/);
  assert.match(code,/customChartLabel\?: string/);
  const point=selectVerifiedPdfExtraPoints(examples,vis(true,true))[0];
  assert.equal(chartPointDisplayLabel(point,GRAHA_ABBR),'अरु');
  assert.equal(chartPointDisplayLabel({name:'Uranus'},GRAHA_ABBR),'Ur');
  assert.equal(chartPointDisplayLabel({name:'Sun'},GRAHA_ABBR),'सू');
});

test('phase461 crowded 200x200 A4 chart has no more than two short tokens per row',()=>{
  const planets=['ल','सू','चं','मं','बु','गु','शु','श','रा','के','अरु','वरु','यम','गुलि','मां'].map(text=>({text}));
  for(let n=0;n<=planets.length;n++){
    const selected=planets.slice(0,n);
    const output=compactPrintableHouseLabels(selected);
    assert.ok(output.rows.length<=2);
    assert.ok(output.rows.every(row=>row.trim().split(/\s+/).length<=2));
    if(n>4) assert.ok(output.rows.join(' ').includes('+'+(n-3)),`n=${n} must show omitted count`);
    for(const point of selected) assert.ok(output.fullDescription.includes(point.text));
  }
});

test('phase461 unknown long chart position is retained in the full-description metadata',()=>{
  const result=compactPrintableHouseLabels([
    {text:'गुलि',retro:true,degree:'12°'}, {text:'अरु',combust:true,degree:'03°'},
    {text:'वरु',degree:'18°'}, {text:'यम',degree:'22°'}, {text:'मां',degree:'29°'}
  ]);
  assert.deepEqual(result.rows,['गुलि* अरु^','वरु +2']);
  assert.match(result.fullDescription,/गुलि \(वक्री \*\) 12°/);
  assert.match(result.fullDescription,/मां 29°/);
});

test('phase461 A4 data source only adds extra points in presentation, not nine-planet Shadbala',()=>{
  const doc=file('../components/Kundli46PageDocument.tsx');
  assert.match(doc,/buildHousePlanetsMap\(ascendant\.signIndex, \[\.\.\.planets, \.\.\.extraAtDivision\(1\)\]/);
  assert.match(doc,/getVargaSignIndex\(point\.longitude, div\)/);
  assert.match(doc,/isVerifiedVarga\(div\)/);
  assert.match(doc,/shadbala\.map\(/);
  assert.match(doc,/visibleExtraPoints\.map\(point =>/);
  assert.match(doc,/break-words/);
  const map=file('../engine/kundli46PageEngine.ts');
  assert.match(map,/map\[house\]\.push\(/);
  assert.ok(!/shadbala.*extraAtDivision/.test(doc));
});

test('phase461 renderer only uses compact layout for NorthIndianSmallChart and keeps full SVG title',()=>{
  const svg=file('../components/Kundli46SvgCharts.tsx');
  assert.match(svg,/compactPrintableHouseLabels\(planets\)/);
  assert.match(svg,/labels\.fullDescription/);
  assert.match(svg,/maxWidth: '100%'/);
  assert.match(svg,/labels\.rows\.map/);
});

test('phase461 no independent show-hide UI in A4 and Unicode PDF renderers',()=>{
  for(const src of [file('../components/Kundli46PageDocument.tsx'),file('../engine/vedicUnicodePdfEngine.ts')]) {
    assert.doesNotMatch(src,/settings-show-outer-planets|settings-show-upagrahas/);
    assert.doesNotMatch(src,/saveExtraBodyVisibility\(/);
  }
});

test('phase461 one PDF export snapshot is checked after page content/asset completion',()=>{
  const src=file('../components/AdminPDFStudio.tsx');
  assert.match(src,/const initial = readPdfExtraVisibilitySnapshot\(\)/);
  assert.match(src,/await document\.fonts\?\.ready/);
  assert.match(src,/readPdfExtraVisibilitySnapshot\(\)\.key !== initial\.key/);
  assert.match(src,/pages\.length !== activeTotalPages/);
  assert.match(src,/generateWithStablePdfExtraVisibility/);
});


test('phase461 A4 print supplies visible extra sign legends for D9 and supported divisional grids even when +n collapses a house',()=>{
  const doc=file('../components/Kundli46PageDocument.tsx');
  assert.match(doc,/const extras = extraAtDivision\(div\)/);
  assert.match(doc,/extras\n\s*\}/);
  assert.match(doc,/pdf-d9-extra-legend/);
  assert.match(doc,/pdf-d\$\{item\.div\}-extra-legend/);
  assert.match(doc,/vData\.extras\.map\(point => `\$\{point\.hindiName\}–\$\{point\.signHindiName\}`\)/);
  assert.match(doc,/अतिरिक्त \(D\{item\.div\} राशि\)/);
  assert.doesNotMatch(doc,/D\{item\.div\} अंश/);
});
