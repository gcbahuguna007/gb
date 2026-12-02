import 'fake-indexeddb/auto';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { countIndiaCities, searchIndiaCities } from '../engine/indiaCityImport.ts';

it('upgrades an existing offline Indian-city database without losing saved places',async()=>{
  const old=await new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('jyotish_india_cities_v1',1);
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('cities',{keyPath:'id'});
      store.createIndex('name','name');
      store.createIndex('stateCode','stateCode');
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  await new Promise<void>((resolve,reject)=>{
    const tx=old.transaction('cities','readwrite');
    tx.objectStore('cities').put({id:'old-1',name:'Old Delhi',asciiName:'Old Delhi',
      stateCode:'07',districtCode:'01',latitude:28.65,longitude:77.23,population:10000,source:'GeoNames'});
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
  });
  old.close();
  assert.equal(await countIndiaCities(),1);
  const saved=await searchIndiaCities('delhi');
  assert.equal(saved.length,1);
  assert.equal(saved[0]?.id,'old-1');
  assert.equal(saved[0]?.stateName,'Delhi');
  assert.equal(saved[0]?.longitude,77.23);
});
