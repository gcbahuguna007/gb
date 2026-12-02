/**
 * Independent spherical-trigonometric Placidus cusp cross-check based on the
 * iterative pole-height construction in Swiss Ephemeris swehouse.c (not linked
 * to its GPL/proprietary code). This audit has its own calculation path.
 *
 * Transitional 2.08.00a published H2/H3 values coincide with the third
 * iteration, not the converged modern solution. Retain both as distinct data.
 */
import * as Astronomy from 'astronomy-engine';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { calculateVedicPlanets, normalizeDeg, normalizeSignedDeg } from '../src/engine/astronomy.ts';

const radians = (d:number) => d*Math.PI/180;
const degrees = (r:number) => r*180/Math.PI;

function intersectionAtPole(rectasc:number,pole:number,obliquity:number):number {
  return normalizeDeg(degrees(Math.atan2(
    Math.sin(rectasc),
    Math.cos(obliquity)*Math.cos(rectasc)-Math.tan(pole)*Math.sin(obliquity)
  )));
}

function iterativeCusp(ramc:number,latitude:number,obliquity:number,offset:number,fraction:number,iterations:number):number {
  const adHorizon=Math.asin(Math.max(-1,Math.min(1,Math.tan(latitude)*Math.tan(obliquity))));
  const rectasc=radians(normalizeDeg(ramc+offset));
  const firstPole=Math.atan(Math.sin(adHorizon*fraction)/Math.tan(obliquity));
  let result=intersectionAtPole(rectasc,firstPole,obliquity);
  for(let k=0;k<iterations;k++) {
    const declination=Math.asin(Math.sin(obliquity)*Math.sin(radians(result)));
    const tangent=Math.tan(declination);
    const ad=Math.asin(Math.max(-1,Math.min(1,Math.tan(latitude)*tangent)));
    const pole=Math.atan(Math.sin(ad*fraction)/tangent);
    const next=intersectionAtPole(rectasc,pole,obliquity);
    const diff=Math.abs(normalizeSignedDeg(next-result));
    result=next;
    if (diff<1e-11) break;
  }
  return result;
}

export type ModernPlacidusAuditRow = {
  house:number; reference:string; publishedTransitionalTropical:number;
  convergedTropical:number; applicationTropical:number;
  independentDifferenceArcsec:number; transitionalDifferenceArcsec:number|null;
  modernStatus:'PASS'|'FAIL';
};

export function buildModernPlacidusGeometryAudit():ModernPlacidusAuditRow[] {
  const date=new Date('2000-01-26T08:08:00Z'),lat=66.562,lon=30;
  const time=new Astronomy.AstroTime(date);
  const earthTilt=Astronomy.e_tilt(time);
  const ramc=normalizeDeg(Astronomy.SiderealTime(time)*15+lon);
  const latRad=radians(lat),obliquity=radians(earthTilt.tobl);
  const chart=calculateVedicPlanets(date,lat,lon,'Lahiri',{houseSystem:'Placidus'});
  const nutation=earthTilt.dpsi/3600;
  const published:[number,number,number,number][]=[
    [93,10,50.7734,1],[93,35,32.4962,2],[94,45,1.3614,3],
    [96,22,19.2129,4],[99,34,5.9429,5],[109,14,4.4696,6]
  ];
  const offsets:{[key:number]:[number,number]}={2:[120,2/3],3:[150,1/3],5:[30,1/3],6:[60,2/3]};
  return published.map(([deg,min,sec,house])=>{
    const transitional=deg+min/60+sec/3600;
    let converged:number;
    let truncated:number|null=null;
    if(house===1){
      // Horizon/ecliptic plane intersection, independent of app ascendant.
      const sine=Math.sin(radians(ramc));
      const cosine=Math.cos(radians(ramc));
      converged=normalizeDeg(degrees(Math.atan2(cosine,
        -(sine*Math.cos(obliquity)+Math.tan(latRad)*Math.sin(obliquity)))));
    } else if(house===4){
      // Ecliptic intersection with the lower meridian (IC = MC + 180°).
      converged=normalizeDeg(degrees(Math.atan2(Math.sin(radians(ramc))/Math.cos(obliquity),
        Math.cos(radians(ramc))))+180);
    } else {
      const sourceHouse=house===5?11:house===6?12:house;
      const [offset,fraction]=offsets[house];
      const opposite=house===5||house===6 ? 180 : 0;
      // The two independent iterations derive H5 and H6 via opposite cusps.
      converged=normalizeDeg(iterativeCusp(ramc,latRad,obliquity,offset,fraction,100)+opposite);
      if(house===2 || house===3)
        truncated=normalizeDeg(iterativeCusp(ramc,latRad,obliquity,offset,fraction,3)+opposite);
      if(sourceHouse!==house && sourceHouse<11) throw new Error('Invalid opposition mapping');
    }
    const actual=normalizeDeg(chart.houses[house-1].longitude+chart.ayanamsha+nutation);
    const diff=Math.abs(normalizeSignedDeg(actual-converged))*3600;
    const legacyDiff=truncated===null?null:Math.abs(normalizeSignedDeg(truncated-transitional))*3600;
    return {house,reference:'Swiss Ephemeris original pole-height equations, 100-iteration convergence',
      publishedTransitionalTropical:transitional,convergedTropical:converged,applicationTropical:actual,
      independentDifferenceArcsec:Number(diff.toFixed(6)),
      transitionalDifferenceArcsec:legacyDiff===null?null:Number(legacyDiff.toFixed(6)),
      modernStatus:diff<1?'PASS':'FAIL'};
  });
}

if(process.argv[1] && fileURLToPath(import.meta.url)===fileURLToPath(new URL(`file://${process.argv[1]}`))){
  const rows=buildModernPlacidusGeometryAudit();
  const passed=rows.filter(r=>r.modernStatus==='PASS').length;
  const output={source:'https://github.com/astrorigin/pyswisseph',legacySource:'https://www.astro.com/swisseph-download/doc/swisseph.pdf',passed,total:rows.length,rows};
  if(process.argv.includes('--write'))writeFileSync(new URL('./modernPlacidusGeometryResults.json',import.meta.url),JSON.stringify(output,null,2)+'\n');
  process.stdout.write(`Converged Placidus polar geometry: ${passed}/${rows.length}; published transitional H2/H3 three-step differences recorded\n`);
  if(passed!==rows.length)process.exitCode=1;
}
