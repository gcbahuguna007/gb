import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import { calculateVedicPlanets, type CalculationOptions } from '../engine/astronomy.ts';
import { assembleAuthoritativePdfPayload } from '../engine/pdfGeneratorEngine.ts';
import { assembleKundli46PageData } from '../engine/kundli46PageEngine.ts';
import { KP_TAB_FIXED_AYANAMSHA } from '../engine/kpEngine.ts';
import { computeOmniEngineSynthesis } from '../engine/omniEngineSynthesis.ts';
import { saveKundliRecord, getSavedKundliById, deleteKundliRecord } from '../engine/kundliStorageEngine.ts';

const city = OFFLINE_CITIES[0];
const birthDate = '1994-03-18';
const birthTime = '07:42';
const instant = localTimeToUtc(birthDate, birthTime, city);

test('phase 2: main Kundli, binary PDF and 46-page preview agree under alternate settings', () => {
  const cases: Array<{
    ayanamsha: 'Lahiri' | 'Raman' | 'KP';
    options: CalculationOptions;
    gender: 'पुरुष' | 'स्त्री';
  }> = [
    { ayanamsha: 'Lahiri', options: { houseSystem: 'WholeSign', nodeMode: 'Mean' }, gender: 'पुरुष' },
    { ayanamsha: 'Raman', options: { houseSystem: 'Equal', nodeMode: 'True' }, gender: 'स्त्री' }
  ];

  for (const { ayanamsha, options, gender } of cases) {
    const main = calculateVedicPlanets(instant, city.latitude, city.longitude, ayanamsha, options);
    const pdf = assembleAuthoritativePdfPayload({
      personName: 'परीक्षण जातक', birthDate, birthTime, city, ayanamsha,
      calculationOptions: options, includeVargas: false, includeShadbala: false,
      includeAshtakavarga: false, includeKP: true, includeJaimini: false,
      includePanchang: false, includeMuhurat: false
    });
    const pages = assembleKundli46PageData({
      personName: 'परीक्षण जातक', gender, birthDate, birthTime, city,
      ayanamsha, calculationOptions: options
    });

    assert.deepEqual(pdf.planets.map(p => p.longitude), main.planets.map(p => p.longitude));
    assert.deepEqual(pages.planets.map(p => p.longitude), main.planets.map(p => p.longitude));
    assert.deepEqual(pdf.birthDetails.houses.map(h => h.longitude), main.houses.map(h => h.longitude));
    assert.equal(pages.ascendant.longitude, main.ascendant.longitude);
    assert.equal(pdf.birthDetails.ascendant.longitude, main.ascendant.longitude);
    assert.equal(pdf.birthDetails.calculationOptions?.houseSystem, options.houseSystem);
    assert.equal(pdf.birthDetails.calculationOptions?.nodeMode, options.nodeMode);
    assert.equal(pages.input.gender, gender);
    assert.equal(pages.panchangVivaran.section1JanmaPanchang.fields.find(f => f.key === 'gender')?.displayValue, gender);
  }
});

test('phase 2: both PDF formats calculate KP from the fixed KP-New chart', () => {
  const fixed = calculateVedicPlanets(instant, city.latitude, city.longitude, KP_TAB_FIXED_AYANAMSHA, {
    houseSystem: 'Placidus', nodeMode: 'Mean'
  });
  const pdf = assembleAuthoritativePdfPayload({
    personName: 'KP परीक्षण', birthDate, birthTime, city, ayanamsha: 'Raman',
    calculationOptions: { houseSystem: 'WholeSign', nodeMode: 'True' },
    includeVargas: false, includeShadbala: false, includeAshtakavarga: false,
    includeJaimini: false, includePanchang: false, includeMuhurat: false
  });
  const pages = assembleKundli46PageData({
    personName: 'KP परीक्षण', birthDate, birthTime, city, ayanamsha: 'Raman',
    calculationOptions: { houseSystem: 'WholeSign', nodeMode: 'True' }
  });

  assert.equal(pdf.kp?.ayanamshaChoice, KP_TAB_FIXED_AYANAMSHA);
  assert.equal(pages.kpAnalysis.ayanamshaChoice, KP_TAB_FIXED_AYANAMSHA);
  assert.equal(pdf.kp?.ayanamshaValue, fixed.ayanamsha);
  assert.equal(pages.kpAnalysis.ayanamshaValue, fixed.ayanamsha);
  assert.deepEqual(pdf.kp?.rawHouses?.map(h => h.longitude), fixed.houses.map(h => h.longitude));
  assert.deepEqual(pages.kpAnalysis.rawHouses?.map(h => h.longitude), fixed.houses.map(h => h.longitude));
});

test('phase 2: Kundli-to-PDF navigation carries birth settings and gender', () => {
  const kundli = fs.readFileSync('src/components/KundliManagerView.tsx', 'utf8');
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const studio = fs.readFileSync('src/components/AdminPDFStudio.tsx', 'utf8');
  assert.match(kundli, /data-testid="kundli-export-current-pdf"/);
  assert.match(kundli, /onOpenPDF\(\{[\s\S]*?gender,[\s\S]*?calculationOptions: \{ houseSystem: houseSystemSetting, nodeMode: nodeTypeSetting \}/);
  assert.match(app, /gender=\{pdfTargetDetails\?\.gender\}/);
  assert.match(app, /calculationOptions=\{pdfTargetDetails\?\.calculationOptions\}/);
  assert.match(studio, /gender,\s*birthDate/);
  assert.doesNotMatch(studio, /grandfatherName: 'Prem Singh'/);
});

test('phase 2: 16-engine synthesis shares natal longitude and node/house settings', () => {
  const options: CalculationOptions = { houseSystem: 'WholeSign', nodeMode: 'True' };
  const direct = calculateVedicPlanets(instant, city.latitude, city.longitude, 'Raman', options);
  const omni = computeOmniEngineSynthesis({
    personName: 'समान जातक', gotra: 'कश्यप', gender: 'Male',
    birthDate, birthTime, targetDate: '2026-11-07', targetTime: '11:00',
    city, ayanamsha: 'Raman', calculationOptions: options
  });
  assert.deepEqual(omni.astronomySummary.planets.map(p => p.longitude), direct.planets.map(p => p.longitude));
  assert.equal(omni.input.calculationOptions?.houseSystem, 'WholeSign');
  assert.equal(omni.input.calculationOptions?.nodeMode, 'True');

  const source = fs.readFileSync('src/components/OmniEngineSynthesisView.tsx', 'utf8');
  assert.match(source, /data-testid="omni-load-active-kundli"/);
  assert.match(source, /data-testid="omni-input-house-system"/);
  assert.match(source, /data-testid="omni-input-node-mode"/);
});

test('phase 2: saved Kundli round-trip preserves gender for PDF and other analyses', () => {
  const saved = saveKundliRecord({
    personName: 'लिंग-संरक्षण परीक्षण', gender: 'स्त्री', birthDate, birthTime,
    city, ayanamsha: 'Raman', calculationSettings: {
      houseSystem: 'Placidus', nodeType: 'True', defaultDivision: 9
    }
  }, { forceCreateNew: true });
  assert.equal(saved.success, true);
  assert.ok(saved.kundli);
  try {
    const reloaded = getSavedKundliById(saved.kundli.id);
    assert.equal(reloaded?.gender, 'स्त्री');
    assert.equal(reloaded?.ayanamsha, 'Raman');
    assert.equal(reloaded?.calculationSettings.houseSystem, 'Placidus');
    assert.equal(reloaded?.calculationSettings.nodeType, 'True');
  } finally {
    deleteKundliRecord(saved.kundli.id);
  }
});
