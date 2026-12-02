import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  DEFAULT_HOME_SECONDARY_TOOLS_ORDER,
  DEFAULT_BOTTOM_NAV_ORDER,
  sanitizeOrderedIds,
  sortItemsByCustomOrder
} from '../engine/customizationEngine.ts';

const source = (file: string) => readFileSync(file, 'utf8');

describe('Phase 64 — unused code removal, unique routes and saved customization', () => {
  it('the settings and navigation default IDs reflect only available buttons', () => {
    assert.deepEqual(DEFAULT_HOME_SECONDARY_TOOLS_ORDER,
      ['customize', 'btr', 'audit', 'backup', 'eclipse']);
    assert.deepEqual(DEFAULT_BOTTOM_NAV_ORDER,
      ['home', 'matching', 'panchang', 'disha', 'sankalp']);
    assert.equal(new Set(DEFAULT_HOME_SECONDARY_TOOLS_ORDER).size, DEFAULT_HOME_SECONDARY_TOOLS_ORDER.length);
    assert.equal(new Set(DEFAULT_BOTTOM_NAV_ORDER).size, DEFAULT_BOTTOM_NAV_ORDER.length);
    const hub = source('src/components/HomePageHub.tsx');
    for (const id of DEFAULT_HOME_SECONDARY_TOOLS_ORDER) {
      assert.match(hub, new RegExp(`id: '${id}'`));
    }
    assert.doesNotMatch(hub, /id: 'pdf'/);
  });

  it('saved user order affects both settings tools and bottom navigation', () => {
    const hub = source('src/components/HomePageHub.tsx');
    const nav = source('src/components/BottomNavigationBar.tsx');
    const studio = source('src/components/AppCustomizationStudio.tsx');
    assert.match(hub, /sortItemsByCustomOrder\(SETTING_TOOLS, item => item\.id, activeConfig\.homeSecondaryToolsOrder\)/);
    assert.match(hub, /orderedSettingTools\.filter/);
    assert.match(nav, /sortItemsByCustomOrder\(BOTTOM_NAV_TABS, item => item\.id, activeConfig\.bottomNavOrder\)/);
    assert.match(nav, /orderedTabs\.map/);
    assert.match(studio, /key: 'homeSecondaryToolsOrder'/);
    assert.match(studio, /key: 'bottomNavOrder'/);
    const items = [{ id: 'btr' }, { id: 'backup' }, { id: 'audit' }];
    assert.deepEqual(sortItemsByCustomOrder(items, item => item.id, ['backup', 'btr', 'audit']),
      [{ id: 'backup' }, { id: 'btr' }, { id: 'audit' }]);
  });

  it('upgrades old preferences by removing invalid and repeated IDs, preserving valid choices', () => {
    const old = ['prashna', 'pdf', 'pdf', 'btr', 'audit', 'cosmic-time'];
    const upgraded = sanitizeOrderedIds(old, DEFAULT_HOME_SECONDARY_TOOLS_ORDER);
    assert.deepEqual(new Set(upgraded), new Set(DEFAULT_HOME_SECONDARY_TOOLS_ORDER));
    assert.equal(upgraded.includes('pdf'), false, 'legacy PDF Settings entry must be removed');
    assert.equal(upgraded.includes('prashna'), false, 'obsolete Settings IDs must be removed');
    assert.ok(upgraded.indexOf('btr') < upgraded.indexOf('audit'));
    assert.equal(upgraded.length, DEFAULT_HOME_SECONDARY_TOOLS_ORDER.length);
    const oldNav = ['home', 'kundli', 'panchang', 'muhurat', 'post-studio'];
    const upgradedNav = sanitizeOrderedIds(oldNav, DEFAULT_BOTTOM_NAV_ORDER);
    assert.deepEqual(new Set(upgradedNav), new Set(DEFAULT_BOTTOM_NAV_ORDER));
    assert.ok(upgradedNav.indexOf('home') < upgradedNav.indexOf('panchang'));
  });

  it('removes only verified orphan sources and the redundant home actions', () => {
    for (const removed of [
      'src/utils/analogClockTimeUtil.ts',
      'src/engine/kundliLargeArchive.ts',
      'src/engine/pdfVectorExportModes.ts',
      'src/engine/trueTypeGlyphOutlines.ts'
    ]) assert.equal(existsSync(removed), false, `${removed} should not be bundled`);
    const hub = source('src/components/HomePageHub.tsx');
    assert.doesNotMatch(hub, /data-testid="home-quick-eclipse-adhikar"/);
    assert.doesNotMatch(hub, /data-testid="home-open-customize-btn"/);
    assert.doesNotMatch(hub, /data-testid="home-setting-tab-toggle"/);
    assert.match(hub, /data-testid="setting-fullscreen-back-btn"/);
    assert.match(hub, /id: 'eclipse'/);
    assert.match(hub, /id: 'customize'/);
    assert.match(hub, /id: 'btr'/);
    assert.match(hub, /onClick: onOpenBTR/);
    assert.equal(existsSync('src/engine/astronomyConsistencyAudit.ts'), true);
    assert.equal(existsSync('src/engine/astrologySourceGate.ts'), true);
  });

  it('keeps the homepage and settings location pickers independent', () => {
    const hub = source('src/components/HomePageHub.tsx');
    assert.match(hub, /\[isHomeLocationPickerOpen, setIsHomeLocationPickerOpen\]/);
    assert.match(hub, /\[isSettingLocationPickerOpen, setIsSettingLocationPickerOpen\]/);
    assert.match(hub, /isOpen=\{isSettingLocationPickerOpen\}/);
    assert.match(hub, /isOpen=\{isHomeLocationPickerOpen\}/);
    assert.doesNotMatch(hub, /isDefaultLocationPickerOpen/);
    assert.match(hub, /setIsSettingLocationPickerOpen\(false\)/);
  });
});
