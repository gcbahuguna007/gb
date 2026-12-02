import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {calculateClassicalSphutaDrishti as drishti, SHADBALA_DRIK_METHOD} from '../engine/shadbalaDrishtiAudit.mjs';

const src=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'../engine/shadbalaEngine.ts'),'utf8');
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);

test('Phase299: BPHS 26 general aspect strength retains exact degrees',()=>{
  for(const [d,v] of [[0,0],[30,0],[45,7.5],[60,15],[75,30],[90,45],[105,37.5],[120,30],[135,15],[150,0],[165,30],[180,60],[210,45],[240,30],[270,15],[300,0],[359,0]]){
    approx(drishti('sun',d),v);
  }
});

test('Phase299: Mars special 4th/8th aspects are degree-dependent (BPHS 26.11)',()=>{
  for(const [d,v] of [[60,15],[70,30],[80,45],[90,60],[100,50],[110,40],[119,31],[180,60],[210,60],[220,50],[239,31]])approx(drishti('mars',d),v);
  assert.notEqual(drishti('mars',100),drishti('mars',110));
});

test('Phase299: Jupiter special 5th/9th aspects are degree-dependent (BPHS 26.12)',()=>{
  for(const [d,v] of [[90,45],[100,50],[110,55],[120,60],[125,50],[130,40],[140,20],[210,45],[220,50],[230,55],[240,60],[250,40],[260,20]])approx(drishti('jupiter',d),v);
  assert.notEqual(drishti('jupiter',125),drishti('jupiter',130));
});

test('Phase299: Saturn third/tenth segments use traversed/remaining degrees (BPHS 26.9–10)',()=>{
  for(const [d,v] of [[30,0],[45,30],[60,60],[70,55],[75,52.5],[80,50],[90,45],[240,30],[250,40],[260,50],[270,60],[285,30],[299,2],[300,0]])approx(drishti('saturn',d),v);
});

test('Phase299: all seven planets stay within 0–60 over a fine angular grid; wrap and invalids rejected',()=>{
  for(const planet of ['sun','moon','mars','mercury','jupiter','venus','saturn']){
    for(let d=0;d<360;d+=0.25){const value=drishti(planet,d);
      assert.ok(Number.isFinite(value)&&value>=0&&value<=60,`${planet} at ${d}: ${value}`);
      assert.equal(value,drishti(planet,d+360));
    }
  }
  assert.match(SHADBALA_DRIK_METHOD,/BPHS-26/);
  for(const angle of [NaN,Infinity,-Infinity])assert.throws(()=>drishti('mars',angle),RangeError);
  assert.throws(()=>drishti('rahu',30),RangeError);
});

test('Phase299: Shadbala and Bhava use same degree-exact graha drishti helper',()=>{
  assert.match(src,/return calculateClassicalSphutaDrishti\(/);
  assert.match(src,/const drishti = calculateParashariDrishti\(otherId, other\.longitude, targetLon\)/);
  assert.match(src,/const drishti = calculateParashariDrishti\(p\.id, p\.longitude, h\.longitude\)/);
  assert.doesNotMatch(src,/if \(pId === 'mars' && \(\(d >= 90/);
});

test('Phase299: natal seven-planet inputs exclude transit overlays in all Shadbala and Bhava paths',()=>{
  assert.match(src,/const grahas=ids\.map\(id=>/);
  assert.match(src,/planets\.filter\(p=>p\.id\?\.toLowerCase\(\)===id&&!p\.isTransitOverlay\)/);
  assert.match(src,/calculateSthanaBala\(p, grahas, ascSignIdx\)/);
  assert.match(src,/calculateKalaBala\(p, grahas, birthDate/);
  assert.match(src,/evaluateDrikBalaPhase402\(p, grahas\)/);
  assert.match(src,/allPlanets\.filter\(p =>\s*!p\.isTransitOverlay/);
  assert.match(src,/const grahas = planets\.filter\(p =>\s*!p\.isTransitOverlay/);
});

test('Phase299: motional strength rejects missing speed rather than returning NaN totals',()=>{
  assert.match(src,/if \(!Number\.isFinite\(planet\.speed\)\) \{\s*throw new RangeError/);
  assert.match(src,/Shadbala needs measured natal Cheshta speed/);
});

test('Phase299: missing solar events no longer fabricate 6/12/24-hour Savana day',()=>{
  assert.match(src,/No real preceding sunrise found/);
  assert.match(src,/No real subsequent sunrise found/);
  assert.match(src,/No valid sunrise–sunset–next sunrise sequence/);
  assert.match(src,/observed sunrise\/sunset unavailable; Kala Bala cannot be certified/);
  assert.doesNotMatch(src,/new Date\(birthDate\.getTime\( - 6 \* 3600000\)/);
});

import {calculateAharganaAbdaMasaLords,SHADBALA_AHARGANA_METHOD} from '../engine/shadbalaAharganaAudit.mjs';
test('Phase299: BPHS 27 Ahargana year/month lord examples use remainder 1=Sunday',()=>{
  // Published 65,295-day worked example: Thursday as Abda lord, Friday as Masa lord.
  const {varshaLordId,masaLordId,varshaWeekday,masaWeekday}=calculateAharganaAbdaMasaLords(65295);
  assert.equal(varshaLordId,'jupiter');assert.equal(masaLordId,'venus');
  assert.equal(varshaWeekday,4);assert.equal(masaWeekday,5);
  assert.match(SHADBALA_AHARGANA_METHOD,/BPHS-27/);
  for(const bad of [-1,NaN,Infinity,1.2])assert.throws(()=>calculateAharganaAbdaMasaLords(bad),RangeError);
});

test('Phase299: Kala Bala uses Ahargana 360/30 lords, not Sun Rashi lord',()=>{
  assert.match(src,/calculateAharganaAbdaMasaLords\(ahargana\)/);
  assert.doesNotMatch(src,/masaLordId = SIGN_LORD_ID\[Math\.floor\(sunLon \/ 30\)\]/);
  assert.doesNotMatch(src,/const varshaLordIdx = \(Math\.floor\(ahargana \/ 360\) \* 3 \+ 1\) % 7/);
});

test('Phase299: Kundli Shadbala display identifies remaining source-review work',()=>{
  const ui=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'../components/KundliManagerView.tsx'),'utf8');
  assert.match(ui,/data-testid="shadbala-method-review-note"/);
  assert.match(ui,/चेष्टाबल की मध्य\/शीघ्रोच्च विधि/);
  assert.match(ui,/ऐतिहासिक अहर्गण का आधार/);
});
