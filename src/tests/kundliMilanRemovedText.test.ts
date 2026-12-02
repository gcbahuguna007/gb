import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('KundliMatchmakingView: verified removal of specified redundant text elements', () => {
  const filePath = path.resolve('src/components/KundliMatchmakingView.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  // 1. "जन्म विवरण से मिलान (तिथि, समय, स्थान)" must not be present
  assert.ok(
    !content.includes('जन्म विवरण से मिलान (तिथि, समय, स्थान)'),
    'Must not include "जन्म विवरण से मिलान (तिथि, समय, स्थान)"'
  );

  // 2. "नक्षत्र एवं चरण से सीधा मिलान (पंचांग सत्यापन)" must not be present
  assert.ok(
    !content.includes('नक्षत्र एवं चरण से सीधा मिलान (पंचांग सत्यापन)'),
    'Must not include "नक्षत्र एवं चरण से सीधा मिलान (पंचांग सत्यापन)"'
  );

  // 3. Moon badges in card headers: "चन्द्र: {groomProfile.moonSignHindi}" must not be present
  assert.ok(
    !content.includes('चन्द्र: {groomProfile.moonSignHindi}'),
    'Groom card header must not contain redundant moon badge'
  );
  assert.ok(
    !content.includes('चन्द्र: {brideProfile.moonSignHindi}'),
    'Bride card header must not contain redundant moon badge'
  );

  // 4. Clean Groom and Bride cards exist
  assert.ok(content.includes('वर विवरण'), 'Must retain वर विवरण');
  assert.ok(content.includes('कन्या विवरण'), 'Must retain कन्या विवरण');

  // 5. Ashtakoot 36-guna calculation & Manglik status retained in main summary box
  assert.ok(content.includes('matchResult.totalPointsObtained'), 'Must retain 36 Guna score in main summary');
  assert.ok(content.includes('36 गुण तालिका'), 'Must retain 36 गुण तालिका tab');
});
