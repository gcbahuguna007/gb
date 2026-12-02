import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePhase8Swiss,comparePhase8NasaContacts,comparePhase8DrikPanchang,
  NASA_NEW_LUNAR_REFERENCES,NASA_NEW_SOLAR_REFERENCE,phase8IndependentSummary}
  from '../../validation/phase8IndependentReferenceAudit.ts';
import {PUBLIC_WILLIAM_CASE,phase8NadiIndependentCase,
  phase8BtrBlindPerturbations,phase8BtrNoEventsControl,phase8ControlledCaseSummary}
  from '../../validation/phase8BtrNadiControlledCases.ts';
import {phase8ReleaseReadiness} from '../../validation/phase8ReleaseGate.ts';

test('Phase8 holdout: 14 unseen UTC times/locations × 9 Swiss planets + 3-D houses + four ayanamshas',()=>{
  const rows=comparePhase8Swiss();
  assert.equal(rows.caseCount,14);
  assert.equal(rows.longitudes.length,126);
  assert.equal(rows.housePositions.length,126);
  assert.equal(rows.ayanamsha.length,56);
  assert.ok(rows.longitudes.every(r=>r.pass),
    'See phase8IndependentResults.json for any planetary failure');
  assert.ok(rows.housePositions.every(r=>r.pass));
  assert.ok(rows.ayanamsha.every(r=>r.pass));
  assert.equal(new Set(rows.longitudes.map(r=>r.utc)).size,14);
});

test('Phase8 NASA/EclipseWise: 6 lunar cases and one local total solar, all published contacts',()=>{
  const rows=comparePhase8NasaContacts();
  assert.equal(NASA_NEW_LUNAR_REFERENCES.length,6);
  assert.equal(rows.length,34);
  assert.equal(rows.filter(r=>r.kind==='solar').length,4);
  assert.equal(rows.filter(r=>r.kind==='lunar').length,30);
  assert.ok(rows.every(r=>r.source.startsWith('https://eclipse.gsfc.nasa.gov/')||
    r.source.startsWith('https://www.eclipsewise.com/')));
  assert.ok(rows.every(r=>r.differenceSeconds!==null&&Number.isFinite(r.differenceSeconds)));
  assert.ok(rows.every(r=>r.pass===
    (r.differenceSeconds!==null&&Math.abs(r.differenceSeconds)<=r.toleranceSeconds)));
  assert.ok(rows.filter(r=>r.kind==='solar').every(r=>r.pass),
    `NASA 2001 local total solar ${NASA_NEW_SOLAR_REFERENCE.id} must retain contact accuracy`);
  // Deliberately do not assert all lunar rows pass: recorded unresolved
  // differences are benchmark findings, never silently erased or widened.
});

test('Phase8 Drik: three independent city-dates including Australian DST and 24+ hour Varjyam',()=>{
  const cases=comparePhase8DrikPanchang();
  assert.deepEqual(cases.map(c=>c.id),[
    'mumbai-2026-11-04','delhi-2026-11-15','sydney-2026-11-07-dst']);
  assert.equal(cases.flatMap(c=>c.times).length,38);
  assert.ok(cases.every(c=>c.tithi.pass&&c.nakshatra.pass));
  assert.ok(cases.flatMap(c=>c.times).every(r=>r.pass));
  assert.ok(cases[1].times.find(t=>t.event==='varjyamStart')!.actualLocalDecimal!>24);
  assert.equal(cases[2].location.timezoneId,'Australia/Sydney');
});

test('Phase8 royal record: nine independent Swiss sidereal positions and both Nadi geometry schemes',()=>{
  assert.equal(PUBLIC_WILLIAM_CASE.birthUTC,'1982-06-21T20:03:00Z');
  assert.equal(PUBLIC_WILLIAM_CASE.events.length,4);
  assert.ok(PUBLIC_WILLIAM_CASE.sourceBirth.includes('royal.uk'));
  const rows=phase8NadiIndependentCase();
  assert.equal(rows.positions.length,9);
  assert.ok(rows.positions.every(p=>p.signMatches));
  assert.ok(rows.geometries.every(g=>g.geometryMatches));
  assert.equal(rows.historicalEventPredictionValidation,false);
});

test('Phase8 BTR: four pre-fixed blind shifts + no-events control disclose accuracy and dangerous exact claims',()=>{
  const rows=phase8BtrBlindPerturbations();
  assert.deepEqual(rows.map(r=>r.shiftMinutes),[-20,-10,10,20]);
  assert.ok(rows.every(r=>r.knownEvents===4&&r.testedCandidates===51));
  assert.ok(rows.every(r=>Number.isFinite(r.actualAbsoluteErrorSeconds)));
  const control=phase8BtrNoEventsControl();
  assert.equal(control.eventCount,0);
  assert.equal(control.exactClaimAllowed,false);
  const reported=phase8ControlledCaseSummary();
  assert.equal(reported.btr.trials,4);
  assert.equal(reported.btr.unsupportedExactClaims,
    rows.filter(r=>r.exactClaimAllowed&&!r.recoveredWithinTwoMinutes).length);
  assert.equal(reported.nadi.eventPredictionValidated,false);
  // This test checks reporting integrity, NOT the false claim's acceptability.
  // If the app changes, regenerate the report and reassess all outcomes.
});

test('Phase8 full report never silently treats known astronomical or BTR mismatches as successful',()=>{
  const matrix=phase8IndependentSummary();
  for(const area of [matrix.swiss.longitude,matrix.swiss.house3D,
    matrix.swiss.ayanamsha,matrix.eclipses,matrix.panchang.timings]){
    assert.equal(area.total,area.passed+area.failed);
  }
  assert.ok(matrix.details.eclipses.every(row=>
    row.pass===((row.differenceSeconds!==null)&&
      Math.abs(row.differenceSeconds)<=row.toleranceSeconds)));
  assert.ok(matrix.details.panchang.every(row=>row.source.startsWith('https://')));
  const readiness=phase8ReleaseReadiness();
  assert.equal(readiness.status,'VALIDATION_BLOCKERS_DETECTED');
  assert.equal(readiness.btrExactTimeClaimIndependentlySupported,false);
  assert.equal(readiness.safeToClaimAllPrecise,false);
  assert.ok(readiness.issues.some(i=>i.includes('BTR')));
});
