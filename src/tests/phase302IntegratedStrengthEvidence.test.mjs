import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {buildIntegratedStrengthEvidencePhase302 as combine,PHASE302_GRAHA_IDS as IDS,PHASE302_RASHI_LORDS as LORDS} from '../engine/strengthIntegratedEvidencePhase302.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const engine=readFileSync(resolve(root,'engine/shadbalaEngine.ts'),'utf8');
const ui=readFileSync(resolve(root,'components/KundliManagerView.tsx'),'utf8');
function fixtures(){
  const grahas=IDS.map((planetId,i)=>({
    planetId,hindiName:`ग्रह${i+1}`,calculationStatus:'REVIEW_REQUIRED',
    pendingSourceChecks:['CHESHTA_KENDRA'],sthanaBala:100+i,
    sthanaBreakdown:{uchchaBala:20+i,saptaVargajaBala:20,ojhaYugmaBala:20,kendradiBala:20,drekkanaBala:20},
    digBala:40,kalaBala:50,chestaBala:30,naisargikaBala:20,drikBala:-10,
    totalVirupas:230+i,totalRupas:Number(((230+i)/60).toFixed(2)),requiredVirupas:300,
    kalaBreakdown:{ayanaBala:10}
  }));
  const byId=Object.fromEntries(grahas.map(g=>[g.planetId,g]));
  const houses=Array.from({length:12},(_,i)=>({
    houseNumber:i+1,signIndex:i,calculationStatus:'REVIEW_REQUIRED',
    pendingSourceChecks:['CHESHTA_KENDRA','BHAVA_DRISHTI_SOURCE_AUDIT'],
    bhavaAdhipatiBala:byId[LORDS[i]].totalVirupas,
    bhavaDigBala:30,bhavaDrishtiBala:-5,
    totalVirupas:byId[LORDS[i]].totalVirupas+25,
    totalRupas:Number(((byId[LORDS[i]].totalVirupas+25)/60).toFixed(2)),
    bhavaDigReference:'lagna',bhavaDigReferenceLongitude:5,bhavaDigMethod:'BPHS-27.26-28'
  }));
  return {grahas,bhava:{houses,calculationStatus:'REVIEW_REQUIRED',pendingSourceChecks:['BHAVA_DRISHTI_SOURCE_AUDIT']}};
}
test('Phase302: joint 7-graha and 12-bhava components link via exact D1 sign lord',()=>{
  const {grahas,bhava}=fixtures();const result=combine(grahas,bhava);
  assert.equal(result.calculationStatus,'REVIEW_REQUIRED');
  assert.equal(result.numericEvidenceVerified,false);
  assert.deepEqual(result.problems,[]);
  assert.equal(result.grahaRows.length,7);assert.equal(result.bhavaRows.length,12);
  assert.equal(result.bhavaRows[0].lordId,'mars');assert.equal(result.bhavaRows[1].lordId,'venus');
  for(const h of result.bhavaRows){
    const lord=grahas.find(g=>g.planetId===h.lordId);
    assert.equal(h.lordGrahaVirupas,lord.totalVirupas);
    assert.equal(h.bhavaAdhipatiBala,lord.totalVirupas);
  }
});
test('Phase302: unresolved Shadbala/Ayana/house Drishti cannot silently certify all 19 entries',()=>{
  const {grahas,bhava}=fixtures();const result=combine(grahas,bhava);
  assert.ok(result.reviewChecks.includes('CHESHTA_KENDRA'));
  assert.ok(result.reviewChecks.includes('BHAVA_DRISHTI_SOURCE_AUDIT'));
  assert.ok(!result.numericEvidenceVerified);
});
test('Phase302: incorrect house-lord Shadbala link is INVALID, not a matched phalita condition',()=>{
  const {grahas,bhava}=fixtures();bhava.houses[6].bhavaAdhipatiBala+=4;
  const result=combine(grahas,bhava);
  assert.equal(result.calculationStatus,'INVALID');
  assert.ok(result.problems.includes('BHAVA_LINK_OR_TOTAL_MISMATCH:7'));
  assert.equal(result.numericEvidenceVerified,false);
});
test('Phase302: six graha component mismatch becomes INVALID',()=>{
  const {grahas,bhava}=fixtures();grahas[2].chestaBala+=9;
  const result=combine(grahas,bhava);
  assert.equal(result.calculationStatus,'INVALID');
  assert.ok(result.problems.includes('GRAHA_COMPONENT_TOTAL_MISMATCH:mars'));
});
test('Phase302: Sthana Bala decomposition is independently audited',()=>{
  const {grahas,bhava}=fixtures();grahas[1].sthanaBreakdown.uchchaBala+=5;
  assert.ok(combine(grahas,bhava).problems.includes('GRAHA_STHANA_BREAKDOWN_MISMATCH:moon'));
});
test('Phase302: incomplete or duplicated planet/house lists cannot pass validation',()=>{
  const {grahas,bhava}=fixtures();
  assert.equal(combine(grahas.slice(0,6),bhava).calculationStatus,'INVALID');
  assert.equal(combine(grahas,{houses:bhava.houses.slice(0,11)}).calculationStatus,'INVALID');
  assert.equal(combine(grahas,[...bhava.houses]).calculationStatus,'INVALID');
});
test('Phase302: all SOURCE_VERIFIED flags still require cross-link arithmetic and house provenance',()=>{
  const {grahas,bhava}=fixtures();
  for(const g of grahas){g.calculationStatus='SOURCE_VERIFIED';g.pendingSourceChecks=[];}
  for(const h of bhava.houses){h.calculationStatus='SOURCE_VERIFIED';h.pendingSourceChecks=[];}
  bhava.calculationStatus='REVIEW_REQUIRED';bhava.pendingSourceChecks=['BHAVA_DRISHTI_SOURCE_AUDIT'];
  assert.equal(combine(grahas,bhava).calculationStatus,'REVIEW_REQUIRED');
});
test('Phase302: engine keeps inherited review status for every Bhava and explains uncertain totals',()=>{
  assert.match(engine,/pendingSourceChecks: \[\.\.\.\(lordShadbala\.pendingSourceChecks \?\? \[\]\), 'BHAVA_DRISHTI_SOURCE_AUDIT'/);
  assert.match(engine,/bhavaAdhipatiPlanetId: lordId/);
  assert.match(engine,/calculationStatus: 'REVIEW_REQUIRED'/);
});
test('Phase302: UI exposes unified evidence without inventing universal bhava strong threshold',()=>{
  assert.match(ui,/data-testid="phase302-integrated-strength-evidence"/);
  assert.match(ui,/data-testid="phase302-graha-bhava-lord-links"/);
  assert.match(ui,/buildIntegratedStrengthEvidencePhase302\(shadbala, bhavaBala\)/);
  assert.equal((ui.match(/\|shadbala:p402/g)||[]).length,1);
  assert.equal((ui.match(/\|bhavaBala:p402/g)||[]).length,1);
  assert.doesNotMatch(ui,/hb\.totalRupas >= 7\.0/);
});
