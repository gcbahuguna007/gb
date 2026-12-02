import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCalendarProfile } from '../engine/calendarProfile.ts';
import {
  resolveSearchWindow, effectiveSearchCriteria, parseLocalClockTime, resolveCivilTimeInstants,
  enumerateSearchProfiles, evaluateSearchCandidate, resolveTithiAtMoment,
  summarizeSearchAbsence
} from '../engine/panchangDateSearchEngine.ts';

const criteria=(overrides={})=>({
  mode:'combined',englishDate:'',vikramSamvat:'',vikramTradition:'',punjabiYearStart:'',
  solarMonth:'',sauraPravishte:'',solarConvention:'',lunarMonth:'',lunarConvention:'',
  lunarMonthKind:'',paksha:'',tithi:'',tithiBasis:'sunrise',fixedLocalTime:'',
  weekday:'',yearFrom:'2026',yearTo:'2026',...overrides
});
const sampleTime=Date.UTC(2026,10,21,1);
const profile=makeCalendarProfile({latitude:31.326,longitude:75.579,timezoneId:'Asia/Kolkata',
  nominalTimezoneHours:5.5,ayanamsha:'Lahiri',sankrantiDayRule:'NorthIndiaPravishte',
  vikramTradition:'Chaitradi',lunarTradition:'Purnimanta'});
const choice={solarConvention:'NorthIndiaPravishte',lunarConvention:'Purnimanta',
  vikramTradition:'Chaitradi',punjabiYearStart:'Chet',displayOnlyChoices:['अज्ञात सौर नियम केवल प्रदर्शन हेतु']};
const solar={isoDate:'2026-11-21',sauraMasaIndex:7,sauraMasaHindi:'वृश्चिक (मार्गशीर्ष सौर)',
  pravishte:6,firstDayIsoDate:'2026-11-16',precedingIngressUtcMs:sampleTime-5*86400000,
  accuracyNotice:'मॉडल की स्वतंत्र शुद्धता प्रमाणित नहीं है।'};
const sunriseTithi={tithiNumber:7,tithiHindi:'सप्तमी',paksha:'Shukla',beginUtcMs:sampleTime-3*3600000,
  endUtcMs:sampleTime+18*3600000,overlapBeginUtcMs:sampleTime,
  overlapEndUtcMs:sampleTime+18*3600000,atSunrise:true,
  amantaMonth:'कार्तिक',purnimantaMonth:'मार्गशीर्ष',isAdhikaMonth:false,isKshayaMonth:false};
const nextTithi={...sunriseTithi,tithiNumber:8,tithiHindi:'अष्टमी',atSunrise:false,
  beginUtcMs:sampleTime+18*3600000,endUtcMs:sampleTime+41*3600000,
  overlapBeginUtcMs:sampleTime+18*3600000,overlapEndUtcMs:sampleTime+24*3600000};
const lunar={sunriseUtcMs:sampleTime,nextSunriseUtcMs:sampleTime+24*3600000,
  occurrences:[sunriseTithi,nextTithi]};
const daily={vara:{dayNumber:6,hindiName:'शनिवार'},sunrise:'06:30',tithi:{number:7}};
const samvat={value:2083,tradition:'Chaitradi',ruleHindi:'चैत्रादि'};
const evidence={isoDate:'2026-11-21',daily,solar,lunar,samvat,profile,choice};

