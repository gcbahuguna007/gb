/**
 * Small, reproducible public-figure audit for BTR and Bhrigu Nandi Nadi.
 *
 * AA is the *record quality of the stated birth time*, not scientific
 * validation of a rectification technique or a life-event prediction.
 * Verified biographies are scoring inputs; the actual birth time is withheld
 * from the BTR engine and used ONLY by this external evaluation harness.
 *
 * Run: node --import tsx validation/publicBtrNadiCases.ts --write
 * Reference birth planets: Swiss Ephemeris 2.10.03 separate optional generator.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateVedicPlanets } from '../src/engine/astronomy.ts';
import { calculateBirthTimeRectification, type BTREventInput } from '../src/engine/btrEngine.ts';
import { analyzeBhriguNandiNadi, type BNNRuleSet } from '../src/engine/bhriguNandiNadiEngine.ts';

export type PublicCase = {
  id: 'barack-obama' | 'elizabeth-ii';
  name: string;
  gender: 'Male' | 'Female';
  birthUTC: string;
  birthClock: string;
  timezoneId: string;
  offsetHoursAtBirth: number;
  lat: number;
  lon: number;
  birthEvidence: string[];
  eventsEvidence: string[];
  events: BTREventInput[];
};

/** All events existed before test design; no chart-derived events are supplied. */
export const PUBLIC_CASES: readonly PublicCase[] = [
  {
    id:'barack-obama',name:'Barack Obama',gender:'Male',
    birthUTC:'1961-08-05T05:24:00Z',birthClock:'1961-08-04 19:24 (HST, UTC−10)',
    timezoneId:'Pacific/Honolulu',offsetHoursAtBirth:-10,
    lat:21.3,lon:-157.866667,
    birthEvidence:[
      'https://obamawhitehouse.archives.gov/sites/default/files/rss_viewer/birth-certificate-long-form.pdf',
      'https://www.astro.com/adbvip/adbvip_08_04.htm'
    ],
    eventsEvidence:[
      'https://www.obamalibrary.gov/timeline',
      'https://www.obamalibrary.gov/obamas/president-barack-obama',
      'https://millercenter.org/president/obama/family-life'
    ],
    events:[
      // US primary/academic biographical sources disagree on the precise
      // marriage DAY (3 vs 4 October), so use only its uncontested YEAR.
      {event:'Marriage to Michelle Obama, 1992',eventType:'marriage',approxYear:1992},
      {event:'Birth of Malia Obama, 4 July 1998',eventType:'childbirth',approxYear:1998,month:7,day:4},
      {event:'Birth of Sasha Obama, 10 June 2001',eventType:'childbirth',approxYear:2001,month:6,day:10},
      {event:'Election as US President, 4 November 2008',eventType:'career',approxYear:2008,month:11,day:4}
    ]
  },
  {
    id:'elizabeth-ii',name:'Elizabeth II',gender:'Female',
    birthUTC:'1926-04-21T01:40:00Z',birthClock:'1926-04-21 02:40 (BST, UTC+1)',
    timezoneId:'Europe/London',offsetHoursAtBirth:1,
    lat:51.5,lon:-0.15,
    birthEvidence:[
      'https://www.astro.com/astro-databank/Elizabeth_II%2C_Queen_of_the_United_Kingdom',
      'https://www.astro.com/adbvip/adbvip_04_21.htm'
    ],
    eventsEvidence:[
      'https://www.royal.uk/diary-events-early-life-queen?page=7',
      'https://www.royal.uk/the-queens-accession-and-coronation',
      'https://www.royal.uk/the-king',
      'https://www.royal.uk/the-princess-royal'
    ],
    events:[
      {event:'Marriage to Prince Philip, 20 November 1947',eventType:'marriage',approxYear:1947,month:11,day:20},
      {event:'Birth of Charles, 14 November 1948',eventType:'childbirth',approxYear:1948,month:11,day:14},
      {event:'Birth of Anne, 15 August 1950',eventType:'childbirth',approxYear:1950,month:8,day:15},
      {event:'Accession to the throne, 6 February 1952',eventType:'career',approxYear:1952,month:2,day:6},
      {event:'Coronation, 2 June 1953',eventType:'career',approxYear:1953,month:6,day:2}
    ]
  }
];

