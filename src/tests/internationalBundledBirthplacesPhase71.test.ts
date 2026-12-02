import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  filterInternationalBirthplaces,searchInternationalBirthplaces,
  type PackedInternationalPlace
} from '../engine/internationalBundledBirthplaces.ts';
import { localTimeToUtc,resolveTimezoneOffset } from '../engine/timezoneEngine.ts';

const root='public/international-places';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8')) as {
  recordCount:number;countries:Record<string,{recordCount:number;shards:Record<string,{file:string;count:number}>}>;
};
const readShard=(letter:string):PackedInternationalPlace[]=>
  JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'NP',`${letter}.json.gz`))).toString('utf8')) as PackedInternationalPlace[];

describe('Phase 71 — 87,920 preloaded Nepal birthplaces with Hindi names and historical timezone',()=>{
  it('keeps all 87,920 Nepal records, 27 valid gzip shards, and every older country',()=>{
    assert.equal(manifest.recordCount,395551);
    assert.equal(manifest.countries.NP.recordCount,87920);
    assert.equal(Object.keys(manifest.countries).length,8);
    assert.equal(Object.keys(manifest.countries.NP.shards).length,27);
    assert.equal(manifest.countries.GB.recordCount,43701);
    assert.equal(manifest.countries.IN,undefined,'India remains separately bundled');
    const ids=new Set<string>();
    const zoneCounts=new Map<string,number>();
    let count=0;
    for(const [letter,info] of Object.entries(manifest.countries.NP.shards)){
      const rows=readShard(letter);
      assert.equal(rows.length,info.count,letter);
      for(const row of rows){
        assert.ok(/^\d+$/.test(row[0]));
        assert.ok(!ids.has(row[0]),`duplicate Nepal GeoNames ID ${row[0]}`);
        ids.add(row[0]);
        assert.ok(Number.isFinite(row[6])&&row[6]>=26&&row[6]<=31);
        assert.ok(Number.isFinite(row[7])&&row[7]>=80&&row[7]<=89);
        assert.ok(row[9],`missing IANA timezone for ${row[0]}`);
        zoneCounts.set(row[9],(zoneCounts.get(row[9])||0)+1);
      }
      count+=rows.length;
    }
    assert.equal(count,87920);
    assert.equal(zoneCounts.get('Asia/Kathmandu'),87910);
    assert.equal(zoneCounts.get('Asia/Kolkata'),10);
    for(const zone of zoneCounts.keys())assert.doesNotThrow(()=>new Intl.DateTimeFormat('en-US',{timeZone:zone}));
  });

  it('searches Hindi/English place names with province, WGS84 coordinates and IANA timezone',()=>{
    const kathmandu=filterInternationalBirthplaces(readShard('k'),'NP','काठमांडू');
    assert.equal(kathmandu[0]?.name,'Kathmandu');
    assert.equal(kathmandu[0]?.hindiName,'काठमांडू');
    assert.equal(kathmandu[0]?.countryName,'Nepal');
    assert.equal(kathmandu[0]?.admin1Name,'Bagmati Province');
    assert.equal(kathmandu[0]?.timezoneId,'Asia/Kathmandu');
    assert.ok(kathmandu[0]?.latitude&&kathmandu[0].latitude>27&&kathmandu[0].latitude<28);
    assert.ok(kathmandu[0]?.longitude&&kathmandu[0].longitude>85&&kathmandu[0].longitude<86);
    assert.equal(filterInternationalBirthplaces(readShard('p'),'NP','पोखरा')[0]?.name,'Pokhara');
    assert.equal(filterInternationalBirthplaces(readShard('l'),'NP','Lalitpur')[0]?.name,'Lalitpur');
    assert.ok(filterInternationalBirthplaces(readShard('l'),'NP','Lalitpur').some(row=>row.admin1Name==='Lumbini Province'));
  });

  it('searches Nepal prebundled data without network or user import',async()=>{
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async input=>{
      const url=String(input);
      assert.ok(url.startsWith('/international-places/'));
      return new Response(new Uint8Array(fs.readFileSync(path.join('public',url.slice(1)))),{status:200});
    };
    try{
      const results=await searchInternationalBirthplaces('काठमांडू','NP');
      assert.equal(results[0]?.name,'Kathmandu');
      assert.ok(results.every(result=>result.countryCode==='NP'));
      const abroad=await searchInternationalBirthplaces('Kathmandu','ALL');
      assert.ok(abroad.some(result=>result.countryCode==='NP'&&result.name==='Kathmandu'));
    }finally{globalThis.fetch=originalFetch;}
  });

  it('uses old and new Nepali UTC rules by birth date rather than fixed +05:45',()=>{
    assert.equal(resolveTimezoneOffset(new Date('1980-06-01T12:00:00Z'),'Asia/Kathmandu'),5.5);
    assert.equal(resolveTimezoneOffset(new Date('1986-03-01T12:00:00Z'),'Asia/Kathmandu'),5.75);
    assert.equal(resolveTimezoneOffset(new Date('2026-11-08T12:00:00Z'),'Asia/Kathmandu'),5.75);
    assert.equal(localTimeToUtc('1980-06-01','12:00',{timezoneId:'Asia/Kathmandu'}).toISOString(),'1980-06-01T06:30:00.000Z');
    assert.equal(localTimeToUtc('2026-06-01','12:00',{timezoneId:'Asia/Kathmandu'}).toISOString(),'2026-06-01T06:15:00.000Z');
  });

  it('packages Nepal shards in browser, offline precache and Android assets',()=>{
    for(const prefix of ['dist','android/app/src/main/assets/public']){
      assert.ok(fs.existsSync(`${prefix}/international-places/NP/manifest.json`)===false);
      assert.ok(fs.existsSync(`${prefix}/international-places/NP/k.json.gz`));
      assert.ok(fs.existsSync(`${prefix}/international-places/NP/p.json.gz`));
      const manifestOutput=JSON.parse(fs.readFileSync(`${prefix}/international-places/manifest.json`,'utf8'));
      assert.equal(manifestOutput.countries.NP.recordCount,87920);
    }
    const sw=fs.readFileSync('dist/sw.js','utf8');
    assert.ok(sw.includes('/international-places/NP/k.json.gz'));
    const component=fs.readFileSync('src/components/SmartBirthplaceSearch.tsx','utf8');
    assert.ok(component.includes('getBirthplaceRegions(hierarchyManifest, countryCode)'));
    assert.ok(component.includes('onSelectCity(finalCity)'));
  });
});
