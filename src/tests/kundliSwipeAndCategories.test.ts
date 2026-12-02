import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  D1_SIX_QUICK_BOXES,
  LEVEL1_CHART_TABS,
  LEVEL2_MAIN_CATEGORIES,
  PARAMPARIK_22_OPTIONS,
  VIMSHOTTARI_HIERARCHY_LEVELS,
  computeVimshottariSubPeriods
} from '../components/KundliManagerView.tsx';
import { calculateVimshottariDasha } from '../engine/dashaEngine.ts';

const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

test('1. Two-Level Navigation Architecture: Level 1 Chart Tabs vs Level 2 Main Categories are separate', () => {
  const chartLabels = LEVEL1_CHART_TABS.map(t => t.label);
  assert.ok(chartLabels.includes('पारम्परिक'), 'Level 1 must include पारम्परिक');
  assert.ok(chartLabels.includes('लग्न'), 'Level 1 must include लग्न');
  assert.ok(chartLabels.includes('चन्द्र'), 'Level 1 must include चन्द्र');
  assert.ok(chartLabels.includes('सूर्य'), 'Level 1 must include सूर्य');
  assert.ok(chartLabels.includes('नवमांश'), 'Level 1 must include नवमांश');
  assert.ok(chartLabels.includes('कारकांश'), 'Level 1 must include कारकांश');
  assert.ok(chartLabels.includes('स्वांश'), 'Level 1 must include स्वांश');
  assert.ok(chartLabels.includes('चलित कुंडली'), 'Level 1 must include चलित कुंडली');

  const categoryLabels = LEVEL2_MAIN_CATEGORIES.map(c => c.label);
  assert.ok(categoryLabels.includes('लग्न'), 'Level 2 must include लग्न');
  assert.ok(categoryLabels.includes('ग्रह'), 'Level 2 must include ग्रह');
  assert.ok(categoryLabels.includes('दशा'), 'Level 2 must include दशा');
  assert.ok(!categoryLabels.includes('फलादेश'), 'Deprecated automatic फलादेश must not be an active category');
  assert.ok(categoryLabels.includes('KP'), 'Level 2 must include KP');
  assert.ok(categoryLabels.includes('षोडशवर्ग'), 'Level 2 must include षोडशवर्ग');

  // Ensure unsupported Lal Kitab is NOT faked in Level 2 categories
  assert.equal(
    categoryLabels.includes('लाल किताब'),
    false,
    'Unsupported लाल किताब must not be faked in Level 2 categories'
  );

  // Ensure main categories (ग्रह, दशा, फलादेश, KP, षोडशवर्ग) are not merged into Level 1 chart tabs
  for (const mainOnly of ['ग्रह', 'दशा', 'फलादेश', 'KP', 'षोडशवर्ग']) {
    assert.equal(
      chartLabels.includes(mainOnly),
      false,
      `Main category ${mainOnly} must not be merged into Level 1 chart tabs`
    );
  }
});

test('2. Birth-Detail Header Card & old header removed from Kundli Result Screen', () => {
  const resultStart = kundliViewSource.indexOf('data-testid="kundli-result-screen"');
  assert.ok(resultStart > 0, 'Must locate result screen start');
  const resultSection = kundliViewSource.slice(resultStart);

  // Birth-details header card must not appear on the Kundli result screen
  assert.equal(
    resultSection.includes('data-testid="kundli-compact-profile-bar"'),
    false,
    'Removed birth-details card must not appear on result screen'
  );
  assert.equal(
    resultSection.includes('data-testid="kundli-quick-astro-summary"'),
    false,
    'Removed quick astro summary strip must not appear on result screen'
  );

  // Old header text must not appear on the Kundli result screen
  assert.equal(
    resultSection.includes('कुण्डली एवं षोडशवर्ग'),
    false,
    'Removed header "कुण्डली एवं षोडशवर्ग" must not appear on result screen'
  );
  assert.equal(
    resultSection.includes('लग्न से D60 षोडशवर्ग, ग्रह स्थिति, दशा, गोचर, षड्बल, अष्टकवर्ग व फलित'),
    false,
    'Removed subtitle must not appear on result screen'
  );

  // Duplicate birth-detail form labels/inputs must not appear on the result screen
  assert.equal(
    resultSection.includes('जातक नाम'),
    false,
    'Duplicate जातक नाम input field must not appear on Kundli result screen'
  );
  assert.equal(
    resultSection.includes('जन्म स्थान एवं समय-क्षेत्र</label>'),
    false,
    'Duplicate जन्म स्थान एवं समय-क्षेत्र input field must not appear on Kundli result screen'
  );
});

test('3. Focused Lagna Category, Swipeable ViewPager & Compact Label-Only Navigation Boxes below D1 Chart', () => {
  const chartsStart = kundliViewSource.indexOf("activeTab === 'Charts'");
  const planetsStart = kundliViewSource.indexOf("activeTab === 'Planets'");
  assert.ok(chartsStart > 0 && planetsStart > chartsStart);

  const lagnaCategoryBlock = kundliViewSource.slice(chartsStart, planetsStart);

  // কুंडली चक्र चयन strip is removed, while ViewPager and compact D1 feature navigation boxes remain preserved
  assert.equal(lagnaCategoryBlock.includes('data-testid="kundli-chart-tabs-strip"'), false);
  assert.equal(lagnaCategoryBlock.includes('कुंडली चक्र चयन'), false);
  assert.ok(lagnaCategoryBlock.includes('data-testid="kundli-chart-viewpager"'));
  assert.equal(lagnaCategoryBlock.includes('data-testid="d1-feature-nav"'), false);

  // Extra detail cards below D1 chart (भाव, ग्रह, स्वामी, शुभ-अशुभ, basic summary) must NOT be present
  assert.equal(
    lagnaCategoryBlock.includes('data-testid="kundli-active-chart-placements"'),
    false,
    'Extra house/planet/lord placements block must be removed below D1 chart'
  );
  assert.equal(
    lagnaCategoryBlock.includes('data-testid="lagna-basic-summary-card"'),
    false,
    'Extra basic summary card must be removed below D1 chart'
  );
  assert.equal(
    lagnaCategoryBlock.includes('data-testid="lagna-shubha-ashubha-card"'),
    false,
    'Extra shubha-ashubha detail card must be removed below D1 chart'
  );

  // Compact navigation boxes must include पंचांग विवरण and चलित कुंडली and display only btn.title
  assert.ok(kundliViewSource.includes("key: 'PanchangVivaran', title: 'पंचांग विवरण'"));
  assert.ok(kundliViewSource.includes("key: 'Chalit', title: 'चलित कुंडली'"));

  // Lagna category must remain focused with zero <table> elements
  assert.equal(
    lagnaCategoryBlock.includes('<table'),
    false,
    'Focused Lagna category must not contain full planetary/dasha/KP tables'
  );

  // Dedicated Shodashavarga category must exist
  assert.ok(
    kundliViewSource.includes("activeTab === 'Shodashavarga'"),
    'Dedicated Shodashavarga category view must exist'
  );
});

