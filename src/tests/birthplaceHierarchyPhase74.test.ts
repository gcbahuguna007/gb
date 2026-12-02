import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { CityLocation } from '../engine/citiesData.ts';
import {
  convertIndiaBirthplace, convertInternationalBirthplace, getBirthplaceRegions,
  isValidBirthplaceLocation, matchesBirthplaceRegion, matchesGeoNamesDistrict,
  normalizeBirthplaceForSelection, type BirthplaceHierarchyManifest
} from '../engine/birthplaceHierarchyEngine.ts';
import { areSameRecentLocation } from '../engine/smartLocationSearchEngine.ts';
import { filterBundledIndiaBirthplaces, type PackedIndiaBirthplace } from '../engine/indiaBundledBirthplaces.ts';
import { filterInternationalBirthplaces, type PackedInternationalPlace } from '../engine/internationalBundledBirthplaces.ts';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = JSON.parse(readFileSync(resolve(project, 'public/birthplace-hierarchy/v1.json'), 'utf8')) as BirthplaceHierarchyManifest;
const place: CityLocation = {
  locationId: 'KNOWN-DEMO', name: 'Hamirpur', hindiName: 'हमीरपुर', district: 'Hamirpur',
  state: 'Himachal Pradesh', country: 'India', latitude: 31.68, longitude: 76.52,
  timezone: 5.5, timezoneId: 'Asia/Kolkata'
};

