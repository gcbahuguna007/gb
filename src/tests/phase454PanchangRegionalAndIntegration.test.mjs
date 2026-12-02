import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeCalendarProfile} from '../engine/calendarProfile.ts';
import {
  underlyingSolarConvention,solarDayNumbers,chosenSolarDayValue,FINDER_REGIONAL_RULE_HINDI
} from '../engine/finderSolarTraditions.ts';
import {resolveSolarCalendarDay} from '../engine/solarCalendarEngine.ts';
import {evaluateSearchCandidate,enumerateSearchProfiles,resolveSearchWindow,effectiveSearchCriteria} from '../engine/panchangDateSearchEngine.ts';

const rise=Date.UTC(2026,3,20,1), day=86400000, ingress=Date.UTC(2026,3,13,22);
const mkProfile=rule=>makeCalendarProfile({latitude:28.6139,longitude:77.209,timezoneId:'Asia/Kolkata',nominalTimezoneHours:5.5,
  sankrantiDayRule:rule,vikramTradition:'Chaitradi',lunarTradition:'Purnimanta'});
const conventions=Object.fromEntries(['NorthIndiaPravishte','OdiaSunrise','TamilAparahna','BengalMidnight']
  .map((key,i)=>[key,{sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:7+i}]));
const daily={
  sauraVivaran:{sauraMasaIndex:0,sunLongitude:6.75,activeSankrantiUtcMs:ingress,
    nextSankrantiUtcMs:Date.UTC(2026,4,14,22),activeSankrantiNameHindi:'मेष संक्रान्ति',
    nextSankrantiNameHindi:'वृषभ संक्रान्ति',conventions},
  astronomicalTimestamps:{sunriseObserved:true,hinduSunriseObserved:true,
    nextSunriseObserved:true,sunsetObserved:true,sunriseMs:rise,nextSunriseMs:rise+day},
  vara:{dayNumber:1,hindiName:'सोमवार'},sunrise:'06:10'
};
const criteria=(mods={})=>({mode:'combined',englishDate:'',vikramSamvat:'',vikramTradition:'',punjabiYearStart:'',
 solarMonth:'0',sauraPravishte:'',solarConvention:'NorthIndiaPravishte',solarDayNotation:'PravishteGate',
 lunarMonth:'',lunarConvention:'Purnimanta',lunarMonthKind:'',paksha:'',tithi:'',
 tithiBasis:'sunrise',fixedLocalTime:'',weekday:'',yearFrom:'2026',yearTo:'2026',...mods});
const tithi={tithiNumber:1,beginUtcMs:rise-3600000,endUtcMs:rise+day/2,
 overlapBeginUtcMs:rise,overlapEndUtcMs:rise+day/2,atSunrise:true,
 amantaMonth:'चैत्र',purnimantaMonth:'चैत्र',isAdhikaMonth:false,isKshayaMonth:false};
const evidence=(solar, choice={solarConvention:'NorthIndiaPravishte',lunarConvention:'Purnimanta',vikramTradition:'Chaitradi',punjabiYearStart:'Chet',displayOnlyChoices:[]})=>({
 isoDate:'2026-04-20',daily,solar,lunar:{sunriseUtcMs:rise,nextSunriseUtcMs:rise+day,occurrences:[tithi]},
 samvat:{value:2083,ruleHindi:'चैत्रादि'},profile:mkProfile(choice.solarConvention),choice
});

