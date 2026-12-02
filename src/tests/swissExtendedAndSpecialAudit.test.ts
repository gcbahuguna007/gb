/** Published independent Swiss positions + regression coverage for special modules. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import { buildSwissExtendedReferenceMatrix, buildSwissSupplementaryMatrix } from '../../validation/swissExtendedReferenceAudit.ts';
import { buildModernPlacidusGeometryAudit } from '../../validation/modernPlacidusGeometryAudit.ts';
import { buildDrikMuhuratReferenceMatrix } from '../../validation/drikMuhuratReferenceAudit.ts';
import { calculateVedicPlanets, calculateDailyPanchang, calculateBhadra, normalizeDeg } from '../engine/astronomy.ts';
import { calculateBirthTimeRectification } from '../engine/btrEngine.ts';
import { calculateInauspiciousTimings, parsePanchangTimeDec } from '../engine/muhuratEngine.ts';
import { calculateKPHorary, KP_249_SUBS } from '../engine/kpEngine.ts';
import { analyzeBhriguNandiNadi } from '../engine/bhriguNandiNadiEngine.ts';

test('Swiss Ephemeris PDF: 5 dates × 9 tropical planets/nodes, historical and modern', () => {
  const rows = buildSwissExtendedReferenceMatrix();
  assert.equal(rows.length, 45);
  assert.deepEqual(rows.filter(r=>r.result==='FAIL'), []);
  assert.equal(rows.filter(r=>r.planet==='rahuTrue').length, 5);
  assert.ok(Math.max(...rows.map(r=>r.absoluteDifferenceArcminutes)) < 1.5);
});

test('Swiss primary documentation: six 1950–2020 Lahiri historical ayanamsha anchors agree to 2 arcseconds', () => {
  const rows = buildSwissSupplementaryMatrix().filter(r=>r.kind==='HISTORIC_LAHIRI_AYANAMSHA');
  assert.equal(rows.length, 6);
  assert.ok(rows.every(r=>r.status==='PASS'), JSON.stringify(rows));
});

test('Swiss source J1900 Raman and Krishnamurti Old reference epochs match within 1 arcsecond', () => {
  const rows=buildSwissSupplementaryMatrix().filter(r=>r.kind==='HISTORIC_OTHER_AYANAMSHA');
  assert.equal(rows.length,2);
  assert.ok(rows.every(r=>r.status==='PASS'),JSON.stringify(rows));
  const chart=calculateVedicPlanets(new Date('2026-11-07T06:30:00Z'),28.6139,77.209,'Raman');
  assert.ok(chart.ayanamshaName.includes('Raman'));
  assert.ok(!chart.ayanamshaName.includes('Chitra Paksha'));
});

test('Swiss published 66.562° Placidus houses: independently track extreme-polar divergences', () => {
  const rows = buildSwissSupplementaryMatrix().filter(r=>r.kind==='HIGH_LATITUDE_PLACIDUS');
  assert.equal(rows.length, 6);
  // Conservative numerical accuracy report: four cusps match Swiss within 6";
  // near-polar 2nd and 3rd remain explicitly flagged, not asserted as validated.
  assert.deepEqual(rows.filter(r=>r.status==='FAIL').map(r=>r.id.slice(-2)), ['H2','H3']);
});

test('Modern Swiss-style converged polar Placidus matches all six house cusps; transitional H2/H3 are three-step values', () => {
  const rows=buildModernPlacidusGeometryAudit();
  assert.equal(rows.length,6);
  assert.ok(rows.every(r=>r.modernStatus==='PASS'),JSON.stringify(rows));
  for (const h of [2,3]) {
    const row=rows.find(r=>r.house===h)!;
    assert.ok(row.transitionalDifferenceArcsec!==null && row.transitionalDifferenceArcsec<1,
      'Published 2.08.00a transitional H2/H3 values must match the three-iteration method');
    assert.ok(Math.abs(row.convergedTropical-row.publishedTransitionalTropical)>0.025,
      'Old example must not be mistaken for a converged current-reference value');
  }
});

test('Real Sripati differs from Porphyry: every boundary is midpoint of consecutive Porphyry cusps', () => {
  for(const lat of [0,28.6139,-33.8688,55.7558]) {
    const date=new Date('2026-11-07T06:40:00Z');
    const s=calculateVedicPlanets(date,lat,77.209,'Lahiri',{houseSystem:'Sripati'});
    const p=calculateVedicPlanets(date,lat,77.209,'Lahiri',{houseSystem:'Porphyry'});
    assert.equal(s.houses.length,12);
    for(let h=0;h<12;h++) {
      const prev=p.houses[(h+11)%12].longitude;
      const expected=normalizeDeg(prev+normalizeDeg(p.houses[h].longitude-prev)/2);
      assert.ok(Math.abs(s.houses[h].longitude-expected)<1e-8,`H${h+1} lat${lat}`);
    }
  }
});

test('True and Mean Rahu both have exactly antipodal Ketu over 1947–2026', () => {
  for (const iso of ['1947-01-01T00:00:00Z','1947-08-15T00:00:00Z','2026-01-01T00:00:00Z','2026-11-07T00:00:00Z']) {
    for (const nodeMode of ['True','Mean'] as const) {
      const c=calculateVedicPlanets(new Date(iso),28.6139,77.209,'Lahiri',{nodeMode});
      const rahu=c.planets.find(p=>p.id==='rahu')!;
      const ketu=c.planets.find(p=>p.id==='ketu')!;
      assert.ok(Math.abs(normalizeDeg(ketu.longitude-rahu.longitude)-180)<1e-8,`${iso} ${nodeMode}`);
    }
  }
});

test('Placidus polar fallback is explicitly Porphyry (not Equal)', () => {
  for (const lat of [70,-70,89]) {
    const date=new Date('2026-01-01T12:00:00Z');
    const p=calculateVedicPlanets(date,lat,20,'Lahiri',{houseSystem:'Placidus'});
    const por=calculateVedicPlanets(date,lat,20,'Lahiri',{houseSystem:'Porphyry'});
    assert.equal(p.houseSystem,'Porphyry');
    assert.ok(p.calculationWarnings.some(w=>w.includes('Porphyry')));
    assert.deepEqual(p.houses.map(h=>h.longitude),por.houses.map(h=>h.longitude));
    assert.ok(p.houses.every(h=>Number.isFinite(h.longitude)));
  }
});

test('Birth time rectification must not fabricate invalid birth moment or coordinates', () => {
  const basic={date:new Date('1992-10-24T03:12:00Z'),gender:'Male' as const,latitude:23.1765,longitude:75.7885};
  assert.throws(()=>calculateBirthTimeRectification({...basic,date:new Date(NaN)}),/Invalid Date/);
  assert.throws(()=>calculateBirthTimeRectification({...basic,latitude:Number.NaN}),/अमान्य अक्षांश/);
  assert.throws(()=>calculateBirthTimeRectification({...basic,longitude:181}),/अमान्य देशांतर/);
  assert.throws(()=>calculateBirthTimeRectification({...basic,localMinute:60}),/मिनट/);
  assert.throws(()=>calculateBirthTimeRectification({...basic,timezoneOffsetHours:25}),/समय क्षेत्र/);
});

test('Muhurat Rahu/Yama/Gulika eighths and two Durmuhurta slots across all seven weekdays', () => {
  // Local calendar dates Nov 1–7 2026 are Sunday through Saturday.
  for (let i=0;i<7;i++) {
    const day=`2026-11-${String(i+1).padStart(2,'0')}`;
    const p=calculateDailyPanchang(day,28.6139,77.209,5.5,'Asia/Kolkata');
    assert.equal(p.vara.dayNumber,i,day);
    const v=calculateInauspiciousTimings(p);
    const rise=parsePanchangTimeDec(p.sunrise),set=parsePanchangTimeDec(p.sunset);
    const daylight=set-rise;
    const rahuSlots=[8,2,7,5,6,4,3];
    const yamaSlots=[5,4,3,2,1,7,6];
    const guliSlots=[7,6,5,4,3,2,1];
    for (const [slot,window] of [[rahuSlots[i],v.rahuKaalWindow],[yamaSlots[i],v.yamagandaWindow],[guliSlots[i],v.gulikaWindow]] as const) {
      assert.ok(Math.abs(window.startDec-(rise+(slot-1)*daylight/8))<1e-10,day);
      assert.ok(Math.abs((window.endDec-window.startDec)-daylight/8)<1e-10,day);
    }
    assert.equal(v.durmuhurtaWindows.length,[1,2,2,1,2,2,2][i]);
    if (i===2) assert.ok(v.durmuhurtaWindows[1].startDec > set,'Tuesday second Durmuhurta belongs to night');
  }
});

test('Drik Panchang New Delhi 2026-11-07: 16 independent Rahu, Varjyam, Durmuhurta and Bhadra endpoints within 2 min', () => {
  const rows=buildDrikMuhuratReferenceMatrix();
  assert.equal(rows.length,16);
  assert.deepEqual(rows.filter(r=>r.result==='FAIL'),[],JSON.stringify(rows));
});

test('Drik Panchang 2026-11-20: third Karana Vishti and own-span next-Nakshatra Varjyam match 16 references', () => {
  const rows=buildDrikMuhuratReferenceMatrix('2026-11-20');
  assert.equal(rows.length,16);
  assert.deepEqual(rows.filter(r=>r.result==='FAIL'),[],JSON.stringify(rows));
  const p=calculateDailyPanchang('2026-11-20',28.6139,77.209,5.5,'Asia/Kolkata');
  assert.equal(p.karana.name,'Garaja');
  assert.equal(p.karana.secondKarana?.name,'Vanija');
  assert.ok(p.karana.thirdKarana?.name.includes('Vishti'));
  assert.ok(p.bhadra?.isAvoidable && p.bhadra.vasaHindi.includes('मृत्युलोक'));
  assert.ok((p.nakshatra.nextNakshatraDurationHours ?? 0) < (p.nakshatra.durationHours ?? 0));
  const m=calculateInauspiciousTimings(p);
  assert.equal(m.bhadraWindows.length,1);
  assert.ok(m.bhadraWindows[0].startDec>=19 && m.bhadraWindows[0].endDec>30);
});

test('Vishti indices must never be confused with preceding Vanija and Bhadra-vasa follows classical Moon-sign groups', () => {
  const start=new Date('2026-11-07T05:00:00Z');
  const end=new Date('2026-11-07T17:00:00Z');
  const fmt=(d:Date)=>d.toISOString();
  for(let idx=0;idx<60;idx++){
    const b=calculateBhadra(14,idx,120,start,end,fmt);
    assert.equal(b.hasBhadra,idx>0 && idx<57 && idx%7===0,`Karana index ${idx}`);
  }
  for(let sign=0;sign<12;sign++){
    const b=calculateBhadra(14,56,sign*30+15,start,end,fmt);
    const realm=[0,1,2,7].includes(sign)?'स्वर्गलोक':[5,6,8,9].includes(sign)?'पाताललोक':'मृत्युलोक';
    assert.ok(b.vasaHindi.includes(realm),`Moon sign ${sign}: ${b.vasaHindi}`);
    assert.equal(b.isAvoidable,realm==='मृत्युलोक');
  }
  const p=calculateDailyPanchang('2026-11-07',28.6139,77.209,5.5,'Asia/Kolkata');
  assert.equal(p.karana.name,'Vanija');
  assert.ok(p.karana.secondKarana?.name.includes('Vishti'));
  assert.ok(p.bhadra.hasBhadra && p.bhadra.vasaHindi.includes('पाताललोक'));
  const m=calculateInauspiciousTimings(p);
  assert.equal(m.bhadra,p.bhadra.timingHindi+' • '+p.bhadra.vasaHindi);
  assert.deepEqual(m.bhadraWindows,[],'Patala-vasa Bhadra is displayed but not marked as Earth-vasa forbidden window');
});

test('KP Prashna uses date-specific true obliquity and returns date-consistent horary cusps', () => {
  const lat=28.6139, lon=77.209;
  for (const iso of ['1947-08-15T00:00:00Z','2026-11-07T06:30:00Z']) {
    const date=new Date(iso);
    const base=calculateVedicPlanets(date,lat,lon,'KP',{nodeMode:'Mean',houseSystem:'Placidus'});
    for (const num of [1,45,249]) {
      const h=calculateKPHorary(num,date,lat,lon,'KP');
      assert.equal(h.cusps.length,12);
      assert.equal(h.kpPlanets.length,9);
      assert.ok(Math.abs(h.ascendant.longitude-KP_249_SUBS[num-1].startDeg)<1e-8);
      // No invented independent planets: the question horoscope derives all
      // nine planetary positions from the same authoritative chart engine.
      for (const p of base.planets) {
        const hp=h.chartPlanets.find(entry=>entry.id===p.id)!;
        assert.ok(Math.abs(hp.longitude-p.longitude)<1e-8,`${iso} ${num} ${p.id}`);
      }
      for (let i=0;i<6;i++) {
        assert.ok(Math.abs(normalizeDeg(h.cusps[i+6].longitude-h.cusps[i].longitude)-180)<1e-8);
      }
    }
    assert.ok(Astronomy.e_tilt(new Astronomy.AstroTime(date)).tobl>23);
  }
});

test('BNN mathematical pair symmetry and invalid-input rejection', () => {
  const a={id:'sun',longitude:5},b={id:'moon',longitude:125};
  const ab=analyzeBhriguNandiNadi([a,b]);
  const ba=analyzeBhriguNandiNadi([b,a]);
  assert.equal(ab.relations[0].category,ba.relations[0].category);
  assert.equal(ab.relations[0].weight,ba.relations[0].weight);
  assert.throws(()=>analyzeBhriguNandiNadi([{id:'sun',longitude:Number.NaN}]),/मान्य संख्या/);
});
