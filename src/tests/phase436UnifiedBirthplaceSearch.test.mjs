import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(`src/components/${file}`, 'utf8');
const birthPicker = read('SmartBirthplaceSearch.tsx');

test('Phase436: Kundli creation format retains full-screen offline multilingual picker', () => {
  assert.match(birthPicker, /createPortal\(fullScreenSearchPage, document.body\)/);
  assert.match(birthPicker, /getRecentLocations\(MAX_RECENT_LOCATIONS\)/);
  assert.match(birthPicker, /getBirthplaceHierarchyManifest\(\)/);
  assert.match(birthPicker, /searchBundledIndiaBirthplaces\(/);
  assert.match(birthPicker, /searchInternationalBirthplaces\(/);
  assert.match(birthPicker, /handleChooseCity\(item.city\)/);
});

test('Phase436: every previous alternate picker now uses the same Kundli creation format', () => {
  const screens = [
    ['DailyPanchangView.tsx', 'isLocationModalOpen', 'setIsLocationModalOpen'],
    ['PrashnaViewer.tsx', 'isLocModalOpen', 'setIsLocModalOpen'],
    ['BTRViewer.tsx', 'isLocModalOpen', 'setIsLocModalOpen'],
    ['SankalpViewer.tsx', 'isLocationModalOpen', 'setIsLocationModalOpen'],
    ['ShubhMuhuratViewer.tsx', 'isLocationModalOpen', 'setIsLocationModalOpen'],
    ['KundliManagerView.tsx', 'isLocationModalOpen', 'setIsLocationModalOpen']
  ];
  for (const [filename, state, setter] of screens) {
    const source = read(filename);
    assert.doesNotMatch(source, /<LocationSelectorModal\b/, filename);
    const p = source.lastIndexOf('<SmartBirthplaceSearch');
    const block = source.slice(p, source.indexOf('/>',p));
    assert.match(block, new RegExp(`isOpen=\\{${state}\\}`), filename);
    assert.match(block, new RegExp(`onOpenChange=\\{${setter}\\}`), filename);
    assert.match(block, /onSelectCity=/,filename);
    assert.match(block, /pageTitle=/,filename);
    assert.match(block, /hideTrigger/, filename);
  }
});

test('Phase436: Kundli and matchmaking use the same birth search and one-tap selection', () => {
  const kundli = read('KundliManagerView.tsx');
  const matchmaking = read('KundliMatchmakingView.tsx');
  assert.match(kundli, /testIdPrefix="kundli-pob"/);
  assert.match(matchmaking, /testIdPrefix="groom-pob"|testIdPrefix="match-groom/);
  assert.match(matchmaking, /<SmartBirthplaceSearch/);
});

test('Phase436: BNN birth place no longer limited to curated city dropdown', () => {
  const bnn = read('BhriguNandiNadiView.tsx');
  assert.doesNotMatch(bnn, /OFFLINE_CITIES\.map/);
  assert.match(bnn, /onSelectCity=\{\(selected\) => setBirthplaceOverride\(selected\)\}/);
  assert.match(bnn, /pageTitle="भृगु नन्दी नाड़ी — जन्मस्थान"/);
});
