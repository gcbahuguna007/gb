/**
 * Merge user-supplied UAE/Malaysia/Saudi/UK OR Nepal GeoNames birthplace
 * export into existing worldwide shards. UK/England are NOT duplicated.
 *
 * Usage: node scripts/add-curated-international-birthplaces.mjs /path/to/curated-birthplaces.zip
 * Source: GeoNames CC BY 4.0, https://www.geonames.org/
 */
import { spawn } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve, join } from 'node:path';

const zipFile=process.argv[2];
if(!zipFile)throw new Error('Please provide a curated AE/MY/SA/GB or NP archive path');
const archive=resolve(zipFile);
const root=resolve('public/international-places');
const baseManifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
const preferredHindi={
  'AE:Abu Dhabi':'अबू धाबी','AE:Dubai':'दुबई',
  'MY:Kuala Lumpur':'कुआलालंपुर',
  'SA:Riyadh':'रियाद','SA:Jeddah':'जेद्दा',
  'GB:London':'लंदन','GB:Birmingham':'बर्मिंघम','GB:Manchester':'मैनचेस्टर',
  'NP:Kathmandu':'काठमांडू','NP:Pokhara':'पोखरा','NP:Lalitpur':'ललितपुर'
};
async function unzipText(entry){
  return new Promise((resolveText,reject)=>{
    const child=spawn('unzip',['-p',archive,entry],{stdio:['ignore','pipe','pipe']});
    const chunks=[];const stderr=[];
    child.stdout.on('data',part=>chunks.push(part));
    child.stderr.on('data',part=>stderr.push(part));
    child.on('error',reject);
    child.on('close',code=>code===0?resolveText(Buffer.concat(chunks).toString('utf8')):
      reject(new Error(`Failed reading ${entry}: ${Buffer.concat(stderr).toString('utf8').slice(0,300)}`)));
  });
}
const archiveManifest=JSON.parse(await unzipText('manifest.json'));
if(archiveManifest.license!=='CC BY 4.0')throw new Error('Unexpected GeoNames licence');
const isNepalArchive=archiveManifest.country_code==='NP';
const sourceEntries=isNepalArchive?{NP:'Nepal/NP_birthplaces.json'}:{
  AE:'01_UAE/AE_birthplaces.json',
  MY:'02_Malaysia/MY_birthplaces.json',
  SA:'03_Saudi_Arabia/SA_birthplaces.json',
  GB:'04_United_Kingdom/GB_birthplaces.json'
};
for(const [country,entry] of Object.entries(sourceEntries)){
  const data=JSON.parse(await unzipText(entry));
  const expected=isNepalArchive?archiveManifest.birthplaces:archiveManifest.counts?.[country]?.all_current_populated_places;
  if(!Array.isArray(data)||data.length!==expected)throw new Error(`${country} count mismatch; archive may be incomplete`);
  const shards=Object.fromEntries([...('abcdefghijklmnopqrstuvwxyz_')].map(letter=>[letter,[]]));
  const ids=new Set();
  const validZones=new Map();
  let englandCount=0;
  for(const record of data){
    if(record.country_code!==country||!/^[0-9]+$/.test(String(record.geoname_id)))continue;
    if(!String(record.feature_code||'').startsWith('PPL'))continue;
    const name=String(record.name||'').trim(),asciiName=String(record.ascii_name||name).trim();
    const timezoneId=String(record.timezone||'').trim();
    const latitude=Number(record.latitude),longitude=Number(record.longitude);
    if(!name||!asciiName||!timezoneId||!Number.isFinite(latitude)||!Number.isFinite(longitude)||
      latitude< -90||latitude>90||longitude< -180||longitude>180)continue;
    if(!validZones.has(timezoneId)){
      try{new Intl.DateTimeFormat('en-US',{timeZone:timezoneId});validZones.set(timezoneId,true);}
      catch{validZones.set(timezoneId,false);}
    }
    if(!validZones.get(timezoneId))throw new Error(`Invalid IANA zone: ${country} ${timezoneId}`);
    const id=String(record.geoname_id);
    if(ids.has(id))throw new Error(`Duplicated GeoNames ID in ${country}: ${id}`);
    ids.add(id);
    const aliases=[...new Set(String(record.alternate_names||'').split(',').map(value=>value.trim()).filter(Boolean))];
    const hindiAliases=aliases.filter(value=>/[\u0900-\u097f]/.test(value)&&value.length<80).slice(0,12);
    const romanAliases=aliases.filter(value=>value.length>=2&&value.length<=70&&/^[\p{Script=Latin}\s.'-]+$/u.test(value))
      .filter(value=>value.toLocaleLowerCase()!==name.toLocaleLowerCase()).slice(0,16);
    const chosenHindi=preferredHindi[`${country}:${asciiName}`];
    const hindiName=chosenHindi&&hindiAliases.includes(chosenHindi)?chosenHindi:(hindiAliases[0]||'');
    const regionName=String(record.region||'').trim();
    if(country==='GB'&&regionName==='England')englandCount++;
    const letter=asciiName.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z]/)?.[0]||'_';
    const row=[id,name,asciiName,hindiName,String(record.admin1_code||''),String(record.admin2_code||''),
      latitude,longitude,Number(record.population)||0,timezoneId,regionName,[...new Set([...hindiAliases,...romanAliases])].join('|')];
    shards[letter].push(row);
  }
  if(ids.size!==expected)throw new Error(`Unexpected filtered count for ${country}: ${ids.size} instead of ${expected}`);
  if(country==='GB'&&englandCount!==archiveManifest.counts.England.all_current_populated_places)
    throw new Error(`UK/England mismatch: ${englandCount}`);
  const directory=join(root,country);
  await mkdir(directory,{recursive:true});
  const records={};
  for(const [letter,rows] of Object.entries(shards)){
    const file=`${letter}.json.gz`;
    await writeFile(join(directory,file),gzipSync(JSON.stringify(rows),{level:9}));
    records[letter]={file,count:rows.length};
  }
  baseManifest.countries[country]={recordCount:ids.size,shards:records};
  console.log(`${country}: ${ids.size.toLocaleString('en-IN')} places, ${validZones.size} IANA zones`);
}
if(isNepalArchive)baseManifest.version='2026-11-08-phase71';
baseManifest.rowFormat='[ID,name,ASCII,Hindi alias,GeoNames admin1,GeoNames admin2,WGS84 lat,lon,population,IANA timezone,region name,search aliases (optional)]';
baseManifest.recordCount=Object.values(baseManifest.countries).reduce((n,country)=>n+country.recordCount,0);
await writeFile(join(root,'manifest.json'),JSON.stringify(baseManifest));
console.log(`All international countries: ${baseManifest.recordCount.toLocaleString('en-IN')} populated places`);
