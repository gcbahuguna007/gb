import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {stripTypeScriptTypes} from 'node:module';
import {calculateClassicalSphutaDrishti} from '../engine/shadbalaDrishtiAudit.mjs';
import {
  resolveShadbalaGrahaNaturePhase402 as nature,
  evaluateSignedAspectPhase402 as signed,
  inspectSphutaBoundaryPhase402 as boundary,
  PHASE402_BOUNDARY_ORB_DEGREES
} from '../engine/shadbalaDrishtiNaturePhase402.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const source=read('engine/shadbalaEngine.ts');
const ui=read('components/KundliManagerView.tsx');
const pdf=read('engine/pdfGeneratorEngine.ts');
const ids=['sun','moon','mars','mercury','jupiter','venus','saturn'];
const norm=x=>((x%360)+360)%360;
const planets=(positions={})=>ids.map((id,i)=>{
  const longitude=positions[id]??[10,200,40,43,80,140,170][i];
  return {id,longitude,signIndex:Math.floor(longitude/30),house:i+1,name:id,hindiName:id,isTransitOverlay:false};
});
const approx=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function extract(src,open,close){
  const start=src.indexOf(open),end=src.indexOf(close,start+open.length);
  assert.ok(start>=0&&end>start,`missing source segment ${open}`);
  return stripTypeScriptTypes(src.slice(start,end),{mode:'strip'}).replace(/\bexport\s+(?=(?:function|const)\b)/g,'');
}
const drikCode=extract(source,'export function evaluateDrikBalaPhase402(','/**\n * Complete Shadbala Calculation');
const drik=new Function('normalizeDeg','resolveShadbalaGrahaNaturePhase402','evaluateSignedAspectPhase402',
  'inspectSphutaBoundaryPhase402','calculateParashariDrishti',drikCode+'\nreturn {evaluateDrikBalaPhase402,calculateDrikBala};')(
    norm,nature,signed,boundary,(id,from,to)=>calculateClassicalSphutaDrishti(id,norm(to-from)));
const bhavaCode=stripTypeScriptTypes(source.slice(source.indexOf('export function calculateBhavaBala(')),{mode:'strip'}).replace(/\bexport\s+(?=function\b)/g,'');
const bhava=new Function('normalizeDeg','resolveShadbalaGrahaNaturePhase402','evaluateSignedAspectPhase402',
  'inspectSphutaBoundaryPhase402','calculateParashariDrishti','calculateClassicalBhavaDigBala',
  'ZODIAC_SIGNS','SIGN_LORD_ID','BHAVA_DIG_METHOD',bhavaCode+'\nreturn calculateBhavaBala;')(
    norm,nature,signed,boundary,(id,from,to)=>calculateClassicalSphutaDrishti(id,norm(to-from)),
    ()=>({virupas:30,reference:'lagna',referenceLongitude:0}),
    Array.from({length:12},(_,i)=>({name:`Sign ${i}`,hindiName:`राशि ${i}`,lord:'lord'})),
    Array.from({length:12},()=> 'mars'),'BPHS-27');

