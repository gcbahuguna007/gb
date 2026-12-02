/**
 * Export actual app-computed planetary positions for the 132 synthetic charts.
 * Run ONLY after npm ci: node --import tsx scripts/export-stage2-app-132.mts
 * This does not import or call Swiss Ephemeris. It uses the production engine.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {calculateVedicPlanets} from '../src/engine/astronomy.ts';

const input=resolve('validation/STAGE2_SWISS_132_OFFLINE_REFERENCE.json');
const output=resolve('validation/STAGE2_APP_132_ACTUAL_OUTPUT.json');
const raw=readFileSync(input,'utf8');
const refs=JSON.parse(raw);
if(refs.format!=='jgb-stage2-independent-swiss-reference-v1'||refs.count!==132||refs.samples?.length!==132)
 throw Error('The independent synthetic reference file has changed or is incomplete');
const ids=['sun','moon','mars','mercury','jupiter','venus','saturn'];
const exact=(chart,id)=>{
 const hits=chart.planets.filter(p=>p.id===id);
 if(hits.length!==1||!Number.isFinite(hits[0].longitude))throw Error(`Missing/invalid app-computed ${id}`);
 const v=hits[0].longitude;
 if(v<0||v>=360)throw Error(`App longitude outside 0..360: ${id}`);
 return v;
};
const samples=refs.samples.map(s=>{
 const utc=new Date(s.utc);
 if(!Number.isFinite(utc.getTime()))throw Error(`Invalid UTC ${s.id}`);
 const mean=calculateVedicPlanets(utc,s.latitude,s.longitude,'Lahiri',{houseSystem:'Placidus',nodeMode:'Mean'});
 const truth=calculateVedicPlanets(utc,s.latitude,s.longitude,'Lahiri',{houseSystem:'Placidus',nodeMode:'True'});
 for(const k of ids){
  const diff=Math.abs(exact(mean,k)-exact(truth,k));
  if(Math.min(diff,360-diff)>1e-5)throw Error(`Mean/True node option changed ${k}: ${s.id}`);
 }
 const asc=mean.ascendant?.longitude;
 if(!Number.isFinite(asc)||asc<0||asc>=360)throw Error(`Invalid calculated lagna ${s.id}`);
 return {id:s.id,utc:s.utc,latitude:s.latitude,longitude:s.longitude,
  lagnaLongitudeSidereal:asc,
  planets:Object.fromEntries([...ids.map(id=>[id,exact(mean,id)]),
   ['rahu_mean',exact(mean,'rahu')],['ketu_mean',exact(mean,'ketu')],
   ['rahu_true',exact(truth,'rahu')],['ketu_true',exact(truth,'ketu')]])};
});
const result={format:'jgb-stage2-app-position-export-v1',sourceEngine:'calculateVedicPlanets',
 containsPersonalData:false,count:samples.length,
 referenceSha256:createHash('sha256').update(raw).digest('hex'),samples};
writeFileSync(output,JSON.stringify(result,null,2)+'\n','utf8');
console.log(JSON.stringify({actualAppCases:result.count,output,referenceSha256:result.referenceSha256}));
