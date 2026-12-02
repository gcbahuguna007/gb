/**
 * Independent Swiss Ephemeris printed-table comparison (not app production code).
 * Run: node --import tsx validation/swissExtendedReferenceAudit.ts --write
 * Printed ephemeris entries are 00:00 UTC, tropical geocentric; planets and
 * nodes are rounded to whole arcminutes and the Sun to whole arcseconds.
 */
import * as Astronomy from 'astronomy-engine';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateVedicPlanets, getAyanamsha, getLahiriAyanamsha, normalizeDeg, normalizeSignedDeg } from '../src/engine/astronomy.ts';

type ReferenceEntry = { id: string; sign: number; deg: number; min: number; sec?: number };
type ReferenceFixture = {
  sourceURLs: Record<string, string>;
  snapshots: {utc: string; rows: ReferenceEntry[]}[];
  publishedLahiriAyanamsha: {jdTT: number; label:string;deg:number;min:number;sec:number}[];
  ayanamshaSourceURL: string;
  publishedOtherAyanamsha: { jdTT:number;label:string;mode:'Raman'|'KP_Old';expectedDegrees:number }[];
  otherAyanamshaSourceURL: string;
  publishedHighLatitudePlacidus: {
    utc:string; latitude:number; longitude:number;
    cuspTropical: {house:number;deg:number;min:number;sec:number}[];
  };
};
export type SwissExtendedRow = {
  utc: string;
  planet: string;
  expectedTropicalDegrees: number;
  actualTropicalDegrees: number;
  absoluteDifferenceArcminutes: number;
  toleranceArcminutes: number;
  result: 'PASS' | 'FAIL';
  source: string;
};

const fixture = JSON.parse(readFileSync(new URL('./swissExtendedReference.json', import.meta.url), 'utf8')) as ReferenceFixture;

export type SwissSupplementaryRow = {
  id:string; kind:'HISTORIC_LAHIRI_AYANAMSHA'|'HISTORIC_OTHER_AYANAMSHA'|'HIGH_LATITUDE_PLACIDUS';
  expectedDegrees:number; actualDegrees:number;
  differenceArcseconds:number; toleranceArcseconds:number;
  status:'PASS'|'FAIL'; source:string;
};

export function buildSwissSupplementaryMatrix(): SwissSupplementaryRow[] {
  const rows: SwissSupplementaryRow[] = [];
  for (const ref of fixture.publishedLahiriAyanamsha) {
    const expected = ref.deg + ref.min/60 + ref.sec/3600;
    const actual = getLahiriAyanamsha(ref.jdTT);
    const difference = Math.abs(actual-expected)*3600;
    rows.push({id:ref.label,kind:'HISTORIC_LAHIRI_AYANAMSHA',expectedDegrees:expected,actualDegrees:actual,
      differenceArcseconds:Number(difference.toFixed(4)),toleranceArcseconds:2,
      status:difference<=2?'PASS':'FAIL',source:fixture.ayanamshaSourceURL});
  }
  for (const ref of fixture.publishedOtherAyanamsha) {
    const actual=getAyanamsha(ref.jdTT,ref.mode);
    const difference=Math.abs(actual-ref.expectedDegrees)*3600;
    rows.push({id:ref.label,kind:'HISTORIC_OTHER_AYANAMSHA',expectedDegrees:ref.expectedDegrees,
      actualDegrees:actual,differenceArcseconds:Number(difference.toFixed(4)),toleranceArcseconds:1,
      status:difference<=1?'PASS':'FAIL',source:fixture.otherAyanamshaSourceURL});
  }
  const ref = fixture.publishedHighLatitudePlacidus;
  const date = new Date(ref.utc);
  const chart = calculateVedicPlanets(date, ref.latitude, ref.longitude, 'Lahiri', {houseSystem:'Placidus'});
  if (chart.houseSystem !== 'Placidus') throw new Error('Polar-circle benchmark incorrectly fell back');
  const nutation = Astronomy.e_tilt(new Astronomy.AstroTime(date)).dpsi/3600;
  for (const cusp of ref.cuspTropical) {
    const expected = cusp.deg + cusp.min/60 + cusp.sec/3600;
    const actual = normalizeDeg(chart.houses[cusp.house-1].longitude + chart.ayanamsha + nutation);
    const difference = Math.abs(normalizeSignedDeg(actual-expected))*3600;
    rows.push({id:`${ref.utc} lat=${ref.latitude} H${cusp.house}`,kind:'HIGH_LATITUDE_PLACIDUS',
      expectedDegrees:expected,actualDegrees:actual,
      differenceArcseconds:Number(difference.toFixed(4)),toleranceArcseconds:6,
      status:difference<=6?'PASS':'FAIL',source:fixture.ayanamshaSourceURL});
  }
  return rows;
}

