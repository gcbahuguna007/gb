import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPhase1ReferenceMatrix } from '../../validation/phase1ReferenceMatrix.ts';
import { calculateVedicPlanets, getPlanetHouseFromCusps, normalizeDeg } from '../engine/astronomy.ts';
import { calculateVimshottariDasha, getVimshottariBalance } from '../engine/dashaEngine.ts';
import { getVargaPartNumber, getVargaSignIndex, VERIFIED_SHODASHAVARGA_DIVISIONS } from '../engine/vargaEngine.ts';

const rows = buildPhase1ReferenceMatrix();

test('Phase 1 — 22 published independent JPL/Swiss/USNO numeric fixtures match documented tolerances', () => {
  const published = rows.filter(r => r.evidence === 'PUBLISHED_NUMERICAL');
  assert.equal(published.length, 22, 'Each published numerical anchor must be retained');
  for (const r of published) {
    assert.equal(r.status, 'PASS', `${r.id}: ${r.parameter}, reference=${r.expected}, actual=${r.actual}, Δ=${r.difference}, tolerance=${r.tolerance}`);
    assert.ok(r.source.startsWith('https://www.astro.com/swisseph/') || r.source.startsWith('https://aa.usno.navy.mil/'), `${r.id} must have source provenance`);
  }
});

test('Phase 1 — 52 independently evaluated geometry/formula/Panchang/Dasha/Varga comparisons', () => {
  const evaluated = rows.filter(r => r.evidence !== 'PUBLISHED_NUMERICAL' && r.evidence !== 'KNOWN_GAP');
  assert.equal(evaluated.length, 52);
  for (const r of evaluated) {
    assert.equal(r.status, 'PASS', `${r.id}: ${r.parameter}: expected=${r.expected}, actual=${r.actual}, Δ=${r.difference}`);
  }
  assert.equal(new Set(evaluated.map(r => r.domain)).size, 4);
});

test('Phase 1 — independent-calibration gaps are explicitly visible, not marked verified', () => {
  const gaps = rows.filter(r => r.evidence === 'KNOWN_GAP');
  assert.equal(gaps.length, 7);
  assert.ok(gaps.every(r => r.status === 'NOT_EXTERNALLY_VERIFIED' && r.tolerance === null));
  assert.equal(rows.filter(r => r.status === 'FAIL').length, 0);
});

test('Phase 1 — selected system really controls planetary house, while WholeSign remains sign-based', () => {
  const date = new Date('2026-10-02T12:00:00.000Z');
  const opts = {lat:28.6,lon:77.2};
  const whole = calculateVedicPlanets(date,opts.lat,opts.lon,'Lahiri',{houseSystem:'WholeSign'});
  const equal = calculateVedicPlanets(date,opts.lat,opts.lon,'Lahiri',{houseSystem:'Equal'});
  const sripati = calculateVedicPlanets(date,opts.lat,opts.lon,'Lahiri',{houseSystem:'Sripati'});
  const placidus = calculateVedicPlanets(date,opts.lat,opts.lon,'Lahiri',{houseSystem:'Placidus'});
  const planet = (chart:typeof whole) => chart.planets.find(p => p.id === 'moon')!;
  assert.equal(planet(whole).house, 4);
  for (const chart of [equal,placidus]) {
    assert.equal(planet(chart).house,3);
    assert.equal(planet(chart).house,getPlanetHouseFromCusps(planet(chart).longitude,chart.houses));
  }
  assert.equal(planet(sripati).house,4,
    'True Sripati uses mid-quadrant boundaries, not the legacy Porphyry alias');
  assert.equal(planet(sripati).house,getPlanetHouseFromCusps(planet(sripati).longitude,sripati.houses));
  assert.equal(whole.houses[0].longitude,330);
  assert.equal(equal.houses[0].longitude,equal.ascendant.longitude);
});

test('Phase 1 — planetary speed is derivative of sidereal longitudes in the selected ayanamsha, including Rahu/Ketu', () => {
  for(const dateISO of ['2016-10-25T00:00:00Z','2026-11-07T00:00:00Z']) {
    for(const nodeMode of ['Mean','True'] as const) {
      const t=new Date(dateISO).getTime(), dt=0.005*86400000;
      const opt={houseSystem:'WholeSign' as const,nodeMode};
      const chart=calculateVedicPlanets(new Date(t),28.6,77.2,'Lahiri',opt);
      const before=calculateVedicPlanets(new Date(t-dt),28.6,77.2,'Lahiri',opt);
      const after=calculateVedicPlanets(new Date(t+dt),28.6,77.2,'Lahiri',opt);
      for(const p of chart.planets) {
        const prev=before.planets.find(x=>x.id===p.id)!;
        const next=after.planets.find(x=>x.id===p.id)!;
        const siderealSpeed=(((next.longitude-prev.longitude+540)%360)-180)/0.01;
        const tolerance=p.id==='rahu'||p.id==='ketu'?0.001:0.00003;
        assert.ok(Math.abs(siderealSpeed-p.speed)<tolerance,`${dateISO} ${nodeMode} ${p.id} speed ${p.speed} != sidereal derivative ${siderealSpeed}`);
      }
    }
  }
});

