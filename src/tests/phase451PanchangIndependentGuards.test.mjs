import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getTithiOccurrences, findFinderTithiMatch, toFinderResult,
  getSankrantiIngressOnLocalDate, matchesFinderCriteria
} from '../engine/panchangDateFinderEngine.ts';

const HOUR = 3600000;
const rise = Date.UTC(2026, 0, 6, 1, 45);
const criteria = (changes={})=>({
  mode:'lunar', englishDate:'', vikramSamvat:'', vikramTradition:'Chaitradi',
  solarMonth:'', sauraPravishte:'', solarConvention:'NorthIndiaPravishte',
  lunarMonth:'', lunarConvention:'Purnimanta', lunarMonthKind:'',
  paksha:'', tithi:'', tithiBasis:'sunrise', weekday:'', yearFrom:'', yearTo:'',
  ...changes
});
const sample = (changes={})=>({
  tithi:{number:18,hindiName:'तृतीया',paksha:'Krishna',pakshaHindi:'कृष्ण पक्ष',isKshaya:true,isVriddhi:false},
  vara:{dayNumber:2,hindiName:'मंगलवार'},sunrise:'07:15',
  samvat:{vikramSamvat:2082,gujaratiVikramSamvat:2082,masaPurnimanta:'माघ',masaAmavasyanta:'पौष'},
  sauraVivaran:{conventions:{
    NorthIndiaPravishte:{sauraMasaIndex:8,sauraMasaHindi:'धनु',dayOfMonth:22},
    OdiaSunrise:{sauraMasaIndex:8,sauraMasaHindi:'धनु',dayOfMonth:22},
    TamilAparahna:{sauraMasaIndex:8,sauraMasaHindi:'धनु',dayOfMonth:22},
    BengalMidnight:{sauraMasaIndex:8,sauraMasaHindi:'धनु',dayOfMonth:22}
  }},
  astronomicalTimestamps:{hinduSunriseObserved:true,sunriseObserved:true,nextSunriseObserved:true,sunsetObserved:true,
    hinduSunriseMs:rise,nextSunriseMs:rise+24*HOUR,tithiEndMs:rise+45*60000,
    nextTithiEndMs:rise+23*HOUR, timezoneId:'Asia/Kolkata'},
  ...changes
});

test('R1: Sunrise-only displays the exact known tithi interval, not an invented 24-hour interval',()=>{
  const p=sample();
  const list=getTithiOccurrences(p,criteria({tithi:'३',paksha:'Krishna'}));
  assert.equal(list.length,1);
  assert.equal(list[0].startUtcMs,rise);
  assert.equal(list[0].endUtcMs,rise+45*60000);
  const result=toFinderResult(p,'2026-01-06',criteria(),list[0]);
  assert.equal(result.tithiIntervalEndUtcMs-result.tithiIntervalStartUtcMs,45*60000);
});

test('R1/R6: Neither sunrise nor intraday search fabricates a missing tithi end or next sunrise',()=>{
  const p=sample();
  for (const broken of [
    {tithiEndMs:Number.NaN},{tithiEndMs:null}, {tithiEndMs:rise-1},
    {nextSunriseObserved:false}, {nextSunriseMs:rise-1000}
  ]) {
    const corrupted=sample({astronomicalTimestamps:{...p.astronomicalTimestamps,...broken}});
    for (const basis of ['sunrise','sunriseDay']) {
      assert.equal(getTithiOccurrences(corrupted,criteria({tithiBasis:basis,tithi:'४'})).length,0);
    }
  }
});

test('R2: Actual skipped Krishna Chaturthi may be selected in sunrise-day mode but not as udaya',()=>{
  const p=sample();
  const target=criteria({tithi:'४',paksha:'Krishna',tithiBasis:'sunriseDay',lunarMonth:'माघ'});
  assert.equal(findFinderTithiMatch(p,{...target,tithiBasis:'sunrise'}),null);
  assert.equal(findFinderTithiMatch(p,target,()=> 'माघ')?.number,19);
  assert.equal(findFinderTithiMatch(p,{...target,lunarMonth:'पौष'},()=> 'माघ'),null);
});

