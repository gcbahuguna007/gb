/** Deterministic audit of coordinate-frame provenance; never silently mixes sidereal and tropical longitudes. */
export type ZodiacFrame = 'SIDEREAL' | 'TROPICAL';
export interface LongitudeEvidence { source: string; planet: string; longitude: number; frame: ZodiacFrame; ayanamshaDegrees?: number; epochJD: number; }
export interface LongitudeAuditResult { ok: boolean; problems: string[]; normalizedSidereal: {source:string; planet:string; longitude:number}[]; }
const mod360=(v:number)=>((v%360)+360)%360;
const angularError=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180);
/** Compares multiple independent engines only when epochs and coordinate provenance agree. */
export function auditPlanetLongitudes(rows: readonly LongitudeEvidence[], toleranceDegrees=0.01, epochToleranceDays=1e-7):LongitudeAuditResult {
  if(!Number.isFinite(toleranceDegrees)||toleranceDegrees<0||!Number.isFinite(epochToleranceDays)||epochToleranceDays<0) throw new RangeError('Invalid tolerances');
  const problems:string[]=[];
  const normalizedSidereal:{source:string;planet:string;longitude:number}[]=[];
  const groups=new Map<string,{source:string; longitude:number; epochJD:number; ayanamshaDegrees?:number}[]>();
  for(const [i,r] of rows.entries()) {
    if(!r || !r.source?.trim() || !r.planet?.trim() || !Number.isFinite(r.longitude) || !Number.isFinite(r.epochJD) || r.longitude<0 || r.longitude>=360 || !['SIDEREAL','TROPICAL'].includes(r.frame)) {problems.push(`INVALID_ROW:${i}`);continue;}
    if(r.frame==='TROPICAL' && (!Number.isFinite(r.ayanamshaDegrees) || r.ayanamshaDegrees!<0 || r.ayanamshaDegrees!>=360)) {problems.push(`MISSING_AYANAMSHA:${i}`);continue;}
    if(r.frame==='SIDEREAL' && r.ayanamshaDegrees!==undefined && (!Number.isFinite(r.ayanamshaDegrees) || r.ayanamshaDegrees<0 || r.ayanamshaDegrees>=360)) {problems.push(`INVALID_AYANAMSHA:${i}`);continue;}
    const sidereal=mod360(r.longitude-(r.frame==='TROPICAL'?r.ayanamshaDegrees!:0));
    normalizedSidereal.push({source:r.source,planet:r.planet,longitude:sidereal});
    const group=groups.get(r.planet)||[];
    group.push({source:r.source,longitude:sidereal,epochJD:r.epochJD,ayanamshaDegrees:r.ayanamshaDegrees});
    groups.set(r.planet,group);
  }
  for(const [planet,items] of groups) for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++) {
    const a=items[i],b=items[j];
    if(Math.abs(a.epochJD-b.epochJD)>epochToleranceDays) {problems.push(`EPOCH_MISMATCH:${planet}:${a.source}:${b.source}`);continue;}
    if(a.ayanamshaDegrees!==undefined && b.ayanamshaDegrees!==undefined && angularError(a.ayanamshaDegrees,b.ayanamshaDegrees)>toleranceDegrees) problems.push(`AYANAMSHA_MISMATCH:${planet}:${a.source}:${b.source}`);
    if(angularError(a.longitude,b.longitude)>toleranceDegrees) problems.push(`LONGITUDE_MISMATCH:${planet}:${a.source}:${b.source}`);
  }
  return {ok:problems.length===0,problems,normalizedSidereal};
}
