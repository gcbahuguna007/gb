import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HOME_TOOL_CATEGORIES,
  distinctHomeTools,
  groupHomeTools,
  matchesHomeToolSearch,
  type HomeDirectoryTool
} from '../engine/homeDashboardEngine.ts';

const tools: HomeDirectoryTool[] = [
  { id: 'btr', title: 'जन्म समय शोधन (BTR)', category: 'research', searchAliases: 'birth time rectification' },
  { id: 'backup', title: 'बैकअप', category: 'publishing', searchAliases: 'Backup Restore' },
  { id: 'btr', title: 'जन्म समय शोधन (BTR)', category: 'research' },
  { id: 'audit', title: 'ऑडिट व सत्यापन', category: 'system', searchAliases: 'audit health' },
  { id: 'eclipse', title: 'ग्रहण अधिकार', category: 'research', searchAliases: 'eclipse' }
];

describe('कार्यक्रम 76 — responsive home and unique tool directory', () => {
  it('each tool is shown only once, in one category; old order is retained within groups', () => {
    assert.deepEqual(distinctHomeTools(tools).map((tool) => tool.id), ['btr', 'backup', 'audit', 'eclipse']);
    const groups = groupHomeTools(tools);
    assert.deepEqual(groups.map((group) => group.id), ['research', 'publishing', 'system']);
    assert.deepEqual(groups[0].tools.map((tool) => tool.id), ['btr', 'eclipse']);
    assert.equal(groups.flatMap((group) => group.tools).length, 4);
    assert.deepEqual(HOME_TOOL_CATEGORIES.map(group => group.id), ['main', 'research', 'publishing', 'system']);
    // The sample has no main tool; empty categories must not render.
    assert.equal(groups.length, 3);
  });

  it('searches Devanagari, common English words, and case-insensitive aliases', () => {
    assert.equal(matchesHomeToolSearch(tools[0], '  जन्म  समय  '), true);
    assert.equal(matchesHomeToolSearch(tools[0], 'BIRTH-TIME'), true);
    assert.equal(matchesHomeToolSearch(tools[1], 'restore'), true);
    assert.equal(matchesHomeToolSearch(tools[3], 'eclipse'), false);
  });

  it('keeps the original seven home routes and five bottom navigation tabs', () => {
    const hub = readFileSync('src/components/HomePageHub.tsx', 'utf8');
    const nav = readFileSync('src/components/BottomNavigationBar.tsx', 'utf8');
    const app = readFileSync('src/App.tsx', 'utf8');
    for (const screen of ['kundli', 'matching', 'panchang', 'muhurat', 'disha', 'sankalp', 'post-studio']) {
      assert.match(hub, new RegExp(`id: '${screen}'`));
      assert.match(app, new RegExp(`currentScreen === '${screen}'`));
    }
    for (const screen of ['home', 'matching', 'panchang', 'disha', 'sankalp']) {
      assert.match(nav, new RegExp(`id: '${screen}'`));
    }
    assert.match(hub, /data-testid=\{`home-tool-group-\$\{group\.id\}`\}/);
    assert.match(hub, /role="dialog"/);
    assert.match(hub, /onEscape/);
    assert.match(hub, /jyotish_home_setting_back/);
    // Prashna is discoverable as research, while the birth form also offers its tab.
    assert.match(hub, /id: 'prashna', title: 'प्रश्न ज्योतिष', category: 'research'/);
    assert.doesNotMatch(hub, /id: 'category-formula'/);
  });

  it('keeps customization and backup available while avoiding duplicate home-header shortcuts', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    assert.match(app, /data-testid="app-header-customize-btn"/);
    assert.match(app, /data-testid="app-header-backup-btn"/);
    const hub = readFileSync('src/components/HomePageHub.tsx', 'utf8');
    for (const id of ['customize', 'btr', 'audit', 'backup', 'eclipse']) {
      assert.match(hub, new RegExp(`id: '${id}'`));
    }
    assert.doesNotMatch(hub, /id: 'pdf'/);
    assert.match(hub, /onOpenBackup/);
    assert.match(app, /isHomeSettingOpen/);
    assert.match(app, /onSettingOpenChange=\{setIsHomeSettingOpen\}/);
    assert.match(app, /window\.dispatchEvent\(new Event\('jyotish_home_setting_back'\)\)/);
  });
});
