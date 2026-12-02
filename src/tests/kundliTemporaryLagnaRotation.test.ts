import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { recenterChartToSign } from '../utils/kundliSectionChartsUtils.ts';
import { calculateVedicPlanets, HouseCusp, PlanetPosition } from '../engine/astronomy.ts';

const chartSourcePath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
const chartSource = fs.readFileSync(chartSourcePath, 'utf8');

const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

test('1. KundliChart supports onHouseClick prop and provides clickable hitarea polygons for all 12 houses', () => {
  assert.ok(
    chartSource.includes('onHouseClick?: (houseNumber: number, signIndex: number) => void;'),
    'KundliChartProps must declare onHouseClick callback'
  );
  assert.ok(
    chartSource.includes('housePolygons: Record<number, string>'),
    'housePolygons must be defined for North Indian diamond geometry'
  );
  assert.ok(
    chartSource.includes('data-testid={`kundli-house-container-${h}`}'),
    'Each house must have data-testid kundli-house-container-{h}'
  );
  assert.ok(
    chartSource.includes('data-testid={`kundli-house-hitarea-${h}`}'),
    'Each house must have data-testid kundli-house-hitarea-{h}'
  );
  assert.ok(
    chartSource.includes('onHouseClick(h, sIdx)'),
    'Clicking house container or hitarea must invoke onHouseClick with house number and sign index'
  );
});

test('2. recenterChartToSign accurately rotates any house sign to become temporary Lagna (1st house)', () => {
  const utcDate = new Date('1990-05-15T08:30:00Z');
  const baseData = calculateVedicPlanets(utcDate, 28.6139, 77.209, 'Lahiri');
  
  const natalAscendant = baseData.ascendant;
  const natalAscSign = natalAscendant.signIndex;

  // Simulate clicking house 7 (sign opposite to lagna)
  const targetSignIndex = (natalAscSign + 6) % 12;
  const recentered = recenterChartToSign(baseData.planets, natalAscendant, targetSignIndex);

  // In the recentered chart, ascendant signIndex must equal targetSignIndex
  assert.strictEqual(recentered.ascendant.signIndex, targetSignIndex, 'Ascendant sign must be rotated to target sign');
  
  // Every planet house must now be calculated relative to targetSignIndex
  recentered.planets.forEach((p, idx) => {
    const originalPlanet = baseData.planets[idx];
    const expectedHouse = ((originalPlanet.signIndex - targetSignIndex + 12) % 12) + 1;
    assert.strictEqual(p.house, expectedHouse, `Planet ${p.id} house must be ${expectedHouse} relative to temporary Lagna`);
  });
});

test('3. KundliManagerView declares temporaryLagnaSignIndex and displayedChart without mutating saved kundli records', () => {
  assert.ok(
    kundliViewSource.includes('const [temporaryLagnaSignIndex, setTemporaryLagnaSignIndex] = useState<number | null>(null);'),
    'temporaryLagnaSignIndex state must exist'
  );
  assert.ok(
    kundliViewSource.includes('const displayedChart = useMemo('),
    'displayedChart memo must compute recentered chart when temporaryLagnaSignIndex is active'
  );
  assert.ok(
    kundliViewSource.includes('recenterChartToSign('),
    'recenterChartToSign must be called when temporaryLagnaSignIndex is set'
  );
  assert.ok(
    kundliViewSource.includes('setTemporaryLagnaSignIndex(null)'),
    'Resetting temporary Lagna must set temporaryLagnaSignIndex back to null'
  );
  // Ensure saveKundliRecord is never called on house rotation
  assert.ok(
    !kundliViewSource.includes('handleHouseClick = () => { saveKundliRecord'),
    'House rotation must never alter or save stored kundli data'
  );
});

test('4. Reset button contains exact text "ִ ࣪𖤐" and appears ONLY when chart is rotated (भाव बदलने पर ही बटन दिखे)', () => {
  assert.ok(
    kundliViewSource.includes('data-testid="kundli-reset-lagna-btn"'),
    'kundli-reset-lagna-btn must exist in KundliManagerView'
  );
  assert.ok(
    kundliViewSource.includes('ִ ࣪𖤐'),
    'Reset button must render exact text "ִ ࣪𖤐"'
  );
  assert.ok(
    kundliViewSource.includes('{displayedChart.isRotated && ('),
    'Reset button "ִ ࣪𖤐" must be conditionally rendered ONLY when displayedChart.isRotated is true'
  );
  assert.ok(
    kundliViewSource.includes('onClick={() => setTemporaryLagnaSignIndex(null)}'),
    'Clicking reset button must restore natal Kundli by setting temporaryLagnaSignIndex to null'
  );
});

test('5. Clicking a house in पारंपरिक लग्न कुंडली rotates that house to Lagna without opening house-info modal, keeping house-info modal on लग्न slide', () => {
  const handleHouseClickStart = kundliViewSource.indexOf('const handleHouseClick = useCallback(');
  const handleHouseClickEnd = kundliViewSource.indexOf('// Bhrigu Nandi Nadi (BNN)');
  assert.ok(handleHouseClickStart > 0 && handleHouseClickEnd > handleHouseClickStart, 'Must locate handleHouseClick');

  const handleHouseClickBlock = kundliViewSource.slice(handleHouseClickStart, handleHouseClickEnd);
  assert.ok(
    handleHouseClickBlock.includes("if (activeChartTab === 'paramparik')") &&
      handleHouseClickBlock.includes('setTemporaryLagnaSignIndex(signIndex)') &&
      handleHouseClickBlock.includes('setSelectedKpHouseNumber(null)'),
    'In paramparik chart tab, clicking a house must rotate signIndex into Lagna and clear selectedKpHouseNumber'
  );
  assert.ok(
    handleHouseClickBlock.includes("if (activeChartTab === 'lagna')") &&
      handleHouseClickBlock.includes('setSelectedKpHouseNumber(houseNumber)'),
    'House-related info modal (setSelectedKpHouseNumber) must be kept on the second slide (lagna)'
  );
});

