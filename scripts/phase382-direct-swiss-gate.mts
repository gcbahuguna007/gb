/**
 * Phase382 DIRECT RUNTIME: invoke the real installed Astronomy Engine through
 * production `calculateVedicPlanets`, `getSiderealMoonLongitude`, and
 * `calculateDailyPanchang`, then compare against independent Swiss fixtures.
 *
 * Requires Node >=24.12, npm ci, and tsx. Run via `npm run verify:phase382:direct`.
 * The report must NEVER be marked PASS from fixture-only checks.
 */
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {calculateVedicPlanets, calculateDailyPanchang, getSiderealMoonLongitude,
  type AyanamshaSystemChoice} from '../src/engine/astronomy.ts';
import {
  comparePhase382Observation, summarizePhase382Observations, PHASE382_LIMITS, PHASE382_EXPECTED_COUNTS
} from './phase382-direct-comparison.mjs';

interface MoonReference {
  id: string; utc: string;
  sidereal: {mode: AyanamshaSystemChoice; swissSiderealMoonDeg: number}[];
}
interface SolarReference {
  cityHindi: string; localDate: string; timezoneId: string; latitude: number; longitude: number;
  visibleSunriseUtcMs: number; hinduSunriseUtcMs: number; previousHinduSunriseUtcMs: number;
}
interface ElevationReference {
  cityHindi: string; date: string; timezoneId: string; latitude: number; longitude: number;
  swiss1500mUtcMs: number; swissRecalculatedSeaLevelUtcMs: number;
}
const moonData = JSON.parse(readFileSync(new URL('../validation/phase379SwissApparentMoonReference.json', import.meta.url),'utf8')) as {source:string;cases:MoonReference[]};
const solarData = JSON.parse(readFileSync(new URL('../src/tests/fixtures/phase377SwissHinduSunriseReferences.json', import.meta.url),'utf8')) as {reference:string;cases:SolarReference[]};
const elevationData = JSON.parse(readFileSync(new URL('../validation/phase376SwissElevationIndependentResults.json', import.meta.url),'utf8')) as {cases:ElevationReference[]};
if (!/PySwissEph/.test(moonData.source) || !/Swiss Ephemeris/.test(solarData.reference) ||
    moonData.cases.length !== 12 || solarData.cases.length !== 24 || elevationData.cases.length !== 12 ||
    !moonData.cases.every(x=>x.sidereal.length===4)) {
  throw new Error('Phase382 Swiss independent fixtures missing, changed, or incomplete; fail closed.');
}
const solarUnique=solarData.cases.filter((_,i)=>i%2===0);
const samples: ReturnType<typeof comparePhase382Observation>[]=[];
const reportPath=resolve(process.env.PHASE382_EVIDENCE_PATH || 'validation/phase382-direct-runtime-evidence.json');
function observe(group:string,id:string,actual:number,reference:number,tolerance:number,unit:'seconds'|'arcminutes',circular=false,problem?:unknown) {
  samples.push(comparePhase382Observation({group,id,actual,reference,tolerance,unit,circular,
    problem:problem instanceof Error ? problem.message : problem ? String(problem) : null}));
}

for(const item of moonData.cases) {
  for(const ref of item.sidereal) {
    const id=`${item.id}/${ref.mode}`;
    let chartLongitude=Number.NaN;
    let accessorLongitude=Number.NaN;
    let error:string|undefined;
    try {
      const birth=new Date(item.utc);
      const chart=calculateVedicPlanets(birth,28.6139,77.209,ref.mode);
      const lunar=chart.planets.find(x=>x.id==='moon');
      if(!lunar) throw new Error('Missing Moon in production natal chart');
      chartLongitude=lunar.longitude;
      accessorLongitude=getSiderealMoonLongitude(birth,ref.mode);
    } catch(e) {error=e instanceof Error?e.message:String(e);}
    observe('moon-vs-swiss',id,chartLongitude,ref.swissSiderealMoonDeg,PHASE382_LIMITS.moonSwissArcMinutes,'arcminutes',true,error);
    observe('moon-chart-vs-panchang',id,accessorLongitude,Number.isFinite(chartLongitude)?chartLongitude:0,
      PHASE382_LIMITS.moonInternalArcMinutes,'arcminutes',true,error);
  }
}