test('4. South Indian Kundli option & layout completely removed from KundliChart', () => {
  const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
  const chartSource = fs.readFileSync(chartPath, 'utf8');

  assert.equal(
    chartSource.includes('दक्षिण भारतीय'),
    false,
    'KundliChart must not contain दक्षिण भारतीय option or label'
  );
  assert.equal(
    chartSource.includes('renderSouthIndian'),
    false,
    'KundliChart must not contain renderSouthIndian function'
  );
  assert.equal(
    chartSource.includes("setChartStyle('South')"),
    false,
    'KundliChart must not contain South Indian style switcher button'
  );
  assert.ok(
    chartSource.includes('renderNorthIndian'),
    'KundliChart must preserve North Indian chart renderer'
  );
});

test('5. Arudha Lagna + Indu Lagna shown together & D1 Chart displays Ashtakavarga bindus per Rashi', () => {
  const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
  const chartSource = fs.readFileSync(chartPath, 'utf8');

  // Verify Arudha Lagna and Indu Lagna combined card is present with exact labels
  assert.ok(
    kundliViewSource.includes('data-testid="arudha-indu-combined-card"'),
    'Must render combined 2-column card for Arudha Lagna and Indu Lagna'
  );
  assert.ok(
    kundliViewSource.includes('data-testid="arudha-lagna-label"'),
    'Must render Arudha Lagna label'
  );
  assert.ok(
    kundliViewSource.includes('data-testid="indu-lagna-label"'),
    'Must render Indu Lagna label'
  );
  assert.ok(
    kundliViewSource.includes('renderArudhaAndInduCombinedCard()'),
    'Must render Arudha Lagna and Indu Lagna together in the UI'
  );

  // Verify D1 chart receives ashtakavarga data and renders per-house bindu badges without सर्वाष्टकवर्ग/भिन्नाष्टकवर्ग labels above the chart
  assert.ok(
    kundliViewSource.includes('ashtakavarga={activeChartTab === \'lagna\' && !displayedChart.isRotated ? d1Ashtakavarga : undefined}'),
    'D1 Lagna chart must receive calculated Ashtakavarga data'
  );
  assert.ok(
    chartSource.includes('data-testid={`d1-chart-av-house-${h}`}'),
    'KundliChart must render Ashtakavarga bindu badge inside each Rashi house'
  );
  assert.equal(
    chartSource.includes('सर्वाष्टकवर्ग'),
    false,
    'KundliChart must not display सर्वाष्टकवर्ग label above the Lagna Kundli'
  );
  assert.equal(
    chartSource.includes('भिन्नाष्टकवर्ग'),
    false,
    'KundliChart must not display भिन्नाष्टकवर्ग label above the Lagna Kundli'
  );
});

test('6. 5-Level Hierarchical Vimshottari Dasha Navigation: Mahadasha -> Antardasha -> Pratyantardasha -> Sookshma -> Prana', () => {
  assert.equal(VIMSHOTTARI_HIERARCHY_LEVELS.length, 5);
  assert.deepEqual(
    VIMSHOTTARI_HIERARCHY_LEVELS.map(l => l.shortKey),
    ['Dasha', 'Antar', 'Pratyantar', 'Shukshma', 'Pran']
  );

  const birthDate = new Date('1985-08-15T06:30:00Z');
  const moonLongitude = 100.5; // Cancer (Pushya Nakshatra -> Saturn Mahadasha at birth)

  // Level 1: Mahadasha (Dasha)
  const mahaList = calculateVimshottariDasha(moonLongitude, birthDate, 3);
  assert.equal(mahaList.length, 9, 'Must have 9 Mahadashas');
  const maha = mahaList[1]; // Mercury Mahadasha (full un-clamped period)
  assert.equal(maha.level, 1);

  // Click Level 1 -> Level 2: Antardasha (Antar)
  const antarList = computeVimshottariSubPeriods(maha, [], birthDate);
  assert.equal(antarList.length, 9, 'Full Mahadasha must have 9 Antardashas');
  assert.equal(antarList[0].level, 2);
  assert.equal(antarList[0].lord, maha.lord, 'First Antardasha lord must equal Mahadasha lord');

  // Click Level 2 -> Level 3: Pratyantardasha (Pratyantar)
  const antar = antarList[2];
  const pratyantarList = computeVimshottariSubPeriods(antar, [maha], birthDate);
  assert.equal(pratyantarList.length, 9, 'Full Antardasha must have 9 Pratyantardashas');
  assert.equal(pratyantarList[0].level, 3);
  assert.equal(pratyantarList[0].lord, antar.lord, 'First Pratyantardasha lord must equal Antardasha lord');

  // Click Level 3 -> Level 4: Sookshma Dasha (Shukshma)
  const pratyantar = pratyantarList[1];
  const sookshmaList = computeVimshottariSubPeriods(pratyantar, [maha, antar], birthDate);
  assert.equal(sookshmaList.length, 9, 'Full Pratyantardasha must have 9 Sookshma Dashas');
  assert.equal(sookshmaList[0].level, 4);
  assert.equal(sookshmaList[0].lord, pratyantar.lord, 'First Sookshma lord must equal Pratyantardasha lord');
  assert.equal(
    sookshmaList[8].endDate.getTime(),
    pratyantar.endDate.getTime(),
    'Final Sookshma end date must exactly match parent Pratyantardasha end date'
  );

  // Click Level 4 -> Level 5: Prana Dasha (Pran)
  const sookshma = sookshmaList[3];
  const pranaList = computeVimshottariSubPeriods(sookshma, [maha, antar, pratyantar], birthDate);
  assert.equal(pranaList.length, 9, 'Full Sookshma Dasha must have 9 Prana Dashas');
  assert.equal(pranaList[0].level, 5);
  assert.equal(pranaList[0].lord, sookshma.lord, 'First Prana lord must equal Sookshma lord');
  assert.equal(
    pranaList[8].endDate.getTime(),
    sookshma.endDate.getTime(),
    'Final Prana end date must exactly match parent Sookshma end date'
  );

  // Verify single-level Dasha list rendering in KundliManagerView
  assert.ok(
    kundliViewSource.includes('data-testid="dasha-active-level-list"'),
    'Must render single active-level Dasha list container'
  );
  assert.ok(
    kundliViewSource.includes('data-testid="dasha-hierarchy-nav"'),
    'Must render hierarchical Dasha breadcrumb navigation bar'
  );
});

