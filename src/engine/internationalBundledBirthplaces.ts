/**
 * Offline GeoNames CA/US/AU/AE/MY/SA/GB/NP birthplace directory, loaded one gzip shard per
 * country/initial. Keeps GeoNames IANA time zones for historical DST conversion.
 * Attribution: GeoNames CC BY 4.0 — https://www.geonames.org/
 */
import { normalizeHinglishPhonetic } from './smartLocationSearchEngine.ts';
import { WORLD_MAJOR_COUNTRY_CODES, WORLD_MAJOR_COUNTRY_LABELS } from './worldMajorCountryLabels.ts';

export type InternationalCountryCode = string;
export type InternationalCountryFilter=InternationalCountryCode|'ALL'|'ENGLAND';
/** ID, name, ASCII, Hindi, admin1, admin2, WGS84 lat/lon, pop, IANA timezone, optional region and aliases. */
export type PackedInternationalPlace=readonly [string,string,string,string,string,string,number,number,number,string,string?,string?];

export const INTERNATIONAL_COUNTRY_LABELS:Readonly<Record<string,{en:string;hi:string}>>={
  ...WORLD_MAJOR_COUNTRY_LABELS,
  CA:{en:'Canada',hi:'कनाडा'},US:{en:'United States',hi:'अमेरिका (USA)'},AU:{en:'Australia',hi:'ऑस्ट्रेलिया'},
  AE:{en:'United Arab Emirates',hi:'संयुक्त अरब अमीरात (UAE)'},
  MY:{en:'Malaysia',hi:'मलेशिया'},SA:{en:'Saudi Arabia',hi:'सऊदी अरब'},
  GB:{en:'United Kingdom',hi:'ब्रिटेन (UK)'},NP:{en:'Nepal',hi:'नेपाल'}
};

/** GeoNames admin1 codes, not LGD/Census/ISO county identifiers. */
export const INTERNATIONAL_ADMIN1_NAMES:Readonly<Partial<Record<string,Readonly<Record<string,string>>>>>= {
  AU:{'01':'Australian Capital Territory','02':'New South Wales','03':'Northern Territory','04':'Queensland',
    '05':'South Australia','06':'Tasmania','07':'Victoria','08':'Western Australia'},
  CA:{'01':'Alberta','02':'British Columbia','03':'Manitoba','04':'New Brunswick','05':'Newfoundland and Labrador',
    '07':'Nova Scotia','08':'Ontario','09':'Prince Edward Island','10':'Quebec','11':'Saskatchewan',
    '12':'Yukon','13':'Northwest Territories','14':'Nunavut'},
  US:{AK:'Alaska',AL:'Alabama',AR:'Arkansas',AZ:'Arizona',CA:'California',CO:'Colorado',CT:'Connecticut',
    DC:'District of Columbia',DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',IA:'Iowa',ID:'Idaho',
    IL:'Illinois',IN:'Indiana',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',MA:'Massachusetts',MD:'Maryland',
    ME:'Maine',MI:'Michigan',MN:'Minnesota',MO:'Missouri',MS:'Mississippi',MT:'Montana',NC:'North Carolina',
    ND:'North Dakota',NE:'Nebraska',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NV:'Nevada',
    NY:'New York',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',
    SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VA:'Virginia',
    VT:'Vermont',WA:'Washington',WI:'Wisconsin',WV:'West Virginia',WY:'Wyoming',
    PR:'Puerto Rico',GU:'Guam',VI:'U.S. Virgin Islands',AS:'American Samoa',MP:'Northern Mariana Islands'},
  // For these countries we bundle the GeoNames-derived, human-readable
  // region label with each record. That label is preferred over numeric codes.
  AE:{},MY:{},SA:{},GB:{ENG:'England',SCT:'Scotland',WLS:'Wales',NIR:'Northern Ireland'},NP:{}
};

export interface InternationalBirthplaceMatch {
  id:string;name:string;asciiName:string;hindiName:string;source?:'geonames'|'curated';
  countryCode:InternationalCountryCode;countryName:string;
  admin1Code:string;admin1Name:string;admin2Code:string;
  latitude:number;longitude:number;population:number;
  timezoneId:string;score:number;
}
export interface InternationalBirthplaceManifest {
  version:string;recordCount:number;license:string;
  countries:Record<InternationalCountryCode,{recordCount:number;shards:Record<string,{file:string;count:number}>}>;
}

const baseCodes:readonly string[]=['CA','US','AU','AE','MY','SA','GB','NP'];
export const INTERNATIONAL_COUNTRY_CODES:readonly string[]=[...baseCodes,...WORLD_MAJOR_COUNTRY_CODES];
let manifestPromise:Promise<InternationalBirthplaceManifest|null>|null=null;
const cachedShards=new Map<string,Promise<PackedInternationalPlace[]>>();

