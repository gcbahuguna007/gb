import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {resolveVerifiedIshtakala, isEventOnLocalCivilDate} from '../engine/phase375SunriseIshtakala.mjs';

const {cases,reference,disclaimer} = JSON.parse(readFileSync(
  new URL('./fixtures/phase377SwissHinduSunriseReferences.json',import.meta.url),'utf8'
));

for (const entry of cases){
  test(`Phase377 independently computed Hindu sunrise & Ishtakala: ${entry.cityHindi} ${entry.localDate} ${entry.beforeHinduSunrise?'before':'after'}`,()=>{
    assert.ok(entry.hinduSunriseUtcMs>entry.visibleSunriseUtcMs);
    assert.ok(entry.hinduMinusVisibleSeconds>180);
    const [year,month,day]=entry.localDate.split('-').map(Number);
    assert.equal(isEventOnLocalCivilDate(entry.hinduSunriseUtcMs,year,month,day,entry.timezoneId,NaN),true);
    const result=resolveVerifiedIshtakala({
      birthUtcMs:entry.birthUtcMs,
      sunriseUtcMs:entry.hinduSunriseUtcMs,
      previousSunriseUtcMs:entry.previousHinduSunriseUtcMs,
      sunriseObserved:true,
      previousSunriseObserved:true
    });
    assert.equal(result.verified,true);
    assert.equal(result.beforeSunrise,entry.beforeHinduSunrise);
    assert.equal(result.referenceSunriseUtcMs,entry.expectedReferenceHinduSunriseUtcMs);
    assert.equal(result.elapsedMs,entry.expectedElapsedMs);
    assert.deepEqual([result.ghati,result.pala,result.vipala],
      [entry.expectedGhati,entry.expectedPala,entry.expectedVipala]);
  });
}

test('Phase377 independent Swiss reference covers 12 dates x 2 birth-times, including DST',()=>{
  assert.equal(cases.length,24);
  assert.match(reference,/SE_BIT_HINDU_RISING/);
  assert.match(disclaimer,/NOT an Astronomy Engine runtime validation/);
  assert.ok(cases.some(c=>c.timezoneId==='Australia/Sydney'));
  assert.ok(cases.some(c=>c.timezoneId==='Asia/Kathmandu'));
  assert.ok(cases.some(c=>c.timezoneId==='Europe/London'));
  assert.ok(cases.some(c=>c.beforeHinduSunrise));
  assert.ok(cases.some(c=>!c.beforeHinduSunrise));
});

test('Phase377 boundary: after visible upper limb but before classical solar centre remains PREVIOUS Hindu day',()=>{
  const entry=cases.find(c=>c.cityHindi==='दिल्ली'&&c.localDate==='2026-11-16');
  assert.ok(entry);
  const birthUtcMs=entry.visibleSunriseUtcMs+30000;
  assert.ok(birthUtcMs<entry.hinduSunriseUtcMs);
  const result=resolveVerifiedIshtakala({birthUtcMs,sunriseUtcMs:entry.hinduSunriseUtcMs,
    previousSunriseUtcMs:entry.previousHinduSunriseUtcMs,sunriseObserved:true,previousSunriseObserved:true});
  assert.equal(result.verified,true);
  assert.equal(result.beforeSunrise,true);
  assert.equal(result.referenceSunriseUtcMs,entry.previousHinduSunriseUtcMs);
  const atSunrise=resolveVerifiedIshtakala({birthUtcMs:entry.hinduSunriseUtcMs,
    sunriseUtcMs:entry.hinduSunriseUtcMs,previousSunriseUtcMs:entry.previousHinduSunriseUtcMs,
    sunriseObserved:true,previousSunriseObserved:true});
  assert.equal(atSunrise.beforeSunrise,false);
  assert.deepEqual([atSunrise.ghati,atSunrise.pala,atSunrise.vipala],[0,0,0]);
});

test('Phase377 app source keeps visible and Hindu sunrise as separate events; birth Ishtakala consumes only Hindu times',()=>{
  const a=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
  const k=readFileSync(new URL('../engine/kundliPanchangVivaranEngine.ts',import.meta.url),'utf8');
  assert.match(a,/const sunriseCandidate = Astronomy\.SearchRiseSet\(Astronomy\.Body\.Sun, observer, 1, t0, 1\.2\);/);
  assert.match(a,/const hinduSunriseCandidate = Astronomy\.SearchAltitude\([\s\S]*?Astronomy\.Body\.Sun, observer, 1, t0, 1\.2, 0/);
  assert.match(a,/hinduSunriseMs: hinduSunriseEvent \? hinduSunriseEvent\.date\.getTime\(\) : null/);
  assert.match(a,/hinduSunriseObserved: Boolean\(hinduSunriseEvent\)/);
  assert.match(a,/const isBeforeSunrise = \(dateInput instanceof Date\) && Boolean\([\s\S]*?hinduSunriseEvent && dateInput\.getTime\(\) < hinduSunriseEvent\.date\.getTime\(\)/);
  assert.match(k,/resolveVerifiedIshtakala\(\{[\s\S]*?sunriseUtcMs: ts\?\.hinduSunriseMs,[\s\S]*?previousSunriseUtcMs: ts\?\.previousHinduSunriseMs/);
  assert.match(k,/sunriseObserved: ts\?\.hinduSunriseObserved,[\s\S]*?previousSunriseObserved: ts\?\.previousHinduSunriseObserved/);
  assert.doesNotMatch(k,/sunriseUtcMs: ts\?\.sunriseMs,/);
});

test('Phase377 no classical sunrise observation => no verified Ishtakala and no fabricated Hindu Vara',()=>{
  const result=resolveVerifiedIshtakala({birthUtcMs:Date.now(),sunriseUtcMs:null,
    previousSunriseUtcMs:null,sunriseObserved:false,previousSunriseObserved:false});
  assert.equal(result.verified,false);
  assert.equal(result.ghati,null);
});


test('Phase377 production Hindu weekday branch uses classical sunrise, not visible upper limb, inside the 4-minute gap',()=>{
  const a=readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
  const from=a.indexOf('  const civilDayOfWeek = new Date(Date.UTC(targetYear');
  const to=a.indexOf('  // 3. Nakshatra',from);
  assert.ok(from>=0 && to>from);
  const weekdays=['रविवार','सोमवार','मंगलवार','बुधवार','गुरुवार','शुक्रवार','शनिवार'];
  const visible=Date.parse('2026-11-16T00:30:00Z');
  const hindu=visible+4*60_000;
  const evalBirth=ms=>vm.runInNewContext(a.slice(from,to)+
    '\n({weekday:VARA_NAMES[hinduDayOfWeek].hindiName,before:isBeforeSunrise})',{
      Date,targetYear:2026,targetMonth:11,targetDay:16,dateInput:new Date(ms),
      sunriseEvent:{date:new Date(visible)},hinduSunriseEvent:{date:new Date(hindu)}
    });
  assert.deepEqual({...evalBirth(visible+60000)}, {weekday:'रविवार',before:true});
  assert.deepEqual({...evalBirth(hindu)}, {weekday:'सोमवार',before:false});
  assert.equal(weekdays[new Date(hindu).getUTCDay()],'सोमवार');
});
