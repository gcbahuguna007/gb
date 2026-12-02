import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('brand logo stops listening to cross-tab changes when unmounted', () => {
  const source = fs.readFileSync('src/components/OfficialBrandLogo.tsx', 'utf8');
  assert.match(source, /window\.addEventListener\('storage', handleStorage\)/);
  assert.match(source, /window\.removeEventListener\('storage', handleStorage\)/);
  assert.match(source, /window\.removeEventListener\('jyotish_official_logo_updated', handleUpdate\)/);
});
