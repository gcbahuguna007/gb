/** Phase 209–215 regression: offline astrology, live Panchang, Sankalp and Android UI. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { calculateVedicPlanets, calculateDailyPanchang } from '../engine/astronomy.ts';
import { calculateAllVerifiedVargas } from '../engine/vargaEngine.ts';
import { calculateVimshottariDasha, calculateYoginiDasha } from '../engine/dashaEngine.ts';
import { auditKundliStructuralGeometry } from '../engine/kundliStructuralAuditPhase209.ts';
import { generateVedicSankalp, inspectSankalpPanchangCompleteness } from '../engine/sankalpEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { BRAND_WATERMARK_LOGO_URL, DEFAULT_BRAND_WATERMARK_SETTINGS } from '../engine/brandWatermark.ts';
import { shouldEnablePwaUpdates } from '../engine/nativeOfflineCleanup.ts';

const source = (file: string) => readFileSync(file, 'utf8');
const date = new Date('2026-11-11T07:30:00.000Z');
const city = OFFLINE_CITIES.find(place => place.country === 'India')!;

test('Phase209: all supported D1 house systems satisfy structural self-consistency', () => {
  for (const system of ['Equal', 'WholeSign', 'Sripati', 'Porphyry', 'Placidus'] as const) {
    const chart = calculateVedicPlanets(date, 28.6139, 77.209, 'Lahiri', { houseSystem: system });
    assert.deepEqual(auditKundliStructuralGeometry(chart), [], `${system}: inconsistent chart`);
    assert.equal(chart.planets.length, 9);
  }
});

test('Phase209: malformed longitude, mismatched sign, missing house and non-opposite nodes are flagged', () => {
  const chart = calculateVedicPlanets(date, 28.6139, 77.209);
  const corrupted = {
    ...chart,
    houses: chart.houses.slice(1),
    planets: chart.planets.map(planet => planet.id === 'rahu'
      ? { ...planet, longitude: 1, signIndex: 7, degreeInSign: Number.NaN }
      : planet)
  };
  const problems = auditKundliStructuralGeometry(corrupted);
  assert.ok(problems.some(row => row.includes('12 अलग-अलग भाव')));
  assert.ok(problems.some(row => row.includes('राशि और वास्तविक अंश')));
  assert.ok(problems.some(row => row.includes('राहु–केतु')));
  assert.ok(problems.some(row => row.includes('राशि-अंश और देशान्तर')));
});

test('Phase209: all 16 certified Varga charts preserve 9 planets and 12 houses without rewriting natal input', () => {
  const chart = calculateVedicPlanets(date, 28.6139, 77.209);
  const natalSnapshot = chart.planets.map(planet => planet.longitude);
  const allVargas = Object.values(calculateAllVerifiedVargas(chart.planets, chart.ascendant));
  assert.equal(allVargas.length, 16);
  for (const varga of allVargas) {
    assert.equal(varga.planets.length, 9, varga.varga.code);
    assert.equal(varga.houses.length, 12, varga.varga.code);
    assert.equal(varga.isVerified, true, varga.varga.code);
    for (const planet of varga.planets) {
      assert.ok(Number.isFinite(planet.longitude));
      assert.equal(planet.signIndex, Math.floor(planet.longitude / 30), varga.varga.code);
      assert.ok(planet.house >= 1 && planet.house <= 12, varga.varga.code);
    }
  }
  assert.deepEqual(chart.planets.map(planet => planet.longitude), natalSnapshot);
});

test('Phase209: Vimshottari and Yogini root periods are ordered and cover birth instant', () => {
  const chart = calculateVedicPlanets(date, 28.6139, 77.209);
  const moonLongitude = chart.planets.find(planet => planet.id === 'moon')!.longitude;
  for (const series of [calculateVimshottariDasha(moonLongitude, date, 1), calculateYoginiDasha(moonLongitude, date, 1, 1)]) {
    assert.ok(series.length > 0);
    assert.ok(series[0].startDate.getTime() <= date.getTime());
    assert.ok(series[0].endDate.getTime() > date.getTime());
    for (let index = 0; index < series.length; index += 1) {
      const period = series[index];
      assert.ok(period.endDate.getTime() > period.startDate.getTime());
      if (index > 0) assert.ok(period.startDate.getTime() >= series[index - 1].endDate.getTime());
    }
  }
});

test('Phase209: offline transit calculation uses the requested moment, not the natal timestamp', () => {
  const future = new Date('2027-02-11T07:30:00.000Z');
  const natal = calculateVedicPlanets(date, 28.6139, 77.209);
  const transit = calculateVedicPlanets(future, 28.6139, 77.209);
  assert.deepEqual(auditKundliStructuralGeometry(transit), []);
  assert.notEqual(transit.planets.find(planet => planet.id === 'moon')!.longitude,
    natal.planets.find(planet => planet.id === 'moon')!.longitude);
  assert.equal(transit.calculationDate.getTime(), future.getTime());
});

test('Phase210: Panchang calendar and Sankalp refresh after app resume, BFCache restore and timer', () => {
  for (const file of ['src/components/DailyPanchangView.tsx', 'src/components/SankalpViewer.tsx']) {
    const code = source(file);
    assert.match(code, /window\.addEventListener\('pageshow', /);
    assert.match(code, /window\.removeEventListener\('pageshow', /);
    assert.match(code, /visibilitychange/);
    assert.match(code, /setInterval\(/);
  }
});

test('Phase211: Sankalp explicitly identifies India but does not falsely identify foreign places as India', () => {
  const panchang = calculateDailyPanchang(date, city.latitude, city.longitude, city.timezone, city.timezoneId);
  const common = {
    name: 'गीता', gotra: 'अमुक', locationCity: 'लंदन', locationStateOrCountry: 'इंग्लैंड',
    ritualPurpose: 'Vrat Sankalp', date
  };
  const abroad = generateVedicSankalp({ ...common, locationCountry: 'United Kingdom' }, panchang);
  assert.match(abroad.sanskritMantra, /United Kingdom देशे/);
  assert.doesNotMatch(abroad.sanskritMantra, /भारतवर्षे/);
  assert.doesNotMatch(abroad.sanskritMantra, /शर्मा\/वर्मा\/गुप्तोऽहं/);
  const home = generateVedicSankalp({ ...common, locationCity: 'उज्जैन', locationCountry: 'India' }, panchang);
  assert.match(home.sanskritMantra, /भारतवर्षे/);
});

test('Phase211: absent gotra does not invent Kashyap and missing Panchang elements are detected', () => {
  const panchang = calculateDailyPanchang(date, city.latitude, city.longitude, city.timezone, city.timezoneId);
  assert.deepEqual(inspectSankalpPanchangCompleteness(panchang), []);
  const mantra = generateVedicSankalp({
    name: 'अमुक', gotra: '', locationCity: 'उज्जैन', locationStateOrCountry: 'मध्य प्रदेश',
    locationCountry: 'India', ritualPurpose: 'Vrat Sankalp', date
  }, panchang).sanskritMantra;
  assert.match(mantra, /अमुक गोत्रे/);
  const corrupted = { ...panchang, yoga: { ...panchang.yoga, hindiName: '', name: '' } };
  assert.ok(inspectSankalpPanchangCompleteness(corrupted).includes('योग'));
  const ui = source('src/components/SankalpViewer.tsx');
  assert.match(ui, /missingPanchangAngas\.length > 0/);
  assert.match(ui, /!calculationError/);
});

test('Phase211: Muhurat evidence differentiates partial verse verification from independent certification', () => {
  const muh = source('src/engine/muhuratEngine.ts');
  assert.match(muh, /VERSE_LEVEL_PARTIAL/);
  assert.match(muh, /पूर्ण शास्त्रीय प्रमाणन नहीं/);
  assert.match(muh, /स्वतंत्र रूप से प्रमाणित निर्णायक मुहूर्त नहीं/);
  assert.ok(existsSync('src/components/ShubhMuhuratViewer.tsx'));
});

test('Phase212: source-granularity and ACTIVE readiness remain separate in Sutra dashboard', () => {
  const ui = source('src/components/SutraSourceCompletenessPhase143.tsx');
  assert.match(ui, /report\.total/);
  assert.match(ui, /report\.counts\.ACTIVE/);
  assert.match(ui, /केवल पुस्तक में मिल जाना, ऐप में तैयार गणना होने के समान नहीं है/);
});

test('Phase213: mobile homepage refreshes location-specific summary when midnight or app resume occurs', () => {
  const ui = source('src/components/HomePageHub.tsx');
  assert.match(ui, /getTodayDateString\(defaultLocation\.timezoneId, defaultLocation\.timezone\)/);
  assert.match(ui, /window\.addEventListener\('focus', refresh\)/);
  assert.match(ui, /window\.addEventListener\('pageshow', refresh\)/);
  assert.match(ui, /window\.removeEventListener\('pageshow', refresh\)/);
  assert.match(ui, /grid-cols-2/);
});

test('Phase214: watermark reuses local original logo with limited opacity and pointer-safe layers', () => {
  assert.match(BRAND_WATERMARK_LOGO_URL, /^\//);
  assert.ok(existsSync(`public${BRAND_WATERMARK_LOGO_URL}`), `Missing offline logo: ${BRAND_WATERMARK_LOGO_URL}`);
  assert.equal(DEFAULT_BRAND_WATERMARK_SETTINGS.pageOpacity, 0.10);
  assert.equal(DEFAULT_BRAND_WATERMARK_SETTINGS.kundliOpacity, 0.07);
  const chart = source('src/components/SvgBrandWatermark.tsx');
  assert.match(chart, /pointerEvents="none"/);
  assert.match(chart, /preserveAspectRatio="xMidYMid meet"/);
  const screen = source('src/components/GlobalAppWatermark.tsx');
  assert.match(screen, /pointer-events-none/);
  assert.equal(source('src/App.tsx').match(/<GlobalAppWatermark\s*\/>/g)?.length, 1);
  for (const file of ['src/components/KundliChart.tsx', 'src/components/Kundli46SvgCharts.tsx']) {
    assert.match(source(file), /<SvgBrandWatermark /);
  }
});

test('Phase215: packaged Android cannot enter web-only update loop and release version advances', () => {
  assert.equal(shouldEnablePwaUpdates(true, true, true), false);
  assert.equal(shouldEnablePwaUpdates(false, true, true), true);
  const screen = source('src/components/OfflineUpdateNotice.tsx');
  assert.match(screen, /if \(isPackagedApp\)/);
  const gradle = source('android/app/build.gradle');
  assert.ok(Number(gradle.match(/versionCode\s+(\d+)/)?.[1]) >= 27);
  assert.match(gradle, /versionName "1\.(?:2[6-9]|[3-9]\d)\.0"/);
});