type SwissBirthPoint = { id:string;siderealLongitude:number };
type SwissBirthCase = {caseId:string;utc:string;siderealMode:string;planets:SwissBirthPoint[]};
const swiss = JSON.parse(readFileSync(new URL('./swiss3DAndHistoricalReference.json',import.meta.url),'utf8')) as {
  version:string;publicCaseBirthPositions:SwissBirthCase[];
};

function wrapDegrees(longitude:number):number {return ((longitude%360)+360)%360;}
function circularDegrees(a:number,b:number):number {
  const d=Math.abs(wrapDegrees(a)-wrapDegrees(b));return Math.min(d,360-d);
}
function independentlyDerivedNadiRelations(points:SwissBirthPoint[],ruleSet:BNNRuleSet):string[]{
  const relations:string[]=[];
  const signs=points.map(p=>({id:p.id,sign:Math.floor(wrapDegrees(p.siderealLongitude)/30)}));
  for(let i=0;i<signs.length;i++)for(let j=i+1;j<signs.length;j++){
    const a=signs[i],b=signs[j];
    const raw=Math.abs(a.sign-b.sign);
    const sep=Math.min(raw,12-raw);
    // Independent sign-pair assertion against public Swiss positions; no
    // event predictions or life-history interpretations are derived here.
    const category=sep===0?'युति':sep===4?'त्रिकोण':sep===6&&ruleSet==='rao-hierarchy'?'सप्तम':
      sep===2&&ruleSet==='rao-hierarchy'?'तृतीय-एकादश':
      sep===1&&ruleSet==='rao-hierarchy'?'द्वितीय-द्वादश':null;
    if(category) relations.push(`${a.id}|${b.id}|${category}`);
  }
  return relations.sort();
}

export function auditPublicCaseGeometry(){
  return PUBLIC_CASES.map(person=>{
    const ref=swiss.publicCaseBirthPositions.find(c=>c.caseId===person.id);
    if(!ref||ref.utc!==person.birthUTC||ref.planets.length!==9)
      throw new Error(`Missing nine independent Swiss birth references for ${person.id}`);
    const chart=calculateVedicPlanets(new Date(person.birthUTC),person.lat,person.lon,
      'Lahiri',{nodeMode:'True',houseSystem:'Placidus'});
    const compared=ref.planets.map(reference=>{
      const actual=chart.planets.find(p=>p.id===reference.id);
      if(!actual)throw new Error(`Missing ${reference.id}`);
      return {
        planet:reference.id,swissSiderealLongitude:reference.siderealLongitude,
        appSiderealLongitude:actual.longitude,
        differenceArcminutes:Number((circularDegrees(actual.longitude,reference.siderealLongitude)*60).toFixed(6)),
        signMatches:Math.floor(actual.longitude/30)===Math.floor(reference.siderealLongitude/30)
      };
    });
    const nadi=(['rao-hierarchy','equal-trine'] as const).map(ruleSet=>{
      const actual=analyzeBhriguNandiNadi(chart.planets.map(p=>({
        id:p.id,longitude:p.longitude,isRetrograde:p.isRetrograde
      })),ruleSet);
      const edges=actual.relations.map(r=>`${r.first}|${r.second}|${r.category}`).sort();
      const independent=independentlyDerivedNadiRelations(ref.planets,ruleSet);
      return {ruleSet,relationCount:edges.length,referenceRelationCount:independent.length,
        exactGeometricAgreement:JSON.stringify(edges)===JSON.stringify(independent)};
    });
    return {
      id:person.id,name:person.name,birthEvidence:person.birthEvidence,
      birthUTC:person.birthUTC,birthClock:person.birthClock,
      ninePlanetSignAgreement:compared.every(p=>p.signMatches),
      maxLongitudeDeviationArcminutes:Math.max(...compared.map(p=>p.differenceArcminutes)),
      compared,nadi,
      // Life events demonstrate provenance of data, NOT prospective accuracy.
      nadiLifeEventPredictionValidated:false,
      nadiInterpretationLimitation:'BNN produces pair geometry only; no preregistered, falsifiable event forecasts exist for these cases.'
    };
  });
}

