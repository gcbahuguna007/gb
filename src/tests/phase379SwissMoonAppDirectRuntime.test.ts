/**
 * Phase379 DIRECT, non-mocked app Astronomy Engine -> Swiss/Moshier Moon gate.
 * Run ONLY with npm-installed runtime and Node >=24.12, e.g.
 * node --import tsx --test src/tests/phase379SwissMoonAppDirectRuntime.test.ts
 *
 * Not part of source-only .mjs certification. Tolerance is an engineering
 * gate for comparing two DIFFERENT ephemerides, not a proof of exact parity.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateVedicPlanets, getSiderealMoonLongitude, type AyanamshaSystemChoice } from '../engine/astronomy.ts';
import { getExactLongitudeSector } from '../engine/matchmakingScoringAudit.mjs';

interface Reference {
  id: string; utc: string;
  sidereal: { mode: AyanamshaSystemChoice; swissSiderealMoonDeg: number }[];
}
const raw=JSON.parse(readFileSync(new URL('../../validation/phase379SwissApparentMoonReference.json',import.meta.url),'utf8')) as { cases: Reference[] };
const circularArcMin=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180)*60;

test('Phase379 DIRECT live Astronomy Engine Moon versus 48 independent Swiss/Moshier positions',()=>{
  assert.equal(raw.cases.length,12);
  let checked=0;
  for(const row of raw.cases){
    for(const ref of row.sidereal){
      const birth=new Date(row.utc);
      const chart=calculateVedicPlanets(birth,28.6139,77.209,ref.mode);
      const moon=chart.planets.find(x=>x.id==='moon');
      assert.ok(moon,`${row.id}/${ref.mode}: no natal Moon`);
      const viaPanchang=getSiderealMoonLongitude(birth,ref.mode);
      assert.ok(circularArcMin(moon.longitude,viaPanchang)<1e-8,`${row.id}/${ref.mode}: two Moon paths diverge`);
      const minutes=circularArcMin(moon.longitude,ref.swissSiderealMoonDeg);
      // 2 arcminutes is a cross-engine QA threshold, not a Swiss-equivalence claim.
      assert.ok(minutes <= 2,`${row.id}/${ref.mode}: Moon differs ${minutes.toFixed(6)} arcmin`);
      const refSector=getExactLongitudeSector(ref.swissSiderealMoonDeg,27);
      const actualSector=getExactLongitudeSector(moon.longitude,27);
      // Ephemerides may legitimately disagree inside the cross-engine error band at a cusp.
      const nearCuspMinutes=Math.min(ref.swissSiderealMoonDeg%(360/27),(360/27)-(ref.swissSiderealMoonDeg%(360/27)))*60;
      if(nearCuspMinutes>2) assert.equal(actualSector,refSector,`${row.id}/${ref.mode}`);
      checked++;
    }
  }
  assert.equal(checked,48);
});
