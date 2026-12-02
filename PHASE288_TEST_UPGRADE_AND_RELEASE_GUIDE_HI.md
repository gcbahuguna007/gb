# Phase288 — पुराने TypeScript टेस्टों का आधुनिकीकरण और रिलीज़ गेट

**एप्लिकेशन:** ज्योतिषाचार्य गणेश बहुगुणा, स्रोत संस्करण 1.46.52  
**आधार:** Phase287 Source ZIP (बिना फ़ॉन्ट बाइनरी)  
**स्थिति:** टेस्ट अपडेट और सोर्स सुधार लागू; **पूरी रिलीज़/Android APK सत्यापित नहीं**।

## किए गए वास्तविक सुधार

1. 8 पुराने TypeScript टेस्ट फ़ाइलों के असंगत UI assertions अपडेट किए: `homeScreenClean`, `kpGrahaSthitiAndPrashnaTab`, `phase62GlobalReadabilityAndBranding`, `phase64FeatureDedupAndCustomization`, `phase76HomeDesignAndNavigation`, `settingTabAdvanced`, साथ ही Android तथा build-artifact परीक्षणों के precondition अलग किए। कुल 10 पूर्ववत TypeScript टेस्ट फ़ाइलें बदली गईं।
2. **वास्तविक प्रोडक्शन सुधार:** `DEFAULT_HOME_SECONDARY_TOOLS_ORDER` से अनुपलब्ध `pdf` टूल हटाया। पुराने सहेजे हुए क्रम के लिए पहले से मौजूद `sanitizeOrderedIds` अब इसे हटाता है; उपयुक्त regression assertions लगाए गए। HomePageHub के अप्रयुक्त `onOpenPDF` प्रॉप और App से पुराने callback को हटाया; कुंडली में सक्रिय PDF callback **नहीं** हटाया।
3. **पुरानी अपेक्षा साफ:** प्रश्न ज्योतिष Home शोध-डायरेक्टरी में है, साथ ही कुंडली फ़ॉर्म में प्रश्न कुंडली tab भी है। पुराने टेस्ट में `प्रश्न` को पूरे Settings से हटाने की शर्त वास्तविक ऐप के अनुरूप नहीं थी। संशोधित टेस्ट अब दोनों वैध navigation points जाँचता है।
4. **फ़ॉन्ट/मोबाइल:** CSS अब `:is(.app-readable-shell, .font-devanagari)` तथा `data-testid` के साथ नया responsive layout लागू करता है। परीक्षण पुराने class-string की जाँच छोड़कर नई संरचना की जाँच करता है; CSS हटाई या कमजोर नहीं की गई।
5. **Build-only जाँच को सचमुच अलग किया:** `indiaBundledBirthplacesPhase68` तथा `phase99OfflineAssetGraph` के built-assets assertions सामान्य prebuild `npm test` में साफ कारण के साथ SKIP होते हैं, पर `npm run test:release-artifacts` में `JGB_REQUIRE_BUILD_ARTIFACTS=1` के साथ **अनिवार्य** हैं। अगर `dist/` या Android synced assets गायब हों तो exit code 2 आता है। Android CI job में यह कदम `android:sync` के तुरंत बाद जोड़ा है।
6. Android package-पैच टेस्ट में package.json/overrides की जाँच बिना deps होती है; वास्तविक installed `uuid` dependency जाँच `npm ci` के बाद आवश्यक रहती है। CI में पूर्ण `npm test` से पहले `verify:toolchain` dependencies माँगता है।
7. नए `phase288ModernContract.test.mjs` में पाँच non-dependency regression checks जोड़े: PDF Settings migration, केवल अनुमोदित Kundli/Matching export मेनू, प्रश्न ज्योतिष route, CI post-sync gate, और missing build assets पर fail-closed व्यवहार।
8. चार गणना-संबंधी टेस्टों की **एक भी गणना बदली/हटाई नहीं गई**। निर्भरता उपलब्ध न होने पर उन्हें PASS नहीं दिखाया।

## वास्तव में किए गए परीक्षण

| परीक्षण | सत्यापित परिणाम |
|---|---|
| `node --experimental-strip-types --test src/tests/*.test.mjs` | **673 पास, 0 असफल, 0 skip** |
| पहले चयनित 23 `.test.ts` फ़ाइलें Node 22 की strip-types सीमा में | **89 reported: 82 पास, 4 fail (dependency missing), 3 skip (1 installed package, 2 build-only)** |
| TypeScript parser से `src` और `scripts` की सभी `.ts/.tsx/.mts` फ़ाइलें | **788 parsed; 0 syntax diagnostics** — केवल parsing, semantic typecheck नहीं |
| `npm run test:release-artifacts` बिना build/assets | **exit 2 जैसा अपेक्षित**; release gate गायब build files स्वीकार नहीं करता |
| मूल सूत्र डेटा | Phase287 के सोर्स archive से byte-for-byte अपरिवर्तित; अलग corpus edit नहीं |
| पूर्ण `npm ci`, `npm test`, `npm run lint`, Vite production build | **यहाँ नहीं चल सके**; Node 22 तथा npm dependencies अनुपलब्ध |
| Android APK / डिवाइस में PDF और AI Copy | **परीक्षण बाकी** |

पुरानी रिपोर्ट का **21 fail** आँकड़ा Node test runner के parent suites और nested subtests सहित था; यह 21 स्वतंत्र गणना खराबियाँ नहीं थीं। नई 4 असफल file-load प्रविष्टियाँ सिर्फ `astronomy-engine` न मिल पाने से हुईं। 3 skips स्पष्ट रूप से रिपोर्ट किए गए हैं, PASS में नहीं गिने गए हैं।

## पूर्ण रिलीज़ हेतु आदेश (Node.js 24.12.0+ और इंटरनेट)

```bash
npm ci
npm run setup:fonts
npm run verify:fonts
npm run verify:toolchain
npm run lint
npm test
npm run build
npm run android:apk:check
npm run android:sync
npm run test:release-artifacts
cd android
./gradlew :app:assembleDebug --no-daemon
```

**जरूरी:** `npm run test:release-artifacts` को `android:sync` से पहले न चलाएँ। फ़ॉन्ट बाइनरी Phase288 ZIP में भी शामिल नहीं; Phase287 का आधिकारिक इंस्टॉलर संरक्षित है। PDF renderer की असली देवनागरी छपाई और APK जाँच अभी लंबित हैं।

## सोर्स संरक्षण

- Phase287 ZIP में मौजूद 2,063 फाइलें आधार रहीं; केवल जानबूझकर किए गए source/test/CI बदलाव हैं।
- नई फ़ाइलें: `scripts/run-phase288-release-artifact-tests.mjs`, `src/tests/phase288ModernContract.test.mjs`, यह रिपोर्ट और `validation/PHASE288_FAILURE_MIGRATION_REGISTER.csv`।
- मूल 3,503 सूत्रों, विशेषज्ञ समीक्षा queue, पूर्ववर्ती PDF गणना engines व Noto installer में परिवर्तन नहीं।
- मूल Phase287 ZIP और Library प्रतियाँ अपरिवर्तित हैं।
