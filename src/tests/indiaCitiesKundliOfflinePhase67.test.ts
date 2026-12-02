import 'fake-indexeddb/auto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GEONAMES_INDIA_STATE_NAMES, parseIndiaGeoNamesLine, citySearchKeys,
  importIndiaGeoNames, searchIndiaCities, countIndiaCities
} from '../engine/indiaCityImport.ts';

const fixture=(id:string,name:string,ascii:string,alt:string,state:string,population:number)=>[
  id,name,ascii,alt,'30.3165','78.0322','P','PPL','IN','',state,'12','','',String(population),
  '','', 'Asia/Kolkata','2026-11-08'
].join('\t');

describe('Phase 67 — full India GeoNames city import for kundli birthplaces',()=>{
  it('preserves exact Indian coordinates and correct GeoNames state names without inventing LGD districts',()=>{
    const row=parseIndiaGeoNamesLine(fixture('100','Dehradun','Dehradun','देहरादून,Dehra Dun','39',900000));
    assert.ok(row);
    assert.equal(row.stateName,'Uttarakhand');
    assert.equal(row.hindiName,'देहरादून');
    assert.equal(row.districtCode,'12'); // Opaque GeoNames admin2, not an LGD district.
    assert.equal(row.latitude,30.3165);
    assert.equal(row.longitude,78.0322);
    assert.equal(GEONAMES_INDIA_STATE_NAMES['36'],'Uttar Pradesh');
    assert.equal(parseIndiaGeoNamesLine(fixture('200','Lahore','Lahore','','39',1000).replace('\tIN\t','\tPK\t')),undefined);
  });

  it('can bulk import, persist, search English/Hindi, match second name tokens and rank by population',async()=>{
    const data=[
      fixture('100','Dehradun','Dehradun','देहरादून','39',900000),
      fixture('101','Dehra Town','Dehra Town','','39',3000),
      fixture('102','New Delhi','New Delhi','नई दिल्ली','07',18000000),
      fixture('103','Vikas Nagar','Vikas Nagar','विकासनगर','39',100000),
      fixture('104','Nagar Naya','Nagar Naya','','39',500)
    ].join('\n');
    const progress:number[]=[];
    assert.equal(await importIndiaGeoNames(data,count=>progress.push(count)),5);
    assert.equal(await countIndiaCities(),5);
    assert.deepEqual((await searchIndiaCities('dehra')).map(c=>c.id),['100','101']);
    assert.equal((await searchIndiaCities('देहरादून'))[0]?.id,'100');
    assert.equal((await searchIndiaCities('delhi'))[0]?.id,'102');
    assert.deepEqual((await searchIndiaCities('nagar')).map(c=>c.id),['103','104']);
    assert.deepEqual(progress,[5]);
    assert.ok(citySearchKeys({name:'New Delhi',asciiName:'New Delhi'}).includes('delhi'));
  });

  it('exposes coordinate confirmation in the active birthplace selector; offline import engine remains available',()=>{
    const source=fs.readFileSync('src/components/SmartBirthplaceSearch.tsx','utf8');
    const engine=fs.readFileSync('src/engine/indiaCityImport.ts','utf8');
    assert.match(source,/validateCoordinates\(latNum, lonNum\)/);
    assert.match(source,/handleChooseCity\(customCity\)/);
    assert.match(source,/searchBundledIndiaBirthplaces/);
    assert.match(engine,/importIndiaGeoNames/);
  });
});
