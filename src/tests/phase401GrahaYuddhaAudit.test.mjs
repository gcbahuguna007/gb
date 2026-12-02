import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  inspectGrahaYuddhaCandidatesPhase401,
  projectReviewedGrahaYuddhaPhase401,
  GRAHA_YUDDHA_REVIEW_ORB_DEGREES_PHASE401
} from '../engine/shadbalaGrahaYuddhaPhase401.mjs';
const base = resolve(dirname(fileURLToPath(import.meta.url)),'..');
const text = rel => readFileSync(resolve(base,rel),'utf8');
const fixtures = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'fixtures/phase401SwissGrahaYuddha.json'),'utf8'));
const planets = (overrides={}) => ['mars','mercury','jupiter','venus','saturn'].map((id,i)=>({id,longitude:(overrides[id] ?? i*50),latitude:0.5+i*0.1}));
const pairKey = x => [x.firstPlanetId,x.secondPlanetId].sort().join('/');

test('401: independent Swiss ephemeris samples identify expected near-1-degree candidate pairs',()=>{
  assert.match(fixtures.provenance.calculator,/swisseph/);
  for (const c of fixtures.cases) {
    const ledger=inspectGrahaYuddhaCandidatesPhase401(c.planets);
    assert.deepEqual(ledger.candidates.map(pairKey).sort(),
      c.expectedCandidatePairs.map(p=>p.slice().sort().join('/')).sort(),c.utc);
    assert.equal(ledger.appliedToShadbala,false);
  }
});
test('401: 359.7 and 0.2 degrees are only 0.5 apart across the Aries boundary',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets({mars:359.7,mercury:0.2}));
  assert.equal(ledger.candidates.length,1);
  assert.equal(ledger.candidates[0].longitudeSeparationDegrees,0.5);
  assert.equal(ledger.candidates[0].decisionStatus,'WINNER_REVIEW_REQUIRED');
});
test('401: exactly one degree is included; 1.0000001 is excluded without premature rounding',()=>{
  assert.equal(GRAHA_YUDDHA_REVIEW_ORB_DEGREES_PHASE401,1);
  assert.equal(inspectGrahaYuddhaCandidatesPhase401(planets({mars:0,mercury:1})).candidates.length,1);
  assert.equal(inspectGrahaYuddhaCandidatesPhase401(planets({mars:0,mercury:1.0000001})).candidates.length,0);
});
test('401: far-apart pairs do not invent planetary wars or a yuddha transfer',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets());
  assert.equal(ledger.status,'NO_CLOSE_PAIR');
  assert.equal(ledger.candidates.length,0);
  assert.equal(projectReviewedGrahaYuddhaPhase401({ledger, firstPlanetId:'mars',secondPlanetId:'jupiter',
    firstPreWarVirupas:500,secondPreWarVirupas:350,winnerId:'mars',sourceReference:'book:chapter:line',winnerMethod:'INDEPENDENT_OBSERVATION'}).reason,'NO_CLOSE_PAIR_FOR_THESE_GRAHAS');
});
test('401: longitude is a screening criterion, neither latitude nor greater strength silently decides victor',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets({mars:10,mercury:10.5}));
  assert.equal(ledger.candidates[0].latitudeEvidence,'AVAILABLE_NOT_WINNER_PROOF');
  assert.equal(projectReviewedGrahaYuddhaPhase401({ledger,firstPlanetId:'mars',secondPlanetId:'mercury',
    firstPreWarVirupas:500,secondPreWarVirupas:300}).reason,'INDEPENDENT_WINNER_DECISION_REQUIRED');
});
test('401: even explicit winner requires a documented method and source, never automatic certification',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets({mars:10,mercury:10.5}));
  const values={ledger,firstPlanetId:'mars',secondPlanetId:'mercury',firstPreWarVirupas:400,secondPreWarVirupas:350,winnerId:'mercury'};
  assert.equal(projectReviewedGrahaYuddhaPhase401(values).reason,'DOCUMENTED_WINNER_PROVENANCE_REQUIRED');
  const preview=projectReviewedGrahaYuddhaPhase401({...values,sourceReference:'Independent manual chapter review',winnerMethod:'EDITION_LOCKED_CLASSICAL_RULE'});
  assert.equal(preview.status,'DOCUMENTED_BUT_UNCERTIFIED_PROJECTION');
  assert.equal(preview.differenceVirupas,50);
  assert.deepEqual(preview.adjustments,{mercury:50,mars:-50});
  assert.equal(preview.projectedTotals.mars,350);
  assert.equal(preview.projectedTotals.mercury,400);
  assert.equal(preview.appliedToShadbala,false);
  assert.equal(preview.sourceVerified,false);
});
test('401: missing latitude is visible, not invented as zero or used as an imaginary winner',()=>{
  const pp=planets({mars:10,mercury:10.25});delete pp[1].latitude;
  const ledger=inspectGrahaYuddhaCandidatesPhase401(pp);
  assert.equal(ledger.candidates[0].secondLatitudeDegrees,null);
  assert.equal(ledger.candidates[0].latitudeEvidence,'MISSING');
});
test('401: three close tara grahas require multi-party review, never double-apply a strength difference',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets({mars:10,mercury:10.3,jupiter:10.6}));
  assert.equal(ledger.candidates.length,3);
  assert.equal(ledger.status,'OVERLAPPING_CANDIDATES_REVIEW_REQUIRED');
  assert.deepEqual(ledger.overlappingIds,['jupiter','mars','mercury']);
  const attempt=projectReviewedGrahaYuddhaPhase401({ledger,firstPlanetId:'mars',secondPlanetId:'mercury',
    firstPreWarVirupas:300,secondPreWarVirupas:400,winnerId:'mercury',sourceReference:'Independent source review',winnerMethod:'EDITION_LOCKED_CLASSICAL_RULE'});
  assert.equal(attempt.reason,'OVERLAPPING_WARS_NEED_EXPERT_PRECEDENCE');
});
test('401: invalid, duplicated, transit and out-of-scope natal inputs are rejected',()=>{
  for (const mutator of [
    pp=>{pp[0].longitude=NaN},pp=>{pp[1].latitude=Infinity},
    pp=>{pp[0].id='sun'},pp=>{pp[1].id='mars'},
    pp=>{pp[0].isTransitOverlay=true},pp=>{pp.pop()}
  ]) {const pp=planets();mutator(pp); assert.throws(()=>inspectGrahaYuddhaCandidatesPhase401(pp),RangeError);}
});
test('401: invalid or negative Shadbala values cannot produce projected transfer',()=>{
  const ledger=inspectGrahaYuddhaCandidatesPhase401(planets({mars:10,mercury:10.4}));
  const baseArgs={ledger,firstPlanetId:'mars',secondPlanetId:'mercury',
    firstPreWarVirupas:200,secondPreWarVirupas:180,winnerId:'mars',sourceReference:'Source specific reference',winnerMethod:'INDEPENDENT_OBSERVATION'};
  assert.equal(projectReviewedGrahaYuddhaPhase401({...baseArgs,secondPreWarVirupas:-1}).reason,'VALID_PRE_WAR_VIRUPAS_REQUIRED');
  assert.equal(projectReviewedGrahaYuddhaPhase401({...baseArgs,firstPreWarVirupas:Infinity}).reason,'VALID_PRE_WAR_VIRUPAS_REQUIRED');
});
test('401: Shadbala source integrates war candidates but does not alter the original six-part total',()=>{
  const engine=text('engine/shadbalaEngine.ts');
  assert.match(engine,/inspectGrahaYuddhaCandidatesPhase401/);
  assert.match(engine,/grahaYuddhaOpponentIds: warOpponentIds/);
  assert.match(engine,/grahaYuddhaAdjustmentVirupas: candidateWars.length \? null : 0/);
  assert.match(engine,/grahaYuddhaAppliedToTotal: false/);
  assert.match(engine,/GRAHA_YUDDHA_WINNER_UNVERIFIED/);
  assert.match(engine,/sthanaBala \+ digBala \+ kalaBala \+ chestaBala \+ naisargikaBala \+ drikBala/);
});
test('401: UI, PDF and shared-cache key disclose pending adjustment without implying certification',()=>{
  const ui=text('components/KundliManagerView.tsx');const pdf=text('engine/pdfGeneratorEngine.ts');
  assert.match(ui,/phase401-graha-yuddha-review/);
  assert.match(ui,/विजेता एवं युद्धबल निर्धारण शेष/);
  // Phase460: Phase458/459 have one canonical getOrComputeDerived Shadbala cache site.
  assert.equal((ui.match(/\|shadbala:p402/g)||[]).length,1);
  assert.match(pdf,/ग्रहयुद्ध: संभावित युग्म मिले/);
  assert.match(pdf,/कुल षड्बल में युद्धबल समायोजन शामिल नहीं/);
});
