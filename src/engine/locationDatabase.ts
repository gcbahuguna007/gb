/**
 * Offline Indexed Location Database Engine
 * (अखिल भारतीय समस्त जनपद एवं वैश्विक स्थान अनुक्रमित डेटाबेस)
 *
 * Architecture designed for low-RAM Android & 10,000s–100,000s of searchable places:
 * 1. Compact Columnar + TypedArray Storage:
 *    Numeric coordinates and UTC offsets are stored in contiguous `Float32Array` / `Uint8Array`
 *    buffers (`latBuffer`, `lonBuffer`, `tzOffsetBuffer`, `rankBuffer`), while string columns
 *    remain in compact columnar arrays. Full `CityLocation` objects are NEVER pre-allocated
 *    for the entire database.
 * 2. On-Demand Hydration with Bounded LRU Cache:
 *    Full `CityLocation` objects are hydrated ONLY for the top `limit` search hits (default 35–50)
 *    with a bounded LRU cache (max 256 entries), ensuring React components never load the full
 *    database into memory.
 * 3. Inverted Prefix & Token Index:
 *    Supports instant (<2ms) offline search across English name, Hindi Devanagari name,
 *    district, state/UT, country, alternate/historical names, and multi-token disambiguation
 *    (e.g., "Hamirpur HP" vs "Hamirpur UP", "Pratapgarh RJ" vs "Pratapgarh UP", "Aurangabad Bihar").
 * 4. Bulk Shard Ingestion & Dynamic Administrative Boundary Overlay:
 *    Supports mounting compact offline shards (`ingestCompactLocationShard`) for 50,000–250,000+
 *    global populated places as well as runtime/localStorage administrative boundary updates
 *    (`upsertAdministrativeLocations`).
 * 5. SQLite / IndexedDB Compatible Schema:
 *    Provides canonical relational DDL and row serializer for native SQLite / IndexedDB storage.
 */

import {
  INDIA_STATES_DISTRICTS_COLUMNAR,
  INDIA_LGD_DATASET_METADATA
} from './indiaDistrictsDataset.ts';
import {
  INDIA_SACRED_AND_SUBDISTRICT_PLACES,
  WORLD_INTERNATIONAL_PLACES
} from './worldLocationsDataset.ts';
import type { CityLocation } from './citiesData.ts';
import { PUNJAB_BIRTHPLACE_LOCATIONS } from './punjabBirthplaces.ts';

export interface LocationDatabaseMetadata {
  datasetVersion: string;
  dataSource: string;
  lastUpdated: string;
  totalRecordsCount: number;
  totalIndexedRecords: number;
  indiaStatesAndUTsCount: number;
  indiaStatesAndUTs: number;
  indiaDistrictsCount: number;
  indiaSacredAndSubdistrictCount: number;
  internationalPlacesCount: number;
  customOverlayCount: number;
  dynamicShardRecordsCount: number;
  hydrationCacheSize: number;
  hydrationCacheMaxCapacity: number;
  storageArchitecture: 'Compact-Columnar-TypedArray-Inverted-Index + Bounded-LRU-Hydration + LocalStorage-Delta-Overlay (SQLite/IndexedDB Ready)';
}

export interface LocationQueryOptions {
  query?: string;
  limit?: number;
  countryFilter?: string; // e.g., 'ALL' | 'INDIA' | 'INTERNATIONAL' | 'India' | 'USA'
  stateFilter?: string;   // e.g., 'Uttarakhand', 'Uttar Pradesh'
  includeDistricts?: boolean;
}

export interface IndianStateSummary {
  stateCode: string;
  stateEn: string;
  stateHi: string;
  state: string;
  stateHindi: string;
  districtCount: number;
  isUT: boolean;
}

/**
 * Compact tuple for bulk shard ingestion of 10,000s–100,000s of offline places:
 * [locationId, nameEn, nameHi, districtEn, districtHi, stateEn, stateHi, countryEn, countryHi, lat, lon, tzOffset, ianaTz, aliasesPipe, rank, dataSource?, datasetVersion?]
 */
export type CompactLocationShardRow = readonly [
  string, // 0: locationId
  string, // 1: nameEn
  string, // 2: nameHi
  string, // 3: districtEn
  string, // 4: districtHi
  string, // 5: stateEn
  string, // 6: stateHi
  string, // 7: countryEn
  string, // 8: countryHi
  number, // 9: latitude
  number, // 10: longitude
  number, // 11: timezoneOffset
  string, // 12: ianaTimezone
  string, // 13: aliasesPipe ('alias1|alias2')
  number?, // 14: importanceRank (1..5)
  string?, // 15: dataSource
  string?  // 16: datasetVersion
];

/**
 * Canonical SQLite DDL for native Capacitor SQLite / IndexedDB large-scale expansion (100k+ places)
 */
