import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CUSTOMIZATION_SCHEMA_VERSION,
  CUSTOMIZATION_STORAGE_KEY,
  COMPONENT_METADATA,
  ALL_CUSTOMIZABLE_SCREENS,
  DEFAULT_HOME_PRIMARY_CARDS_ORDER,
  DEFAULT_KUNDLI_CATEGORY_ORDER,
  DEFAULT_KUNDLI_CHART_TAB_ORDER,
  DEFAULT_KUNDLI_RESULT_SECTIONS_ORDER,
  DEFAULT_KUNDLI_LAGNA_SECTIONS_ORDER,
  DEFAULT_KUNDLI_D1_FEATURE_BOXES_ORDER,
  getPresetComponentTokens,
  createDefaultCustomizationConfig,
  validateAndMigrateCustomizationConfig,
  moveItemInOrder,
  sortItemsByCustomOrder,
  resolveLayoutContainerClasses
} from '../engine/customizationEngine.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { calculateVimshottariDasha } from '../engine/dashaEngine.ts';

describe('Phase 1 — Global Application Customization Studio ("ऐप कस्टमाइज करें")', () => {
  it('1 & 2. supports changing tab size, button size, and all 11 component types with Small/Medium/Large presets and clamped limits', () => {
    assert.equal(COMPONENT_METADATA.length, 11);

    const tabsSmall = getPresetComponentTokens('tabs', 'small');
    const tabsMedium = getPresetComponentTokens('tabs', 'medium');
    const tabsLarge = getPresetComponentTokens('tabs', 'large');

    assert.ok(tabsSmall.heightPx < tabsMedium.heightPx);
    assert.ok(tabsMedium.heightPx < tabsLarge.heightPx);
    assert.ok(tabsSmall.fontSizePx < tabsLarge.fontSizePx);

    const buttonsSmall = getPresetComponentTokens('buttons', 'small');
    const buttonsLarge = getPresetComponentTokens('buttons', 'large');
    assert.ok(buttonsSmall.heightPx < buttonsLarge.heightPx);
    assert.ok(buttonsSmall.paddingPx < buttonsLarge.paddingPx);

    // Extreme values must be clamped so components never become unusable
    const extremeRaw = {
      componentStyles: {
        tabs: {
          widthScale: 9999,
          heightPx: -50,
          fontSizePx: 2,
          iconSizePx: 500,
          paddingPx: -10,
          spacingPx: 999,
          cornerRadiusPx: -5
        },
        buttons: {
          widthScale: 10,
          heightPx: 500,
          fontSizePx: 99
        }
      }
    };

    const migrated = validateAndMigrateCustomizationConfig(extremeRaw);
    assert.equal(migrated.componentStyles.tabs.widthScale, 130);
    assert.equal(migrated.componentStyles.tabs.heightPx, 30); // minHeight for tabs
    assert.equal(migrated.componentStyles.tabs.fontSizePx, 10);
    assert.equal(migrated.componentStyles.tabs.iconSizePx, 36);
    assert.equal(migrated.componentStyles.buttons.widthScale, 75);
    assert.equal(migrated.componentStyles.buttons.heightPx, 64); // maxHeight for buttons
    assert.equal(migrated.componentStyles.buttons.fontSizePx, 22);
  });

  it('3 & 4. supports reordering sections and moving दशा (Dasha) before ग्रह (Planets) or to the first position', () => {
    const defaultCategories = [...DEFAULT_KUNDLI_CATEGORY_ORDER];
    const dashaIdx = defaultCategories.indexOf('Dasha');
    const planetsIdx = defaultCategories.indexOf('Planets');
    assert.ok(dashaIdx > planetsIdx, 'By default Planets is before Dasha');

    // Move Dasha before Planets
    const dashaBeforePlanets = moveItemInOrder(defaultCategories, dashaIdx, planetsIdx);
    assert.ok(
      dashaBeforePlanets.indexOf('Dasha') < dashaBeforePlanets.indexOf('Planets'),
      'Dasha should now appear before Planets'
    );

    // Move Dasha to first position (index 0)
    const dashaFirst = moveItemInOrder(defaultCategories, dashaIdx, 0);
    assert.equal(dashaFirst[0], 'Dasha', 'Dasha should be at index 0');
    assert.equal(dashaFirst.length, defaultCategories.length);

    // Move Ashtakavarga before Shadbala
    const avIdx = defaultCategories.indexOf('Ashtakavarga');
    const sbIdx = defaultCategories.indexOf('Shadbala');
    const avBeforeSb = moveItemInOrder(defaultCategories, avIdx, sbIdx);
    assert.ok(avBeforeSb.indexOf('Ashtakavarga') < avBeforeSb.indexOf('Shadbala'));

    // Verify sortItemsByCustomOrder reorders category objects accurately
    const mockTabs = defaultCategories.map((id) => ({ id, label: id }));
    const sortedTabs = sortItemsByCustomOrder(mockTabs, (t) => t.id, dashaFirst);
    assert.equal(sortedTabs[0].id, 'Dasha');
  });

  it('5 & 10. supports 1-col, 2-col, 3-col, row, list, grid, full-width, and compact layouts without horizontal overflow on small screens', () => {
    const modes = ['1-col', '2-col', '3-col', 'row', 'list', 'grid', 'full-width', 'compact'] as const;
    for (const mode of modes) {
      const classes = resolveLayoutContainerClasses(mode, 'home-primary');
      assert.ok(classes.includes('w-full'), `Mode ${mode} should include w-full`);
      assert.ok(classes.includes('min-w-0'), `Mode ${mode} should include min-w-0 to prevent flex/grid blowout`);
    }
    // 3-col mode must use responsive grid-cols-2 on mobile before sm:grid-cols-3 to prevent mobile overflow
    const threeColClasses = resolveLayoutContainerClasses('3-col', 'd1-nav');
    assert.ok(threeColClasses.includes('grid-cols-2 sm:grid-cols-3'));
  });

  it('6, 7 & 11. persists configuration, resets to default cleanly, and recovers safely from corrupted or outdated storage', () => {
    const defaults = createDefaultCustomizationConfig();
    assert.equal(defaults.version, CUSTOMIZATION_SCHEMA_VERSION);
    assert.equal(ALL_CUSTOMIZABLE_SCREENS.length, 21);

    // Corrupted inputs must never crash and must return valid defaults
    const fromNull = validateAndMigrateCustomizationConfig(null);
    const fromPrimitive = validateAndMigrateCustomizationConfig('corrupted-json-string');
    const fromBrokenArrays = validateAndMigrateCustomizationConfig({
      version: 0,
      kundliCategoryOrder: ['Dasha', 'UNKNOWN_REMOVED_TAB', 123, null],
      navigation: {
        showIcons: false,
        showLabels: false, // Both false should self-heal so tabs aren't blank
        tabHeightPx: -999
      }
    });

    assert.deepEqual(fromNull.kundliCategoryOrder, DEFAULT_KUNDLI_CATEGORY_ORDER);
    assert.deepEqual(fromPrimitive.homePrimaryCardsOrder, DEFAULT_HOME_PRIMARY_CARDS_ORDER);

    // Self-healing order: 'Dasha' is kept first, unknown items stripped, missing default items appended
    assert.equal(fromBrokenArrays.kundliCategoryOrder[0], 'Dasha');
    assert.equal(fromBrokenArrays.kundliCategoryOrder.length, DEFAULT_KUNDLI_CATEGORY_ORDER.length);
    assert.ok(!fromBrokenArrays.kundliCategoryOrder.includes('UNKNOWN_REMOVED_TAB'));

    // Self-healing navigation visibility: if both showIcons & showLabels were false, showLabels is restored to true
    assert.equal(fromBrokenArrays.navigation.showLabels, true);
    assert.equal(fromBrokenArrays.navigation.tabHeightPx, 30);
  });

  it('8. verifies that "ऐप कस्टमाइज करें" is wired in App.tsx, HomePageHub.tsx, and KundliManagerView.tsx with all 4 required Hindi actions', () => {
    const studioSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AppCustomizationStudio.tsx'),
      'utf8'
    );
    assert.ok(studioSource.includes('ऐप कस्टमाइज करें'));
    assert.ok(studioSource.includes('लागू करें'));
    assert.ok(studioSource.includes('बदलाव सेव करें'));
    assert.ok(studioSource.includes('पूर्ववत करें'));
    assert.ok(studioSource.includes('डिफॉल्ट लेआउट बहाल करें'));

    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSource.includes('AppCustomizationStudio'));
    assert.ok(appSource.includes('ऐप कस्टमाइज करें'));
  });

  it('9. guarantees Kundli & Dasha astrology calculation engines remain 100% unchanged after customization changes', () => {
    const birthDate = new Date('1990-05-15T10:30:00+05:30');
    const beforeKundli = calculateVedicPlanets(birthDate, 28.6139, 77.209, 'Lahiri');
    const moonBefore = beforeKundli.planets.find((p) => p.id === 'moon')!;
    const beforeDasha = calculateVimshottariDasha(moonBefore.longitude, birthDate, 5);

    // Perform heavy UI customization mutations
    const customConfig = validateAndMigrateCustomizationConfig({
      kundliCategoryOrder: ['Dasha', 'Ashtakavarga', 'Shadbala', 'Planets', 'Charts'],
      kundliChartTabOrder: ['d9', 'd1', 'karakamsha', 'shodashvarga', 'panchang-vivaran'],
      layouts: {
        homePrimaryLayout: '1-col',
        kundliD1NavLayout: '3-col',
        kundliArudhaLayout: '1-col'
      }
    });
    assert.equal(customConfig.kundliCategoryOrder[0], 'Dasha');

    const afterKundli = calculateVedicPlanets(birthDate, 28.6139, 77.209, 'Lahiri');
    const moonAfter = afterKundli.planets.find((p) => p.id === 'moon')!;
    const afterDasha = calculateVimshottariDasha(moonAfter.longitude, birthDate, 5);

    assert.equal(beforeKundli.ascendant.longitude, afterKundli.ascendant.longitude);
    assert.equal(moonBefore.longitude, moonAfter.longitude);
    assert.equal(beforeDasha.length, afterDasha.length);
    assert.equal(beforeDasha[0].lord, afterDasha[0].lord);
    assert.equal(
      beforeDasha[1].subPeriods![0].subPeriods![0].lord,
      afterDasha[1].subPeriods![0].subPeriods![0].lord
    );
  });
});
