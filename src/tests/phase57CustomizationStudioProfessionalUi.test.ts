import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPONENT_METADATA,
  createDefaultCustomizationConfig,
  getPresetComponentTokens,
  validateAndMigrateCustomizationConfig
} from '../engine/customizationEngine.ts';

const source = fs.readFileSync(
  path.resolve(process.cwd(), 'src/components/AppCustomizationStudio.tsx'),
  'utf8'
);

describe('Phase 57 — mobile-first professional customization studio', () => {
  it('keeps the four original actions and preview switch in a touch-friendly grid', () => {
    for (const id of [
      'customize-apply-btn',
      'customize-save-btn',
      'customize-undo-btn',
      'customize-reset-btn',
      'customize-live-preview-toggle'
    ]) {
      assert.ok(source.includes(`data-testid="${id}"`), `${id} missing`);
    }
    assert.match(source, /grid grid-cols-2 sm:flex sm:flex-wrap/);
    assert.match(source, /saveCustomization\(\)/);
    assert.match(source, /undoCustomization\(\)/);
    assert.match(source, /resetToDefault\(\)/);
    assert.match(source, /applyPreview\(\)/);
  });

  it('presents all 11 components as readable responsive cards with selection state', () => {
    assert.equal(COMPONENT_METADATA.length, 11);
    assert.match(source, /COMPONENT_METADATA\.map\(meta =>/);
    assert.match(source, /grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4/);
    assert.match(source, /aria-pressed=\{isSel\}/);
    assert.match(source, /min-h-\[76px\]/);
    assert.match(source, /break-words min-w-0/);
    assert.ok(source.includes('selected-component-mini-preview'));
  });

  it('groups the original 9 controls into four sizes and five spacing/alignment options', () => {
    assert.ok(source.includes('size-controls-dimensions'));
    assert.ok(source.includes('size-controls-spacing'));
    assert.ok(source.includes('role="tabpanel"'));
    const dimensionsStart = source.indexOf('aria-label="आकार व फ़ॉन्ट नियंत्रण"');
    const spacingStart = source.indexOf('aria-label="स्पेसिंग व संरेखण नियंत्रण"');
    const sectionEnd = source.indexOf('{/* SECTION 2: REORDER COMPONENTS', spacingStart);
    assert.ok(dimensionsStart > 0 && spacingStart > dimensionsStart && sectionEnd > spacingStart);
    const dimensionsSource = source.slice(dimensionsStart, spacingStart);
    const spacingSource = source.slice(spacingStart, sectionEnd);
    for (const name of ['width-scale', 'height-px', 'font-size-px', 'icon-size-px']) {
      assert.ok(dimensionsSource.includes(`control-${name}`), `${name} not in dimensions`);
    }
    for (const name of ['padding-px', 'spacing-px', 'radius-px', 'halign-', 'valign-']) {
      assert.ok(spacingSource.includes(`control-${name}`), `${name} not in spacing/alignment`);
    }
  });

  it('retains full/individual presets and editable values without changing calculation engines', () => {
    for (const preset of ['small', 'medium', 'large'] as const) {
      assert.ok(source.includes(`global-preset-${'$'}{preset}`));
      assert.ok(source.includes(`component-preset-${'$'}{preset}`));
      const tokens = getPresetComponentTokens('tabs', preset);
      assert.ok(tokens.heightPx >= 30 && tokens.heightPx <= 64);
    }
    const defaults = createDefaultCustomizationConfig();
    const migrated = validateAndMigrateCustomizationConfig(defaults);
    assert.deepEqual(migrated.componentStyles, defaults.componentStyles);
    assert.match(source, /preset: 'custom' as const/);
    assert.ok(source.includes('customize-live-preview-box'));
    assert.ok(source.includes('बदलाव सेव करें'));
  });
});
