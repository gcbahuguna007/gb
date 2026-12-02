import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync('src/components/KundliMatchmakingView.tsx', 'utf8');
const picker = readFileSync('src/components/SmartBirthplaceSearch.tsx', 'utf8');

for (const [lower, upper] of [['groom','Groom'], ['bride','Bride']]) {
  test(`Phase412: ${lower} displays exactly one birthplace trigger and preserves one-tap return`, () => {
    const start = view.indexOf(`id="${lower}-field-pob"`);
    assert.ok(start >= 0, `${lower} birthplace field must be present`);
    const pickerStart = view.indexOf('<SmartBirthplaceSearch', start);
    assert.ok(pickerStart > start, `${lower} picker must follow its field`);
    const pickerEnd = view.indexOf('/>', pickerStart);
    const field = view.slice(start, pickerEnd + 2);
    assert.ok(field.includes(`data-testid="${lower}-input-pob"`));
    assert.ok(field.includes('readOnly'));
    assert.ok(field.includes(`onClick={() => setIs${upper}PlaceOpen(true)}`));
    assert.ok(field.includes('hideTrigger'));
    assert.ok(field.includes(`onSelectCity={handleSelect${upper}Place}`));
    assert.ok(field.includes(`onOpenChange={setIs${upper}PlaceOpen}`));
    assert.equal((view.match(new RegExp(`data-testid="${lower}-input-pob"`, 'g')) || []).length, 1);
  });
}

test('Phase412: matching form has no calculation-method panels, but saved settings still work', () => {
  assert.doesNotMatch(view, /MatchingCalculationSettingsFields|गणना पद्धति \(सेव्ड कुंडली से स्वतः\)/);
  for (const prefix of ['groom','bride']) {
    assert.doesNotMatch(view, new RegExp(`${prefix}-match-(ayanamsha|houses|node)`));
    assert.match(view, new RegExp(`${prefix}CalculationSettings`));
    assert.match(view, new RegExp(`${prefix}Ayanamsha`));
  }
});

test('Phase412: search picker supports no extra trigger and closes immediately on selection', () => {
  assert.match(picker, /if \(hideTrigger\) \{/);
  assert.match(picker, /onSelectCity\(finalCity\);[\s\S]*?onOpenChange\(false\);/);
  assert.doesNotMatch(picker, /setPendingConfirmation|pendingConfirmation/);
});
