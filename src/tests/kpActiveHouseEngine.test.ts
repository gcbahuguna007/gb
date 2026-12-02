import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateVedicPlanets, getKPNewAyanamsha, getKPOldAyanamsha } from '../engine/astronomy.ts';
import {
  calculateKPSystem,
  calculateKPActiveHouses,
  calculateKPTabFixedAnalysis,
  calculateKPGocharAnalysis,
  resolveActiveVimshottariDashaChain,
  getKPNewAyanamshaValue,
  getKPOldAyanamshaValue,
  KP_TAB_FIXED_AYANAMSHA,
  KP_HOUSE_METADATA_HINDI
} from '../engine/kpEngine.ts';
import { buildKpChartData } from '../utils/kundliSectionChartsUtils.ts';

const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
const chartSource = fs.readFileSync(chartPath, 'utf8');

const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

test('1. KP Active House Engine: Independent 0-100% activation scores for all 12 Placidus houses using A/B/C/D Significators, Star/Sub Lord & 4-level Dasha chain', () => {
  const birthDate = new Date('1990-05-15T04:00:00Z');
  const lat = 28.6139;
  const lon = 77.2090;

  const kpChart = calculateVedicPlanets(birthDate, lat, lon, 'KP_New', { houseSystem: 'Placidus' });
  const kpAnalysis = calculateKPSystem(kpChart.planets, kpChart.houses, 'KP_New', kpChart.ayanamsha, {
    date: birthDate,
    latitude: lat,
    longitude: lon,
    timezoneOffsetHours: 5.5
  });

  const moon = kpChart.planets.find(p => p.id === 'moon')!;
  const targetDate = new Date('2026-10-27T06:00:00Z');
  const dashaChain = resolveActiveVimshottariDashaChain(moon.longitude, birthDate, targetDate);

  // Verify 4-level Dasha chain weights (40% + 30% + 20% + 10% = 100%)
  assert.equal(dashaChain.mahadasha.weightPercent, 40);
  assert.equal(dashaChain.antardasha.weightPercent, 30);
  assert.equal(dashaChain.pratyantardasha.weightPercent, 20);
  assert.equal(dashaChain.sookshma.weightPercent, 10);

  const activeHousesResult = calculateKPActiveHouses(kpAnalysis, dashaChain);
  assert.equal(activeHousesResult.houses.length, 12, 'Must calculate activation for all 12 houses');

  let sumOfAll12 = 0;
  for (let h = 1; h <= 12; h++) {
    const item = activeHousesResult.byHouseNumber[h];
    assert.ok(item, `House ${h} must be present in byHouseNumber`);
    assert.equal(item.houseNumber, h);
    assert.ok(
      item.activationPercent >= 0 && item.activationPercent <= 100,
      `House ${h} activationPercent (${item.activationPercent}) must be within 0..100`
    );
    assert.equal(
      item.badgeLabelHindi,
      `${KP_HOUSE_METADATA_HINDI[h].ordinal} — ${item.activationPercent}%`,
      'Badge label must match format like "10वाँ भाव — 85%"'
    );
    assert.equal(item.dashaContributions.length, 4, 'Must include MD, AD, PD, and SD contributions');
    assert.ok(item.fullReasonHindi.length > 25, 'Must provide complete Hindi explanation');
    assert.ok(item.analyticalNoteHindi.includes('विश्लेषणात्मक सक्रियता स्कोर'), 'Must include analytical score note');

    // Structural KP measures remain; predictive Bhava Siddhi sutras are gone.
    assert.equal('sutras40' in item, false);
    assert.equal('bhavaSiddhiReport' in item, false);

    // Verify color tier boundaries (threshold: >50% high, 30-50% medium, <30% low)
    if (item.activationPercent > 50) {
      assert.equal(item.level, 'high');
      assert.equal(item.levelLabelHindi, 'अधिक सक्रिय');
      assert.equal(item.colorHex.bg, '#DCFCE7'); // Green
    } else if (item.activationPercent >= 30) {
      assert.equal(item.level, 'medium');
      assert.equal(item.levelLabelHindi, 'मध्यम सक्रिय');
      assert.equal(item.colorHex.bg, '#FEF3C7'); // Yellow
    } else {
      assert.equal(item.level, 'low');
      assert.equal(item.levelLabelHindi, 'कम सक्रिय');
      assert.equal(item.colorHex.bg, '#F1F5F9'); // Light Gray
    }

    sumOfAll12 += item.activationPercent;
  }

  // Verify independent score semantics: sum of all 12 houses is NOT forced to 100%
  assert.notEqual(
    sumOfAll12,
    100,
    'Each house is evaluated independently on 0-100%; sum of 12 houses does not need to equal 100'
  );
});

