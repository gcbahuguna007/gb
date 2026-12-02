/**
 * Phase380 scope: ONLY birth balance. No Mahadasha/Antardasha/Pratyantar date
 * formulas are changed here. TypeScript engine code is genuinely executed.
 * Independent fixture is computed by Python Decimal from Swiss lunar inputs.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const getTS=()=>{try{return require('typescript');}catch{const npm=process.platform==='win32'?'npm.cmd':'npm';return require(path.join(execFileSync(npm,['root','-g'],{encoding:'utf8'}).trim(),'typescript'));}};
const ts=getTS();
const source=readFileSync(new URL('../engine/dashaEngine.ts',import.meta.url),'utf8');
const frontend=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
const panchang=readFileSync(new URL('../engine/kundliPanchangVivaranEngine.ts',import.meta.url),'utf8');
const fixture=JSON.parse(readFileSync(new URL('../../validation/phase380DashaBirthBalanceIndependent.json',import.meta.url),'utf8'));
const compiled=ts.transpileModule(source.replace("import { NAKSHATRAS } from './astronomy.ts';",''),
  {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
assert.equal(compiled.diagnostics?.filter(x=>x.category===ts.DiagnosticCategory.Error).length??0,0);
const nakshatras=Array.from({length:27},(_,i)=>({name:`N${i+1}`,hindiName:`नक्षत्र-${i+1}`}));
const module={exports:{}};
vm.runInNewContext(compiled.outputText,{module,exports:module.exports,NAKSHATRAS:nakshatras,Date,Math,Intl,Number,RangeError});
const d=module.exports;
const near=(a,b,tolerance=1e-9,tag='')=>{
  assert.ok(Math.abs(a-b)<=tolerance,`${tag}: actual=${a} expected=${b} deviation=${a-b}`);
};
const approxDays=x=> x.yearsPart*365.2425+x.monthsPart*365.2425/12+x.daysPart;

// Swiss positions are input data, NOT Astronomy Engine parity results.
test('Phase380: independent reference fixture has 282 Swiss positions and 143 synthetic precision cases',()=>{
  assert.match(fixture.source,/Decimal/);
  assert.match(fixture.source,/no Astronomy Engine/);
  assert.equal(fixture.yearDays,'365.2425');
  assert.equal(fixture.cases.length,425);
  assert.equal(fixture.sourceCounts.swiss_phase372,10);
  assert.equal(fixture.sourceCounts.swiss_phase379_modes,48);
  assert.equal(fixture.sourceCounts.swiss_phase379_birth_moment,8);
  assert.equal(fixture.sourceCounts.swiss_phase379_108_pada,216);
  assert.equal(fixture.sourceCounts.synthetic_exact_sector,143);
  assert.equal(d.DASHA_YEAR_CONVENTION.days,365.2425);
});

test('Phase380: 425 independent Moon cases match Vimshottari and Yogini birth lords and exact fractional days',()=>{
  for(const row of fixture.cases){
    const v=d.getVimshottariBalance(row.moonDeg);
    const y=d.getYoginiBalance(row.moonDeg);
    for(const [name,actual,ref] of [['vimshottari',v,row.vimshottari],['yogini',y,row.yogini]]){
      const tag=`${row.id}/${name}`;
      assert.equal(actual.nakshatraIndex,row.nakshatraIndex,tag);
      assert.equal(actual.lord,ref.lord,tag);
      assert.equal(actual.totalYears,ref.years,tag);
      near(actual.elapsedFraction,Number(row.nakshatraElapsedFraction),2e-12,tag+' elapsed fraction');
      near(actual.elapsedYears,Number(ref.elapsedYears),4e-11,tag+' elapsed years');
      near(actual.remainingYears,Number(ref.remainingYears),4e-11,tag+' remaining years');
      near(actual.remainingDaysExact,Number(ref.remainingDays),1e-8,tag+' remaining days');
      near(actual.elapsedDaysExact+actual.remainingDaysExact,ref.years*365.2425,1e-9,tag+' invariant');
      near(approxDays(actual),actual.remainingDaysExact,0.500001,tag+' rounded display');
      assert.ok(Number.isInteger(actual.yearsPart)&&actual.yearsPart>=0,tag);
      assert.ok(Number.isInteger(actual.monthsPart)&&actual.monthsPart>=0&&actual.monthsPart<=11,tag);
      assert.ok(Number.isInteger(actual.daysPart)&&actual.daysPart>=0&&actual.daysPart<=30,tag);
      assert.match(actual.balanceFormattedHindi,/शेष: लगभग/);
    }
    assert.equal(y.planetLord,row.yogini.planetLord,row.id);
    near(v.elapsedFraction,y.elapsedFraction,1e-14,row.id);
    near(v.elapsedFraction+v.remainingFraction,1,1e-14,row.id);
    near(y.elapsedFraction+y.remainingFraction,1,1e-14,row.id);
  }
});

test('Phase380: Bharani halfway: 10 Venus years; Yogini Bhadrika has 2.5 years remaining',()=>{
  const v=d.getVimshottariBalance(20);
  const y=d.getYoginiBalance(20);
  assert.equal(v.nakshatraIndex,1);
  assert.equal(v.lord,'Venus');
  assert.equal(y.lord,'Bhadrika');
  near(v.remainingYears,10,1e-12);
  near(y.remainingYears,2.5,1e-12);
  near(v.remainingDaysExact,3652.425,1e-9);
  near(y.remainingDaysExact,913.10625,1e-9);
});

test('Phase380: 29.95-day birth balance shows 30 days instead of incorrect 1 month',()=>{
  // Ketu at the end of Ashwini (7 years) with 29.95 remaining nominal days.
  const moon=(1-29.95/(365.2425*7))*(360/27);
  const v=d.getVimshottariBalance(moon);
  assert.equal(v.lord,'Ketu');
  near(v.remainingDaysExact,29.95,1e-10);
  assert.equal(v.yearsPart,0);
  assert.equal(v.monthsPart,0);
  assert.equal(v.daysPart,30);
  assert.ok(Math.abs(approxDays(v)-v.remainingDaysExact)<0.051);
  const y=d.getYoginiBalance((1-30.41/(365.2425*4))*(360/27));
  assert.equal(y.lord,'Bhramari');
  near(y.remainingDaysExact,30.41,1e-10);
  assert.equal(y.monthsPart,1);
  assert.equal(y.daysPart,0);
});

test('Phase380: 27 nakshatra ownership and 0/360 floating-point wrap stay consistent',()=>{
  const vim=['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
  const yog=['Mangala','Pingala','Dhanya','Bhramari','Bhadrika','Ulka','Siddha','Sankata'];
  for(let i=0;i<27;i++){
    const at=(i+0.5)*360/27;
    assert.equal(d.getVimshottariBalance(at).lord,vim[i%9]);
    assert.equal(d.getYoginiBalance(at).lord,yog[(i+3)%8]);
  }
  for(const at of [0,360,720,-360,360-5e-12]){
    assert.equal(d.getVimshottariBalance(at).lord,'Ketu');
    assert.equal(d.getYoginiBalance(at).lord,'Bhramari');
  }
  assert.equal(d.getVimshottariBalance(360-5e-10).lord,'Mercury');
});

test('Phase380: input failures remain explicit for both birth balances',()=>{
  for(const lon of [Number.NaN,Number.POSITIVE_INFINITY,Number.NEGATIVE_INFINITY]){
    assert.throws(()=>d.getVimshottariBalance(lon),/finite sidereal Moon longitude/);
    assert.throws(()=>d.getYoginiBalance(lon),/finite sidereal Moon longitude/);
  }
});

test('Phase427: detailed birth balance is hidden on Dasha UI; precision engine remains intact',()=>{
  assert.doesNotMatch(frontend,/data-testid="dasha-birth-balance-precision"/);
  assert.doesNotMatch(frontend,/गणितीय शेष:/);
  assert.match(panchang,/जन्म के बाद शेष भोग्य \(लगभग\)/);
  assert.match(panchang,/birthBalance\.remainingDaysExact\.toFixed\(6\)/);
  assert.match(source,/const SOLAR_YEAR_DAYS = 365\.2425/);
  assert.match(source,/firstMahaEndMs = birthTimeMs \+ balance\.remainingYears \* SOLAR_YEAR_MS/);
});
