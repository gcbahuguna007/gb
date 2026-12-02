/**
 * Bundled GeoNames India birthplace directory — no IndexedDB import or internet.
 * Each search loads only one gzip-compressed first-letter shard from app assets.
 * Settlement reference points are NOT exact home/hospital birth coordinates.
 * GeoNames: CC BY 4.0 — https://www.geonames.org/
 */
import { GEONAMES_INDIA_STATE_NAMES } from './indiaCityImport.ts';
import { normalizeHinglishPhonetic } from './smartLocationSearchEngine.ts';

/** ID, native name, ASCII name, Hindi alias, GeoNames state/district codes, WGS84 lat/lon, population. */
export type PackedIndiaBirthplace = readonly [string,string,string,string,string,string,number,number,number];
export interface IndiaBirthplaceMatch {
  id:string;name:string;asciiName:string;hindiName:string;
  stateName:string;stateCode:string;districtCode:string;
  latitude:number;longitude:number;population:number;score:number;
}
interface IndiaBirthplaceManifest {
  version:string;recordCount:number;license:string;
  shards:Record<string,{file:string;count:number}>;
}

let manifestPromise:Promise<IndiaBirthplaceManifest|null>|null=null;
let cachedLetter='';
let cachedShard:Promise<PackedIndiaBirthplace[]>|null=null;

export async function getBundledIndiaBirthplaceManifest():Promise<IndiaBirthplaceManifest|null>{
  if(!manifestPromise)manifestPromise=fetch('/india-places/manifest.json')
    .then(response=>response.ok?response.json() as Promise<IndiaBirthplaceManifest>:null)
    .catch(()=>null);
  return manifestPromise;
}

async function readGzipShard(letter:string):Promise<PackedIndiaBirthplace[]>{
  const manifest=await getBundledIndiaBirthplaceManifest();
  const filename=manifest?.shards[letter]?.file;
  if(!filename)return [];
  if(typeof DecompressionStream==='undefined')throw new Error('इस ब्राउज़र में संकुचित जन्मस्थान सूची पढ़ने की सुविधा उपलब्ध नहीं है');
  const response=await fetch(`/india-places/${filename}`);
  if(!response.ok)throw new Error('ऑफलाइन जन्मस्थान डेटा नहीं मिला');
  const stream=response.body;
  if(!stream)throw new Error('जन्मस्थान डेटा खाली है');
  const decompressed=stream.pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(decompressed).text()) as PackedIndiaBirthplace[];
}

const comparable=(name:string):string=>name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim();
const skeleton=(word:string):string=>word.replace(/[aeiou\s]/g,'');
const sound=(word:string):string=>word.replace(/sh/g,'s').replace(/n(?=[pbm])/g,'m');

/** Pure filter/ranker for tests and lightweight asynchronous UI search. */
export function filterBundledIndiaBirthplaces(
  rows:readonly PackedIndiaBirthplace[],query:string,stateFilter='',limit=50,districtCodeFilter=''
):IndiaBirthplaceMatch[]{
  const raw=query.trim().toLocaleLowerCase();
  const roman=sound(comparable(normalizeHinglishPhonetic(raw)));
  const consonants=skeleton(roman);
  const hindiInput=/[\u0900-\u097f]/.test(raw);
  if(raw.length<2||!roman)return [];
  const matches:IndiaBirthplaceMatch[]=[];
  for(const row of rows){
    const [id,name,asciiName,hindiName,stateCode,districtCode,latitude,longitude,population]=row;
    if(districtCodeFilter && districtCode!==districtCodeFilter)continue;
    const stateName=GEONAMES_INDIA_STATE_NAMES[stateCode]||'';
    if(stateFilter&&stateName!==stateFilter)continue;
    const latin=sound(comparable(asciiName||name));
    const native=comparable(name);
    const hindi=comparable(hindiName);
    let score=0;
    if(latin===roman||native===roman||hindi===raw)score=6;
    else if(latin.startsWith(roman)||native.startsWith(roman)||hindi.startsWith(raw))score=5;
    else if(latin.split(' ').some(part=>part.startsWith(roman)))score=4;
    else if(consonants.length>=2&&(hindiInput||consonants.length>=3)&&skeleton(latin).startsWith(consonants))score=3;
    else if(roman.length>=3&&(latin.includes(roman)||native.includes(roman)))score=2;
    if(!score)continue;
    matches.push({id,name,asciiName,hindiName,stateName,stateCode,districtCode,latitude,longitude,population,score});
  }
  matches.sort((a,b)=>b.score-a.score||b.population-a.population||a.name.localeCompare(b.name));
  return matches.slice(0,Math.max(1,limit));
}

export async function searchBundledIndiaBirthplaces(
  query:string,stateFilter='',limit=50,districtCodeFilter=''
):Promise<IndiaBirthplaceMatch[]>{
  const roman=comparable(normalizeHinglishPhonetic(query.trim()));
  if(query.trim().length<2||!roman)return [];
  const letter=roman.match(/[a-z]/)?.[0]||'_';
  if(cachedLetter!==letter||!cachedShard){
    cachedLetter=letter;
    cachedShard=readGzipShard(letter).catch(error=>{if(cachedLetter===letter)cachedShard=null;throw error;});
  }
  return filterBundledIndiaBirthplaces(await cachedShard,query,stateFilter,limit,districtCodeFilter);
}
