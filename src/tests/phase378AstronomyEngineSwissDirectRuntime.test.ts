/**
 * Phase378 HARD GATE — REQUIRES `npm ci` (astronomy-engine 2.1.19).
 *
 * Direct Astronomy Engine vs independently generated Swiss/Moshier solar
 * event references. This is a runtime test, NOT a source-only fixture check.
 * Do not report PASS until this file has actually been run with dependencies.
 * Scope: solar events ONLY. Birth Moon, dasha balance, and dates are covered in
 * separate future phases, not in this test.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as Astronomy from 'astronomy-engine';
import {resolveLocalCivilDayStartUtc} from '../engine/phase376LocalDayAndElevation.mjs';
import {adjacentCivilDate,isEventOnLocalCivilDate} from '../engine/phase375SunriseIshtakala.mjs';

type Reference = {
  cityHindi:string; localDate:string; timezoneId:string; latitude:number; longitude:number;
  visibleSunriseUtcMs:number; hinduSunriseUtcMs:number; previousHinduSunriseUtcMs:number;
};
const {cases,reference,disclaimer} = JSON.parse(readFileSync(
  new URL('./fixtures/phase377SwissHinduSunriseReferences.json',import.meta.url),'utf8'
)) as {cases:Reference[];reference:string;disclaimer:string};
assert.match(reference,/SE_BIT_HINDU_RISING/);
assert.match(disclaimer,/NOT an Astronomy Engine runtime validation/);

for (const [i,entry] of cases.entries()) {
  if (i%2) continue; // 12 distinct location/date comparisons
  test(`Phase378 DIRECT Astronomy Engine vs Swiss sunrise: ${entry.cityHindi} ${entry.localDate}`,()=>{
    const [year,month,day]=entry.localDate.split('-').map(Number);
    const startMs=resolveLocalCivilDayStartUtc(year,month,day,entry.timezoneId);
    const t0=new Astronomy.AstroTime(new Date(startMs));
    const observer=new Astronomy.Observer(entry.latitude,entry.longitude,0);
    // Visual upper-limb event with atmosphere; independent Swiss baseline.
    const visual=Astronomy.SearchRiseSet(Astronomy.Body.Sun,observer,1,t0,1.2);
    // Solar centre, horizon zero, no refraction. Astronomy Engine is topocentric,
    // Swiss SE_BIT_HINDU_RISING uses geocentric centre: small residual expected.
    const hindu=Astronomy.SearchAltitude(Astronomy.Body.Sun,observer,1,t0,1.2,0);
    assert.ok(visual && hindu,'Expected both solar crossings at this location/date');
    assert.equal(isEventOnLocalCivilDate(hindu.date.getTime(),year,month,day,entry.timezoneId,NaN),true);
    const visualDiff=Math.abs(visual.date.getTime()-entry.visibleSunriseUtcMs);
    const hinduDiff=Math.abs(hindu.date.getTime()-entry.hinduSunriseUtcMs);
    // Cross-ephemeris engineering thresholds, not exact agreement claims.
    assert.ok(visualDiff<=180_000,`Visual sunrise error ${visualDiff/1000}s exceeds 180s`);
    assert.ok(hinduDiff<=90_000,`Hindu solar-centre sunrise error ${hinduDiff/1000}s exceeds 90s`);
    assert.ok(hindu.date.getTime()>visual.date.getTime(),
      'Hindu solar-centre sunrise should follow visual upper-limb sunrise');
    const previousDay=adjacentCivilDate(year,month,day,-1);
    const prevMidnight=resolveLocalCivilDayStartUtc(
      previousDay.year,previousDay.month,previousDay.day,entry.timezoneId
    );
    const previous=Astronomy.SearchAltitude(Astronomy.Body.Sun,observer,1,
      new Astronomy.AstroTime(new Date(prevMidnight)),1.2,0);
    assert.ok(previous,'Expected previous solar centre crossing');
    assert.equal(isEventOnLocalCivilDate(previous.date.getTime(),
      previousDay.year,previousDay.month,previousDay.day,entry.timezoneId,NaN),true);
    const previousDiff=Math.abs(previous.date.getTime()-entry.previousHinduSunriseUtcMs);
    assert.ok(previousDiff<=90_000,`Previous Hindu sunrise error ${previousDiff/1000}s exceeds 90s`);
  });
}
