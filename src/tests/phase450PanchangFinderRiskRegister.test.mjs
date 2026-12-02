import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getTithiOccurrences, findFinderTithiMatch, matchesFinderCriteria,
  getSankrantiIngressOnLocalDate, toFinderResult, resolveFinderWindow
} from '../engine/panchangDateFinderEngine.ts';

const sunrise = Date.UTC(2026, 10, 21, 1, 0);
const hour = 3600000;
const criteria = (extra = {}) => ({
  mode: 'lunar', englishDate: '', vikramSamvat: '', vikramTradition:'Chaitradi',
  solarMonth:'', sauraPravishte:'', solarConvention:'NorthIndiaPravishte',
  lunarMonth:'', lunarConvention:'Purnimanta', lunarMonthKind:'',
  paksha:'', tithi:'', tithiBasis:'sunrise', weekday:'', yearFrom:'', yearTo:'', ...extra
});
const panchang = (extra = {}) => ({
  tithi: { number:14, hindiName:'चतुर्दशी (शुक्ल)', paksha:'Shukla', pakshaHindi:'शुक्ल पक्ष',
    isKshaya:true, isVriddhi:false },
  vara: { dayNumber:6, hindiName:'शनिवार' }, sunrise:'06:30',
  samvat: {vikramSamvat:2083, gujaratiVikramSamvat:2082,
    masaPurnimanta:'वैशाख', masaAmavasyanta:'वैशाख' },
  sauraVivaran: {
    conventions:{NorthIndiaPravishte:{sauraMasaIndex:6,sauraMasaHindi:'तुला (कार्तिक सौर)',dayOfMonth:9}, OdiaSunrise:{sauraMasaIndex:6,sauraMasaHindi:'तुला (कार्तिक सौर)',dayOfMonth:8}},
    activeSankrantiUtcMs:Date.UTC(2026,10,21,22), activeSankrantiNameHindi:'वृश्चिक संक्रान्ति',
    nextSankrantiUtcMs:Date.UTC(2026,11,22), nextSankrantiNameHindi:'धनु संक्रान्ति',
    hasSankrantiToday:true, todaySankrantiNameHindi:'पुण्यकाल (प्रवेश नहीं)'
  },
  astronomicalTimestamps: {
    hinduSunriseObserved:true, sunriseObserved:true, sunsetObserved:true, nextSunriseObserved:true,
    hinduSunriseMs:sunrise, nextSunriseMs:sunrise+24*hour,
    tithiEndMs:sunrise+6*hour, nextTithiEndMs:sunrise+16*hour,
    timezoneId:'Asia/Kolkata'
  },
  ...extra
});

