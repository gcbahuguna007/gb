import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const engine=readFileSync(resolve(root,'engine/shadbalaEngine.ts'),'utf8');
const ui=readFileSync(resolve(root,'components/KundliManagerView.tsx'),'utf8');

test('Phase300: Shadbala results label incomplete primary-source strength components',()=>{
  assert.match(engine,/calculationStatus: 'REVIEW_REQUIRED'/);
  for(const name of ['CHESHTA_KENDRA','AYANA_BALA','AHARGANA_EPOCH','GRAHA_YUDDHA'])assert.ok(engine.includes(name));
  assert.match(ui,/चेष्टाबल की मध्य\/शीघ्रोच्च विधि/);
});

test('Phase300: preliminary numeric strength stays visible with explicit source review note',()=>{
  assert.match(ui,/data-testid="shadbala-method-review-note"/);
  assert.match(ui,/अभी अध्ययन हेतु है/);
  assert.match(ui,/अंतिम प्रमाणित परिणाम नहीं माना जाएगा/);
});

test('Phase300: Kundli displays all six graha strengths and source-anchored 12-house evidence',()=>{
  assert.match(ui,/data-testid="shadbala-six-components-evidence"/);
  for(const f of ['sthanaBala','digBala','kalaBala','chestaBala','naisargikaBala','drikBala'])assert.match(ui,new RegExp(`sb\\.${f}\\.toFixed`));
  assert.match(ui,/data-testid="bhavabala-source-evidence"/);
  assert.match(ui,/hb\.bhavaDigReferenceLongitude\?\.toFixed\(3\)/);
  assert.match(ui,/hb\.bhavaDigReference \?\? 'lagna'/);
});
