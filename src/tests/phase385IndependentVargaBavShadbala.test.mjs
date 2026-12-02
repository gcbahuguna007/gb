/**
 * Phase385 independent numerical and fail-closed audit.
 * This test executes actual function bodies extracted from the production TS
 * source using Node's TypeScript type stripper; no astronomy-engine stub outputs
 * are treated as ephemeris verification.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
const root = fileURLToPath(new URL('../engine/', import.meta.url));
const normalize = x => ((x % 360) + 360) % 360;
const zodiac = Array.from({length:12},(_,i)=>({name:`Sign ${i}`,hindiName:`राशि ${i}`,lord:'Mars'}));
const verified = [1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60];
const sourceVarga = readFileSync(root+'vargaEngine.ts','utf8');
const sourceAshta = readFileSync(root+'ashtakavargaEngine.ts','utf8');
const sourceShad = readFileSync(root+'shadbalaEngine.ts','utf8');
function excerpt(src, beginning, ending) {
  const start=src.indexOf(beginning), end=src.indexOf(ending,start+beginning.length);
  assert.ok(start>=0 && end>start, `Unable to isolate production functions: ${beginning}`);
  return stripTypeScriptTypes(src.slice(start,end),{mode:'strip'}).replace(/\bexport\s+(?=(?:function|const|class)\b)/g,'');
}
const vargaCode=excerpt(sourceVarga,'export function decomposeSiderealLongitude(', '/**\n * Calculates a complete divisional chart');
const varga=new Function('normalizeDeg','VARGA_DEFINITIONS','VERIFIED_SHODASHAVARGA_DIVISIONS','BPHS_SHASHTIAMSHA_DEITIES',
  vargaCode+'\nreturn {getVargaSignIndex,getVargaPartNumber,getVargaDegreeInSign,decomposeSiderealLongitude,getEqualVargaPart};')(
  normalize,verified.map(division=>({division})),verified,Array.from({length:60},(_,i)=>({name:`D${i}`,hindiName:`डी${i}`,isAuspicious:i%2===0})))
const ashtaCode=excerpt(sourceAshta,'export const PHYSICAL_GRAHA_IDS = [','/**\n * MASTER ASHTAKAVARGA ENGINE');
const ashta=new Function('normalizeDeg','ZODIAC_SIGNS', ashtaCode+'\nreturn {PHYSICAL_GRAHA_IDS,CONTRIBUTOR_KEYS,BAV_RULES,EXPECTED_BAV_TOTALS,normalizeSignIndex,resolveEntitySignIndex,calculatePlanetBAV,applyTrikonaShodhana,applyEkadhipatyaShodhana,calculateShodhyaPinda};')(normalize,zodiac);
// Extract inclusive master function body by keeping through final brace.
const masterStart=sourceAshta.indexOf('export function calculateAshtakavarga(');
const masterJs=stripTypeScriptTypes(sourceAshta.slice(masterStart),{mode:'strip'}).replace(/\bexport\s+(?=function\b)/g,'');
const calculateAshtakavarga=new Function('normalizeDeg','ZODIAC_SIGNS', ...Object.keys(ashta),masterJs+'\nreturn calculateAshtakavarga;')(normalize,zodiac,...Object.values(ashta));
const coreShad=excerpt(sourceShad,'export function calculateUchchaBala(', '/**\n * 1b. Sapta-Vargaja Bala');
const naisargika=excerpt(sourceShad,'export function calculateNaisargikaBala(', '/**\n * Classical Parashari Drishti');
const shad=new Function('normalizeDeg','DEEP_EXALTATION_DEG','ID_TO_CAPITAL_NAME','NATURAL_FRIENDSHIPS','NAISARGIKA_VIRUPAS','shortestArc',
 coreShad+'\n'+naisargika+'\nreturn {calculateUchchaBala,evaluatePanchadhaMaitri,calculateNaisargikaBala};')(
 normalize,{sun:10,moon:33,mars:298,mercury:165,jupiter:95,venus:357,saturn:200},
 {sun:'Sun',moon:'Moon',mars:'Mars',mercury:'Mercury',jupiter:'Jupiter',venus:'Venus',saturn:'Saturn'},
 Object.fromEntries(['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].map(n=>[n,{friends:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].filter(x=>x!==n),enemies:[]}])),
 {sun:60,moon:51.43,venus:42.86,jupiter:34.29,mercury:25.71,mars:17.14,saturn:8.57},
 (x,y)=>Math.min(Math.abs(normalize(x)-normalize(y)),360-Math.abs(normalize(x)-normalize(y))));

const mod12=x=>((x%12)+12)%12;
// Separate mathematical reference: each varga's sign allocation is expressed
// by independent segment ordinal + starting-sector convention.
function refVarga(sign,deg,d) {
  if(d===30){
    const cuts=sign%2===0?[5,10,18,25,30]:[5,12,20,25,30];
    const indices=sign%2===0?[0,10,8,2,6]:[1,5,11,9,7];
    return indices[cuts.findIndex(v=>deg<v)];
  }
  const n=Math.min(d-1,Math.floor(deg*d/30));
  if(d===1)return sign;
  if(d===2)return (sign%2===0?[4,3]:[3,4])[n];
  if(d===3)return mod12(sign+4*n);
  if(d===4)return mod12(sign+3*n);
  if(d===7)return mod12(sign+(sign%2===0?0:6)+n);
  if(d===9)return mod12(sign+(sign%3===0?0:sign%3===1?8:4)+n);
  if(d===10)return mod12(sign+(sign%2===0?0:8)+n);
  if(d===12)return mod12(sign+n);
  if(d===16)return mod12([0,4,8][sign%3]+n);
  if(d===20)return mod12([0,8,4][sign%3]+n);
  if(d===24)return mod12((sign%2===0?4:3)+n);
  if(d===27)return mod12((sign%4)*3+n);
  if(d===40)return mod12((sign%2===0?0:6)+n);
  if(d===45)return mod12([0,4,8][sign%3]+n);
  if(d===60)return mod12(sign+n);
  throw Error('Unsupported independent test D'+d);
}
function refDegrees(deg,d){
  if(d===30)return null;
  const ordinal=Math.floor(deg*d/30);
  return (deg*d/30-ordinal)*30;
}
function actualPlanets(signs){return ashta.PHYSICAL_GRAHA_IDS.map((id,i)=>({id,name:id,hindiName:id,signIndex:signs[id],longitude:signs[id]*30+12.345,isTransitOverlay:false}));}

test('Phase385 all 16 varga sign mappings match independent segment-origin formula at segment interiors and both sides of every boundary',()=>{
  let checked=0;
  for(const d of verified)for(let s=0;s<12;s++){
    const cutPoints=d===30?(s%2===0?[0,5,10,18,25,30]:[0,5,12,20,25,30]):Array.from({length:d+1},(_,i)=>30*i/d);
    for(let k=0;k<cutPoints.length-1;k++){
      const a=cutPoints[k],b=cutPoints[k+1];
      for(const degree of [a+0.00001,(a+b)/2,b-0.00001]) {
        const lon=s*30+degree;
        assert.equal(varga.getVargaSignIndex(lon,d),refVarga(s,degree,d),`D${d} sign ${s} ${degree}`);
        checked++;
      }
    }
  }
  assert.ok(checked>10000, `checked ${checked}`);
});

test('Phase385 varga degree and ordinal stay within the assigned segment, including D30 unequal segments',()=>{
  let checked=0;
  for(const d of verified)for(let s=0;s<12;s++){
    const edges=d===30?(s%2===0?[0,5,10,18,25,30]:[0,5,12,20,25,30]):Array.from({length:d+1},(_,i)=>30*i/d);
    for(let k=0;k<edges.length-1;k++){
      const center=(edges[k]+edges[k+1])/2,lon=s*30+center;
      const part=varga.getVargaPartNumber(lon,d);
      const deg=varga.getVargaDegreeInSign(lon,d);
      assert.equal(part,k+1,`D${d} sign ${s} part`);
      assert.ok(Math.abs(deg-15)<1e-6,`D${d} sign ${s} in-varge degree ${deg}`);
      checked++;
    }
  }
  assert.ok(checked>3000,`checked ${checked}`);
});

test('Phase385 all Ashtakavarga classical BAV totals sum to 337 and each contributor row preserves its own offset count',()=>{
  const expected={sun:48,moon:49,mars:39,mercury:54,jupiter:56,venus:52,saturn:39};
  assert.deepEqual(ashta.EXPECTED_BAV_TOTALS,expected);
  assert.equal(Object.values(expected).reduce((a,b)=>a+b),337);
  for(const planet of ashta.PHYSICAL_GRAHA_IDS){
    const rules=ashta.BAV_RULES[planet];
    assert.equal(Object.values(rules).reduce((sum,row)=>sum+row.length,0),expected[planet]);
    for(const source of ashta.CONTRIBUTOR_KEYS){
      const row=rules[source];
      assert.equal(row.length,new Set(row).size);
      assert.ok(row.every(n=>Number.isInteger(n)&&n>=1&&n<=12));
    }
  }
});

test('Phase385 256 deterministic charts: actual BAV, SAV, house offset, prastaraka rows and pinda totals match independent recomputation',()=>{
 let seed=20261117;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%12;};
 for(let trial=0;trial<256;trial++){
  const signs=Object.fromEntries(ashta.CONTRIBUTOR_KEYS.map(k=>[k,rnd()]));
  const planets=actualPlanets(signs),asc={longitude:signs.lagna*30+5,signIndex:signs.lagna};
  const actual=calculateAshtakavarga(planets,asc);
  const independentSav=Array(12).fill(0);
  assert.equal(actual.bav.length,7);
  for(const entry of actual.bav){
    const expectedRow=Array(12).fill(0);
    for(const source of ashta.CONTRIBUTOR_KEYS){
      const expectedContributor=Array(12).fill(0);
      for(const offset of ashta.BAV_RULES[entry.planetId][source]){
        const sign=mod12(signs[source]+offset-1);
        expectedContributor[sign]=1;
        expectedRow[sign]++;
      }
      assert.deepEqual(entry.contributorMatrix[source],expectedContributor);
    }
    assert.deepEqual(entry.bindus,expectedRow);
    for(let i=0;i<12;i++)independentSav[i]+=expectedRow[i];
    assert.equal(entry.total,ashta.EXPECTED_BAV_TOTALS[entry.planetId]);
    assert.equal(entry.shodhana.rashiPinda+entry.shodhana.grahaPinda,entry.shodhana.shodhyaPinda);
  }
  assert.deepEqual(actual.sav,independentSav);
  assert.equal(actual.totalBindus,337);
  for(const h of actual.houseBindus){
    assert.equal(h.signIndex,mod12(signs.lagna+h.houseNumber-1));
    assert.equal(h.bindus,independentSav[h.signIndex]);
  }
 }
});

test('Phase385 Ashtakavarga rejects incomplete and inconsistent natal charts rather than inventing BAV totals',()=>{
 const signs=Object.fromEntries(ashta.CONTRIBUTOR_KEYS.map((key,i)=>[key,i%12]));
 const planets=actualPlanets(signs),asc={longitude:5,signIndex:0};
 assert.throws(()=>calculateAshtakavarga(planets.slice(0,-1),asc),/exactly one natal saturn/);
 assert.throws(()=>calculateAshtakavarga(planets,[0]),/Lagna/);
 assert.throws(()=>calculateAshtakavarga(planets.map(p=>p.id==='moon'?{...p,longitude:NaN}:p),asc),/moon/);
 assert.throws(()=>ashta.calculatePlanetBAV('sun',{...signs,lagna:undefined}),/lagna/);
});

test('Phase385 Shadbala Uchcha Bala accepts only seven classical planets and finite longitudes, without changing exaltation/debilitation endpoints',()=>{
 const ex={sun:10,moon:33,mars:298,mercury:165,jupiter:95,venus:357,saturn:200};
 for(const [id,deep] of Object.entries(ex)){
  assert.equal(shad.calculateUchchaBala(id,deep),60);
  assert.equal(shad.calculateUchchaBala(id,normalize(deep+180)),0);
  assert.equal(shad.calculateUchchaBala(id,normalize(deep+90)),30);
 }
 for(const bad of ['rahu','ketu','unknown','',null,undefined])assert.throws(()=>shad.calculateUchchaBala(bad,10),/classical physical graha/);
 for(const bad of [NaN,Infinity,-Infinity])assert.throws(()=>shad.calculateUchchaBala('sun',bad),/finite sidereal longitude/);
});

test('Phase385 Naisargika Bala never substitutes Mercury strength for an unknown object',()=>{
 for(const [id,expected]of Object.entries({sun:60,moon:51.43,venus:42.86,jupiter:34.29,mercury:25.71,mars:17.14,saturn:8.57}))assert.equal(shad.calculateNaisargikaBala(id),expected);
 for(const bad of ['rahu','ketu','unknown','',null,undefined])assert.throws(()=>shad.calculateNaisargikaBala(bad),/classical physical graha/);
});

test('Phase385 Panchadha Maitri rejects missing duplicate overlay-only and contradictory D1 positions',()=>{
 const data=[{id:'sun',signIndex:0,longitude:12},{id:'mars',signIndex:2,longitude:75}];
 const actual=shad.evaluatePanchadhaMaitri('sun','mars',data);
 assert.ok(Number.isFinite(actual.virupas));
 assert.equal(shad.evaluatePanchadhaMaitri('sun','sun',data).virupas,30);
 assert.throws(()=>shad.evaluatePanchadhaMaitri('rahu','mars',data),/classical physical grahas/);
 assert.throws(()=>shad.evaluatePanchadhaMaitri('sun','mars',[]),/one consistent natal sun/);
 assert.throws(()=>shad.evaluatePanchadhaMaitri('sun','mars',[...data,data[1]]),/one consistent natal mars/);
 assert.throws(()=>shad.evaluatePanchadhaMaitri('sun','mars',[data[0],{...data[1],signIndex:4}]),/one consistent natal mars/);
 assert.throws(()=>shad.evaluatePanchadhaMaitri('sun','mars',[data[0],{...data[1],isTransitOverlay:true}]),/one consistent natal mars/);
 assert.equal(shad.evaluatePanchadhaMaitri('sun','mars',[...data,{...data[1],isTransitOverlay:true}]).virupas,actual.virupas);
});

test('Phase385 graha-sphuta-drishti remains finite and bounded for 7 grahas across complete 360-degree domain',async()=>{
 const {calculateClassicalSphutaDrishti:drishti}=await import('../engine/shadbalaDrishtiAudit.mjs');
 for(const graha of ashta.PHYSICAL_GRAHA_IDS){
  for(let k=0;k<3600;k++){
   const angle=k/10, strength=drishti(graha,angle);
   assert.ok(Number.isFinite(strength) && strength>=0 && strength<=60,`${graha} ${angle}: ${strength}`);
   assert.equal(drishti(graha,angle+360),strength,`${graha} 360 deg periodicity`);
  }
  assert.equal(drishti(graha,0),0);
  assert.equal(drishti(graha,180),60);
 }
 assert.equal(drishti('mars',210),60);
 assert.equal(drishti('jupiter',240),60);
 assert.equal(drishti('saturn',270),60);
 assert.throws(()=>drishti('rahu',90),/classical graha/);
 assert.throws(()=>drishti('mars',Infinity),/finite angular separation/);
});

test('Phase385 classical-recension audit identifies four count-preserving BAV row differences hidden by 337 total',async()=>{
 const {auditBavRecensionRows,BAV_SOURCE_REVIEW_STATUS}=await import('../engine/ashtakavargaRecensionAudit.mjs');
 assert.equal(BAV_SOURCE_REVIEW_STATUS,'CLASSICAL_RECENSION_OWNER_REVIEW_REQUIRED');
 assert.match(sourceAshta,/BAV_RULES_PROVENANCE = 'CLASSICAL_RECENSION_OWNER_REVIEW_REQUIRED'/);
 const rows=auditBavRecensionRows(ashta.BAV_RULES);
 assert.equal(rows.length,4);
 assert.ok(rows.every(r=>r.match==='COMMON_VARIANT_STYLE' && r.needsOwnerDecision));
 assert.deepEqual(rows.map(r=>`${r.target}:${r.contributor}`),['moon:moon','moon:mars','moon:jupiter','venus:mars']);
 assert.deepEqual(rows.map(r=>r.contributorCountDelta),[1,-1,0,0]);
 assert.equal(rows.reduce((total,r)=>total+r.contributorCountDelta,0),0);
});