test('7. Clean UI/UX: No repeated personName in chart titles, no duplicate inner chart heading, structured Graha summary below chart, and ⓘ technical help', () => {
  const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
  const chartSource = fs.readFileSync(chartPath, 'utf8');

  // Verify chart titles never append (${personName}) or — ${personName}
  assert.equal(
    kundliViewSource.includes('(${personName})'),
    false,
    'Chart and section headings must not repeat (${personName})'
  );
  assert.equal(
    kundliViewSource.includes('— ${personName}'),
    false,
    'Chart headings must not repeat — ${personName}'
  );

  // Verify single-chart ViewPager passes hideHeaderTitle={true} so the chart title is not duplicated
  assert.ok(
    kundliViewSource.includes('hideHeaderTitle={true}'),
    'Single-chart ViewPager must pass hideHeaderTitle={true} to KundliChart'
  );

  // Verify planetary summary card (गृह विस्तृत) is removed from below the main chart in activeTab === 'Charts'
  // and replaced with the 6-column compact boxes: गोचर, D9, षड्बल, वर्ष फल, इंदु लग्न, आरूढ़ लग्न
  const chartsTabStart = kundliViewSource.indexOf("activeTab === 'Charts'");
  const planetsTabStart = kundliViewSource.indexOf("activeTab === 'Planets'");
  const chartsBlockCode = kundliViewSource.slice(chartsTabStart, planetsTabStart);
  assert.equal(
    chartsBlockCode.includes('renderCompactGrahaSummaryGrid()'),
    false,
    'Planetary summary card (गृह विस्तृत) must be removed from below the main chart'
  );
  assert.ok(
    chartsBlockCode.includes('data-testid="d1-six-column-boxes"') &&
      chartsBlockCode.includes('grid-cols-5'),
    'Must render 5-column small boxes below the main chart'
  );
  assert.deepEqual(
    D1_SIX_QUICK_BOXES.map(b => b.label),
    ['गोचर', 'D9', 'षड्बल', 'वर्षफल', 'इंदु लग्न', 'आरूढ़'],
    'The boxes below the chart must match exact requested labels and order'
  );

  // Verify राशि चक्र — लग्न header is removed
  assert.equal(
    kundliViewSource.includes('राशि चक्र — लग्न'),
    false,
    'राशि चक्र — लग्न text must be removed when opening Kundli'
  );
  assert.equal(
    kundliViewSource.includes('data-testid="kundli-active-chart-heading"'),
    false,
    'kundli-active-chart-heading must be removed from Kundli chart card'
  );
});

test('8. New "पारंपरिक" tab before "लग्न" opens 22 options in 3 columns with proper available/unavailable behavior', () => {
  const expected22Labels = [
    'लग्न',
    'नवमांश',
    'चन्द्र',
    'चलित',
    'ग्रह स्थिति',
    'ग्रह स्थिति सब',
    'जन्म विवरण',
    'पंचांग',
    'षोडशवर्ग',
    'अष्टकवर्ग',
    'कारकांश',
    'स्वांश',
    'दशा',
    'वर्षफल',
    'केपी',
    'गोचर',
    'षड्बल',
    'प्रस्तार अष्टकवर्ग',
    'भावमध्य पर दृष्टि',
    'मैत्री चक्र',
    'अशुभ व शुभ'
  ];

  assert.equal(PARAMPARIK_22_OPTIONS.length, 21, 'Retain the 21 non-predictive पारंपरिक options');
  assert.deepEqual(
    PARAMPARIK_22_OPTIONS.map(o => o.label),
    expected22Labels,
    'All 22 options must match the exact requested Hindi labels and order'
  );

  // Verify पारंपरिक tab button appears before orderedMainCategories in kundli-main-category-nav
  const paramparikTabIdx = kundliViewSource.indexOf('data-testid="kundli-category-paramparik"');
  const mainCategoriesMapIdx = kundliViewSource.indexOf('orderedMainCategories.map');
  assert.ok(
    paramparikTabIdx > 0 && mainCategoriesMapIdx > paramparikTabIdx,
    'पारंपरिक tab button must appear before लग्न (orderedMainCategories) in main category bar'
  );

  // Verify 3-column grid and unavailable message
  assert.ok(
    kundliViewSource.includes('data-testid="paramparik-menu-grid"') &&
      kundliViewSource.includes('grid-cols-3'),
    'पारंपरिक menu must arrange the 22 options in 3 columns (grid-cols-3)'
  );
  assert.ok(
    kundliViewSource.includes('यह सुविधा जल्द उपलब्ध होगी'),
    'Unavailable options must display "यह सुविधा जल्द उपलब्ध होगी"'
  );

  // Verify Traditional Lagna Kundli (पारंपरिक लग्न कुंडली) opens first when Kundli opens
  assert.ok(
    kundliViewSource.includes("const [activeChartTab, setActiveChartTab] = useState<KundliChartTabKey>('paramparik');"),
    'activeChartTab must default to paramparik so Traditional Lagna Kundli opens first'
  );
  assert.ok(
    kundliViewSource.includes("activeChartTab === 'paramparik'") &&
      kundliViewSource.includes("'पारंपरिक लग्न कुंडली'"),
    'When activeChartTab is paramparik, it must display पारंपरिक लग्न कुंडली'
  );
});

test('9. KundliChart opens full and large on screen, Rashi numbers are bold and centered in all 12 boxes, and planet names are larger', () => {
  const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
  const chartSource = fs.readFileSync(chartPath, 'utf8');

  // Old cramped 350px cap must be removed so every Kundli opens full and large on screen
  assert.equal(
    chartSource.includes('max-w-[350px]'),
    false,
    'Old max-w-[350px] constraint must be removed so Kundli chart opens full and large'
  );
  assert.ok(
    chartSource.includes('max-w-[min(100%,520px)]') && chartSource.includes('max-h-[calc(100dvh-285px)]'),
    'Kundli SVG must expand full and large while fitting completely on the screen'
  );

  // Rashi numbers must be centered in each of the 12 house boxes (not tucked into corners like 158/242/84/316)
  assert.ok(
    chartSource.includes('center: { x: 200, y: 100 }') &&
      chartSource.includes('center: { x: 100, y: 200 }') &&
      chartSource.includes('center: { x: 200, y: 300 }') &&
      chartSource.includes('center: { x: 300, y: 200 }'),
    'Diamond houses (1, 4, 7, 10) must use their true box centers'
  );
  assert.ok(
    chartSource.includes('data-testid={`kundli-house-rashi-${h}`}'),
    'Must render centered Rashi number with data-testid in all 12 houses'
  );

  // Rashi numbers must be bold and larger
  assert.ok(
    chartSource.includes('font-black text-[16px]'),
    'Rashi numbers must be bold and larger (font-black text-[16px])'
  );

  // Planet names must be larger and bold
  assert.ok(
    chartSource.includes('text-[15px] font-extrabold'),
    'Planet names must be larger and bold (text-[15px] font-extrabold)'
  );
});

