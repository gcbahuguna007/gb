/**
 * Reproducible, independent numerical checks against small Swiss Ephemeris
 * 2.10.03 MOSEPH samples generated OUTSIDE this application.
 * The app does not ship/link Swiss binary, engine source or ephemeris data.
 *
 * Run: node --import tsx validation/swiss3DHistoricalAudit.ts --write
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateVedicPlanets, getAyanamsha, getPlanetHouseFromCusps } from '../src/engine/astronomy.ts';
import { calculatePlacidus3DHousePosition } from '../src/engine/placidus3D.ts';

type SwissPoint={
  planet:string;tropicalLongitude:number;tropicalLatitude:number;
  swissFractionalHouse:number;ephemerisReturnFlag:number;
};
type SwissSnapshot={
  utc:string;place:string;geographicLatitude:number;geographicLongitude:number;
  jdUT:number;armc:number;trueObliquity:number;planets:SwissPoint[];
};
type SwissAyanamshaRef={utc:string;jdUT:number;mode:'Lahiri'|'Raman'|'KP_Old'|'KP_New';swissDegrees:number};
type SwissDataset={sourceURL:string;version:string;ephemerisMode:string;
  threeDimensionalHousePositions:SwissSnapshot[];historicalAyanamsha:SwissAyanamshaRef[]};
const swiss=JSON.parse(readFileSync(new URL('./swiss3DAndHistoricalReference.json',import.meta.url),'utf8')) as SwissDataset;

export type Swiss3DHouseRow={
  utc:string;place:string;planet:string;geographicLatitude:number;
  referenceFractionalHouse:number;derivedFractionalHouse:number|null;
  absoluteDifferenceHouseUnits:number|null;
  referenceHouse:number;appHouse:number|null;appMethod:string;
  appHouseEqualsSwiss:boolean|null;appUses3DInsteadOfLongitude:boolean;
  polarExtension:boolean;
  status:'PASS'|'CIRCUMPOLAR_UNVERIFIED';
};

function houseDifference(a:number,b:number):number {
  return Math.abs(((a-b+18)%12)-6);
}

export function buildSwiss3DHouseMatrix():Swiss3DHouseRow[] {
  const rows:Swiss3DHouseRow[]=[];
  for(const snap of swiss.threeDimensionalHousePositions){
    const c=calculateVedicPlanets(new Date(snap.utc),snap.geographicLatitude,
      snap.geographicLongitude,'Lahiri',{nodeMode:'True',houseSystem:'Placidus'});
    for(const point of snap.planets){
      const derived=calculatePlacidus3DHousePosition(snap.armc,snap.geographicLatitude,
        snap.trueObliquity,point.tropicalLongitude,point.tropicalLatitude);
      const p=c.planets.find(pp=>pp.id===point.planet);
      if(!p) throw new Error(`Missing planet ${point.planet}`);
      const appUses3D=c.houseSystem==='Placidus' &&
        (p.housePositionMethod==='Placidus3D' || p.housePositionMethod==='Placidus3DPolar');
      const appHouse=appUses3D?p.house:null;
      const referenceHouse=Math.floor(point.swissFractionalHouse);
      rows.push({
        utc:snap.utc,place:snap.place,planet:point.planet,
        geographicLatitude:snap.geographicLatitude,
        referenceFractionalHouse:point.swissFractionalHouse,
        derivedFractionalHouse:derived?.fractionalHouse ?? null,
        absoluteDifferenceHouseUnits:derived ? Number(houseDifference(
          derived.fractionalHouse,point.swissFractionalHouse).toFixed(11)):null,
        referenceHouse,appHouse,appMethod:p.housePositionMethod??'legacy',
        appHouseEqualsSwiss:appHouse===null?null:appHouse===referenceHouse,
        appUses3DInsteadOfLongitude:appUses3D &&
          getPlanetHouseFromCusps(p.longitude,c.houses)!==p.house,
        polarExtension:derived?.polarExtension??false,
        status:derived?'PASS':'CIRCUMPOLAR_UNVERIFIED'
      });
    }
  }
  return rows;
}

export type SwissHistoricalAyanamshaRow={
  utc:string;mode:SwissAyanamshaRef['mode'];expectedDegrees:number;actualDegrees:number;
  differenceArcseconds:number;result:'PASS'|'FAIL';
};

export function buildSwissHistoricalAyanamshaMatrix():SwissHistoricalAyanamshaRow[] {
  return swiss.historicalAyanamsha.map(ref=>{
    const actual=getAyanamsha(ref.jdUT,ref.mode);
    const diff=Math.abs(actual-ref.swissDegrees)*3600;
    return {
      utc:ref.utc,mode:ref.mode,expectedDegrees:ref.swissDegrees,actualDegrees:actual,
      differenceArcseconds:Number(diff.toFixed(6)),
      result:diff<=0.01?'PASS':'FAIL'
    };
  });
}

export function swiss3DHistoricalAuditSummary(){
  const houses=buildSwiss3DHouseMatrix();
  const ayan=buildSwissHistoricalAyanamshaMatrix();
  const supported=houses.filter(r=>r.status==='PASS');
  const app=houses.filter(r=>r.appHouseEqualsSwiss!==null);
  return {
    referenceEngine:`Swiss Ephemeris ${swiss.version} ${swiss.ephemerisMode}`,
    threeDimensional:{total:houses.length,independentPass:supported.filter(r=>
      (r.absoluteDifferenceHouseUnits??Infinity)<0.000001).length,
      circumpolarUnverified:houses.filter(r=>r.status==='CIRCUMPOLAR_UNVERIFIED').length,
      polarExtensionVerified:supported.filter(r=>r.polarExtension &&
        (r.absoluteDifferenceHouseUnits??Infinity)<0.000001).length,
      maxFractionalDifference:Math.max(...supported.map(r=>r.absoluteDifferenceHouseUnits??0)),
      appVerified:app.length,appAgreement:app.filter(r=>r.appHouseEqualsSwiss).length,
      changedFromLongitudeOnly:app.filter(r=>r.appUses3DInsteadOfLongitude).length},
    historicalAyanamsha:{total:ayan.length,passed:ayan.filter(r=>r.result==='PASS').length,
      maxDifferenceArcseconds:Math.max(...ayan.map(r=>r.differenceArcseconds))},
    houses,ayanamsha:ayan
  };
}

if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const out=swiss3DHistoricalAuditSummary();
  if(process.argv.includes('--write'))writeFileSync(new URL('./swiss3DHistoricalAuditResults.json',import.meta.url),
    JSON.stringify(out,null,2)+'\n');
  console.log(`Swiss 3-D: ${out.threeDimensional.independentPass}/${out.threeDimensional.total} independent exact; ${out.threeDimensional.circumpolarUnverified} circumpolar; app house ${out.threeDimensional.appAgreement}/${out.threeDimensional.appVerified}; 3-D corrected ${out.threeDimensional.changedFromLongitudeOnly}; historical ayan ${out.historicalAyanamsha.passed}/${out.historicalAyanamsha.total}`);
  if(out.historicalAyanamsha.passed!==out.historicalAyanamsha.total ||
     out.threeDimensional.independentPass+out.threeDimensional.circumpolarUnverified!==out.threeDimensional.total ||
     out.threeDimensional.appAgreement!==out.threeDimensional.appVerified)process.exitCode=1;
}
