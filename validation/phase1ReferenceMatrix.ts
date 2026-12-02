/**
 * REPRODUCIBLE Phase-1 comparison harness — not an application calculation engine.
 * Published numerical anchors are distinct from mathematical/integration checks.
 * Run: node --import tsx validation/phase1ReferenceMatrix.ts --write
 */
import * as Astronomy from 'astronomy-engine';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateDailyPanchang, calculateVedicPlanets, getPlanetHouseFromCusps, normalizeDeg, normalizeSignedDeg } from '../src/engine/astronomy.ts';
import { calculateVimshottariDasha, getVimshottariBalance } from '../src/engine/dashaEngine.ts';
import { getVargaSignIndex, VERIFIED_SHODASHAVARGA_DIVISIONS } from '../src/engine/vargaEngine.ts';

const fixturesPath = new URL('./phase1-reference-fixtures.json', import.meta.url);
type NumericRef = { id: string; expected: number; tolerance: number; metric: string; source: string; utc: string; lat?: number; lon?: number };
type Fixture = {
  generatedOn: string;
  sources: Record<string, string>;
  publishedPlanetary: (NumericRef & {target: string})[];
  publishedHouses: NumericRef[];
  publishedSolarEvents: {id:string; utc:string; expected:number; tolerance:number; source:string}[];
  publishedLunarPhases: {id:string; utc:string; phase:string; expected:number; tolerance:number; source:string}[];
  panchangCases: {id: string; date: string; lat: number; lon: number; zone: string}[];
  dashaCases: {id: string; longitude: number; lord: string; remainingYears: number}[];
  vargaCases: {id: string; division: number; longitude: number; signIndex: number}[];
  knownLimits: {id: string; domain: string; issue: string}[];
};

const FIXTURES = JSON.parse(readFileSync(fixturesPath, 'utf8')) as Fixture;
export type Phase1ComparisonRow = {
  id: string;
  domain: 'planet' | 'house' | 'panchang' | 'dasha' | 'varga';
  evidence: 'PUBLISHED_NUMERICAL' | 'INDEPENDENT_GEOMETRY' | 'FORMULA_INVARIANT' | 'KNOWN_GAP';
  parameter: string;
  expected: string | number;
  actual: string | number;
  difference: number | null;
  tolerance: number | null;
  units: string;
  status: 'PASS' | 'FAIL' | 'NOT_EXTERNALLY_VERIFIED';
  source: string;
};

function compare(
  row: Omit<Phase1ComparisonRow, 'difference' | 'status'>,
  isAngular: boolean = false
): Phase1ComparisonRow {
  const {expected, actual, tolerance} = row;
  const delta = typeof expected === 'number' && typeof actual === 'number'
    ? Math.abs(isAngular ? normalizeSignedDeg(actual - expected) : actual - expected)
    : (expected === actual ? 0 : Number.POSITIVE_INFINITY);
  return {
    ...row,
    difference: Number.isFinite(delta) ? Number(delta.toFixed(12)) : null,
    status: delta <= (tolerance ?? 0) ? 'PASS' : 'FAIL'
  };
}

function ecliptic(body: Astronomy.Body, utc: string | number) {
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, new Astronomy.AstroTime(new Date(utc)), true));
}

function tropicalFromSidereal(sidereal: number, date: Date, meanAyanamsha: number) {
  const nutation = Astronomy.e_tilt(new Astronomy.AstroTime(date)).dpsi / 3600;
  return normalizeDeg(sidereal + meanAyanamsha + nutation);
}