test('10. All Kundli tabs and sub-tabs use compact title-only 3-column selectors without unnecessary explanatory subtitles while preserving real data', () => {
  const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');
  const panchangPanelPath = path.resolve(process.cwd(), 'src/components/KundliPanchangVivaranPanel.tsx');
  const panchangPanelSource = fs.readFileSync(panchangPanelPath, 'utf8');

  // Verify sub-tab/option grids exist across multi-subtab Kundli tabs and 'ग्रह अवस्था व बल' is present
  assert.equal(kundliViewSource.includes('planets-subtab-avastha'), true, 'planets-subtab-avastha must be present in KundliManagerView');
  assert.equal(kundliViewSource.includes('ग्रह अवस्था व बल'), true, 'ग्रह अवस्था व बल must be present in KundliManagerView');
  const requiredGrids = [
    'data-testid="dasha-subtab-grid"',
    'data-testid="gochar-subtab-grid"',
    'data-testid="ashtakavarga-subtab-grid"',
    'data-testid="shadbala-subtab-grid"',
    'data-testid="jaimini-subtab-grid"',
    'data-testid="kp-subtab-grid"',
    'data-testid="special-lagna-grid"',
    'data-testid="shodashavarga-division-strip"',
  ];
  for (const gridTestId of requiredGrids) {
    assert.ok(
      kundliViewSource.includes(gridTestId),
      `KundliManagerView must include compact sub-tab/option selector ${gridTestId}`
    );
  }

  // Verify Panchang Vivaran also has a compact 3-column sub-tab selector
  assert.ok(
    panchangPanelSource.includes('data-testid="panchang-vivaran-subtab-grid"') &&
      panchangPanelSource.includes('grid-cols-3'),
    'KundliPanchangVivaranPanel must include a 3-column sub-tab selector (panchang-vivaran-subtab-grid)'
  );

  // Verify redundant explanatory blurbs under tabs/options are removed
  const removedBlurbs = [
    'जन्म समय के ग्रहों की राशि, अंश, नक्षत्र, चरण और वक्री/अस्त स्थिति का पूर्ण विवरण।',
    'सूर्य से केतु एवं लग्न की वर्तमान गोचर स्थिति तथा जन्म चन्द्र राशि से गोचर भाव विचार',
    'पाराशरीय अष्टकवर्ग के अनुसार द्वादश राशियों में सप्त ग्रहों के शुभ रेखा/बिन्दु और सर्वाष्टक योग',
    'पाराशरीय षड्बल (६ प्रकार के ग्रह बल) और द्वादश भावबल का रूप (Rupas) में सटीक विश्लेषण',
    'पराशर एवं जैमिनी सूत्र के अनुसार विशेष लग्नों की स्पष्ट राशि-अंश गणना',
    'महर्षि पाराशर द्वारा वर्णित १६ वर्ग कुंडलियाँ — जीवन के प्रत्येक सूक्ष्म क्षेत्र का विश्लेषण',
    'निम्न १६ वर्गों में से किसी भी वर्ग पर टैप करें:',
  ];
  for (const blurb of removedBlurbs) {
    assert.equal(
      kundliViewSource.includes(blurb),
      false,
      `Unnecessary introductory text "${blurb}" must be removed from Kundli tabs`
    );
  }
});

test('11. भृगु नंदी नाड़ी is placed immediately after गोचर in Kundli main categories and has an equal-sized small box below the D1 chart', () => {
  const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

  const gocharIdx = LEVEL2_MAIN_CATEGORIES.findIndex(c => c.key === 'Gochar');
  const bnnIdx = LEVEL2_MAIN_CATEGORIES.findIndex(c => c.key === 'BhriguNandiNadi');
  assert.ok(gocharIdx >= 0, 'Gochar category must exist in LEVEL2_MAIN_CATEGORIES');
  assert.equal(bnnIdx, gocharIdx + 1, 'भृगु नंदी नाड़ी must be placed immediately after गोचर in LEVEL2_MAIN_CATEGORIES');
  assert.equal(LEVEL2_MAIN_CATEGORIES[bnnIdx].label, 'भृगु नंदी नाड़ी');

  // Verify small box below D1 chart has equal size constraints and is inside the 6-column grid
  const chartsTabStart = kundliViewSource.indexOf("activeTab === 'Charts'");
  const planetsTabStart = kundliViewSource.indexOf("activeTab === 'Planets'");
  const chartsBlockCode = kundliViewSource.slice(chartsTabStart, planetsTabStart);
  assert.ok(
    chartsBlockCode.includes('data-testid="d1-quick-box-bhrigu_nandi_nadi"'),
    'D1 chart section must include small box for भृगु नंदी नाड़ी below the chart'
  );
  assert.ok(
    chartsBlockCode.includes('h-[50px] min-h-[48px] max-h-[52px]') &&
      chartsBlockCode.includes('<span>BNN</span>'),
    'The BNN box below D1 chart must have exact equal 48–52px (50px) height constraints and display short name BNN'
  );
  assert.ok(
    kundliViewSource.includes('data-testid="d1-section-bnn"') &&
      kundliViewSource.includes('data-testid="bnn-subtab-grid"'),
    'Must render full भृगु नंदी नाड़ी section when selected'
  );
});

test('12. Top Share button and AI Format send option in Kundli view with Screenshot, Text Summary, and AI Format generators', async () => {
  const {
    formatKundliTextShare,
    formatKundliAiShare,
    resolveCurrentDashaSummary
  } = await import('../utils/kundliShareUtils.ts');
  const { calculateVedicPlanets } = await import('../engine/astronomy.ts');
  const { calculateDivisionalChart } = await import('../engine/vargaEngine.ts');
  const { calculateAshtakavarga } = await import('../engine/ashtakavargaEngine.ts');

  const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');

  // Verify Lagna Kundali chart header exists and AI copy, AI format, share buttons have been cleanly removed
  assert.ok(
    kundliViewSource.includes('data-testid="kundli-chart-header"') &&
      !kundliViewSource.includes('data-testid="kundli-top-share-button"') &&
      !kundliViewSource.includes('data-testid="kundli-top-ai-share-button"') &&
      !kundliViewSource.includes('data-testid="kundli-top-ai-copy-button"'),
    'Kundli view must have clean chart header without top AI Copy, AI Format, or Share buttons'
  );

  // Verify Share modal & 2 share modes (Text, AI Format) exist and Screenshot mode is removed
  assert.ok(
    kundliViewSource.includes('data-testid="kundli-share-modal"') &&
      !kundliViewSource.includes('data-testid="kundli-share-mode-screenshot"') &&
      !kundliViewSource.includes('data-testid="kundli-share-screenshot-panel"') &&
      kundliViewSource.includes('data-testid="kundli-share-mode-text"') &&
      kundliViewSource.includes('data-testid="kundli-share-mode-ai"') &&
      kundliViewSource.includes('data-testid="kundli-share-submit-btn"') &&
      kundliViewSource.includes('data-testid="kundli-share-copy-btn"'),
    'Kundli Share modal must include Text Summary and AI Format modes without Screenshot mode'
  );

  // Verify pure formatting functions with real calculated Vedic chart data
  const sampleDate = new Date('1990-05-15T04:00:00Z');
  const chart = calculateVedicPlanets(sampleDate, 28.6139, 77.209, 'Lahiri');
  const d9 = calculateDivisionalChart(chart.planets, chart.ascendant, 9);
  const moon = chart.planets.find(p => p.id === 'moon')!;
  const dashas = calculateVimshottariDasha(moon.longitude, sampleDate, 2);
  const av = calculateAshtakavarga(chart.planets, chart.ascendant);

  const payload = {
    personName: 'राजीव शर्मा',
    birthDateFormatted: '15-05-1990',
    birthTime: '09:30',
    birthPlace: 'नई दिल्ली, दिल्ली',
    latitude: 28.6139,
    longitude: 77.209,
    timezoneOffset: 5.5,
    ayanamshaName: chart.ayanamshaName,
    ayanamshaValueFormatted: `${chart.ayanamsha.toFixed(2)}°`,
    chartLabel: 'लग्न कुंडली (D1)',
    ascendant: chart.ascendant,
    d9Ascendant: d9.ascendant,
    planets: chart.planets,
    d9Planets: d9.planets,
    dashaList: dashas,
    ashtakavarga: av
  };

  const dashaSummary = resolveCurrentDashaSummary(dashas, new Date('2025-01-01T00:00:00Z'));
  assert.ok(dashaSummary && dashaSummary.mahadashaLordHindi.length > 0, 'Must resolve active Mahadasha');

  const textOutput = formatKundliTextShare(payload, new Date('2025-01-01T00:00:00Z'));
  assert.equal(textOutput.includes('undefined'), false, 'Text share must never contain undefined');
  assert.ok(textOutput.includes('राजीव शर्मा'), 'Text share must include personName');
  assert.ok(textOutput.includes('15-05-1990'), 'Text share must include formatted birth date');
  assert.ok(textOutput.includes('लग्न (Ascendant):'), 'Text share must include Lagna details');
  assert.ok(textOutput.includes('ग्रह स्थिति'), 'Text share must include planetary positions section');
  assert.ok(textOutput.includes('वर्तमान विंशोत्तरी दशा:'), 'Text share must include current Vimshottari Dasha');

  const aiOutput = formatKundliAiShare(payload, new Date('2025-01-01T00:00:00Z'));
  assert.equal(aiOutput.includes('undefined'), false, 'AI share must never contain undefined');
  assert.ok(
    aiOutput.includes('# AI ज्योतिष विश्लेषण इनपुट (Vedic Kundli AI Format)'),
    'AI share must include AI format header'
  );
  assert.ok(
    aiOutput.includes('"schema": "vedic_kundli_ai_v1"'),
    'AI share must include structured JSON payload with schema vedic_kundli_ai_v1'
  );
  assert.ok(
    aiOutput.includes('"planetsD1AndD9"') && aiOutput.includes('"sarvashtakavargaBySignNumber"'),
    'AI share JSON must include D1/D9 planets and Sarvashtakavarga bindus'
  );
});

