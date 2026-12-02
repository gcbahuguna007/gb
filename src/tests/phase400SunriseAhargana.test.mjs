import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  calculateSunriseAnchoredAharganaPhase400,
  calculateAharganaAbdaMasaLords,
  SHADBALA_AHARGANA_DATE_METHOD_PHASE400,
  SHADBALA_KALI_EPOCH_JD_PHASE400
} from '../engine/shadbalaAharganaAudit.mjs';

const path = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => readFileSync(resolve(path, relative), 'utf8');
const date = (iso) => new Date(iso);
const evaluate = ({ birthUtc='2026-11-17T00:40:00.000Z',
  sunriseUtc='2026-11-16T01:00:00.000Z',
  nextSunriseUtc='2026-11-17T01:00:00.000Z',
  sunriseUtcOffsetHours=5.5,
  offsetSource='VERIFIED_FOR_SUNRISE' }={}) => calculateSunriseAnchoredAharganaPhase400({
    birthUtc:date(birthUtc), sunriseUtc:date(sunriseUtc),
    nextSunriseUtc:date(nextSunriseUtc), sunriseUtcOffsetHours, offsetSource
  });

test('400: Kali JD constant explicit, calendar evidence cannot claim historical certification', () => {
  assert.equal(SHADBALA_KALI_EPOCH_JD_PHASE400, 588465.5);
  const row=evaluate();
  assert.match(SHADBALA_AHARGANA_DATE_METHOD_PHASE400, /PROLEPTIC_GREGORIAN_REVIEW/);
  assert.equal(row.sourceStatus,'EPOCH_HISTORICAL_REVIEW_REQUIRED');
  assert.equal(row.offsetSource,'VERIFIED_FOR_SUNRISE');
});

test('400: Unix 1970-01-01 civil midnight calibrates integer day count', () => {
  const row=evaluate({birthUtc:'1970-01-01T12:00:00Z',
    sunriseUtc:'1970-01-01T05:30:00Z',
    nextSunriseUtc:'1970-01-02T05:30:00Z',
    sunriseUtcOffsetHours:0});
  assert.equal(row.ahargana, 2440587.5 - 588465.5);
  assert.equal(row.sunriseCivilDate,'1970-01-01');
});

test('400: Delhi BEFORE sunrise on UTC Nov17 retains Nov16 Savana day',()=>{
  const row=evaluate();
  assert.equal(row.sunriseCivilDate,'2026-11-16');
  const oldUtcBirthDayCount=Math.floor(date('2026-11-17T00:40:00Z').getTime()/86400000)+(2440587.5 - 588465.5);
  assert.equal(row.ahargana,oldUtcBirthDayCount-1);
});

test('400: exact sunrise begins next Savana day, one millisecond earlier belongs previous day',()=>{
  const old=evaluate({birthUtc:'2026-11-17T00:59:59.999Z'});
  const current=evaluate({birthUtc:'2026-11-17T01:00:00.000Z',
    sunriseUtc:'2026-11-17T01:00:00.000Z',nextSunriseUtc:'2026-11-18T01:00:00.000Z'});
  assert.equal(old.sunriseCivilDate,'2026-11-16');
  assert.equal(current.sunriseCivilDate,'2026-11-17');
  assert.equal(current.ahargana-old.ahargana,1);
});

test('400: UTC midnight is NOT a new local Hindu day when preceding sunrise is unchanged',()=>{
  const before=evaluate({birthUtc:'2026-11-16T23:59:59.999Z'});
  const after=evaluate({birthUtc:'2026-11-17T00:00:00.001Z'});
  assert.equal(before.ahargana,after.ahargana);
});

test('400: Abda/Masa boundaries change at sunrise rather than UTC midnight',()=>{
  const anchor=(2440587.5 - 588465.5);
  const phase = Math.floor(evaluate().ahargana / 360) * 360;
  const dayCivilMs=(phase-anchor)*86400000;
  const civilDate=new Date(dayCivilMs).toISOString().slice(0,10);
  const rise=new Date(dayCivilMs + 3600000).toISOString();
  const priorRise=new Date(dayCivilMs - 86400000 + 3600000).toISOString();
  const nextRise=new Date(dayCivilMs+86400000+3600000).toISOString();
  const before=evaluate({birthUtc:new Date(dayCivilMs + 3599999).toISOString(), sunriseUtc:priorRise,
    nextSunriseUtc:rise,sunriseUtcOffsetHours:0});
  const after=evaluate({birthUtc:rise, sunriseUtc:rise, nextSunriseUtc:nextRise,sunriseUtcOffsetHours:0});
  assert.equal(after.sunriseCivilDate,civilDate);
  assert.equal(before.ahargana,phase-1);
  assert.equal(after.ahargana,phase);
  assert.notEqual(calculateAharganaAbdaMasaLords(before.ahargana).varshaLordId,
    calculateAharganaAbdaMasaLords(after.ahargana).varshaLordId);
  assert.notEqual(calculateAharganaAbdaMasaLords(before.ahargana).masaLordId,
    calculateAharganaAbdaMasaLords(after.ahargana).masaLordId);
});

