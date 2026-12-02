import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
const vargaSource = readFileSync(new URL('../engine/vargaEngine.ts', import.meta.url), 'utf8');
const sectionStart = source.indexOf('{/* TAB 11: षोडशवर्ग');
const sectionEnd = source.indexOf('{/* TAB 12: 📜 पंचांग विवरण */}', sectionStart);
assert.ok(sectionStart > 0 && sectionEnd > sectionStart, 'dedicated Shodashavarga section exists');
const section = source.slice(sectionStart, sectionEnd);
const selectorStart = section.indexOf('data-testid="shodashavarga-division-strip"');
const chartStart = section.indexOf('data-testid="shodashavarga-active-chart"');
assert.ok(selectorStart > 0 && chartStart > selectorStart);
const selector = section.slice(selectorStart, chartStart);
const chart = section.slice(chartStart);

test('Phase370 uses exactly four Shodashavarga tabs per row at all screen widths', () => {
  assert.match(selector, /className="grid grid-cols-4 gap-1 sm:gap-\[5px\]"/);
  assert.doesNotMatch(selector, /grid-cols-3|sm:grid-cols-[2356789]/);
  assert.match(selector, /min-w-0/);
  assert.match(selector, /whitespace-normal break-words/);
});

test('Phase370 keeps only the 16 verified Shodashavarga definitions', () => {
  const verifiedDivisions = vargaSource.match(/export const VERIFIED_SHODASHAVARGA_DIVISIONS = \[([\s\S]*?)\] as const;/);
  assert.ok(verifiedDivisions);
  assert.deepEqual(verifiedDivisions[1].match(/\d+/g).map(Number), [1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60]);
  assert.match(vargaSource, /SHODASHAVARGA_DEFINITIONS[^=]*= VARGA_DEFINITIONS\.filter\(\s*v => v\.isVerified && v\.isShodashavarga/);
  assert.match(selector, /SHODASHAVARGA_DEFINITIONS\.map\(v =>/);
});

test('Phase370 does not open D1 from saved defaultDivision before click', () => {
  assert.match(source, /\[visibleShodashavargaDivision, setVisibleShodashavargaDivision\] = useState<number \| null>\(null\)/);
  assert.match(source, /\[selectedDivision, setSelectedDivision\] = useState<number>\(\s*\(\) => initialSession\?\.selectedDivision \?\? 1/);
  assert.match(section, /visibleShodashavargaDivision === null\s*\? 'कुंडली देखने के लिए वर्ग चुनें'/);
  assert.match(section, /\{visibleShodashavargaDivision !== null && \(/);
});

test('Phase370 each tab has semantic tablist and selected status', () => {
  assert.match(selector, /role="tablist"/);
  assert.match(selector, /role="tab"/);
  assert.match(selector, /aria-selected=\{isOpen\}/);
  assert.match(selector, /aria-controls=\{isOpen \? 'shodashavarga-active-chart' : undefined\}/);
  assert.match(selector, /data-testid=\{`shodashavarga-btn-d\$\{v\.division\}`\}/);
});

test('Phase370 selected tab is based on visible division (not remembered setting)', () => {
  assert.match(selector, /const isOpen = visibleShodashavargaDivision === v\.division/);
  assert.match(selector, /\$\{\s*isOpen\s*\? 'bg-\[#0F766E\]/);
  assert.doesNotMatch(selector, /selectedDivision === v\.division/);
});

test('Phase370 clicking a different tab opens its own divisional chart', () => {
  assert.match(selector, /onClick=\{\(\) => \{[\s\S]*?setVisibleShodashavargaDivision\(isOpen \? null : v\.division\)/);
  assert.match(selector, /if \(!isOpen\) setSelectedDivision\(v\.division\)/);
  assert.match(source, /calculateDivisionalChart\(chartData\.planets, chartData\.ascendant, selectedDivision\)/);
});

test('Phase370 clicking the active tab closes the preview', () => {
  assert.match(selector, /setVisibleShodashavargaDivision\(isOpen \? null : v\.division\)/);
  assert.match(section, /visibleShodashavargaDivision !== null && \(/);
});

test('Phase370 only one chart is mounted and only for the clicked division', () => {
  const gate = section.indexOf('{visibleShodashavargaDivision !== null && (');
  const chartElement = section.indexOf('<KundliChart');
  const details = section.indexOf('ग्रह एवं भाव स्थिति');
  assert.ok(gate > 0 && chartElement > gate && details > chartElement);
  assert.equal((section.match(/<KundliChart\b/g)||[]).length, 1);
  assert.match(chart, /planets=\{vargaChart\.planets\}/);
  assert.match(chart, /ascendant=\{vargaChart\.ascendant\}/);
  assert.match(chart, /chartTitle=\{vargaChart\.varga\.hindiName\}/);
  assert.match(chart, /vargaChart\.planets\.map\(p =>/);
});

test('Phase370 chart and graha table share the same conditional panel', () => {
  assert.match(section, /id="shodashavarga-active-chart"/);
  assert.match(section, /role="tabpanel"/);
  assert.match(chart, /className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"/);
  assert.match(chart, /lg:col-span-7/);
  assert.match(chart, /lg:col-span-5/);
});

test('Phase370 leaving Shodashavarga resets selection and returning stays closed', () => {
  assert.match(source, /if \(activeTab !== 'Shodashavarga'\) setVisibleShodashavargaDivision\(null\);\s*\}, \[activeTab\]\);/);
});

test('Phase370 other Kundli calculation and save flows are preserved', () => {
  assert.match(source, /defaultDivision: selectedDivision/);
  assert.match(source, /const d1VargaChart = useMemo/);
  assert.match(source, /const d9VargaChart = useMemo/);
  assert.match(source, /const vargaChart = useMemo/);
  assert.match(source, /const \[dashaChartMode, setDashaChartMode\] = useState<'dashanath' \| 'lagna' \| null>\(null\)/);
  assert.match(source, /activeTab === 'Dasha'/);
});
