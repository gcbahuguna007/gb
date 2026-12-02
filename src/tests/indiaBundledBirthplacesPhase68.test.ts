import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  filterBundledIndiaBirthplaces,
  searchBundledIndiaBirthplaces,
  type PackedIndiaBirthplace
} from '../engine/indiaBundledBirthplaces.ts';

const base='public/india-places';
const manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8')) as {
  recordCount:number;license:string;shards:Record<string,{file:string;count:number}>;
};
const readShard=(key:string):PackedIndiaBirthplace[]=>JSON.parse(gunzipSync(fs.readFileSync(path.join(base,`${key}.json.gz`))).toString('utf8')) as PackedIndiaBirthplace[];

describe('Phase 68 — 558,033 Indian GeoNames birthplaces pre-bundled offline',()=>{
  it('covers every valid PPL record in all letter shards without duplicate GeoNames IDs',()=>{
    const entries=Object.entries(manifest.shards);
    assert.equal(entries.length,27);
    assert.equal(manifest.recordCount,558033);
    assert.equal(manifest.license,'CC BY 4.0');
    let count=0;
    const ids=new Set<string>();
    for(const [letter,info] of entries){
      const rows=readShard(letter);
      assert.equal(rows.length,info.count,letter);
      for(const row of rows){
        assert.ok(/^\d+$/.test(row[0]));
        assert.ok(Number.isFinite(row[6])&&row[6]>=6&&row[6]<=38);
        assert.ok(Number.isFinite(row[7])&&row[7]>=68&&row[7]<=98);
        assert.ok(!ids.has(row[0]),`duplicate ${row[0]}`);
        ids.add(row[0]);
      }
      count+=rows.length;
    }
    assert.equal(count,558033);
  });

  it('preserves same-named settlements in different states and enables Hindi phonetic search',()=>{
    const delhis=filterBundledIndiaBirthplaces(readShard('d'),'Delhi');
    assert.ok(delhis.some(row=>row.stateName==='Delhi'));
    assert.ok(delhis.some(row=>row.stateName==='Madhya Pradesh'));
    assert.equal(filterBundledIndiaBirthplaces(readShard('d'),'देहरादून','Uttarakhand')[0]?.name,'Dehradun');
    assert.equal(filterBundledIndiaBirthplaces(readShard('m'),'मुंबई','Maharashtra')[0]?.asciiName,'Mumbai');
    assert.ok(filterBundledIndiaBirthplaces(readShard('r'),'रामनगर','Uttarakhand').some(row=>row.asciiName==='Ramnagar'));
  });

  it('loads a compressed shard directly from offline app assets without any city-file import',async()=>{
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async(input)=>{
      const pathname=String(input);
      if(!pathname.startsWith('/india-places/'))throw new Error(`Unexpected URL ${pathname}`);
      const buffer=fs.readFileSync(path.join('public',pathname.slice(1)));
      return new Response(new Uint8Array(buffer),{status:200});
    };
    try{
      const rows=await searchBundledIndiaBirthplaces('Dehradun','Uttarakhand');
      assert.equal(rows[0]?.name,'Dehradun');
      assert.equal(rows[0]?.latitude,30.32443);
      assert.equal(rows[0]?.longitude,78.03392);
    }finally{globalThis.fetch=originalFetch;}
  });

  it('ships the full offline directory in production output and service worker precache', (t)=>{
    if (!fs.existsSync('dist/india-places/manifest.json') && process.env.JGB_REQUIRE_BUILD_ARTIFACTS !== '1') {
      t.skip('Requires production build: npm run build; enforced again by test:release-artifacts');
      return;
    }
    assert.ok(fs.existsSync('dist/india-places/manifest.json'));
    assert.ok(fs.existsSync('dist/india-places/d.json.gz'));
    const prodManifest=JSON.parse(fs.readFileSync('dist/india-places/manifest.json','utf8'));
    assert.equal(prodManifest.recordCount,558033);
    const sw=fs.readFileSync('dist/sw.js','utf8');
    assert.ok(sw.includes('/india-places/d.json.gz'));
    assert.ok(sw.includes('/india-places/manifest.json'));
  });
});
