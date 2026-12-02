/**
 * Phase378: executable checks of the REAL source statements that wire
 * visual and Hindu solar events. No astronomical-event values are fabricated
 * in production: test fixtures below are isolated source-wiring mocks.
 *
 * This does NOT establish Astronomy Engine ephemeris accuracy vs Swiss.
 * Separate true cross-engine tests remain in phase375/376/377 *.test.ts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {adjacentCivilDate, isEventOnLocalCivilDate} from '../engine/phase375SunriseIshtakala.mjs';

const source = readFileSync(new URL('../engine/astronomy.ts',import.meta.url),'utf8');
const references = JSON.parse(readFileSync(new URL('./fixtures/phase377SwissHinduSunriseReferences.json',import.meta.url),'utf8')).cases;
const declaration = name => [...source.matchAll(new RegExp(`\\bconst\\s+${name}\\s*=`, 'g'))].map(m=>m.index);
const varOne = name => {
  const items = declaration(name);
  assert.equal(items.length,1,`${name} must be initialized exactly once`);
  return items[0];
};

// All statements are from the real source. This block is deliberately limited
// to event-wiring, with synthetic astronomical events supplied as inputs.
const wiringStart = varOne('sunriseEvent');
const wiringEnd = varOne('solarNoonEvent');
const realWiringCode = source.slice(wiringStart,wiringEnd);
assert.ok(realWiringCode.includes('SearchAltitude'));

const emulate = (reference, current, preceding) => {
  const [year,month,day] = reference.localDate.split('-').map(Number);
  const asEvent = timestamp => timestamp === null ? null : {date:new Date(timestamp)};
  const astronomy = {
    Body:{Sun:'Sun'},
    AstroTime:class {constructor(date){this.date=date;}},
    SearchAltitude:(body,observer,direction,start,limitDays,altitude) => {
      assert.equal(body,'Sun');
      assert.equal(direction,1);
      assert.equal(altitude,0);
      assert.ok(limitDays>0 || limitDays<0);
      return asEvent(limitDays>0 ? current : preceding);
    }
  };
  const context = {
    Astronomy:astronomy, observer:{},t0:{},
    sunriseCandidate:asEvent(reference.visibleSunriseUtcMs),
    sunsetCandidate:asEvent(reference.visibleSunriseUtcMs+6*3_600_000),
    onRequestedDay:ms=>isEventOnLocalCivilDate(ms,year,month,day,reference.timezoneId,NaN),
    adjacentCivilDate,isEventOnLocalCivilDate,
    targetYear:year,targetMonth:month,targetDay:day,
    timezoneId:reference.timezoneId,effectiveTzOffset:NaN,
    localMidnightUtcMs:reference.hinduSunriseUtcMs-6*3_600_000,
    Date
  };
  return vm.runInNewContext(`(() => {${realWiringCode}\nreturn {
    visibleSunriseMs: sunriseEvent?.date.getTime() ?? null,
    hinduSunriseMs: hinduSunriseEvent?.date.getTime() ?? null,
    previousHinduSunriseMs: hinduPrevSunriseEvent?.date.getTime() ?? null,
    sunriseObserved: Boolean(sunriseEvent),
    hinduSunriseObserved: Boolean(hinduSunriseEvent),
    previousHinduSunriseObserved: Boolean(hinduPrevSunriseEvent)
  };})()`,context,{timeout:1500});
};

test('Phase378 production source: Hindu sunrise event is initialized before first use',()=>{
  const candidate=varOne('hinduSunriseCandidate');
  const event=varOne('hinduSunriseEvent');
  const predecessor=varOne('hinduPreviousCandidate');
  assert.ok(candidate<event,
    'ReferenceError: hinduSunriseCandidate accessed before const initialization');
  assert.ok(event<predecessor);
  assert.match(source.slice(candidate),/^const hinduSunriseCandidate = Astronomy\.SearchAltitude\(/);
  assert.equal(declaration('sunriseEvent').length,1);
});

for (const [index,reference] of references.entries()) {
  if (index%2!==0) continue; // one unique geographic/calendar instance per city
  test(`Phase378 real production solar-event wiring: ${reference.cityHindi} ${reference.localDate}`,()=>{
    const result=emulate(reference,reference.hinduSunriseUtcMs,reference.previousHinduSunriseUtcMs);
    assert.equal(result.visibleSunriseMs,reference.visibleSunriseUtcMs);
    assert.equal(result.hinduSunriseMs,reference.hinduSunriseUtcMs);
    assert.equal(result.previousHinduSunriseMs,reference.previousHinduSunriseUtcMs);
    assert.equal(result.sunriseObserved,true);
    assert.equal(result.hinduSunriseObserved,true);
    assert.equal(result.previousHinduSunriseObserved,true);
  });
}

test('Phase378 missing solar-centre event is not treated as observed',()=>{
  const reference=references[0];
  const result=emulate(reference,null,reference.previousHinduSunriseUtcMs);
  assert.equal(result.hinduSunriseMs,null);
  assert.equal(result.hinduSunriseObserved,false);
  assert.equal(result.previousHinduSunriseObserved,true);
  assert.equal(result.sunriseObserved,true);
});

test('Phase378 out-of-date solar crossing is rejected, not assigned to local civil date',()=>{
  const reference=references[0];
  const result=emulate(reference,reference.hinduSunriseUtcMs+86_400_000,reference.previousHinduSunriseUtcMs);
  assert.equal(result.hinduSunriseMs,null);
  assert.equal(result.hinduSunriseObserved,false);
  assert.equal(result.previousHinduSunriseMs,reference.previousHinduSunriseUtcMs);
});

test('Phase378 mismatched prior-day solar crossing is not accepted',()=>{
  const reference=references[0];
  const result=emulate(reference,reference.hinduSunriseUtcMs,reference.hinduSunriseUtcMs);
  assert.equal(result.hinduSunriseMs,reference.hinduSunriseUtcMs);
  assert.equal(result.previousHinduSunriseMs,null);
  assert.equal(result.previousHinduSunriseObserved,false);
});
