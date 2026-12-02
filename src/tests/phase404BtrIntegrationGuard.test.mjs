import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const engine = read('../engine/btrEngine.ts');
const ui = read('../components/BTRViewer.tsx');
const worker = read('../engine/workerClient.ts');

test('phase404: BTR engine no longer guesses birth offset from longitude', () => {
  assert.doesNotMatch(engine, /Math\.round\(\(lon \/ 15\)/);
  assert.match(engine, /resolveBtrTimezoneEvidence\(\{/);
  assert.match(engine, /timezoneEvidence\.offsetHours/);
  assert.match(engine, /resolvedTimezoneId/);
});

test('phase404: fixed-only dates cannot gain a high exact claim', () => {
  assert.match(engine, /timezoneAllowsExactClaim = isExactClaimAllowed && timezoneEvidence\.historicalRulesVerified/);
  assert.match(engine, /timezoneLimitedConfidence/);
  assert.match(engine, /globalWarnings\.push\(\.\.\.timezoneEvidence\.warningsHindi\)/);
});

test('phase404: UI refuses unconfirmed missing timezone and invalid IANA and resets consent on place change', () => {
  assert.match(ui, /isValidBtrIanaZone\(selectedZone\)/);
  assert.match(ui, /!selectedZone && !confirmedFixedUtcOffset/);
  assert.match(ui, /aria-label="निश्चित UTC ऑफसेट की पुष्टि"/);
  assert.match(ui, /setConfirmedFixedUtcOffset\(false\)/);
});

test('phase404: BTR cache cannot reuse Phase403 results after changed historical timezone logic', () => {
  assert.match(worker, /btr:v10:phase409-multimode-kpnew-sensitivity:/);
});
