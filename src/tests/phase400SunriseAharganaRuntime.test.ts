/**
 * Phase400 REAL astronomy-engine integration; requires npm ci + Node 24.
 * Deliberately excluded from the dependency-free .mjs-only audit.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateVedicPlanets} from '../engine/astronomy.ts';
import {calculateKalaBala,resolveSavanaAhoratra} from '../engine/shadbalaEngine.ts';

const latitude=28.6139, longitude=77.209;
const timezoneOffsetHours=5.5;

function calculateAt(birthDate:Date){
  const chart=calculateVedicPlanets(birthDate,latitude,longitude,'Lahiri');
  const sun=chart.planets.find(p=>p.id.toLowerCase()==='sun');
  assert.ok(sun,'Natal Sun required');
  const {breakdown}=calculateKalaBala(sun,chart.planets,birthDate,{
    latitude,longitude,timezoneOffsetHours,ayanamsha:chart.ayanamsha
  });
  return breakdown;
}

test('400 real app: Savana Abda/Masa day flips at real Delhi sunrise, not at UTC midnight',()=>{
  const midDay=new Date('2026-11-17T12:00:00Z');
  const ahoratra=resolveSavanaAhoratra(midDay,undefined,undefined,latitude,longitude);
  const sunriseMs=ahoratra.sunriseUtc.getTime();
  const before=calculateAt(new Date(sunriseMs-60000));
  const after=calculateAt(new Date(sunriseMs+60000));
  assert.equal(after.aharganaDays, before.aharganaDays!+1);
  assert.equal(before.aharganaSunriseCivilDate,'2026-11-16');
  assert.equal(after.aharganaSunriseCivilDate,'2026-11-17');
  assert.ok(sunriseMs%86400000<4*3600000,'Delhi sunrise is early UTC');
  assert.equal(before.aharganaSourceStatus,'EPOCH_HISTORICAL_REVIEW_REQUIRED');
  assert.equal(after.aharganaTimezoneEvidence,'BIRTH_OFFSET_ASSUMED_AT_SUNRISE');
});

test('400 real app: UTC midnight cannot advance Ahargana before Delhi sunrise',()=>{
  const earlier=calculateAt(new Date('2026-11-16T23:59:00Z'));
  const later=calculateAt(new Date('2026-11-17T00:01:00Z'));
  assert.equal(earlier.aharganaDays,later.aharganaDays);
  assert.equal(earlier.varshaLordId,later.varshaLordId);
  assert.equal(earlier.masaLordId,later.masaLordId);
  assert.equal(earlier.dinaLordId,later.dinaLordId);
});
