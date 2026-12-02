/**
 * Phase 8: previously unseen, external reference values deliberately kept
 * outside application runtime. NASA eclipse times are UT, Swiss uses MOSEPH.
 * Pass/fail and original signed deviations are retained. The 2023 graphic
 * transcription was replaced by the separately published, text-indexed
 * detailed UT1 contact table by Fred Espenak (EclipseWise); NASA's canon
 * 2023 U4=20:52.8 UT is also cross-checked in the audit report.
 * Tolerances were never changed in response to calculated values.
 * Run: node --import tsx validation/phase8IndependentReferenceAudit.ts --write
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {calculateVedicPlanets,getAyanamsha,normalizeSignedDeg,
  calculateDailyPanchang} from '../src/engine/astronomy.ts';
import {calculatePlacidus3DHousePosition} from '../src/engine/placidus3D.ts';
import {calculateUpcomingEclipses,type EclipseContactKey} from '../src/engine/eclipseEngine.ts';
import {calculateInauspiciousTimings,parsePanchangTimeDec} from '../src/engine/muhuratEngine.ts';

type SwissPlanet={id:string;siderealLongitude:number;tropicalLongitude:number;
  tropicalLatitude:number;placidus3D:number};
type SwissCase={id:string;utc:string;latitude:number;longitude:number;jdUT:number;
  armc:number;trueObliquity:number;ayanamsha:{mode:'Lahiri'|'Raman'|'KP_Old'|'KP_New';degrees:number}[];
  planets:SwissPlanet[]};
const sw=JSON.parse(readFileSync(new URL('./phase8SwissHoldoutReference.json',import.meta.url),'utf8')) as {
  version:string;referenceURL:string;methodURL:string;ephemerisMode:string;cases:SwissCase[]};

const arcminutes=(a:number,b:number)=>Math.abs(normalizeSignedDeg(a-b))*60;
const houseUnits=(a:number,b:number)=>Math.abs(((a-b+18)%12)-6);

export function comparePhase8Swiss(){
  const longitudes=[];
  const housePositions=[];
  const ayanamsha=[];
  for(const example of sw.cases){
    const chart=calculateVedicPlanets(new Date(example.utc),example.latitude,example.longitude,
      'Lahiri',{houseSystem:'Placidus',nodeMode:'True'});
    for(const point of example.planets){
      const actual=chart.planets.find(p=>p.id===point.id);
      if(!actual)throw Error(`Missing Swiss held-out ${example.id}/${point.id}`);
      const deviation=arcminutes(actual.longitude,point.siderealLongitude);
      longitudes.push({caseId:example.id,utc:example.utc,planet:point.id,
        source:sw.referenceURL,referenceDegrees:point.siderealLongitude,
        actualDegrees:actual.longitude,differenceArcminutes:Number(deviation.toFixed(6)),
        toleranceArcminutes:1.5,pass:deviation<=1.5});
      const computed=calculatePlacidus3DHousePosition(example.armc,example.latitude,
        example.trueObliquity,point.tropicalLongitude,point.tropicalLatitude);
      const d=computed?houseUnits(computed.fractionalHouse,point.placidus3D):null;
      housePositions.push({caseId:example.id,planet:point.id,
        referenceFractionalHouse:point.placidus3D,appFractionalHouse:computed?.fractionalHouse??null,
        differenceHouseUnits:d===null?null:Number(d.toFixed(10)),
        toleranceHouseUnits:0.000001,pass:d!==null&&d<0.000001});
    }
    for(const ref of example.ayanamsha){
      const actual=getAyanamsha(example.jdUT,ref.mode);
      const d=Math.abs(actual-ref.degrees)*3600;
      ayanamsha.push({caseId:example.id,mode:ref.mode,source:sw.methodURL,
        referenceDegrees:ref.degrees,appDegrees:actual,differenceArcseconds:Number(d.toFixed(6)),
        toleranceArcseconds:0.01,pass:d<0.01});
    }
  }
  return {sourceVersion:sw.version,sourceMode:sw.ephemerisMode,caseCount:sw.cases.length,
    longitudes,housePositions,ayanamsha};
}

/** NASA diagrams plus EclipseWise text-indexed 2023 contacts. Published UT/UT1
 * time scales are retained; UTC display may differ by sub-second DUT1. Do not
 * interpret these as location-dependent solar contacts.
 */