test('Phase 1 — cusp ownership at 0/360 wrap & half-open boundaries in 3 house systems', () => {
  const inputs = [
    {iso:'2026-10-02T12:00:00Z',lat:28.6,lon:77.2},
    {iso:'2000-01-01T12:00:00Z',lat:0,lon:0},
    {iso:'1985-08-15T01:00:00Z',lat:51.5,lon:-0.13},
    {iso:'1995-06-15T13:00:00Z',lat:-33.87,lon:151.2}
  ];
  for (const input of inputs) {
    for (const houseSystem of ['WholeSign','Equal','Sripati','Placidus'] as const) {
      const chart = calculateVedicPlanets(new Date(input.iso),input.lat,input.lon,'Lahiri',{houseSystem});
      for (let h=0;h<12;h++) {
        const a=chart.houses[h].longitude;
        const b=chart.houses[(h+1)%12].longitude;
        const span=normalizeDeg(b-a);
        assert.ok(span>0 && span<180,`${input.iso} ${houseSystem} house ${h+1} malformed span: ${span}`);
        assert.equal(getPlanetHouseFromCusps(a,chart.houses),h+1,`${houseSystem} exact cusp belongs to own house`);
        assert.equal(getPlanetHouseFromCusps(normalizeDeg(a+span/2),chart.houses),h+1,`${houseSystem} midpoint`);
        assert.equal(getPlanetHouseFromCusps(normalizeDeg(b-0.00001),chart.houses),h+1,`${houseSystem} just before next cusp`);
        assert.equal(getPlanetHouseFromCusps(b,chart.houses),(h+1)%12+1,`${houseSystem} next cusp`);
      }
    }
  }
});

test('Phase 1 — Vimshottari zero-drift full year, nakshatra boundary and nested chronology', () => {
  const birth=new Date('2000-01-01T12:00:00.000Z');
  const moon=40;
  const periods=calculateVimshottariDasha(moon,birth,3);
  assert.ok(periods.length >= 3);
  assert.equal(periods[0].lord,'Moon');
  assert.equal(periods[1].lord,'Mars');
  assert.equal(periods[2].lord,'Rahu');
  assert.equal(periods[0].startDate.getTime(),birth.getTime());
  for(let i=0;i<periods.length;i++) {
    assert.ok(periods[i].endDate>periods[i].startDate);
    if(i>0) assert.equal(periods[i].startDate.getTime(),periods[i-1].endDate.getTime(),`Mahadasha gap at ${i}`);
    let prev=periods[i].startDate.getTime();
    for(const antar of periods[i].subPeriods??[]) {
      assert.equal(antar.startDate.getTime(),prev,`Antardasha gap ${periods[i].lord}`);
      assert.ok(antar.endDate>antar.startDate);
      prev=antar.endDate.getTime();
    }
    if(periods[i].subPeriods?.length) assert.equal(prev,periods[i].endDate.getTime());
  }
  const arc=360/27;
  assert.equal(getVimshottariBalance(arc-1e-7).lord,'Ketu');
  assert.equal(getVimshottariBalance(arc+1e-7).lord,'Venus');
});

test('Phase 1 — varga boundaries ±0.001 arcsecond for all 16 classical divisions', () => {
  const shift=0.001/3600;
  for(const div of VERIFIED_SHODASHAVARGA_DIVISIONS) {
    if(div===30) {
      for(const boundary of [5,10,18,25,35,42,50,55]) {
        assert.notEqual(getVargaSignIndex(boundary-shift,div),getVargaSignIndex(boundary+shift,div));
      }
      continue;
    }
    if(div===1) continue;
    for(const signIdx of [0,1,5,11]) {
      for(let part=1;part<div;part++) {
        const boundary=signIdx*30+part*30/div;
        assert.equal(getVargaPartNumber(boundary-shift,div),part,`D${div} before boundary ${boundary}`);
        assert.equal(getVargaPartNumber(boundary+shift,div),part+1,`D${div} after boundary ${boundary}`);
      }
    }
  }
});
