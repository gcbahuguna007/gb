import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectVerifiedPdfExtraPoints, overlayVerifiedExtrasOnD1 } from '../engine/extraPointPresentation.ts';
import { EXTRA_BODY_REGISTRY } from '../engine/extraBodyVisibility.ts';

const data = [
  ['uranus', 5, 0, 'मेष', 'outer'],
  ['neptune', 44, 1, 'वृषभ', 'outer'],
  ['pluto', 76, 2, 'मिथुन', 'outer'],
  ['gulika', 120, 4, 'सिंह', 'upagraha'],
  ['mandi', 154, 5, 'कन्या', 'upagraha']
].map(([id, longitude, signIndex, signHindiName, extraGroup]) => ({
  id, longitude, signIndex, signHindiName, extraGroup,
  degreeInSign: longitude % 30, degFormatted: '14°',
  calculationBasisHindi: 'उपलब्ध गणना-विधि', hindiName: 'पुराना नाम', name: 'पुराना नाम',
  customChartLabel: 'अनियंत्रित पहचान'
}));
const state = (p,u) => ({extraPlanetsVisible:p,upagrahasVisible:u});
const fresh = () => ({division:1,ascendantSignIndex:0,housePlanets:{1:['सू'],2:['चं'],5:['मं']}});

test('phase460 four visibility states share exactly one five-ID registry', () => {
  for (const [p,u,expected] of [
    [false,false,[]],
    [true,false,['uranus','neptune','pluto']],
    [false,true,['gulika','mandi']],
    [true,true,['uranus','neptune','pluto','gulika','mandi']]
  ]) {
    const result = selectVerifiedPdfExtraPoints(data,state(p,u));
    assert.deepEqual(result.map(pt => pt.id),expected);
    assert.deepEqual(result.map(pt => pt.hindiName),expected.map(id=>EXTRA_BODY_REGISTRY[id].hindi));
  }
});

test('phase460 PDF rejects extra unknown IDs, wrong group and duplicate without affecting valid evidence', () => {
  const result=selectVerifiedPdfExtraPoints([
    data[0],data[0], {...data[0],id:'yam'},
    {...data[0],id:'dhuma'}, {...data[3],extraGroup:'outer'}, data[2]
  ],state(true,true));
  assert.deepEqual(result.map(x=>x.id),['uranus','pluto']);
});

test('phase460 invalid or speculative longitudes are never displayed', () => {
  const invalid=[
    {...data[0],longitude:NaN}, {...data[0],longitude:-3}, {...data[0],longitude:360},
    {...data[0],signIndex:8}, {...data[0],signHindiName:'धनु'},
    {...data[0],degreeInSign:18}, {...data[0],degFormatted:''},
    {...data[0],calculationBasisHindi:' '}
  ];
  assert.deepEqual(selectVerifiedPdfExtraPoints(invalid,state(true,true)),[]);
});

test('phase460 D1 chart gains selected labels but nine classical positions remain unchanged', () => {
  const original=fresh(), pointData=selectVerifiedPdfExtraPoints(data,state(true,true));
  const overlaid=overlayVerifiedExtrasOnD1(original,pointData);
  assert.deepEqual(original.housePlanets,{1:['सू'],2:['चं'],5:['मं']});
  assert.notEqual(overlaid,original);
  assert.deepEqual(overlaid.housePlanets[1],['सू','अरु']);
  assert.deepEqual(overlaid.housePlanets[2],['चं','वरु']);
  assert.deepEqual(overlaid.housePlanets[3],['यम']);
  assert.deepEqual(overlaid.housePlanets[5],['मं','गुलि']);
  assert.deepEqual(overlaid.housePlanets[6],['मां']);
});

test('phase460 D1 view follows OFF/OFF without extra labels',()=>{
  const original=fresh();
  assert.equal(overlayVerifiedExtrasOnD1(original,selectVerifiedPdfExtraPoints(data,state(false,false))),original);
});

test('phase460 non-D1 charts remain untouched even when extra positions exist', () => {
  for (const division of [2,9,10,30,60]) {
    const chart={...fresh(),division};
    assert.equal(overlayVerifiedExtrasOnD1(chart,selectVerifiedPdfExtraPoints(data,state(true,true))),chart);
  }
});

test('phase460 D1 overlay uses chart ascendant, not potentially stale stored house index',()=>{
  const chart={...fresh(),ascendantSignIndex:4};
  const actual=selectVerifiedPdfExtraPoints(data,state(false,true));
  const result=overlayVerifiedExtrasOnD1(chart,actual);
  assert.ok(result.housePlanets[1].includes('गुलि'));
  assert.ok(result.housePlanets[2].includes('मां'));
});

test('phase460 display names are canonical and input objects are not mutated',()=>{
  const source={...data[2]};
  const result=selectVerifiedPdfExtraPoints([source],state(true,true));
  assert.equal(source.hindiName,'पुराना नाम');
  assert.equal(source.customChartLabel,'अनियंत्रित पहचान');
  assert.equal(result[0].hindiName,'यम');
  assert.equal(result[0].name,'Pluto');
  assert.equal(result[0].customChartLabel,'यम');
});

test('phase460 Unicode export has a single Main Settings gate, D1 overlay and separate details table',()=>{
  const src=readFileSync(new URL('../engine/vedicUnicodePdfEngine.ts',import.meta.url),'utf8');
  assert.match(src,/loadExtraBodyVisibility\(\)/);
  assert.match(src,/selectVerifiedPdfExtraPoints\(visibleExtraPoints, loadExtraBodyVisibility\(\)\)/);
  assert.match(src,/overlayVerifiedExtrasOnD1\(chart, allowedExtraPoints\)/);
  assert.match(src,/chart === block\.charts\?\.\[0\]/);
  assert.match(src,/rows: allowedExtraPoints\.map\(/);
  assert.match(src,/buildReportContentBlocks\(report\)/);
});

test('phase460 explicit Phase398 triage updates only the obsolete assertion, not Shadbala source',()=>{
  const src=readFileSync(new URL('./phase398CheshtaSafeStudy.test.mjs',import.meta.url),'utf8');
  const ui=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
  assert.match(src,/Phase460 triage: a single authoritative memoization site/);
  assert.equal((ui.match(/\|shadbala:p402/g)||[]).length,1);
});