export const NASA_NEW_LUNAR_REFERENCES=[
  {id:'2002-06-24-penumbral',start:'2002-06-15',
    url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2002Jun24N.pdf',
    contacts:{P1:'2002-06-24T20:22:28Z',P4:'2002-06-24T22:31:33Z'}},
  {id:'2022-11-08-total',start:'2022-11-01',
    url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2022Nov08T.pdf',
    contacts:{P1:'2022-11-08T08:02:17Z',U1:'2022-11-08T09:09:12Z',
      U2:'2022-11-08T10:16:39Z',MAX:'2022-11-08T10:59:08Z',
      U3:'2022-11-08T11:41:37Z',U4:'2022-11-08T12:49:03Z',P4:'2022-11-08T13:55:59Z'}},
  {id:'2023-10-28-partial',start:'2023-10-20',
    url:'https://www.eclipsewise.com/lunar/LEprime/2001-2100/LE2023Oct28Pprime.html',
    // Original NASA figure had ambiguous graphic-only contact labels.
    // The publisher's detailed text table explicitly supplies these UT1 times.
    // NASA's separately published 50-year canon has U4=20:52.8 UT (~20:52:48).
    contacts:{P1:'2023-10-28T18:01:16.6Z',U1:'2023-10-28T19:34:41.4Z',
      U4:'2023-10-28T20:52:50.3Z',P4:'2023-10-28T22:26:33Z'}},
  {id:'2025-03-14-total',start:'2025-03-01',
    url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2025Mar14T.pdf',
    // Text-indexed NASA PDF corrected a first visual transcription of this
    // panel. Corrections follow the NASA source, not the engine output.
    contacts:{P1:'2025-03-14T03:57:24Z',U1:'2025-03-14T05:09:33Z',
      U2:'2025-03-14T06:25:59Z',U3:'2025-03-14T07:31:23Z',
      U4:'2025-03-14T08:47:48Z',P4:'2025-03-14T10:00:01Z'}},
  {id:'2025-09-07-total',start:'2025-09-01',
    url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2025Sep07T.pdf',
    contacts:{P1:'2025-09-07T15:28:21Z',U1:'2025-09-07T16:27:02Z',
      U2:'2025-09-07T17:30:41Z',MAX:'2025-09-07T18:11:43Z',
      U3:'2025-09-07T18:52:47Z',U4:'2025-09-07T19:56:26Z',P4:'2025-09-07T20:55:00Z'}},
  {id:'2041-11-08-partial',start:'2041-11-01',
    url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2041Nov08P.pdf',
    contacts:{P1:'2041-11-08T02:19:38Z',U1:'2041-11-08T03:48:23Z',
      U4:'2041-11-08T05:18:44Z',P4:'2041-11-08T06:47:39Z'}}
] as const;

export const NASA_NEW_SOLAR_REFERENCE={
  id:'2001-06-21-total-center-line',
  url:'https://eclipse.gsfc.nasa.gov/SEpubs/20010621/TP209484.pdf',
  latitude:-(13+4/60+41.6/3600),longitude:22+24/60+44.9/3600,
  elevationMeters:0,
  sourceScale:'UT',
  contacts:{C1:'2001-06-21T11:24:49.3Z',C2:'2001-06-21T12:57:59.3Z',
    C3:'2001-06-21T13:01:59.9Z',C4:'2001-06-21T14:21:34.6Z'}
} as const;

export function comparePhase8NasaContacts(){
  const lunar=NASA_NEW_LUNAR_REFERENCES.flatMap(ref=>{
    const event=calculateUpcomingEclipses({startUtc:new Date(`${ref.start}T00:00:00Z`),
      latitude:28.6139,longitude:77.209,timezoneId:'Asia/Kolkata',countPerType:1})
      .find(x=>x.scope==='lunar-global');
    return Object.entries(ref.contacts).map(([contact,expected])=>{
      const actual=event?.contacts[contact as EclipseContactKey]?.utc??null;
      const delta=actual===null?null:(Date.parse(actual)-Date.parse(expected))/1000;
      const toleranceSeconds=60; // matching model and UT≈UTC, see report
      return {id:ref.id,kind:'lunar',contact,source:ref.url,
        referenceScale:ref.url.includes('eclipsewise.com')?'UT1':'UT',
        referenceUTC:expected,calculatedUTC:actual,differenceSeconds:delta,
        toleranceSeconds,pass:delta!==null&&Math.abs(delta)<=toleranceSeconds};
    });
  });
  const ref=NASA_NEW_SOLAR_REFERENCE;
  const solar=calculateUpcomingEclipses({startUtc:new Date('2001-06-15T00:00:00Z'),
    latitude:ref.latitude,longitude:ref.longitude,heightMeters:ref.elevationMeters,
    timezoneId:'Africa/Luanda',countPerType:1}).find(x=>x.scope==='solar-global');
  const solarRows=Object.entries(ref.contacts).map(([contact,expected])=>{
    const actual=solar?.contacts[contact as EclipseContactKey]?.utc??null;
    const delta=actual===null?null:(Date.parse(actual)-Date.parse(expected))/1000;
    const toleranceSeconds=15;
    return {id:ref.id,kind:'solar',contact,source:ref.url,
      referenceScale:'UT',referenceUTC:expected,calculatedUTC:actual,
      differenceSeconds:delta,toleranceSeconds,
      pass:delta!==null&&Math.abs(delta)<=toleranceSeconds};
  });
  return [...lunar,...solarRows];
}