test('13. All Kundli sections render North Indian Kundli charts or visual charts backed by pure astrological calculations', async () => {
  const {
    recenterChartToSign,
    buildBavKundliAshtakavarga,
    buildBhavaBalaKundliAshtakavarga,
    computeBnnDirectionalTrines,
    buildKpChartData,
    calculateVarshaphalChart,
    calculatePanchadhaMaitriChakra,
    calculateBhavamadhyaDrishti,
    calculateLagnaShubhaAshubha,
    computeCurrentSadeSatiAndDhaiyaRashis
  } = await import('../utils/kundliSectionChartsUtils.ts');
  const { calculateVedicPlanets } = await import('../engine/astronomy.ts');
  const { calculateAshtakavarga } = await import('../engine/ashtakavargaEngine.ts');
  const { calculateShadbala, calculateBhavaBala } = await import('../engine/shadbalaEngine.ts');
  const { calculateKPSystem } = await import('../engine/kpEngine.ts');

  const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const kundliViewSource = fs.readFileSync(kundliViewPath, 'utf8');
  const pvPanelPath = path.resolve(process.cwd(), 'src/components/KundliPanchangVivaranPanel.tsx');
  const pvPanelSource = fs.readFileSync(pvPanelPath, 'utf8');

  // Verify section chart testids in KundliManagerView and KundliPanchangVivaranPanel
  const requiredSectionCharts = [
    'data-testid="dasha-kundli-chart-section"',
    'data-testid="gochar-kundli-chart-section"',
    'data-testid="bnn-kundli-chart-section"',
    'data-testid="bnn-directional-trine-chart"',
    'data-testid="ashtakavarga-sav-kundli-chart"',
    'data-testid="ashtakavarga-bav-kundli-chart"',
    'data-testid="shadbala-visual-chart"',
    'data-testid="shadbala-bhava-kundli-chart"',
    'data-testid="jaimini-kundli-chart-section"',
    'data-testid="kp-kundli-chart-section"',
    'data-testid="paramparik-varshaphal-panel"',
    'data-testid="paramparik-prastar-panel"',
    'data-testid="paramparik-drishti-panel"',
    'data-testid="paramparik-maitri-panel"',
    'data-testid="paramparik-shubha-ashubha-panel"'
  ];
  for (const chartTestId of requiredSectionCharts) {
    assert.ok(
      kundliViewSource.includes(chartTestId),
      `KundliManagerView must include section chart container ${chartTestId}`
    );
  }
  assert.ok(
    !pvPanelSource.includes('data-testid="panchang-vivaran-kundli-chart"'),
    'Birth Panchang must not render the removed Nakshatra tab charts'
  );

  // Verify pure calculation utilities for section charts
  const birthUtc = new Date('1990-05-15T05:00:00Z');
  const chart = calculateVedicPlanets(birthUtc, 28.6139, 77.209, 'Lahiri');
  const av = calculateAshtakavarga(chart.planets, chart.ascendant);
  const shadbala = calculateShadbala(chart.planets, chart.houses, birthUtc,
    undefined,undefined,chart.ayanamsha,
    {latitude:28.6139,longitude:77.209,timezoneOffsetHours:5.5});
  const bhavaBala = calculateBhavaBala(chart.houses, chart.planets, shadbala);
  const kp = calculateKPSystem(chart.planets, chart.houses);

  const recentered = recenterChartToSign(chart.planets, chart.ascendant, 4);
  assert.equal(recentered.ascendant.signIndex, 4, 'Recentered chart must place target sign in 1st house');
  for (const p of recentered.planets) {
    assert.equal(p.house, ((p.signIndex - 4 + 12) % 12) + 1);
  }

  const sunBavAv = buildBavKundliAshtakavarga(av, 'sun');
  assert.equal(sunBavAv.totalBindus, 48, 'Sun BAV total bindus must equal 48');
  assert.equal(sunBavAv.sav.length, 12);

  const bhavaAv = buildBhavaBalaKundliAshtakavarga(bhavaBala, av);
  assert.equal(bhavaAv.sav.length, 12, 'Bhava Bala Kundli overlay must have 12 sign values');
  assert.ok(bhavaAv.totalBindus > 0);

  const trines = computeBnnDirectionalTrines(chart.planets);
  assert.equal(trines.length, 4, 'Must compute 4 directional BNN trine groups');
  const totalTrinePlanets = trines.reduce((sum, tr) => sum + tr.planets.length, 0);
  assert.equal(totalTrinePlanets, 9, 'All 9 Vedic planets must be distributed across the 4 BNN trines');

  const kpChalit = buildKpChartData(kp, chart.ascendant, chart.planets, 'chalit');
  assert.equal(kpChalit.planets.length, 9);

  const vp = calculateVarshaphalChart(chart.planets, chart.ascendant, birthUtc, 2026, 28.6139, 77.209, 'Lahiri');
  assert.equal(vp.targetYear, 2026);
  assert.equal(vp.ageCompleted, 36);
  assert.equal(vp.varshaPlanets.length, 9);
  assert.equal(vp.munthaSignIndex, (chart.ascendant.signIndex + 36) % 12);

  const maitri = calculatePanchadhaMaitriChakra(chart.planets);
  assert.equal(maitri.length, 7, 'Panchadha Maitri Chakra must cover 7 physical planets');

  const drishti = calculateBhavamadhyaDrishti(chart.planets, chart.houses);
  assert.equal(drishti.length, 12, 'Bhavamadhya Drishti must cover all 12 houses');

  const shubhaAshubha = calculateLagnaShubhaAshubha(chart.ascendant, chart.planets);
  assert.equal(shubhaAshubha.planetClassifications.length, 7);

  // Verify current Sade Sati & Dhaiya Rashis calculation (e.g. when Saturn is in Pisces = 11)
  const piscesSadeSatiDhaiya = computeCurrentSadeSatiAndDhaiyaRashis(11);
  assert.deepEqual(
    piscesSadeSatiDhaiya.sadeSatiRashis.map(r => r.signHindiName),
    ['कुंभ', 'मीन', 'मेष'],
    'When Saturn is in Pisces (मीन), Sade Sati must be active on Aquarius (कुंभ), Pisces (मीन), and Aries (मेष)'
  );
  assert.deepEqual(
    piscesSadeSatiDhaiya.dhaiyaRashis.map(r => r.signHindiName),
    ['धनु', 'सिंह'],
    'When Saturn is in Pisces (मीन), Dhaiya must be active on Sagittarius (धनु - 4th) and Leo (सिंह - 8th)'
  );
});

