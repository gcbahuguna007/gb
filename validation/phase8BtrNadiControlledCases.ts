/**
 * Held-out public case: birth time from the Royal Family's official biography;
 * life events independently dated in its official public biography.
 * No predictive validity or spiritual/causal claims are implied by BNN edges.
 * Run: node --import tsx validation/phase8BtrNadiControlledCases.ts --write
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {calculateVedicPlanets,normalizeSignedDeg} from '../src/engine/astronomy.ts';
import {calculateBirthTimeRectification,type BTREventInput} from '../src/engine/btrEngine.ts';
import {analyzeBhriguNandiNadi,type BNNRuleSet} from '../src/engine/bhriguNandiNadiEngine.ts';

export const PUBLIC_WILLIAM_CASE={
  id:'1982-prince-william',name:'Prince William, Prince of Wales',
  sourceBirth:'https://www.royal.uk/the-prince-of-wales',
  sourceEvents:'https://www.royal.uk/the-princess-of-wales?os=0&page=1',
  birthUTC:'1982-06-21T20:03:00Z',
  evidenceClock:'21 June 1982, 9:03 PM BST (UTC+01), St Mary’s Paddington',
  timezone:'Europe/London',latitude:51.516,longitude:-0.175,
  gender:'Male' as const,offsetHoursAtBirth:1,
  events:[
    {event:'Marriage, 29 April 2011',eventType:'marriage',approxYear:2011,month:4,day:29},
    {event:'Birth of Prince George, 22 July 2013',eventType:'childbirth',approxYear:2013,month:7,day:22},
    {event:'Birth of Princess Charlotte, 2 May 2015',eventType:'childbirth',approxYear:2015,month:5,day:2},
    {event:'Birth of Prince Louis, 23 April 2018',eventType:'childbirth',approxYear:2018,month:4,day:23}
  ] as BTREventInput[]
};

const swiss=JSON.parse(readFileSync(new URL('./phase8SwissHoldoutReference.json',import.meta.url),'utf8')) as {
  version:string;cases:{id:string;utc:string;planets:{id:string;siderealLongitude:number}[]}[]};

function relationsFromReference(planets:{id:string;siderealLongitude:number}[],ruleSet:BNNRuleSet){
  const signs=planets.map(p=>({id:p.id,sign:Math.floor(p.siderealLongitude/30)}));
  const result:string[]=[];
  for(let i=0;i<signs.length;i++)for(let j=i+1;j<signs.length;j++){
    const a=signs[i],b=signs[j];
    const d=Math.min(Math.abs(a.sign-b.sign),12-Math.abs(a.sign-b.sign));
    const category=d===0?'युति':d===4?'त्रिकोण':
      d===6&&ruleSet==='rao-hierarchy'?'सप्तम':
      d===2&&ruleSet==='rao-hierarchy'?'तृतीय-एकादश':
      d===1&&ruleSet==='rao-hierarchy'?'द्वितीय-द्वादश':null;
    if(category)result.push(`${a.id}|${b.id}|${category}`);
  }
  return result.sort();
}

export function phase8NadiIndependentCase(){
  const person=PUBLIC_WILLIAM_CASE;
  const ref=swiss.cases.find(c=>c.id===person.id);
  if(!ref||ref.utc!==person.birthUTC||ref.planets.length!==9)
    throw Error('Swiss independent Prince William 9-planet reference unavailable');
  const planets=calculateVedicPlanets(new Date(person.birthUTC),person.latitude,person.longitude,
    'Lahiri',{nodeMode:'True',houseSystem:'Placidus'}).planets;
  const longitude=ref.planets.map(p=>{
    const actual=planets.find(a=>a.id===p.id);
    if(!actual)throw Error(`BNN missing planet ${p.id}`);
    const d=Math.abs(normalizeSignedDeg(actual.longitude-p.siderealLongitude))*60;
    return {id:p.id,swissDegrees:p.siderealLongitude,appDegrees:actual.longitude,
      absoluteDifferenceArcminutes:Number(d.toFixed(6)),signMatches:
      Math.floor(actual.longitude/30)===Math.floor(p.siderealLongitude/30)};
  });
  const geometries=(['rao-hierarchy','equal-trine'] as const).map(ruleSet=>{
    const actual=analyzeBhriguNandiNadi(planets.map(p=>({id:p.id,longitude:p.longitude,
      isRetrograde:p.isRetrograde})),ruleSet);
    const appEdges=actual.relations.map(r=>`${r.first}|${r.second}|${r.category}`).sort();
    const refEdges=relationsFromReference(ref.planets,ruleSet);
    return {ruleSet,appEdgeCount:appEdges.length,referenceEdgeCount:refEdges.length,
      geometryMatches:JSON.stringify(appEdges)===JSON.stringify(refEdges),
      validatedEventPrediction:false};
  });
  return {caseId:person.id,source:person.sourceBirth,swissVersion:swiss.version,
    birthUTC:person.birthUTC,positions:longitude,geometries,
    historicalEventPredictionValidation:false};
}

/** Real recorded birth instant is excluded from the BTR algorithm's evidence.
 * The external evaluator sees it only when scoring candidate error.
 * ±10 and ±20 minutes are all prescribed in advance; no best-case selection.
 */
