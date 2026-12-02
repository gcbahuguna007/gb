import test from 'node:test';
import assert from 'node:assert/strict';
import { PUBLIC_CASES,auditPublicCaseGeometry,auditPublicCaseBTR,publicBtrNadiAuditSummary }
  from '../../validation/publicBtrNadiCases.ts';

test('Public AA-record case study holds exactly two independently evidenced birth records and nine dated life events',()=>{
  assert.deepEqual(PUBLIC_CASES.map(c=>c.id),['barack-obama','elizabeth-ii']);
  assert.equal(PUBLIC_CASES.reduce((n,c)=>n+c.events.length,0),9);
  for(const person of PUBLIC_CASES){
    assert.ok(person.birthEvidence.length>=2);
    assert.ok(person.eventsEvidence.length>=2);
    assert.ok(person.events.every(e=>e.approxYear>=person.birthUTC.slice(0,4)));
  }
  assert.equal(PUBLIC_CASES[0].birthUTC,'1961-08-05T05:24:00Z');
  assert.equal(PUBLIC_CASES[1].birthUTC,'1926-04-21T01:40:00Z');
});

test('Nadi: two documented real births agree with external Swiss 2.10.03 on all 18 sidereal signs and 4 geometrical relation sets',()=>{
  const cases=auditPublicCaseGeometry();
  assert.equal(cases.length,2);
  assert.equal(cases.reduce((n,c)=>n+c.compared.length,0),18);
  assert.ok(cases.every(c=>c.ninePlanetSignAgreement));
  assert.ok(cases.every(c=>c.maxLongitudeDeviationArcminutes<0.5));
  assert.ok(cases.flatMap(c=>c.nadi).every(n=>n.exactGeometricAgreement));
  assert.ok(cases.every(c=>c.nadiLifeEventPredictionValidated===false));
});

test('BTR: blinded ±10 minute perturbations are scored against withheld recorded time; unsupported exact claims are detectable',()=>{
  const rows=auditPublicCaseBTR();
  assert.equal(rows.length,4);
  for(const row of rows){
    assert.equal(row.baselineAbsoluteErrorSeconds,600);
    assert.equal(row.eventsEvaluated,row.caseId==='barack-obama'?4:5);
    assert.ok(row.topCandidateOffsetSeconds>=-900&&row.topCandidateOffsetSeconds<=900);
    assert.ok(row.suggestedAbsoluteErrorSeconds>=0);
    assert.ok(!row.exactClaimAllowed||row.recoveredWithinTwoMinutes,
      `BTR incorrectly allowed an exact-time claim for ${row.caseId}: ${row.suggestedAbsoluteErrorSeconds}s error`);
  }
  // This observational benchmark currently recovers only 1/4 records within
  // two minutes; improvements may change this measured outcome, not the rule.
  assert.ok(rows.some(row=>!row.recoveredWithinTwoMinutes),
    'Update study report when the observed blind recovery results change');
});

test('Case report keeps astronomy agreement separate from unverified event-prediction claims',()=>{
  const result=publicBtrNadiAuditSummary();
  assert.equal(result.geometry.planetsTested,18);
  assert.equal(result.geometry.nadiGeometricRuleSetsTotal,4);
  assert.equal(result.btr.trialCount,4);
  assert.equal(result.btr.erroneousExactClaims,0);
  assert.match(result.interpretation,/cannot establish real-world predictive validity/);
});