test('R5: 2026 Chaitradi/Gujarati year selectors use distinct computed samvat fields',()=>{
  const p=sample({samvat:{...sample().samvat,vikramSamvat:2083,gujaratiVikramSamvat:2082}});
  assert.ok(matchesFinderCriteria(p,criteria({vikramSamvat:'२०८३',vikramTradition:'Chaitradi'})));
  assert.equal(matchesFinderCriteria(p,criteria({vikramSamvat:'२०८३',vikramTradition:'GujaratiKartikadi'})),false);
  assert.ok(matchesFinderCriteria(p,criteria({vikramSamvat:'२०८२',vikramTradition:'GujaratiKartikadi'})));
});

test('R4/R7: Crossing UTC midnight does not shift ingress to wrong IANA local calendar date',()=>{
  const moment=Date.UTC(2026,3,14,3,59);
  for(const [zone,expected] of [['Asia/Kolkata','2026-04-14'],['America/Los_Angeles','2026-04-13']]){
    const p=sample({astronomicalTimestamps:{...sample().astronomicalTimestamps,timezoneId:zone},
      sauraVivaran:{...sample().sauraVivaran,activeSankrantiUtcMs:moment,activeSankrantiNameHindi:'मेष संक्रांति'}});
    assert.equal(getSankrantiIngressOnLocalDate(p,expected)?.utcMs,moment);
    assert.equal(getSankrantiIngressOnLocalDate(p,expected==='2026-04-14'?'2026-04-13':'2026-04-14'),null);
  }
});

test('R6: Four astronomical solar-day conventions are independent input selections',()=>{
  const base=sample({sauraVivaran:{conventions:{
    NorthIndiaPravishte:{sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:1},
    OdiaSunrise:{sauraMasaIndex:11,sauraMasaHindi:'मीन',dayOfMonth:31},
    TamilAparahna:{sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:1},
    BengalMidnight:{sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:1}
  }}});
  for(const convention of ['NorthIndiaPravishte','TamilAparahna','BengalMidnight']){
    assert.equal(matchesFinderCriteria(base,criteria({mode:'solar',solarMonth:'०',sauraPravishte:'१',solarConvention:convention})),true);
  }
  assert.equal(matchesFinderCriteria(base,criteria({mode:'solar',solarMonth:'०',sauraPravishte:'१',solarConvention:'OdiaSunrise'})),false);
});

test('R3: Regional festival observance is distinguished from solar-day rule in view',()=>{
  const view=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.match(view,/सौर दिन-निर्णय के गणितीय मॉडल/);
  assert.match(view,/पर्व\/नववर्ष का प्रामाणिक स्थानीय निर्णय अलग/);
  assert.doesNotMatch(view,/value:'TamilAparahna',label:'तमिल\/मलयालम/);
});

test('R6: Worker marks missing observed transition as unavailable, not a no-match',()=>{
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  assert.match(worker,/observed\.nextSunriseObserved !== true/);
  assert.match(worker,/!Number\.isFinite\(observed\.tithiEndMs\)/);
  assert.match(worker,/तिथि का वास्तविक संक्रमण अथवा अगला सूर्योदय उपलब्ध नहीं है/);
  assert.match(worker,/observed\.sunsetObserved !== true/);
  assert.match(worker,/unavailable\+\+/);
});

test('R8/R9: No new network or natal calculation is pulled into Finder engine or worker',()=>{
  const engine=readFileSync('src/engine/panchangDateFinderEngine.ts','utf8');
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  for(const file of [engine,worker]) assert.doesNotMatch(file,/\bfetch\s*\(|dashaEngine|KundliManager|pdfGenerator/);
  assert.match(worker,/calculateDailyPanchang\(/);
  assert.match(worker,/setTimeout\(batch, 0\)/);
});

test('2026 independent Swiss validation records are external QA evidence, NOT app-output fixtures',()=>{
  const report=JSON.parse(readFileSync('validation/phase451/independent_verification_2026.json','utf8'));
  assert.equal(report.ingress.length,12);
  assert.equal(report.tithi_transitions.length,3);
  assert.ok(report.ingress.every(v=>v.date_matches && v.within_20_min));
  assert.ok(report.tithi_transitions.every(v=>v.within_20_min));
  assert.equal(report.pass,true);
  assert.match(report.limitations.join(' '),/NOT original JS astronomy engine/);
});
