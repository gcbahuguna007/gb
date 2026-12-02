/** Coordinates are a separate, evidence-backed dataset; LGD names are not geocodes. */
export type UnitType = 'TEHSIL' | 'BLOCK';
export interface CoordinateRecord { unit:UnitType; lgdCode:string; stateCode:string; districtCode:string; latitude:number; longitude:number; source:string; sourceId:string; accuracy:'settlement'|'office'|'surveyed'; }
export const coordinateKey=(r:Pick<CoordinateRecord,'unit'|'lgdCode'|'stateCode'|'districtCode'>)=>`${r.unit}:${r.stateCode}:${r.districtCode}:${r.lgdCode}`;
export function parseVerifiedCoordinateCsv(csv:string):CoordinateRecord[]{
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines.length<2)throw new Error('निर्देशांक CSV खाली है');
 const headers=lines.shift()!.split(',').map(s=>s.trim().toLowerCase().replace(/[^a-z]/g,''));
 const fields=['unit','lgdcode','statecode','districtcode','latitude','longitude','source','sourceid','accuracy'];
 const indices=fields.map(x=>headers.indexOf(x));if(indices.some(i=>i<0))throw new Error('CSV में आवश्यक कॉलम नहीं हैं');
 const found=new Map<string,CoordinateRecord>();
 for(const line of lines){if(!line.trim())continue;const cells=line.split(',').map(x=>x.trim());const v=Object.fromEntries(fields.map((x,i)=>[x,cells[indices[i]]||'']));
 const lat=Number(v.latitude),lon=Number(v.longitude);
 if(!['TEHSIL','BLOCK'].includes(v.unit)||!/^\d+$/.test(v.lgdcode)||!/^\d+$/.test(v.statecode)||!/^\d+$/.test(v.districtcode)||!v.latitude||!v.longitude||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<6||lat>38||lon<68||lon>98||!v.source||!v.sourceid||!['settlement','office','surveyed'].includes(v.accuracy))throw new Error(`अमान्य या बिना स्रोत के निर्देशांक: ${line.slice(0,100)}`);
 const r:CoordinateRecord={unit:v.unit as UnitType,lgdCode:v.lgdcode,stateCode:v.statecode,districtCode:v.districtcode,latitude:lat,longitude:lon,source:v.source,sourceId:v.sourceid,accuracy:v.accuracy as CoordinateRecord['accuracy']};
 const key=coordinateKey(r);if(found.has(key))throw new Error(`डुप्लिकेट LGD निर्देशांक: ${key}`);found.set(key,r);
 }return [...found.values()];
}
const DB='jyotish_lgd_coordinates_v1';
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{req.result.createObjectStore('coordinates',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function saveCoordinates(rows:CoordinateRecord[]):Promise<void>{const db=await openDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('coordinates','readwrite');const st=tx.objectStore('coordinates');st.clear();rows.forEach(r=>st.put({...r,id:coordinateKey(r)}));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export async function loadCoordinates():Promise<CoordinateRecord[]>{const db=await openDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction('coordinates','readonly').objectStore('coordinates').getAll();req.onsuccess=()=>resolve((req.result as (CoordinateRecord&{id:string})[]).map(({id,...r})=>r));req.onerror=()=>reject(req.error);});}finally{db.close();}}
export function findCoordinates(rows:readonly CoordinateRecord[],unit:UnitType,lgdCode:string,stateCode:string,districtCode:string){return rows.find(r=>coordinateKey(r)===`${unit}:${stateCode}:${districtCode}:${lgdCode}`);}