describe('कार्य 74 — offline birthplace hierarchy and validation', () => {
  it('ships a complete pre-generated country/state/admin2 directory without network', () => {
    assert.equal(manifest.source, 'GeoNames');
    for (const country of ['IN','NP','CA','US','AU','AE','MY','SA','GB'] as const) {
      const regions = getBirthplaceRegions(manifest, country);
      assert.ok(regions.length > 0, `${country} state/province directory missing`);
      assert.ok(regions.some(region => region.districts.length), `${country} districts missing`);
    }
    assert.ok(getBirthplaceRegions(manifest, 'IN').some(r => r.name === 'Uttarakhand'));
    assert.ok(getBirthplaceRegions(manifest, 'US').some(r => r.name === 'California'));
    assert.ok(getBirthplaceRegions(manifest, 'CA').some(r => r.name === 'Ontario'));
    assert.ok(getBirthplaceRegions(manifest, 'GB').some(r => r.name === 'England'));
  });

  it('keeps a district code distinguishable from a verified district name', () => {
    assert.ok(matchesGeoNamesDistrict('525', 'geo:525'));
    assert.ok(!matchesGeoNamesDistrict('525', 'geo:526'));
    assert.ok(!matchesGeoNamesDistrict('525', 'lgd:Hamirpur'));
    assert.ok(matchesBirthplaceRegion(place, 'IN', 'Himachal Pradesh', 'Hamirpur'));
    assert.ok(!matchesBirthplaceRegion(place, 'IN', 'Uttar Pradesh', 'Hamirpur'));
    assert.ok(!matchesBirthplaceRegion(place, 'US', '', ''));
  });

  it('does not silently substitute coordinates or IANA zones', () => {
    assert.ok(isValidBirthplaceLocation(place));
    for (const altered of [
      { latitude: Number.NaN }, { longitude: 181 }, { latitude: 91 },
      { latitude: 0, longitude: 0 }, { timezoneId: 'Fake/Timezone' },
      { timezoneId: '' }, { timezone: 23 },
      { latitude: '' }, { longitude: null }, { timezone: '5.5abc' }
    ]) {
      const invalid = { ...place, ...altered };
      assert.equal(isValidBirthplaceLocation(invalid), false);
      assert.throws(() => normalizeBirthplaceForSelection(invalid));
    }
    assert.ok(isValidBirthplaceLocation({ ...place, isCustom: true, timezoneId: '', timezone: -4 }));
    assert.ok(!isValidBirthplaceLocation({ ...place, isCustom: false, timezoneId: '' }));
  });

  it('keeps different same-name place IDs and districts distinct in recents', () => {
    const sameNameOtherRegion = { ...place, locationId: 'OTHER-ID', state: 'Uttar Pradesh', latitude: 25.9, longitude: 80.15 };
    assert.equal(areSameRecentLocation(place, sameNameOtherRegion), false);
    assert.equal(areSameRecentLocation(place, { ...place, locationId: 'NEW-ID' }), false);
    assert.equal(areSameRecentLocation(place, { ...place }), true);
  });

  it('converts bundled Indian place with stable GeoNames ID and no fabricated district', () => {
    const rows: PackedIndiaBirthplace[] = [
      ['1','Hamirpur','Hamirpur','हमीरपुर','11','525',31.68,76.52,12000],
      ['2','Hamirpur','Hamirpur','हमीरपुर','36','312',25.9,80.15,10000]
    ];
    const matches = filterBundledIndiaBirthplaces(rows, 'hamirpur');
    assert.equal(matches.length, 2);
    assert.deepEqual(filterBundledIndiaBirthplaces(rows, 'hamirpur', 'Uttar Pradesh', 50, '312').map(row => row.id), ['2']);
    const cities = matches.map(convertIndiaBirthplace);
    assert.notEqual(cities[0].locationId, cities[1].locationId);
    assert.equal(cities[0].district, '');
    assert.notEqual(cities[0].state, cities[1].state);
    assert.ok(cities.every(isValidBirthplaceLocation));
  });

  it('retains international province, IANA timezone and Hindi search variants', () => {
    const rows: PackedInternationalPlace[] = [
      ['123','Toronto','Toronto','टोरंटो','08','01',43.6532,-79.3832,2600000,'America/Toronto','Ontario',''],
      ['124','Toronto','Toronto','टोरंटो','09','02',46.85,-71.2,2500,'America/Toronto','Quebec','']
    ];
    const matches = filterInternationalBirthplaces(rows, 'CA', 'टोरंटो');
    assert.equal(matches.length, 2);
    assert.deepEqual(filterInternationalBirthplaces(rows, 'CA', 'Toronto', 50, '', '08', '01').map(row => row.id), ['123']);
    const cities = matches.map(convertInternationalBirthplace);
    assert.ok(cities.every(isValidBirthplaceLocation));
    assert.equal(cities[0].state, 'Ontario');
    assert.equal(cities[0].timezoneId, 'America/Toronto');
    assert.equal(cities[0].district, '');
  });

  it('all GeoNames hierarchy district codes originate from the already bundled source', () => {
    const sourceRows = JSON.parse(gunzipSync(readFileSync(resolve(project, 'public/india-places/h.json.gz'))).toString('utf8')) as PackedIndiaBirthplace[];
    const sample = sourceRows.find(row => row[4] && row[5]);
    assert.ok(sample);
    const region = manifest.countries.IN?.find(row => row[0] === sample[4]);
    assert.ok(region);
    assert.ok(region[2].includes(sample[5]));
  });

  it('offline production and Android assets contain the hierarchy and service-worker precache', () => {
    const output = resolve(project, 'dist/birthplace-hierarchy/v1.json');
    const android = resolve(project, 'android/app/src/main/assets/public/birthplace-hierarchy/v1.json');
    assert.deepEqual(JSON.parse(readFileSync(output,'utf8')), manifest);
    assert.deepEqual(JSON.parse(readFileSync(android,'utf8')), manifest);
    assert.ok(readFileSync(resolve(project, 'dist/sw.js'),'utf8').includes('/birthplace-hierarchy/v1.json'));
  });

  it('Android contains the active web chunks and no stale hashed JavaScript bundles', () => {
    const active = new Set(readdirSync(resolve(project, 'dist/assets')));
    const android = readdirSync(resolve(project, 'android/app/src/main/assets/public/assets'));
    for (const file of android.filter(f => /^.+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(f))) {
      assert.ok(active.has(file), `stale Android bundle: ${file}`);
    }
  });
});
