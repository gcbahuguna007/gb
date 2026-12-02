/** Run with project Node24+ & installed dependencies: node --import tsx scripts/phase454-export-actual-ingress.mts
 * Emits REAL astronomy.ts computed ingress data for independent Swiss comparison.
 * No product code/config changes, no fallback values.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { findSolarIngress, getSiderealSunLongitude } from '../src/engine/astronomy.ts';
const refs=JSON.parse(readFileSync('validation/phase451/independent_verification_2026.json','utf8')) as {
 ingress:Array<{target_sidereal_degrees:number;published:string}>;
};
const rows=refs.ingress.map(item=>{
  const target=item.target_sidereal_degrees;
  // Published Delhi local date used ONLY for a broad search bracket, not a returned result.
  const localIso=item.published.replace(' ','T')+':00+05:30';
  const start=new Date(Date.parse(localIso)-3*86400000);
  const result=findSolarIngress(start,target);
  const actual=getSiderealSunLongitude(result);
  const residual=((actual-target+540)%360+360)%360-180;
  if(!Number.isFinite(result.getTime()) || Math.abs(residual)>0.001) throw new Error(`Unverified ingress ${target}`);
  return {target_sidereal_degrees:target,utc_ms:result.getTime(),residual_degrees:residual};
});
writeFileSync('validation/phase454/actual_app_ingress_2026.json',JSON.stringify({source:'Actual astronomy.ts',ingress:rows},null,2)+'\n');
console.log(`Exported ${rows.length} actual app ingress events for independent comparison`);