for (const entry of solarUnique) {
  const id=`${entry.cityHindi}/${entry.localDate}`;
  let visible=Number.NaN, hindu=Number.NaN, previous=Number.NaN;
  let error:string|undefined;
  try {
    const daily=calculateDailyPanchang(entry.localDate, entry.latitude, entry.longitude, undefined, entry.timezoneId);
    const events=daily.astronomicalTimestamps;
    if (!events?.sunriseObserved || !events.hinduSunriseObserved || !events.previousHinduSunriseObserved) {
      throw new Error('Production app did not observe all three solar events');
    }
    visible=events.sunriseMs;
    hindu=events.hinduSunriseMs ?? Number.NaN;
    previous=events.previousHinduSunriseMs ?? Number.NaN;
    if (!(hindu>visible)) throw new Error('Hindu solar-centre sunrise must follow visible sunrise');
  } catch(e) {error=e instanceof Error?e.message:String(e);}
  observe('sunrise-visible-vs-swiss',id,visible/1000,entry.visibleSunriseUtcMs/1000,
    PHASE382_LIMITS.visibleSunriseSeconds,'seconds',false,error);
  observe('sunrise-hindu-vs-swiss',id,hindu/1000,entry.hinduSunriseUtcMs/1000,
    PHASE382_LIMITS.hinduSunriseSeconds,'seconds',false,error);
  observe('sunrise-previous-hindu-vs-swiss',id,previous/1000,entry.previousHinduSunriseUtcMs/1000,
    PHASE382_LIMITS.hinduSunriseSeconds,'seconds',false,error);
}

for (const entry of elevationData.cases) {
  const id=`${entry.cityHindi}/${entry.date}/1500m`;
  let raised=Number.NaN;
  let error:string|undefined;
  try {
    const daily=calculateDailyPanchang(entry.date,entry.latitude,entry.longitude,undefined,entry.timezoneId,1500);
    if (!daily.astronomicalTimestamps?.sunriseObserved ||
        daily.calculationSettings?.observerElevationMeters !== 1500 ||
        daily.calculationSettings?.observerElevationSource !== 'explicit-user-value') {
      throw new Error('Production app did not apply explicit 1500 m observer elevation');
    }
    raised=daily.astronomicalTimestamps.sunriseMs;
  } catch(e) {error=e instanceof Error?e.message:String(e);}
  observe('sunrise-1500m-vs-swiss',id,raised/1000,entry.swiss1500mUtcMs/1000,
    PHASE382_LIMITS.raisedSunriseSeconds,'seconds',false,error);
}

const summary=summarizePhase382Observations(samples,PHASE382_EXPECTED_COUNTS);
const evidence={
  phase:382,verification:'REAL_APPLICATION_ASTRONOMY_ENGINE_VS_INDEPENDENT_SWISS',
  generatedAtUtc:new Date().toISOString(),nodeVersion:process.version,
  source:'Production calculateVedicPlanets / getSiderealMoonLongitude / calculateDailyPanchang; no mocked astronomy',
  reference:'Swiss Ephemeris 2.10.03/Moshier independent archived reference',
  warning:'Cross-engine tolerances are QA alert thresholds, not observational accuracy guarantees.',
  thresholds:PHASE382_LIMITS, ...summary, samples
};
mkdirSync(dirname(reportPath),{recursive:true});
writeFileSync(reportPath,JSON.stringify(evidence,null,2)+'\n','utf8');
console.log(`Phase382 REAL Astronomy Engine: ${summary.status}; measurements ${summary.totalMeasured}/${summary.totalExpected}`);
for(const [key,group] of Object.entries(summary.groups)) {
  console.log(`  ${key}: ${(group as {passing:number;expected:number;maxDifference:number|null}).passing}/${(group as {expected:number}).expected}; max=${(group as {maxDifference:number|null}).maxDifference ?? 'unavailable'}`);
}
console.log(`Evidence: ${reportPath}`);
if (summary.status !== 'PASS') process.exitCode=1;