export async function getInternationalBirthplaceManifest():Promise<InternationalBirthplaceManifest|null>{
  if(!manifestPromise)manifestPromise=fetch('/international-places/manifest.json')
    .then(response=>response.ok?response.json() as Promise<InternationalBirthplaceManifest>:null)
    .catch(()=>null);
  return manifestPromise;
}

async function readShard(country:InternationalCountryCode,letter:string):Promise<PackedInternationalPlace[]>{
  const manifest=await getInternationalBirthplaceManifest();
  const file=manifest?.countries[country]?.shards[letter]?.file;
  if(!file)return [];
  if(typeof DecompressionStream==='undefined')throw new Error('इस ब्राउज़र में ऑफलाइन शहर डेटा खोलने का समर्थन नहीं है');
  const response=await fetch(`/international-places/${country}/${file}`);
  if(!response.ok||!response.body)throw new Error(`${country} शहर डेटा पढ़ा नहीं जा सका`);
  const unpacked=response.body.pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(unpacked).text()) as PackedInternationalPlace[];
}

/** Lightweight additional country cities; one global first-letter shard per query,
 * not 85 simultaneous Android WebView requests. Original eight-country GeoNames pack is unchanged.
 * Each entry is a curated city-centre reference point, NOT an official GeoNames geocode. */
export type PackedWorldMajorPlace = readonly [string,string,string,string,string,string,number,number,string,string,number?];
export interface WorldMajorBirthplaceManifest {
  version:string; recordCount:number; countryCount:number;
  countries:Record<string,{recordCount:number;en:string;hi:string}>;
  shards:Record<string,{file:string;count:number}>;
}
let worldManifestPromise:Promise<WorldMajorBirthplaceManifest|null>|null=null;
const worldShards = new Map<string,Promise<PackedWorldMajorPlace[]>>();
export function getWorldMajorBirthplaceManifest():Promise<WorldMajorBirthplaceManifest|null>{
  if(!worldManifestPromise)worldManifestPromise=fetch('/world-major-places/manifest.json')
    .then(response=>response.ok?response.json() as Promise<WorldMajorBirthplaceManifest>:null)
    .catch(()=>null);
  return worldManifestPromise;
}
async function readWorldMajorShard(letter:string):Promise<PackedWorldMajorPlace[]>{
  const manifest=await getWorldMajorBirthplaceManifest();
  const file=manifest?.shards[letter]?.file;
  if(!file)return [];
  if(typeof DecompressionStream==='undefined')throw new Error('ऑफ़लाइन विश्व शहरों के डेटा को खोलने का समर्थन नहीं है');
  const response=await fetch(`/world-major-places/${file}`);
  if(!response.ok||!response.body)throw new Error('विश्व शहरों का ऑफ़लाइन पैक उपलब्ध नहीं है');
  return JSON.parse(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text()) as PackedWorldMajorPlace[];
}
async function searchWorldMajorBirthplaces(letter:string,query:string,limit:number,countryFilter:string,admin1CodeFilter:string,admin2CodeFilter:string):Promise<InternationalBirthplaceMatch[]>{
  let promise=worldShards.get(letter);
  if(!promise){
    if(worldShards.size>=3)worldShards.clear();
    promise=readWorldMajorShard(letter).catch(error=>{worldShards.delete(letter);throw error;});
    worldShards.set(letter,promise);
  }
  const rows=await promise;
  const countries=new Set(countryFilter==='ALL'?WORLD_MAJOR_COUNTRY_CODES:[countryFilter]);
  const selected=rows.filter(row=>countries.has(row[4]));
  const results:InternationalBirthplaceMatch[]=[];
  // Reuse the same Hindi/English matching and deterministic sort as the old eight countries.
  for(const country of new Set(selected.map(row=>row[4]))){
    const converted:PackedInternationalPlace[]=selected.filter(row=>row[4]===country).map(row=>[
      row[0],row[1],row[2],row[3],row[5],'',row[6],row[7],row[10]||0,row[8],row[5]
    ]);
    for(const match of filterInternationalBirthplaces(converted,country,query,limit,'',admin1CodeFilter,admin2CodeFilter))
      results.push({...match,source:selected.find(row=>row[0]===match.id)?.[9]==='geonames'?'geonames':'curated'});
  }
  return results.sort((a,b)=>b.score-a.score||b.population-a.population||a.name.localeCompare(b.name)).slice(0,limit);
}

const normalized=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim();
const phonetic=(value:string)=>value.replace(/sh/g,'s').replace(/n(?=[pbm])/g,'m');
const skeleton=(value:string)=>value.replace(/[aeiou\s]/g,'');

