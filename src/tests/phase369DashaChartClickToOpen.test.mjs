import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
const start = view.indexOf('              {/* दशा और जन्म लग्न: chart is intentionally hidden until the user selects a mode. */}');
const end = view.indexOf('              {/* Compact Horizontal Scrollable Breadcrumb', start);
const chartUI = view.slice(start, end);
const subTabs = view.slice(view.indexOf('data-testid="dasha-subtab-grid"'), start);

const buttonHandler = id => {
  const idx = chartUI.indexOf(`data-testid="${id}"`);
  assert.ok(idx >= 0, `${id} button must exist`);
  return chartUI.slice(idx, chartUI.indexOf('</button>', idx));
};

test('Phase369 Dasha charts default closed (not Dashanath or Janma)', () => {
  assert.match(view, /const \[dashaChartMode, setDashaChartMode\] = useState<'dashanath' \| 'lagna' \| null>\(null\)/);
  assert.doesNotMatch(view, /useState<'dashanath' \| 'lagna'>\('dashanath'\)/);
});

test('Phase427 chart instructions removed while both chart buttons remain visible', () => {
  assert.doesNotMatch(chartUI, /कुंडली देखने के लिए दशा लग्न या जन्म लग्न चुनें/);
  assert.match(chartUI, /data-testid="dasha-chart-mode-dashanath"/);
  assert.match(chartUI, /data-testid="dasha-chart-mode-lagna"/);
});

test('Phase369 click Dashanath opens only Dashanath; second click closes', () => {
  const button = buttonHandler('dasha-chart-mode-dashanath');
  assert.match(button, /onClick=\{\(\) => setDashaChartMode\(prev => prev === 'dashanath' \? null : 'dashanath'\)\}/);
  assert.match(button, /aria-pressed=\{dashaChartMode === 'dashanath'\}/);
});

test('Phase369 click Janma Lagna opens only natal chart; second click closes', () => {
  const button = buttonHandler('dasha-chart-mode-lagna');
  assert.match(button, /onClick=\{\(\) => setDashaChartMode\(prev => prev === 'lagna' \? null : 'lagna'\)\}/);
  assert.match(button, /aria-pressed=\{dashaChartMode === 'lagna'\}/);
});

test('Phase369 KundliChart and recentering cannot run until mode is clicked', () => {
  const openGuard = chartUI.indexOf('{dashaChartMode !== null && (() => {');
  const chart = chartUI.indexOf('<KundliChart');
  const recenter = chartUI.indexOf('recenterChartToSign(');
  assert.ok(openGuard >= 0 && chart > openGuard && recenter > openGuard);
  assert.ok(chartUI.indexOf('})()}', chart) > chart);
  assert.equal((chartUI.match(/<KundliChart\b/g)||[]).length,1);
});

test('Phase369 hide chart gives full width to Dasha list; open layout stays 5:7', () => {
  assert.match(chartUI, /dashaChartMode === null \? 'md:col-span-12' : 'md:col-span-5'/);
  const list = view.slice(end, end + 290);
  assert.match(list, /dashaChartMode === null \? 'md:col-span-12' : 'md:col-span-7'/);
  assert.match(chartUI, /data-testid="dasha-kundli-chart-wrapper"\s*className="w-full aspect-square mx-auto"/);
});

test('Phase369 both Dasha tabs reset chart when switched', () => {
  assert.equal((subTabs.match(/setDashaChartMode\(null\)/g) || []).length, 2);
  assert.match(subTabs, /setActiveDashaSystem\('Vimshottari'\);\s*setDashaSelectedPath\(\[\]\);\s*setDashaChartMode\(null\)/);
  assert.match(subTabs, /setActiveDashaSystem\('Yogini'\);\s*setDashaSelectedPath\(\[\]\);\s*setDashaChartMode\(null\)/);
});

test('Phase369 chart closes on leaving and returning to Dasha', () => {
  assert.match(view, /\/\/ Returning to Dasha from another tab starts with its charts closed\.\s*setDashaChartMode\(null\);\s*\}, \[activeTab\]\);/);
});

test('Phase369 Yogini chart uses Yogini Maha and its planetary lord, not Vimshottari', () => {
  assert.match(chartUI, /activeDashaSystem === 'Yogini' \? currentYoginiMaha : currentVimshottariMaha/);
  assert.match(chartUI, /const focusPlanetLord = focusPeriod\.planetLord \|\| focusPeriod\.lord/);
  assert.match(chartUI, /p\.name\.toLowerCase\(\) === focusPlanetLord\.toLowerCase\(\)/);
});

test('Phase369 hierarchy, periods and other Kundli tabs remain intact', () => {
  assert.match(view, /const currentLevelPeriods: DashaPeriod\[\]/);
  assert.match(view, /computeVimshottariSubPeriods\(/);
  assert.match(view, /computeYoginiSubPeriods\(/);
  assert.match(view, /data-testid="dasha-hierarchy-nav"/);
  assert.match(view, /activeTab === 'Gochar'/);
  assert.match(view, /activeTab === 'Shodashavarga'/);
});
