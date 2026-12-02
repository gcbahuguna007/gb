import { describe, it } from 'node:test';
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
import { resolveTimezoneOffset } from '../engine/timezoneEngine.ts';

const base='public/international-places';
const manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8')) as {
  recordCount:number;license:string;countries:Record<InternationalCountryCode,{
    recordCount:number;shards:Record<string,{file:string;count:number}>;
  }>;
};
const readShard=(country:InternationalCountryCode,key:string):PackedInternationalPlace[]=>
  JSON.parse(gunzipSync(fs.readFileSync(path.join(base,country,`${key}.json.gz`))).toString('utf8')) as PackedInternationalPlace[];

describe('Phase 69 — Canada, USA and Australia birthplace directory offline',()=>{
  it('bundles all 234,840 GeoNames populated places with unique IDs and real timezones',()=>{
    // Phase 69's 234,840 CA/US/AU entries remain in the expanded 8-country bundle.
    assert.equal(manifest.recordCount,395551);
    assert.equal(manifest.license,'CC BY 4.0');
    for(const [country,expected] of [['CA',21826],['US',193778],['AU',19236]] as const){
      const entry=manifest.countries[country];
      assert.equal(entry.recordCount,expected,country);
      assert.equal(Object.keys(entry.shards).length,27,country);
      let total=0;
      const seen=new Set<string>();
      for(const [letter,info] of Object.entries(entry.shards)){
        const rows=readShard(country,letter);
        assert.equal(rows.length,info.count,`${country}/${letter}`);
        for(const row of rows){
          assert.ok(/^\d+$/.test(row[0]));
          assert.ok(row[1].length>0&&row[2].length>0);
          assert.ok(row[6]>=-90&&row[6]<=90&&row[7]>=-180&&row[7]<=180);
          assert.ok(row[9].includes('/'),`Missing IANA timezone: ${country}/${row[0]}`);
          assert.ok(!seen.has(row[0]),`Duplicate GeoNames ID in ${country}: ${row[0]}`);
          seen.add(row[0]);
        }
        total+=rows.length;
      }
      assert.equal(total,expected,country);
    }
  });

  it('ranks same-named locations by population and retains province/state and historical timezone ID',()=>{
    const toronto=filterInternationalBirthplaces(readShard('CA','t'),'CA','Toronto');
    assert.equal(toronto[0]?.admin1Name,'Ontario');
    assert.equal(toronto[0]?.timezoneId,'America/Toronto');
    assert.ok(toronto.some(city=>city.admin1Name==='Prince Edward Island'));
    const ny=filterInternationalBirthplaces(readShard('US','n'),'US','New York');
    assert.equal(ny[0]?.admin1Name,'New York');
    assert.equal(ny[0]?.timezoneId,'America/New_York');
    assert.ok(ny.some(city=>city.admin1Name!=='New York'));
    const sydney=filterInternationalBirthplaces(readShard('AU','s'),'AU','Sydney');
    assert.equal(sydney[0]?.admin1Name,'New South Wales');
    assert.equal(sydney[0]?.timezoneId,'Australia/Sydney');
    assert.equal(filterInternationalBirthplaces(readShard('CA','v'),'CA','Vancouver')[0]?.admin1Name,'British Columbia');
    assert.equal(filterInternationalBirthplaces(readShard('AU','m'),'AU','Melbourne')[0]?.timezoneId,'Australia/Melbourne');
  });

  it('reads shipped gzip assets via offline fetch and filters countries',async()=>{
    const fetchBefore=globalThis.fetch;
    globalThis.fetch=async(input)=>{
      const url=String(input);
      if(!url.startsWith('/international-places/'))throw new Error(`Unexpected URL: ${url}`);
      return new Response(new Uint8Array(fs.readFileSync(path.join('public',url.slice(1)))),{status:200});
    };
    try{
      const all=await searchInternationalBirthplaces('Sydney');
      assert.equal(all[0]?.countryCode,'AU');
      assert.equal(all[0]?.timezoneId,'Australia/Sydney');
      const canadaOnly=await searchInternationalBirthplaces('Toronto','CA');
      assert.ok(canadaOnly.length>0&&canadaOnly.every(row=>row.countryCode==='CA'));
      assert.equal(canadaOnly[0]?.admin1Name,'Ontario');
      const la=await searchInternationalBirthplaces('Los Angeles','US');
      assert.equal(la[0]?.admin1Name,'California');
      assert.equal(la[0]?.timezoneId,'America/Los_Angeles');
    }finally{globalThis.fetch=fetchBefore;}
  });

  it('uses season-sensitive offsets, not fixed offsets, for birth calculations',()=>{
    assert.equal(resolveTimezoneOffset(new Date('2026-01-15T12:00:00Z'),'America/Toronto'),-5);
    assert.equal(resolveTimezoneOffset(new Date('2026-07-15T12:00:00Z'),'America/Toronto'),-4);
    assert.equal(resolveTimezoneOffset(new Date('2026-01-15T12:00:00Z'),'Australia/Sydney'),11);
    assert.equal(resolveTimezoneOffset(new Date('2026-07-15T12:00:00Z'),'Australia/Sydney'),10);
    assert.equal(resolveTimezoneOffset(new Date('2026-01-15T12:00:00Z'),'America/Phoenix'),-7);
    assert.equal(resolveTimezoneOffset(new Date('2026-07-15T12:00:00Z'),'America/Phoenix'),-7);
  });

  it('packages offline assets in web and Android builds and precaches shards',()=>{
    assert.ok(fs.existsSync('dist/international-places/manifest.json'));
    assert.ok(fs.existsSync('android/app/src/main/assets/public/international-places/manifest.json'));
    const prod=JSON.parse(fs.readFileSync('dist/international-places/manifest.json','utf8'));
    assert.equal(prod.recordCount,395551);
    const sw=fs.readFileSync('dist/sw.js','utf8');
    for(const country of ['CA','US','AU']){
      assert.ok(fs.existsSync(`dist/international-places/${country}/s.json.gz`));
      assert.ok(sw.includes(`/international-places/${country}/s.json.gz`));
    }
    const ui=fs.readFileSync('src/components/SmartBirthplaceSearch.tsx','utf8');
    assert.ok(ui.includes('searchInternationalBirthplaces(trimmedQuery, countryCode'));
    assert.ok(ui.includes('verifyAndResolveCoordinates(city)'));
    assert.ok(ui.includes('onSelectCity(finalCity)'));
  });
});
