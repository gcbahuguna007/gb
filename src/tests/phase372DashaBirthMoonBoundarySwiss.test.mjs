import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Phase 372: execute the actual TS calculation bodies using a lightweight
// isolated VM harness. No npm dependency or astronomical approximation is
// substituted for the Dasha calculation code itself.
const source=readFileSync(new URL('../engine/dashaEngine.ts',import.meta.url),'utf8');
const reference=JSON.parse(readFileSync(new URL('../../validation/phase372SwissMoonDashaBirthReference.json',import.meta.url),'utf8'));
const section=(from,to)=>{
  const start=source.indexOf(from),end=source.indexOf(to,start+from.length);
  assert.ok(start>=0&&end>start,`Cannot locate ${from} → ${to}`);
  return source.slice(start,end);
};
const lords=section('export const DASHA_LORDS = [','// Mean Gregorian-calendar year:')
  .replaceAll('export const ','const ')
  .replaceAll('export const','const')
  .replaceAll('export ','');
const geo=section('const checkedMoonLongitude=', 'const checkedBirthDate=')
  .replace('(longitude:number):number=>','(longitude)=>')
  .replace('(normalizedLong:number)=>','(normalizedLong)=>');
const normYMD=section('function normalizeBalanceYMD(', 'export function getVimshottariBalance(')
  .replace(/function normalizeBalanceYMD\(remainingYearsTotal: number\): \{[\s\S]*?\} \{/, 'function normalizeBalanceYMD(remainingYearsTotal) {');
const vim=section('export function getVimshottariBalance(', 'export function getYoginiBalance(')
  .replace('export function getVimshottariBalance(moonLongitude: number): DashaBirthBalance {',
    'function getVimshottariBalance(moonLongitude) {');
const yog=section('export function getYoginiBalance(', 'export type DashaPeriodList')
  .replace('export function getYoginiBalance(moonLongitude: number): DashaBirthBalance {',
    'function getYoginiBalance(moonLongitude) {');
const nakshatras=Array.from({length:27},(_,i)=>({name:`Nakshatra-${i+1}`,hindiName:`नक्षत्र-${i+1}`}));
const yearBasis=source.match(/const SOLAR_YEAR_DAYS = ([0-9.]+);/);
assert.ok(yearBasis, 'Dasha nominal year constant must remain available');
const js=`const SOLAR_YEAR_DAYS = ${yearBasis[1]};\n${lords}\n${geo}\n${normYMD}\n${vim}\n${yog}\n({DASHA_LORDS,YOGINI_LORDS,checkedMoonLongitude,nakshatraAt,getVimshottariBalance,getYoginiBalance})`;
const d=vm.runInNewContext(js,{NAKSHATRAS:nakshatras,Math,RangeError});
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} not near ${b}`);

test('Phase372: 27 nakshatra starts and midpoints map to exact Vimshottari/Yogini lords and fractions',()=>{
  near(d.DASHA_LORDS.reduce((x,l)=>x+l.years,0),120);
  near(d.YOGINI_LORDS.reduce((x,l)=>x+l.years,0),36);
  for(let i=0;i<27;i++){
    const at=d.getVimshottariBalance((i+0.5)*360/27);
    const yt=d.getYoginiBalance((i+0.5)*360/27);
    assert.equal(at.nakshatraIndex,i);
    assert.equal(yt.nakshatraIndex,i);
    assert.equal(at.lord,d.DASHA_LORDS[i%9].lord);
    assert.equal(yt.lord,d.YOGINI_LORDS[(i+3)%8].lord);
    near(at.elapsedFraction,0.5,1e-12);
    near(yt.remainingFraction,0.5,1e-12);
  }
});

test('Phase372: 360-degree floating boundary wraps to Ashwini/Ketu and Bhramari, never zero-balance Revati',()=>{
  for(const longitude of [0,360,-360,720,360-5e-12]){
    const vim=d.getVimshottariBalance(longitude);
    const yog=d.getYoginiBalance(longitude);
    assert.equal(vim.nakshatraIndex,0,`longitude ${longitude}`);
    assert.equal(vim.lord,'Ketu');
    near(vim.remainingYears,7);
    assert.equal(yog.nakshatraIndex,0);
    assert.equal(yog.lord,'Bhramari');
    near(yog.remainingYears,4);
  }
  const last=d.getVimshottariBalance(360-5e-10);
  assert.equal(last.nakshatraIndex,26);
  assert.equal(last.lord,'Mercury');
  assert.ok(last.remainingYears>0);
});

test('Phase372: Bharani exactly halfway means 10 of 20 Vimshottari Venus years remain',()=>{
  const moon=20; // Bharani: 13°20′ to 26°40′; exactly 50% crossed.
  const b=d.getVimshottariBalance(moon);
  assert.equal(b.nakshatraIndex,1);
  assert.equal(b.lord,'Venus');
  near(b.elapsedFraction,0.5);
  near(b.remainingYears,10);
});

test('Phase372: ten independently calculated Swiss/Moshier Lahiri Moon references reproduce Dasha birth lords and balances',()=>{
  assert.equal(reference.cases.length,10);
  assert.match(reference.source,/Moshier/);
  for(const row of reference.cases){
    const vim=d.getVimshottariBalance(row.moonSiderealLongitudeDeg);
    const yog=d.getYoginiBalance(row.moonSiderealLongitudeDeg);
    assert.equal(vim.nakshatraIndex,row.nakshatraIndex,row.id);
    assert.equal(yog.nakshatraIndex,row.nakshatraIndex,row.id);
    assert.equal(vim.lord,row.vimshottariLord,row.id);
    assert.equal(yog.lord,row.yoginiLord,row.id);
    near(vim.elapsedFraction,row.nakshatraElapsedFraction,1e-10);
    near(vim.remainingYears,row.vimshottariRemainingYears,1e-9);
    near(yog.remainingYears,row.yoginiRemainingYears,1e-9);
  }
});

test('Phase372: rejects nonfinite Moon longitude and preserves modulo 360 for genuine out-of-range angles',()=>{
  for(const x of [NaN,Infinity,-Infinity]){
    assert.throws(()=>d.getVimshottariBalance(x),/finite/);
    assert.throws(()=>d.getYoginiBalance(x),/finite/);
  }
  near(d.getVimshottariBalance(20+360).remainingYears,10);
  near(d.getVimshottariBalance(20-360).remainingYears,10);
});

test('Phase372: Moon-side geometry is shared; only sequence and years differ',()=>{
  for(let i=0;i<27;i++){
    const moon=(i+0.172493)*360/27;
    const v=d.getVimshottariBalance(moon);
    const y=d.getYoginiBalance(moon);
    near(v.elapsedFraction,y.elapsedFraction,1e-12);
    near(v.remainingFraction,y.remainingFraction,1e-12);
    near(v.remainingFraction+v.elapsedFraction,1,1e-12);
    near(y.remainingFraction+y.elapsedFraction,1,1e-12);
  }
});