export function buildSwissExtendedReferenceMatrix(): SwissExtendedRow[] {
  const rows: SwissExtendedRow[] = [];
  for (const snapshot of fixture.snapshots) {
    const date = new Date(snapshot.utc);
    const meanChart = calculateVedicPlanets(date, 23.1765, 75.7885, 'Lahiri', {
      nodeMode: 'Mean', houseSystem: 'WholeSign'
    });
    const trueChart = calculateVedicPlanets(date, 23.1765, 75.7885, 'Lahiri', {
      nodeMode: 'True', houseSystem: 'WholeSign'
    });
    const nutation = Astronomy.e_tilt(new Astronomy.AstroTime(date)).dpsi / 3600;
    for (const entry of snapshot.rows) {
      const isMean = entry.id === 'rahuMean';
      const target = entry.id.startsWith('rahu') ? 'rahu' : entry.id;
      const chart = isMean ? meanChart : trueChart;
      const planet = chart.planets.find(p => p.id === target);
      if (!planet) throw new Error(`Planet ${target} missing at ${snapshot.utc}`);
      const tropical = normalizeDeg(planet.longitude + chart.ayanamsha + (isMean ? 0 : nutation));
      const expected = entry.sign * 30 + entry.deg + entry.min / 60 + (entry.sec ?? 0) / 3600;
      const deltaMinutes = Math.abs(normalizeSignedDeg(tropical - expected)) * 60;
      const tolerance = 1.5;
      rows.push({
        utc: snapshot.utc, planet: entry.id,
        expectedTropicalDegrees: Number(expected.toFixed(8)),
        actualTropicalDegrees: Number(tropical.toFixed(8)),
        absoluteDifferenceArcminutes: Number(deltaMinutes.toFixed(5)),
        toleranceArcminutes: tolerance,
        result: deltaMinutes <= tolerance ? 'PASS' : 'FAIL',
        source: fixture.sourceURLs[snapshot.utc.slice(0, 4)]
      });
    }
  }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL(`file://${process.argv[1]}`))) {
  const rows = buildSwissExtendedReferenceMatrix();
  const passes = rows.filter(r => r.result === 'PASS').length;
  const supplementary = buildSwissSupplementaryMatrix();
  const worst = [...rows].sort((a,b) => b.absoluteDifferenceArcminutes-a.absoluteDifferenceArcminutes)[0];
  const report = { total: rows.length, passed: passes, failed: rows.length-passes, maxArcminuteDifference: worst,
    supplementary: {
      total:supplementary.length, passed:supplementary.filter(r=>r.status==='PASS').length,
      failed:supplementary.filter(r=>r.status==='FAIL').length,rows:supplementary
    }, rows };
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('./swissExtendedReferenceResults.json', import.meta.url), JSON.stringify(report,null,2)+'\n');
  }
  process.stdout.write(`Swiss published tropical entries: ${passes}/${rows.length} passed; largest Δ=${worst.absoluteDifferenceArcminutes}′ (${worst.utc} ${worst.planet})\n`);
  process.stdout.write(`Swiss historical Lahiri / extreme Placidus: ${supplementary.filter(r=>r.status==='PASS').length}/${supplementary.length} within strict tolerances; nonmatching entries retained in report\n`);
  if (passes !== rows.length) process.exitCode = 1;
}
