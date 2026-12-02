import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateKundliMatching, calculateKundliMatchingFromProfiles,
  getExactLongitudeSector, moonNavamshaSignIndex,
  getRepresentativeMoonLongitudeForNakshatraPada,
  validateMatchingScoreIntegrity, MATCHING_SCORE_CONVENTION
} from '../engine/matchmakingEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const step = 360 / 108;
const mid = (padaIndex: number) => (padaIndex + 0.5) * step;

test('298: each of 108 exact pada edges maps to the new pada and matching-derived Nadi charan', () => {
  for (let i=0;i<108;i++) {
    const lon=i*step;
    assert.equal(getExactLongitudeSector(lon,108),i);
    assert.equal(moonNavamshaSignIndex(lon),i%12);
    const result=calculateKundliMatching(lon,mid(0));
    assert.ok(result.gunas[7].groomValue.includes(`चरण ${i%4+1}`));
  }
});

test('298: 11,664 moon-pada pair results preserve every koota, exact half-mark and no invented Manglik', () => {
  let pairs=0;
  for(let a=0;a<108;a++)for(let b=0;b<108;b++) {
    const result=calculateKundliMatching(mid(a),mid(b));
    validateMatchingScoreIntegrity(result);
    assert.equal(result.scoreConvention,MATCHING_SCORE_CONVENTION);
    assert.equal(result.groomManglik.isEvaluated,false);
    assert.equal(result.brideManglik.isEvaluated,false);
    assert.equal(result.manglikMatchStatus,'Not Evaluated');
    pairs++;
  }
  assert.equal(pairs,11664);
});

test('298: full Mars and Lagna given means actual Manglik evaluation; partial input throws', () => {
  assert.throws(()=>calculateKundliMatching(1,5,0,30),RangeError);
  assert.throws(()=>calculateKundliMatching(1,5,0,30,12,35),RangeError);
  const result=calculateKundliMatching(mid(0),mid(4),0,20,0,50);
  validateMatchingScoreIntegrity(result);
  assert.equal(result.groomManglik.isEvaluated,true);
  assert.equal(result.brideManglik.isEvaluated,true);
  assert.notEqual(result.manglikMatchStatus,'Not Evaluated');
});

test('298: profile API refuses coordinates, timezone and birth details that would fabricate matching', () => {
  const valid={name:'वर',birthDate:'2001-01-01',birthTime:'12:00',city:OFFLINE_CITIES[0]};
  assert.throws(()=>calculateKundliMatchingFromProfiles({...valid,name:''},valid),RangeError);
  assert.throws(()=>calculateKundliMatchingFromProfiles({...valid,latitude:99},valid),RangeError);
  assert.throws(()=>calculateKundliMatchingFromProfiles({...valid,longitude:200},valid),RangeError);
  assert.throws(()=>calculateKundliMatchingFromProfiles({...valid,birthDate:'2001-02-30'},valid),RangeError);
  assert.throws(()=>calculateKundliMatchingFromProfiles({...valid,timezoneId:'Invalid/Zone'},valid),RangeError);
});

test('298: invalid Nakshatra/Pada midpoint rejected rather than silently clamped', () => {
  for(const [nak,pada] of [[-1,1],[27,1],[0,0],[26,5],[0,1.5]] as const) {
    assert.throws(()=>getRepresentativeMoonLongitudeForNakshatraPada(nak,pada),RangeError);
  }
});