export function phase8BtrBlindPerturbations(){
  const p=PUBLIC_WILLIAM_CASE;
  const realMs=Date.parse(p.birthUTC);
  return ([-20,-10,10,20] as const).map(shiftMinutes=>{
    const seedMs=realMs+shiftMinutes*60_000;
    const local=new Date(seedMs+p.offsetHoursAtBirth*3_600_000);
    const out=calculateBirthTimeRectification({date:new Date(seedMs),
      gender:p.gender,latitude:p.latitude,longitude:p.longitude,
      timezoneOffsetHours:p.offsetHoursAtBirth,timezoneId:p.timezone,
      localHour:local.getUTCHours(),localMinute:local.getUTCMinutes(),
      uncertaintyMinutes:25,stepSeconds:60,
      ayanamsha:'Lahiri',houseSystem:'Placidus',knownLifeEvents:p.events});
    const deviation=(out.topCandidate.candidateDateUtc.getTime()-realMs)/1000;
    return {caseId:p.id,shiftMinutes,seedUTC:new Date(seedMs).toISOString(),
      candidateUTC:out.topCandidate.candidateDateUtc.toISOString(),
      recordedUTC:p.birthUTC,referenceSource:p.sourceBirth,
      eventSource:p.sourceEvents,knownEvents:p.events.length,
      baselineAbsoluteErrorSeconds:Math.abs(shiftMinutes*60),
      actualAbsoluteErrorSeconds:Math.abs(deviation),
      recoveredWithinTwoMinutes:Math.abs(deviation)<=120,
      improvedOverSeed:Math.abs(deviation)<Math.abs(shiftMinutes*60),
      exactClaimAllowed:out.isExactClaimAllowed,confidence:out.confidence,
      testedCandidates:51,topOffsetSeconds:out.topCandidate.offsetSeconds,
      score:out.topCandidate.score};
  });
}

export function phase8BtrNoEventsControl(){
  const p=PUBLIC_WILLIAM_CASE;
  const seed=new Date(Date.parse(p.birthUTC)+10*60_000);
  const out=calculateBirthTimeRectification({date:seed,
    gender:p.gender,latitude:p.latitude,longitude:p.longitude,
    timezoneOffsetHours:p.offsetHoursAtBirth,timezoneId:p.timezone,
    localHour:21,localMinute:13,uncertaintyMinutes:25,stepSeconds:60,
    ayanamsha:'Lahiri',houseSystem:'Placidus',knownLifeEvents:[]});
  return {caseId:p.id,eventCount:0,exactClaimAllowed:out.isExactClaimAllowed,
    confidence:out.confidence,warnings:out.warnings,
    notes:'A zero-event score is a negative control, not a timestamp-validation study.'};
}

export function phase8ControlledCaseSummary(){
  const nadi=phase8NadiIndependentCase();
  const btr=phase8BtrBlindPerturbations();
  const noEvents=phase8BtrNoEventsControl();
  return {birthTimeSource:PUBLIC_WILLIAM_CASE.sourceBirth,
    eventsSource:PUBLIC_WILLIAM_CASE.sourceEvents,
    protocol:'Withheld official birth time, pre-fixed ±10/±20m probes, 25m window, 1m grid, official dated events; no-event control.',
    nadi:{ninePlanets:nadi.positions.length,
      signMatches:nadi.positions.filter(r=>r.signMatches).length,
      geometryCompared:nadi.geometries.length,
      geometryPassed:nadi.geometries.filter(r=>r.geometryMatches).length,
      eventPredictionValidated:false},
    btr:{trials:btr.length,withinTwoMinutes:btr.filter(r=>r.recoveredWithinTwoMinutes).length,
      improved:btr.filter(r=>r.improvedOverSeed).length,
      unsupportedExactClaims:btr.filter(r=>r.exactClaimAllowed&&!r.recoveredWithinTwoMinutes).length,
      noEventExactClaim:noEvents.exactClaimAllowed},
    details:{nadi,btr,noEvents},
    limitations:'Birth record quality is independent of algorithm validity; event choice is not pre-registered forecast and four perturbations on one public subject cannot prove rectification or Nadi life prediction.'};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const result=phase8ControlledCaseSummary();
  if(process.argv.includes('--write'))writeFileSync(new URL('./phase8ControlledBtrNadiResults.json',import.meta.url),
    JSON.stringify(result,null,2)+'\n');
  console.log(`Prince William Swiss signs ${result.nadi.signMatches}/9, BNN geometry ${result.nadi.geometryPassed}/2; BTR <=2m ${result.btr.withinTwoMinutes}/${result.btr.trials}, improved ${result.btr.improved}/${result.btr.trials}, false exact claims ${result.btr.unsupportedExactClaims}; zero-events exact? ${result.btr.noEventExactClaim}`);
}
