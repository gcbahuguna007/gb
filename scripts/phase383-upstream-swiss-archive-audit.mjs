/**
 * Phase383: compare observed output from independently executed OFFICIAL
 * Astronomy Engine v2.1.19 JS against archived independent Swiss references.
 * IMPORTANT: Does NOT import or execute the production astronomy.ts module.
 * An UPSTREAM_PASS must never be reported as an APP_RUNTIME_PASS.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { siderealMoonFromApparentTropical } from '../src/engine/moonNakshatraPrecision.mjs';
import { PHASE382_LIMITS } from './phase382-direct-comparison.mjs';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const requiredModes = ['Lahiri','Raman','KP_Old','KP_New'];
const solarKeys = ['visible','hindu','previousHindu','elevated1500m'];
const tolerances = [PHASE382_LIMITS.visibleSunriseSeconds, PHASE382_LIMITS.hinduSunriseSeconds,
  PHASE382_LIMITS.hinduSunriseSeconds, PHASE382_LIMITS.raisedSunriseSeconds];

function getLiveAyanamshaCoefficients() {
  const source = readFileSync(new URL('../src/engine/astronomy.ts', import.meta.url), 'utf8');
  const section = source.match(/const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS\s*=\s*\{([\s\S]*?)\}\s+as const;/);
  if (!section) throw new Error('Production ayanamsha coefficients missing: cannot audit upstream results');
  const coeff = {};
  for (const match of section[1].matchAll(/\b(Lahiri|Raman|KP_Old|KP_New):\s*\[([^\]]+)\]/g)) {
    const numbers = match[2].split(',').map(Number);
    if (numbers.length !== 5 || !numbers.every(Number.isFinite)) throw new Error('Invalid production ayanamsha coefficients');
    coeff[match[1]] = numbers;
  }
  if (Object.keys(coeff).length !== requiredModes.length) throw new Error('Production ayanamsha mode coverage changed');
  return coeff;
}

function rejectDuplicate(seen, key) {
  if (seen.has(key)) throw new Error(`Duplicate comparison identity: ${key}`);
  seen.add(key);
}
function closeEnough(actual, expected, tolerance=1e-9) {
  return Number.isFinite(actual) && Number.isFinite(expected) && Math.abs(actual-expected) <= tolerance;
}
function angularMinutes(actual,reference) {
  return Math.abs(((actual-reference+540)%360)-180)*60;
}

export function auditPhase383UpstreamArchive({archive, moonReference, solarReference, elevationReference, coeff=getLiveAyanamshaCoefficients()} = {}) {
  archive ??= read('../validation/phase383OfficialUpstreamAstronomyVersusSwiss.json');
  moonReference ??= read('../validation/phase379SwissApparentMoonReference.json');
  solarReference ??= read('../src/tests/fixtures/phase377SwissHinduSunriseReferences.json');
  elevationReference ??= read('../validation/phase376SwissElevationIndependentResults.json');
  if (archive.phase !== 383 || archive.type !== 'ISOLATED_OFFICIAL_UPSTREAM_ENGINE_EXECUTION_NOT_PRODUCTION_APP' ||
      archive.source?.gitBlobSha !== 'b16e54660ee65df2947079b383d90bac06ee82bf' ||
      archive.moonCases?.length !== 12 || archive.sunriseCases?.length !== 12 ||
      moonReference.cases?.length !== 12 || solarReference.cases?.length !== 24 || elevationReference.cases?.length !== 12) {
    throw new Error('Phase383 upstream provenance or independent Swiss fixture cardinality changed; cannot certify archive');
  }
  const observations = [];
  const failures = [];
  const seen = new Set();
  const max = {moonArcMinutes:0,visibleSeconds:0,hinduSeconds:0,previousHinduSeconds:0,elevated1500mSeconds:0};
  for (let i=0;i<12;i++) {
    const app = archive.moonCases[i];
    const reference = moonReference.cases[i];
    if (app.id !== reference.id || app.utc !== reference.utc || app.modes.length !== 4) {
      throw new Error(`Phase383 Moon case mismatch at index ${i}`);
    }
    const jd = reference.jdUT;
    const t=(jd-2451545)/36525;
    for(let j=0;j<4;j++) {
      const pair=app.modes[j], target=reference.sidereal[j];
      if(pair.mode !== requiredModes[j] || pair.mode !== target.mode) throw new Error('Moon mode order mismatch');
      if(!closeEnough(pair.swissSiderealMoonDeg,target.swissSiderealMoonDeg)) throw new Error('Moon Swiss value drift');
      const [a,b,c,d,e]=coeff[pair.mode];
      const ayan=a+t*(b+t*(c+t*(d+t*e)));
      const calc=siderealMoonFromApparentTropical(app.upstreamApparentTropicalDeg,ayan,app.upstreamNutationDeg);
      if(!closeEnough(calc,pair.upstreamReconstructedAppSiderealMoonDeg,1e-7)) throw new Error('Moon transform changed or upstream archive tampered');
      const delta=angularMinutes(calc,target.swissSiderealMoonDeg);
      const passed=delta<=PHASE382_LIMITS.moonSwissArcMinutes;
      const id=`${app.id}/${pair.mode}`;
      rejectDuplicate(seen,`moon/${id}`);
      observations.push({kind:'upstream-moon-vs-swiss',id,difference:delta,unit:'arcminutes',limit:PHASE382_LIMITS.moonSwissArcMinutes,passed});
      max.moonArcMinutes=Math.max(max.moonArcMinutes,delta);
      if(!passed) failures.push({id,difference:delta,limit:PHASE382_LIMITS.moonSwissArcMinutes});
    }
  }
  const swissSolar=solarReference.cases.filter((_,i)=>i%2===0);
  for (let i=0;i<12;i++) {
    const entry=archive.sunriseCases[i], ref=swissSolar[i], elev=elevationReference.cases[i];
    if(entry.cityHindi!==ref.cityHindi || entry.localDate!==ref.localDate ||
        entry.cityHindi!==elev.cityHindi || entry.localDate!==elev.date) throw new Error(`Solar city/date mismatch at index ${i}`);
    const swissVals=[ref.visibleSunriseUtcMs,ref.hinduSunriseUtcMs,ref.previousHinduSunriseUtcMs,elev.swiss1500mUtcMs];
    const maxKeys=['visibleSeconds','hinduSeconds','previousHinduSeconds','elevated1500mSeconds'];
    for (let j=0;j<solarKeys.length;j++) {
      const key=solarKeys[j],id=`${entry.cityHindi}/${entry.localDate}/${key}`;
      const actual=entry.upstream?.[key], expected=swissVals[j], archivedRef=entry.swissReference?.[key];
      if (!Number.isFinite(actual) || !closeEnough(archivedRef,expected,0.0001)) throw new Error(`Solar archive mismatch: ${id}`);
      const delta=Math.abs(actual-expected)/1000, limit=tolerances[j], passed=delta<=limit;
      rejectDuplicate(seen,`solar/${id}`);
      observations.push({kind:`upstream-${key}-vs-swiss`,id,difference:delta,unit:'seconds',limit,passed});
      max[maxKeys[j]]=Math.max(max[maxKeys[j]],delta);
      if(!passed) failures.push({id,difference:delta,limit});
    }
  }
  if(observations.length!==96) throw new Error('Expected exactly 96 independent upstream comparisons');
  return {
    phase:383,
    evidenceClassification:'ISOLATED_UPSTREAM_JS_EXECUTION_ARCHIVE_NOT_APPLICATION_RUNTIME',
    upstreamArchiveStatus:failures.length?'FAIL':'PASS',
    productionAppRuntimeStatus:'NOT_RUN',
    phase382DirectProductionGateStatus:'BLOCKED',
    upstreamSourceSha:archive.source.gitBlobSha,
    observationCount:observations.length,
    moonCount:48,
    solarCount:48,
    maxDifferences:max,
    failures,
    observations
  };
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const result=auditPhase383UpstreamArchive();
    const reportPath=resolve(process.env.PHASE383_EVIDENCE_PATH || 'validation/phase383UpstreamArchiveVerification.json');
    writeFileSync(reportPath,JSON.stringify(result,null,2)+'\n');
    console.log(`Phase383 independent upstream archive: ${result.upstreamArchiveStatus} (${result.observationCount} observations); production app: ${result.productionAppRuntimeStatus}.`);
    console.log(`Max Moon: ${result.maxDifferences.moonArcMinutes.toFixed(4)} arcmin; visible/hindu/prev/1500m: ${['visibleSeconds','hinduSeconds','previousHinduSeconds','elevated1500mSeconds'].map(k=>result.maxDifferences[k].toFixed(3)).join('/')} seconds.`);
    console.log(`Evidence: ${reportPath}`);
    if (result.upstreamArchiveStatus!=='PASS') process.exitCode=1;
  } catch(e) {
    console.error('Phase383 upstream archive verification FAILED:',e instanceof Error?e.message:String(e));
    process.exitCode=1;
  }
}
