import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {
  compareDashaYearBases, DASHA_YEAR_BASIS_CHOICES, DASHA_DEFAULT_YEAR_BASIS_ID
} from '../engine/dashaYearBasisComparison.mjs';

// Execute the actual TS Dasha calculator without installing astronomical
// dependencies in the offline source-only verification environment. A normal
// npm ci resolves the local TypeScript package; this harness also supports a
// developer installation with only a global TypeScript compiler.
const require=createRequire(import.meta.url);
function loadTypeScript(){
  try{return require('typescript');}
  catch{
    const npm=process.platform==='win32'?'npm.cmd':'npm';
    const root=execFileSync(npm,['root','-g'],{encoding:'utf8'}).trim();
    return require(path.join(root,'typescript'));
  }
}
const ts=loadTypeScript();
const input=readFileSync(new URL('../engine/dashaEngine.ts',import.meta.url),'utf8');
assert.match(input,/import \{ NAKSHATRAS \} from '\.\/astronomy\.ts'/);
const source=input
  .replace("import { NAKSHATRAS } from './astronomy.ts';",'')
  .replaceAll(/\bexport\s+/g,'');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}});
assert.equal(compiled.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length??0,0);
const names=Array.from({length:27},(_,i)=>({name:`Nakshatra-${i+1}`,hindiName:`नक्षत्र-${i+1}`}));
const engine=vm.runInNewContext(compiled.outputText+`\n({
  calculateVimshottariDasha,calculateYoginiDasha,getVimshottariBalance,getYoginiBalance,
  formatDashaDateAtBirthplace,DASHA_YEAR_CONVENTION
})`,{NAKSHATRAS:names,Date,Intl,Number,Math,RangeError});
const DAY_MS=86_400_000;
const near=(actual,expected,tolerance=1)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} != ${expected}`);
const timestamp=x=>x.getTime();

function verifyTree(periods,birthMs,expectedSubCount,firstLord,fullCycles){
  assert.equal(periods.length,fullCycles);
  assert.equal(periods[0].lord,firstLord);
  assert.equal(timestamp(periods[0].startDate),birthMs);
  for(let m=0;m<periods.length;m++){
    const maha=periods[m];
    assert.ok(timestamp(maha.endDate)>timestamp(maha.startDate),`Invalid maha ${m}`);
    if(m>0)assert.equal(timestamp(maha.startDate),timestamp(periods[m-1].endDate),`Mahadasha discontinuity ${m}`);
    const antar=maha.subPeriods;
    assert.ok(antar.length>=1&&antar.length<=expectedSubCount,`Antar count ${m}`);
    assert.equal(timestamp(antar[0].startDate),timestamp(maha.startDate),`Antar start ${m}`);
    assert.equal(timestamp(antar.at(-1).endDate),timestamp(maha.endDate),`Antar end ${m}`);
    for(let a=0;a<antar.length;a++){
      const sub=antar[a];
      assert.ok(timestamp(sub.endDate)>timestamp(sub.startDate),`Empty Antar ${m}.${a}`);
      if(a>0)assert.equal(timestamp(sub.startDate),timestamp(antar[a-1].endDate),`Antar gap ${m}.${a}`);
      assert.ok(sub.subPeriods?.length>=1&&sub.subPeriods?.length<=expectedSubCount,
        `Missing pratyantar in ${m}.${a}; date=${sub.startDate.toISOString()}`);
      assert.equal(timestamp(sub.subPeriods[0].startDate),timestamp(sub.startDate),`Pratyantar start ${m}.${a}`);
      assert.equal(timestamp(sub.subPeriods.at(-1).endDate),timestamp(sub.endDate),`Pratyantar end ${m}.${a}`);
      for(let p=0;p<sub.subPeriods.length;p++){
        const pratyantar=sub.subPeriods[p];
        assert.ok(timestamp(pratyantar.endDate)>timestamp(pratyantar.startDate),`Invalid pratyantar ${m}.${a}.${p}`);
        if(p>0)assert.equal(timestamp(pratyantar.startDate),timestamp(sub.subPeriods[p-1].endDate),`Pratyantar gap ${m}.${a}.${p}`);
        assert.ok(timestamp(pratyantar.startDate)>=birthMs,`Pratyantar predates birth ${m}.${a}.${p}`);
      }
    }
  }
}

test('Phase373: pre-1970 birth yields complete historical Vimshottari Pratyantar dates, no Unix-epoch cut',()=>{
  const birth=new Date('1900-01-01T00:00:00.000Z');
  const periods=engine.calculateVimshottariDasha(0,birth,3);
  verifyTree(periods,timestamp(birth),9,'Ketu',9);
  assert.equal(periods[1].lord,'Venus');
  assert.equal(periods[1].subPeriods.length,9);
  assert.equal(periods[1].subPeriods[0].subPeriods.length,9);
  assert.ok(timestamp(periods[1].subPeriods[0].subPeriods[0].startDate)<0,
    'A genuine 1907 start must not be converted to 1970');
});

test('Phase373: pre-1970 birth yields complete Yogini dates across repeated 36-year cycles',()=>{
  const birth=new Date('1900-01-01T00:00:00.000Z');
  const periods=engine.calculateYoginiDasha(0,birth,3,3);
  verifyTree(periods,timestamp(birth),8,'Bhramari',24);
  assert.equal(periods[1].lord,'Bhadrika');
  assert.equal(periods[1].subPeriods[0].subPeriods.length,8);
  assert.ok(timestamp(periods[1].subPeriods[0].subPeriods[0].startDate)<0);
});

test('Phase373: period continuity holds for birth years 1800, 1947, 1969, 1970, 2000 and 2026',()=>{
  for(const year of [1800,1947,1969,1970,2000,2026]){
    for(const moon of [0,20,70,181.111,359.55]){
      const birth=new Date(`${year}-05-18T07:16:23Z`);
      verifyTree(engine.calculateVimshottariDasha(moon,birth,3),timestamp(birth),9,
        engine.getVimshottariBalance(moon).lord,9);
      verifyTree(engine.calculateYoginiDasha(moon,birth,3,3),timestamp(birth),8,
        engine.getYoginiBalance(moon).lord,24);
    }
  }
});

test('Phase373: 360 / 365.2425 / 365.25 d-year comparisons have independently verifiable day differences',()=>{
  assert.equal(engine.DASHA_YEAR_CONVENTION.days,365.2425);
  assert.equal(DASHA_DEFAULT_YEAR_BASIS_ID,engine.DASHA_YEAR_CONVENTION.id);
  assert.deepEqual(DASHA_YEAR_BASIS_CHOICES.map(x=>x.days),[360,365.2425,365.25]);
  const birth=new Date('2000-01-01T00:00:00.000Z');
  const rows=compareDashaYearBases(birth,[0,10,20,36,120]);
  const savana=rows[0].boundaries;
  const mean=rows[1].boundaries;
  const julian=rows[2].boundaries;
  near(savana[1].deltaFromDefaultDays,-52.425,1e-9);
  near(savana[4].deltaFromDefaultDays,-629.1,1e-9);
  near(julian[2].deltaFromDefaultDays,0.15,1e-9);
  near(julian[4].deltaFromDefaultDays,0.9,1e-9);
  assert.equal(mean[0].instantUTC,birth.toISOString());
  for(const r of rows)assert.equal(r.boundaries.length,5);
});

test('Phase373: actual Mahadasha boundaries match independent UTC year conversion (Vimshottari and Yogini)',()=>{
  const birth=new Date('2000-01-01T00:00:00.000Z');
  for(const moon of [0,20,35.1,70,101.141,200.115]){
    for(const [getBalance,calc,yearCount] of [
      [engine.getVimshottariBalance,()=>engine.calculateVimshottariDasha(moon,birth,3),120],
      [engine.getYoginiBalance,()=>engine.calculateYoginiDasha(moon,birth,3,3),36]
    ]){
      const data=calc(),balance=getBalance(moon);
      // Cumulative nominal-year duration of each phase after birth.
      const offsetYears=data.map((_,i)=>balance.remainingYears+data.slice(1,i+1).reduce((sum,period)=>sum+period.years,0));
      const reference=compareDashaYearBases(birth,offsetYears)[1].boundaries;
      assert.ok(yearCount===120||yearCount===36);
      for(let i=0;i<data.length;i++){
        near(timestamp(data[i].endDate),Date.parse(reference[i].instantUTC),3);
      }
    }
  }
});

test('Phase373: year-convention audit refuses invalid birth instants, negative and nonfinite nominal durations',()=>{
  for(const date of [null,'2000-01-01',new Date(NaN)])
    assert.throws(()=>compareDashaYearBases(date,[10]),RangeError);
  for(const offsets of [[-1],[Infinity],[NaN],null,'10'])
    assert.throws(()=>compareDashaYearBases(new Date('2000-01-01T00:00:00Z'),offsets),RangeError);
});

test('Phase373: Dasha settings display the same year length as the calculation engine, with no false astronomical-ingress claim',()=>{
  const ui=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
  assert.match(ui,/DASHA_YEAR_CONVENTION\.days/);
  assert.match(ui,/औसत ग्रेगोरियन वर्ष/);
  assert.doesNotMatch(ui,/शुद्ध खगोलीय सूर्य संक्रांति गणना/);
  assert.doesNotMatch(ui,/सौर वर्षमान \(365\.2422 दिन\)/);
});