test('R1: Sunrise-only search excludes a tithi that started and ended between sunrises',()=>{
  const p=panchang();
  const c=criteria({paksha:'Shukla',tithi:'१५'});
  assert.equal(findFinderTithiMatch(p,c,()=>'वैशाख'),null);
  assert.equal(matchesFinderCriteria(p,c),false);
});
test('R1/R2: Exact sunrise-day intervals include skipped tithi, with no speculative civil date',()=>{
  const p=panchang();
  const c=criteria({paksha:'Shukla',tithi:'१५',tithiBasis:'sunriseDay',lunarMonth:'वैशाख'});
  const found=findFinderTithiMatch(p,c,()=>'वैशाख');
  assert.deepEqual([found.number,found.startUtcMs,found.endUtcMs,found.kind],
    [15,sunrise+6*hour,sunrise+16*hour,'intraday']);
  const result=toFinderResult(p,'2026-11-21',c,found);
  assert.equal(result.tithi,'पूर्णिमा');
  assert.equal(result.isKshayaTithi,true);
  assert.equal(result.tithiOccurrence,'intraday');
  assert.equal(result.tithiIntervalEndUtcMs-result.tithiIntervalStartUtcMs,10*hour);
});
test('R1: The next tithi after the skipped tithi belongs to its own paksha',()=>{
  const c=criteria({paksha:'Krishna',tithi:'१',tithiBasis:'sunriseDay'});
  const found=findFinderTithiMatch(panchang(),c,()=>'ज्येष्ठ');
  assert.equal(found?.number,16);
  assert.equal(found?.startUtcMs,sunrise+16*hour);
});
test('R1/R2: Month at the intraday tithi boundary must be independently verified',()=>{
  const c=criteria({paksha:'Shukla',tithi:'१५',tithiBasis:'sunriseDay',lunarMonth:'वैशाख'});
  const p=panchang();
  assert.equal(findFinderTithiMatch(p,c),null);
  assert.equal(findFinderTithiMatch(p,c,()=>'ज्येष्ठ'),null);
  assert.equal(findFinderTithiMatch(p,c,()=>'वैशाख')?.number,15);
  const noMonth=criteria({paksha:'Shukla',tithi:'१५',tithiBasis:'sunriseDay'});
  const incomplete=findFinderTithiMatch(p,noMonth);
  assert.throws(()=>toFinderResult(p,'2026-11-21',noMonth,incomplete),/चन्द्र मास सत्यापित नहीं/);
});
test('R1/R2: Sunrise recurrence remains labeled a vriddhi rather than a kshaya',()=>{
  const p=panchang({tithi:{number:14,hindiName:'चतुर्दशी',paksha:'Shukla',pakshaHindi:'शुक्ल',isVriddhi:true,isKshaya:false}});
  const c=criteria({paksha:'Shukla',tithi:'१४'});
  const match=findFinderTithiMatch(p,c);
  const result=toFinderResult(p,'2026-11-21',c,match);
  assert.equal(result.isVriddhiTithi,true);
  assert.equal(result.isKshayaTithi,false);
});
test('R3/R4: Sankranti ingress is local civil date, never an unverified punya-kala label',()=>{
  const p=panchang();
  assert.equal(getSankrantiIngressOnLocalDate(p,'2026-11-21'),null);
  const ingress=getSankrantiIngressOnLocalDate(p,'2026-11-22');
  assert.equal(ingress.name,'वृश्चिक संक्रान्ति');
  assert.equal(ingress.utcMs,Date.UTC(2026,10,21,22));
  assert.equal(toFinderResult(p,'2026-11-21',criteria()).sankranti,null);
  assert.equal(toFinderResult(p,'2026-11-22',criteria()).sankranti,'वृश्चिक संक्रान्ति');
});
test('R4/R5: Gregorian and IANA-zone local days remain distinct around midnight',()=>{
  const p=panchang({astronomicalTimestamps:{...panchang().astronomicalTimestamps,timezoneId:'America/Los_Angeles'}});
  assert.equal(getSankrantiIngressOnLocalDate(p,'2026-11-21')?.name,'वृश्चिक संक्रान्ति');
  assert.equal(getSankrantiIngressOnLocalDate(p,'2026-11-22'),null);
  const c=criteria({vikramSamvat:'२०८२',vikramTradition:'GujaratiKartikadi',paksha:'Shukla',tithi:'१४'});
  assert.ok(matchesFinderCriteria(p,c));
  assert.equal(resolveFinderWindow(criteria({yearFrom:'२०२६',yearTo:'२०२७',tithi:'१'}),2026).totalDays,730);
});
test('R6: Without observed actual sunset, sunset-based regional solar dates are unavailable',()=>{
  const p=panchang({astronomicalTimestamps:{...panchang().astronomicalTimestamps,sunsetObserved:false}});
  assert.throws(()=>toFinderResult(p,'2026-11-21',criteria()),/वास्तविक सूर्यास्त उपलब्ध नहीं/);
  assert.doesNotThrow(()=>toFinderResult(p,'2026-11-21',criteria({solarConvention:'OdiaSunrise'})));
});
test('R6: Missing observed next sunrise or invalid tithi boundary fails closed for intraday mode',()=>{
  const c=criteria({paksha:'Shukla',tithi:'१५',tithiBasis:'sunriseDay'});
  const p=panchang();
  assert.equal(getTithiOccurrences(panchang({astronomicalTimestamps:{...p.astronomicalTimestamps,nextSunriseObserved:false}}),c).length,0);
  assert.equal(getTithiOccurrences(panchang({astronomicalTimestamps:{...p.astronomicalTimestamps,tithiEndMs:NaN}}),c).length,0);
});
test('R6: Expensive lunar-month evaluation occurs only for matching intraday tithi',()=>{
  let calls=0;
  const monthAt=()=>{calls++;return 'वैशाख'};
  const p=panchang();
  assert.equal(findFinderTithiMatch(p,criteria({tithiBasis:'sunriseDay',tithi:'७'}),monthAt),null);
  assert.equal(calls,0);
  assert.equal(findFinderTithiMatch(p,criteria({tithiBasis:'sunriseDay',tithi:'१५',paksha:'Shukla'}),monthAt)?.number,15);
  assert.equal(calls,1);
});
test('R7/R8/R9: Offline worker, navigation guard and no unrelated app module dependencies',()=>{
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  const view=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  const wrapper=readFileSync('src/components/DailyPanchangView.tsx','utf8');
  assert.match(worker,/new Intl\.DateTimeFormat\('en-US', \{ timeZone: request\.timezoneId \}\)/);
  assert.match(worker,/Math\.abs\(request\.latitude\) > 90/);
  assert.match(worker,/calculateLunarMonthDetails\(new Date\(utcMs\)\)/);
  assert.match(view,/finder-tithi-basis/);
  assert.match(wrapper,/if \(isFinderOpen\)[\s\S]*?e\.preventDefault\(\)/);
  assert.doesNotMatch(worker,/\bfetch\(|dashaEngine|KundliManager|pdfGenerator/);
  assert.match(readFileSync('scripts/build-offline-manifest.mjs','utf8'),/const files = \(await filesAt\('dist'\)\)/);
});