test('14. Numerology (अंक ज्योतिष) Category Tab is placed immediately after Jaimini (जैमिनी) with full sub-tabs and inner tabs', () => {
  const jaiminiIndex = LEVEL2_MAIN_CATEGORIES.findIndex(c => c.key === 'Jaimini');
  const numerologyIndex = LEVEL2_MAIN_CATEGORIES.findIndex(c => c.key === 'Numerology');
  const specialLagnaIndex = LEVEL2_MAIN_CATEGORIES.findIndex(c => c.key === 'SpecialLagna');

  assert.ok(jaiminiIndex >= 0, 'Jaimini category must exist in LEVEL2_MAIN_CATEGORIES');
  assert.equal(
    numerologyIndex,
    jaiminiIndex + 1,
    'अंक ज्योतिष (Numerology) tab must be placed immediately after जैमिनी (Jaimini)'
  );
  assert.equal(
    specialLagnaIndex,
    numerologyIndex + 1,
    'विशेष लग्न (SpecialLagna) must follow अंक ज्योतिष (Numerology)'
  );
  assert.equal(LEVEL2_MAIN_CATEGORIES[numerologyIndex].label, 'अंक ज्योतिष');
  assert.ok(
    kundliViewSource.includes('data-testid="d1-section-numerology"'),
    'KundliManagerView must render d1-section-numerology when Numerology tab is active'
  );
  assert.ok(
    kundliViewSource.includes('<AdvancedNumerologyView'),
    'KundliManagerView must embed AdvancedNumerologyView inside the Numerology tab'
  );
});

test('15. ग्रह (Planets) tab is placed in the quick-tab grid directly below the Kundli chart', () => {
  const quickBoxesStart = kundliViewSource.indexOf('data-testid="d1-six-column-boxes"');
  const quickBoxPlanetsIdx = kundliViewSource.indexOf('data-testid="d1-quick-box-planets"');
  assert.ok(
    quickBoxesStart > 0 && quickBoxPlanetsIdx > quickBoxesStart,
    'ग्रह (d1-quick-box-planets) button must be rendered inside d1-six-column-boxes below the Kundli chart'
  );
});

test('16. Full Screen Kundali View feature, zoom controls, fullscreen buttons, and related state are completely removed from KundliChart while main chart stays large and 1:1', () => {
  const chartPath = path.resolve(process.cwd(), 'src/components/KundliChart.tsx');
  const chartSource = fs.readFileSync(chartPath, 'utf8');

  assert.ok(
    !chartSource.includes('kundli-fullscreen-modal') &&
      !chartSource.includes('kundli-open-fullscreen-btn') &&
      !chartSource.includes('kundli-fullscreen-zoom-in') &&
      !chartSource.includes('kundli-fullscreen-zoom-out') &&
      !chartSource.includes('kundli-fullscreen-zoom-reset') &&
      !chartSource.includes('kundli-fullscreen-close') &&
      !chartSource.includes('isFullScreen') &&
      !chartSource.includes('zoomScale') &&
      !chartSource.includes('setIsFullScreen'),
    'KundliChart must not contain Full Screen Kundali View modal, zoom buttons, fullscreen icons, or fullscreen state/handlers'
  );
  assert.ok(
    chartSource.includes('w-full max-w-[min(100%,520px)] max-h-[calc(100dvh-285px)] min-h-[260px] aspect-square'),
    'Main Kundli chart must remain large and 1:1 directly on the main screen'
  );
});

test('17. Kundali Screen Premium Full Width UI Upgrade: readable adaptive header and tabs, chart margin and collision-free layout', async () => {
  const { computeCollisionFreeHouseLayout } = await import('../components/KundliChart.tsx');
  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const chartSource = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KundliChart.tsx'), 'utf8');

  // 1. Main header expands with the logo and two-line Devanagari title.
  assert.ok(
    appSource.includes('min-h-[72px] py-2'),
    'Main header must have a 72px readable minimum and be free to grow'
  );

  // 2. Main tabs grow with user settings and scroll horizontally instead of overlapping.
  assert.ok(
    kundliViewSource.includes('Math.min(76, Math.max(48, activeConfig.navigation.tabHeightPx + 6))'),
    'Top main tabs must support legible, content-safe sizing'
  );

  // 3. Kundli outer margin 6–8px & 1:1 aspect ratio
  assert.ok(
    /currentScreen === 'kundli'\s*\? 'px-\[6px\]/.test(appSource),
    'Kundli screen must have 6–8px outer horizontal margin'
  );
  assert.ok(
    chartSource.includes('aspect-square'),
    'Kundli chart must maintain 1:1 aspect ratio without distortion'
  );

  // 4. Clean white background (#FFFFFF) and thin dark green lines (#0F766E)
  assert.ok(
    chartSource.includes('fill="#FFFFFF"') && chartSource.includes('stroke="#0F766E"'),
    'Kundli chart must have clean white background and thin dark green lines'
  );

  // 5. 8 quick-tabs in 5-column grid with 48–52px height (Bottom Navigation style)
  const chartsTabStart = kundliViewSource.indexOf("activeTab === 'Charts'");
  const planetsTabStart = kundliViewSource.indexOf("activeTab === 'Planets'");
  const chartsBlockCode = kundliViewSource.slice(chartsTabStart, planetsTabStart);
  assert.ok(
    chartsBlockCode.includes('grid-cols-5') &&
      chartsBlockCode.includes('h-[50px] min-h-[48px] max-h-[52px]') &&
      chartsBlockCode.includes('rounded-[15px]') &&
      chartsBlockCode.includes('font-semibold'),
    '8 quick-tabs below chart must be in a 5-column grid with 48–52px height, 14–16px rounded corners, and Semi-Bold text'
  );

  // 6. Collision-Free Text Layout across all 12 houses for 0 to 7 planets
  for (let h = 1; h <= 12; h++) {
    for (let count = 0; count <= 7; count++) {
      const layout = computeCollisionFreeHouseLayout(h, count);
      assert.equal(layout.planetPositions.length, count);
      assert.ok(
        layout.rashiPos.x >= 15 && layout.rashiPos.x <= 385 &&
        layout.rashiPos.y >= 15 && layout.rashiPos.y <= 385,
        `House ${h} (count=${count}) Rashi position must stay well inside 400x400 bounds`
      );

      for (let i = 0; i < layout.planetPositions.length; i++) {
        const p1 = layout.planetPositions[i];
        assert.ok(
          p1.x >= 20 && p1.x <= 380 && p1.y >= 15 && p1.y <= 385,
          `House ${h} planet ${i} must stay well inside 400x400 bounds`
        );
        // Must not collide with Rashi number
        const distToRashi = Math.hypot(p1.x - layout.rashiPos.x, p1.y - layout.rashiPos.y);
        assert.ok(
          distToRashi >= 17,
          `House ${h} (count=${count}) planet ${i} must not collide with Rashi number (dist=${distToRashi.toFixed(1)})`
        );
        // Must not collide with any other planet in the same house
        for (let j = i + 1; j < layout.planetPositions.length; j++) {
          const p2 = layout.planetPositions[j];
          const distBetweenPlanets = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          assert.ok(
            distBetweenPlanets >= 14,
            `House ${h} (count=${count}) planets ${i} and ${j} must not collide (dist=${distBetweenPlanets.toFixed(1)})`
          );
        }
      }
    }
  }
});

