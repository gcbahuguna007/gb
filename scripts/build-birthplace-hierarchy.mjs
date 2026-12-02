/**
 * Derive a compact offline country → GeoNames admin1 → GeoNames admin2 directory.
 * Administrative codes are preserved verbatim. They MUST NOT be mistaken for
 * Indian LGD codes or given invented human-readable district names.
 * Attribution: GeoNames CC BY 4.0 (see public/*-places/ATTRIBUTION.txt).
 */
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = fileURLToPath(new URL('../public/', import.meta.url));
const countries = ['IN', 'NP', 'CA', 'US', 'AU', 'AE', 'MY', 'SA', 'GB'];
const output = {};
const worldGroups = {};
for (const country of countries) {
  const dir = country === 'IN' ? join(base, 'india-places') : join(base, 'international-places', country);
  const groups = new Map();
  for (const file of readdirSync(dir).filter(name => name.endsWith('.json.gz'))) {
    const rows = JSON.parse(gunzipSync(readFileSync(join(dir, file))).toString('utf8'));
    for (const row of rows) {
      const stateCode = String(row[4] || '');
      const districtCode = String(row[5] || '');
      if (!stateCode) continue;
      let state = groups.get(stateCode);
      if (!state) {
        state = { name: '', districts: new Set() };
        groups.set(stateCode, state);
      }
      if (country !== 'IN' && row[10] && !state.name) state.name = String(row[10]);
      if (districtCode) state.districts.add(districtCode);
    }
  }
  output[country] = [...groups.entries()]
    .map(([code, value]) => [code, value.name, [...value.districts].sort()])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

// Curated world-major countries share global first-letter shards instead of one
// request per country. Their administrative names are source-provided region labels.
const worldDir=join(base,'world-major-places');
for(const file of readdirSync(worldDir).filter(name=>name.endsWith('.json.gz'))){
  for(const row of JSON.parse(gunzipSync(readFileSync(join(worldDir,file))).toString('utf8'))){
    const code=String(row[4]||'');const region=String(row[5]||'');
    if(!code||!region)continue;
    const groups=worldGroups[code] ||= new Map();
    if(!groups.has(region))groups.set(region,{name:region,districts:new Set()});
  }
}
for(const [code,groups] of Object.entries(worldGroups)){
  output[code]=[...groups.entries()].map(([region,value])=>[region,value.name,[]]);
}

const path = join(base, 'birthplace-hierarchy', 'v1.json');
mkdirSync(join(base, 'birthplace-hierarchy'), { recursive: true });
writeFileSync(path, JSON.stringify({ version: 1, source: 'GeoNames', license: 'CC BY 4.0 for original GeoNames data', additionalSource: 'Curated world-major city centre references; see world-major-places/ATTRIBUTION.txt', countries: output }));
process.stdout.write(`Offline birthplace hierarchy: ${countries.map(code => `${code}=${output[code].length}`).join(', ')}\n`);
