/** Public independent CONTACT references, not just global peak times.
 * NASA NASA GSFC 2026-03-03 lunar event table is geocentric UT.
 * US Naval Observatory 2024-04-08 table uses Fort Worth 32.725,-97.321,
 * elevation 100m, and UT1. Engine treats UTC≈UT1; report differences.
 */
import {calculateUpcomingEclipses,type EclipseContactKey} from '../src/engine/eclipseEngine.ts';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';

export const NASA_LUNAR_2026_03_03={
  url:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2026Mar03T.pdf',
  sourceScale:'UT',
  contacts:{
    P1:'2026-03-03T08:44:22Z',U1:'2026-03-03T09:50:00Z',
    U2:'2026-03-03T11:04:26Z',MAX:'2026-03-03T11:33:37Z',
    U3:'2026-03-03T12:02:45Z',U4:'2026-03-03T13:17:10Z',
    P4:'2026-03-03T14:22:59Z'
  }
} as const;
export const USNO_SOLAR_FORT_WORTH_2024_04_08={
  url:'https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=12024&height=100&label=Fort+Worth%2C+TX&lat=32.725&lon=-97.321&submit=Get+Data',
  sourceScale:'UT1',latitude:32.725,longitude:-97.321,heightMeters:100,
  contacts:{
    C1:'2024-04-08T17:22:24.0Z',C2:'2024-04-08T18:40:16.3Z',
    MAX:'2024-04-08T18:41:36.7Z',C3:'2024-04-08T18:42:59.1Z',
    C4:'2024-04-08T20:01:41.7Z'
  }
} as const;

export function verifyPublishedEclipseContacts(){
  const lunar=calculateUpcomingEclipses({startUtc:new Date('2026-02-20T00:00:00Z'),
    latitude:28.6,longitude:77.2,timezoneId:'Asia/Kolkata',countPerType:1})
    .find(x=>x.scope==='lunar-global');
  const solar=calculateUpcomingEclipses({startUtc:new Date('2024-04-01T00:00:00Z'),
    latitude:USNO_SOLAR_FORT_WORTH_2024_04_08.latitude,
    longitude:USNO_SOLAR_FORT_WORTH_2024_04_08.longitude,
    heightMeters:USNO_SOLAR_FORT_WORTH_2024_04_08.heightMeters,
    timezoneId:'America/Chicago',countPerType:1})
    .find(x=>x.scope==='solar-global');
  if(!lunar||!solar)throw Error('Missing independent real eclipse cases');
  const rows=[
    ...Object.entries(NASA_LUNAR_2026_03_03.contacts).map(([key,reference])=>({
      source:NASA_LUNAR_2026_03_03.url,kind:'lunar',contact:key,
      referenceUtc:reference,actualUtc:lunar.contacts[key as EclipseContactKey]?.utc,
      toleranceSeconds:60,referenceScale:NASA_LUNAR_2026_03_03.sourceScale
    })),
    ...Object.entries(USNO_SOLAR_FORT_WORTH_2024_04_08.contacts).map(([key,reference])=>({
      source:USNO_SOLAR_FORT_WORTH_2024_04_08.url,kind:'solar',contact:key,
      referenceUtc:reference,actualUtc:solar.contacts[key as EclipseContactKey]?.utc,
      toleranceSeconds:15,referenceScale:USNO_SOLAR_FORT_WORTH_2024_04_08.sourceScale
    }))
  ].map(row=>{
    const differenceSeconds=row.actualUtc?
      (Date.parse(row.actualUtc)-Date.parse(row.referenceUtc))/1000:null;
    return {...row,differenceSeconds,
      passed:differenceSeconds!==null&&Math.abs(differenceSeconds)<=row.toleranceSeconds};
  });
  return {total:rows.length,passed:rows.filter(r=>r.passed).length,
    maxAbsDifferenceSeconds:Math.max(...rows.map(r=>Math.abs(r.differenceSeconds??Infinity))),
    lunar:rows.filter(r=>r.kind==='lunar').length,solar:rows.filter(r=>r.kind==='solar').length,
    rows};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const results=verifyPublishedEclipseContacts();
  if(process.argv.includes('--write'))writeFileSync(new URL('./nasaUsnoEclipseContactResults.json',import.meta.url),
    JSON.stringify(results,null,2)+'\n');
  console.log(`NASA/USNO independent contacts ${results.passed}/${results.total}, maximum ${results.maxAbsDifferenceSeconds.toFixed(3)} seconds`);
  if(results.passed!==results.total)process.exitCode=1;
}