export function filterInternationalBirthplaces(
  rows:readonly PackedInternationalPlace[],country:InternationalCountryCode,query:string,limit=50,regionFilter='',admin1CodeFilter='',admin2CodeFilter=''
):InternationalBirthplaceMatch[]{
  const raw=query.trim().toLowerCase();
  // Preserve literal English spelling: the generic Hindi phonetic normalizer
  // turns English "New" into "nev" and "Washington" into "vasington".
  const alternatives=[...new Set([normalized(raw),normalized(normalizeHinglishPhonetic(raw))])]
    .map(phonetic).filter(Boolean);
  const hindiInput=/[\u0900-\u097f]/.test(raw);
  if(raw.length<2||alternatives.length===0)return [];
  const results:InternationalBirthplaceMatch[]=[];
  for(const row of rows){
    const [id,name,asciiName,hindiName,admin1Code,admin2Code,latitude,longitude,population,timezoneId,regionName='',searchAliases='']=row;
    if(admin1CodeFilter && admin1Code!==admin1CodeFilter)continue;
    if(admin2CodeFilter && admin2Code!==admin2CodeFilter)continue;
    const admin1Name=regionName||INTERNATIONAL_ADMIN1_NAMES[country]?.[admin1Code]||'';
    if(regionFilter&&admin1Name!==regionFilter)continue;
    const latin=phonetic(normalized(asciiName||name));
    const hi=normalized(hindiName);
    const native=normalized(name);
    const aliases=searchAliases?searchAliases.split('|'):[];
    const latinAliases=aliases.map(alias=>phonetic(normalized(alias)));
    const rawAliases=aliases.map(normalized);
    let score=0;
    for(const roman of alternatives){
      const consonants=skeleton(roman);
      if(latin===roman||native===roman||hi===raw||rawAliases.includes(raw)||latinAliases.includes(roman))score=Math.max(score,6);
      else if(latin.startsWith(roman)||native.startsWith(roman)||hi.startsWith(raw)||
        rawAliases.some(alias=>alias.startsWith(raw))||latinAliases.some(alias=>alias.startsWith(roman)))score=Math.max(score,5);
      else if(latin.split(' ').some(word=>word.startsWith(roman)))score=Math.max(score,4);
      else if(consonants.length>=2&&(hindiInput||consonants.length>=3)&&skeleton(latin).startsWith(consonants))score=Math.max(score,3);
      else if(roman.length>=3&&(latin.includes(roman)||native.includes(roman)))score=Math.max(score,2);
    }
    if(!score)continue;
    // Populated "New York City" should outrank zero-population hamlets named
    // "New York". Keep the same-name entries visible for disambiguation.
    if(population>=10000)score++;
    results.push({id,name,asciiName,hindiName,countryCode:country,countryName:INTERNATIONAL_COUNTRY_LABELS[country]?.en||country,
      admin1Code,admin1Name,admin2Code,
      latitude,longitude,population,timezoneId,score,source:'geonames'});
  }
  results.sort((a,b)=>b.score-a.score||b.population-a.population||a.name.localeCompare(b.name));
  return results.slice(0,Math.max(1,limit));
}

export async function searchInternationalBirthplaces(
  query:string,countryFilter:InternationalCountryFilter='ALL',limit=50,admin1CodeFilter='',admin2CodeFilter=''
):Promise<InternationalBirthplaceMatch[]>{
  const trimmed=query.trim();
  const roman=/[\u0900-\u097f]/.test(trimmed)?normalized(normalizeHinglishPhonetic(trimmed)):normalized(trimmed);
  if(query.trim().length<2||!roman)return [];
  const letter=roman.match(/[a-z]/)?.[0]||'_';
  const selected:readonly InternationalCountryCode[]=countryFilter==='ALL'?baseCodes:
    countryFilter==='ENGLAND'?['GB']:baseCodes.includes(countryFilter)?[countryFilter]:[];
  const groups=await Promise.all(selected.map(async country=>{
    const key=`${country}:${letter}`;
    let shard=cachedShards.get(key);
    if(!shard){
      if(cachedShards.size>=3)cachedShards.clear();
      shard=readShard(country,letter).catch(error=>{cachedShards.delete(key);throw error;});
      cachedShards.set(key,shard);
    }
    return filterInternationalBirthplaces(await shard,country,query,limit,countryFilter==='ENGLAND'?'England':'',admin1CodeFilter,admin2CodeFilter);
  }));
  // Country filters outside the original GeoNames pack use the compact world-major pack.
  // Failure of the optional pack must not hide old eight-country matches in ALL search.
  const world=countryFilter==='ALL'||WORLD_MAJOR_COUNTRY_CODES.includes(countryFilter)
    ?await searchWorldMajorBirthplaces(letter,query,limit,countryFilter,admin1CodeFilter,admin2CodeFilter)
      .catch(error=>{if(countryFilter==='ALL')return [];throw error;})
    :[];
  return [...groups.flat(),...world]
    .sort((a,b)=>b.score-a.score||b.population-a.population||a.name.localeCompare(b.name)).slice(0,limit);
}
