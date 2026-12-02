import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  INTERNATIONAL_COUNTRY_CODES, searchInternationalBirthplaces, getWorldMajorBirthplaceManifest,
  type PackedWorldMajorPlace
} from '../engine/internationalBundledBirthplaces.ts';
import {convertInternationalBirthplace, getBirthplaceRegions} from '../engine/birthplaceHierarchyEngine.ts';
import {resolveTimezoneOffset} from '../engine/timezoneEngine.ts';

const root='public/world-major-places';
const manifest=JSON.parse(fs.readFileSync(`${root}/manifest.json`,'utf8')) as {
  countryCount:number;recordCount:number;countries:Record<string,{recordCount:number}>;
  shards:Record<string,{file:string;count:number}>;
};
const readShard=(letter:string)=>JSON.parse(gunzipSync(fs.readFileSync(`${root}/${letter}.json.gz`)).toString('utf8')) as PackedWorldMajorPlace[];

describe('Phase229 — additional worldwide countries and major cities',()=>{
  it('preserves eight old GeoNames countries and India, and bundles 186 curated reference cities in 85 new countries',()=>{
    const old=JSON.parse(fs.readFileSync('public/international-places/manifest.json','utf8'));
    const india=JSON.parse(fs.readFileSync('public/india-places/manifest.json','utf8'));
    assert.equal(old.recordCount,395551);
    assert.equal(india.recordCount,558033);
    assert.equal(manifest.countryCount,85);
    assert.equal(manifest.recordCount,186);
    assert.equal(INTERNATIONAL_COUNTRY_CODES.length,93);
    assert.equal(new Set(INTERNATIONAL_COUNTRY_CODES).size,93);
    assert.ok(!manifest.countries.IN&&!manifest.countries.GB&&!manifest.countries.NP);
    let count=0;const keys=new Set<string>();
    for(const [letter, info] of Object.entries(manifest.shards)){
      const rows=readShard(letter);assert.equal(rows.length,info.count);
      for(const row of rows){
        assert.ok(row[1]?.trim()&&row[4]?.trim());
        assert.ok(Number.isFinite(row[6])&&row[6]>=-90&&row[6]<=90);
        assert.ok(Number.isFinite(row[7])&&row[7]>=-180&&row[7]<=180);
        assert.doesNotThrow(()=>new Intl.DateTimeFormat('en',{timeZone:row[8]}));
        const key=`${row[4]}:${row[2].toLowerCase()}`;
        assert.ok(!keys.has(key));keys.add(key);
      }
      count+=rows.length;
    }
    assert.equal(count,186);
  });
  it('indexes Hindi and English names and correct IANA timezones by country offline',async()=>{
    const prev=globalThis.fetch;
    globalThis.fetch=async input=>{
      try{return new Response(new Uint8Array(fs.readFileSync(`public${String(input)}`)),{status:200});}
      catch{return new Response('',{status:404});}
    };
    try{
      for(const [q,country,expected] of [
        ['टोक्यो','JP','Tokyo'],['Osaka','JP','Osaka'],['Barcelona','ES','Barcelona'],
        ['Lagos','NG','Lagos'],['Durban','ZA','Durban'],['Hanoi','VN','Hanoi'],
        ['London','GB','London'],['काठमांडू','NP','Kathmandu']
      ] as const){
        const result=await searchInternationalBirthplaces(q,country,12);
        assert.ok(result.length>0,`${country} ${q}`);
        assert.equal(result[0].name,expected,`${country} ${q}`);
        assert.equal(result[0].countryCode,country);
        assert.ok(result[0].timezoneId);
      }
      const global=await searchInternationalBirthplaces('Tokyo','ALL');
      assert.ok(global.some(row=>row.countryCode==='JP'&&row.name==='Tokyo'));
      const newCountry=await searchInternationalBirthplaces('Tokyo','DE');
      assert.equal(newCountry.length,0);
      const world=await getWorldMajorBirthplaceManifest();
      assert.equal(world?.countryCount,85);
    } finally {globalThis.fetch=prev;}
  });
  it('keeps historical timezone/DST treatment when a curated foreign city is selected',async()=>{
    const tokyo=await Promise.resolve(readShard('t').find(row=>row[1]==='Tokyo'));
    assert.ok(tokyo);
    const london=resolveTimezoneOffset(new Date('2026-07-15T12:00Z'),'Europe/London');
    const londonWinter=resolveTimezoneOffset(new Date('2026-01-15T12:00Z'),'Europe/London');
    assert.equal(london,1);assert.equal(londonWinter,0);
    assert.equal(tokyo[8],'Asia/Tokyo');
  });
  it('adds country/region selectors without erasing the earlier hierarchy',()=>{
    const hierarchy=JSON.parse(fs.readFileSync('public/birthplace-hierarchy/v1.json','utf8'));
    assert.ok(hierarchy.countries.IN?.length>0&&hierarchy.countries.GB?.length>0);
    assert.ok(hierarchy.countries.JP?.length>0&&hierarchy.countries.BR?.length>0);
    const regions=getBirthplaceRegions(hierarchy,'JP');
    assert.ok(regions.some(r=>r.name==='Tokyo'));
  });
});
