import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../components/OfflineCoupleBirthPaste.tsx', import.meta.url), 'utf8');
const section = (start, stop) => {
  const from = source.indexOf(start);
  const to = source.indexOf(stop, from + start.length);
  assert.ok(from >= 0 && to > from, `source section missing: ${start}..${stop}`);
  return source.slice(from, to);
};

test('Phase420: changing pasted source invalidates parse result and its exact source snapshot', () => {
  const change = section('const handleSourceTextChange', 'const handleParseAndPreview');
  assert.match(change, /if \(nextText === text\) return;/);
  assert.match(change, /setText\(nextText\)/);
  assert.match(change, /invalidateParsedPreview\(\)/);
  assert.match(source, /onChange=\{e => handleSourceTextChange\(e\.target\.value\)\}/);
  const clear = section('const invalidateParsedPreview', 'const handleSourceTextChange');
  for (const marker of [
    'setParsedResult(null)', 'setParsedSourceText(null)',
    'setRoleConfirmedByUser(false)', 'setAutoFillBanner(null)',
    'setGroomCityIdx(-1)', 'setBrideCityIdx(-1)',
    'setVerifiedGroomCity(null)', 'setVerifiedBrideCity(null)',
    'setGroomPlacePickerOpen(false)', 'setBridePlacePickerOpen(false)',
    'setRequiresReparse(true)',
  ]) assert.ok(clear.includes(marker), `${marker} missing in invalidation`);
});

test('Phase420: parse creates a new text-specific preview and re-arms verification only after reparse', () => {
  const parse = section('const handleParseAndPreview', 'const handleGroomPlaceChange');
  for (const marker of [
    'const sourceSnapshot = text', 'const actualSourceSnapshot = providedText ?? sourceSnapshot',
    'parseOfflineCoupleBirthText(actualSourceSnapshot)',
    'setParsedSourceText(actualSourceSnapshot)', 'setParsedResult(res)',
    'setRequiresReparse(false)',
  ]) assert.ok(parse.includes(marker), `${marker} missing in parse`);
});

test('Phase420: preview and swap controls only render while text and parsed snapshot match', () => {
  assert.match(source, /const isPreviewCurrent = parsedResult !== null\s*&& parsedSourceText !== null\s*&& parsedSourceText === text/);
  const matches = [...source.matchAll(/isPreviewCurrent && parsedResult && \(/g)];
  assert.equal(matches.length, 2, 'both swap control and preview must require current source text');
  assert.match(source, /data-testid="couple-paste-reparse-required"/);
});

test('Phase420: Auto-Fill is disabled and callback blocked if source changes after parsing', () => {
  assert.match(source, /isPreviewCurrent && isGroomReady && isBrideReady && roleConfirmedByUser/);
  assert.match(source, /if \(!isPreviewCurrent \|\| !canAutoFillBoth \|\| !selectedGroomCity \|\| !selectedBrideCity\) return;/);
  assert.match(source, /disabled=\{!canAutoFillBoth\}/);
  const change = section('const handleSourceTextChange', 'const handleParseAndPreview');
  assert.doesNotMatch(change, /onApplyCouple\(/);
});

test('Phase420: previous full birthplace selection and pair-role confirmation remain', () => {
  for (const marker of [
    'couple-groom-full-birthplace', 'couple-bride-full-birthplace',
    'setVerifiedGroomCity(city)', 'setVerifiedBrideCity(city)',
    'couple-role-confirm-checkbox', 'handleSwapGroomBridePreview',
    'onApplyCouple({',
  ]) assert.ok(source.includes(marker), `${marker} feature was lost`);
});