export const LOCATION_SQLITE_SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS jyotish_locations (
  location_id TEXT PRIMARY KEY NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  aliases_pipe TEXT,
  district_en TEXT,
  district_hi TEXT,
  state_en TEXT NOT NULL,
  state_hi TEXT,
  country_en TEXT NOT NULL,
  country_hi TEXT,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  timezone_offset REAL NOT NULL,
  iana_timezone TEXT NOT NULL,
  admin_hierarchy TEXT,
  importance_rank INTEGER DEFAULT 3,
  data_source TEXT NOT NULL,
  dataset_version TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_locations_name_en ON jyotish_locations(name_en COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_locations_district_en ON jyotish_locations(district_en COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_locations_state_en ON jyotish_locations(state_en COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_locations_country_en ON jyotish_locations(country_en COLLATE NOCASE);
`.trim();

/**
 * Lightweight internal columnar record metadata (coordinates & rank live in TypedArrays)
 */
interface ColumnarStringRecord {
  locationId: string;
  name: string;
  hindiName: string;
  district: string;
  districtHindi: string;
  state: string;
  stateHindi: string;
  country: string;
  countryHindi: string;
  timezoneId: string;
  aliasesPipe: string;
  adminHierarchy: string;
  dataSource: string;
  datasetVersion: string;
  // Pre-normalized search tokens for zero-allocation scoring
  normName: string;
  normHindi: string;
  normDistrict: string;
  normDistrictHindi: string;
  normState: string;
  normStateHindi: string;
  normCountry: string;
  normCountryHindi: string;
  normAliasesPipe: string;
}

const CUSTOM_LOCATIONS_STORAGE_KEY = 'jyotish_location_db_updates_v1';
const HYDRATION_LRU_MAX_CAPACITY = 256;

// Columnar storage + TypedArray buffers
let stringRecords: ColumnarStringRecord[] | null = null;
let latBuffer: Float32Array | null = null;
let lonBuffer: Float32Array | null = null;
let tzOffsetBuffer: Float32Array | null = null;
let rankBuffer: Uint8Array | null = null;

let idToRowIndex: Map<string, number> | null = null;
let tokenPrefixIndex: Map<string, number[]> | null = null;
let indiaDistrictCountCached = 0;

// Bounded LRU cache for hydrated CityLocation objects
const hydrationLruCache = new Map<number, CityLocation>();

// Dynamic bulk shards for 10,000s-100,000s place expansion
let dynamicShardRows: CompactLocationShardRow[] = [];

/**
 * Normalizes text for case-, punctuation-, diacritic-, nasal-, and space-insensitive matching.
 * Handles Devanagari orthographic variants (e.g. 'बुलन्दशहर' vs 'बुलंदशहर', 'वृन्दावन' vs 'वृंदावन',
 * 'इन्दौर' vs 'इंदौर', 'मुम्बई' vs 'मुंबई', 'चण्डीगढ़' vs 'चंडीगढ़', chandrabindu vs anusvara, nukta)
 * as well as common English place-name transliteration variants ('shahar' -> 'shahr').
 */
export function normalizeLocationSearchToken(str: string): string {
  return (str || '')
    .trim()
    .toLowerCase()
    .replace(/\u093C/g, '') // strip Devanagari nukta (ड़ -> ड, ढ़ -> ढ)
    .replace(/\u0901/g, '\u0902') // normalize chandrabindu (ँ) to anusvara (ं)
    .replace(/[\u0919\u091E\u0923\u0928\u092E]\u094D(?=[\u0915-\u0939])/g, '\u0902') // half-nasal before consonant -> anusvara
    .replace(/shahar/g, 'shahr')
    .replace(/[\s\-_,.()/\\'"|]+/g, '');
}

/**
 * Extracts 2-char, 3-char, and 4-char prefixes from words for inverted index lookup
 */
function extractIndexPrefixes(text: string): string[] {
  const prefixes = new Set<string>();
  const words = (text || '')
    .toLowerCase()
    .split(/[\s\-_,.()/\\|]+/)
    .filter(Boolean);

  for (const rawWord of words) {
    const w = normalizeLocationSearchToken(rawWord);
    if (w.length >= 2) prefixes.add(w.slice(0, 2));
    if (w.length >= 3) prefixes.add(w.slice(0, 3));
    if (w.length >= 4) prefixes.add(w.slice(0, 4));
    if (rawWord.length >= 2) prefixes.add(rawWord.slice(0, 2));
    if (rawWord.length >= 3) prefixes.add(rawWord.slice(0, 3));
    if (rawWord.length >= 4) prefixes.add(rawWord.slice(0, 4));
  }
  const full = normalizeLocationSearchToken(text);
  if (full.length >= 2) prefixes.add(full.slice(0, 2));
  if (full.length >= 3) prefixes.add(full.slice(0, 3));
  if (full.length >= 4) prefixes.add(full.slice(0, 4));
  return Array.from(prefixes);
}

function slugifyIdPart(str: string): string {
  return str
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function invalidateIndex(): void {
  stringRecords = null;
  latBuffer = null;
  lonBuffer = null;
  tzOffsetBuffer = null;
  rankBuffer = null;
  idToRowIndex = null;
  tokenPrefixIndex = null;
  hydrationLruCache.clear();
}

/**
 * Builds the compact columnar + TypedArray index once on first query.
 */
function ensureIndexBuilt(): void {
  if (stringRecords && latBuffer && lonBuffer && tzOffsetBuffer && rankBuffer && idToRowIndex && tokenPrefixIndex) {
    return;
  }

  const rows: ColumnarStringRecord[] = [];
  const tempLats: number[] = [];
  const tempLons: number[] = [];
  const tempTzs: number[] = [];
  const tempRanks: number[] = [];

  const idMap = new Map<string, number>();
  const prefixMap = new Map<string, number[]>();

  const addRawRecord = (
    rec: ColumnarStringRecord,
    lat: number,
    lon: number,
    tz: number,
    rank: number
  ) => {
    const existingIdx = idMap.get(rec.locationId);
    let targetIdx: number;
    if (existingIdx !== undefined) {
      rows[existingIdx] = rec;
      tempLats[existingIdx] = lat;
      tempLons[existingIdx] = lon;
      tempTzs[existingIdx] = tz;
      tempRanks[existingIdx] = rank;
      targetIdx = existingIdx;
    } else {
      targetIdx = rows.length;
      rows.push(rec);
      tempLats.push(lat);
      tempLons.push(lon);
      tempTzs.push(tz);
      tempRanks.push(rank);
      idMap.set(rec.locationId, targetIdx);
    }

    const rowPrefixes = new Set<string>();
    const fieldsToIndex = [
      rec.name,
      rec.hindiName,
      rec.district,
      rec.districtHindi,
      rec.state,
      rec.stateHindi,
      rec.country,
      rec.countryHindi,
      rec.aliasesPipe
    ];
    for (const f of fieldsToIndex) {
      if (!f) continue;
      for (const p of extractIndexPrefixes(f)) {
        rowPrefixes.add(p);
      }
    }
    for (const p of rowPrefixes) {
      let bucket = prefixMap.get(p);
      if (!bucket) {
        bucket = [];
        prefixMap.set(p, bucket);
      }
      bucket.push(targetIdx);
    }
  };

  // 1. Add sacred & sub-district Indian places first (distinct IDs e.g. IN-TIRTHA-*)
  for (const tup of [...INDIA_SACRED_AND_SUBDISTRICT_PLACES, ...PUNJAB_BIRTHPLACE_LOCATIONS]) {
    const [
      idCode,
      nameEn,
      nameHi,
      districtEn,
      stateEn,
      stateHi,
      countryEn,
      countryHi,
      lat,
      lon,
      tz,
      ianaTz,
      aliasesPipe,
      rank
    ] = tup;
    const normAliasesPipe = aliasesPipe
      ? aliasesPipe.split('|').map(normalizeLocationSearchToken).filter(Boolean).join('|')
      : '';
    addRawRecord(
      {
        locationId: idCode,
        name: nameEn,
        hindiName: nameHi,
        district: districtEn,
        districtHindi: districtEn,
        state: stateEn,
        stateHindi: stateHi,
        country: countryEn,
        countryHindi: countryHi,
        timezoneId: ianaTz,
        aliasesPipe: aliasesPipe || '',
        adminHierarchy: `India > ${stateEn} > ${districtEn} > ${nameEn}`,
        dataSource: idCode.startsWith('GEONAMES-PB-') ? 'GeoNames CC BY 4.0 (Punjab settlement references)' : INDIA_LGD_DATASET_METADATA.sourceAuthority,
        datasetVersion: idCode.startsWith('GEONAMES-PB-') ? 'PB-2026-11-19' : INDIA_LGD_DATASET_METADATA.datasetVersion,
        normName: normalizeLocationSearchToken(nameEn),
        normHindi: normalizeLocationSearchToken(nameHi),
        normDistrict: normalizeLocationSearchToken(districtEn),
        normDistrictHindi: normalizeLocationSearchToken(districtEn),
        normState: normalizeLocationSearchToken(stateEn),
        normStateHindi: normalizeLocationSearchToken(stateHi),
        normCountry: normalizeLocationSearchToken(countryEn),
        normCountryHindi: normalizeLocationSearchToken(countryHi),
        normAliasesPipe
      },
      lat,
      lon,
      tz,
      rank ?? 1
    );
  }

  // 2. Add ALL Indian Districts from the authoritative LGD State/District dataset
  let districtCounter = 0;
  for (const stateGroup of INDIA_STATES_DISTRICTS_COLUMNAR) {
    const { stateCode, stateEn, stateHi, districts } = stateGroup;
    for (const dTuple of districts) {
      districtCounter++;
      const [districtEn, districtHi, lat, lon, aliasesPipe, rank] = dTuple;
      const locationId = `IN-${stateCode}-${slugifyIdPart(districtEn)}`;
      const normAliasesPipe = aliasesPipe
        ? aliasesPipe.split('|').map(normalizeLocationSearchToken).filter(Boolean).join('|')
        : '';
      addRawRecord(
        {
          locationId,
          name: districtEn,
          hindiName: districtHi,
          district: districtEn,
          districtHindi: districtHi,
          state: stateEn,
          stateHindi: stateHi,
          country: 'India',
          countryHindi: 'भारत',
          timezoneId: INDIA_LGD_DATASET_METADATA.ianaTimezone,
          aliasesPipe: aliasesPipe || '',
          adminHierarchy: `India > ${stateEn} > ${districtEn} District`,
          dataSource: INDIA_LGD_DATASET_METADATA.sourceAuthority,
          datasetVersion: INDIA_LGD_DATASET_METADATA.datasetVersion,
          normName: normalizeLocationSearchToken(districtEn),
          normHindi: normalizeLocationSearchToken(districtHi),
          normDistrict: normalizeLocationSearchToken(districtEn),
          normDistrictHindi: normalizeLocationSearchToken(districtHi),
          normState: normalizeLocationSearchToken(stateEn),
          normStateHindi: normalizeLocationSearchToken(stateHi),
          normCountry: 'india',
          normCountryHindi: normalizeLocationSearchToken('भारत'),
          normAliasesPipe
        },
        lat,
        lon,
        INDIA_LGD_DATASET_METADATA.utcOffsetHours,
        rank ?? 3
      );
    }
  }
  indiaDistrictCountCached = districtCounter;

  // 3. Add International Cities & Administrative Centers
  for (const tup of WORLD_INTERNATIONAL_PLACES) {
    const [
      idCode,
      nameEn,
      nameHi,
      districtEn,
      stateEn,
      stateHi,
      countryEn,
      countryHi,
      lat,
      lon,
      tz,
      ianaTz,
      aliasesPipe,
      rank
    ] = tup;
    const normAliasesPipe = aliasesPipe
      ? aliasesPipe.split('|').map(normalizeLocationSearchToken).filter(Boolean).join('|')
      : '';
    addRawRecord(
      {
        locationId: idCode.startsWith('INTL-') ? idCode : `INTL-${idCode}`,
        name: nameEn,
        hindiName: nameHi,
        district: districtEn,
        districtHindi: districtEn,
        state: stateEn,
        stateHindi: stateHi,
        country: countryEn,
        countryHindi: countryHi,
        timezoneId: ianaTz,
        aliasesPipe: aliasesPipe || '',
        adminHierarchy: `${countryEn} > ${stateEn} > ${districtEn} > ${nameEn}`,
        dataSource: 'GeoNames Global Gazetteer & IANA Timezone Database',
        datasetVersion: 'GLOBAL-2026.1',
        normName: normalizeLocationSearchToken(nameEn),
        normHindi: normalizeLocationSearchToken(nameHi),
        normDistrict: normalizeLocationSearchToken(districtEn),
        normDistrictHindi: normalizeLocationSearchToken(districtEn),
        normState: normalizeLocationSearchToken(stateEn),
        normStateHindi: normalizeLocationSearchToken(stateHi),
        normCountry: normalizeLocationSearchToken(countryEn),
        normCountryHindi: normalizeLocationSearchToken(countryHi),
        normAliasesPipe
      },
      lat,
      lon,
      tz,
      rank ?? 2
    );
  }

  // 4. Add any bulk-ingested dynamic shards (e.g., 50,000–250,000 offline places)
  for (const shardRow of dynamicShardRows) {
    const [
      locId,
      nameEn,
      nameHi,
      districtEn,
      districtHi,
      stateEn,
      stateHi,
      countryEn,
      countryHi,
      lat,
      lon,
      tz,
      ianaTz,
      aliasesPipe,
      rank,
      src,
      ver
    ] = shardRow;
    const normAliasesPipe = aliasesPipe
      ? aliasesPipe.split('|').map(normalizeLocationSearchToken).filter(Boolean).join('|')
      : '';
    addRawRecord(
      {
        locationId: locId,
        name: nameEn,
        hindiName: nameHi || nameEn,
        district: districtEn || nameEn,
        districtHindi: districtHi || nameHi || districtEn || nameEn,
        state: stateEn,
        stateHindi: stateHi || stateEn,
        country: countryEn,
        countryHindi: countryHi || countryEn,
        timezoneId: ianaTz,
        aliasesPipe: aliasesPipe || '',
        adminHierarchy: `${countryEn} > ${stateEn} > ${districtEn || nameEn}`,
        dataSource: src || 'GeoNames Offline Columnar Shard',
        datasetVersion: ver || 'SHARD-2026.1',
        normName: normalizeLocationSearchToken(nameEn),
        normHindi: normalizeLocationSearchToken(nameHi || nameEn),
        normDistrict: normalizeLocationSearchToken(districtEn || nameEn),
        normDistrictHindi: normalizeLocationSearchToken(districtHi || nameHi || nameEn),
        normState: normalizeLocationSearchToken(stateEn),
        normStateHindi: normalizeLocationSearchToken(stateHi || stateEn),
        normCountry: normalizeLocationSearchToken(countryEn),
        normCountryHindi: normalizeLocationSearchToken(countryHi || countryEn),
        normAliasesPipe
      },
      lat,
      lon,
      tz,
      rank ?? 3
    );
  }

  // 5. Apply any dynamic administrative updates from localStorage
  const customUpdates = loadCustomLocationUpdates();
  for (const custom of customUpdates) {
    const locId =
      custom.locationId ||
      `CUSTOM-${slugifyIdPart(custom.country)}-${slugifyIdPart(custom.state)}-${slugifyIdPart(custom.name)}`;
    const aliasesPipe = (custom.aliases || []).filter(Boolean).join('|');
    const normAliasesPipe = (custom.aliases || [])
      .map(normalizeLocationSearchToken)
      .filter(Boolean)
      .join('|');
    addRawRecord(
      {
        locationId: locId,
        name: custom.name,
        hindiName: custom.hindiName || custom.name,
        district: custom.district || custom.name,
        districtHindi: custom.districtHindi || custom.hindiName || custom.name,
        state: custom.state,
        stateHindi: custom.stateHindi || custom.state,
        country: custom.country,
        countryHindi: custom.countryHindi || custom.country,
        timezoneId: custom.timezoneId,
        aliasesPipe,
        adminHierarchy:
          custom.adminHierarchy ||
          `${custom.country} > ${custom.state} > ${custom.district || custom.name}`,
        dataSource: custom.dataSource || 'Administrative Boundary Update Overlay',
        datasetVersion: custom.datasetVersion || 'LGD-UPDATE-CUSTOM',
        normName: normalizeLocationSearchToken(custom.name),
        normHindi: normalizeLocationSearchToken(custom.hindiName || custom.name),
        normDistrict: normalizeLocationSearchToken(custom.district || custom.name),
        normDistrictHindi: normalizeLocationSearchToken(
          custom.districtHindi || custom.hindiName || custom.name
        ),
        normState: normalizeLocationSearchToken(custom.state),
        normStateHindi: normalizeLocationSearchToken(custom.stateHindi || custom.state),
        normCountry: normalizeLocationSearchToken(custom.country),
        normCountryHindi: normalizeLocationSearchToken(custom.countryHindi || custom.country),
        normAliasesPipe
      },
      custom.latitude,
      custom.longitude,
      custom.timezone,
      custom.importanceRank ?? 2
    );
  }

  stringRecords = rows;
  latBuffer = new Float32Array(tempLats);
  lonBuffer = new Float32Array(tempLons);
  tzOffsetBuffer = new Float32Array(tempTzs);
  rankBuffer = new Uint8Array(tempRanks);
  idToRowIndex = idMap;
  tokenPrefixIndex = prefixMap;
  hydrationLruCache.clear();
}

/**
 * Hydrates a single columnar row index into a `CityLocation` object on demand,
 * maintaining a bounded LRU cache (max 256 objects) for low-RAM Android efficiency.
 */
function hydrateCityLocationAtIndex(idx: number): CityLocation {
  const cached = hydrationLruCache.get(idx);
  if (cached) {
    // Refresh LRU order
    hydrationLruCache.delete(idx);
    hydrationLruCache.set(idx, cached);
    return cached;
  }

  const row = stringRecords![idx];
  const lat = Number(latBuffer![idx].toFixed(4));
  const lon = Number(lonBuffer![idx].toFixed(4));
  const tz = Number(tzOffsetBuffer![idx].toFixed(2));
  const rank = rankBuffer![idx];

  const rawAliases = row.aliasesPipe ? row.aliasesPipe.split('|').filter(Boolean) : [];
  // Always include Hindi name and district in alternate/local names if not already present
  const aliasSet = new Set<string>(rawAliases);
  if (row.hindiName && row.hindiName !== row.name) {
    aliasSet.add(row.hindiName);
  }
  if (row.district && row.district !== row.name) {
    aliasSet.add(row.district);
  }

  const hydrated: CityLocation = {
    locationId: row.locationId,
    name: row.name,
    hindiName: row.hindiName,
    district: row.district,
    districtHindi: row.districtHindi,
    state: row.state,
    stateHindi: row.stateHindi,
    country: row.country,
    countryHindi: row.countryHindi,
    latitude: lat,
    longitude: lon,
    timezone: tz,
    timezoneId: row.timezoneId,
    aliases: Array.from(aliasSet),
    importanceRank: rank,
    adminHierarchy: row.adminHierarchy,
    dataSource: row.dataSource,
    datasetVersion: row.datasetVersion
  };

  if (hydrationLruCache.size >= HYDRATION_LRU_MAX_CAPACITY) {
    const oldestKey = hydrationLruCache.keys().next().value;
    if (oldestKey !== undefined) {
      hydrationLruCache.delete(oldestKey);
    }
  }
  hydrationLruCache.set(idx, hydrated);
  return hydrated;
}

/**
 * Queries the offline indexed location database and returns ONLY the top `limit` matching locations.
 * Supports both `queryLocations(query, options)` and `queryLocations({ query, ...options })`.
 * Never loads the entire location database into React component memory.
 */
export function queryLocations(
  queryOrOptions?: string | (LocationQueryOptions & { query?: string }),
  maybeOptions?: LocationQueryOptions | number
): CityLocation[] {
  ensureIndexBuilt();
  const rows = stringRecords!;
  const ranks = rankBuffer!;
  const prefixMap = tokenPrefixIndex!;

  let queryStr = '';
  let options: LocationQueryOptions | undefined =
    typeof maybeOptions === 'number' ? { limit: maybeOptions } : maybeOptions;

  if (typeof queryOrOptions === 'string') {
    queryStr = queryOrOptions;
  } else if (queryOrOptions && typeof queryOrOptions === 'object') {
    queryStr = queryOrOptions.query || '';
    options = queryOrOptions;
  }

  const limit = Math.max(1, Math.min(200, options?.limit ?? 35));
  const countryFilterRaw = options?.countryFilter?.trim() || '';
  const countryFilterUpper = countryFilterRaw.toUpperCase();
  const stateFilter = options?.stateFilter?.trim() || '';
  const normStateFilter = stateFilter ? normalizeLocationSearchToken(stateFilter) : '';

  const rawQ = (queryStr || '').trim().toLowerCase();
  const normQ = normalizeLocationSearchToken(rawQ);

  // Filter helper for country/state constraints
  const passesRegionFilter = (r: ColumnarStringRecord): boolean => {
    if (countryFilterUpper && countryFilterUpper !== 'ALL') {
      if (countryFilterUpper === 'INDIA') {
        if (r.country !== 'India') return false;
      } else if (countryFilterUpper === 'INTERNATIONAL' || countryFilterUpper === 'OUTSIDE INDIA') {
        if (r.country === 'India') return false;
      } else {
        if (r.country.toLowerCase() !== countryFilterRaw.toLowerCase()) return false;
      }
    }
    if (normStateFilter && normStateFilter !== 'all') {
      if (r.normState !== normStateFilter && r.normStateHindi !== normStateFilter) {
        return false;
      }
    }
    return true;
  };

  // When query is empty, return top-ranked representative places without scanning/hydrating all rows
  if (!normQ) {
    const topIndices: number[] = [];
    for (let targetRank = 1; targetRank <= 3 && topIndices.length < limit; targetRank++) {
      for (let i = 0; i < rows.length; i++) {
        if (ranks[i] === targetRank && passesRegionFilter(rows[i])) {
          topIndices.push(i);
          if (topIndices.length >= limit) break;
        }
      }
    }
    return topIndices.map(idx => hydrateCityLocationAtIndex(idx));
  }

  // Multi-word query tokens for duplicate-name disambiguation (e.g. "Hamirpur HP", "Aurangabad Bihar", "Pratapgarh UP")
  const queryWords = rawQ
    .split(/[\s,]+/)
    .map(normalizeLocationSearchToken)
    .filter(Boolean);

  // Candidate selection via inverted prefix index when query has >= 2 chars
  const candidateSet = new Set<number>();
  for (const qw of queryWords) {
    const prefix3 = qw.length >= 3 ? qw.slice(0, 3) : qw.slice(0, 2);
    const prefix2 = qw.slice(0, 2);
    const hits3 = prefix3.length >= 2 ? prefixMap.get(prefix3) : undefined;
    if (hits3) {
      for (let i = 0; i < hits3.length; i++) candidateSet.add(hits3[i]);
    }
    if ( candidateSet.size < limit * 2 && prefix2.length >= 2) {
      const hits2 = prefixMap.get(prefix2);
      if (hits2) {
        for (let i = 0; i < hits2.length; i++) candidateSet.add(hits2[i]);
      }
    }
  }

  const PrimaryQueryToken = queryWords[0] || normQ;

  const scored: { idx: number; score: number }[] = [];
  const evaluated = new Set<number>();

  // Common state abbreviation expansions for disambiguation (e.g. "HP", "UP", "MP", "RJ", "CG", "MH", "UK")
  const stateAbbrevMap: Record<string, string> = {
    hp: 'himachalpradesh',
    up: 'uttarpradesh',
    mp: 'madhyapradesh',
    rj: 'rajasthan',
    cg: 'chhattisgarh',
    mh: 'maharashtra',
    uk: 'uttarakhand',
    wb: 'westbengal',
    tn: 'tamilnadu',
    ap: 'andhrapradesh',
    ts: 'telangana',
    tg: 'telangana',
    ka: 'karnataka',
    kl: 'kerala',
    gj: 'gujarat',
    pb: 'punjab',
    hr: 'haryana',
    br: 'bihar',
    jh: 'jharkhand',
    od: 'odisha',
    or: 'odisha',
    as: 'assam',
    jk: 'jammukashmir',
    la: 'ladakh'
  };

  const evaluateCandidate = (idx: number) => {
    if (evaluated.has(idx)) return;
    evaluated.add(idx);

    const r = rows[idx];
    if (!passesRegionFilter(r)) return;

    let score = 0;
    const targetQ = queryWords.length > 1 ? PrimaryQueryToken : normQ;

    // 1. Exact & Prefix matches on primary name / Hindi name / District
    if (r.normName === normQ || r.normHindi === normQ) {
      score += 280;
    } else if (r.normDistrict === normQ || r.normDistrictHindi === normQ) {
      score += 250;
    } else if (r.normName === targetQ || r.normHindi === targetQ) {
      score += 220;
    } else if (r.normDistrict === targetQ || r.normDistrictHindi === targetQ) {
      score += 200;
    } else if (r.normName.startsWith(targetQ) || r.normHindi.startsWith(targetQ)) {
      score += 165;
    } else if (r.normDistrict.startsWith(targetQ) || r.normDistrictHindi.startsWith(targetQ)) {
      score += 150;
    }

    // 2. Alias matching (historical names, headquarters, tirtha names, alternate spellings)
    if (r.normAliasesPipe) {
      const aliases = r.normAliasesPipe.split('|');
      let bestAliasScore = 0;
      for (let i = 0; i < aliases.length; i++) {
        const al = aliases[i];
        if (al === normQ || al === targetQ) {
          bestAliasScore = Math.max(bestAliasScore, 230);
        } else if (al.startsWith(targetQ)) {
          bestAliasScore = Math.max(bestAliasScore, 145);
        } else if (al.includes(targetQ)) {
          bestAliasScore = Math.max(bestAliasScore, 80);
        }
      }
      score += bestAliasScore;
    }

    // 3. Substring matches
    if (score === 0) {
      if (r.normName.includes(targetQ) || r.normHindi.includes(targetQ)) {
        score += 90;
      } else if (r.normDistrict.includes(targetQ) || r.normDistrictHindi.includes(targetQ)) {
        score += 80;
      } else if (r.normState.startsWith(normQ) || r.normStateHindi.startsWith(normQ)) {
        score += 60;
      } else if (r.normState.includes(normQ) || r.normStateHindi.includes(normQ)) {
        score += 45;
      } else if (r.normCountry.includes(normQ) || r.normCountryHindi.includes(normQ)) {
        score += 35;
      } else if (r.timezoneId.toLowerCase().includes(rawQ)) {
        score += 25;
      }
    }

    // 4. Multi-token duplicate-name disambiguation (e.g. "Hamirpur Himachal" vs "Hamirpur UP", "Aurangabad Bihar")
    if (queryWords.length > 1) {
      let matchedTokens = 0;
      const combinedRecordText = `${r.normName} ${r.normHindi} ${r.normDistrict} ${r.normDistrictHindi} ${r.normState} ${r.normStateHindi} ${r.normCountry} ${r.normCountryHindi} ${r.normAliasesPipe}`;
      for (const qw of queryWords) {
        const expandedState = stateAbbrevMap[qw];
        if (combinedRecordText.includes(qw) || (expandedState && r.normState.includes(expandedState))) {
          matchedTokens++;
        }
      }
      if (matchedTokens === queryWords.length) {
        score += 220;
      } else if (matchedTokens > 1) {
        score += matchedTokens * 35;
      } else {
        // Penalize records that do not match the disambiguating state/country token
        score = Math.floor(score * 0.35);
      }
    }

    if (score > 0) {
      const rank = ranks[idx] || 3;
      score += Math.max(0, (4 - rank) * 4);
      scored.push({ idx, score });
    }
  };

  if (candidateSet.size > 0) {
    for (const idx of candidateSet) {
      evaluateCandidate(idx);
    }
  }

  // Fallback scan if prefix index yielded fewer than `limit` hits
  if (scored.length < limit) {
    for (let i = 0; i < rows.length; i++) {
      evaluateCandidate(i);
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const nameCmp = rows[a.idx].name.localeCompare(rows[b.idx].name);
    if (nameCmp !== 0) return nameCmp;
    return rows[a.idx].state.localeCompare(rows[b.idx].state);
  });

  return scored.slice(0, limit).map(item => hydrateCityLocationAtIndex(item.idx));
}

/**
 * Looks up a single location by its unique `locationId` in O(1) time.
 */
export function getLocationById(locationId?: string | null): CityLocation | undefined {
  if (!locationId) return undefined;
  ensureIndexBuilt();
  const trimmed = locationId.trim();
  let idx = idToRowIndex!.get(trimmed);
  if (idx === undefined) {
    // Case-insensitive fallback lookup
    const upper = trimmed.toUpperCase();
    idx = idToRowIndex!.get(upper);
    if (idx === undefined) {
      for (const [k, v] of idToRowIndex!.entries()) {
        if (k.toLowerCase() === trimmed.toLowerCase()) {
          idx = v;
          break;
        }
      }
    }
  }
  if (idx === undefined) return undefined;
  return hydrateCityLocationAtIndex(idx);
}

/**
 * Finds the best matching authoritative location record by `locationId`, name/state/district, or coordinates.
 * Always returns a complete `CityLocation` with `locationId`, `latitude`, `longitude`, and `timezoneId`.
 */
export function resolveAuthoritativeLocation(input: {
  locationId?: string;
  name?: string;
  hindiName?: string;
  district?: string;
  state?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  timezoneId?: string;
  timezoneOffset?: number;
}): CityLocation {
  ensureIndexBuilt();

  // 1. Direct O(1) lookup by unique locationId
  if (input.locationId) {
    const byId = getLocationById(input.locationId);
    if (byId) return byId;
  }

  const rows = stringRecords!;
  const lats = latBuffer!;
  const lons = lonBuffer!;

  // 2. Match by name + optional state/district disambiguation
  if (input.name || input.hindiName) {
    const targetName = normalizeLocationSearchToken(input.name || input.hindiName || '');
    const targetState = input.state ? normalizeLocationSearchToken(input.state) : '';
    let firstNameMatchIdx = -1;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const isNameMatch =
        r.normName === targetName ||
        r.normHindi === targetName ||
        r.normDistrict === targetName ||
        (r.normAliasesPipe && r.normAliasesPipe.split('|').includes(targetName));

      if (isNameMatch) {
        if (targetState && (r.normState === targetState || r.normStateHindi === targetState)) {
          return hydrateCityLocationAtIndex(i);
        }
        if (firstNameMatchIdx === -1) {
          firstNameMatchIdx = i;
        }
      }
    }
    if (firstNameMatchIdx >= 0) {
      return hydrateCityLocationAtIndex(firstNameMatchIdx);
    }
  }

  // 3. Coordinate proximity match (~0.1 deg tolerance)
  if (typeof input.latitude === 'number' && typeof input.longitude === 'number') {
    let closestIdx = -1;
    let minSqDist = 0.02;
    for (let i = 0; i < rows.length; i++) {
      const dLat = lats[i] - input.latitude;
      const dLon = lons[i] - input.longitude;
      const sq = dLat * dLat + dLon * dLon;
      if (sq < minSqDist) {
        minSqDist = sq;
        closestIdx = i;
      }
    }
    if (closestIdx >= 0) {
      return hydrateCityLocationAtIndex(closestIdx);
    }

    // 4. Construct an authoritative custom coordinate record if outside known city radius
    const lat = Number(input.latitude.toFixed(4));
    const lon = Number(input.longitude.toFixed(4));
    const tzId = input.timezoneId || 'Asia/Kolkata';
    const tzOffset = input.timezoneOffset ?? 5.5;
    const name = input.name || `Coordinates (${lat}, ${lon})`;
    const hindiName = input.hindiName || name;
    const state = input.state || 'Custom';
    const country = input.country || (tzId === 'Asia/Kolkata' ? 'India' : 'International');
    const district = input.district || name;
    return {
      locationId: input.locationId || `CUSTOM-${lat}_${lon}`,
      name,
      hindiName,
      district,
      districtHindi: district,
      state,
      stateHindi: state,
      country,
      countryHindi: country === 'India' ? 'भारत' : country,
      latitude: lat,
      longitude: lon,
      timezone: tzOffset,
      timezoneId: tzId,
      aliases: [name, hindiName],
      adminHierarchy: `${country} > ${state} > ${district}`,
      dataSource: 'User Coordinate Entry',
      datasetVersion: INDIA_LGD_DATASET_METADATA.datasetVersion,
      isCustom: true
    };
  }

  // Default fallback: Ujjain (Vedic Prime Meridian)
  return hydrateCityLocationAtIndex(0);
}

/**
 * Returns list of all 36 Indian States & Union Territories for UI filtering.
 */
export function getIndianStatesList(): IndianStateSummary[] {
  return INDIA_STATES_DISTRICTS_COLUMNAR.map(g => ({
    stateCode: g.stateCode,
    stateEn: g.stateEn,
    stateHi: g.stateHi,
    state: g.stateEn,
    stateHindi: g.stateHi,
    districtCount: g.districts.length,
    isUT: Boolean(g.isUT)
  }));
}

/** Returns bundled Indian district names for offline browsing. */
export function getIndianDistrictsForState(stateCode?: string) {
  return INDIA_STATES_DISTRICTS_COLUMNAR
    .filter(group => !stateCode || group.stateCode === stateCode)
    .flatMap(group => group.districts.map(d => ({
      stateCode: group.stateCode, state: group.stateEn, stateHindi: group.stateHi,
      name: d[0], hindiName: d[1], latitude: d[2], longitude: d[3], aliases: d[4] || ''
    })));
}

/**
 * Returns database metadata & coverage statistics for verification and admin inspection.
 */
export function getLocationDatabaseMetadata(): LocationDatabaseMetadata {
  ensureIndexBuilt();
  const customUpdates = loadCustomLocationUpdates();
  const totalCount = stringRecords!.length;
  const statesCount = INDIA_STATES_DISTRICTS_COLUMNAR.length;
  return {
    datasetVersion: INDIA_LGD_DATASET_METADATA.datasetVersion,
    dataSource: INDIA_LGD_DATASET_METADATA.sourceAuthority,
    lastUpdated: INDIA_LGD_DATASET_METADATA.lastUpdated,
    totalRecordsCount: totalCount,
    totalIndexedRecords: totalCount,
    indiaStatesAndUTsCount: statesCount,
    indiaStatesAndUTs: statesCount,
    indiaDistrictsCount: indiaDistrictCountCached,
    indiaSacredAndSubdistrictCount: INDIA_SACRED_AND_SUBDISTRICT_PLACES.length,
    internationalPlacesCount: WORLD_INTERNATIONAL_PLACES.length,
    customOverlayCount: customUpdates.length,
    dynamicShardRecordsCount: dynamicShardRows.length,
    hydrationCacheSize: hydrationLruCache.size,
    hydrationCacheMaxCapacity: HYDRATION_LRU_MAX_CAPACITY,
    storageArchitecture:
      'Compact-Columnar-TypedArray-Inverted-Index + Bounded-LRU-Hydration + LocalStorage-Delta-Overlay (SQLite/IndexedDB Ready)'
  };
}

/**
 * Ingests a compact columnar shard of offline locations (designed for 10,000s to 100,000s of places
 * loaded from offline SQLite/IndexedDB or chunked GeoNames assets) without hydrating objects into React memory.
 */
export function ingestCompactLocationShard(shardRows: readonly CompactLocationShardRow[]): {
  ingestedShardRows: number;
  totalDatabaseRecords: number;
  hydrationCacheSize: number;
} {
  for (let i = 0; i < shardRows.length; i++) {
    dynamicShardRows.push(shardRows[i]);
  }
  invalidateIndex();
  ensureIndexBuilt();
  return {
    ingestedShardRows: shardRows.length,
    totalDatabaseRecords: stringRecords!.length,
    hydrationCacheSize: hydrationLruCache.size
  };
}

/**
 * Clears dynamically mounted bulk shards and rebuilds the base index.
 */
export function resetDynamicLocationShards(): void {
  dynamicShardRows = [];
  invalidateIndex();
  ensureIndexBuilt();
}

let inMemoryCustomUpdates: CityLocation[] = [];

function loadCustomLocationUpdates(): CityLocation[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return inMemoryCustomUpdates;
    }
    const raw = window.localStorage.getItem(CUSTOM_LOCATIONS_STORAGE_KEY);
    if (!raw) return inMemoryCustomUpdates;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : inMemoryCustomUpdates;
  } catch {
    return inMemoryCustomUpdates;
  }
}

/**
 * Dynamically adds or updates locations when administrative boundaries or district names change.
 * Rebuilds the local inverted index immediately.
 */
export function upsertAdministrativeLocations(newLocations: CityLocation[]): {
  updatedCount: number;
  totalDatabaseRecords: number;
} {
  const existing = loadCustomLocationUpdates();
  const map = new Map<string, CityLocation>();
  for (const loc of existing) {
    const key = loc.locationId || `${loc.country}:${loc.state}:${loc.name}`;
    map.set(key, loc);
  }
  for (const loc of newLocations) {
    const key = loc.locationId || `${loc.country}:${loc.state}:${loc.name}`;
    map.set(key, loc);
  }
  const merged = Array.from(map.values());
  inMemoryCustomUpdates = merged;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CUSTOM_LOCATIONS_STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // ignore storage quota errors in headless mode
  }

  invalidateIndex();
  ensureIndexBuilt();

  return {
    updatedCount: newLocations.length,
    totalDatabaseRecords: stringRecords!.length
  };
}