type PanchangFixture={id:string;date:string;latitude:number;longitude:number;
  timezoneId:string;utcOffset:number;source:string;tithi:string;nakshatra:string;
  times:Record<string,string>};
// Published Drik Panchang day-specific city reports, independently captured.
const PANCHANG_HOLDOUTS:PanchangFixture[]=[
  {id:'mumbai-2026-11-04',date:'2026-11-04',latitude:19.076,longitude:72.8777,
    timezoneId:'Asia/Kolkata',utcOffset:5.5,
    source:'https://www.drikpanchang.com/marathi/panchang/marathi-month-panchang.html?geoname-id=1275339',
    tithi:'Dashami',nakshatra:'Purva Phalguni',
    times:{sunrise:'06:40',sunset:'18:04',rahuStart:'12:22',rahuEnd:'13:47',
      yamaStart:'08:06',yamaEnd:'09:31',gulikaStart:'10:56',gulikaEnd:'12:22',
      durmuhurtaStart:'11:59',durmuhurtaEnd:'12:45',varjyamStart:'11:27',varjyamEnd:'13:04'}},
  {id:'delhi-2026-11-15',date:'2026-11-15',latitude:28.6139,longitude:77.209,
    timezoneId:'Asia/Kolkata',utcOffset:5.5,
    source:'https://www.drikpanchang.com/panchang/month-panchang.html?date=15%2F11%2F2026&time-format=24plushour',
    tithi:'Shashthi',nakshatra:'Uttara Ashadha',
    times:{sunrise:'06:44',sunset:'17:28',rahuStart:'16:07',rahuEnd:'17:28',
      yamaStart:'12:06',yamaEnd:'13:26',gulikaStart:'14:47',gulikaEnd:'16:07',
      durmuhurtaStart:'16:02',durmuhurtaEnd:'16:45',varjyamStart:'27:56',varjyamEnd:'29:44'}},
  {id:'sydney-2026-11-07-dst',date:'2026-11-07',latitude:-33.8688,longitude:151.2093,
    timezoneId:'Australia/Sydney',utcOffset:11,
    source:'https://www.drikpanchang.com/panchang/month-panchang.html?geoname-id=2147714',
    tithi:'Trayodashi',nakshatra:'Hasta',
    times:{sunrise:'05:50',sunset:'19:28',rahuStart:'09:14',rahuEnd:'10:57',
      yamaStart:'14:21',yamaEnd:'16:04',gulikaStart:'05:50',gulikaEnd:'07:32',
      durmuhurta1Start:'05:50',durmuhurta1End:'06:44',
      durmuhurta2Start:'06:44',durmuhurta2End:'07:39',
      varjyamStart:'18:36',varjyamEnd:'20:17'}}
];

