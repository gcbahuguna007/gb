import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { calculateKPSystem, calculateKPHorary } from '../engine/kpEngine.ts';
import { calculateCompleteVarshaphal } from '../engine/varshphalEngine.ts';
import { TEN_METHOD_FORMULAS } from '../engine/tenMethodFormulaEngine.ts';

const root = process.cwd();
const source = (file: string) => fs.readFileSync(path.resolve(root, file), 'utf8');

test('Automatic phaladesh rule engines and their public screens are absent', () => {
  const removedFiles = [
    'src/engine/categoryFormulaEngine.ts',
    'src/engine/universalJyotishEngine.ts',
    'src/engine/universalAstrologyRules.ts',
    'src/engine/integratedLifePredictionEngine.ts',
    'src/engine/lifePredictionLiveBridge.ts',
    'src/engine/integratedPersonalityEngine.ts',
    'src/engine/bhavaSiddhiEngine.ts',
    'src/components/CategoryFormulaManagerView.tsx',
    'src/components/UniversalJyotishEngineView.tsx',
    'src/components/TenMethodFormulaView.tsx',
  ];
  for (const file of removedFiles) {
    assert.equal(fs.existsSync(path.resolve(root, file)), false, `${file} must stay removed`);
  }
  const app = source('src/App.tsx');
  const kundli = source('src/components/KundliManagerView.tsx');
  const home = source('src/components/HomePageHub.tsx');
  assert.equal(app.includes("currentScreen === 'category-formula'"), false);
  assert.equal(app.includes("currentScreen === 'universal-jyotish'"), false);
  assert.equal(kundli.includes("activeTab === 'Phalit'"), false);
  assert.equal(home.includes("onSelectModule('category-formula')"), false);
});

test('KP calculations remain, but horary and natal outputs contain no event verdicts', () => {
  const instant = new Date('2026-11-07T08:30:00Z');
  const chart = calculateVedicPlanets(instant, 28.6139, 77.2090, 'Lahiri');
  const kp = calculateKPSystem(chart.planets, chart.houses, 'KP');
  const horary = calculateKPHorary(45, instant, 28.6139, 77.2090);
  assert.equal(kp.cusps.length, 12);
  assert.equal(horary.cusps.length, 12);
  assert.equal(horary.significators.length, 9);
  assert.equal('eventEvaluations' in kp, false);
  assert.equal('eventEvaluation' in horary, false);
  assert.equal('judgment' in horary, false);
  assert.equal(source('src/components/PrashnaViewer.tsx').includes('horary.judgment'), false);
});

test('Annual chart keeps Tajika and Mudda calculations without a phaladesh output', () => {
  const instant = new Date('1995-11-22T13:15:00Z');
  const chart = calculateVedicPlanets(instant, 28.6139, 77.2090, 'Lahiri');
  const annual = calculateCompleteVarshaphal(
    chart.planets, chart.ascendant, instant, 2026, 28.6139, 77.2090
  );
  assert.equal(annual.muddaDasha.length, 9);
  assert.equal('predictions' in annual, false);
  assert.ok(annual.muddaDasha.every(p => p.placementSummaryHindi.includes('भाव ')));
  assert.ok(annual.muddaDasha.every(p => !('effectSummaryHindi' in p)));
});

test('PDF preview only allows calculation pages; manual client-authored text is preserved', () => {
  const pdfStudio = source('src/components/AdminPDFStudio.tsx');
  const renderer = source('src/components/Kundli46PageDocument.tsx');
  const report = source('src/engine/pdfGeneratorEngine.ts');
  assert.ok(pdfStudio.includes('Array.from({ length: 18 }'));
  assert.equal(renderer.includes('pageNumber === 19'), false);
  assert.equal(renderer.includes('pageNumber >= 30'), false);
  assert.equal(report.includes('personalPrediction'), false);
  assert.equal(fs.existsSync(path.resolve(root, 'src/engine/personalPredictionStore.ts')), false);
});

test('Mathematical formula catalogue excludes Nadi-event and palmistry interpretations', () => {
  assert.equal(TEN_METHOD_FORMULAS.some(item => item.id === 'NADI_EVENT' || item.id === 'PALMISTRY'), false);
  assert.ok(TEN_METHOD_FORMULAS.every(item => item.verification !== ('INTERPRETIVE' as string)));
});

test('KP Bhava, Gochar and Varshphal no longer generate or display automated Phaladesh prose', () => {
  const kp = source('src/engine/kpEngine.ts');
  const kundli = source('src/components/KundliManagerView.tsx');
  const gochar = source('src/engine/gocharAdvancedEngine.ts');
  const gocharView = source('src/components/GocharAdvancedTabsView.tsx');
  const varshphal = source('src/engine/varshphalEngine.ts');
  const varshphalView = source('src/components/VarshphalView.tsx');
  assert.equal(kp.includes('evaluateHouseAdvancedBhavaSiddhi'), false);
  assert.equal(kundli.includes('kp-modal-40-sutras-section'), false);
  assert.equal(gochar.includes('detailedPhala'), false);
  assert.equal(gochar.includes('overallVerdict'), false);
  assert.equal(gocharView.includes('row.detailedPhala'), false);
  assert.equal(gocharView.includes('row.tara.meaning'), false);
  assert.equal(varshphal.includes('effectHindi:'), false);
  assert.equal(varshphalView.includes('yoga.effectHindi'), false);
});
