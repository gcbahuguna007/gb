import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateKundliPanchangVivaran,
  NAKSHATRA_PADA_AKSHARAS,
  CLASSICAL_GHATACHAKRA_BY_SIGN,
  formatGhatiPalaColon
} from '../engine/kundliPanchangVivaranEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

const panelPath = path.resolve(process.cwd(), 'src/components/KundliPanchangVivaranPanel.tsx');
const panelSource = fs.readFileSync(panelPath, 'utf8');

test('पंचांग विवरण tab is positioned immediately after षोडशवर्ग in LEVEL2_MAIN_CATEGORIES and not duplicated', () => {
  const shodashaIdx = kundliViewSource.indexOf("{ key: 'Shodashavarga', label: 'षोडशवर्ग'");
  const panchangVivaranIdx = kundliViewSource.indexOf("{ key: 'PanchangVivaran', label: 'पंचांग विवरण'");
  const gocharIdx = kundliViewSource.indexOf("{ key: 'Gochar', label: 'गोचर'");

  assert.ok(shodashaIdx > 0, 'Shodashavarga tab must exist in LEVEL2_MAIN_CATEGORIES');
  assert.ok(panchangVivaranIdx > shodashaIdx, '📜 पंचांग विवरण must appear immediately after षोडशवर्ग');
  assert.ok(gocharIdx > panchangVivaranIdx, '📜 पंचांग विवरण must appear before गोचर');
  assert.equal(kundliViewSource.split("{ key: 'PanchangVivaran', label:").length - 1, 1, 'There must be exactly one main Panchang Vivaran category');

  // Ensure LEVEL1_CHART_TABS does not contain PanchangVivaran
  const level1Slice = kundliViewSource.slice(
    kundliViewSource.indexOf('export const LEVEL1_CHART_TABS'),
    kundliViewSource.indexOf('export const LEVEL2_MAIN_CATEGORIES')
  );
  assert.ok(!level1Slice.includes('पंचांग विवरण'), 'LEVEL1_CHART_TABS must not contain पंचांग विवरण');
});