test('2. Automatic Recalculation: Changing evaluation date, Dasha lords, or Kundli birth details updates house activation percentages', () => {
  const birthDate1 = new Date('1990-05-15T04:00:00Z');
  const kpChart1 = calculateVedicPlanets(birthDate1, 28.6139, 77.2090, 'KP_New', { houseSystem: 'Placidus' });
  const kp1 = calculateKPSystem(kpChart1.planets, kpChart1.houses, 'KP_New', kpChart1.ayanamsha);
  const moon1 = kpChart1.planets.find(p => p.id === 'moon')!;

  const chainDateA = resolveActiveVimshottariDashaChain(moon1.longitude, birthDate1, new Date('2020-01-15T00:00:00Z'));
  const chainDateB = resolveActiveVimshottariDashaChain(moon1.longitude, birthDate1, new Date('2032-06-15T00:00:00Z'));

  const resDateA = calculateKPActiveHouses(kp1, chainDateA);
  const resDateB = calculateKPActiveHouses(kp1, chainDateB);

  const scoresA = resDateA.houses.map(h => h.activationPercent).join(',');
  const scoresB = resDateB.houses.map(h => h.activationPercent).join(',');
  assert.notEqual(scoresB, scoresA, 'Changing target date / active Dasha must update house activation percentages');

  // Changing birth Kundli must also produce updated KP house activations
  const birthDate2 = new Date('1995-11-22T14:20:00Z');
  const kpChart2 = calculateVedicPlanets(birthDate2, 19.0760, 72.8777, 'KP_New', { houseSystem: 'Placidus' });
  const kp2 = calculateKPSystem(kpChart2.planets, kpChart2.houses, 'KP_New', kpChart2.ayanamsha);
  const moon2 = kpChart2.planets.find(p => p.id === 'moon')!;
  const chain2 = resolveActiveVimshottariDashaChain(moon2.longitude, birthDate2, new Date('2026-10-27T00:00:00Z'));
  const resChart2 = calculateKPActiveHouses(kp2, chain2);

  const scoresChart2 = resChart2.houses.map(h => h.activationPercent).join(',');
  assert.notEqual(scoresA, scoresChart2, 'Changing Kundli birth details must update house activation percentages');
});

test('3. Strict Separation of House vs Rashi in KundliChart & UI Integration (Show/Hide Setting, Color Coding, and House Click Modal)', () => {
  // Verify KundliChart indexes houseActivations strictly by house number `h` (1..12), never by signIndex `sIdx`
  assert.ok(
    chartSource.includes('const houseAct = overlayVisibility.showHouseActivation && showHouseActivation && houseActivations ? houseActivations[h] : undefined;'),
    'KundliChart must index houseActivations strictly by house number h (1..12), never by Rashi signIndex (sIdx)'
  );
  assert.equal(
    chartSource.includes('houseActivations[sIdx]'),
    false,
    'KundliChart must NEVER index houseActivations by Rashi signIndex'
  );
  assert.ok(
    chartSource.includes('data-testid={`kundli-house-kp-badge-${h}`}'),
    'KundliChart must render compact KP activation percentage badge inside each house 1..12'
  );

  // Verify Lagna Kundli chart view is completely uncluttered without extra banners or text above chart
  assert.ok(
    !kundliViewSource.includes('data-testid="lagna-high-active-houses-strip"') &&
      !kundliViewSource.includes('data-testid="toggle-house-activation-pct"') &&
      !kundliViewSource.includes('data-testid="lagna-kp-color-legend"'),
    'Lagna Kundli must not render extra text, buttons, or strips above the chart'
  );

  // Verify House Click Detail Modal shows structural KP calculations, not predicted verdicts.
  assert.ok(
    kundliViewSource.includes('data-testid="kp-house-activation-detail-modal"') &&
      kundliViewSource.includes('data-testid="kp-modal-dasha-contributions"') &&
      kundliViewSource.includes('data-testid="kp-modal-full-reason"') &&
      !kundliViewSource.includes('data-testid="kp-modal-40-sutras-section"'),
    'House detail must show numerical KP evidence without Bhava Siddhi predicted verdicts'
  );

  // Verify KP Active House analysis & toggle are removed from the KP tab while kept on the Lagna chart tab
  assert.ok(
    !kundliViewSource.includes('data-testid="kp-active-houses-engine-panel"') &&
      !kundliViewSource.includes('data-testid="kp-tab-toggle-house-activation-pct"') &&
      kundliViewSource.includes("activeChartTab === 'lagna' && showHouseActivationPercent"),
    'KP Active House % overlay must be removed from KP tab while remaining active on Lagna tab'
  );
});

