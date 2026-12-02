import test from 'node:test';
import assert from 'node:assert/strict';
import type {HouseCusp,PlanetPosition} from '../engine/astronomy.ts';
import {getVimshottariBalance,getYoginiBalance,calculateVimshottariDasha,
  calculateYoginiDasha,DASHA_LORDS,YOGINI_LORDS,DASHA_YEAR_CONVENTION,
  type DashaPeriod} from '../engine/dashaEngine.ts';
import {calculateAshtakavarga,calculatePlanetBAV,applyEkadhipatyaShodhana,
  EXPECTED_BAV_TOTALS} from '../engine/ashtakavargaEngine.ts';
import {calculateNathonnathaBala,resolveSavanaAhoratra,
  calculateKalaBala,calculateShadbala,calculateBhavaBala} from '../engine/shadbalaEngine.ts';

const almost=(actual:number,expected:number,tolerance=1e-9)=>
  assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} versus ${expected}`);
const nakLen=360/27;
const birth=new Date('1990-01-01T00:00:00Z');
const signPlanet=(id:string,index:number):PlanetPosition=>({id,signIndex:index,
  longitude:index*30+5,latitude:0,house:index+1,isRetrograde:false,speed:0.1,
  dignity:'Neutral',isCombust:false}) as PlanetPosition;
const asc={signIndex:0,longitude:5,houseNumber:1} as HouseCusp;
const samplePlanets=['sun','moon','mars','mercury','jupiter','venus','saturn']
  .map((id,i)=>signPlanet(id,i));

function checkDashaTree(tree:readonly DashaPeriod[],maxChildren:number){
  assert.ok(tree.length>0);
  for(let i=0;i<tree.length;i++){
    const parent=tree[i],start=parent.startDate.getTime(),end=parent.endDate.getTime();
    assert.ok(end>start);
    if(i)assert.equal(start,tree[i-1].endDate.getTime());
    const children=parent.subPeriods;
    assert.ok(children?.length&&children.length<=maxChildren);
    assert.equal(children[0].startDate.getTime(),start);
    assert.equal(children.at(-1)!.endDate.getTime(),end);
    for(let j=0;j<children.length;j++){
      const child=children[j],cs=child.startDate.getTime(),ce=child.endDate.getTime();
      assert.ok(ce>cs);
      if(j)assert.equal(cs,children[j-1].endDate.getTime());
      const nested=child.subPeriods;
      assert.ok(nested?.length&&nested.length<=maxChildren);
      assert.equal(nested[0].startDate.getTime(),cs);
      assert.equal(nested.at(-1)!.endDate.getTime(),ce);
      for(let k=1;k<nested.length;k++)
        assert.equal(nested[k].startDate.getTime(),nested[k-1].endDate.getTime());
    }
  }
}

test('All 27 birth nakshatras follow independent Vimshottari/Yogini cycles, half balance and wrap',()=>{
  assert.equal(DASHA_LORDS.reduce((v,x)=>v+x.years,0),120);
  assert.equal(YOGINI_LORDS.reduce((v,x)=>v+x.years,0),36);
  for(let nak=0;nak<27;nak++){
    const start=nak*nakLen,mid=start+nakLen/2;
    const vim=getVimshottariBalance(start),yog=getYoginiBalance(start);
    assert.equal(vim.lord,DASHA_LORDS[nak%9].lord);
    assert.equal(yog.lord,YOGINI_LORDS[(nak+3)%8].lord);
    almost(vim.remainingFraction,1,1e-10);
    almost(yog.remainingFraction,1,1e-10);
    almost(getVimshottariBalance(mid).remainingYears,vim.totalYears/2,1e-9);
    almost(getYoginiBalance(mid).remainingYears,yog.totalYears/2,1e-9);
  }
  assert.equal(getVimshottariBalance(360).lord,'Ketu');
  assert.equal(getYoginiBalance(-360).lord,'Bhramari');
  assert.deepEqual(DASHA_YEAR_CONVENTION,{id:'MEAN_GREGORIAN_365_2425',days:365.2425});
});

test('Both dated Dasha trees have exact contiguous Maha/Antar/Pratyantar partitions',()=>{
  for(const moonLon of [0,6.7,40,103.2,359.99999]){
    checkDashaTree(calculateVimshottariDasha(moonLon,birth,3),9);
    checkDashaTree(calculateYoginiDasha(moonLon,birth,3,3),8);
  }
});

test('Dasha calculators reject missing/non-finite Moon and invalid dates instead of invented dates',()=>{
  for(const invalid of [NaN,Infinity,-Infinity]){
    assert.throws(()=>getVimshottariBalance(invalid),RangeError);
    assert.throws(()=>getYoginiBalance(invalid),RangeError);
  }
  assert.throws(()=>calculateVimshottariDasha(25,new Date(NaN)),RangeError);
  assert.throws(()=>calculateYoginiDasha(25,new Date(NaN)),RangeError);
  assert.throws(()=>calculateVimshottariDasha(25,birth,120),RangeError);
  assert.throws(()=>calculateYoginiDasha(25,birth,0),RangeError);
  assert.throws(()=>calculateYoginiDasha(25,birth,1000000),RangeError);
});

test('Ekadhipatya: occupied smaller sign is preserved, vacant larger sign keeps the difference',()=>{
  const values=Array(12).fill(0);
  values[0]=3;values[7]=5;
  const result=applyEkadhipatyaShodhana(values,{0:true});
  assert.equal(result[0],3);
  assert.equal(result[7],2); // 5 minus 3, not the previous erroneous 3.
});

test('Ashtakavarga requires all eight verified contributors and rejects fabricated Aries defaults',()=>{
  const computed=calculateAshtakavarga(samplePlanets,asc);
  assert.equal(computed.totalBindus,337);
  for(const bav of computed.bav)assert.equal(bav.total,EXPECTED_BAV_TOTALS[bav.planetId]);
  assert.throws(()=>calculatePlanetBAV('sun',{sun:0}),/lagna|requires/i);
  assert.throws(()=>calculatePlanetBAV('moon',{
    sun:0,moon:1,mars:2,mercury:3,jupiter:4,venus:5,saturn:6,lagna:12
  }),/lagna|requires/i);
  assert.throws(()=>calculateAshtakavarga(samplePlanets.slice(1),asc),/sun/i);
  assert.throws(()=>calculateAshtakavarga([...samplePlanets,samplePlanets[0]],asc),/sun/i);
  assert.throws(()=>calculateAshtakavarga(samplePlanets,{...asc,signIndex:6}),/Lagna/i);
  assert.throws(()=>calculateAshtakavarga(samplePlanets.map((p,i)=>i===0?{
    ...p,longitude:90,signIndex:0}:p),asc),/sun/i);
  assert.deepEqual(calculateAshtakavarga([...samplePlanets,
    {...samplePlanets[0],isTransitOverlay:true}],asc).sav,computed.sav);
});

test('Shadbala Nathonnatha changes continuously through sunrise, noon, sunset, midnight',()=>{
  const sunrise=new Date('2026-04-01T06:00:00Z');
  const sunset=new Date('2026-04-01T18:00:00Z');
  const at=(h:number)=>new Date(sunrise.getTime()+h*3600000);
  for(const [hour,dayBala,nightBala] of [
    [0,30,30],[3,45,15],[6,60,0],[9,45,15],
    [12,30,30],[18,0,60],[21,15,45]
  ]){
    const time=at(hour);
    const savana=resolveSavanaAhoratra(time,sunrise,sunset);
    almost(calculateNathonnathaBala('sun',time,savana),dayBala);
    almost(calculateNathonnathaBala('jupiter',time,savana),dayBala);
    almost(calculateNathonnathaBala('venus',time,savana),dayBala);
    almost(calculateNathonnathaBala('moon',time,savana),nightBala);
    almost(calculateNathonnathaBala('mars',time,savana),nightBala);
    almost(calculateNathonnathaBala('saturn',time,savana),nightBala);
    almost(calculateNathonnathaBala('mercury',time,savana),60);
  }
  // The full Kala Bala engine must use the same progressive day/night term.
  const dayPlanets=samplePlanets.map(p=>p.id==='sun'?{...p,longitude:10}:p);
  const dayKala=calculateKalaBala(dayPlanets[0],dayPlanets,at(3),{
    sunriseDate:sunrise,sunsetDate:sunset,latitude:28.6,longitude:77.2,timezoneOffsetHours:5.5});
  assert.equal(dayKala.breakdown.nathonnathaBala,45);
});

test('Shadbala and Bhava Bala fail closed without real birth site and verified natal records',()=>{
  const houseList=Array.from({length:12},(_,i)=>({houseNumber:i+1,
    signIndex:i,longitude:i*30+5})) as HouseCusp[];
  assert.throws(()=>calculateShadbala(samplePlanets,houseList,birth),/latitude|longitude/i);
  assert.throws(()=>calculateShadbala(samplePlanets.slice(1),houseList,birth,
    undefined,undefined,24,{latitude:28.6,longitude:77.2}),/natal sun/i);
  assert.throws(()=>calculateShadbala(samplePlanets,houseList,new Date(NaN),
    undefined,undefined,24,{latitude:28.6,longitude:77.2}),/date/i);
  assert.throws(()=>calculateBhavaBala(houseList,samplePlanets,[]),/seven planets/i);
});
