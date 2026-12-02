# JGB Phase353 — 112 reported failures, independent full-suite audit

दिनांक: 16 नवंबर 2026

## सत्यापित और असत्यापित परिणाम अलग रखें

- उपयोगकर्ता ने **112 failed tests** सूचित किए हैं। मूल `npm test` TAP log इस environment में उपलब्ध नहीं है। 112 का वर्ग-वार वास्तविक कारण या इन 112 का ठीक होना **सत्यापित नहीं** है।
- उपलब्ध Node.js **22.16.0** है। `package.json` को **24.12.0+** चाहिए।
- npm dependencies `tsx`, React, Vite, astronomy-engine, Firebase आदि यहाँ नहीं हैं; internet DNS भी उपलब्ध नहीं। `npm test` (TS/TSX/MJS) और `npm run build` का सफल होना प्रमाणित नहीं किया जा सकता।
- स्वतंत्र उपलब्ध `.test.mjs` test runner (`node --experimental-strip-types --test src/tests/*.test.mjs`) में बदलाव से पहले **1,271 PASS, 0 FAIL** थे। यह **पूरा** test suite नहीं है।
- `src/tests` में **146 .test.mjs**, **277 .test.ts**, **1 .test.tsx** हैं। इनमें TypeScript वाले tests को source archive में न होने वाले npm packages चाहिए।
- source ZIP में निर्मित `dist/`, Android के `assets/public/` और नौ font binaries नहीं हैं। ये release pipeline में install/build/sync किए जाने वाले outputs हैं, source archive की missing source files नहीं।

## पाई गई वास्तविक release-verification कमियाँ और सुधार

1. `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` पहले TypeScript और web build करता था, लेकिन **पूरा npm test नहीं**; अब `npm ci`, `prepare:fonts`, `verify:fonts:all`, `lint`, `npm test`, `npm run build` अनिवार्य क्रम में हैं। कोई stage fail हो तो `PASS` नहीं दिखेगा।
2. पुराने `BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd` में सभी fonts तैयार करने से **पहले** full tests चल रहे थे; अब font preparation/verification tests से पहले होती है। इससे font-related false negatives कम हो सकते हैं; बचे हुए वास्तविक errors छिपाए नहीं जाते।
3. `BUILD_JGB_ANDROID_PHASE353_WINDOWS.cmd` अब Android build के बाद `npm run test:release-artifacts` चलाता है, जो `dist/` और synced assets दोनों को fail-closed तरीके से जाँचता है।
4. नई dependency-free `phase353FullSuiteReleaseGate.test.mjs` में इन तीन invariants की regression protection जोड़ी गई है।
5. विस्तृत logs `JGB_RELEASE_LOGS/353_web_full_test_suite.txt` तथा `JGB_RELEASE_LOGS/353_android_release_assets.txt` में उपलब्ध होंगे।

## असली 112 failures कैसे अलग हों

1. Node.js **24.12.0+** वाली Windows मशीन में **नया साफ extract** उपयोग करें; source और generated outputs को मिलाएँ नहीं।
2. `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` चलाएँ। असफलता पर `JGB_RELEASE_LOGS/353_web_full_test_suite.txt` पढ़ें। `not ok` का पूरा error और stack trace देखें। Test failure को केवल UI text matching, missing dependency, missing built output या वास्तविक functionality regression के रूप में **log evidence** से वर्गीकृत करें।
3. यदि web suite/build सफल हों तो Android के लिए `BUILD_JGB_ANDROID_PHASE353_WINDOWS.cmd` चलाएँ; APK pipeline और post-sync asset test, दोनों सफल होने चाहिए।
4. पुराने PDF/UI assertions की समीक्षा कार्य-व्यवहार और current approved export-menu policy के अनुसार करें। केवल green बनाने के लिए `skip`, assertion removal या environment gate को कमजोर न करें।

## रिलीज़ स्थिति

**BLOCKED / NOT VERIFIED** — full TS/TSX/MJS tests, browser build, Android sync, Gradle APK का clean Node24 environment में PASS अभी प्रमाणित नहीं। नए scripts झूठे success को रोकने और सही failure logs पैदा करने के लिए हैं, 112 defects अपने-आप ठीक होने का दावा नहीं।
