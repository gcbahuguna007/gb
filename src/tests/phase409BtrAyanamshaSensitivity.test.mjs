import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { calculateTropicalAscendantGeometry, siderealAscendantResidualArcseconds } from '../engine/btrAscendantGeometry.mjs';
import { buildBtrAyanamshaSensitivity } from '../engine/btrAyanamshaSensitivity.mjs';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const ref = JSON.parse(read('./fixtures/phase409_swiss_multimode_lagna.json'));
const astro = read('../engine/astronomy.ts');
const btr = read('../engine/btrEngine.ts');
const viewer = read('../components/BTRViewer.tsx');
const worker = read('../engine/workerClient.ts');
const coeffText = astro.match(/const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS\s*=\s*(\{[\s\S]*?\})\s*as const;/);
assert.ok(coeffText,'Source mean ayanamsha model must be extracted, not replaced with invented constants');
const coefficients = vm.runInNewContext(`(${coeffText[1]})`);
const model=(mode,jd)=>{
  const t=(jd-2451545)/36525;
  return coefficients[mode].reduce((sum,c,i)=>sum+c*t**i,0);
};
const modelSet=jd=>({Lahiri:model('Lahiri',jd),Raman:model('Raman',jd),KP:model('Lahiri',jd)-.0978,KP_Old:model('KP_Old',jd),KP_New:model('KP_New',jd)});
const names=['Lahiri','Raman','KP_Old','KP_New'];

test('Phase409 independent Swiss 12×7×4 = 336 sidereal mode comparisons; actual formula, no app runtime claim',()=>{
  assert.equal(ref.appRuntimeMeasured,false);
  assert.equal(ref.caseCount,12);
  assert.equal(ref.sampleCount,84);
  let n=0,maxErrorArcsec=0,maxMeanArcsec=0;
  for(const c of ref.cases){
    for(const p of c.samples){
      const ramc=p.greenwichApparentSiderealTimeHours*15+c.longitude;
      const tropical=calculateTropicalAscendantGeometry(ramc,c.latitude,p.trueObliquityDegrees);
      for(const mode of names){
        const expected=p.readings[mode];
        const mean=model(mode,p.jdUt);
        const computed=(tropical-mean-p.nutationLongitudeDegrees+720)%360;
        const delta=Math.abs(siderealAscendantResidualArcseconds(computed,expected.swissSiderealAscendantDegrees));
        const meanDelta=Math.abs((mean-expected.meanAyanamshaDegrees)*3600);
        maxErrorArcsec=Math.max(maxErrorArcsec,delta);
        maxMeanArcsec=Math.max(maxMeanArcsec,meanDelta);
        assert.ok(delta<0.05,`${c.name}/${p.utc}/${mode} sidereal ${delta} arcsec`);
        assert.ok(meanDelta<.05,`${c.name}/${p.utc}/${mode} mean ${meanDelta} arcsec`);
        n++;
      }
    }
  }
  assert.equal(n,336);
  assert.ok(maxErrorArcsec<.05 && maxMeanArcsec<.05);
});

test('Phase409 selected Lahiri/Raman/KP frame audit projects all modes without mixing nutation or birth time',()=>{
  let n=0;
  for(const c of ref.cases){
    for(const p of c.samples){
      const models=modelSet(p.jdUt);
      for(const selected of ['Lahiri','Raman','KP']){
        const selectedSid=selected==='KP'
          ? (p.readings.Lahiri.swissSiderealAscendantDegrees+.0978)%360
          : p.readings[selected].swissSiderealAscendantDegrees;
        const evidence=buildBtrAyanamshaSensitivity({
          selectedMode:selected, selectedSiderealAscendantDegrees:selectedSid,
          meanAyanamshaByMode:models,birthYearUtc:new Date(p.utc).getUTCFullYear(), instantUtc:p.utc,
        });
        const matching=evidence.readings.find(row=>row.mode===selected);
        assert.ok(Math.abs(matching.shiftArcsecondsFromSelected)<1e-6);
        for(const mode of names){
          const projected=evidence.readings.find(row=>row.mode===mode);
          const err=Math.abs(siderealAscendantResidualArcseconds(projected.ascendantDegrees,p.readings[mode].swissSiderealAscendantDegrees));
          assert.ok(err<.05,`${c.name} ${selected} to ${mode}: ${err} arcsec`);
        }
        n++;
      }
    }
  }
  assert.equal(n,252);
});

test('Phase409 KP compatibility is measurably distinct from Swiss KP Old and KP New',()=>{
  const p=ref.cases[0].samples[0];
  const modelValues=modelSet(p.jdUt);
  const evidence=buildBtrAyanamshaSensitivity({selectedMode:'KP',selectedSiderealAscendantDegrees:250,meanAyanamshaByMode:modelValues,birthYearUtc:2026,instantUtc:p.utc});
  assert.ok(Math.abs(evidence.kpCompatibilityVsSwissOldArcseconds)>3);
  assert.ok(Math.abs(evidence.kpCompatibilityVsSwissNewArcseconds)>50);
  assert.ok(Math.abs(evidence.readings.find(x=>x.mode==='KP').shiftArcsecondsFromSelected)<1e-6);
  assert.notEqual(evidence.readings.find(x=>x.mode==='KP').ascendantDegrees,evidence.readings.find(x=>x.mode==='KP_New').ascendantDegrees);
});

