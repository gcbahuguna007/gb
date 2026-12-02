/**
 * Phase384: official-upstream archived Moon -> production Moon sidereal
 * conversion -> production Dasha engine (transpiled TS) -> independent Decimal.
 * WARNING: neither a fresh upstream astronomy execution nor full-app runtime.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditPhase384} from '../../scripts/phase384-birth-chain-audit.mjs';

const read=(name)=>JSON.parse(readFileSync(new URL(`../../validation/${name}`,import.meta.url),'utf8'));
const archive=read('phase383OfficialUpstreamAstronomyVersusSwiss.json');
const decimal=read('phase384BirthChainDecimalReference.json');
const swissHistory=read('phase381IndependentDashaDatesReference.json');
const clone=x=>structuredClone(x);

let result;
test('Phase384: 48 archive-derived birth calculations and 288 production Maha endpoints agree with independent Python Decimal',()=>{
  result=auditPhase384();
  assert.equal(result.cases,48);
  assert.equal(result.upstreamMahaEndpointsChecked,288);
  assert.equal(result.status,'ARCHIVED_UPSTREAM_TO_PRODUCTION_DASHA_MATH_PASS_NOT_FULL_APP_ASTRONOMY');
  assert.equal(result.observations.length,48);
  assert.equal(new Set(result.observations.map(x=>x.id)).size,48);
});

test('Phase384: 288 Swiss-origin three-level Maha/Antar/Pratyantar trees agree with live transpiled Dasha functions',()=>{
  result ??=auditPhase384();
  assert.equal(result.swissThreeLevelTreesChecked,288);
  assert.equal(result.nakshatraChanges,0);
  assert.equal(result.padaChanges,0);
  for(const row of result.observations){
    assert.ok(row.vimshottari.remainingYears>0);
    assert.ok(row.yogini.remainingYears>0);
    assert.equal(new Date(row.utc).getTime()<Date.parse(row.vimshottari.upstreamFirstMahaEndUTC),true);
    assert.equal(new Date(row.utc).getTime()<Date.parse(row.yogini.upstreamFirstMahaEndUTC),true);
  }
});

test('Phase384: sub-arc-minute upstream Moon error can shift first Dasha end dates by multiple days',()=>{
  result ??=auditPhase384();
  assert.ok(result.maxMoonDifferenceArcMinutes>0.9 && result.maxMoonDifferenceArcMinutes<1);
  assert.ok(result.maxFirstMahaEndShiftDays.vimshottari>7);
  assert.ok(result.maxFirstMahaEndShiftDays.vimshottari<7.1);
  assert.ok(result.maxFirstMahaEndShiftDays.yogini>2.4);
  assert.ok(result.maxFirstMahaEndShiftDays.yogini<2.6);
  assert.equal(result.maxFirstMahaShiftId.vimshottari,'future_2100/Lahiri');
  assert.equal(result.maxFirstMahaShiftId.yogini,'future_2100/Lahiri');
});

test('Phase384: all 27 synthetic nakshatra cusps demonstrate possible first-Dasha lord changes, not observed births',()=>{
  result ??=auditPhase384();
  assert.equal(result.syntheticBoundaryStress.cases,27);
  assert.equal(result.syntheticBoundaryStress.firstDashaLordChangedBothSystems,27);
  assert.equal(result.syntheticBoundaryStress.classification,'SYNTHETIC_NOT_REAL_BIRTH');
});

test('Phase384: data provenance explicitly refuses to assert real production astronomy was run',()=>{
  result ??=auditPhase384();
  assert.equal(result.productionAppAstronomyRuntime,'NOT_RUN');
  assert.match(result.scope,/Archived official Astronomy Engine/);
  assert.match(result.caution,/drift by days/);
});

test('Phase384: changed independent Decimal dasha endpoint is detected and fails closed',()=>{
  const modified=clone(decimal);
  modified.cases[0].vimshottari.upstream.mahadashas[0].endMs=String(Number(modified.cases[0].vimshottari.upstream.mahadashas[0].endMs)+100_000);
  assert.throws(()=>auditPhase384({decimal:modified}),/independent Phase384 Decimal mismatch/);
});

test('Phase384: missing independent birth reference causes failure, not a partial PASS',()=>{
  const modified=clone(decimal);
  modified.cases.pop();
  assert.throws(()=>auditPhase384({decimal:modified}),/Unexpected Phase384 reference cardinality/);
});

test('Phase384: a modified Swiss independent date boundary fails closed',()=>{
  const modified=clone(swissHistory);
  const target=modified.cases.find(x=>x.source==='phase379_swiss_modes');
  assert.ok(target);
  target.vimshottari[0].endMs=String(Number(target.vimshottari[0].endMs)+600_000);
  assert.throws(()=>auditPhase384({swissHistory:modified}),/Python Decimal Maha mismatch/);
});

test('Phase384: CI runs chain reference before real app gate, never substitutes archived PASS for live PASS',()=>{
  const ci=readFileSync(new URL('../../.github/workflows/phase382-astronomy-swiss-runtime.yml',import.meta.url),'utf8');
  const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
  assert.match(ci,/verify:phase384:birth-chain/);
  assert.match(ci,/verify:phase382:direct/);
  assert.ok(ci.indexOf('verify:phase384:birth-chain')<ci.indexOf('verify:phase382:direct'));
  assert.match(pkg.scripts['verify:phase384:birth-chain'],/phase384-birth-chain-audit\.mjs/);
});
