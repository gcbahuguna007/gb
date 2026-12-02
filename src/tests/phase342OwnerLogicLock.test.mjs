import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
const lock=JSON.parse(readFileSync('validation/PHASE342_OWNER_LOGIC_SOURCE_LOCK.json','utf8'));
test('Phase342: owner-certified math implementation remains unmodified',()=>{
 assert.ok(Object.keys(lock.sha256).length===5);
 for (const [path,expected] of Object.entries(lock.sha256)) {
   assert.ok(existsSync(path),path);
   assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),expected,path);
 }
});
test('Phase342: all owner regression suites are present',()=>{
 const names=['phase327OwnerHousePlanetAffliction','phase328MultiGrahaIntensity','phase330AllSutraApplication','phase331GrahaPeedaEquivalence','phase332SourceSpecificGrahaPeeda'];
 for(const name of names)assert.ok(existsSync(`src/tests/${name}.test.mjs`),name);
});
