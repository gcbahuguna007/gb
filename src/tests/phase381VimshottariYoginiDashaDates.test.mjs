/**
 * Phase381: validate Dasha DATE boundaries ONLY. Astronomical Moon inputs are
 * independent archived Swiss fixtures; the engine's Moon parity is not tested.
 * Date arithmetic references are independent Python Decimal results.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import vm from 'node:vm';
import {compareDashaYearBases,DASHA_YEAR_BASIS_CHOICES} from '../engine/dashaYearBasisComparison.mjs';

const require=createRequire(import.meta.url);
function loadTS(){
  try{return require('typescript');}
  catch {const npm=process.platform==='win32'?'npm.cmd':'npm';
    return require(path.join(execFileSync(npm,['root','-g'],{encoding:'utf8'}).trim(),'typescript'));}
}
const ts=loadTS();
const source=readFileSync(new URL('../engine/dashaEngine.ts',import.meta.url),'utf8');
const view=readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
const fixture=JSON.parse(readFileSync(new URL('../../validation/phase381IndependentDashaDatesReference.json',import.meta.url),'utf8'));
const stripped=source.replace("import { NAKSHATRAS } from './astronomy.ts';",'');
const transpiled=ts.transpileModule(stripped,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
assert.equal(transpiled.diagnostics?.filter(x=>x.category===ts.DiagnosticCategory.Error).length??0,0);
const module={exports:{}};
vm.runInNewContext(transpiled.outputText,{module,exports:module.exports,
  NAKSHATRAS:Array.from({length:27},(_,i)=>({name:`Nak${i}`,hindiName:`नक्षत्र-${i}`})),
  Date,Intl,Number,Math,RangeError});
const d=module.exports;
const nearMs=(actual,expected,caseId)=>{
  assert.ok(Math.abs(actual-Number(expected))<=8, `${caseId}: UTC ms ${actual} != Decimal ${expected}; diff=${actual-Number(expected)}`);
};
const actualMs=x=>x.getTime();

function verifyNestedTree(actual,ref,birth,tag){
  assert.equal(actual.lord,ref.lord,tag+' lord');
  nearMs(actualMs(actual.startDate),ref.startMs,tag+' start');
  nearMs(actualMs(actual.endDate),ref.endMs,tag+' end');
  assert.ok(actualMs(actual.endDate)>actualMs(actual.startDate),tag+' positive');
  assert.ok(actualMs(actual.startDate)>=birth,tag+' no periods before birth');
  assert.equal(actual.subPeriods.length,ref.antars.length,tag+' antar count');
  if (actual.subPeriods.length) {
    assert.equal(actualMs(actual.subPeriods[0].startDate),actualMs(actual.startDate),tag+' antar head');
    assert.equal(actualMs(actual.subPeriods.at(-1).endDate),actualMs(actual.endDate),tag+' antar tail');
  }
  for(let i=0;i<ref.antars.length;i++){
    const antar=actual.subPeriods[i],aRef=ref.antars[i],aTag=`${tag}/A${i}`;
    assert.equal(antar.lord,aRef.lord,aTag+' lord');
    nearMs(actualMs(antar.startDate),aRef.startMs,aTag+' start');
    nearMs(actualMs(antar.endDate),aRef.endMs,aTag+' end');
    assert.ok(actualMs(antar.endDate)>actualMs(antar.startDate),aTag+' positive');
    if(i)assert.equal(actualMs(antar.startDate),actualMs(actual.subPeriods[i-1].endDate),aTag+' contiguous');
    assert.equal(antar.subPeriods.length,aRef.pratyantar.length,aTag+' pratyantar count');
    if(antar.subPeriods.length){
      assert.equal(actualMs(antar.subPeriods[0].startDate),actualMs(antar.startDate),aTag+' pratyantar head');
      assert.equal(actualMs(antar.subPeriods.at(-1).endDate),actualMs(antar.endDate),aTag+' pratyantar tail');
    }
    for(let j=0;j<aRef.pratyantar.length;j++){
      const p=antar.subPeriods[j],pRef=aRef.pratyantar[j],pTag=`${aTag}/P${j}`;
      assert.equal(p.lord,pRef.lord,pTag+' lord');
      nearMs(actualMs(p.startDate),pRef.startMs,pTag+' start');
      nearMs(actualMs(p.endDate),pRef.endMs,pTag+' end');
      assert.ok(actualMs(p.endDate)>actualMs(p.startDate),pTag+' positive');
      if(j)assert.equal(actualMs(p.startDate),actualMs(antar.subPeriods[j-1].endDate),pTag+' contiguous');
    }
  }
}

test('Phase381: fixture contains 66 independent Swiss-origin UTC birth dates, from 1600 to 2100',()=>{
  assert.equal(fixture.cases.length,66);
  assert.match(fixture.source,/Python Decimal/);
  assert.match(fixture.source,/not Astronomy Engine parity/);
  assert.equal(fixture.yearDays,'365.2425');
  assert.equal(fixture.cases.filter(x=>x.source==='phase372_swiss').length,10);
  assert.equal(fixture.cases.filter(x=>x.source==='phase379_swiss_modes').length,48);
  assert.equal(fixture.cases.filter(x=>x.source==='phase379_swiss_timezone').length,8);
  assert.equal(d.DASHA_YEAR_CONVENTION.days,365.2425);
});

test('Phase381: independent Decimal Maha/Antar/Pratyantar boundaries match both production Dasha engines, 66 births',()=>{
  let examined=0;
  for(const row of fixture.cases){
    const birth=new Date(row.utc),moon=Number(row.moonDeg);
    assert.equal(birth.getTime(),Number(row.birthUTCms),row.id);
    const models=[['vimshottari',d.calculateVimshottariDasha(moon,birth,3)],
                  ['yogini',d.calculateYoginiDasha(moon,birth,3,3)]];
    for(const [key,periods] of models){
      assert.equal(actualMs(periods[0].startDate),birth.getTime());
      assert.ok(periods.length>=3);
      for(let i=0;i<3;i++){
        verifyNestedTree(periods[i],row[key][i],birth.getTime(),`${row.id}/${key}/M${i}`);
        examined++;
        if(i)assert.equal(actualMs(periods[i].startDate),actualMs(periods[i-1].endDate),`${key} Maha gap ${row.id}`);
      }
    }
  }
  assert.equal(examined,66*2*3);
});

test('Phase381: depth 1 / 2 / 3 preserve the same Maha boundaries and Antar boundaries',()=>{
  for(const row of fixture.cases.slice(0,20)){
    const birth=new Date(row.utc),moon=Number(row.moonDeg);
    const funcs=[depth=>d.calculateVimshottariDasha(moon,birth,depth),
                 depth=>d.calculateYoginiDasha(moon,birth,3,depth)];
    for(const calc of funcs){
      const a=calc(1),b=calc(2),c=calc(3);
      for(let i=0;i<3;i++){
        assert.equal(actualMs(a[i].startDate),actualMs(c[i].startDate));
        assert.equal(actualMs(a[i].endDate),actualMs(c[i].endDate));
        assert.equal(actualMs(b[i].endDate),actualMs(c[i].endDate));
        for(let j=0;j<b[i].subPeriods.length;j++){
          assert.equal(actualMs(b[i].subPeriods[j].startDate),actualMs(c[i].subPeriods[j].startDate));
          assert.equal(actualMs(b[i].subPeriods[j].endDate),actualMs(c[i].subPeriods[j].endDate));
        }
      }
    }
  }
});

test('Phase381: date labels without an explicit birthplace zone remain UTC under different device time zones',()=>{
  const initial=process.env.TZ;
  try{
    const labels=[];
    for(const zone of ['UTC','Pacific/Auckland','America/New_York']){
      process.env.TZ=zone;
      const birth=new Date('2000-01-01T23:30:00.000Z');
      const v=d.calculateVimshottariDasha(20,birth,3);
      const y=d.calculateYoginiDasha(20,birth,3,3);
      labels.push([v[0].startFormatted,v[0].endFormatted,y[0].startFormatted,y[0].endFormatted,
        v[0].subPeriods[0].startFormatted,y[0].subPeriods[0].startFormatted]);
    }
    assert.deepEqual(labels[0],labels[1]);
    assert.deepEqual(labels[0],labels[2]);
    assert.equal(labels[0][0],'1 Jan 2000');
  }finally{
    if(initial===undefined)delete process.env.TZ;else process.env.TZ=initial;
  }
});

test('Phase381: same UTC boundaries, different birthplace date labels; historical and DST zones',()=>{
  const instant=new Date('2026-01-01T01:30:00.000Z');
  const checks=[
    [{timezoneId:'Asia/Kolkata',utcOffset:5.5},'1 Jan 2026'],
    [{timezoneId:'Asia/Kathmandu',utcOffset:5.75},'1 Jan 2026'],
    [{timezoneId:'America/New_York',utcOffset:-5},'31 Dec 2025'],
    [{timezoneId:'Europe/London',utcOffset:0},'1 Jan 2026'],
    [{timezoneId:'Australia/Sydney',utcOffset:10},'1 Jan 2026'],
    [{utcOffset:-5},'31 Dec 2025']
  ];
  for(const [zone,expected] of checks){
    assert.equal(d.formatDashaDateAtBirthplace(instant,zone),expected);
    const result=d.calculateYoginiDasha(20,instant,1,1,zone);
    assert.equal(result[0].startFormatted,expected);
    assert.equal(result[0].startDate.getTime(),instant.getTime());
  }
  assert.equal(d.formatDashaDateAtBirthplace(new Date('1900-01-01T00:38:50.000Z'),
    {timezoneId:'Asia/Kolkata',utcOffset:5.5}),'1 Jan 1900');
  // Both repeated 1:30 a.m. hours on US DST fall-back belong to same civil date.
  for(const utc of ['2026-11-01T05:30:00Z','2026-11-01T06:30:00Z']){
    assert.equal(d.formatDashaDateAtBirthplace(new Date(utc),{timezoneId:'America/New_York'}),'1 Nov 2026');
  }
});

test('Phase381: independent 360, 365.2425, 365.25 nominal year conventions have exact offsets',()=>{
  assert.deepEqual(DASHA_YEAR_BASIS_CHOICES.map(x=>x.days),[360,365.2425,365.25]);
  const birth=new Date('2000-01-01T00:00:00Z');
  const offsets=fixture.yearBasisComparisons.map(x=>x.offsetYears);
  const choices=compareDashaYearBases(birth,offsets);
  for(let i=0;i<offsets.length;i++){
    assert.ok(Math.abs(choices[0].boundaries[i].deltaFromDefaultDays-Number(fixture.yearBasisComparisons[i].savanaDeltaDays))<1e-8);
    assert.ok(Math.abs(choices[2].boundaries[i].deltaFromDefaultDays-Number(fixture.yearBasisComparisons[i].julianDeltaDays))<1e-8);
    assert.ok(Math.abs(choices[1].boundaries[i].deltaFromDefaultDays)<1e-8);
  }
  assert.ok(Math.abs(choices[0].boundaries.at(-1).deltaFromDefaultDays+629.1)<1e-8);
  assert.ok(Math.abs(choices[2].boundaries.at(-1).deltaFromDefaultDays-0.9)<1e-8);
});

test('Phase381: dynamic Vimshottari deeper interval labels use birth-zone or UTC fallback, with half-open current interval',()=>{
  assert.match(view,/const resolvedZone = zone \?\? \{ utcOffset: 0 \}/);
  assert.match(view,/formatDashaDateAtBirthplace\(effStart, \{ utcOffset: 0 \}\)/);
  assert.match(view,/formatDashaDateAtBirthplace\(effEnd, \{ utcOffset: 0 \}\)/);
  assert.match(view,/isCurrent: now >= effStart && now < effEnd/);
  assert.doesNotMatch(view,/now >= effStart && now <= effEnd/);
  assert.match(source,/function formatDashaDateUTC/);
  assert.doesNotMatch(source,/startFormatted: formatDate\(new Date\(/);
  assert.doesNotMatch(source,/endFormatted: formatDate\(new Date\(/);
});
