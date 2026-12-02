/** Offline GeoNames worldwide populated-place import. Settlement coordinates are approximate reference points. */
export interface WorldCityRow {id:string;name:string;asciiName:string;countryCode:string;admin1:string;admin2:string;latitude:number;longitude:number;population:number;timezoneId:string;featureCode:string;source:'GeoNames'}
const DB='jyotish_world_cities_v1', STORE='places';
export function parseWorldGeoNames(text:string):WorldCityRow[]{
 const rows=new Map<string,WorldCityRow>();
 for(const line of text.split(/\r?\n/)){
  const p=line.split('\t');if(p.length<19)continue;
  const [id,name,asciiName,,lat,lon,featureClass,featureCode,countryCode,,admin1,admin2]=p;
  const population=p[14],timezoneId=p[17];
  const latitude=Number(lat),longitude=Number(lon);
  if(!/^\d+$/.test(id)||!name?.trim()||featureClass!=='P'||!/^PPL|^STLMT/.test(featureCode)||!/^([A-Z]{2})$/.test(countryCode)||!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude > 90||longitude < -180||longitude > 180)continue;
  rows.set(id,{id,name:name.trim(),asciiName:asciiName.trim(),countryCode,admin1:admin1||'',admin2:admin2||'',latitude,longitude,population:Number(population)||0,timezoneId:timezoneId||'',featureCode,source:'GeoNames'});
 }
 if(!rows.size)throw new Error('GeoNames डेटा में मान्य वैश्विक शहर रिकॉर्ड नहीं मिले');
 return [...rows.values()];
}
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return reject(new Error('IndexedDB उपलब्ध नहीं'));const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE)){const st=db.createObjectStore(STORE,{keyPath:'id'});st.createIndex('countryCode','countryCode');st.createIndex('name','name');}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function saveWorldCities(rows:WorldCityRow[],onProgress?:(count:number)=>void):Promise<void>{const db=await openDb();try{for(let i=0;i<rows.length;i+=500){await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');for(const r of rows.slice(i,i+500))tx.objectStore(STORE).put(r);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});onProgress?.(Math.min(i+500,rows.length));}}finally{db.close();}}
export async function searchWorldCities(query:string,limit=50):Promise<WorldCityRow[]>{const q=query.trim().toLocaleLowerCase();if(q.length<2)return [];const db=await openDb();try{return await new Promise((resolve,reject)=>{const result:WorldCityRow[]=[];const req=db.transaction(STORE,'readonly').objectStore(STORE).openCursor();req.onsuccess=()=>{const c=req.result;if(!c){resolve(result.sort((a,b)=>b.population-a.population));return;}const r=c.value as WorldCityRow;if(`${r.name} ${r.asciiName} ${r.countryCode}`.toLocaleLowerCase().includes(q)){result.push(r);result.sort((a,b)=>b.population-a.population);if(result.length>limit)result.pop();}c.continue();};req.onerror=()=>reject(req.error);});}finally{db.close();}}
