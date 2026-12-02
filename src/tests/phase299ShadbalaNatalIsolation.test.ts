import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateParashariDrishti,calculateShadbala,calculateBhavaBala}
  from '../engine/shadbalaEngine.ts';
import type {PlanetPosition,HouseCusp} from '../engine/astronomy.ts';

const grahaIds=['sun','moon','mars','mercury','jupiter','venus','saturn'];
const planets=grahaIds.map((id,i)=>({
  id,name:id,hindiName:id,longitude:5+i*30,signIndex:i,house:i+1,
  latitude:0, // Synthetic explicitly supplied latitude; production must never infer 0°
  speed:0.3,isRetrograde:false,isTransitOverlay:false,dignity:'Neutral'
})) as PlanetPosition[];
const houses=Array.from({length:12},(_,i)=>({
  houseNumber:i+1,longitude:i*30+5,signIndex:i
})) as HouseCusp[];
const birth=new Date('2026-04-01T12:00:00Z');
const sunrise=new Date('2026-04-01T06:00:00Z');
const sunset=new Date('2026-04-01T18:00:00Z');
const options={latitude:28.6139,longitude:77.2090,timezoneOffsetHours:5.5};

test('Phase299: actual Shadbala engine excludes transits from all six bala components',()=>{
  const before=calculateShadbala(planets,houses,birth,sunrise,sunset,24,options);
  const overlays=[
    {...planets[0],longitude:290,signIndex:9,house:10,isTransitOverlay:true},
    {...planets[4],longitude:185,signIndex:6,house:7,isTransitOverlay:true}
  ];
  const after=calculateShadbala([...overlays,...planets],houses,birth,sunrise,sunset,24,options);
  assert.deepEqual(after,before);
  assert.deepEqual(
    calculateBhavaBala(houses,[...overlays,...planets],after),
    calculateBhavaBala(houses,planets,before)
  );
  assert.ok(before.every(p=>Number.isFinite(p.totalVirupas)));
});

test('Phase299: missing natal motion does not produce an invented Shadbala',()=>{
  const invalid=planets.map(p=>p.id==='mars'?{...p,speed:NaN}:p);
  assert.throws(()=>calculateShadbala(invalid,houses,birth,sunrise,sunset,24,options),/speed/i);
});

test('Phase299: Shadbala/Bhava actual aspect function uses BPHS degree values',()=>{
  assert.equal(calculateParashariDrishti('mars',10,110),50);
  assert.equal(calculateParashariDrishti('jupiter',10,140),40);
  assert.equal(calculateParashariDrishti('saturn',10,85),52.5);
  assert.throws(()=>calculateParashariDrishti('mars',NaN,95),/finite/i);
});
