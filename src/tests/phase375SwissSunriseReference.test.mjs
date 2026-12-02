import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {resolveVerifiedIshtakala, isEventOnLocalCivilDate} from '../engine/phase375SunriseIshtakala.mjs';

// These events were generated independently by Python Swiss Ephemeris/Moshier.
// They verify the sunrise REFERENCE SELECTION and GHATI-PALA-VIPALA logic.
// They are not an app-vs-Swiss astronomy-engine comparison (that requires npm).
const {cases} = JSON.parse(readFileSync(new URL('./fixtures/phase375SwissSunriseReferences.json', import.meta.url), 'utf8'));
for (const c of cases) {
  test(`Phase375 independent Swiss solar reference: ${c.cityHindi} ${c.localDate}, ${c.beforeSunrise?'before':'after'} sunrise`,()=>{
    const parts=c.localDate.split('-').map(Number);
    assert.equal(isEventOnLocalCivilDate(c.sunriseUtcMs,parts[0],parts[1],parts[2],c.timezoneId,NaN),true);
    const result=resolveVerifiedIshtakala({
      birthUtcMs:c.birthUtcMs,
      sunriseUtcMs:c.sunriseUtcMs,
      previousSunriseUtcMs:c.previousSunriseUtcMs,
      sunriseObserved:true,
      previousSunriseObserved:true
    });
    assert.equal(result.verified,true);
    assert.equal(result.beforeSunrise,c.beforeSunrise);
    assert.equal(result.elapsedMs,c.expectedElapsedMs);
    assert.equal(result.referenceSunriseUtcMs,c.beforeSunrise?c.previousSunriseUtcMs:c.sunriseUtcMs);
    assert.deepEqual([result.ghati,result.pala,result.vipala],[c.expectedGhati,c.expectedPala,c.expectedVipala]);
  });
}

test('Phase375 Swiss fixture contains the intended calendar, DST and fractional offset coverage',()=>{
  assert.equal(cases.length,24);
  assert.ok(cases.some(c=>c.timezoneId==='Asia/Kathmandu'));
  assert.ok(cases.some(c=>c.timezoneId==='America/New_York'));
  assert.ok(cases.some(c=>c.timezoneId==='Europe/London'));
  assert.ok(cases.some(c=>c.timezoneId==='Australia/Sydney'));
  assert.ok(cases.some(c=>c.beforeSunrise));
  assert.ok(cases.some(c=>!c.beforeSunrise));
});