/** Returns all published benchmarks, formula checks and explicit unverified gaps. */
export function buildPhase1ReferenceMatrix(): Phase1ComparisonRow[] {
  const rows: Phase1ComparisonRow[] = [];
  for (const item of FIXTURES.publishedPlanetary) {
    const geo = ecliptic(Astronomy.Body.Mars, item.utc);
    const actual = item.metric === 'tropicalLongitude' ? geo.elon : geo.elat;
    rows.push(compare({
      id: item.id, domain: 'planet', evidence: 'PUBLISHED_NUMERICAL',
      parameter: `${item.utc} Mars ${item.metric}`, expected: item.expected, actual,
      tolerance: item.tolerance, units: 'degrees', source: FIXTURES.sources[item.source]
    }, item.metric === 'tropicalLongitude'));
  }

  // Official USNO UTC event times are rounded to the nearest minute. At an
  // equinox/solstice the apparent Sun longitude is 0/90/180/270 respectively.
  for (const item of FIXTURES.publishedSolarEvents) {
    rows.push(compare({
      id:item.id,domain:'planet',evidence:'PUBLISHED_NUMERICAL',
      parameter:`USNO ${item.utc} tropical apparent Sun seasonal longitude`,
      expected:item.expected,actual:ecliptic(Astronomy.Body.Sun,item.utc).elon,
      tolerance:item.tolerance,units:'degrees',source:FIXTURES.sources[item.source]
    },true));
  }

  // USNO primary lunar phases provide independent date-time anchors for the
  // Panchang's Moon−Sun elongation (new/first-quarter/full/last-quarter).
  for (const item of FIXTURES.publishedLunarPhases) {
    const elongation = normalizeDeg(ecliptic(Astronomy.Body.Moon,item.utc).elon - ecliptic(Astronomy.Body.Sun,item.utc).elon);
    rows.push(compare({
      id:item.id,domain:'panchang',evidence:'PUBLISHED_NUMERICAL',
      parameter:`USNO ${item.utc} ${item.phase} Moon−Sun elongation`,
      expected:item.expected,actual:elongation,
      tolerance:item.tolerance,units:'degrees',source:FIXTURES.sources[item.source]
    },true));
  }

  for (const item of FIXTURES.publishedHouses) {
    const utc = new Date(item.utc);
    const c = calculateVedicPlanets(utc, item.lat!, item.lon!, 'Lahiri', {houseSystem:'Sripati'});
    const actual = item.metric === 'tropicalAscendant'
      ? tropicalFromSidereal(c.ascendant.longitude, utc, c.ayanamsha)
      : tropicalFromSidereal(normalizeDeg(c.midheaven.longitude + 180), utc, c.ayanamsha);
    rows.push(compare({
      id: item.id, domain: 'house', evidence: 'PUBLISHED_NUMERICAL',
      parameter: `${item.utc}, ${item.lat}N ${item.lon}E, ${item.metric}`,
      expected: item.expected, actual, tolerance: item.tolerance,
      units: 'degrees', source: FIXTURES.sources[item.source]
    }, true));
  }

  // Equation based on the published Placidus semi-arc definition.
  // It detects the historical wrong sign / wrong arcsine scaling independently
  // of the application's iterative solver implementation.
  const utc = new Date('2026-10-02T12:00:00Z');
  const latitude = 28.6, longitude = 77.2;
  const placidus = calculateVedicPlanets(utc, latitude, longitude, 'Lahiri', {houseSystem:'Placidus'});
  const time = new Astronomy.AstroTime(utc);
  const ramc = normalizeDeg(Astronomy.SiderealTime(time) * 15 + longitude);
  const eps = Astronomy.e_tilt(time).tobl * Math.PI / 180;
  for (const [house, offset, arcFraction] of [[11,30,1/3],[12,60,2/3],[2,120,2/3],[3,150,1/3]]) {
    const cuspSidereal = placidus.houses[house - 1].longitude;
    const cusp = tropicalFromSidereal(cuspSidereal, utc, placidus.ayanamsha) * Math.PI / 180;
    const ra = normalizeDeg(Math.atan2(Math.sin(cusp)*Math.cos(eps), Math.cos(cusp)) * 180 / Math.PI);
    const dec = Math.asin(Math.sin(eps) * Math.sin(cusp));
    const ad = Math.asin(Math.max(-1, Math.min(1, Math.tan(dec) * Math.tan(latitude * Math.PI / 180)))) * 180 / Math.PI;
    const observedObliqueRA = normalizeDeg(ra - arcFraction * ad);
    const expectedObliqueRA = normalizeDeg(ramc + offset);
    rows.push(compare({
      id: `GEOM-H-${String(house).padStart(2,'0')}`, domain:'house', evidence:'INDEPENDENT_GEOMETRY',
      parameter:`Placidus H${house}: RA − fraction×ascensional difference = RAMC+offset`,
      expected:expectedObliqueRA, actual:observedObliqueRA, tolerance:0.01,
      units:'degrees', source: FIXTURES.sources.placidus
    }, true));
  }

  const equal = calculateVedicPlanets(utc, latitude, longitude, 'Lahiri', {houseSystem:'Equal'});
  const whole = calculateVedicPlanets(utc, latitude, longitude, 'Lahiri', {houseSystem:'WholeSign'});
  for (const [system, chart, expected] of [['Equal',equal,3],['WholeSign',whole,4],['Placidus',placidus,3]] as const) {
    const moon = chart.planets.find(p => p.id === 'moon')!;
    rows.push(compare({
      id:`GEOM-HOUSE-${system}`, domain:'house', evidence:'INDEPENDENT_GEOMETRY',
      parameter:`2026-10-02T12:00Z Delhi Moon house in ${system}`,
      expected, actual:moon.house, tolerance:0, units:'house number',
      source:'House cusp interval / WholeSign sign-boundary arithmetic'
    }));
    rows.push(compare({
      id:`GEOM-HOUSE-BOUNDARY-${system}`, domain:'house', evidence:'INDEPENDENT_GEOMETRY',
      parameter:`${system} cusp-1 exactly begins house 1`, expected:1,
      actual:getPlanetHouseFromCusps(chart.houses[0].longitude,chart.houses),
      tolerance:0, units:'house number', source:'Half-open cusp interval convention'
    }));
  }

  for (const entry of FIXTURES.panchangCases) {
    const p = calculateDailyPanchang(entry.date, entry.lat, entry.lon, entry.zone);
    const timestamps = p.astronomicalTimestamps;
    if (!timestamps) throw new Error(`${entry.id}: missing astronomical timestamps`);
    const sunrise = timestamps.sunriseMs;
    const end = timestamps.tithiEndMs;
    const getTithi = (ms:number) => {
      const sun = ecliptic(Astronomy.Body.Sun, ms).elon;
      const moon = ecliptic(Astronomy.Body.Moon, ms).elon;
      return Math.floor(normalizeDeg(moon-sun) / 12) + 1;
    };
    const expectedTithi = getTithi(sunrise);
    rows.push(compare({
      id:entry.id, domain:'panchang', evidence:'FORMULA_INVARIANT',
      parameter:`${entry.date} ${entry.zone} sunrise tithi number`, expected:expectedTithi,
      actual:p.tithi.number, tolerance:0, units:'tithi number',
      source:'Published tithi Moon−Sun elongation rule; direct Astronomy Engine geometric evaluation'
    }));
    const before = getTithi(end - 60000);
    const after = getTithi(end + 60000);
    const next = expectedTithi % 30 + 1;
    rows.push(compare({
      id:`${entry.id}-END`, domain:'panchang', evidence:'FORMULA_INVARIANT',
      parameter:`${entry.date} tithi end root bracket (±60 seconds)`, expected:`${expectedTithi}→${next}`,
      actual:`${before}→${after}`, tolerance:0, units:'tithi transition',
      source:'Independent tithi boundary bracket using apparent Moon/Sun positions'
    }));
    const sunriseLocal = new Intl.DateTimeFormat('en-CA',{
      timeZone:entry.zone,year:'numeric',month:'2-digit',day:'2-digit'
    }).format(new Date(sunrise));
    // en-CA format is not identical in all ICU versions: compare date parts.
    const localParts = new Intl.DateTimeFormat('en-US',{
      timeZone:entry.zone,year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(new Date(sunrise));
    const dateMap = Object.fromEntries(localParts.map(v=>[v.type,v.value]));
    const actualDate = `${dateMap.year}-${dateMap.month}-${dateMap.day}`;
    rows.push(compare({
      id:`${entry.id}-LOCAL`,domain:'panchang',evidence:'FORMULA_INVARIANT',
      parameter:`${entry.date} civil day of local sunrise`,expected:entry.date,actual:actualDate,
      tolerance:0,units:'local calendar date',
      source:`IANA ${entry.zone} local date using Intl.DateTimeFormat; en-CA=${sunriseLocal}`
    }));
  }

  for (const entry of FIXTURES.dashaCases) {
    const balance = getVimshottariBalance(entry.longitude);
    rows.push(compare({
      id:entry.id,domain:'dasha',evidence:'FORMULA_INVARIANT',
      parameter:`Moon ${entry.longitude}° Vimshottari birth-balance lord`,
      expected:entry.lord,actual:balance.lord,tolerance:0,units:'planet',
      source:'Vimshottari fixed 120-year lord order; hand-calculated nakshatra'
    }));
    rows.push(compare({
      id:`${entry.id}-YEAR`,domain:'dasha',evidence:'FORMULA_INVARIANT',
      parameter:`Moon ${entry.longitude}° Vimshottari remaining years`,
      expected:entry.remainingYears,actual:balance.remainingYears,tolerance:1e-9,units:'years',
      source:'Nakshatra elapsed/remaining fraction × mahadasha duration'
    }));
  }
  const birthday = new Date('2000-01-01T12:00:00.000Z');
  const maha = calculateVimshottariDasha(40,birthday,2);
  rows.push(compare({
    id:'FORM-DAS-CYCLE',domain:'dasha',evidence:'FORMULA_INVARIANT',
    parameter:'Rohini-start Mahadasha order (Moon, Mars, Rahu)',expected:'Moon,Mars,Rahu',
    actual:maha.slice(0,3).map(d=>d.lord).join(','),tolerance:0,units:'planet order',
    source:'Classical Vimshottari 120-year sequence'
  }));
  rows.push(compare({
    id:'FORM-DAS-DURATION',domain:'dasha',evidence:'FORMULA_INVARIANT',
    parameter:'Full Moon Mahadasha: 10×365.2425 days',expected:10 * 365.2425,
    actual:(maha[0].endDate.getTime() - birthday.getTime()) / 86400000,
    tolerance:1e-9,units:'days',source:'Explicit 365.2425-day year convention'
  }));
  for (const entry of FIXTURES.vargaCases) {
    rows.push(compare({
      id:entry.id,domain:'varga',evidence:'FORMULA_INVARIANT',
      parameter:`D${entry.division} ${entry.longitude}° Rashi (Aries=0)`,
      expected:entry.signIndex,actual:getVargaSignIndex(entry.longitude,entry.division),
      tolerance:0,units:'sign index',
      source:'Hand-calculated Parashari sign assignment for selected division/longitude'
    }));
  }
  rows.push(compare({
    id:'FORM-VAR-ALL16',domain:'varga',evidence:'FORMULA_INVARIANT',
    parameter:'Exactly 16 Parashari Shodashavarga divisions covered',expected:16,
    actual:new Set(FIXTURES.vargaCases.map(c=>c.division).filter(c=>VERIFIED_SHODASHAVARGA_DIVISIONS.includes(c as never))).size,
    tolerance:0,units:'divisions',source:'Sixteen Shodashavarga selection listed in fixture'
  }));

  for (const gap of FIXTURES.knownLimits) {
    rows.push({
      id:gap.id,domain:gap.domain as Phase1ComparisonRow['domain'],evidence:'KNOWN_GAP',
      parameter:gap.issue,expected:'Independent authoritative calibration',actual:'Not available in this audit',
      difference:null,tolerance:null,units:'not applicable',status:'NOT_EXTERNALLY_VERIFIED',source:'Explicit audit limitation'
    });
  }
  return rows;
}

if (process.argv.includes('--write') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const rows = buildPhase1ReferenceMatrix();
  const summary = {
    date:'2026-11-07', checked:rows.filter(r=>r.status!=='NOT_EXTERNALLY_VERIFIED').length,
    pass:rows.filter(r=>r.status==='PASS').length,
    fail:rows.filter(r=>r.status==='FAIL').length,
    notExternallyVerified:rows.filter(r=>r.status==='NOT_EXTERNALLY_VERIFIED').length,
    byDomain:Object.fromEntries(['planet','house','panchang','dasha','varga'].map(domain=>[
      domain,{pass:rows.filter(r=>r.domain===domain&&r.status==='PASS').length,
              fail:rows.filter(r=>r.domain===domain&&r.status==='FAIL').length}
    ]))
  };
  writeFileSync(new URL('./phase1-reference-results.json',import.meta.url), JSON.stringify({summary,rows},null,2)+'\n');
  const columns=['id','domain','evidence','parameter','expected','actual','difference','tolerance','units','status','source'] as const;
  const quoted = (v:unknown)=>`"${String(v??'').replaceAll('"','""')}"`;
  writeFileSync(new URL('./phase1-reference-results.csv',import.meta.url),
    [columns.join(','),...rows.map(row=>columns.map(c=>quoted(row[c])).join(','))].join('\n')+'\n');
  process.stdout.write(JSON.stringify(summary,null,2)+'\n');
  if(summary.fail) process.exitCode=1;
}
