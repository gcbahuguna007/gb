/** Phase383 archived upstream JS execution; NEVER a production-app runtime pass. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditPhase383UpstreamArchive} from '../../scripts/phase383-upstream-swiss-archive-audit.mjs';
const archive=JSON.parse(readFileSync(new URL('../../validation/phase383OfficialUpstreamAstronomyVersusSwiss.json',import.meta.url)));
const clone=()=>structuredClone(archive);

test('Phase383: official upstream source provenance explicitly excludes app runtime certification',()=>{
  assert.equal(archive.source.gitBlobSha,'b16e54660ee65df2947079b383d90bac06ee82bf');
  assert.equal(archive.type,'ISOLATED_OFFICIAL_UPSTREAM_ENGINE_EXECUTION_NOT_PRODUCTION_APP');
  assert.match(archive.source.url,/\/v2\.1\.19\/source\/js\/astronomy\.min\.js$/);
});

test('Phase383: Swiss comparison verifies all 48 reconstructed sidereal Moon measurements',()=>{
  const res=auditPhase383UpstreamArchive();
  assert.equal(res.moonCount,48);
  assert.equal(res.upstreamArchiveStatus,'PASS');
  assert.ok(res.maxDifferences.moonArcMinutes>0.90 && res.maxDifferences.moonArcMinutes<1);
  assert.equal(res.observations.filter(v=>v.kind==='upstream-moon-vs-swiss').length,48);
});

test('Phase383: Swiss comparison verifies 48 sunrise/previous/elevation observations',()=>{
  const res=auditPhase383UpstreamArchive();
  assert.equal(res.solarCount,48);
  assert.ok(res.maxDifferences.visibleSeconds<4);
  assert.ok(res.maxDifferences.hinduSeconds<1);
  assert.ok(res.maxDifferences.previousHinduSeconds<1);
  assert.ok(res.maxDifferences.elevated1500mSeconds<7);
  assert.equal(res.observationCount,96);
});

test('Phase383: sampled upstream observations NEVER certify imported production app modules',()=>{
  const result=auditPhase383UpstreamArchive();
  assert.equal(result.productionAppRuntimeStatus,'NOT_RUN');
  assert.equal(result.phase382DirectProductionGateStatus,'BLOCKED');
  assert.notEqual(result.upstreamArchiveStatus,result.productionAppRuntimeStatus);
});

test('Phase383: tampered moon or source identity fails closed',()=>{
  const tampered=clone(); tampered.moonCases[0].upstreamApparentTropicalDeg+=0.01;
  assert.throws(()=>auditPhase383UpstreamArchive({archive:tampered}),/transform changed|tampered/);
  const provenance=clone(); provenance.source.gitBlobSha='unknown';
  assert.throws(()=>auditPhase383UpstreamArchive({archive:provenance}),/provenance/);
});

test('Phase383: missing sunrise and drifted independent Swiss reference fail closed',()=>{
  const missing=clone(); missing.sunriseCases.pop();
  assert.throws(()=>auditPhase383UpstreamArchive({archive:missing}),/cardinality/);
  const drifted=clone(); drifted.sunriseCases[0].swissReference.hindu+=100;
  assert.throws(()=>auditPhase383UpstreamArchive({archive:drifted}),/Solar archive mismatch/);
});

test('Phase383: altered apparent Moon output with matching archive transform triggers threshold FAIL',()=>{
  const changed=clone();
  // Keep internal upstream/transform pair consistent to demonstrate the actual
  // independent Swiss tolerance is enforced, not merely a stored pass flag.
  changed.moonCases[0].upstreamApparentTropicalDeg+=0.1;
  for (const row of changed.moonCases[0].modes) row.upstreamReconstructedAppSiderealMoonDeg=(row.upstreamReconstructedAppSiderealMoonDeg+0.1)%360;
  const r=auditPhase383UpstreamArchive({archive:changed});
  assert.equal(r.upstreamArchiveStatus,'FAIL');
  assert.ok(r.failures.length>=4);
});

test('Phase383: CI requires archive arithmetic and LIVE app checks as distinct gates',()=>{
  const ci=readFileSync(new URL('../../.github/workflows/phase382-astronomy-swiss-runtime.yml',import.meta.url),'utf8');
  const packageJson=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url)));
  assert.match(ci,/verify:phase383:upstream-archive/);
  assert.match(ci,/phase383-upstream-swiss-archive-audit\.mjs/);
  assert.match(ci,/verify:phase382:direct/);
  assert.ok(ci.indexOf('verify:phase383:upstream-archive')<ci.indexOf('verify:phase382:direct'));
  assert.ok(packageJson.scripts['verify:phase383:upstream-archive']);
});
