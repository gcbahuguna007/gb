/** Phase399 integration: requires installed astronomy-engine; not run in offline source-only tests. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {calculateVedicPlanets} from '../engine/astronomy.ts';
import {calculateShadbala} from '../engine/shadbalaEngine.ts';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const ref=JSON.parse(readFileSync(resolve(root,'validation/phase399SwissAyanaReference.json'),'utf8'));

test('Phase399: real app Moon/Sun/five grahas declinations vs 14 independent Swiss reference values',()=>{
 for(const utc of ['2000-01-01T12:00:00Z','2026-04-01T12:00:00Z']){
  const birth=new Date(utc);
  const chart=calculateVedicPlanets(birth,28.6139,77.209,'Lahiri');
  const results=calculateShadbala(chart.planets,chart.houses,birth,
   undefined,undefined,chart.ayanamsha,{latitude:28.6139,longitude:77.209,timezoneOffsetHours:5.5});
  assert.equal(results.length,7);
  for(const item of results){
   const sw=ref.fixtures.find((f:any)=>f.utc===utc&&f.planetId===item.planetId)!;
   assert.ok(sw,`${utc} ${item.planetId}: Swiss reference absent`);
   const k=item.kalaBreakdown;
   assert.equal(k.ayanaAyanamshaSource,'CHART_SELECTED');
   assert.ok(Math.abs(k.ayanaDeclinationDegrees!-sw.swissDeclinationDegrees)<0.25,
    `${utc} ${item.planetId}: app ${k.ayanaDeclinationDegrees}, Swiss ${sw.swissDeclinationDegrees}`);
   assert.ok(Math.abs(k.ayanaEclipticLatitudeDegrees!-sw.eclipticLatitude)<0.25,
    `${utc} ${item.planetId}: app latitude differs from Swiss`);
   assert.ok(Number.isFinite(k.ayanaBala));
   assert.equal(item.calculationStatus,'REVIEW_REQUIRED');
  }
 }
});
