import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  filterInternationalBirthplaces,
  searchInternationalBirthplaces,
  type InternationalCountryCode,
  type PackedInternationalPlace
} from '../engine/internationalBundledBirthplaces.ts';
import { resolveTimezoneOffset,localTimeToUtc } from '../engine/timezoneEngine.ts';

const dataRoot='public/international-places';
const manifest=JSON.parse(fs.readFileSync(path.join(dataRoot,'manifest.json'),'utf8')) as {
  recordCount:number;license:string;countries:Record<InternationalCountryCode,{
    recordCount:number;shards:Record<string,{file:string;count:number}>;
  }>;
};
const readShard=(country:InternationalCountryCode,letter:string):PackedInternationalPlace[]=>
  JSON.parse(gunzipSync(fs.readFileSync(path.join(dataRoot,country,`${letter}.json.gz`))).toString('utf8')) as PackedInternationalPlace[];

describe('Phase 70 — Offline UAE, Malaysia, Saudi Arabia, UK and England birthplaces',()=>{
  it('retains all old countries, adds 72,791 distinct places, and never double-counts England',()=>{
    assert.equal(manifest.recordCount,395551);
    assert.equal(manifest.license,'CC BY 4.0');
    for(const [country,expected] of [['CA',21826],['US',193778],['AU',19236],
      ['AE',2401],['MY',21576],['SA',5113],['GB',43701]] as const){
      const info=manifest.countries[country];
      assert.equal(info.recordCount,expected,country);
      assert.equal(Object.keys(info.shards).length,27,country);
      let total=0;
      const geoNamesIds=new Set<string>();
      let englishRegions=0;
      const timeZones=new Set<string>();
      for(const [letter,shard] of Object.entries(info.shards)){
        const rows=readShard(country,letter);
        assert.equal(rows.length,shard.count,`${country}/${letter}`);
        for(const row of rows){
          assert.ok(/^\d+$/.test(row[0]));
          assert.ok(row[1].trim()&&row[2].trim());
          assert.ok(row[6]>=-90&&row[6]<=90&&row[7]>=-180&&row[7]<=180);
          assert.ok(row[9].length>0);
          assert.ok(!geoNamesIds.has(row[0]),`${country} duplicate ${row[0]}`);
          geoNamesIds.add(row[0]);
          timeZones.add(row[9]);
          if(country==='GB'&&row[10]==='England')englishRegions++;
        }
        total+=rows.length;
      }
      for(const zone of timeZones)assert.doesNotThrow(()=>new Intl.DateTimeFormat('en',{timeZone:zone}),`${country} timezone ${zone}`);
      assert.equal(total,expected,country);
      if(country==='GB')assert.equal(englishRegions,32565);
    }
  });

  it('finds Hindi and English names, coordinates, province, country and IANA timezone',()=>{
    const london=filterInternationalBirthplaces(readShard('GB','l'),'GB','लंदन');
    assert.equal(london[0]?.name,'London');
    assert.equal(london[0]?.hindiName,'लंदन');
    assert.equal(london[0]?.admin1Name,'England');
    assert.equal(london[0]?.timezoneId,'Europe/London');
    assert.ok(Math.abs((london[0]?.latitude??0)-51.50853)<1e-5);
    assert.equal(filterInternationalBirthplaces(readShard('AE','a'),'AE','अबू धाबी')[0]?.name,'Abu Dhabi');
    assert.equal(filterInternationalBirthplaces(readShard('AE','d'),'AE','दुबई')[0]?.timezoneId,'Asia/Dubai');
    const kualaLumpur=filterInternationalBirthplaces(readShard('MY','k'),'MY','कुआलालंपुर');
    assert.equal(kualaLumpur[0]?.name,'Kuala Lumpur');
    assert.equal(kualaLumpur[0]?.timezoneId,'Asia/Kuala_Lumpur');
    assert.equal(filterInternationalBirthplaces(readShard('SA','r'),'SA','Riyadh')[0]?.timezoneId,'Asia/Riyadh');
  });

  it('finds only English GB localities under the separate England filter',async()=>{
    const previous=globalThis.fetch;
    globalThis.fetch=async input=>{
      const url=String(input);
      assert.ok(url.startsWith('/international-places/'));
      return new Response(new Uint8Array(fs.readFileSync(path.join('public',url.slice(1)))),{status:200});
    };
    try{
      const england=await searchInternationalBirthplaces('London','ENGLAND',60);
      assert.ok(england.length>0&&england.every(row=>row.countryCode==='GB'&&row.admin1Name==='England'));
      assert.equal(england[0]?.name,'London');
      const uk=await searchInternationalBirthplaces('Belfast','GB');
      assert.equal(uk[0]?.admin1Name,'Northern Ireland');
      const emirates=await searchInternationalBirthplaces('Abu Dhabi','AE');
      assert.ok(emirates.length>0&&emirates.every(row=>row.countryCode==='AE'));
      assert.equal(emirates[0]?.countryName,'United Arab Emirates');
      const all=await searchInternationalBirthplaces('London','ALL');
      assert.equal(all[0]?.countryCode,'GB');
    }finally{globalThis.fetch=previous;}
  });

  it('resolves historical offsets and DST from IANA timezone for actual birth dates',()=>{
    assert.equal(resolveTimezoneOffset(new Date('2026-01-15T12:00:00Z'),'Europe/London'),0);
    assert.equal(resolveTimezoneOffset(new Date('2026-07-15T12:00:00Z'),'Europe/London'),1);
    assert.equal(resolveTimezoneOffset(new Date('1941-06-01T12:00:00Z'),'Europe/London'),2);
    assert.equal(localTimeToUtc('1941-06-01','12:00',{timezoneId:'Europe/London'}).toISOString(),'1941-06-01T10:00:00.000Z');
    assert.equal(resolveTimezoneOffset(new Date('1980-06-01T12:00:00Z'),'Asia/Kuala_Lumpur'),7.5);
    assert.equal(resolveTimezoneOffset(new Date('2026-06-01T12:00:00Z'),'Asia/Kuala_Lumpur'),8);
    assert.equal(resolveTimezoneOffset(new Date('2026-06-01T12:00:00Z'),'Asia/Dubai'),4);
    assert.equal(resolveTimezoneOffset(new Date('2026-06-01T12:00:00Z'),'Asia/Riyadh'),3);
    assert.throws(()=>localTimeToUtc('2026-03-29','01:30',{timezoneId:'Europe/London'}),/NONEXISTENT_LOCAL_TIME/);
    assert.throws(()=>localTimeToUtc('2026-10-25','01:30',{timezoneId:'Europe/London'}),/AMBIGUOUS_LOCAL_TIME/);
  });

  it('ships all seven country folders and attribution into web, Android, and offline service worker',()=>{
    const sw=fs.readFileSync('dist/sw.js','utf8');
    for(const [country,letter] of [['AE','a'],['MY','k'],['SA','r'],['GB','l']] as const){
      for(const root of ['public','dist','android/app/src/main/assets/public']){
        assert.ok(fs.existsSync(`${root}/international-places/${country}/${letter}.json.gz`));
      }
      assert.ok(sw.includes(`/international-places/${country}/${letter}.json.gz`));
    }
    assert.ok(sw.includes('/international-places/manifest.json'));
    assert.ok(sw.includes('/international-places/ATTRIBUTION.txt'));
    const view=fs.readFileSync('src/components/SmartBirthplaceSearch.tsx','utf8');
    assert.ok(view.includes('countryCode') && view.includes('getBirthplaceRegions'));
    assert.ok(view.includes("setManualTzId(city.timezoneId)"));
    assert.ok(view.includes('onSelectCity(finalCity)'));
  });
});
