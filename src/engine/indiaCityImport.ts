/** India GeoNames CC-BY populated-place importer. Coordinates are settlement reference points, not exact birth addresses. */
export interface IndiaCityRow {id:string;name:string;asciiName:string;hindiName?:string;stateCode:string;stateName?:string;districtCode:string;latitude:number;longitude:number;population:number;source:'GeoNames';searchKeys?:string[];}
/** GeoNames admin1 codes are NOT LGD codes. Source: https://www.geonames.org/IN/administrative-division-india.html */
export const GEONAMES_INDIA_STATE_NAMES:Readonly<Record<string,string>>={
  '01':'Andaman and Nicobar Islands','02':'Andhra Pradesh','03':'Assam','05':'Chandigarh','07':'Delhi','09':'Gujarat',
  '10':'Haryana','11':'Himachal Pradesh','12':'Jammu and Kashmir','13':'Kerala','14':'Lakshadweep','16':'Maharashtra',
  '17':'Manipur','18':'Meghalaya','19':'Karnataka','20':'Nagaland','21':'Odisha','22':'Puducherry','23':'Punjab',
  '24':'Rajasthan','25':'Tamil Nadu','26':'Tripura','28':'West Bengal','29':'Sikkim','30':'Arunachal Pradesh',
  '31':'Mizoram','33':'Goa','34':'Bihar','35':'Madhya Pradesh','36':'Uttar Pradesh','37':'Chhattisgarh',
  '38':'Jharkhand','39':'Uttarakhand','40':'Telangana','41':'Ladakh','52':'Dadra and Nagar Haveli and Daman and Diu'
};
const DB='jyotish_india_cities_v1',STORE='cities';
const SEARCH_INDEX='searchKeys';
export function citySearchKeys(city:Pick<IndiaCityRow,'name'|'asciiName'|'hindiName'>):string[]{
 const keys=new Set<string>();
 for(const raw of [city.name,city.asciiName,city.hindiName||'']){
  const phrase=raw.trim().toLocaleLowerCase().normalize('NFC');
  if(!phrase)continue;
  keys.add(phrase);
  for(const token of phrase.split(/[\s\-_,.()/]+/))if(token.length>=2)keys.add(token);
 }
 return [...keys];
}
export function parseIndiaGeoNamesLine(line:string):IndiaCityRow|undefined{
 const p=line.split('\t');if(p.length<19)return undefined;
 const [id,name,asciiName,alternates,lat,lon,featureClass,featureCode,country,,stateCode,districtCode]=p;
 if(country!=='IN'||featureClass!=='P'||!/^PPL/.test(featureCode)||!/^\d+$/.test(id)||!name.trim())return undefined;
 const latitude=Number(lat),longitude=Number(lon),population=Number(p[14])||0;
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<6||latitude>38||longitude<68||longitude>98)return undefined;
 const hindiName=alternates.split(',').find(alias=>/[\u0900-\u097f]/.test(alias))?.trim();
 const row:IndiaCityRow={id,name:name.trim(),asciiName:asciiName.trim()||name.trim(),...(hindiName?{hindiName}:{}),
  stateCode:stateCode||'',stateName:GEONAMES_INDIA_STATE_NAMES[stateCode]||'',districtCode:districtCode||'',
  latitude,longitude,population,source:'GeoNames'};
 row.searchKeys=citySearchKeys(row);return row;
}
export function parseIndiaGeoNames(text:string):IndiaCityRow[]{
 const result=new Map<string,IndiaCityRow>();
 for(const line of text.split(/\r?\n/)){const row=parseIndiaGeoNamesLine(line);if(row)result.set(row.id,row);}
 if(!result.size)throw new Error('GeoNames IN.txt में भारत के मान्य populated-place रिकॉर्ड नहीं मिले');
 return [...result.values()];
}
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return reject(new Error('IndexedDB उपलब्ध नहीं'));const req=indexedDB.open(DB,2);req.onupgradeneeded=(event)=>{const db=req.result;const store=db.objectStoreNames.contains(STORE)?req.transaction!.objectStore(STORE):db.createObjectStore(STORE,{keyPath:'id'});if(!store.indexNames.contains('name'))store.createIndex('name','name');if(!store.indexNames.contains('stateCode'))store.createIndex('stateCode','stateCode');if(!store.indexNames.contains(SEARCH_INDEX))store.createIndex(SEARCH_INDEX,SEARCH_INDEX,{multiEntry:true});if(event.oldVersion===1){const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const row=c.value as IndiaCityRow;c.update({...row,stateName:row.stateName||GEONAMES_INDIA_STATE_NAMES[row.stateCode]||'',searchKeys:citySearchKeys(row)});c.continue();};}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function saveChunk(db:IDBDatabase,rows:readonly IndiaCityRow[]):Promise<void>{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');const st=tx.objectStore(STORE);for(const row of rows)st.put({...row,searchKeys:row.searchKeys||citySearchKeys(row)});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
export async function saveIndiaCities(rows:IndiaCityRow[]):Promise<void>{const db=await openDb();try{for(let start=0;start<rows.length;start+=500)await saveChunk(db,rows.slice(start,start+500));}finally{db.close();}}
/** Import large IN.txt files without allocating another array of every input line. */
export async function importIndiaGeoNames(text:string,onProgress?:(count:number)=>void):Promise<number>{
 const db=await openDb();let batch:IndiaCityRow[]=[],count=0;
 try{
  for(let cursor=0;cursor<text.length;){const next=text.indexOf('\n',cursor),end=next<0?text.length:next;const row=parseIndiaGeoNamesLine(text.slice(cursor,end).replace(/\r$/,''));cursor=next<0?text.length:next+1;if(!row)continue;batch.push(row);if(batch.length===500){await saveChunk(db,batch);count+=batch.length;batch=[];if(count%5000===0)onProgress?.(count);}}
  if(batch.length){await saveChunk(db,batch);count+=batch.length;}
  if(!count)throw new Error('GeoNames IN.txt में भारत के मान्य शहर/बस्ती रिकॉर्ड नहीं मिले');
  onProgress?.(count);return count;
 }finally{db.close();}
}
export async function countIndiaCities():Promise<number>{const db=await openDb();try{return await new Promise<number>((resolve,reject)=>{const req=db.transaction(STORE,'readonly').objectStore(STORE).count();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}}
/** Indexed prefix search avoids scanning all imported Indian places on each keystroke. */
export async function searchIndiaCities(query:string,limit=50):Promise<IndiaCityRow[]>{
 const q=query.trim().toLocaleLowerCase().normalize('NFC');if(q.length<2)return [];
 const db=await openDb();
 try{return await new Promise<IndiaCityRow[]>((resolve,reject)=>{
  const result=new Map<string,IndiaCityRow>();const range=IDBKeyRange.bound(q,q+'\uffff');
  const req=db.transaction(STORE,'readonly').objectStore(STORE).index(SEARCH_INDEX).openCursor(range);
  req.onsuccess=()=>{const c=req.result;if(!c){resolve([...result.values()].sort((a,b)=>b.population-a.population).slice(0,limit));return;}const row=c.value as IndiaCityRow;result.set(row.id,row);c.continue();};
  req.onerror=()=>reject(req.error);
 });}finally{db.close();}
}