/** Genuine holdout: only shifted time, birth location and recorded life-events enter the BTR engine. */
export function auditPublicCaseBTR(probeMinutes:readonly number[]=[-10,10]){
  const trials=[];
  for(const person of PUBLIC_CASES)for(const shiftMinutes of probeMinutes){
    const referenceMs=Date.parse(person.birthUTC);
    const inputMs=referenceMs+shiftMinutes*60_000;
    const localMs=inputMs+person.offsetHoursAtBirth*3_600_000;
    const local=new Date(localMs);
    const result=calculateBirthTimeRectification({
      date:new Date(inputMs),gender:person.gender,
      latitude:person.lat,longitude:person.lon,
      timezoneOffsetHours:person.offsetHoursAtBirth,timezoneId:person.timezoneId,
      localHour:local.getUTCHours(),localMinute:local.getUTCMinutes(),
      uncertaintyMinutes:15,stepSeconds:60,
      ayanamsha:'Lahiri',houseSystem:'Placidus',knownLifeEvents:person.events
    });
    const actualSeconds=shiftMinutes*60+result.topCandidate.offsetSeconds;
    trials.push({
      caseId:person.id,shiftedInputMinutes:shiftMinutes,
      withheldOfficialBirthUTC:person.birthUTC,
      inputUTC:new Date(inputMs).toISOString(),
      suggestedUTC:result.topCandidate.candidateDateUtc.toISOString(),
      baselineAbsoluteErrorSeconds:Math.abs(shiftMinutes*60),
      suggestedAbsoluteErrorSeconds:Math.abs(actualSeconds),
      recoveredWithinTwoMinutes:Math.abs(actualSeconds)<=120,
      improvedVersusInput:Math.abs(actualSeconds)<Math.abs(shiftMinutes*60),
      score:result.topCandidate.score,confidence:result.confidence,
      exactClaimAllowed:result.isExactClaimAllowed,
      eventAlignmentCount:result.topCandidate.eventAlignmentCount,
      eventsEvaluated:result.topCandidate.totalEventsEvaluated,
      candidateCount:2*15+1,
      topCandidateOffsetSeconds:result.topCandidate.offsetSeconds,
      warnings:result.warnings
    });
  }
  return trials;
}

export function publicBtrNadiAuditSummary(){
  const cases=auditPublicCaseGeometry();
  const trials=auditPublicCaseBTR();
  return {
    methodology:'Case records pre-existing; baseline shifted by ±10 min; 31 one-minute candidates; 15-minute search window; 2-minute primary recovery tolerance. No predictive claim.',
    swissVersion:swiss.version,
    geometry:{caseCount:cases.length,planetsTested:cases.reduce((n,c)=>n+c.compared.length,0),
      signMatches:cases.flatMap(c=>c.compared).filter(p=>p.signMatches).length,
      nadiGeometricRuleSetsPassed:cases.flatMap(c=>c.nadi).filter(p=>p.exactGeometricAgreement).length,
      nadiGeometricRuleSetsTotal:cases.flatMap(c=>c.nadi).length},
    btr:{trialCount:trials.length,withinTwoMinutes:trials.filter(t=>t.recoveredWithinTwoMinutes).length,
      improved:trials.filter(t=>t.improvedVersusInput).length,
      erroneousExactClaims:trials.filter(t=>t.exactClaimAllowed&&!t.recoveredWithinTwoMinutes).length},
    cases,trials,
    interpretation:'AA documents birth time; BTR accuracy is assessed against withheld time, while BNN geometry is not an event prediction. This small, convenience-selected sample cannot establish real-world predictive validity.'
  };
}

if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const out=publicBtrNadiAuditSummary();
  if(process.argv.includes('--write'))writeFileSync(new URL('./publicBtrNadiCaseResults.json',import.meta.url),
    JSON.stringify(out,null,2)+'\n');
  console.log(`Birth record cases=${out.geometry.caseCount}; Swiss sidereal signs=${out.geometry.signMatches}/${out.geometry.planetsTested}; Nadi pairs=${out.geometry.nadiGeometricRuleSetsPassed}/${out.geometry.nadiGeometricRuleSetsTotal}; BTR time recovered <=2min=${out.btr.withinTwoMinutes}/${out.btr.trialCount}; improved=${out.btr.improved}/${out.btr.trialCount}; unsupported exact claims=${out.btr.erroneousExactClaims}`);
}
