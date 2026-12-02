import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const source = readFileSync('src/components/KundliManagerView.tsx', 'utf8');

test('Heavy optional Kundli tools load only when their tab is used', () => {
  const panels = [
    'VarshphalView', 'GocharAdvancedTabsView', 'SpecialChakraView',
    'AdvancedNumerologyView', 'PrashnaViewer'
  ];
  for (const panel of panels) {
    assert.match(source, new RegExp(`const ${panel} = React\\.lazy\\(\\(\\) => import\\('\\./${panel}\\.tsx'\\)`));
    assert.doesNotMatch(source, new RegExp(`^import \\{ ${panel} \\} from`, 'm'));
    assert.match(source, new RegExp(`<${panel}\\b`), `${panel} remains available in its original tab`);
  }
  assert.match(source, /function DeferredKundliPanel/);
  assert.match(source, /<React\.Suspense fallback=/);
  assert.match(source, /<KundliChart\b/, 'Lagna chart stays directly available');
});

test('Android icon/splash dependencies and secure transitive override stay declared', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(pkg.devDependencies['@capacitor/assets'], '^4.0.0');
  assert.equal(pkg.overrides.xcode.uuid, '11.1.1');
});

test('Installed Android assets dependency resolves patched transitive UUID after npm ci', (t) => {
  const scopedRequire = createRequire(import.meta.url);
  let projectPath: string;
  try {
    scopedRequire.resolve('@capacitor/assets/package.json');
    projectPath = scopedRequire.resolve('@trapezedev/project/package.json');
  } catch (error) {
    if (process.env.JGB_REQUIRE_INSTALLED_DEPS === '1') throw error;
    t.skip('Requires npm ci. CI full tests enforce dependencies through verify:toolchain.');
    return;
  }
  const xcodePath = scopedRequire.resolve('xcode', { paths: [projectPath] });
  const uuid = createRequire(xcodePath)('uuid') as { v4: () => string };
  assert.match(uuid.v4(), /^[0-9a-f-]{36}$/i);
});
