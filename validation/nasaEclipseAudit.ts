/** Independent dated NASA catalog greatest-eclipse comparisons.
 * Catalog times are TD/TT, not UTC. NASA / Astronomy Engine peak definitions
 * and Delta-T models can differ; event/category matching and time differences
 * are separately recorded instead of declaring all 50 perfectly identical.
 * Run: node --import tsx validation/nasaEclipseAudit.ts --write
 */
import * as Astronomy from 'astronomy-engine';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import {NASA_ECLIPSE_REFERENCES} from './nasaEclipseReference.ts';

export function buildNasaEclipseComparison(){
  return NASA_ECLIPSE_REFERENCES.map(ref=>{
    const catalogApproxUtcMs=Date.parse(`${ref.td}Z`)-ref.deltaTSeconds*1000;
    const searchStart=new Date(catalogApproxUtcMs-2*86400000);
    const result=ref.domain==='lunar'?Astronomy.SearchLunarEclipse(searchStart):
      Astronomy.SearchGlobalSolarEclipse(searchStart);
    const foundUtc=result.peak.date.toISOString();
    const diffSeconds=(result.peak.date.getTime()-catalogApproxUtcMs)/1000;
    const matchedEvent=Math.abs(diffSeconds)<12*3600;
    const matchedKind=ref.kind===result.kind;
    return {catalog:ref.catalog,domain:ref.domain,referenceKind:ref.kind,
      astronomyKind:result.kind,referenceGreatestTD:ref.td,
      catalogDeltaTSeconds:ref.deltaTSeconds,
      referenceApproxUTC:new Date(catalogApproxUtcMs).toISOString(),
      calculatedUTC:foundUtc,differenceSeconds:Number(diffSeconds.toFixed(3)),
      matchedEvent,matchedKind,
      status:matchedEvent&&matchedKind?'PASS':'REVIEW',
      source:ref.domain==='lunar'?
        'https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html':
        'https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html'};
  });
}

export function summarizeNasaEclipseComparison(){
  const rows=buildNasaEclipseComparison();
  const abs=rows.map(r=>Math.abs(r.differenceSeconds));
  const byType=Object.fromEntries(['lunar-total','lunar-partial','lunar-penumbral',
    'solar-total','solar-annular','solar-partial'].map(k=>{
    const relevant=rows.filter(r=>`${r.domain}-${r.referenceKind}`===k);
    return [k,{total:relevant.length,matchingKind:relevant.filter(r=>r.matchedKind).length,
      maxAbsTimeSeconds:Math.max(...relevant.map(r=>Math.abs(r.differenceSeconds)))}];
  }));
  return {source:'NASA GSFC Five Millennium Lunar & Solar Eclipse Catalogs, 2001–2100',
    validation:'NASA TD greatest minus catalog ΔT as approximate UT1; Astronomy Engine approximates UTC≈UT1',
    sampleCount:rows.length,eventMatches:rows.filter(r=>r.matchedEvent).length,
    kindMatches:rows.filter(r=>r.matchedKind).length,
    passed:rows.filter(r=>r.status==='PASS').length,
    medianAbsoluteDifferenceSeconds:[...abs].sort((a,b)=>a-b)[Math.floor(abs.length/2)],
    maxAbsoluteDifferenceSeconds:Math.max(...abs),byType,rows};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const result=summarizeNasaEclipseComparison();
  if(process.argv.includes('--write'))writeFileSync(new URL('./nasaEclipseAuditResults.json',import.meta.url),
    JSON.stringify(result,null,2)+'\n');
  console.log(`NASA independent 50: events ${result.eventMatches}/50, kinds ${result.kindMatches}/50; max |Δ| ${result.maxAbsoluteDifferenceSeconds}s; exact combined pass ${result.passed}/50`);
  if(result.eventMatches!==result.sampleCount)process.exitCode=1;
}
