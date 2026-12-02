/**
 * Convert the user-supplied official GeoNames IN.zip to compact browser-loadable
 * offline shards. Run: node scripts/build-india-birthplace-bundle.mjs /path/IN.zip
 * Never invent coordinates or turn GeoNames admin codes into LGD codes.
 * Source: https://download.geonames.org/export/dump/IN.zip (CC BY 4.0).
 */
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createGzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { resolve, join } from 'node:path';

const sourceZip=process.argv[2];
if(!sourceZip){console.error('Usage: node scripts/build-india-birthplace-bundle.mjs /path/to/IN.zip');process.exitCode=2;}
else {
  const outputDir=resolve('public/india-places');
  await mkdir(outputDir,{recursive:true});
  const keys='abcdefghijklmnopqrstuvwxyz_'.split('');
  const shards=new Map();
  for(const key of keys){
    const output=createWriteStream(join(outputDir,`${key}.json.gz`));
    const gzip=createGzip({level:9});
    gzip.pipe(output);
    gzip.write('[');
    shards.set(key,{gzip,output,count:0});
  }
  const child=spawn('unzip',['-p',resolve(sourceZip),'IN.txt'],{stdio:['ignore','pipe','pipe']});
  const childDone=once(child,'close');
  const errors=[];
  child.stderr.setEncoding('utf8');
  child.stderr.on('data',part=>errors.push(part));
  let total=0;
  for await(const line of createInterface({input:child.stdout,crlfDelay:Infinity})){
    const p=line.split('\t');
    if(p.length<19||p[8]!=='IN'||p[6]!=='P'||!p[7].startsWith('PPL')||!/^\d+$/.test(p[0]))continue;
    const latitude=Number(p[4]),longitude=Number(p[5]);
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<6||latitude>38||longitude<68||longitude>98)continue;
    const ascii=(p[2]||p[1]||'').trim();
    const name=p[1].trim();
    if(!ascii||!name)continue;
    const normalized=ascii.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const first=normalized.match(/[a-z]/)?.[0]||'_';
    const hindi=p[3].split(',').find(n=>/[\u0900-\u097f]/.test(n))?.trim()||'';
    const record=[p[0],name,ascii,hindi,p[10]||'',p[11]||'',latitude,longitude,Number(p[14])||0];
    const shard=shards.get(first);
    const chunk=(shard.count?',':'')+JSON.stringify(record);
    if(!shard.gzip.write(chunk))await once(shard.gzip,'drain');
    shard.count++;total++;
  }
  const [exitCode]=await childDone;
  if(exitCode!==0)throw new Error(`GeoNames ZIP extraction failed: ${errors.join('').slice(0,500)}`);
  await Promise.all([...shards.values()].map(async({gzip,output})=>{
    gzip.end(']');await once(output,'finish');
  }));
  if(total<1000)throw new Error(`Unexpectedly small GeoNames India extract: ${total} populated places`);
  const manifest={
    version:'2026-11-08',source:'GeoNames IN.zip',sourceUrl:'https://download.geonames.org/export/dump/IN.zip',
    license:'CC BY 4.0',country:'IN',recordType:'populated places (PPL family)',recordCount:total,
    shardFormat:'gzip JSON array compact rows [GeoNames ID, name, ASCII name, Hindi alias, GeoNames admin1, GeoNames admin2, latitude, longitude, population]',
    shards:Object.fromEntries([...shards].map(([key,shard])=>[key,{file:`${key}.json.gz`,count:shard.count}]))
  };
  await writeFile(join(outputDir,'manifest.json'),JSON.stringify(manifest));
  console.log(JSON.stringify({outputDir,recordCount:total,nonemptyShards:[...shards.values()].filter(s=>s.count).length},null,2));
}
