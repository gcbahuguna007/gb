import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  PUNJAB_BIRTHPLACE_ENTRIES, PUNJAB_BIRTHPLACE_LOCATIONS,
  PUNJAB_DISTRICTS, getPunjabDistrictPlaces, convertPunjabBirthplace
} from '../engine/punjabBirthplaces.ts';
import { queryLocations } from '../engine/locationDatabase.ts';

const assets=path.resolve(fileURLToPath(new URL('../../public/india-places/',import.meta.url)));
const india=new Map();
for(const filename of readdirSync(assets).filter(f=>f.endsWith('.json.gz'))){
  const rows=JSON.parse(gunzipSync(readFileSync(path.join(assets,filename))).toString('utf8'));
  for(const row of rows)if(row[4]==='23')india.set(row[0],row);
}
test('23 Punjab district listings have distinct names and entries',()=>{
 assert.equal(PUNJAB_DISTRICTS.length,23);
 assert.equal(new Set(PUNJAB_DISTRICTS.map(d=>d.name)).size,23);
 assert.equal(PUNJAB_BIRTHPLACE_ENTRIES.length,327);
 assert.equal(PUNJAB_BIRTHPLACE_LOCATIONS.length,301);
 for(const district of PUNJAB_DISTRICTS){
  const entries=getPunjabDistrictPlaces(district.name);
  assert.equal(entries.length,district.count,`count for ${district.name}`);
  assert.ok(entries.some(e=>e.kind==='tehsil'),`missing tehsil in ${district.name}`);
  assert.ok(entries.some(e=>e.kind==='town'||e.kind==='sub-tehsil'),`missing other places in ${district.name}`);
  assert.equal(new Set(entries.map(e=>e.name.toLowerCase())).size,entries.length);
 }
});
test('all 301 town-centre coordinates are copied from the bundled GeoNames Punjab district, not invented',()=>{
 const codes={
 'Amritsar':'049','Barnala':'054','Bathinda':'046','Faridkot':'045','Fatehgarh Sahib':'040',
 'Fazilka':'651','Ferozepur':'043','Gurdaspur':'035','Hoshiarpur':'038','Jalandhar':'037',
 'Kapurthala':'036','Ludhiana':'041','Malerkotla':'737','Mansa':'047','Moga':'042',
 'Pathankot':'662','Patiala':'048','Rupnagar':'051','Sahibzada Ajit Singh Nagar':'052',
 'Sangrur':'053','Shahid Bhagat Singh Nagar':'039','Sri Muktsar Sahib':'044','Tarn Taran':'050'};
 for(const entry of PUNJAB_BIRTHPLACE_ENTRIES.filter(e=>e.geoNamesId)){
  const r=india.get(entry.geoNamesId);
  assert.ok(r,`${entry.district}: ${entry.name} missing original GeoNames ID`);
  assert.equal(r[5],codes[entry.district],`${entry.name} geo admin district mismatch`);
  assert.equal(r[6],entry.latitude);
  assert.equal(r[7],entry.longitude);
  const city=convertPunjabBirthplace(entry);
  assert.equal(city.timezoneId,'Asia/Kolkata');
  assert.equal(city.timezone,5.5);
  assert.equal(city.district,entry.district);
  assert.equal(city.state,'Punjab');
 }
});
test('unverified names cannot silently reuse a district centre',()=>{
 const pending=PUNJAB_BIRTHPLACE_ENTRIES.filter(e=>!e.geoNamesId);
 assert.ok(pending.length>0);
 for(const name of pending)assert.throws(()=>convertPunjabBirthplace(name),/निर्देशांक/);
});
test('new Punjab places resolve through the existing indexed birthplace search contract',()=>{
 for(const [name,district] of [
 ['Majitha','Amritsar'],['Mehatpur','Jalandhar'],['Mullanpur Dakha','Ludhiana'],
 ['Kharar','Sahibzada Ajit Singh Nagar'],['Jaitu','Faridkot'],['Ropar','Rupnagar'],
 ['Khadur Sahib','Tarn Taran'],['Ahmedgarh','Malerkotla']
 ]){
  const matches=queryLocations({query:name,stateFilter:'Punjab',countryFilter:'INDIA',limit:30});
  assert.ok(matches.some(r=>r.name===name&&r.district===district),`${name} ${district} not searchable`);
 }
});
test('one-tap unified picker contains Punjab entries and the retired alternate module is absent',()=>{
 const root=path.resolve(fileURLToPath(new URL('../components/',import.meta.url)));
 const primary=readFileSync(path.join(root,'SmartBirthplaceSearch.tsx'),'utf8');
 assert.match(primary,/getPunjabDistrictPlaces\(punjabDistrict\)/);
 assert.match(primary,/handleChooseCity\(convertPunjabBirthplace\(entry\)\)/);
 assert.match(primary,/handlePunjabAdminWithoutCoordinates/);
 assert.match(primary,/onSelectCity\(finalCity\)/);
 assert.ok(!existsSync(path.join(root,'LocationSelectorModal.tsx')));
});
