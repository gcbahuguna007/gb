import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyFonts, checkFontAsset } from '../../scripts/verify-phase285-fonts.mjs';
import { allowsChartExportMenu, isRestrictedInlineExportLabel } from '../engine/exportMenuPolicy.ts';

const required = [
  'public/fonts/NotoSansDevanagari-Regular.ttf',
  'public/assets/fonts/NotoSansDevanagari-Variable.woff2',
  'public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2',
];

test('offline font preflight rejects missing, truncated and fake fonts', () => {
  const root = mkdtempSync(join(tmpdir(), 'jgb-font-check-'));
  try {
    assert.equal(verifyFonts(root).length, 3);
    for (const file of required) {
      const p = join(root, file);
      mkdirSync(join(p, '..'), { recursive: true });
      writeFileSync(p, Buffer.alloc(1500, 0));
      assert.notEqual(checkFontAsset(root, file), null);
      const header = file.endsWith('.woff2') ? Buffer.from('wOF2') : Buffer.from([0, 1, 0, 0]);
      const candidate = Buffer.alloc(8192, 1); header.copy(candidate);
      writeFileSync(p, candidate);
      assert.notEqual(checkFontAsset(root, file), null, 'केवल सही magic bytes वाला नकली फ़ॉन्ट स्वीकार नहीं होना चाहिए');
    }
    assert.equal(verifyFonts(root).length, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('three-dot access remains only for Kundli and Milan', () => {
  for (const screen of ['kundli','matching']) assert.equal(allowsChartExportMenu(screen), true);
  for (const screen of ['home','pdf','panchang','sutra','numerology']) assert.equal(allowsChartExportMenu(screen), false);
  assert.equal(isRestrictedInlineExportLabel('AI कॉपी'), true);
  assert.equal(isRestrictedInlineExportLabel('अध्ययन PDF डाउनलोड'), true);
  assert.equal(isRestrictedInlineExportLabel('सादा पाठ कॉपी'), false);
});

test('dynamic legacy-button text changes are watched; TSX test included', () => {
  const policy = readFileSync(new URL('../engine/exportMenuPolicy.ts', import.meta.url), 'utf8');
  assert.match(policy, /characterData: true/);
  assert.match(policy, /data-export-prev-aria-hidden/);
  assert.match(policy, /data-approved-export-menu/);
  const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  assert.match(scripts.test, /src\/tests\/\*\.test\.tsx/);
  assert.ok(scripts['verify:fonts']);
});