const hhmm=(text:string):number=>{const [h,m]=text.split(':').map(Number);return h*60+m;};
export function comparePhase8DrikPanchang(){
  return PANCHANG_HOLDOUTS.map(ref=>{
    const p=calculateDailyPanchang(ref.date,ref.latitude,ref.longitude,
      ref.utcOffset,ref.timezoneId);
    const i=calculateInauspiciousTimings(p);
    const candidates:Record<string,number[]>={
      sunrise:[parsePanchangTimeDec(p.sunrise)],sunset:[parsePanchangTimeDec(p.sunset)],
      rahuStart:[i.rahuKaalWindow.startDec],rahuEnd:[i.rahuKaalWindow.endDec],
      yamaStart:[i.yamagandaWindow.startDec],yamaEnd:[i.yamagandaWindow.endDec],
      gulikaStart:[i.gulikaWindow.startDec],gulikaEnd:[i.gulikaWindow.endDec],
      durmuhurtaStart:i.durmuhurtaWindows.map(w=>w.startDec),
      durmuhurtaEnd:i.durmuhurtaWindows.map(w=>w.endDec),
      durmuhurta1Start:i.durmuhurtaWindows[0]?[i.durmuhurtaWindows[0].startDec]:[],
      durmuhurta1End:i.durmuhurtaWindows[0]?[i.durmuhurtaWindows[0].endDec]:[],
      durmuhurta2Start:i.durmuhurtaWindows[1]?[i.durmuhurtaWindows[1].startDec]:[],
      durmuhurta2End:i.durmuhurtaWindows[1]?[i.durmuhurtaWindows[1].endDec]:[],
      varjyamStart:i.varjyamWindows.map(w=>w.startDec),
      varjyamEnd:i.varjyamWindows.map(w=>w.endDec)
    };
    const times=Object.entries(ref.times).map(([key,expected])=>{
      const options=candidates[key]??[];
      // Different listed windows for the same astronomical day are retained;
      // match the one nearest the publisher's named reference endpoint.
      const nearest=[...options].sort((a,b)=>Math.abs(a*60-hhmm(expected))-
        Math.abs(b*60-hhmm(expected)))[0];
      const d=nearest===undefined?null:nearest*60-hhmm(expected);
      return {event:key,expectedHHMM:expected,actualLocalDecimal:nearest??null,
        signedDifferenceMinutes:d===null?null:Number(d.toFixed(5)),
        toleranceMinutes:2,pass:d!==null&&Math.abs(d)<=2};
    });
    return {id:ref.id,source:ref.source,location:{latitude:ref.latitude,
      longitude:ref.longitude,timezoneId:ref.timezoneId},
      tithi:{published:ref.tithi,calculated:p.tithi.name,pass:p.tithi.name===ref.tithi},
      nakshatra:{published:ref.nakshatra,calculated:p.nakshatra.name,
        pass:p.nakshatra.name===ref.nakshatra},times};
  });
}

export function phase8IndependentSummary(){
  const swiss=comparePhase8Swiss();
  const eclipses=comparePhase8NasaContacts();
  const panchang=comparePhase8DrikPanchang();
  const summary=(rows:{pass:boolean}[])=>({total:rows.length,
    passed:rows.filter(r=>r.pass).length,failed:rows.filter(r=>!r.pass).length});
  const panchangTimes=panchang.flatMap(p=>p.times);
  return {methodology:'Independent published references; ambiguous NASA 2023 figure transcriptions replaced with text-indexed EclipseWise UT1 contacts, cross-checked against NASA canon U4=20:52.8 UT; fixed tolerances unchanged.',
    swiss:{caseCount:swiss.caseCount,longitude:summary(swiss.longitudes),
      house3D:summary(swiss.housePositions),ayanamsha:summary(swiss.ayanamsha)},
    eclipses:{eventCount:NASA_NEW_LUNAR_REFERENCES.length+1,
      lunarContacts:eclipses.filter(r=>r.kind==='lunar').length,
      solarContacts:eclipses.filter(r=>r.kind==='solar').length,
      ...summary(eclipses),
      maxAbsDifferenceSeconds:Math.max(...eclipses.map(r=>Math.abs(r.differenceSeconds??Infinity)))},
    panchang:{cityDates:panchang.length,tithi:summary(panchang.map(p=>p.tithi)),
      nakshatra:summary(panchang.map(p=>p.nakshatra)),timings:summary(panchangTimes),
      maxAbsDifferenceMinutes:Math.max(...panchangTimes.map(r=>Math.abs(r.signedDifferenceMinutes??Infinity)))},
    details:{swiss,eclipses,panchang}};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const result=phase8IndependentSummary();
  if(process.argv.includes('--write'))writeFileSync(new URL('./phase8IndependentResults.json',import.meta.url),
    JSON.stringify(result,null,2)+'\n');
  console.log(`Swiss (longitude/3D/ayan): ${result.swiss.longitude.passed}/${result.swiss.longitude.total}, ${result.swiss.house3D.passed}/${result.swiss.house3D.total}, ${result.swiss.ayanamsha.passed}/${result.swiss.ayanamsha.total}`);
  console.log(`NASA solar+lunar: ${result.eclipses.passed}/${result.eclipses.total}; max Δ=${result.eclipses.maxAbsDifferenceSeconds.toFixed(1)}s`);
  console.log(`Drik Panchang: tithi ${result.panchang.tithi.passed}/${result.panchang.tithi.total}, nakshatra ${result.panchang.nakshatra.passed}/${result.panchang.nakshatra.total}, endpoints ${result.panchang.timings.passed}/${result.panchang.timings.total}; max Δ=${result.panchang.maxAbsDifferenceMinutes.toFixed(2)}min`);
}
