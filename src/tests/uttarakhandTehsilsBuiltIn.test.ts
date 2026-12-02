import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { searchTehsils, type TehsilRow } from '../engine/indiaTehsilImport.ts';
import {
  UTTARAKHAND_TEHSILS,
  UTTARAKHAND_TEHSIL_DISTRICTS,
  mergeWithUttarakhandTehsils
} from '../engine/uttarakhandTehsils.ts';

describe('Uttarakhand birth place selector — offline 13 districts / 129 tehsils', () => {
  it('bundles all 129 distinct official subdistrict names over exactly 13 districts', () => {
    assert.equal(UTTARAKHAND_TEHSIL_DISTRICTS.length, 13);
    assert.equal(UTTARAKHAND_TEHSILS.length, 129);
    assert.equal(UTTARAKHAND_TEHSIL_DISTRICTS.reduce((sum, d) => sum + d.count, 0), 129);
    const unique = new Set(UTTARAKHAND_TEHSILS.map(t => `${t.district}:${t.name}`));
    assert.equal(unique.size, 129);
    assert.ok(UTTARAKHAND_TEHSILS.every(t => t.state === 'Uttarakhand' && t.nameHindi && t.source === 'IGOD'));
    assert.ok(UTTARAKHAND_TEHSILS.every(t => t.code.startsWith('UK-') && !/^\d+$/.test(t.code)), 'Bundled ID must not masquerade as LGD code');
  });

  it('searches Hindi and English names and known alternatives without an import or internet', () => {
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'जोशीमठ')[0]?.name, 'Joshimath');
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'ऋषिकेश')[0]?.name, 'Rishikesh');
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'बड़कोट')[0]?.name, 'Rajgarhi');
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'Kashipur')[0]?.district, 'Udham Singh Nagar');
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'भिकियासैन')[0]?.name, 'Bhikiasain');
    assert.equal(searchTehsils(UTTARAKHAND_TEHSILS, 'नानकमत्ता')[0]?.name, 'Nanakmatta');
  });

  it('preserves imported LGD rows, other states, and avoids duplicate English/alias entries', () => {
    const imported:TehsilRow[] = [
      {code:'600001',name:'Rishikesh',district:'Dehradun',state:'Uttarakhand',districtCode:'49',stateCode:'5'},
      {code:'600002',name:'Haridwar',district:'Haridwar',state:'Uttarakhand',districtCode:'50',stateCode:'5'},
      {code:'100',name:'Nakodar',district:'Jalandhar',state:'Punjab',districtCode:'35',stateCode:'3'}
    ];
    const merged = mergeWithUttarakhandTehsils(imported);
    assert.equal(merged.length, 130);
    assert.equal(merged.filter(t => t.district === 'Dehradun' && t.name === 'Rishikesh').length, 1);
    assert.equal(merged.filter(t => t.district === 'Haridwar' && (t.name === 'Hardwar' || t.name === 'Haridwar')).length, 1);
    assert.ok(merged.some(t => t.state === 'Punjab' && t.name === 'Nakodar'));
    assert.equal(merged[0]?.code, '600001');
  });

  it('unified picker does not assign fictional coordinates to an unverified district name', () => {
    const source = fs.readFileSync('src/components/SmartBirthplaceSearch.tsx','utf8');
    assert.match(source, /getIndianDistrictsForState/);
    assert.match(source, /validateCoordinates\(latNum, lonNum\)/);
    assert.match(source, /इस नाम के सटीक संदर्भ निर्देशांक उपलब्ध नहीं हैं/);
    assert.match(source, /setCustomLat\(''\); setCustomLon\(''\)/);
  });
});
