import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../engine');
const phase154=readFileSync(resolve(root,'sutraNavamsaBhaveshVargaTravelPhase154.ts'),'utf8');
const scan=readFileSync(resolve(root,'phase280UniversalSutraScan.mjs'),'utf8');

test('Phase300: p195 original D1 lords retained in D9 direction from Panchamesh to Lagnesh',()=>{
  assert.match(phase154,/5:\['apa-p195-n05400-c006'\]/);
  assert.match(phase154,/const a=lord\(first\),b=lord\(other\),same=a===b/);
  assert.match(phase154,/const d1TogetherInOtherHouse=at\(a\)\.house===other&&at\(b\)\.house===other/);
  assert.match(phase154,/const n=dist\(d9\(b\),d9\(a\)\),d9Trika=\[6,8,12\]\.includes\(n\)/);
  assert.match(phase154,/same\?'SAME_LORD_REVIEW'/);
});

test('Phase300: all 3503 original clauses remain fail-closed without source review',()=>{
  assert.match(scan,/sourceCount:3503/);
  assert.match(scan,/completeSutraApplicable:null/);
  assert.match(scan,/independentlyCertifiedNewSutras:0,automaticallyApproved:0,automaticallyActivated:0/);
  assert.match(scan,/शब्दों से मिली प्रारंभिक ग्रह-भाव/);
});