test('calculateKundliPanchangVivaran computes exactly 6 sections, converts Yoga & Karana times to घटी : पल, and omits पुनः पंचांग गणना', () => {
  const city = OFFLINE_CITIES[0];
  const report = calculateKundliPanchangVivaran({
    personName: 'गणेश बहुगुणा',
    gender: 'पुरुष',
    birthDate: '1985-08-15',
    birthTime: '06:30:00',
    city,
    ayanamsha: 'Lahiri',
    familyDetails: {
      gotra: 'भारद्वाज',
      grandfatherName: 'पं. रामकृष्ण बहुगुणा',
      fatherName: 'पं. शिवप्रसाद बहुगुणा',
      motherName: 'श्रीमती कमला देवी'
    }
  });

  // Raw values sanity check
  assert.ok(report.raw.julianDay > 2446000);
  assert.ok(report.raw.ayanamshaDeg > 23 && report.raw.ayanamshaDeg < 25);
  assert.ok(report.raw.obliquityDeg > 23.4 && report.raw.obliquityDeg < 23.5);
  assert.ok(report.raw.ishtakalaMs >= 0);
  assert.equal(report.raw.standardBirthTimeSeconds, 6 * 3600 + 30 * 60);

  // Section 1: 23 fields in जन्म एवं पंचांग विवरण
  const s1Labels = report.section1JanmaPanchang.fields.map(f => f.labelHindi);
  const expectedS1Labels = [
    'नाम',
    'लिंग',
    'जन्म दिनांक',
    'जन्म समय',
    'वार (अंग्रेजी)',
    'जन्म स्थान',
    'विक्रम संवत',
    'शक संवत',
    'अयन',
    'सूर्य गोला',
    'मास (हिंदी)',
    'पक्ष',
    'तिथि',
    'वार (हिंदू)',
    'जन्म नक्षत्र',
    'सर्वभोग्य',
    'भुक्त',
    'भोग्य',
    'योग',
    'करण',
    'दिनमान',
    'रात्रिमान',
    'इष्टकाल'
  ];
  assert.deepEqual(s1Labels, expectedS1Labels);

  const dobField = report.section1JanmaPanchang.fields.find(f => f.key === 'birthDate');
  assert.equal(dobField?.displayValue, '15-08-1985');

  const tobField = report.section1JanmaPanchang.fields.find(f => f.key === 'birthTime');
  assert.equal(tobField?.displayValue, '06:30:00');

  // Strict Ghati : Pala rule for Yoga, Karana, Vara, Nakshatra, Sarvabhogya, Bhukta, Bhogya, Dinamana, Ratrimana, Ishtakala
  const ghatiPalaKeys = [
    'janmaNakshatra',
    'sarvabhogya',
    'bhukta',
    'bhogya',
    'yoga',
    'karana',
    'dinamana',
    'ratrimana',
    'ishtakala'
  ];

  for (const key of ghatiPalaKeys) {
    const field = report.section1JanmaPanchang.fields.find(f => f.key === key);
    assert.ok(field, `Section 1 field ${key} must exist`);
    assert.match(
      field.displayValue,
      /\d{2}: \d{2}/,
      `Field ${key} (${field.displayValue}) must display घटी-पल format "GG: PP"`
    );
    assert.ok(
      !field.displayValue.includes('घटी') && !field.displayValue.includes('पल'),
      `Field ${key} (${field.displayValue}) must not contain duplicate (XX घटी YY पल) words`
    );
    assert.ok(
      !/\d{1,2}:\d{2}\s*(AM|PM)?/i.test(field.displayValue),
      `Field ${key} (${field.displayValue}) must NEVER display clock HH:MM format`
    );
    assert.equal(field.subValue, undefined, `Field ${key} must not have HH:MM subValue`);
  }

  // Midnight civil weekday and sunrise-based Hindu Vara use distinct Hindi labels.
  const weekdaysHindi = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
  const civilWeekday = report.section1JanmaPanchang.fields.find(f => f.key === 'birthDay');
  const hinduVara = report.section1JanmaPanchang.fields.find(f => f.key === 'vara');
  assert.equal(civilWeekday?.labelHindi, 'वार (अंग्रेजी)');
  assert.ok(weekdaysHindi.includes(civilWeekday?.displayValue || ''), 'civil weekday must be Hindi-only');
  assert.equal(civilWeekday?.subValue, 'रात 12 बजे बदलता है');
  assert.equal(hinduVara?.labelHindi, 'वार (हिंदू)');
  assert.match(hinduVara?.displayValue || '', /^(रविवार|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार) — \d{2}: \d{2} घटी-पल$/);
  assert.ok(hinduVara?.displayValue?.endsWith(`${formatGhatiPalaColon(report.raw.ishtakalaGhati,report.raw.ishtakalaPala)} घटी-पल`));
  assert.ok(weekdaysHindi.includes(hinduVara?.displayValue?.split(' — ')[0] || ''), 'Hindu Vara must be Hindi-only');
  assert.match(hinduVara?.subValue || '', /सूर्योदय से जन्म तक/);

  // Section 2: जन्म स्थान एवं पारिवारिक विवरण
  const s2Labels = report.section2PlaceAndFamily.fields.map(f => f.labelHindi);
  assert.deepEqual(s2Labels, [
    'जन्म स्थान',
    'अक्षांश',
    'देशान्तर',
    'गोत्र',
    'दादा जी',
    'पिता जी',
    'माता जी'
  ]);

  // Section 3: जन्म नक्षत्र एवं ज्योतिषीय विवरण (11 fields)
  const s3Labels = report.section3NakshatraAstrology.fields.map(f => f.labelHindi);
  assert.deepEqual(s3Labels, [
    'नक्षत्र',
    'चरण',
    'नक्षत्रानुसार नाम अक्षर',
    'जन्म राशि',
    'राशि स्वामी',
    'वर्ण',
    'वश्य',
    'वर्ग',
    'योनि',
    'गण',
    'नाड़ी'
  ]);

  // Section 4: घातचक्र (10 rows including सूर्य प्रविष्टा)
  assert.equal(report.section4Ghatachakra.rows.length, 10);
  assert.deepEqual(
    report.section4Ghatachakra.rows.map(r => r.basisHindi),
    [
      'जन्म राशि एवं लिंग',
      'मास',
      'तिथि',
      'वार',
      'नक्षत्र',
      'योग',
      'करण',
      'प्रहर',
      'चंद्रमा',
      'सूर्य प्रविष्टा'
    ]
  );

  // Section 5: विंशोत्तरी दशा — जन्मकालीन (9 Mahadashas)
  assert.equal(report.section5JanmakalinaDasha.rows.length, 9);
  const firstDasha = report.section5JanmakalinaDasha.rows[0];
  assert.equal(firstDasha.isBirthMahadasha, true);
  assert.ok(
    Math.abs(firstDasha.bhuktaYearsRaw + firstDasha.bhogyaYearsRaw - firstDasha.totalYears) < 1e-3,
    'Birth Mahadasha Bhukta + Bhogya must equal Total Years'
  );

  // Section 6: खगोलीय गणना एवं समय सुधार (9 fields)
  const s6Labels = report.section6AstronomicalCorrections.fields.map(f => f.labelHindi);
  assert.deepEqual(s6Labels, [
    'स्थानीय औसत समय',
    'जन्म समय',
    'जन्म समय − GMT',
    'इष्टकाल',
    'जूलियन दिवस',
    'साम्पातिक काल',
    'अक्ष से झुकाव',
    'अयनांश नाम',
    'अयनांश'
  ]);

  // Verify Section 7 (पुनः पंचांग गणना) is completely removed
  assert.equal('section7PunahPanchang' in (report as unknown as Record<string, unknown>), false);
  assert.ok(!panelSource.includes('पुनः पंचांग गणना'), 'KundliPanchangVivaranPanel must not contain पुनः पंचांग गणना');
  assert.ok(!panelSource.includes('panchang-vivaran-section-7'), 'Section 7 testid must not exist');
});

