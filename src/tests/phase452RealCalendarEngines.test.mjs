import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCalendarProfile, dateInProfileZone } from '../engine/calendarProfile.ts';
import { resolveSolarCalendarDay, findRegionalSolarYearStart, computeSolarVikramSamvat } from '../engine/solarCalendarEngine.ts';
import { tithiNumberFromElongation, resolveLunarCalendarDay } from '../engine/lunarCalendarEngine.ts';
import { resolveSamvat } from '../engine/samvatResolver.ts';

const DAY=86400000;
const rise=Date.UTC(2026,0,6,1);
const profile=(changes={})=>makeCalendarProfile({
  latitude:31.3,longitude:75.6,timezoneId:'Asia/Kolkata',nominalTimezoneHours:5.5,
  ...changes
});
const solarSnapshot=(overrides={})=>({
  tithi:{number:1},
  samvat:{vikramSamvat:2083,gujaratiVikramSamvat:2082,masaAmavasyanta:'चैत्र',masaPurnimanta:'चैत्र'},
  astronomicalTimestamps:{sunriseObserved:true,hinduSunriseObserved:true,nextSunriseObserved:true,sunsetObserved:true,
    sunriseMs:rise,hinduSunriseMs:rise,nextSunriseMs:rise+DAY,tithiStartMs:rise-3600000,tithiEndMs:rise+3600000},
  sauraVivaran:{sauraMasaIndex:0,sunLongitude:6.25,
    activeSankrantiUtcMs:Date.UTC(2026,3,13,22),
    nextSankrantiUtcMs:Date.UTC(2026,4,14,22),
    activeSankrantiNameHindi:'मेष संक्रांति',nextSankrantiNameHindi:'वृषभ संक्रांति',
    conventions:{NorthIndiaPravishte:{sauraMasaIndex:0,sauraMasaHindi:'मेष (वैशाख सौर)',dayOfMonth:7},
      OdiaSunrise:{sauraMasaIndex:0,sauraMasaHindi:'मेष (वैशाख सौर)',dayOfMonth:7},
      TamilAparahna:{sauraMasaIndex:0,sauraMasaHindi:'मेष (वैशाख सौर)',dayOfMonth:7},
      BengalMidnight:{sauraMasaIndex:0,sauraMasaHindi:'मेष (वैशाख सौर)',dayOfMonth:7}}
  },
  ...overrides
});
function lunarSample(speedDegreesPerDay, sunriseAngle=3){
  const firstEnd=rise+(12-sunriseAngle)/speedDegreesPerDay*DAY;
  const firstStart=rise-sunriseAngle/speedDegreesPerDay*DAY;
  const p={...solarSnapshot(),tithi:{number:1},
    astronomicalTimestamps:{...solarSnapshot().astronomicalTimestamps,
      sunriseMs:rise,sunriseMs:rise,hinduSunriseMs:rise,nextSunriseMs:rise+DAY,tithiStartMs:firstStart,tithiEndMs:firstEnd}};
  const getMoonSunDifference=d=>((sunriseAngle+(d.getTime()-rise)/DAY*speedDegreesPerDay)%360+360)%360;
  const findTithiCrossing=(ref,target)=>{
    const angle=getMoonSunDifference(ref);
    let dist=((target-angle)%360+360)%360;
    if(dist<0.00001)dist=360;
    return new Date(ref.getTime()+dist/speedDegreesPerDay*DAY);
  };
  const calculateLunarMonthDetails=()=>({amantaName:'चैत्र',purnimantaName:'चैत्र',isAdhika:false,isKshaya:false});
  return {p,adapter:{getMoonSunDifference,findTithiCrossing,calculateLunarMonthDetails}};
}