test('4. KP New Ayanamsha vs KP Old Ayanamsha: Verified reference values and strict non-mixing', () => {
  assert.equal(KP_TAB_FIXED_AYANAMSHA, 'KP_New', 'KP Tab fixed Ayanamsha constant must be KP_New');

  const jdJ2000 = 2451545.0;
  const kpNewJ2000 = getKPNewAyanamsha(jdJ2000);
  const kpOldJ2000 = getKPOldAyanamsha(jdJ2000);

  // Swiss 2.10.03 SEFLG_NONUT mean modes: KP New is VP291, not the old
  // project's offset convention (which differed from Swiss by ~44.4").
  assert.ok(Math.abs(kpNewJ2000 - 23.78036498) < 0.01/3600,
    'KP New J2000 must match Swiss SIDM_KRISHNAMURTI_VP291 within 0.01 arcsecond');
  assert.ok(Math.abs(kpOldJ2000 - 23.76024004) < 0.01/3600,
    'KP Old J2000 must match Swiss SIDM_KRISHNAMURTI within 0.01 arcsecond');
  assert.notEqual(kpNewJ2000, kpOldJ2000, 'KP New and KP Old Ayanamsha must never be mixed');

  const testDate = new Date('2026-10-27T06:00:00Z');
  assert.notEqual(
    getKPNewAyanamshaValue(testDate),
    getKPOldAyanamshaValue(testDate),
    'getKPNewAyanamshaValue and getKPOldAyanamshaValue must produce distinct KP New vs KP Old values'
  );
});

test('5. Master KP Tab Engine (calculateKPTabFixedAnalysis): Exclusively uses KP New Ayanamsha for calculation-only KP and Gochar', () => {
  const birthDate = new Date('1990-05-15T04:00:00Z');
  const evalDate = new Date('2026-10-27T06:00:00Z');
  const lat = 28.6139;
  const lon = 77.2090;

  const bundle = calculateKPTabFixedAnalysis(
    birthDate,
    evalDate,
    lat,
    lon,
    {
      timezoneOffsetHours: 5.5,
      timezoneId: 'Asia/Kolkata'
    }
  );

  // 1. Strictly KP_New internally
  assert.equal(bundle.kp.ayanamshaChoice, 'KP_New');
  const directKpNewChart = calculateVedicPlanets(birthDate, lat, lon, 'KP_New', { houseSystem: 'Placidus' });
  assert.equal(bundle.kp.ayanamshaValue, directKpNewChart.ayanamsha);

  // 2. Verify planets, cusps, Nakshatras, Star/Sub/Sub-Sub Lords match KP_New exactly (and differ from Lahiri/Raman)
  const ramanChart = calculateVedicPlanets(birthDate, lat, lon, 'Raman');
  assert.notEqual(
    bundle.kp.planets[0].longitude,
    ramanChart.planets[0].longitude,
    'KP Tab planets must use KP_New, never Raman or Lahiri'
  );
  assert.equal(bundle.kp.planets.length, 9);
  assert.equal(bundle.kp.cusps.length, 12);
  for (const p of bundle.kp.planets) {
    assert.ok(p.starName && p.starLord && p.subLord && p.subSubLord, 'Every planet must have Nakshatra, Star, Sub, and Sub-Sub Lord');
  }

  // 3. Verify buildKpChartData uses kp.rawPlanets (KP_New) even if passed non-KP Raman planets as fallback
  const builtChalit = buildKpChartData(bundle.kp, ramanChart.ascendant, ramanChart.planets, 'chalit');
  const builtRashi = buildKpChartData(bundle.kp, ramanChart.ascendant, ramanChart.planets, 'rashi');
  assert.equal(
    builtChalit.planets[0].longitude,
    directKpNewChart.planets[0].longitude,
    'buildKpChartData chalit mode must use KP_New rawPlanets, ignoring external non-KP planets'
  );
  assert.equal(
    builtRashi.planets[0].longitude,
    directKpNewChart.planets[0].longitude,
    'buildKpChartData rashi mode must use KP_New rawPlanets, ignoring external non-KP planets'
  );

  // 4. Verify KP Dashas use KP_New Moon longitude
  const kpNewMoon = directKpNewChart.planets.find(p => p.id === 'moon')!;
  assert.equal(bundle.kpMoonLongitude, kpNewMoon.longitude);
  assert.ok(bundle.kpDashas.length === 9, 'KP Vimshottari Dashas must be computed from KP_New Moon');

  // 5. Verify KP Gochar uses KP_New
  assert.equal(bundle.kpGochar.planets.length, 9, 'KP Gochar must include all 9 transit planets under KP_New');
  const directGochar = calculateKPGocharAnalysis(evalDate, lat, lon, bundle.kp);
  assert.equal(bundle.kpGochar.planets[1].longitude, directGochar.planets[1].longitude);

  // 6. Verify all 12 houses have numeric KP activity and no interpretive 40-sutra report
  for (let h = 1; h <= 12; h++) {
    const hItem = bundle.kpActiveHouses.byHouseNumber[h];
    assert.ok(hItem.activationPercent >= 0 && hItem.activationPercent <= 100);
    assert.equal('sutras40' in hItem, false);
  }
});