test('Unknown year stays unknown, never silently current calendar year',()=>{
  assert.throws(()=>resolveSearchWindow(criteria({yearFrom:'',yearTo:'',tithi:'7'})),/वर्ष-सीमा भरें/);
  const vs=resolveSearchWindow(criteria({yearFrom:'',yearTo:'',vikramSamvat:'२०८३'}));
  assert.deepEqual([vs.startYear,vs.endYear],[2026,2027]);
  assert.equal(resolveSearchWindow(criteria({weekday:'६'})).totalDays,365);
});
test('All empty data rejected, while single known condition is enough',()=>{
  assert.throws(()=>resolveSearchWindow(criteria()),/कम-से-कम एक/);
  assert.equal(resolveSearchWindow(criteria({weekday:'६'})).startYear,2026);
  assert.throws(()=>resolveSearchWindow(criteria({yearFrom:'2026',yearTo:'',weekday:'६'})),/दोनों/);
  assert.throws(()=>resolveSearchWindow(criteria({tithi:'१६'})),/तिथि/);
});
test('Unknown traditions expand only when relevant, without changing user inputs',()=>{
  const c=criteria({solarMonth:'7',lunarMonth:'मार्गशीर्ष',vikramSamvat:'2083'});
  const choices=enumerateSearchProfiles(c);
  assert.equal(choices.length,40);
  assert.equal(c.solarConvention,'');
  assert.equal(c.lunarConvention,'');
  assert.equal(c.vikramTradition,'');
  assert.ok(choices.some(v=>v.solarConvention==='OdiaSunrise' && v.lunarConvention==='Amanta'));
  assert.ok(choices.some(v=>v.vikramTradition==='PunjabiDesiSolar' && v.punjabiYearStart==='Vaisakh'));
  assert.equal(enumerateSearchProfiles(criteria({weekday:'6'})).length,1);
});
test('Local-time input accepts Hindi digits; IANA DST spring gap and autumn overlap are exact',()=>{
  assert.equal(parseLocalClockTime('१४:३०').normalized,'14:30');
  assert.throws(()=>parseLocalClockTime('२५:००'),/HH:mm/);
  assert.deepEqual(resolveCivilTimeInstants('2026-11-21','१४:३०','Asia/Kolkata'),
    [Date.UTC(2026,10,21,9)]);
  assert.deepEqual(resolveCivilTimeInstants('2026-03-08','02:30','America/New_York'),[]);
  const fold=resolveCivilTimeInstants('2026-11-01','01:30','America/New_York');
  assert.equal(fold.length,2);
  assert.equal(fold[1]-fold[0],3600000);
});
test('Combined search returns verified match details, actual profile and no inferred fields',()=>{
  const c=criteria({vikramSamvat:'२०८३',solarMonth:'7',sauraPravishte:'६',
    lunarMonth:'मार्गशीर्ष',paksha:'Shukla',tithi:'७',weekday:'६'});
  const d=evaluateSearchCandidate(c,evidence);
  assert.equal(d.results.length,1);
  assert.equal(d.mismatches.length,0);
  assert.deepEqual(d.results[0].matchDetails.map(v=>v.field),
    ['वार','सौर मास','प्रविष्टे/गते','विक्रम संवत्','पक्ष','तिथि','चन्द्र मास']);
  assert.equal(d.results[0].calendarProfile.timezoneId,'Asia/Kolkata');
  assert.equal(d.results[0].profileChoiceSource.length,1);
});
test('Partially known conditions are wildcard, conflicts explain exactly which field failed',()=>{
  assert.equal(evaluateSearchCandidate(criteria({weekday:'६'}),evidence).results.length,1);
  const wrong=evaluateSearchCandidate(criteria({solarMonth:'६',paksha:'Krishna',tithi:'७'}),evidence);
  assert.equal(wrong.results.length,0);
  assert.ok(wrong.mismatches.some(v=>v.field==='सौर मास'));
  const noMatch=summarizeSearchAbsence(365,0,new Map([['तिथि',350],['सौर मास',11]]));
  assert.match(noMatch.join(' '),/तिथि/);
});
test('Sunrise matching and day-overlap matching give distinct observed tithi, without fake instants',()=>{
  const sunrise=evaluateSearchCandidate(criteria({paksha:'Shukla',tithi:'८'}),evidence);
  assert.equal(sunrise.results.length,0);
  const daytime=evaluateSearchCandidate(criteria({paksha:'Shukla',tithi:'८',tithiBasis:'sunriseDay'}),evidence);
  assert.equal(daytime.results.length,1);
  assert.equal(daytime.results[0].tithi,'अष्टमी');
  assert.equal(daytime.results[0].tithiAtSunrise,false);
});
test('At a fixed instant, computed lunar longitude determines tithi and precise roots',()=>{
  const t0=Date.UTC(2026,10,21);
  const ephemeris={
    getMoonSunDifference:(date)=>((72+((date.getTime()-t0)/86400000)*12)%360+360)%360,
    findTithiCrossing:(date,target,forward)=>{
      const theta=72+((date.getTime()-t0)/86400000)*12;
      const currentTarget=target===0?360:target;
      let diff=((currentTarget-theta)%360+360)%360;
      if(!forward && diff>0)diff-=360;
      return new Date(date.getTime()+diff/12*86400000);
    },
    calculateLunarMonthDetails:()=>({amantaName:'कार्तिक',purnimantaName:'मार्गशीर्ष',isAdhika:false,isKshaya:false})
  };
  const timestamp=t0+12*3600000;
  const tithi=resolveTithiAtMoment(timestamp,ephemeris);
  assert.equal(tithi.number,7);
  assert.equal(tithi.startUtcMs,t0);
  assert.equal(tithi.endUtcMs,t0+86400000);
  const c=criteria({tithi:'७',tithiBasis:'fixedTime',fixedLocalTime:'१२:००'});
  const d=evaluateSearchCandidate(c,{...evidence,fixedMomentTithis:[tithi]});
  assert.equal(d.results.length,1);
  assert.equal(d.results[0].searchBasis,'fixedTime');
  assert.ok(d.results[0].id.includes(String(timestamp)));
});
test('Missing fixed-time astronomy never becomes a claimed match',()=>{
  assert.equal(evaluateSearchCandidate(criteria({tithiBasis:'fixedTime',fixedLocalTime:'14:30',tithi:'७'}),evidence).results.length,0);
});
test('No external data and no natal/dasha modules are imported by new search layer',()=>{
  const engine=readFileSync('src/engine/panchangDateSearchEngine.ts','utf8');
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  const view=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.doesNotMatch(engine+worker,/\bfetch\s*\(|dashaEngine|KundliManager|pdfGenerator|from ['"]firebase/);
  assert.match(worker,/evaluateSearchCandidate/);
  assert.match(worker,/resolveCivilTimeInstants/);
  assert.match(view,/finder-fixed-time/);
  assert.match(view,/profileChoiceSource/);
  assert.match(view,/matchDetails/);
});

test('Inactive tab fields are ignored rather than being inferred or validated',()=>{
  const c=criteria({mode:'lunar',lunarMonth:'मार्गशीर्ष',solarMonth:'९९'});
  const normalized=effectiveSearchCriteria(c);
  assert.equal(normalized.solarMonth,'');
  assert.equal(normalized.lunarMonth,'मार्गशीर्ष');
  assert.equal(resolveSearchWindow(normalized).startYear,2026);
  const single=effectiveSearchCriteria(criteria({mode:'gregorian',englishDate:'२१/११/२०२६',solarMonth:'९९'}));
  assert.equal(single.solarMonth,'');
  assert.equal(resolveSearchWindow(single).singleDate,'2026-11-21');
});