test('18. Dasha Screen Ultra Compact Professional UI Fix: full-width 1:1 chart, bold Rashi/degree/duration/dates (700-800), horizontal scrollable breadcrumb, auto-adjustable h-auto rows, light green active highlight, and no Full Screen/Zoom', () => {
  const chartSource = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KundliChart.tsx'), 'utf8');
  const dashaStart = kundliViewSource.indexOf('{/* TAB 3: दशा');
  const gocharStart = kundliViewSource.indexOf("activeTab === 'Gochar'", dashaStart);
  const dashaBlockCode = kundliViewSource.slice(dashaStart, gocharStart);

  // 1, 5, 10, 11. Ultra-compact Dasha container, top tabs, active banner, and chart header with reduced padding/height
  assert.ok(
    dashaBlockCode.includes('p-1 sm:p-1.5') &&
      dashaBlockCode.includes('min-h-[26px] h-auto') &&
      dashaBlockCode.includes('min-h-[22px] h-auto'),
    'Dasha screen must use ultra-compact padding and auto-adjustable reduced heights for tabs and headers'
  );

  // 2. Kundli chart at maximum available width while strictly preserving 1:1 aspect ratio
  assert.ok(
    dashaBlockCode.includes('data-testid="dasha-kundli-chart-wrapper"') &&
      dashaBlockCode.includes('className="w-full aspect-square mx-auto"') &&
      dashaBlockCode.includes('svgClassName="!w-full !h-full !min-h-0 !max-h-none !max-w-none aspect-square"'),
    'Dasha Kundli chart must fill maximum available width (w-full) while strictly maintaining 1:1 aspect ratio (aspect-square)'
  );

  // 3. Bold (Font Weight 700-800) Rashi numbers (1-12), planet degrees, Dasha duration, and Dasha dates
  assert.ok(
    chartSource.includes('style={{ fontWeight: 800 }}') &&
      chartSource.includes('data-testid={`kundli-planet-degree-${p.id}`}') &&
      chartSource.includes('fontWeight: 800'),
    'Kundli chart Rashi numbers (1-12) and planet degrees must be Bold (Font Weight 800)'
  );
  assert.ok(
    dashaBlockCode.includes('data-testid={`dasha-period-duration-${pIdx}`}') &&
      dashaBlockCode.includes('data-testid={`dasha-period-dates-${pIdx}`}') &&
      dashaBlockCode.includes('style={{ fontWeight: 800 }}'),
    'Dasha durations and date numbers must be Bold (Font Weight 800)'
  );

  // 4, 7, 8. Planet names clearly visible (no truncate), auto-adjustable card height (h-auto), and 2-line flex-wrap support on small screens
  assert.ok(
    !dashaBlockCode.includes('truncate') &&
      dashaBlockCode.includes('h-auto min-h-[30px]') &&
      dashaBlockCode.includes('flex flex-wrap items-center justify-between'),
    'Dasha rows must not truncate planet names, must use h-auto height, and must wrap cleanly on small screens'
  );

  // 6. Horizontal scrollable breadcrumb for महादशा → अंतर्दशा → प्रत्यंतरदशा → सूक्ष्मदशा
  assert.ok(
    dashaBlockCode.includes('data-testid="dasha-hierarchy-nav"') &&
      dashaBlockCode.includes('data-testid="dasha-breadcrumb-scroll"') &&
      dashaBlockCode.includes('overflow-x-auto no-scrollbar whitespace-nowrap'),
    'Dasha hierarchy navigation must be a compact horizontal scrollable breadcrumb'
  );

  // 9. Active Dasha highlighted with light green background and thin green border
  assert.ok(
    dashaBlockCode.includes('data-testid="dasha-active-summary-banner"') &&
      dashaBlockCode.includes('data-testid="dasha-active-period-badge"') &&
      dashaBlockCode.includes('bg-[#ECFDF5] border border-[#10B981]'),
    'Active Dasha must be highlighted with light green background (bg-[#ECFDF5]) and thin green border (border border-[#10B981])'
  );

  // 12. No Full Screen or Zoom feature added
  assert.ok(
    !dashaBlockCode.includes('fullscreen') &&
      !dashaBlockCode.includes('Zoom') &&
      !chartSource.includes('kundli-fullscreen-modal'),
    'Full Screen and Zoom features must not be present'
  );
});

test('19. Quick-Tab Design Improvement: 8 Quick-Tabs below D1 chart follow Bottom Navigation style, 48-52px height, 5-6px gap, 14-16px corners, 11-12px font-semibold, mint green active / white inactive, and BNN label', () => {
  const chartsTabStart = kundliViewSource.indexOf("activeTab === 'Charts'");
  const planetsTabStart = kundliViewSource.indexOf("activeTab === 'Planets'", chartsTabStart);
  const chartsBlockCode = kundliViewSource.slice(chartsTabStart, planetsTabStart);

  // Exact tab order: गोचर | D9 | षड्बल | वर्षफल | इंदु लग्न | आरूढ़ | BNN | ग्रह
  assert.deepEqual(
    D1_SIX_QUICK_BOXES.map(b => b.label),
    ['गोचर', 'D9', 'षड्बल', 'वर्षफल', 'इंदु लग्न', 'आरूढ़']
  );
  assert.ok(chartsBlockCode.includes('<span>BNN</span>'), 'Must display short label BNN instead of भृगु नंदी नाड़ी');
  assert.ok(!chartsBlockCode.includes('<span>भृगु नंदी नाड़ी</span>'), 'Must not display full भृगु नंदी नाड़ी in quick-tab');
  assert.ok(chartsBlockCode.includes('<span>ग्रह</span>'), 'Must display ग्रह as the 8th quick-tab');

  // 5-column grid, 5–6px gap, 48–52px height, 14–16px rounded corners, 11–12px Semi-Bold, active mint green + dark teal border, inactive white + thin gray-teal border
  assert.ok(chartsBlockCode.includes('grid-cols-5 gap-[5px] sm:gap-[6px]'));
  assert.ok(chartsBlockCode.includes('w-full h-[50px] min-h-[48px] max-h-[52px]'));
  assert.ok(chartsBlockCode.includes('!rounded-[15px]'));
  assert.ok(chartsBlockCode.includes('text-[11.5px] sm:text-[12px] font-semibold text-center'));
  assert.ok(chartsBlockCode.includes('bg-[#CCFBF1]/65 text-[#0F766E] border-[#0F766E]'));
  assert.ok(chartsBlockCode.includes('bg-white hover:bg-[#F6FBF9] text-[#163B39] border-[#6B8A87]'));
});

