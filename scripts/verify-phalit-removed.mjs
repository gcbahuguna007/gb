import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const source = process.cwd();
const absent = [
  'public/apa-sutra',
  'src/engine/customSutraEngine.ts',
  'src/engine/sutraPersistentRepository.ts',
  'src/engine/advancedSutraEngine.ts',
  'src/engine/unifiedPhalitOrchestrator.ts',
  'src/engine/personalPredictionStore.ts',
  'src/engine/kp317EvidencePhalit.mjs',
  'src/components/SutraPhaladeshView.tsx',
  'src/components/SutraRuleManager.tsx',
  'src/components/KP317EvidencePhalitPanel.tsx',
  'src/components/Owner323CertifiedRulesPanel.tsx'
];
for (const path of absent) assert.ok(!existsSync(join(source,path)), `Removed module still present: ${path}`);
const kundli = readFileSync(join(source,'src/components/KundliManagerView.tsx'),'utf8');
const settings = readFileSync(join(source,'src/engine/customizationEngine.ts'),'utf8');
const pdf = readFileSync(join(source,'src/engine/pdfGeneratorEngine.ts'),'utf8');
const app = readFileSync(join(source,'src/App.tsx'),'utf8');
assert.ok(!kundli.includes("activeTab === 'SutraPhaladesh'"));
assert.ok(!kundli.includes('loadSutraRules'));
assert.ok(!settings.includes('SutraPhaladesh'));
assert.ok(!pdf.includes('sutraEvidence'));
assert.ok(!pdf.includes('personalPrediction'));
assert.ok(app.includes('KundliManagerView'));
assert.ok(existsSync(join(source,'src/engine/astronomy.ts')));
assert.ok(existsSync(join(source,'src/engine/vargaEngine.ts')));
assert.ok(existsSync(join(source,'src/engine/dashaEngine.ts')));
console.log(`फलित निष्कासन परीक्षण सफल: ${absent.length} हटे हुए मॉड्यूल अनुपस्थित हैं; मूल गणना बनी है।`);
