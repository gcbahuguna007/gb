/**
 * Unit Tests for Advanced Setting Tab in KundliManagerView and HomePageHub
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Advanced Setting Tab Acceptance Criteria', async (t) => {
  const kundliViewPath = path.resolve('src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

  const homePageHubPath = path.resolve('src/components/HomePageHub.tsx');
  const homePageHubSource = fs.readFileSync(homePageHubPath, 'utf8');

  const customizationEnginePath = path.resolve('src/engine/customizationEngine.ts');
  const customizationEngineSource = fs.readFileSync(customizationEnginePath, 'utf8');

  await t.test('1. Setting tab is registered in KundliManagerView LEVEL2_MAIN_CATEGORIES and d1FeatureButtons', () => {
    assert.ok(
      kundliViewSource.includes("key: 'Setting', label: 'सेटिंग'"),
      'KundliManagerView must include Setting in LEVEL2_MAIN_CATEGORIES'
    );
    assert.ok(
      kundliViewSource.includes("key: 'Setting', title: 'सेटिंग', targetTab: 'Setting'"),
      'KundliManagerView must include Setting in d1FeatureButtons'
    );
    assert.ok(
      customizationEngineSource.includes("'Setting'"),
      'DEFAULT_KUNDLI_CATEGORY_ORDER must contain Setting'
    );
  });

  await t.test('2. KundliManagerView Setting section contains 4 advanced sub-tabs', () => {
    assert.ok(
      kundliViewSource.includes('data-testid="d1-section-setting"'),
      'Must contain d1-section-setting container'
    );
    assert.ok(
      kundliViewSource.includes('data-testid="kundli-setting-subtab-grid"'),
      'Must contain sub-tab selector grid'
    );

    const subTabs = [
      { id: 'ayanamsha', label: 'अयनांश व पद्धति' },
      { id: 'display', label: 'चार्ट व दृश्य' },
      { id: 'dasha_standards', label: 'दशा व वर्षमान' },
      { id: 'record', label: 'जातक अभिलेख' }
    ];

    for (const sub of subTabs) {
      assert.ok(
        kundliViewSource.includes(`key: '${sub.id}'`),
        `Sub-tab key ${sub.id} must exist`
      );
      assert.ok(
        kundliViewSource.includes(sub.label),
        `Sub-tab label ${sub.label} must exist in KundliManagerView`
      );
    }
  });

  await t.test('3. KundliManagerView Setting provides calculation controls for Ayanamsha, House System, and Nodes', () => {
    assert.ok(
      kundliViewSource.includes('data-testid="setting-ayanamsha-selector"'),
      'Must provide Ayanamsha switcher'
    );
    assert.ok(
      kundliViewSource.includes('data-testid="setting-housesystem-selector"'),
      'Must provide House System switcher'
    );
    assert.ok(
      kundliViewSource.includes('data-testid="setting-nodetype-selector"'),
      'Must provide Node Type switcher'
    );
    assert.ok(
      kundliViewSource.includes('WholeSign') && kundliViewSource.includes('Placidus') && kundliViewSource.includes('Equal'),
      'Must support standard Vedic/KP house systems'
    );
    assert.ok(
      kundliViewSource.includes('Lahiri') && kundliViewSource.includes('KP') && kundliViewSource.includes('Raman'),
      'Must support major Ayanamshas'
    );
  });

  await t.test('4. HomePageHub Setting section has search, compact quick actions, and collapsible advanced groups', () => {
    assert.ok(homePageHubSource.includes('data-testid="setting-tools-search-input"'));
    assert.ok(homePageHubSource.includes('data-testid="settings-quick-tools"'));
    assert.ok(homePageHubSource.includes('data-testid="settings-advanced-toggle"'));
    assert.ok(homePageHubSource.includes('data-testid={`settings-group-toggle-${group.id}`}'));
    assert.ok(!homePageHubSource.includes('setting-cat-filter-'));
  });

  await t.test('5. Secondary tools are preserved in HomePageHub with rich descriptions', () => {
    const requiredTools = [
      'customize',
      'audit',
      'backup'
    ];

    for (const toolId of requiredTools) {
      assert.ok(
        homePageHubSource.includes('data-testid={`home-tool-${tool.id}`}'),
        'home-tool ID interpolation must exist in secondary tools list'
      );
      assert.ok(
        homePageHubSource.includes(`id: '${toolId}'`),
        `SETTING_TOOLS must contain tool id '${toolId}'`
      );
    }

    assert.doesNotMatch(homePageHubSource, /id: 'pdf'/);
    // Kundli owns a dedicated Prashna tab; research directory can also route there.
    assert.ok(
      !homePageHubSource.includes("title: 'प्रश्न कुण्डली'"),
      'Prashna must be removed from setting tools list'
    );
    assert.ok(
      kundliViewSource.includes('kundli-prashna-tab-btn'),
      'Prashna Kundli tab must be present in KundliManagerView'
    );
  });

  await t.test('6. Clicking Setting opens a dedicated new full-screen view in HomePageHub and KundliManagerView', () => {
    assert.ok(
      homePageHubSource.includes('data-testid="setting-fullscreen-page"') &&
        homePageHubSource.includes('fixed inset-0'),
      'HomePageHub Setting must render a full-screen overlay page when clicked'
    );
    assert.ok(
      homePageHubSource.includes('data-testid="setting-fullscreen-back-btn"'),
      'HomePageHub full-screen Setting must include a back button'
    );
    assert.ok(
      kundliViewSource.includes('data-testid="kundli-setting-fullscreen-back-btn"') &&
        kundliViewSource.includes('fixed inset-0'),
      'KundliManagerView Setting must open as a full-screen page with a back button'
    );
  });

  await t.test('7. New backups require a strong passphrase, with V1 PIN read support', async () => {
    const {
      BACKUP_PASSWORD_LENGTH,
      isValidBackupPassword,
      isLegacyBackupPin,
      createEncryptedBackup,
      readEncryptedBackup
    } = await import('../engine/secureBackupEngine.ts');

    assert.equal(BACKUP_PASSWORD_LENGTH, 12);
    assert.equal(isValidBackupPassword('1234'), false);
    assert.equal(isValidBackupPassword('0000'), false);
    assert.equal(isValidBackupPassword('9876'), false);
    assert.equal(isValidBackupPassword('123'), false, '3 digits must be rejected');
    assert.equal(isValidBackupPassword('12345'), false, '5 digits must be rejected');
    assert.equal(isValidBackupPassword('abcd'), false, 'Non-numeric 4 chars must be rejected');
    assert.equal(isLegacyBackupPin('1234'), true, 'Legacy PIN must remain supported for restore');
    assert.equal(isValidBackupPassword('Ganesh!Secure2026'), true);

    const envelope = await createEncryptedBackup({ jyotish_kundli_test: '{"name":"Ganesh"}' }, 'Ganesh!Secure2026');
    assert.equal(envelope.format, 'jyotish-aes-gcm');
    assert.equal(envelope.version, 2);
    assert.equal(envelope.iterations, 600000);
    const decrypted = await readEncryptedBackup(envelope, 'Ganesh!Secure2026');
    assert.equal(decrypted.data.jyotish_kundli_test, '{"name":"Ganesh"}');

    await assert.rejects(
      () => createEncryptedBackup({ jyotish_kundli_test: '1' }, '123'),
      /12 अक्षरों/
    );

    const backupViewSource = fs.readFileSync(path.resolve('src/components/BackupRestoreCenter.tsx'), 'utf8');
    assert.ok(
      backupViewSource.includes('बैकअप पासफ़्रेज़:'),
      'BackupRestoreCenter must display passphrase label in Hindi'
    );
    assert.ok(
      backupViewSource.includes('maxLength={128}') && backupViewSource.includes('inputMode="text"'),
      'BackupRestoreCenter input must accept long passphrases'
    );
  });
});