test('20. चार-पद्धति समन्वित फलित section (IntegratedLifePredictionPanel) is completely removed from KundliManagerView', () => {
  assert.equal(
    kundliViewSource.includes('IntegratedLifePredictionPanel'),
    false,
    'IntegratedLifePredictionPanel must not be imported or rendered in KundliManagerView'
  );
  assert.equal(
    kundliViewSource.includes('चार-पद्धति समन्वित फलित'),
    false,
    'चार-पद्धति समन्वित फलित section heading must not appear in KundliManagerView'
  );
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'src/components/IntegratedLifePredictionPanel.tsx')),
    false,
    'IntegratedLifePredictionPanel.tsx component file must be removed'
  );
});

test('21. KP house modal retains numeric chart data, 12-house navigation and removes Bhava Siddhi verdicts', () => {
  const modalStart = kundliViewSource.indexOf('data-testid="kp-house-activation-detail-modal"');
  const modalEnd = kundliViewSource.indexOf('{/* LEVEL 2 — MAIN KUNDLI CATEGORIES BAR');
  assert.ok(modalStart > 0 && modalEnd > modalStart);
  const modal = kundliViewSource.slice(modalStart, modalEnd);
  for (const id of [
    'kp-modal-header',
    'kp-modal-header-house-number',
    'kp-modal-house-title',
    'kp-modal-header-activation-percent',
    'kp-modal-12-houses-tabs',
    'kp-modal-top-lords-strip',
    'kp-modal-kp-activation-percent',
    'kp-modal-dasha-contributions',
    'kp-modal-full-reason',
    'kp-modal-sticky-footer',
    'kp-modal-rotate-lagna-btn',
    'kp-modal-footer-close-btn'
  ]) {
    assert.ok(modal.includes(`data-testid="${id}"`), `Missing structural KP detail ${id}`);
  }
  assert.equal((modal.match(/overflow-y-auto/g) || []).length, 1);
  assert.equal(modal.includes('kp-modal-40-sutras-section'), false);
  assert.equal(modal.includes('kp-modal-sutra-filter-strip'), false);
  assert.equal(modal.includes('kp-modal-bhava-siddhi-percent'), false);
  assert.equal(modal.includes('kp-modal-gochar-support-percent'), false);
});

test('22. Top-Right 10-11px Shani Gochar Status above Lagna Kundli, Chandra Lagna, and Gochar Kundli displays ONLY "साढ़ेसाती" or "ढैय्या" when active and nothing when inactive', async () => {
  const {
    getActiveSadeSatiOrDhaiyaLabel,
    resolveOfflineTransitSaturnSignIndex
  } = await import('../utils/kundliSectionChartsUtils.ts');

  // Verify all 12 relative houses from Natal Moon for any Saturn sign index (e.g. Pisces = 11)
  const saturnSign = 11; // Pisces (मीन)
  for (let moonSign = 0; moonSign < 12; moonSign++) {
    const houseFromMoon = ((saturnSign - moonSign + 12) % 12) + 1;
    const label = getActiveSadeSatiOrDhaiyaLabel(moonSign, saturnSign);
    if (houseFromMoon === 12 || houseFromMoon === 1 || houseFromMoon === 2) {
      assert.equal(label, 'साढ़ेसाती', `House ${houseFromMoon} from Moon must return ONLY 'साढ़ेसाती'`);
    } else if (houseFromMoon === 4 || houseFromMoon === 8) {
      assert.equal(label, 'ढैय्या', `House ${houseFromMoon} from Moon must return ONLY 'ढैय्या'`);
    } else {
      assert.equal(label, null, `House ${houseFromMoon} from Moon must return null when neither is active`);
    }
  }

  assert.equal(getActiveSadeSatiOrDhaiyaLabel(Number.NaN, 11), null);
  const offlineSaturnSign = resolveOfflineTransitSaturnSignIndex(new Date('2026-06-01T00:00:00Z'));
  assert.ok(offlineSaturnSign >= 0 && offlineSaturnSign < 12);

  // Verify UI placement in KundliManagerView.tsx: top-right 10-11px bold text above Lagna, Chandra, and Gochar Kundli
  assert.ok(
    kundliViewSource.includes('data-testid="kundli-chart-shani-status"') &&
      kundliViewSource.includes("activeChartTab === 'paramparik'") &&
      kundliViewSource.includes("activeChartTab === 'lagna'") &&
      kundliViewSource.includes("activeChartTab === 'chandra'") &&
      kundliViewSource.includes('data-testid="gochar-chart-shani-status"') &&
      kundliViewSource.includes('text-[10px] sm:text-[11px] leading-none font-extrabold text-[#163B39] shrink-0'),
    'Lagna Kundli, Chandra Lagna, and Gochar Kundli must render top-right 10-11px bold Shani Gochar status label only when active'
  );
});

test('23. KundliChart displays Lagna degree (°) in Compact Superscript Look (Bold 700, 10-11px, deep orange, upper-right) ONLY with the Extra Bold (800) Lagna Rashi number', async () => {
  const chartSource = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KundliChart.tsx'), 'utf8');
  const { recenterChartToSign } = await import('../utils/kundliSectionChartsUtils.ts');
  const { calculateVedicPlanets } = await import('../engine/astronomy.ts');

  // Verify KundliChart renders Extra Bold Rashi number (fontWeight: 800, text-[16px], #B45309) and attaches Compact Superscript Bold degree (fontWeight: 700, 10.5px, dx=0.5, dy=-4.5, #B45309) ONLY when isLagnaRashi is true
  assert.ok(
    chartSource.includes('const isLagnaRashi = sIdx === lagnaSignIdx;') &&
      chartSource.includes('{isLagnaRashi && lagnaDegreeInt !== null && (') &&
      chartSource.includes('data-testid="kundli-lagna-rashi-degree"') &&
      chartSource.includes('dx="0.5"') &&
      chartSource.includes('dy="-4.5"') &&
      chartSource.includes("style={{ fontWeight: 700, fontSize: '10.5px', fill: '#B45309' }}") &&
      chartSource.includes('{lagnaDegreeInt}°'),
    'KundliChart must render 10.5px Bold (700) deep orange superscript degree tspan exclusively on the Lagna Rashi number'
  );

  // Verify recenterChartToSign preserves original Lagna signIndex and degreeInSign
  const sample = calculateVedicPlanets(new Date('1990-05-15T06:30:00Z'), 28.6139, 77.209, 'Lahiri');
  const targetSign = (sample.ascendant.signIndex + 4) % 12;
  const recentered = recenterChartToSign(sample.planets, sample.ascendant, targetSign);
  assert.equal(recentered.ascendant.lagnaSignIndex, sample.ascendant.signIndex);
  assert.equal(recentered.ascendant.lagnaDegreeInSign, sample.ascendant.degreeInSign);
});

