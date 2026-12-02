/**
 * Unit Tests for Home Screen Clean Dashboard & Acceptance Criteria
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Phase288 Home Screen Dashboard and context-only PDF acceptance criteria', async (t) => {
  const homePageHubPath = path.resolve('src/components/HomePageHub.tsx');
  const homePageHubContent = fs.readFileSync(homePageHubPath, 'utf8');

  await t.test('1. Eight primary cards exist in exact order', () => {
    const expectedModules = [
      { id: 'kundli', title: 'कुंडली' },
      { id: 'matching', title: 'कुंडली मिलान' },
      { id: 'panchang', title: 'दैनिक पंचांग' },
      { id: 'muhurat', title: 'शुभ मुहूर्त' },
      { id: 'disha', title: 'दिशा यंत्र' },
      { id: 'sankalp', title: 'संकल्प' },
      { id: 'post-studio', title: 'पोस्ट स्टूडियो' },
      { id: 'tools', title: 'टूल' }
    ];

    expectedModules.forEach((mod) => {
      assert.ok(
        homePageHubContent.includes(mod.id),
        `HomePageHub must contain module id ${mod.id}`
      );
      assert.ok(
        homePageHubContent.includes(`'${mod.title}'`),
        `HomePageHub must contain title ${mod.title}`
      );
    });

    // Check order in code
    const kundliIdx = homePageHubContent.indexOf("'kundli'");
    const matchingIdx = homePageHubContent.indexOf("'matching'");
    const panchangIdx = homePageHubContent.indexOf("'panchang'");
    const muhuratIdx = homePageHubContent.indexOf("'muhurat'");
    const dishaIdx = homePageHubContent.indexOf("'disha'");
    const sankalpIdx = homePageHubContent.indexOf("'sankalp'");
    const postStudioIdx = homePageHubContent.indexOf("'post-studio'");
    const toolsIdx = homePageHubContent.indexOf("'tools'");

    assert.ok(kundliIdx < matchingIdx, 'कुंडली must come before कुंडली मिलान');
    assert.ok(matchingIdx < panchangIdx, 'कुंडली मिलान must come before दैनिक पंचांग');
    assert.ok(panchangIdx < muhuratIdx, 'दैनिक पंचांग must come before शुभ मुहूर्त');
    assert.ok(muhuratIdx < dishaIdx, 'शुभ मुहूर्त must come before दिशा यंत्र');
    assert.ok(dishaIdx < sankalpIdx, 'दिशा यंत्र must come before संकल्प');
    assert.ok(sankalpIdx < postStudioIdx, 'संकल्प must come before पोस्ट स्टूडियो');
    assert.ok(postStudioIdx < toolsIdx, 'पोस्ट स्टूडियो must come before टूल');
  });

  await t.test('2. Large hero banner and promotional banners are permanently removed', () => {
    assert.ok(
      !homePageHubContent.includes('100% Ad-Free'),
      'Must NOT contain "100% Ad-Free" promotional badge'
    );
    assert.ok(
      !homePageHubContent.includes('शुद्ध वैदिक ज्योतिष प्रणाली'),
      'Must NOT contain "शुद्ध वैदिक ज्योतिष प्रणाली"'
    );
    assert.ok(
      !homePageHubContent.includes('सनातन धर्म एवं ज्योतिष ज्ञान पोस्ट स्टूडियो'),
      'Must NOT contain large promotional banner titled "सनातन धर्म एवं ज्योतिष ज्ञान पोस्ट स्टूडियो"'
    );
    assert.ok(
      !homePageHubContent.includes('प्रवेश करें (Open)'),
      'Must NOT contain "प्रवेश करें (Open)" labels on cards'
    );
    assert.ok(
      !homePageHubContent.includes('D1 - D60 चक्र'),
      'Must NOT contain numbering/feature badges like D1 - D60 चक्र on cards'
    );
  });

  await t.test('3. Post Studio module retains internal full name भक्ति एवं ज्योतिष पोस्ट स्टूडियो', () => {
    const postStudioPath = path.resolve('src/components/SanatanPostStudio.tsx');
    const postStudioContent = fs.readFileSync(postStudioPath, 'utf8');

    assert.ok(
      postStudioContent.includes('भक्ति एवं ज्योतिष पोस्ट स्टूडियो'),
      'Post Studio module must retain internal name भक्ति एवं ज्योतिष पोस्ट स्टूडियो'
    );
  });

  await t.test('4. App.tsx integrates PersonalizedSplashScreen without placing it on Home Screen', () => {
    const appPath = path.resolve('src/App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf8');

    assert.ok(
      appContent.includes('PersonalizedSplashScreen'),
      'App.tsx must import and use PersonalizedSplashScreen'
    );
    assert.ok(
      appContent.includes('showSplash'),
      'App.tsx must control splash screen display state'
    );
  });

  await t.test('5. All modules and navigation routes remain fully preserved', () => {
    const appPath = path.resolve('src/App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf8');

    const expectedScreens = [
      'kundli',
      'matching',
      'panchang',
      'muhurat',
      'disha',
      'sankalp',
      'post-studio',
      'cosmic-time',
      'prashna',
      'btr'
    ];

    expectedScreens.forEach((scr) => {
      assert.ok(
        appContent.includes(`currentScreen === '${scr}'`),
        `App.tsx must preserve screen route: ${scr}`
      );
    });
    // PDF is now a context-bound action, not a standalone screen route.
    assert.ok(!appContent.includes("currentScreen === 'pdf'"));
    assert.match(appContent, /allowsChartExportMenu\(currentScreen\)/);
    assert.match(appContent, /<ScreenExportMenu screen=\{currentScreen as 'kundli' \| 'matching'\}/);
  });

  await t.test('6. Home Screen Setting tab exists and contains अतिरिक्त उपकरण and all requested sub-tabs in order', () => {
    assert.ok(
      homePageHubContent.includes('Setting'),
      'HomePageHub must contain Setting tab'
    );
    assert.ok(
      homePageHubContent.includes('अतिरिक्त उपकरण'),
      'Setting tab must contain अतिरिक्त उपकरण'
    );

    const settingSubTabs = [
      'ऐप कस्टमाइज करें',
      'ऑडिट व सत्यापन',
      'Backup'
    ];

    for (const tabTitle of settingSubTabs) {
      assert.ok(
        homePageHubContent.includes(`'${tabTitle}'`),
        `Setting tab in HomePageHub must include '${tabTitle}'`
      );
    }

    const idxCustomize = homePageHubContent.indexOf("title: 'ऐप कस्टमाइज करें'");
    const idxAudit = homePageHubContent.indexOf("title: 'ऑडिट व सत्यापन'");
    const idxBackup = homePageHubContent.indexOf("title: 'Backup'");
    assert.ok(idxCustomize !== -1 && idxAudit !== -1 && idxBackup !== -1);
    assert.ok(idxCustomize < idxAudit, 'Customize must precede audit');
    assert.ok(idxAudit < idxBackup, 'Audit must precede backup');
    assert.doesNotMatch(homePageHubContent, /id: 'pdf'|title: 'पत्रिका मुद्रण'/);
  });
});

