import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = (file) => readFileSync(new URL(`../components/${file}`, import.meta.url), 'utf8');
const cases = [
  ['KundliManagerView.tsx', 'kundli-birth-details-progress'],
  ['KundliMatchmakingView.tsx', 'matching-groom-progress'],
  ['KundliMatchmakingView.tsx', 'matching-bride-progress'],
  ['OfflineBirthPaste.tsx', 'offline-birth-paste-progress'],
  ['OfflineCoupleBirthPaste.tsx', 'couple-paste-progress'],
];

test('Phase433: form-progress cards removed from Kundli and matchmaking without leaving imports', () => {
  for (const [file, testId] of cases) {
    const source = component(file);
    assert.doesNotMatch(source, /<BirthFormProgress\b/);
    assert.doesNotMatch(source, /import \{ BirthFormProgress \}/);
    assert.ok(!source.includes(testId), `${file} still contains ${testId}`);
  }
  assert.doesNotMatch(component('KundliManagerView.tsx'), /जन्म विवरण — सही जानकारी की जाँच/);
});

test('Phase433: validation and useful actionable warnings remain in underlying forms', () => {
  const manager = component('KundliManagerView.tsx');
  const matching = component('KundliMatchmakingView.tsx');
  const paste = component('OfflineBirthPaste.tsx');
  const couple = component('OfflineCoupleBirthPaste.tsx');
  assert.match(manager, /const validation = validateKundliBirthEntry\(/);
  assert.match(manager, /birthDateError/);
  assert.match(manager, /birthTimeError/);
  assert.match(matching, /validateMatchmakingBirthDetails\(groomName/);
  assert.match(matching, /validateMatchmakingBirthDetails\(brideName/);
  assert.match(matching, /validateConfirmedMatchmakingBirthplace\(groomPlaceSearch/);
  assert.match(matching, /validateConfirmedMatchmakingBirthplace\(bridePlaceSearch/);
  assert.match(paste, /activeWarnings.map/);
  assert.match(paste, /!name.trim\(\) \|\| !dateValid \|\| !timeValid/);
  assert.match(couple, /data-testid="couple-preview-warning-banner"/);
  assert.match(couple, /if \(!isPreviewCurrent \|\| !canAutoFillBoth/);
});
