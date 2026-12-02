/** Optional offline worldwide expansion from a USER-DOWNLOADED official GeoNames cities15000.txt.
 * Original eight-country GeoNames datasets and India's complete database remain untouched.
 * GeoNames CC BY 4.0: https://www.geonames.org/ ; download cities15000.zip and extract the .txt.
 * Usage: node scripts/import-world-geonames-major.mjs /path/to/cities15000.txt [admin1CodesASCII.txt]
 */
import {createReadStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {gzipSync,gunzipSync} from 'node:zlib';
import path from 'node:path';
const source=process.argv[2];
if(!source){console.error('Usage: node scripts/import-world-geonames-major.mjs cities15000.txt [admin1CodesASCII.txt]');process.exit(2);}
const excluded=new Set(['IN','CA','US','AU','AE','MY','SA','GB','NP']);
const dir=path.resolve('public/world-major-places');
const previous=JSON.parse(readFileSync(path.join(dir,'manifest.json'),'utf8'));
const all=[];
for(const [letter,info] of Object.entries(previous.shards)){
  all.push(...JSON.parse(gunzipSync(readFileSync(path.join(dir,info.file))).toString('utf8')));
}
const originalCount=all.length;
const byName=new Map(all.map(row=>[`${row[4]}|${row[2].toLowerCase()}`,row]));
const admins=new Map();
if(process.argv[3]){
  for(const line of readFileSync(process.argv[3],'utf8').split(/\r?\n/)){
    const p=line.split('\t'); if(p.length>=2)admins.set(p[0],p[1]);
  }
}
const en=new Intl.DisplayNames(['en'],{type:'region'});
const hi=new Intl.DisplayNames(['hi'],{type:'region'});
const labels={};
let included=0;
for await (const line of createInterface({input:createReadStream(source,{encoding:'utf8'}),crlfDelay:Infinity})){
  const p=line.split('\t');
  if(p.length<19||!/^\d+$/.test(p[0])||p[6]!=='P'||!p[7].startsWith('PPL'))continue;
  const country=p[8]?.trim(); if(!/^[A-Z]{2}$/.test(country)||excluded.has(country))continue;
  const lat=Number(p[4]),lon=Number(p[5]),pop=Number(p[14])||0;
  if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180||!p[17]?.trim())continue;
  try{new Intl.DateTimeFormat('en',{timeZone:p[17]});}catch{continue;}
  const name=p[1]?.trim(),ascii=p[2]?.trim()||name;
  if(!name||!ascii)continue;
  const state=admins.get(`${country}.${p[10]}`)||p[10]||'Region not supplied';
  if(!labels[country])labels[country]={en:en.of(country)||country,hi:hi.of(country)||country};
  const prior=byName.get(`${country}|${ascii.toLowerCase()}`);
  const hindi=prior?.[3] || p[3].split(',').find(a=>/[\u0900-\u097f]/.test(a))?.trim() || '';
  // Prefer GeoNames coordinates and IDs when the same city already exists in the curated bundle.
  const row=[p[0],name,ascii,hindi,country,state,lat,lon,p[17].trim(),'geonames',pop];
  byName.set(`${country}|${ascii.toLowerCase()}`,row);
  included++;
}
const rows=[...byName.values()];
for(const row of rows){
  if(!labels[row[4]])labels[row[4]]=previous.countries[row[4]]||{en:row[4],hi:row[4]};
}
const shards=Object.fromEntries('abcdefghijklmnopqrstuvwxyz_'.split('').map(c=>[c,[]]));
const counts={};
for(const row of rows){
  const letter=(row[2].normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z]/)||['_'])[0];
  shards[letter].push(row);counts[row[4]]=(counts[row[4]]||0)+1;
}
mkdirSync(dir,{recursive:true});
for(const [letter,group] of Object.entries(shards))writeFileSync(path.join(dir,`${letter}.json.gz`),gzipSync(JSON.stringify(group),{level:9}));
const countries=Object.fromEntries(Object.keys(counts).sort().map(code=>[code,{recordCount:counts[code],...labels[code]}]));
writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({
  version:'GeoNames cities15000 + curated major cities',source:'GeoNames cities15000 user-supplied file and project curated cities',
  sourceUrl:'https://download.geonames.org/export/dump/cities15000.zip',license:'GeoNames CC BY 4.0; project-curated rows as documented',
  recordCount:rows.length,countryCount:Object.keys(countries).length,countries,
  shards:Object.fromEntries(Object.entries(shards).map(([letter,group])=>[letter,{file:`${letter}.json.gz`,count:group.length}])),
  note:'WGS84 populated-place reference points are not exact birth addresses.'
},null,2));
const moduleFile=path.resolve('src/engine/worldMajorCountryLabels.ts');
writeFileSync(moduleFile,`/** Worldwide offline country names and regions; GeoNames attribution in public/world-major-places/ATTRIBUTION.txt. */\nexport const WORLD_MAJOR_COUNTRY_LABELS = ${JSON.stringify(Object.fromEntries(Object.entries(countries).map(([code,v])=>[code,{en:v.en,hi:v.hi}])),null,2)} as const;\nexport const WORLD_MAJOR_COUNTRY_CODES: readonly string[]=Object.keys(WORLD_MAJOR_COUNTRY_LABELS);\n`);
writeFileSync(path.join(dir,'ATTRIBUTION.txt'),`GeoNames cities15000 (CC BY 4.0) adapted for offline IANA timezone, first-letter search.\nSource: https://download.geonames.org/export/dump/cities15000.zip\nLicense: https://creativecommons.org/licenses/by/4.0/\nAdditional curated city centres originate from the preexisting project and Phase229 supplement.\nReference points are not exact birth addresses.\n`);
console.log(`Previously bundled curated: ${originalCount}; validated official place rows read: ${included}; output unique: ${rows.length}; countries/regions: ${Object.keys(countries).length}.`);
console.log('Run: node scripts/build-birthplace-hierarchy.mjs && npm run build && npm run android:sync');
