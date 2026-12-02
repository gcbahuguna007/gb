import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ui = readFileSync('src/components/KundliMatchmakingView.tsx', 'utf8');
const pdf = readFileSync('src/engine/matchmakingPdfReport.ts', 'utf8');
const logic = readFileSync('src/engine/matchmakingEngine.ts', 'utf8');

test('Phase431: the Ashtakoota score retains its numerical value and the 8-koota table', () => {
  assert.match(ui, /data-testid="ashtakoot-guna-table"/);
  assert.match(ui, /data-testid="ashtakoot-score-banner"/);
  assert.match(ui, /data-testid="ashtakoot-score-number"/);
  assert.match(ui, /matchResult\.totalPointsObtained\.toFixed\(1\)/);
  assert.match(ui, /अष्टकूट मिलान अंक/);
  assert.match(ui, /g\.obtainedPoints/);
});

test('Phase431: no explanatory paragraphs, other cards or long version-comparisons appear under the score', () => {
  const scoreArea = ui.slice(ui.indexOf('data-testid="ashtakoot-score-banner"'), ui.indexOf('{/* TAB 2: वर कुंडली'));
  for (const hidden of ['matching-score-method', 'matchmaking-parihara-score-policy',
    'matchmaking-detailed-assessment', 'matchmaking-manglik-assessment',
    'matchmaking-dosha-parihara', 'matchmaking-edition-sources',
    'विस्तृत मिलान विचार', 'दोष, परिहार एवं परंपरागत सुझाव', 'शास्त्रीय संस्करणवार तुलना']) {
    assert.ok(!scoreArea.includes(hidden), `Found undesired lower-page item: ${hidden}`);
  }
});

test('Phase431: Kundli result tabs, special other panel and PDF calculation remain available', () => {
  assert.ok(ui.includes('data-testid={`match-tab-${tab.key}`}'));
  assert.match(ui, /data-testid="matching-other-tab"/);
  assert.match(ui, /data-testid="groom-lagna-chart"/);
  assert.match(ui, /data-testid="bride-lagna-chart"/);
  assert.match(pdf, /MATCHING_SCORE_CONVENTION_HINDI/);
  assert.match(logic, /calculateKundliMatchingFromProfiles/);
});
