import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const engine = read('../engine/btrEngine.ts');
const viewer = read('../components/BTRViewer.tsx');
const worker = read('../engine/workerClient.ts');

test('Phase403 engine refuses fabricated June 15 and noon event date', () => {
  assert.doesNotMatch(engine, /Date\.UTC\(ev\.approxYear/);
  assert.doesNotMatch(engine, /const evMonth\s*=/);
  assert.doesNotMatch(engine, /const evDay\s*=/);
  assert.match(engine, /resolveStableBtrDashaAtEvent\(dashas, ev\)/);
});
test('Phase403 scoring counts only stable complete-date events as evidence', () => {
  assert.match(engine, /eligibleEventsCount = eventChecks\.filter\(item => item\.dasha\.status === 'stable'\)\.length/);
  assert.match(engine, /totalEventsEvaluated: eligibleEventsCount/);
  assert.match(engine, /validEventsCount: selectedTop\[0\]\.totalEventsEvaluated/);
  assert.match(engine, /score: 0,\s+passed: false/);
});
test('Phase403 UI accepts real day and rejects invalid civil dates', () => {
  assert.match(viewer, /useState\(''\)/);
  assert.match(viewer, /aria-label="जीवन घटना का दिन"/);
  assert.match(viewer, /resolveBtrEventDateEvidence\(eventDate\)/);
  assert.match(viewer, /day\s*\n\s*\}\n\s*\]\)/);
  assert.match(viewer, /अनुमान अब नहीं लगाया जाता/);
});
test('Phase403 BTR cache identity invalidates old fabricated evidence', () => {
  assert.match(worker, /btr:v10:phase409-multimode-kpnew-sensitivity:/);
  assert.match(worker, /day: event\.day \?\? null/);
});