test('6. Hidden Ayanamsha Setting in KP Tab & Popup + Independence of Non-KP Tabs', () => {
  // 1. Verify kpFixedBirthCacheKey is locked to KP_TAB_FIXED_AYANAMSHA and does not depend on user `ayanamsha`
  assert.ok(
    kundliViewSource.includes('ayanamsha: KP_TAB_FIXED_AYANAMSHA') &&
      kundliViewSource.includes('[birthDate, birthTime, selectedCity]'),
    'kpFixedBirthCacheKey must be permanently fixed to KP_TAB_FIXED_AYANAMSHA and independent of user ayanamsha state'
  );

  // 2. Verify non-KP chartData still uses user `ayanamsha` independently
  assert.ok(
    kundliViewSource.includes('calculateVedicPlanets(parsedDate, selectedCity.latitude, selectedCity.longitude, ayanamsha, { houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting })'),
    'Non-KP tabs must remain independent and continue using user ayanamsha setting'
  );

  // 3. Extract the KP Tab JSX block and House Click Modal JSX block and verify NO Ayanamsha label, name, or dropdown is shown
  const kpTabStart = kundliViewSource.indexOf('{/* TAB 9: KP System */}');
  const kpTabEnd = kundliViewSource.indexOf('{/* TAB 10: Special Lagnas */}');
  assert.ok(kpTabStart > 0 && kpTabEnd > kpTabStart, 'Must locate KP Tab section in KundliManagerView.tsx');
  const kpTabJsx = kundliViewSource.slice(kpTabStart, kpTabEnd);

  assert.equal(
    kpTabJsx.includes('अयनांश'),
    false,
    'KP Tab UI must NOT display the word "अयनांश" or any Ayanamsha setting/value'
  );
  assert.equal(
    kpTabJsx.includes('KP New') || kpTabJsx.includes('KP_New') || kpTabJsx.includes('formattedKPAyanamsha'),
    false,
    'KP Tab UI must NOT display "KP New" or any Ayanamsha value badge'
  );

  const modalStart = kundliViewSource.indexOf('data-testid="kp-house-activation-detail-modal"');
  const modalEnd = kundliViewSource.indexOf('{/* LEVEL 2 — MAIN KUNDLI CATEGORIES BAR');
  assert.ok(modalStart > 0 && modalEnd > modalStart, 'Must locate House Click Modal in KundliManagerView.tsx');
  const modalJsx = kundliViewSource.slice(modalStart, modalEnd);

  assert.equal(
    modalJsx.includes('अयनांश') || modalJsx.includes('KP New') || modalJsx.includes('KP_New'),
    false,
    'House Click KP Popup must NOT display any Ayanamsha selection or label'
  );
});

test('7. KP Bhava Siddhi predictive verdicts are retired while chart calculations are retained', () => {
  const birthDate = new Date('1985-08-15T01:00:00Z');
  const evalDate = new Date('2026-10-27T06:00:00Z');
  const bundle = calculateKPTabFixedAnalysis(birthDate, evalDate, 28.6139, 77.209, {
    timezoneOffsetHours: 5.5,
    timezoneId: 'Asia/Kolkata'
  });
  for (let h = 1; h <= 12; h++) {
    const item = bundle.kpActiveHouses.byHouseNumber[h];
    assert.ok(item, `KP House ${h} should still exist`);
    assert.ok(item.activationPercent >= 0 && item.activationPercent <= 100);
    assert.equal(item.dashaContributions.length, 4);
    assert.equal('bhavaSiddhiReport' in item, false);
    assert.equal('sutras40' in item, false);
    assert.equal('gocharSupportPercent' in item, false);
  }
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/engine/bhavaSiddhiEngine.ts')), false);
  assert.equal(kundliViewSource.includes('kp-modal-40-sutras-section'), false);
});