test('CalendarProfile uses IANA location and rejects unsupported ayanamsha instead of guessing',()=>{
  assert.equal(profile().ayanamsha,'Lahiri');
  assert.equal(profile().calculationVersion,'finder-calculation-1.1.0');
  assert.throws(()=>profile({ayanamsha:'Raman'}),/केवल लाहिड़ी/);
  assert.throws(()=>profile({latitude:200}),/अमान्य/);
  assert.throws(()=>profile({timezoneId:'Impossible/Zone'}),/IANA/);
  assert.equal(dateInProfileZone(Date.UTC(2026,3,13,22),'Asia/Kolkata'),'2026-04-14');
  assert.equal(dateInProfileZone(Date.UTC(2026,3,13,22),'America/Los_Angeles'),'2026-04-13');
});
test('12 solar months index and actual sankranti instant are derived from real daily model',()=>{
  const solar=resolveSolarCalendarDay(solarSnapshot(),'2026-04-20',profile());
  assert.deepEqual([solar.sauraMasaIndex,solar.pravishte,solar.firstDayIsoDate],[0,7,'2026-04-14']);
  assert.equal(solar.siderealSunLongitudeDeg,6.25);
  assert.equal(solar.precedingIngressUtcMs,Date.UTC(2026,3,13,22));
  assert.equal(solar.precedingIngressLocalDate,'2026-04-14');
  assert.match(solar.accuracyNotice,/Swiss\/JPL/);
});
test('solar ingress residual is checked against actual sidereal Sun boundary',()=>{
  const record=solarSnapshot();
  const last=record.sauraVivaran.activeSankrantiUtcMs;
  const good=resolveSolarCalendarDay(record,'2026-04-20',profile(),undefined,
    date=>date.getTime()===last ? 0.0001 : 30.0001);
  assert.equal(good.precedingIngressUtcMs,last);
  assert.throws(()=>resolveSolarCalendarDay(record,'2026-04-20',profile(),undefined,
    date=>date.getTime()===last ? 0.5 : 30),/सीमा से मेल नहीं/);
});
test('regional solar day selection is independent of sunrise Sun position',()=>{
  const record=solarSnapshot();
  record.sauraVivaran.conventions.OdiaSunrise={sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:8};
  const solar=resolveSolarCalendarDay(record,'2026-04-21',profile({sankrantiDayRule:'OdiaSunrise'}));
  assert.equal(solar.pravishte,8);
  assert.equal(solar.firstDayIsoDate,'2026-04-14');
});
test('missing ingress, missing observed sunset and contradictory month-start fail closed',()=>{
  const p=solarSnapshot();
  assert.throws(()=>resolveSolarCalendarDay({...p,sauraVivaran:{...p.sauraVivaran,
    activeSankrantiUtcMs:Number.NaN}},'2026-04-20',profile()),/संक्रांति/);
  assert.throws(()=>resolveSolarCalendarDay({...p,astronomicalTimestamps:{...p.astronomicalTimestamps,
    sunsetObserved:false}},'2026-04-20',profile()),/सूर्योदय\/सूर्यास्त/);
  assert.throws(()=>resolveSolarCalendarDay(p,'2026-04-24',profile()),/संगत नहीं/);
});
test('regionally delayed month after Sun already entered a sign needs observed previous ingress',()=>{
  const p=solarSnapshot();
  p.sauraVivaran.sauraMasaIndex=1;
  p.sauraVivaran.sunLongitude=31;
  p.sauraVivaran.activeSankrantiUtcMs=Date.UTC(2026,4,14,22);
  p.sauraVivaran.nextSankrantiUtcMs=Date.UTC(2026,5,15,22);
  p.sauraVivaran.activeSankrantiNameHindi='वृषभ संक्रांति';
  assert.throws(()=>resolveSolarCalendarDay(p,'2026-04-20',profile()),/पिछली संक्रांति/);
  const match=resolveSolarCalendarDay(p,'2026-04-20',profile(),()=>new Date(Date.UTC(2026,3,13,22)));
  assert.equal(match.precedingIngressName,'मेष संक्रान्ति');
  assert.equal(match.firstDayIsoDate,'2026-04-14');
});
test('first regional day is observed not fixed to March 14 or April 14',()=>{
  const seen=[];
  const getDay=date=>{
    seen.push(date);
    const first='2026-03-15';
    const day= Math.floor((Date.parse(date+'T00:00:00Z')-Date.parse(first+'T00:00:00Z'))/DAY)+1;
    return {sauraMasaIndex:11,pravishte:day,firstDayIsoDate:first};
  };
  assert.equal(findRegionalSolarYearStart(2026,11,getDay),'2026-03-15');
  assert.deepEqual(seen,['2026-03-20','2026-03-15']);
});
test('all twelve solar month indices are independently preserved by the regional resolver',()=>{
  for (let month=0;month<12;month++) {
    const p=solarSnapshot();
    const value={sauraMasaIndex:month,sauraMasaHindi:`परीक्षण मास ${month}`,dayOfMonth:7};
    p.sauraVivaran.sauraMasaIndex=month;
    p.sauraVivaran.sunLongitude=month*30+6.25;
    for (const key of Object.keys(p.sauraVivaran.conventions)) p.sauraVivaran.conventions[key]=value;
    const result=resolveSolarCalendarDay(p,'2026-04-20',profile());
    assert.equal(result.sauraMasaIndex,month);
    assert.equal(result.pravishte,7);
    assert.equal(result.siderealSunLongitudeDeg,month*30+6.25);
  }
});
test('30 tithi sectors from actual Moon-Sun elongation, correct edge normalization',()=>{
  for(let n=0;n<30;n++) assert.equal(tithiNumberFromElongation(n*12+3),n+1);
  assert.equal(tithiNumberFromElongation(0),1);
  assert.equal(tithiNumberFromElongation(11.999),1);
  assert.equal(tithiNumberFromElongation(12),2);
  assert.equal(tithiNumberFromElongation(180),16);
  assert.equal(tithiNumberFromElongation(359.99),30);
  assert.equal(tithiNumberFromElongation(-1),30);
  assert.throws(()=>tithiNumberFromElongation(NaN),/उपलब्ध/);
});
test('real start/end root of tithi not truncated at next sunrise',()=>{
  const {p,adapter}=lunarSample(15);
  const d=resolveLunarCalendarDay(p,profile(),adapter);
  assert.deepEqual(d.occurrences.map(v=>v.tithiNumber),[1,2]);
  assert.equal(d.sunriseTithi,1);
  assert.ok(d.occurrences[1].endUtcMs>rise+DAY);
  assert.equal(d.occurrences[0].beginUtcMs,p.astronomicalTimestamps.tithiStartMs);
  assert.equal(d.occurrences[0].endUtcMs,p.astronomicalTimestamps.tithiEndMs);
});
test('lunar endpoint is numerically verified instead of trusting an inconsistent root',()=>{
  const {p,adapter}=lunarSample(15);
  const firstEnd=p.astronomicalTimestamps.tithiEndMs;
  assert.throws(()=>resolveLunarCalendarDay(p,profile(),{
    ...adapter,
    getMoonSunDifference:date=>Math.abs(date.getTime()-firstEnd)<1000
      ? 15 : adapter.getMoonSunDifference(date)
  }),/सीमा से मेल नहीं/);
});
test('kshaya tithi has full intraday interval but no sunrise; vriddhi tithi repeats sunrise',()=>{
  const fast=lunarSample(28);
  const skipped=resolveLunarCalendarDay(fast.p,profile(),fast.adapter);
  assert.deepEqual(skipped.kshayaTithiNumbers,[2]);
  assert.deepEqual(skipped.occurrences.map(v=>v.tithiNumber),[1,2,3]);
  const slow=lunarSample(5);
  const repeated=resolveLunarCalendarDay(slow.p,profile(),slow.adapter);
  assert.deepEqual(repeated.vriddhiTithiNumbers,[1]);
});
test('Amanta/Purnimanta and adhika/kshaya metadata are kept independent',()=>{
  const {p,adapter}=lunarSample(15);
  p.samvat.masaAmavasyanta='अधिक आषाढ़';
  p.samvat.masaPurnimanta='अधिक श्रावण';
  adapter.calculateLunarMonthDetails=()=>({amantaName:'क्षय कार्तिक-मार्गशीर्ष',purnimantaName:'क्षय मार्गशीर्ष',isAdhika:false,isKshaya:true});
  const day=resolveLunarCalendarDay(p,profile({lunarTradition:'Amanta'}),adapter);
  assert.deepEqual([day.occurrences[0].amantaMonth,day.occurrences[0].purnimantaMonth],['अधिक आषाढ़','अधिक श्रावण']);
  assert.equal(day.occurrences[0].isAdhikaMonth,true);
  assert.equal(day.occurrences[1].isKshayaMonth,true);
});
test('sunrise without real tithi boundary or model contradictions is never valid',()=>{
  const {p,adapter}=lunarSample(15);
  assert.throws(()=>resolveLunarCalendarDay({...p,astronomicalTimestamps:{...p.astronomicalTimestamps,nextSunriseObserved:false}},profile(),adapter),/सूर्योदय/);
  assert.throws(()=>resolveLunarCalendarDay(p,profile(),{...adapter,getMoonSunDifference:()=>180}),/विरोध/);
});
test('SolarCalendarEngine calculates solar Vikram era only from an observed first civil day',()=>{
  assert.equal(computeSolarVikramSamvat('2026-03-14','2026-03-14'),2083);
  assert.equal(computeSolarVikramSamvat('2026-03-13','2026-03-14'),2082);
  assert.throws(()=>computeSolarVikramSamvat('2026-03-14','2025-03-14'),/वर्षारम्भ/);
});
test('SamvatResolver distinguishes Chaitradi, Kartikadi and explicit Punjabi solar-start models',()=>{
  const p=solarSnapshot();
  assert.equal(resolveSamvat(p,'2026-03-20',profile()).value,2083);
  assert.equal(resolveSamvat(p,'2026-03-20',profile({vikramTradition:'GujaratiKartikadi'})).value,2082);
  assert.equal(resolveSamvat(p,'2026-03-13',profile({vikramTradition:'PunjabiDesiSolar',punjabiYearStart:'Chet'}),'2026-03-14').value,2082);
  assert.equal(resolveSamvat(p,'2026-03-14',profile({vikramTradition:'PunjabiDesiSolar',punjabiYearStart:'Chet'}),'2026-03-14').value,2083);
  assert.equal(resolveSamvat(p,'2026-04-13',profile({vikramTradition:'PunjabiDesiSolar',punjabiYearStart:'Vaisakh'}),'2026-04-14').value,2082);
  assert.equal(resolveSamvat(p,'2026-04-14',profile({vikramTradition:'PunjabiDesiSolar',punjabiYearStart:'Vaisakh'}),'2026-04-14').value,2083);
  assert.throws(()=>resolveSamvat(p,'2026-04-14',profile({vikramTradition:'PunjabiDesiSolar'})),/गणना उपलब्ध नहीं/);
});
test('Worker consumes real engines, no new ephemeris/dependency or natal calculation',()=>{
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  for(const name of ['makeCalendarProfile','resolveSolarCalendarDay','resolveLunarCalendarDay','resolveSamvat','findRegionalSolarYearStart','getMoonSunDifference','findTithiCrossing']) {
    assert.match(worker,new RegExp(name+'\\b'));
  }
  assert.doesNotMatch(worker,/dashaEngine|KundliManager|pdfGenerator|fetch\(/);
  const view=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.match(view,/PunjabiDesiSolar/);
  assert.match(view,/finder-calculation-1\.1\.0/);
});
