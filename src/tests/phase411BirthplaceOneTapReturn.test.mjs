import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (filename) => readFileSync(filename, 'utf8');
const picker = read('src/components/SmartBirthplaceSearch.tsx');
const kundli = read('src/components/KundliManagerView.tsx');
const matchmaking = read('src/components/KundliMatchmakingView.tsx');

test('Phase411: any explicitly tapped search result commits immediately, including GeoNames and duplicate city names', () => {
  assert.match(picker, /const handleChooseExpandedResult = \(item: ExpandedBirthplaceResult\) => \{\s*setSelectionError\(''\);\s*handleChooseCity\(item\.city\)/);
  assert.match(picker, /onClick=\{\(\) => handleChooseExpandedResult\(res\)\}/);
  assert.doesNotMatch(picker, /pendingConfirmation|पुष्टि करके चुनें/);
  assert.match(picker, /onSelectCity\(finalCity\);[\s\S]*?onOpenChange\(false\);/);
  assert.match(picker, /verifyAndResolveCoordinates\(city\)/);
});

test('Phase411: selected birthplace persists on Kundli form without stale-state clobbering', () => {
  assert.match(kundli, /const handleSelectBirthPlace = \(city: CityLocation\) => \{[\s\S]*?setSelectedCity\(city\);\s*setPlaceSearchText\(formatBirthPlaceCleanLabel\(city\)\);[\s\S]*?setBirthPlaceConfirmed\(true\)/);
  assert.match(kundli, /onOpenChange=\{setIsPlaceDropdownOpen\}/);
  assert.doesNotMatch(kundli, /if \(!open\) \{\s*setPlaceSearchText\(formatBirthPlaceCleanLabel\(selectedCity\)\)/);
  const input = kundli.slice(kundli.indexOf('id="kundli-field-pob"'), kundli.indexOf('<SmartBirthplaceSearch', kundli.indexOf('id="kundli-field-pob"')));
  assert.match(input, /onClick=\{\(\) => setIsPlaceDropdownOpen\(true\)\}/);
  assert.doesNotMatch(input, /onFocus=/);
  assert.match(input, /e.key === 'Enter'/);
});

test('Phase411: matching birthplace fields do not reopen on restored focus or overwrite newly chosen place', () => {
  for (const group of ['Groom', 'Bride']) {
    assert.match(matchmaking, new RegExp(`onOpenChange=\\{setIs${group}PlaceOpen\\}`));
    const field = matchmaking.slice(matchmaking.indexOf(`id="${group.toLowerCase()}-field-pob"`), matchmaking.indexOf('<SmartBirthplaceSearch', matchmaking.indexOf(`id="${group.toLowerCase()}-field-pob"`)));
    assert.doesNotMatch(field, /onFocus=/);
    assert.match(field, /onKeyDown=/);
  }
});