test('108 Nakshatra Pada Aksharas and 12-Rashi Ghatachakra tables are complete and non-empty', () => {
  assert.equal(NAKSHATRA_PADA_AKSHARAS.length, 27);
  for (const tuple of NAKSHATRA_PADA_AKSHARAS) {
    assert.equal(tuple.length, 4);
    for (const syllable of tuple) {
      assert.ok(syllable.trim().length > 0);
    }
  }

  assert.equal(CLASSICAL_GHATACHAKRA_BY_SIGN.length, 12);
  for (const entry of CLASSICAL_GHATACHAKRA_BY_SIGN) {
    assert.ok(entry.rashiHindi && entry.masa && entry.tithi && entry.vara && entry.nakshatra);
  }
  assert.equal(formatGhatiPalaColon(31, 14), '31: 14');
  assert.equal(formatGhatiPalaColon(25, 37), '25: 37');
});

test('पंचांग विवरण UI uses compact bordered two-column table (विवरण | मान) across key-value sections', () => {
  const tablePath = path.resolve(process.cwd(), 'src/components/BorderedTwoColumnTable.tsx');
  const tableSource = fs.readFileSync(tablePath, 'utf8');

  assert.ok(panelSource.includes('BorderedTwoColumnTable'), 'KundliPanchangVivaranPanel must use BorderedTwoColumnTable');
  assert.ok(panelSource.includes('col1Header="विवरण"'), 'Column 1 header must be विवरण');
  assert.ok(panelSource.includes('col2Header="मान"'), 'Column 2 header must be मान');
  assert.ok(tableSource.includes('table-fixed'), 'Table must prevent horizontal overflow on mobile');
  assert.ok(tableSource.includes('break-words'), 'Table cells must wrap long Hindi values properly on mobile');
  assert.ok(tableSource.includes('align-middle'), 'Table cells must be vertically aligned');
  assert.ok(tableSource.includes('fontWeight: 700'), 'Table values must enforce Bold (700) typography');
});

test('Saved Kundali and Birth Details enforce display-only deduplication, no nested scrolling, and inline delete confirmation', async () => {
  const { cleanRepeatedDisplayText } = await import('../components/BorderedTwoColumnTable.tsx');
  assert.equal(
    cleanRepeatedDisplayText('उत्तरकाशी, उत्तरकाशी, उत्तराखण्ड'),
    'उत्तरकाशी, उत्तराखण्ड'
  );
  assert.equal(
    cleanRepeatedDisplayText('Thursday + गुरुवार (गुरुवार)'),
    'Thursday + गुरुवार'
  );
  assert.equal(
    cleanRepeatedDisplayText('मेष राशि राशि'),
    'मेष राशि'
  );

  // Verify Saved Kundali panel has compact status line, no nested max-h-80 scroll trap, and delete confirmation
  assert.ok(!kundliViewSource.includes('data-testid="indexeddb-offline-cache-bar"'));
  assert.ok(!kundliViewSource.includes('data-testid="indexeddb-recent-kundlis-list"'));
  assert.ok(kundliViewSource.includes('data-testid="saved-kundli-list"'));
  assert.ok(kundliViewSource.includes('data-testid="saved-kundli-delete-confirm"'));
  assert.ok(kundliViewSource.includes('data-testid="saved-kundli-confirm-delete-btn"'));
  assert.ok(kundliViewSource.includes('data-testid="saved-kundli-cancel-delete-btn"'));

  const listSlice = kundliViewSource.slice(
    kundliViewSource.indexOf('data-testid="saved-kundli-list"'),
    kundliViewSource.indexOf('data-testid="saved-kundli-list"') + 200
  );
  assert.ok(
    !listSlice.includes('max-h-80 overflow-y-auto'),
    'saved-kundli-list must not use nested max-h-80 overflow-y-auto scrolling'
  );
});

