/**
 * Bundle user-supplied CA.zip, US.zip, AU.zip from GeoNames into offline
 * first-letter gzip JSON shards, retaining each record's IANA time zone.
 * Run: node scripts/build-international-birthplace-bundle.mjs CA.zip US.zip AU.zip
 * Data: GeoNames CC BY 4.0; coordinates are settlement reference points.
 */
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createGzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { resolve, join, basename } from 'node:path';

const inputPaths=process.argv.slice(2);
const countries=['CA','US','AU'];
const files=new Map(inputPaths.map(file=>[basename(file,'.zip').toUpperCase(),resolve(file)]));
if(countries.some(code=>!files.has(code))){
  console.error('Usage: node scripts/build-international-birthplace-bundle.mjs CA.zip US.zip AU.zip');
  process.exitCode=2;
}else{
  const root=resolve('public/international-places');
  await mkdir(root,{recursive:true});
  // Updating CA/US/AU must not erase previously bundled AE/MY/SA/GB records.
  const previous=await readFile(join(root,'manifest.json'),'utf8').then(JSON.parse).catch(()=>null);
  const output={version:previous?.version||'2026-11-08',source:'GeoNames country dumps',sourceUrl:'https://download.geonames.org/export/dump/',
    license:'CC BY 4.0',feature:'PPL populated places',
    rowFormat:previous?.rowFormat||'[ID,name,ASCII,Hindi alias,GeoNames admin1,GeoNames admin2,WGS84 lat,lon,population,IANA timezone]',
    countries:{...(previous?.countries||{})}};
  for(const country of countries){
    const dir=join(root,country);
    await mkdir(dir,{recursive:true});
    const shards=new Map();
    for(const letter of 'abcdefghijklmnopqrstuvwxyz_'){
      const writable=createWriteStream(join(dir,`${letter}.json.gz`));
      const gzip=createGzip({level:9});gzip.pipe(writable);gzip.write('[');
      shards.set(letter,{gzip,writable,count:0});
    }
    const child=spawn('unzip',['-p',files.get(country),`${country}.txt`],{stdio:['ignore','pipe','pipe']});
    const childDone=once(child,'close');
    const warnings=[];
    child.stderr.setEncoding('utf8');child.stderr.on('data',value=>warnings.push(value));
    let total=0;
    for await(const line of createInterface({input:child.stdout,crlfDelay:Infinity})){
      const p=line.split('\t');
      if(p.length<19||p[8]!==country||p[6]!=='P'||!p[7].startsWith('PPL')||!/^\d+$/.test(p[0]))continue;
      const lat=Number(p[4]),lon=Number(p[5]);
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon< -180||lon>180)continue;
      const name=p[1].trim(),ascii=(p[2]||p[1]).trim(),timezoneId=p[17].trim();
      if(!name||!ascii||!timezoneId)continue;
      const first=ascii.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z]/)?.[0]||'_';
      const hindi=p[3].split(',').find(value=>/[\u0900-\u097f]/.test(value))?.trim()||'';
      const row=[p[0],name,ascii,hindi,p[10]||'',p[11]||'',lat,lon,Number(p[14])||0,timezoneId];
      const shard=shards.get(first);
      if(!shard.gzip.write((shard.count?',':'')+JSON.stringify(row)))await once(shard.gzip,'drain');
      shard.count++;total++;
    }
    const [status]=await childDone;
    if(status!==0)throw new Error(`${country} extraction failed: ${warnings.join('').slice(0,500)}`);
    await Promise.all([...shards.values()].map(async({gzip,writable})=>{gzip.end(']');await once(writable,'finish');}));
    if(total<1000)throw new Error(`Unexpectedly small ${country} extract: ${total}`);
    output.countries[country]={recordCount:total,
      shards:Object.fromEntries([...shards].map(([key,shard])=>[key,{file:`${key}.json.gz`,count:shard.count}]))};
    console.log(`${country}: ${total.toLocaleString('en-IN')} populated places bundled`);
  }
  output.recordCount=Object.values(output.countries).reduce((sum,country)=>sum+country.recordCount,0);
  await writeFile(join(root,'manifest.json'),JSON.stringify(output));
  console.log(`Total: ${output.recordCount.toLocaleString('en-IN')} international places`);
}