test('400: Feb29 leap day, New Year and dates crossing UTC midnight use local sunrise date',()=>{
  const leap=evaluate({birthUtc:'2024-02-29T04:00:00Z',
    sunriseUtc:'2024-02-29T00:55:00Z',nextSunriseUtc:'2024-03-01T00:55:00Z'});
  assert.equal(leap.sunriseCivilDate,'2024-02-29');
  const march=evaluate({birthUtc:'2024-03-01T04:00:00Z',
    sunriseUtc:'2024-03-01T00:55:00Z',nextSunriseUtc:'2024-03-02T00:55:00Z'});
  assert.equal(march.ahargana-leap.ahargana,1);
  const syd=evaluate({birthUtc:'2025-12-31T21:10:00Z',
    sunriseUtc:'2025-12-31T19:50:00Z',nextSunriseUtc:'2026-01-01T19:50:00Z',
    sunriseUtcOffsetHours:11});
  assert.equal(syd.sunriseCivilDate,'2026-01-01');
});

test('400: DST/historical offset provenance is recorded but not inferred as verified',()=>{
  const ref=evaluate({birthUtc:'2026-03-29T10:00:00Z',
    sunriseUtc:'2026-03-29T05:00:00Z',nextSunriseUtc:'2026-03-30T05:00:00Z',
    sunriseUtcOffsetHours:1,offsetSource:'BIRTH_OFFSET_ASSUMED_AT_SUNRISE'});
  assert.equal(ref.sunriseCivilDate,'2026-03-29');
  assert.equal(ref.offsetSource,'BIRTH_OFFSET_ASSUMED_AT_SUNRISE');
  assert.equal(ref.sourceStatus,'EPOCH_HISTORICAL_REVIEW_REQUIRED');
  const long=evaluate({offsetSource:'LONGITUDE_ESTIMATE_UNVERIFIED'});
  assert.equal(long.offsetSource,'LONGITUDE_ESTIMATE_UNVERIFIED');
});

test('400: reject missing/misaligned sunrise, invalid offsets and malformed data',()=>{
  const ok = {
    birthUtc:date('2026-11-17T00:40Z'),
    sunriseUtc:date('2026-11-16T01:00Z'),
    nextSunriseUtc:date('2026-11-17T01:00Z'),
    sunriseUtcOffsetHours:5.5
  };
  for(const [name,change] of [
    ['birth', {birthUtc:new Date(NaN)}],
    ['sunrise', {sunriseUtc:new Date(NaN)}],
    ['next', {nextSunriseUtc:new Date(NaN)}],
    ['afterNext', {birthUtc:ok.nextSunriseUtc}],
    ['beforePrevious', {birthUtc:new Date('2026-11-15T00:40Z')}],
    ['reversedSunrises', {nextSunriseUtc:ok.sunriseUtc}],
    ['offset', {sunriseUtcOffsetHours:NaN}],
    ['minOffset', {sunriseUtcOffsetHours:-13}],
    ['maxOffset', {sunriseUtcOffsetHours:15}],
    ['badSource', {offsetSource:'CERTIFIED'}],
  ]) {
    assert.throws(()=>calculateSunriseAnchoredAharganaPhase400({...ok,...change}),RangeError,name);
  }
});

test('400: helper preserves published 65,295 Abda/Masa example, no 60-year Samvatsara conflation',()=>{
  const lords=calculateAharganaAbdaMasaLords(65295);
  assert.equal(lords.varshaLordId,'jupiter');
  assert.equal(lords.masaLordId,'venus');
  const main=read('engine/shadbalaEngine.ts');
  assert.match(main,/aharganaPeriodKind: 'ABDA_360_MASA_30_SAVANA_DAYS'/);
  assert.match(main,/calculateAharganaAbdaMasaLords\(ahargana\)/);
  assert.doesNotMatch(main,/Math\.floor\(jd - 588465\.5\)/);
});

test('400: actual engine binds Abda/Masa to resolved sunrise and keeps source-review gate',()=>{
  const main=read('engine/shadbalaEngine.ts');
  const ui=read('components/KundliManagerView.tsx');
  const pdf=read('engine/pdfGeneratorEngine.ts');
  assert.match(main,/calculateSunriseAnchoredAharganaPhase400\(\{/);
  assert.match(main,/sunriseUtc: ahoratra\.sunriseUtc/);
  assert.match(main,/nextSunriseUtc: ahoratra\.nextSunriseUtc/);
  assert.match(main,/'AHARGANA_EPOCH'/);
  assert.match(main,/AHARGANA_LONGITUDE_TIMEZONE_ESTIMATE/);
  assert.match(ui,/data-testid="phase400-ahargana-sunrise-review"/);
  assert.match(ui,/\|shadbala:p402/g);
  assert.match(pdf,/अहर्गण ऐतिहासिक काली-युग आरंभ समीक्षा शेष/);
});
