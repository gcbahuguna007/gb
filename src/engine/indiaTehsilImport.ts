/** Offline LGD sub-district directory import. Names alone never imply birth coordinates. */
export interface TehsilRow {
  code:string; name:string; district:string; state:string; districtCode:string; stateCode:string;
  /** Optional readable labels for the bundled Uttarakhand directory. */
  nameHindi?:string; aliases?:readonly string[];
  /** Bundled IGOD names have no assigned LGD code; never use their local IDs for coordinate lookup. */
  source?:'IGOD'|'LGD';
}
const DB='jyotish_lgd_tehsils_v1';
const STORE='tehsils';
export function parseLgdTehsilCsv(csv:string):TehsilRow[] {
  const lines:string[][]=[]; let field='', row:string[]=[], quoted=false;
  for(let i=0;i<csv.length;i++) { const c=csv[i];
    if(c==='"'){if(quoted&&csv[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(c===','&&!quoted){row.push(field);field='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&csv[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))lines.push(row);row=[];field='';}
    else field+=c;
  }
  if(quoted)throw new Error('CSV में बंद उद्धरण चिह्न नहीं मिला');
  row.push(field);if(row.some(x=>x.trim()))lines.push(row);
  if(!lines.length)throw new Error('CSV खाली है');
  const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const headers=lines[0].map(norm);
  const col=(...aliases:string[])=>headers.findIndex(h=>aliases.map(norm).includes(h));
  const ix={code:col('subdistrictcode','subdistrictlgdcode','subdistrict_code','tehsilcode'),name:col('subdistrictnameenglish','subdistrictname','subdistrict_name','tehsilname','name'),district:col('districtnameenglish','districtname','district_name'),state:col('statenameenglish','statename','state_name'),districtCode:col('districtcode','districtlgdcode'),stateCode:col('statecode','statelgdcode')};
  if([ix.code,ix.name,ix.district,ix.state].some(n=>n<0))throw new Error('LGD CSV में उप-जिला कोड, नाम, जिला और राज्य के कॉलम आवश्यक हैं');
  const unique=new Map<string,TehsilRow>();
  for(const cells of lines.slice(1)){
    const get=(n:number)=>n<0?'':(cells[n]||'').trim();
    const r={code:get(ix.code),name:get(ix.name),district:get(ix.district),state:get(ix.state),districtCode:get(ix.districtCode),stateCode:get(ix.stateCode)};
    if(!r.code||!r.name||!r.district||!r.state)continue;
    if(!/^\d+$/.test(r.code))continue;
    unique.set(`${r.stateCode}:${r.districtCode}:${r.code}`,r);
  }
  if(!unique.size)throw new Error('मान्य तहसील रिकॉर्ड नहीं मिले');
  return [...unique.values()];
}
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return reject(new Error('IndexedDB उपलब्ध नहीं'));const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function saveTehsils(rows:TehsilRow[]):Promise<void>{const db=await openDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');const st=tx.objectStore(STORE);st.clear();for(const r of rows)st.put({...r,id:`${r.stateCode}:${r.districtCode}:${r.code}`});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export async function loadTehsils():Promise<TehsilRow[]>{const db=await openDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction(STORE,'readonly').objectStore(STORE).getAll();req.onsuccess=()=>resolve((req.result as (TehsilRow&{id:string})[]).map(({id,...r})=>r));req.onerror=()=>reject(req.error);});}finally{db.close();}}
export function searchTehsils(rows:readonly TehsilRow[],query:string,limit=50):TehsilRow[]{const q=query.trim().toLocaleLowerCase();if(q.length<2)return [];return rows.filter(r=>`${r.name} ${r.nameHindi||''} ${r.aliases?.join(' ')||''} ${r.district} ${r.state} ${r.code}`.toLocaleLowerCase().includes(q)).slice(0,limit);}