test('Pravishte and printed Gate remain aliases, not an invented one-day offset',()=>{
  assert.deepEqual(solarDayNumbers(1),{pravishte:1,gateAlias:1,elapsedDays:0});
  assert.deepEqual(solarDayNumbers(30),{pravishte:30,gateAlias:30,elapsedDays:29});
  assert.equal(chosenSolarDayValue(7,'ElapsedDays'),6);
  assert.equal(chosenSolarDayValue(7,'PravishteGate'),7);
  assert.throws(()=>solarDayNumbers(0),/उपलब्ध/);
  assert.throws(()=>chosenSolarDayValue(7,'unknown'),/अमान्य/);
});
test('Regional model names do not mislabel Kerala 3/5 as Tamil sunset',()=>{
  assert.equal(underlyingSolarConvention('TamilSunset'),'NorthIndiaPravishte');
  assert.equal(underlyingSolarConvention('TamilAparahna'),'TamilAparahna');
  assert.match(FINDER_REGIONAL_RULE_HINDI.TamilSunset,/तमिल.*सूर्यास्त/);
  assert.match(FINDER_REGIONAL_RULE_HINDI.TamilAparahna,/केरल.*३\/५/);
  assert.match(FINDER_REGIONAL_RULE_HINDI.BengalMidnight,/पुष्टि शेष/);
});
test('New Tamil sunset variant uses sunset-based original solar astronomy without changing base engine',()=>{
  const a=resolveSolarCalendarDay(daily,'2026-04-20',mkProfile('NorthIndiaPravishte'));
  const tamil=resolveSolarCalendarDay(daily,'2026-04-20',mkProfile('TamilSunset'));
  assert.equal(tamil.pravishte,a.pravishte);
  assert.equal(tamil.firstDayIsoDate,a.firstDayIsoDate);
  assert.equal(tamil.regionalRule,'TamilSunset');
  assert.equal(tamil.elapsedDays,6);
  assert.equal(tamil.gate,7);
});
test('Four historical source convention keys and new Tamil variant keep distinct evidence',()=>{
  for (const [rule,expected] of [['NorthIndiaPravishte',7],['OdiaSunrise',8],
    ['TamilAparahna',9],['BengalMidnight',10],['TamilSunset',7]]) {
    // Incoming mock uses a common ingress; each resolved ordinal is derived from its actual regional record.
    const calc=resolveSolarCalendarDay(daily,`2026-04-${String(13+expected).padStart(2,'0')}`,mkProfile(rule));
    assert.equal(calc.pravishte,expected);
    assert.ok(calc.precedingIngressUtcMs===ingress);
  }
});
test('Source gives unsupported regional ephemeris no false certification',()=>{
  const s=resolveSolarCalendarDay(daily,'2026-04-23',mkProfile('BengalMidnight'));
  assert.match(s.accuracyNotice,/Swiss\/JPL/);
  assert.match(s.regionalRuleHindi,/स्वतंत्र पुष्टि शेष/);
});
test('Elapsed first day 0 and ordinal first day 1 each have unambiguous search validation',()=>{
  const sample={...resolveSolarCalendarDay(daily,'2026-04-20',mkProfile('NorthIndiaPravishte')),
    pravishte:1,elapsedDays:0};
  const c0=criteria({sauraPravishte:'०',solarDayNotation:'ElapsedDays'});
  const result=evaluateSearchCandidate(c0,evidence(sample));
  assert.equal(result.results.length,1);
  assert.ok(result.results[0].matchDetails.some(v=>v.field==='व्यतीत सौर दिन'&&v.calculated==='0'));
  assert.equal(result.results[0].sauraElapsedDays,0);
  assert.equal(evaluateSearchCandidate(criteria({sauraPravishte:'१'}),evidence(sample)).results.length,1);
  assert.throws(()=>evaluateSearchCandidate(criteria({sauraPravishte:'०'}),evidence(sample)),/१–३२/);
  assert.equal(resolveSearchWindow(c0).startYear,2026); // zero elapsed days is valid
});
test('Elapsed mode cannot steal search inputs from an inactive solar tab',()=>{
  const input=criteria({mode:'lunar',solarDayNotation:'ElapsedDays',sauraPravishte:'०',lunarMonth:'चैत्र'});
  const normalized=effectiveSearchCriteria(input);
  assert.equal(normalized.sauraPravishte,'');
  assert.equal(normalized.solarDayNotation,'PravishteGate');
});
test('Unknown regional option adds a separate Tamil sunset candidate, without narrowing input',()=>{
  const input=criteria({solarConvention:'',lunarConvention:'',lunarMonth:'चैत्र',vikramSamvat:'2083'});
  const result=enumerateSearchProfiles(input);
  assert.equal(result.length,40);
  assert.ok(result.some(x=>x.solarConvention==='TamilSunset'));
  assert.ok(result.some(x=>x.solarConvention==='TamilAparahna'));
  assert.equal(input.solarConvention,'');
});
test('Full detail receives chosen result, solar/lunar tradition, and provenance, without modifying astronomy',()=>{
  const dailyView=readFileSync('src/components/DailyPanchangView.tsx','utf8');
  const finder=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.match(dailyView,/onOpenDailyPanchang=\{\(match\) =>/);
  assert.match(dailyView,/setLunarMonthSystem\(match.calendarProfile.lunarTradition\)/);
  assert.match(dailyView,/setSauraDayConvention\(underlyingSolarConvention\(match.calendarProfile.sankrantiDayRule\)\)/);
  assert.match(dailyView,/finder-profile-daily-detail/);
  assert.match(dailyView,/finderMatchedDay\?\.isoDate === selectedDate/);
  assert.match(finder,/onOpenDailyPanchang\(item\)/);
  assert.match(finder,/पूर्ण व्यतीत दिन/);
});
test('Independent Swiss QA explicitly reports app as unverified until actual runtime export exists',()=>{
  const comparison=JSON.parse(readFileSync('validation/phase454/independent_swiss_2026.json','utf8'));
  assert.equal(comparison.ingress.length,12);
  assert.equal(comparison.app_comparison.startsWith('NOT_RUN'),true);
  assert.ok(comparison.ingress.every(x=>x.swiss_published_date_match));
  const exportScript=readFileSync('scripts/phase454-export-actual-ingress.mts','utf8');
  assert.match(exportScript,/findSolarIngress\(start,target\)/);
  assert.match(exportScript,/getSiderealSunLongitude\(result\)/);
});
