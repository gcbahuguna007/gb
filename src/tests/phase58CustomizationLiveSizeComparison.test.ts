import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateSizeDifference } from '../engine/customizationSizeComparison.ts';
import { LiveComponentSizeSample } from '../components/AppCustomizationStudio.tsx';
import { getPresetComponentTokens } from '../engine/customizationEngine.ts';

const ui = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AppCustomizationStudio.tsx'), 'utf8');

describe('Phase 58 — precise before/after live size comparison', () => {
  it('calculates absolute and relative growth against the saved value', () => {
    assert.deepEqual(calculateSizeDifference(12, 18), { delta: 6, relativePercent: 50, direction: 'increased' });
    assert.deepEqual(calculateSizeDifference(100, 120), { delta: 20, relativePercent: 20, direction: 'increased' });
  });

  it('calculates shrinkage and unchanged settings without invented increments', () => {
    assert.deepEqual(calculateSizeDifference(20, 12), { delta: -8, relativePercent: 40, direction: 'decreased' });
    assert.deepEqual(calculateSizeDifference(24, 24), { delta: 0, relativePercent: 0, direction: 'unchanged' });
    assert.deepEqual(calculateSizeDifference(0, 10), { delta: 10, relativePercent: null, direction: 'increased' });
  });

  it('shows a responsive saved and draft sample together and keeps it visible when scrolling', () => {
    assert.match(ui, /savedConfig\.componentStyles\[selectedComponent\]/);
    assert.match(ui, /data-testid="before-after-live-size-preview"/);
    assert.match(ui, /data-testid="saved-size-sample"/);
    assert.match(ui, /data-testid="draft-size-sample"/);
    assert.match(ui, /sticky top-2 z-20 sm:static/);
    assert.match(ui, /tokens=\{savedCompTokens\}/);
    assert.match(ui, /tokens=\{activeCompTokens\}/);
  });

  it('renders un-clamped actual px text/icon/tab samples that respond to slider changes', () => {
    assert.match(ui, /width: Math\.round\(110 \* tokens\.widthScale \/ 100\)/);
    assert.match(ui, /flexShrink: 0/);
    assert.match(ui, /minHeight: tokens\.heightPx/);
    assert.match(ui, /fontSize: tokens\.fontSizePx/);
    assert.match(ui, /width: tokens\.iconSizePx, height: tokens\.iconSizePx/);
    assert.match(ui, /component === 'tabs' \|\| component === 'navbars'/);
    assert.ok(!ui.includes('Math.min(activeCompTokens.fontSizePx, 16)'), 'font must not be artificially capped in the preview');

    const savedTokens = getPresetComponentTokens('tabs', 'small');
    const largerTokens = { ...savedTokens, fontSizePx: 22, iconSizePx: 36, heightPx: 60, widthScale: 130 };
    const beforeHtml = renderToStaticMarkup(React.createElement(LiveComponentSizeSample, { component: 'tabs', tokens: savedTokens }));
    const afterHtml = renderToStaticMarkup(React.createElement(LiveComponentSizeSample, { component: 'tabs', tokens: largerTokens }));
    assert.match(afterHtml, /font-size:22px/);
    assert.match(afterHtml, /width:143px/);
    assert.match(afterHtml, /min-height:60px/);
    assert.match(afterHtml, /width:36;height:36|width:36px;height:36px/);
    assert.notEqual(beforeHtml, afterHtml, 'a live tab sample must change with its tokens');
  });

  it('labels all seven numeric controls with their saved value and change', () => {
    for (const field of ['widthScale', 'heightPx', 'fontSizePx', 'iconSizePx', 'paddingPx', 'spacingPx', 'cornerRadiusPx']) {
      assert.ok(ui.includes(`field="${field}"`), `${field} is missing a size-difference label`);
    }
    assert.match(ui, /data-testid=\{`size-difference-\$\{field\}`\}/);
    assert.match(ui, /'↑ बढ़ा' : '↓ घटा'/);
    assert.match(ui, /onChange=\{e => handleTokenChange\('fontSizePx', Number\(e\.target\.value\)\)\}/);
  });
});