// Test cases exercise the *production TypeScript function bodies* using type stripping.
test('402: Mars 210° special-aspect edge is a real ~15-virupa jump, not silently smoothed',()=>{
  const at=boundary('mars',210),before=boundary('mars',209.99999),after=boundary('mars',210.00001);
  assert.equal(at.reviewRequired,true);
  approx(at.valueVirupas,60);
  assert.ok(at.approxJumpVirupas>14.99&&at.approxJumpVirupas<15.01);
  assert.ok(before.valueVirupas<46&&after.valueVirupas>59);
  assert.equal(boundary('mars',209.9).reviewRequired,false);
});
test('402: Jupiter 270° edge jumps by 15 virupas; wrap and exact edge retain source values',()=>{
  const at=boundary('jupiter',270),before=boundary('jupiter',269.99999);
  assert.equal(at.reviewRequired,true);
  approx(at.valueVirupas,15);
  assert.ok(before.valueVirupas<0.001);
  assert.ok(at.approxJumpVirupas>14.99&&at.approxJumpVirupas<15.01);
  assert.equal(boundary('jupiter',630).reviewRequired,true);
  assert.equal(boundary('jupiter',270.011).reviewRequired,false);
  assert.equal(boundary('venus',270).reviewRequired,false);
  approx(PHASE402_BOUNDARY_ORB_DEGREES,0.01);
});
test('402: exact 360° and 0° wrap preserve original Drishti function',()=>{
  for(const id of ids)for(const d of [0,30,60,90,120,150,180,210,240,270,300,359.9999]) {
    approx(boundary(id,d).valueVirupas,boundary(id,d+360).valueVirupas);
  }
});
test('402: Moon is waxing benefic, waning malefic; new/full conjunction boundaries undecidable',()=>{
  assert.equal(nature(planets({moon:150})).values.moon.nature,'BENEFIC');
  assert.equal(nature(planets({moon:280})).values.moon.nature,'MALEFIC');
  assert.equal(nature(planets({moon:10})).values.moon.nature,'UNKNOWN');
  assert.equal(nature(planets({moon:190})).values.moon.nature,'UNKNOWN');
});
test('402: Mercury with a malefic is not always benefic',()=>{
  const result=nature(planets());
  assert.equal(result.values.mercury.nature,'MALEFIC');
  assert.deepEqual(result.values.mercury.maleficIds,['mars']);
  assert.equal(result.values.moon.nature,'MALEFIC');
  assert.equal(result.nodalConjunctionsIncluded,false);
  assert.equal(result.sourceVerified,false);
});
test('402: Mercury benefic when only Jupiter is in its sign; mixed when Mars and Jupiter are both',()=>{
  assert.equal(nature(planets({mars:100,mercury:82})).values.mercury.nature,'BENEFIC');
  const mix=nature(planets({mars:80,mercury:82})).values.mercury;
  assert.equal(mix.nature,'MIXED');
  assert.ok(mix.beneficIds.includes('jupiter')&&mix.maleficIds.includes('mars'));
  assert.equal(nature(planets({mars:110,mercury:43})).values.mercury.nature,'BENEFIC');
});
test('402: ambiguous Moon conjunct Mercury remains UNKNOWN (never forced plus)',()=>{
  assert.equal(nature(planets({sun:10,moon:10,mercury:12,mars:70})).values.mercury.nature,'UNKNOWN');
  assert.deepEqual(signed('UNKNOWN',60),{estimate:0,minimum:-15,maximum:15,uncertain:true});
  assert.deepEqual(signed('MIXED',40),{estimate:0,minimum:-10,maximum:10,uncertain:true});
});
test('402: transit overlays never modify lunar paksha or Mercury nature; corrupted natal input rejected',()=>{
  const base=planets();const led=nature(base);
  const overlay={...base[1],longitude:140,signIndex:4,isTransitOverlay:true};
  assert.deepEqual(nature([overlay,...base]),led);
  for(const input of [[...base,base[0]],[...base.slice(1)],base.map(p=>p.id==='moon'?{...p,longitude:NaN}:p),
      base.map(p=>p.id==='moon'?{...p,signIndex:0}:p)]){
    assert.throws(()=>nature(input),RangeError);
  }
  assert.throws(()=>signed('BENEFIC',NaN),RangeError);
  assert.throws(()=>boundary('mars',210,5),RangeError);
});
test('402: production Drik Bala changes with waning Moon and malefic Mercury (not hard-coded)',()=>{
  const pp=planets(),sun=pp[0],result=drik.evaluateDrikBalaPhase402(sun,pp);
  assert.equal(drik.calculateDrikBala(sun,pp),result.virupas);
  let expected=0;
  for(const p of pp){if(p.id==='sun')continue;
    expected+=(['moon','mercury','mars','saturn'].includes(p.id)?-1:1)*calculateClassicalSphutaDrishti(p.id,norm(sun.longitude-p.longitude))/4;}
  approx(result.virupas,Number(expected.toFixed(2)));
  assert.equal(result.uncertainNatureIds.length,0);
  const overlay={...pp[1],longitude:350,signIndex:11,isTransitOverlay:true};
  assert.deepEqual(drik.evaluateDrikBalaPhase402(sun,[overlay,...pp]),result);
});
test('402: production Drik Bala exposes ± interval for Mercury mixed association',()=>{
  const pp=planets({mars:80,mercury:82}),result=drik.evaluateDrikBalaPhase402(pp[0],pp);
  assert.ok(result.uncertainNatureIds.includes('mercury'));
  assert.ok(result.minimumVirupas<result.virupas&&result.maximumVirupas>result.virupas);
});
test('402: production 12 Bhava Bala numeric total and review flags follow mixed nature',()=>{
  const pp=planets({mars:80,mercury:82});
  const houses=Array.from({length:12},(_,i)=>({houseNumber:i+1,longitude:i*30+5,signIndex:i}));
  const strengths=ids.map(id=>({planetId:id,totalVirupas:300,pendingSourceChecks:['CHESHTA_KENDRA']}));
  const result=bhava(houses,pp,strengths);
  assert.equal(result.houses.length,12);
  assert.ok(result.houses.some(h=>h.bhavaDrishtiUncertainIds.includes('mercury')));
  for(const h of result.houses){
    approx(h.totalVirupas,Number((h.bhavaAdhipatiBala+h.bhavaDigBala+h.bhavaDrishtiBala).toFixed(2)));
    assert.ok(h.bhavaDrishtiMinVirupas<=h.bhavaDrishtiBala+0.001);
    assert.ok(h.bhavaDrishtiMaxVirupas>=h.bhavaDrishtiBala-0.001);
    assert.equal(h.calculationStatus,'REVIEW_REQUIRED');
  }
});
test('402: production 12 Bhava computes review at Mars 210° target without fabricating continuity',()=>{
  const pp=planets({mars:5});
  const houses=Array.from({length:12},(_,i)=>({houseNumber:i+1,longitude:(i*30+5)%360,signIndex:i}));
  const strength=ids.map(id=>({planetId:id,totalVirupas:300,pendingSourceChecks:[]}));
  const out=bhava(houses,pp,strength);
  assert.ok(out.houses[7].bhavaDrishtiEditionBoundaryReview.includes('mars'));
  assert.ok(out.houses[7].pendingSourceChecks.includes('SPHUTA_DRISHTI_EDITION_BOUNDARY_REVIEW'));
});
test('402: actual source, UI/PDF and two caches expose uncertainty rather than certifying a single value',()=>{
  assert.match(source,/resolveShadbalaGrahaNaturePhase402\(grahas\)/);
  assert.match(source,/evaluateSignedAspectPhase402/);
  assert.match(source,/inspectSphutaBoundaryPhase402/);
  assert.doesNotMatch(drikCode,/\['jupiter', 'venus', 'mercury', 'moon'\]\.includes/);
  assert.doesNotMatch(bhavaCode,/\['jupiter', 'venus', 'mercury', 'moon'\]\.includes/);
  assert.match(ui,/data-testid="phase402-drishti-nature-source-review"/);
  // Phase460: Phase458/459 have one canonical getOrComputeDerived Shadbala cache site.
  assert.equal((ui.match(/\|shadbala:p402/g)||[]).length,1);
  assert.equal((ui.match(/\|bhavaBala:p402/g)||[]).length,1);
  assert.match(pdf,/drikNatureUncertainIds/);
  assert.match(pdf,/bhavaDrishtiUncertainIds/);
});
