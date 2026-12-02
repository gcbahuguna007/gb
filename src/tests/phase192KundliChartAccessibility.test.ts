import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KundliChart, computeCollisionFreeHouseLayout, NORTH_INDIAN_HOUSE_CENTERS } from '../components/KundliChart.tsx';
import type { HouseCusp } from '../engine/astronomy.ts';

const isInsideHouse = (houseNumber: number, point: { x: number; y: number }) => {
  const center = NORTH_INDIAN_HOUSE_CENTERS[houseNumber].center;
  const boxType = NORTH_INDIAN_HOUSE_CENTERS[houseNumber].boxType;
  if (boxType === 'topTri') return point.y >= 0 && point.y <= 100 && Math.abs(point.x - center.x) <= 100 - point.y;
  if (boxType === 'bottomTri') return point.y >= 300 && point.y <= 400 && Math.abs(point.x - center.x) <= point.y - 300;
  if (boxType === 'sideTri') {
    const limit = 100 - Math.abs(point.y - center.y);
    return houseNumber === 3 || houseNumber === 5 ? point.x <= limit && point.x >= 0 : point.x >= 400 - limit && point.x <= 400;
  }
  return Math.abs(point.x - center.x) + Math.abs(point.y - center.y) <= 100;
};

test('Phase192: densely occupied houses keep every graha label inside its North Indian chart house', () => {
  for (let house = 1; house <= 12; house++) {
    for (let count = 8; count <= 11; count++) {
      const layout = computeCollisionFreeHouseLayout(house, count);
      assert.equal(layout.planetPositions.length, count, `House ${house}: no planet may disappear`);
      assert.ok(layout.planetFontSizePx >= 9 && layout.planetFontSizePx < 12.5);
      for (const [index, point] of layout.planetPositions.entries()) {
        assert.ok(isInsideHouse(house, point), `House ${house}, count ${count}, label ${index}: ${JSON.stringify(point)} outside chart house`);
        assert.ok(Math.hypot(point.x - layout.rashiPos.x, point.y - layout.rashiPos.y) >= 17,
          `House ${house}, count ${count}: planet overlaps Rashi number`);
        for (const later of layout.planetPositions.slice(index + 1)) {
          assert.ok(Math.hypot(point.x - later.x, point.y - later.y) >= 11.5,
            `House ${house}, count ${count}: planet labels have duplicate centers`);
        }
      }
    }
  }
});

test('Phase192: the existing common low-density Kundli layout is preserved', () => {
  assert.deepEqual(computeCollisionFreeHouseLayout(2, 2).planetPositions, [{ x: 65, y: 29 }, { x: 135, y: 29 }]);
  assert.deepEqual(computeCollisionFreeHouseLayout(3, 1).planetPositions, [{ x: 42, y: 109.5 }]);
  assert.deepEqual(computeCollisionFreeHouseLayout(7, 0).planetPositions, []);
});

test('Phase192: interactive Kundli houses expose semantic buttons, keyboard access and selected state', () => {
  const markup = renderToStaticMarkup(React.createElement(KundliChart, {
    planets: [],
    ascendant: { signIndex: 0 } as HouseCusp,
    chartTitle: 'जन्म कुंडली',
    overlayMode: 'natal-lagna',
    onHouseClick: () => {},
    selectedHouseNumber: 3
  }));
  assert.match(markup, /role="group" aria-label="उत्तर भारतीय कुंडली — जन्म कुंडली"/);
  assert.equal((markup.match(/role="button"/g) || []).length, 12);
  assert.equal((markup.match(/tabindex="0"/g) || []).length, 12);
  assert.match(markup, /aria-label="3वाँ भाव, राशि 3" aria-pressed="true"/);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);

  const source = readFileSync('src/components/KundliChart.tsx', 'utf8');
  assert.match(source, /e\.key !== 'Enter' && e\.key !== ' '/);
  assert.match(source, /e\.preventDefault\(\)/);
  assert.match(source, /group-focus-visible:stroke/);
});

test('Phase192: read-only Kundli remains a named, non-interactive image', () => {
  const markup = renderToStaticMarkup(React.createElement(KundliChart, {
    planets: [],
    ascendant: { signIndex: 0 } as HouseCusp
  }));
  assert.match(markup, /role="img" aria-label="उत्तर भारतीय कुंडली"/);
  assert.doesNotMatch(markup, /role="button"/);
});

test('Phase192: native Android upgrade has a newer version with the same app identity', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 13);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});

test('Phase192: only Kundli slides with actual house actions advertise clickable houses', () => {
  const manager = readFileSync('src/components/KundliManagerView.tsx', 'utf8');
  assert.match(manager, /onHouseClick=\{activeChartTab === 'paramparik' \|\| activeChartTab === 'lagna' \? handleHouseClick : undefined\}/);
});
