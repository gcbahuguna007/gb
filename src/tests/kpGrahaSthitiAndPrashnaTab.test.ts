import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('KP ग्रह स्थिति Ultra Compact Table & प्रश्न कुंडली Tab Acceptance Criteria', async (t) => {
  const kundliViewPath = path.resolve('src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

  const homePageHubPath = path.resolve('src/components/HomePageHub.tsx');
  const homePageHubSource = fs.readFileSync(homePageHubPath, 'utf8');

  await t.test('1. Kundli Birth Details Screen: "प्रश्नकुंडली" tab is placed between "विवरण पेस्ट करें" and "नया जातक"', () => {
    // Check placement in form header
    const pasteMatch = kundliViewSource.indexOf('<OfflineBirthPaste');
    const prashnaBtnMatch = kundliViewSource.indexOf('data-testid="kundli-prashna-tab-btn"');
    const newJatakMatch = kundliViewSource.indexOf('data-testid="kundli-new-jatak-btn"');

    assert.ok(pasteMatch !== -1, 'OfflineBirthPaste (विवरण पेस्ट करें) must exist in details header');
    assert.ok(prashnaBtnMatch !== -1, '“प्रश्नकुंडली” tab must exist in details header');
    assert.ok(newJatakMatch !== -1, '“+ नया जातक” button must exist in details header');

    assert.ok(
      prashnaBtnMatch > pasteMatch,
      '“प्रश्नकुंडली” tab must be placed after OfflineBirthPaste (विवरण पेस्ट करें)'
    );
    assert.ok(
      newJatakMatch > prashnaBtnMatch,
      '“नया जातक” button must be placed after “प्रश्नकुंडली” tab'
    );
    assert.ok(
      kundliViewSource.includes('<span>प्रश्नकुंडली</span>'),
      'Must display "प्रश्नकुंडली" label on tab button'
    );
  });

  await t.test('2. Kundli Section: Clicking "प्रश्नकुंडली" activates firstScreenMode === "prashna" and renders PrashnaViewer', () => {
    assert.ok(
      kundliViewSource.includes("firstScreenMode === 'prashna'"),
      'Must contain firstScreenMode === "prashna" conditional block'
    );
    assert.ok(
      kundliViewSource.includes('<PrashnaViewer'),
      'Must render PrashnaViewer component when firstScreenMode is prashna'
    );
    assert.ok(
      kundliViewSource.includes('data-testid="prashna-back-to-input-btn"'),
      'Must have back button to return to birth details input'
    );
  });

  await t.test('3. Kundli keeps a Prashna tab and Home research directory may link to the same screen', () => {
    assert.match(kundliViewSource, /data-testid="kundli-prashna-tab-btn"/);
    assert.match(homePageHubSource, /id: 'prashna', title: 'प्रश्न ज्योतिष', category: 'research'/);
    assert.match(homePageHubSource, /onSelectModule\('prashna'\)/);
    // No obsolete, duplicate Settings entry labelled as a separate Kundli module.
    assert.doesNotMatch(homePageHubSource, /title: 'प्रश्न कुण्डली'/);
  });

  await t.test('4. KP Graha Sthiti: Ultra Compact Full-Screen Table with all 7 columns', () => {
    // 7 Columns in Table Header: ग्रह, राशि, अंश, राशि स्वामी, नक्षत्र स्वामी, उप-स्वामी, उप-उप स्वामी
    assert.ok(
      kundliViewSource.includes('data-testid="kp-graha-sthiti-table-wrapper"'),
      'Must render kp-graha-sthiti-table-wrapper'
    );

    // Check two-line headers
    assert.ok(kundliViewSource.includes('<div>ग्रह</div>'), 'Must contain ग्रह column header');
    assert.ok(kundliViewSource.includes('<div>राशि</div>'), 'Must contain राशि column header');
    assert.ok(kundliViewSource.includes('<div>अंश</div>'), 'Must contain अंश column header');
    assert.ok(kundliViewSource.includes('स्वामी</div>'), 'Must contain two-line स्वामी sub-header');
    assert.ok(kundliViewSource.includes('उप-</div>'), 'Must contain two-line उप- sub-header');
    assert.ok(kundliViewSource.includes('उप-उप</div>'), 'Must contain two-line उप-उप sub-header');

    // Check lagna preservation
    assert.ok(
      kundliViewSource.includes('लग्न') && kundliViewSource.includes('kp.cusps?.[0]'),
      'Must include लग्न (Lagna) information as the first row in the table'
    );

    // Check row height 28-32px and font 10-11px
    assert.ok(
      kundliViewSource.includes('h-[29px]') || kundliViewSource.includes('min-h-[28px] max-h-[32px]'),
      'Must use 28-32px row height'
    );
    assert.ok(
      kundliViewSource.includes('text-[10px]') || kundliViewSource.includes('text-[11px]'),
      'Must use 10-11px font size'
    );

    // Check padding 2-4px
    assert.ok(
      kundliViewSource.includes('px-0.5') || kundliViewSource.includes('py-1'),
      'Must use 2-4px padding'
    );

    // Check full-screen responsiveness (no min-w-[650px] causing horizontal scroll)
    assert.ok(
      kundliViewSource.includes('table-fixed') && !kundliViewSource.includes('min-w-[650px]'),
      'Must use table-fixed full width without forced min-w-[650px] horizontal overflow'
    );
  });
});
