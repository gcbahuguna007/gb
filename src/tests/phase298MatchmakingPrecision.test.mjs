import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  getExactLongitudeSector, validateMatchingScoreIntegrity,
  MATCHING_SCORE_CONVENTION
} from '../engine/matchmakingScoringAudit.mjs';

const cwd = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = (f) => readFileSync(resolve(cwd, f),'utf8');
const padaStep = 360 / 108;
const nakStep = 360 / 27;

test('Phase298: all 108 exact pada boundaries belong to the next pada, including wrap', () => {
  for (let k = 0; k < 108; k++) {
    const angle = k * padaStep;
    assert.equal(getExactLongitudeSector(angle,108),k,`boundary ${k} (${angle}°)`);
    assert.equal(getExactLongitudeSector(angle+360,108),k,`wrapped boundary ${k}`);
  }
  assert.equal(getExactLongitudeSector(360,108),0);
  assert.equal(getExactLongitudeSector(-360,108),0);
  assert.equal(getExactLongitudeSector(-padaStep,108),107);
});

test('Phase298: 27 nakshatra boundaries, plus just-before/just-after positions', () => {
  for(let k=0;k<27;k++){
    const angle=k*nakStep;
    assert.equal(getExactLongitudeSector(angle,27),k);
    const before=angle-1e-7;
    const after=angle+1e-7;
    assert.equal(getExactLongitudeSector(before,27),(k+26)%27);
    assert.equal(getExactLongitudeSector(after,27),k);
  }
});

test('Phase298: no invalid angle or subdivision silently maps to a birth star',()=>{
  for(const angle of [NaN,Infinity,-Infinity]) {
    assert.throws(()=>getExactLongitudeSector(angle,108),RangeError);
  }
  assert.throws(()=>getExactLongitudeSector(10,99),RangeError);
});

function validResult() {
  const names = ['Varna','Vashya','Tara','Yoni','Graha Maitri','Gana','Bhakoot','Nadi'];
  const maxima = [1,2,3,4,5,6,7,8];
  const scores = [1,1,1.5,2,4,5,7,8];
  const total=scores.reduce((a,b)=>a+b,0);
  return {
    scoreConvention:MATCHING_SCORE_CONVENTION,
    gunas:scores.map((obtainedPoints,i)=>({name:names[i],maxPoints:maxima[i],obtainedPoints,effectivePoints:obtainedPoints})),
    totalPointsObtained:total,effectivePointsWithParihara:total,pariharaPointsAdded:0,
    maxPossiblePoints:36, percentageScore:Math.round(total/36*100)
  };
}

test('Phase298: valid eight-koota half-point sum and percentage accepted',()=>{
  assert.doesNotThrow(()=>validateMatchingScoreIntegrity(validResult()));
});

test('Phase298: altered total, inflated parihara, stale edition, invalid half scores rejected',()=>{
  for(const modify of [
    x=>x.totalPointsObtained++,
    x=>x.gunas[2].obtainedPoints=1.25,
    x=>x.gunas[7].effectivePoints=8.5,
    x=>x.pariharaPointsAdded=1,
    x=>x.scoreConvention='another-edition',
    x=>x.gunas[7].maxPoints=7,
    x=>x.gunas[5].obtainedPoints=Infinity,
    x=>x.percentageScore=0
  ]) {
    const x=validResult();modify(x);
    assert.throws(()=>validateMatchingScoreIntegrity(x),RangeError);
  }
});

test('Phase298: Moon-only score must explicitly remain NOT evaluated for Manglik',()=>{
  const engine=source('engine/matchmakingEngine.ts');
  assert.match(engine,/manglikMatchStatus.*'Not Evaluated'/);
  assert.match(engine,/function unevaluatedManglik/);
  assert.match(engine,/manglikEvaluated = chartInputs\.every/);
  assert.match(engine,/groomLagnaIdx\?: number/);
  assert.match(engine,/scoreConvention: MATCHING_SCORE_CONVENTION/);
});

test('Phase298: the scoring rule is shared by Kundli chart and daily Panchang',()=>{
  const astronomy=source('engine/astronomy.ts');
  assert.match(astronomy,/getExactLongitudeSector\(p\.long, 108\)/);
  assert.match(astronomy,/getExactLongitudeSector\(moon\.longitude, 108\)/);
  assert.match(astronomy,/getExactLongitudeSector\(moon\.longitude, 27\)/);
  assert.doesNotMatch(astronomy,/nakPada = Math\.floor\(\(p\.long %/);
});

test('Phase298: PDF must reject a stale or corrupted score and state convention',()=>{
  const pdf=source('engine/matchmakingPdfReport.ts');
  const ui=source('components/KundliMatchmakingView.tsx');
  assert.match(pdf,/validateMatchingScoreIntegrity\(matching\)/);
  assert.match(pdf,/MATCHING_SCORE_CONVENTION_HINDI/);
  assert.doesNotMatch(ui,/data-testid="matching-score-method"/); // Phase431 compact score UI
});

test('Phase298: profile-based matching validates actual birth inputs and does not silently substitute a city or moon',()=>{
  const engine=source('engine/matchmakingEngine.ts');
  assert.match(engine,/validateKundliBirthFacts\(profile\.birthDate, profile\.birthTime\)/);
  assert.match(engine,/latitude < -90 \|\| latitude > 90/);
  assert.match(engine,/longitude < -180 \|\| longitude > 180/);
  assert.match(engine,/timeZone: timezoneId/);
  assert.match(engine,/if \(!moon \|\| !mars/);
  const ui=source('components/KundliMatchmakingView.tsx');
  assert.match(ui,/if \(!gManglik\.isEvaluated \|\| !bManglik\.isEvaluated\)/);
  const pdf=source('engine/matchmakingPdfReport.ts');
  assert.match(pdf,/if \(!matching\.groomManglik\.isEvaluated \|\| !matching\.brideManglik\.isEvaluated\)/);
});