test('Phase409 D9 and D60 near-cusp shift detection respects 360° wrap and exact boundaries',()=>{
  const means={Lahiri:24,Raman:22.55,KP:23.9022,KP_Old:23.9031,KP_New:23.9233};
  const evidence=buildBtrAyanamshaSensitivity({selectedMode:'Lahiri',selectedSiderealAscendantDegrees:359.99,meanAyanamshaByMode:means,birthYearUtc:2026,instantUtc:'2026-11-17T12:00:00Z'});
  const raman=evidence.readings.find(x=>x.mode==='Raman');
  assert.ok(raman.ascendantDegrees>0 && raman.ascendantDegrees<2);
  assert.equal(raman.differsD1,true);
  assert.equal(raman.differsD60,true);
  assert.ok(evidence.readings.every(x=>x.d9Sector>=0&&x.d9Sector<108&&x.d60Sector>=0&&x.d60Sector<720));
});

test('Phase409 outside model fit range must not be marked as independently verified',()=>{
  const means=modelSet(2451545);
  for(const year of [1500,2101]){
    const evidence=buildBtrAyanamshaSensitivity({selectedMode:'Raman',selectedSiderealAscendantDegrees:100,meanAyanamshaByMode:means,birthYearUtc:year,instantUtc:`${year}-01-01T12:00:00Z`});
    assert.equal(evidence.withinSwissFitRange1600To2100,false);
  }
  for(const year of [1600,2100]){
    const evidence=buildBtrAyanamshaSensitivity({selectedMode:'KP',selectedSiderealAscendantDegrees:100,meanAyanamshaByMode:means,birthYearUtc:year,instantUtc:`${year}-01-01T12:00:00Z`});
    assert.equal(evidence.withinSwissFitRange1600To2100,true);
  }
});

test('Phase409 rejects invented frames, NaN sidereal longitudes or absent mean-mode inputs',()=>{
  const args={selectedMode:'Lahiri',selectedSiderealAscendantDegrees:100,meanAyanamshaByMode:modelSet(2451545),birthYearUtc:2026,instantUtc:'2026-11-17T12:00:00Z'};
  assert.throws(()=>buildBtrAyanamshaSensitivity({...args,selectedMode:'KP_New'}),RangeError);
  assert.throws(()=>buildBtrAyanamshaSensitivity({...args,selectedSiderealAscendantDegrees:NaN}),RangeError);
  assert.throws(()=>buildBtrAyanamshaSensitivity({...args,selectedSiderealAscendantDegrees:360}),RangeError);
  assert.throws(()=>buildBtrAyanamshaSensitivity({...args,meanAyanamshaByMode:{...args.meanAyanamshaByMode,Raman:NaN}}),RangeError);
  assert.throws(()=>buildBtrAyanamshaSensitivity({...args,instantUtc:'invalid'}),RangeError);
});

test('Phase409 real BTR uses chosen model and isolates KP New evidence on Placidus',()=>{
  assert.match(btr,/const ayanamsha = input\.ayanamsha \|\| 'Lahiri'/);
  assert.match(btr,/getAyanamsha\(julianDayUt, 'Raman'\)/);
  assert.match(btr,/getAyanamsha\(julianDayUt, 'KP_Old'\)/);
  assert.match(btr,/getAyanamsha\(julianDayUt, 'KP_New'\)/);
  assert.match(btr,/const kpChart = calculateVedicPlanets\(candidateDateUtc, latitude, longitude, 'KP_New', \{ houseSystem: 'Placidus' \}\)/);
  assert.match(btr,/calculateKPSystem\(kpChart\.planets, kpChart\.houses, 'KP_New', kpChart\.ayanamsha\)/);
  assert.match(btr,/!historicalAyanamshaModelUnverified/);
  assert.match(viewer,/KP \(संगतता; KP New नहीं\)/);
  assert.match(viewer,/btrResult\.ayanamshaSensitivity\.top\.readings\.map/);
  assert.match(worker,/btr:v10:phase409-multimode-kpnew-sensitivity/);
});

test('Phase409 Swiss runtime check remains explicitly separate from 336 pure-geometry results',()=>{
  const pkg=JSON.parse(read('../../package.json'));
  const ci=read('../../.github/workflows/stage2-source-android-validation.yml');
  assert.match(pkg.scripts['verify:phase409:btr-ayanamsha'],/phase409BtrActualAyanamshaRuntime\.test\.ts/);
  assert.match(ci,/verify:phase409:btr-ayanamsha/);
  assert.equal(ref.appRuntimeMeasured,false);
});
