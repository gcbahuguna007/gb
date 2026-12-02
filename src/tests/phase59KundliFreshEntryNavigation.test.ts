import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import {
  clearAllTabSessions,
  getKundliSessionState,
  resetKundliViewForFreshEntry,
  saveKundliSessionState,
  type KundliTabSessionState
} from '../engine/tabSessionStore.ts';
import { getOrComputeVedicPlanets, invalidateCalculationCache } from '../engine/calculationCache.ts';

const testBirthSession: KundliTabSessionState = {
  isKundliGenerated: true,
  personName: 'कुंडली पुनर्प्रवेश परीक्षण',
  birthDate: '1995-04-13',
  birthDateDisplay: '13/04/1995',
  birthTime: '09:42',
  gender: 'स्त्री',
  selectedCity: OFFLINE_CITIES[0],
  placeSearchText: OFFLINE_CITIES[0].name,
  ayanamsha: 'Raman',
  houseSystem: 'Equal',
  nodeMode: 'True',
  firstScreenMode: 'open',
  savedKundliSearchQuery: 'पुरानी खोज',
  activeKundliId: 'saved-kundli-123',
  activeTab: 'Ashtakavarga',
  activeChartTab: 'navamsha',
  selectedDivision: 9,
  activeDashaSystem: 'Yogini'
};

describe('Phase 59 — fresh Kundli opening from Home and navigation', () => {
  it('reopens the main D1 chart instead of the previously viewed Ashtakavarga or D9 tab', () => {
    clearAllTabSessions();
    saveKundliSessionState(testBirthSession);
    resetKundliViewForFreshEntry();
    const after = getKundliSessionState()!;
    assert.equal(after.activeTab, 'Charts');
    assert.equal(after.activeChartTab, 'paramparik');
    assert.equal(after.selectedDivision, 1);
    assert.equal(after.activeDashaSystem, 'Vimshottari');
    assert.equal(after.savedKundliSearchQuery, '');
  });

  it('does not erase the selected saved chart or any birth/calculation input', () => {
    clearAllTabSessions();
    saveKundliSessionState(testBirthSession);
    resetKundliViewForFreshEntry();
    const after = getKundliSessionState()!;
    for (const field of [
      'personName', 'birthDate', 'birthDateDisplay', 'birthTime', 'gender',
      'selectedCity', 'placeSearchText', 'ayanamsha', 'houseSystem',
      'nodeMode', 'activeKundliId', 'isKundliGenerated', 'firstScreenMode'
    ] as const) {
      assert.deepEqual(after[field], testBirthSession[field], `${field} should be preserved`);
    }
  });

  it('opens the birth form when no chart has been generated and tolerates empty memory', () => {
    clearAllTabSessions();
    resetKundliViewForFreshEntry();
    assert.equal(getKundliSessionState(), null);
    saveKundliSessionState({ ...testBirthSession, isKundliGenerated: false, firstScreenMode: 'open' });
    resetKundliViewForFreshEntry();
    assert.equal(getKundliSessionState()?.firstScreenMode, 'new');
    assert.equal(getKundliSessionState()?.isKundliGenerated, false);
  });

  it('a new entry can invalidate the cached planetary result before recalculation', () => {
    let computes = 0;
    const key = 'phase59-navigation-cache-test';
    const compute = () => ({ order: ++computes });
    invalidateCalculationCache('all');
    assert.deepEqual(getOrComputeVedicPlanets(key, compute), { order: 1 });
    assert.deepEqual(getOrComputeVedicPlanets(key, compute), { order: 1 });
    resetKundliViewForFreshEntry();
    invalidateCalculationCache('all');
    assert.deepEqual(getOrComputeVedicPlanets(key, compute), { order: 2 });
  });

  it('wires explicit Kundli clicks to fresh entry while preserving a PDF return', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.match(source, /const openFreshKundli = useCallback/);
    assert.match(source, /resetKundliViewForFreshEntry\(\);\s*invalidateCalculationCache\('all'\)/);
    assert.match(source, /key=\{`\$\{currentUser\?\.id \?\? 'guest_local'\}:\$\{kundliFreshEntryRevision\}`\}/);
    assert.match(source, /currentScreen === 'kundli' \? `kundli-\$\{kundliFreshEntryRevision\}` : currentScreen/);
    assert.match(source, /onSelectModule=\{\(modId\) => modId === 'kundli' \? openFreshKundli\(\)/);
    assert.match(source, /onNavigateToScreen=\{\(scr\) => scr === 'kundli' \? openFreshKundli\(\)/);
    assert.match(source, /onBack=\{\(\) => navigateToScreen\(pdfTargetDetails \? 'kundli' : 'home'\)\}/);
  });
});
