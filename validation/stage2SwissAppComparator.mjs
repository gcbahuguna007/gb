/**
 * JGB-031: independent numeric comparison of actual calculateVedicPlanets()
 * exports against pre-existing Swiss/Moshier synthetic reference data.
 * This module has no app/NPM dependencies and never synthesizes app results.
 */
import {createHash} from 'node:crypto';

export const REFERENCE_FORMAT='jgb-stage2-independent-swiss-reference-v1';
export const APP_FORMAT='jgb-stage2-app-position-export-v1';
const physical=['sun','moon','mars','mercury','jupiter','venus','saturn'];
const nodes=['rahu_mean','ketu_mean','rahu_true','ketu_true'];
const bodies=[...physical,...nodes];
const keys=['lagnaLongitudeSidereal',...bodies];
export const referenceSha256=raw=>createHash('sha256').update(raw,'utf8').digest('hex');
const isFiniteLongitude=x=>typeof x==='number' && Number.isFinite(x)&&x>=0&&x<360;
const distance=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
const coordinatesMatch=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-9;
const ensure=(condition,message)=>{if(!condition)throw Error(message);};
function checkSamples(samples, kind){
 ensure(Array.isArray(samples)&&samples.length===132,`${kind}: exactly 132 samples required`);
 const ids=new Set();
 for(const s of samples){
  ensure(s&&typeof s==='object'&&typeof s.id==='string'&&s.id.length>0,`${kind}: missing chart ID`);
  ensure(!ids.has(s.id),`${kind}: duplicate chart ${s.id}`);ids.add(s.id);
  ensure(typeof s.utc==='string'&&!Number.isNaN(Date.parse(s.utc))&&s.utc.endsWith('Z'),`${kind}: bad UTC ${s.id}`);
  ensure(typeof s.latitude==='number'&&Math.abs(s.latitude)<=90&&typeof s.longitude==='number'&&Math.abs(s.longitude)<=180,`${kind}: bad coordinates ${s.id}`);
  ensure(s.planets&&typeof s.planets==='object',`${kind}: missing planets ${s.id}`);
  for(const k of keys){const val=k==='lagnaLongitudeSidereal'?s[k]:s.planets[k];
   ensure(isFiniteLongitude(val),`${kind}: invalid/missing ${k} in ${s.id}`);
  }
  ensure(Object.keys(s.planets).length===bodies.length,`${kind}: wrong planet set in ${s.id}`);
 }
 return new Map(samples.map(s=>[s.id,s]));
}
/**
 * Always fail closed: missing/partial/wrong-origin exports never count as PASS.
 * Tolerances are provisional engineering thresholds, not astrology validation.
 */
export function compareSwissApp(reference,app,{referenceRaw,physicalTolerance=0.10,nodeTolerance=0.50,ascendantTolerance=0.10}={}){
 ensure(typeof referenceRaw==='string'&&referenceRaw.length>0,'raw reference file is required');
 ensure(reference?.format===REFERENCE_FORMAT,'wrong Swiss reference format');
 ensure(reference?.count===132&&reference?.containsPersonalData===false,'wrong Swiss reference metadata');
 ensure(app?.format===APP_FORMAT&&app?.sourceEngine==='calculateVedicPlanets','actual app exporter format required');
 ensure(app?.count===132&&app?.containsPersonalData===false,'wrong app export metadata');
 ensure(app?.referenceSha256===referenceSha256(referenceRaw),'app export is tied to a different reference file');
 for(const [label,tolerance] of Object.entries({physicalTolerance,nodeTolerance,ascendantTolerance}))
  ensure(typeof tolerance==='number'&&Number.isFinite(tolerance)&&tolerance>0&&tolerance<30,`invalid ${label}`);
 const ref=checkSamples(reference.samples,'reference');
 const actual=checkSamples(app.samples,'app');
 ensure(actual.size===ref.size,'app and reference case count differs');
 const comparisons=[];
 for(const [id,s] of ref){
  const a=actual.get(id);ensure(a,`missing app chart ${id}`);
  ensure(a.utc===s.utc&&coordinatesMatch(a.latitude,s.latitude)&&coordinatesMatch(a.longitude,s.longitude),`chart identity mismatch ${id}`);
  for(const k of keys){
   const expected=k==='lagnaLongitudeSidereal'?s[k]:s.planets[k];
   const observed=k==='lagnaLongitudeSidereal'?a[k]:a.planets[k];
   const tolerance=k==='lagnaLongitudeSidereal'?ascendantTolerance:nodes.includes(k)?nodeTolerance:physicalTolerance;
   const errorDegrees=distance(expected,observed);
   comparisons.push({id,field:k,expected,observed,errorDegrees,tolerance,pass:errorDegrees<=tolerance});
  }
 }
 const failures=comparisons.filter(x=>!x.pass);
 const worst=[...comparisons].sort((a,b)=>b.errorDegrees-a.errorDegrees).slice(0,25);
 const byField=Object.fromEntries(keys.map(field=>{
  const values=comparisons.filter(x=>x.field===field);
  return [field,{count:values.length,failed:values.filter(x=>!x.pass).length,
   maxErrorDegrees:Math.max(...values.map(x=>x.errorDegrees))}];
 }));
 return {format:'jgb-stage2-swiss-app-comparison-v1',status:failures.length?'FAIL':'PASS',
  interpretation:'PROVISIONAL_ENGINEERING_TOLERANCES_NOT_EXPERT_APPROVAL',
  comparedActualAppCases:ref.size,comparedValues:comparisons.length,failedValues:failures.length,
  tolerancesDegrees:{physical:physicalTolerance,node:nodeTolerance,ascendant:ascendantTolerance},
  sourceReferenceSha256:referenceSha256(referenceRaw),byField,
  failures:failures.slice(0,250),failuresTruncated:failures.length>250,worst};
}
