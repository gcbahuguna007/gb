/** LGD Development Block CSV import; blocks are not the same as tehsils. No implied coordinates. */
export interface BlockRow { code:string; name:string; district:string; state:string; districtCode:string; stateCode:string; }
const DB='jyotish_lgd_blocks_v1', STORE='blocks';
export function parseLgdBlockCsv(csv:string):BlockRow[]{
 const lines:string[][]=[];let field='',row:string[]=[],quoted=false;
 for(let i=0;i<csv.length;i++){const c=csv[i];if(c==='"'){if(quoted&&csv[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
 else if(c===','&&!quoted){row.push(field);field='';}
 else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&csv[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))lines.push(row);row=[];field='';}
 else field+=c;}
 if(quoted)throw new Error('CSV में उद्धरण चिह्न अधूरा है');row.push(field);if(row.some(x=>x.trim()))lines.push(row);
 if(!lines.length)throw new Error('CSV खाली है');
 const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const heads=lines[0].map(norm),col=(...names:string[])=>heads.findIndex(h=>names.map(norm).includes(h));
 const ix={code:col('blockcode','blocklgdcode','developmentblockcode','block_code'),name:col('blocknameenglish','blockname','developmentblockname','block_name'),district:col('districtnameenglish','districtname','district_name'),state:col('statenameenglish','statename','state_name'),districtCode:col('districtcode','districtlgdcode'),stateCode:col('statecode','statelgdcode')};
 if([ix.code,ix.name,ix.district,ix.state].some(n=>n<0))throw new Error('LGD CSV में ब्लॉक कोड, नाम, जिला और राज्य के कॉलम आवश्यक हैं');
 const unique=new Map<string,BlockRow>();
 for(const cells of lines.slice(1)){const get=(n:number)=>n<0?'':(cells[n]||'').trim();const r={code:get(ix.code),name:get(ix.name),district:get(ix.district),state:get(ix.state),districtCode:get(ix.districtCode),stateCode:get(ix.stateCode)};
 if(!r.code||!r.name||!r.district||!r.state||!/^\d+$/.test(r.code))continue;
 // LGD block codes can repeat across districts: use full parent identity.
 unique.set(`${r.stateCode||r.state}:${r.districtCode||r.district}:${r.code}`,r);}
 if(!unique.size)throw new Error('मान्य ब्लॉक रिकॉर्ड नहीं मिले');return [...unique.values()];
}
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return reject(new Error('IndexedDB उपलब्ध नहीं'));const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function saveBlocks(rows:BlockRow[]):Promise<void>{const db=await openDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);st.clear();for(const r of rows)st.put({...r,id:`${r.stateCode||r.state}:${r.districtCode||r.district}:${r.code}`});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export async function loadBlocks():Promise<BlockRow[]>{const db=await openDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction(STORE,'readonly').objectStore(STORE).getAll();req.onsuccess=()=>resolve((req.result as (BlockRow&{id:string})[]).map(({id,...r})=>r));req.onerror=()=>reject(req.error);});}finally{db.close();}}
export function searchBlocks(rows:readonly BlockRow[],query:string,limit=50):BlockRow[]{const q=query.trim().toLocaleLowerCase();if(q.length<2)return [];return rows.filter(r=>`${r.name} ${r.district} ${r.state} ${r.code}`.toLocaleLowerCase().includes(q)).slice(0,Math.max(0,limit));}
