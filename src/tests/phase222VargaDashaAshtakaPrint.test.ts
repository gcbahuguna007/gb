import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assembleAuthoritativePdfPayload } from '../engine/pdfGeneratorEngine.ts';
import { SHODASHAVARGA_DEFINITIONS } from '../engine/vargaEngine.ts';
import { buildVedicUnicodePdfInput } from '../engine/vedicUnicodePdfEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const report=assembleAuthoritativePdfPayload({
 personName:'प्रिंट सत्यापन',birthDate:'1999-09-19',birthTime:'14:25',
 city:OFFLINE_CITIES[0],ayanamsha:'Lahiri',includeVargas:true,
 includeAshtakavarga:true,generatedAtIso:'2026-11-11T06:30:00.000Z'
});
const pdf=buildVedicUnicodePdfInput(report);

describe('Phase 222 — complete calculated reference print annexes',()=>{
 it('includes all 16 verified Parashari Vargas without unverified supplements or changing planet positions',()=>{
  const divisions=report.vargaCharts?.map(chart=>chart.varga.division)||[];
  assert.deepEqual(divisions,SHODASHAVARGA_DEFINITIONS.map(def=>def.division));
  assert.equal(divisions.length,16);
  assert.equal(new Set(divisions).size,16);
  for(const chart of report.vargaCharts||[]){
   assert.ok(chart.isVerified&&chart.isShodashavarga);
   assert.equal(chart.planets.length,report.planets.length);
  }
  const titles=Object.values(pdf.charts||{}).map(chart=>chart.title);
  for(const division of divisions.filter(div=>div!==1&&div!==9))
   assert.ok(titles.some(title=>title.startsWith(`D${division} `)),`D${division} missing from printable chart collection`);
 });

 it('prints every calculated Mahadasha and Antardasha, with a real Pratyantardasha',()=>{
  assert.equal(report.dasha?.length,9);
  assert.equal(pdf.referenceDasha?.length,9);
  for(const [i,maha] of (report.dasha||[]).entries()){
   assert.equal(pdf.referenceDasha?.[i].lord,maha.hindiLord);
   assert.equal(pdf.referenceDasha?.[i].subPeriods?.length,maha.subPeriods?.length);
   assert.ok(maha.subPeriods?.length,'Every maha must carry its real antar periods');
  }
  const active=(pdf.referenceDasha||[]).flatMap(m=>m.subPeriods||[]).find(a=>a.isCurrent);
  assert.ok(active?.subPeriods?.length,'Active Antardasha must contain calculated Pratyantardashas');
  assert.match(active.subPeriods[0].start,/\d{1,2} [\u0900-\u097F]+ \d{4}/u);
  assert.doesNotMatch(JSON.stringify(pdf.referenceDasha),/[०-९]/u);
 });

 it('preserves all seven BAV bindu arrays and the 337-bindu SAV sum exactly',()=>{
  const result=report.ashtakavarga;
  const annex=pdf.referenceAshtakavarga;
  assert.ok(result&&annex);
  assert.equal(annex.bav.length,7);
  assert.equal(annex.sav.length,12);
  assert.equal(annex.totalBindus,337);
  assert.equal(annex.ascendantSignIndex,report.birthDetails.ascendant.signIndex);
  assert.deepEqual(annex.sav,result.sav);
  assert.equal(annex.sav.reduce((sum,n)=>sum+n,0),337);
  for(const [i,bav] of result.bav.entries()){
   assert.deepEqual(annex.bav[i].bindus,bav.bindus);
   assert.equal(annex.bav[i].total,bav.total);
  }
 });

 it('keeps original stored birth and astronomy inputs unchanged after model creation',()=>{
  assert.equal(report.birthDetails.birthDate,'1999-09-19');
  assert.equal(pdf.cover?.date,'19 सितम्बर 1999');
  assert.ok(!JSON.stringify(pdf).match(/[०-९]/u));
 });
});
