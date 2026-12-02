import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {
  calculateClassicalBhavaDigBala as bala,
  getBhavaDigReference,
  BHAVA_DIG_METHOD
} from '../engine/shadbalaBhavaDigAudit.mjs';
const src=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'../engine/shadbalaEngine.ts'),'utf8');
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ≠ ${b}`);
const cusps=lagna=>({lagna,fourth:(lagna+90)%360,seventh:(lagna+180)%360,tenth:(lagna+270)%360});
const at=(signLon,lagna)=>bala(signLon,cusps(lagna));

test('Phase300 BPHS 27.26-28 four reference sign groups and 15° split boundaries',()=>{
  for(const [lon,key] of [
    [0,'fourth'],[15,'fourth'],[30,'fourth'],[60,'seventh'],[90,'lagna'],
    [150,'seventh'],[180,'seventh'],[210,'lagna'],[300,'seventh'],
    [240,'seventh'],[254.999999,'seventh'],[255,'fourth'],[269.99,'fourth'],
    [270,'fourth'],[284.999999,'fourth'],[285,'tenth'],[299.99,'tenth'],
    [330,'tenth'],[359.999,'tenth']]) assert.equal(getBhavaDigReference(lon),key,`lon=${lon}`);
  assert.match(BHAVA_DIG_METHOD,/BPHS-27.26-28/);
});

test('Phase300 natural/peak/half strengths exactly 0, 30, 60 (no artificial baseline)',()=>{
  // The 7th is the subtracting point for Gemini, while the 1st is strongest.
  approx(at(75,75).virupas,60);
  approx(at(75,255).virupas,0);
  approx(at(75,165).virupas,30);
  // Cancer and Scorpio are BOTH referenced from Lagna, not cusp 10 / cusp 7.
  approx(at(105,285).virupas,60);
  approx(at(105,105).virupas,0);
  approx(at(225,45).virupas,60);
  approx(at(225,225).virupas,0);
  // Aries: fourth reference; Pisces and late Capricorn: tenth reference.
  approx(at(15,105).virupas,60);
  approx(at(15,285).virupas,0);
  approx(at(340,250).virupas,60);
  approx(at(295,205).virupas,60);
});

test('Phase300 uses actual unequal house cusps rather than ascendant ±90° approximation',()=>{
  const actual={lagna:110,fourth:196,seventh:298,tenth:16};
  const aquarius=bala(315,actual);
  // Aquarius uses seventh reference; 315° - 298° = 17° / 3.
  assert.equal(aquarius.reference,'seventh');
  approx(aquarius.virupas,Number((17/3).toFixed(2)));
  const equalAssumption=bala(315,cusps(110));
  assert.notEqual(aquarius.virupas,equalAssumption.virupas);
  assert.equal(aquarius.referenceLongitude,298);
});

test('Phase300 geometry is circular and bounded for all signs and degrees',()=>{
  const cardinal={lagna:350,fourth:82,seventh:171,tenth:260};
  for(let longitude=0;longitude<360;longitude+=0.25){
    const base=bala(longitude,cardinal);
    assert.ok(base.virupas>=0 && base.virupas<=60 && Number.isFinite(base.virupas));
    assert.deepEqual(bala(longitude+360,cardinal),base);
  }
});

test('Phase300 rejects incomplete or non-finite reference cusps',()=>{
  for(const value of [NaN,Infinity,-Infinity])assert.throws(()=>bala(value,cusps(0)),RangeError);
  assert.throws(()=>bala(125,{lagna:0,seventh:180,tenth:270}),RangeError);
  assert.throws(()=>bala(125,{lagna:0,fourth:NaN,seventh:180,tenth:270}),RangeError);
});

test('Phase300 real Bhava Bala code uses measured D1 cardinal cusps',()=>{
  assert.match(src,/calculateClassicalBhavaDigBala\(h\.longitude, \{/);
  assert.match(src,/fourth: houses\[3\]\.longitude/);
  assert.match(src,/seventh: houses\[6\]\.longitude/);
  assert.match(src,/tenth: houses\[9\]\.longitude/);
  assert.match(src,/bhavaDigReference: digEvidence\.reference/);
  assert.doesNotMatch(src,/30 \+ rawArcVirupas/);
});

test('Phase300 complete Bhava Bala still preserves 12 totals and measured D1 source',()=>{
  assert.match(src,/houses\.length !== 12/);
  assert.match(src,/const totalVirupas = Number\(\(bhavaAdhipatiBala \+ bhavaDigBala \+ bhavaDrishtiBala\)\.toFixed\(2\)\)/);
});
