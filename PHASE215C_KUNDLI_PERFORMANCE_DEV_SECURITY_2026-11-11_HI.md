# Phase 215C — कुंडली Performance और Dev-Tool Security

**एप्लीकेशन:** ज्योतिषाचार्य गणेश बहुगुणा  
**तिथि:** 11 नवम्बर 2026  
**Android संस्करण:** 1.29.0 (`versionCode 30`)

## 1. बड़े कुंडली पेज की वास्तविक Performance Optimization

`src/components/KundliManagerView.tsx` में निम्न सात वैकल्पिक पैनल **React.lazy + स्थानीय React.Suspense सीमा** के माध्यम से केवल संबंधित टैब चुनने पर लोड किए जाते हैं:

1. वर्षफल (`VarshphalView`)
2. गोचर के उन्नत चार्ट (`GocharAdvancedTabsView`)
3. विशेष चक्र (`SpecialChakraView`)
4. अंक-ज्योतिष (`AdvancedNumerologyView`)
5. प्रश्न कुंडली (`PrashnaViewer`)
6. अपने सूत्रों के नियम (`SutraRuleManager`)
7. सूत्र फलादेश (`SutraPhaladeshView`)

इन सातों के पुराने props, calculations, input, output, user data एवं navigation यथावत हैं। किसी पैनल का JavaScript पढ़े जाने तक **केवल उसी पैनल** पर छोटा हिंदी loading संदेश दिखेगा; पूरी कुंडली स्क्रीन का header या अन्य tabs नहीं हटेंगे। `KundliChart`, जन्म विवरण और सामान्य गणना मुख्य स्क्रीन में उपलब्ध रहते हैं।

### Production bundle की माप

| कुंडली का प्राथमिक JS chunk | Phase 215B (पहले) | Phase 215C (अब) |
| --- | ---: | ---: |
| Minified | 3,121.17 kB | 334.44 kB |
| Gzip | 697.20 kB | 68.87 kB |
| प्राथमिक chunk में बचत | — | लगभग **89.3%** |

कम-उपयोग वाले पैनल अलग chunks में उपलब्ध हैं; इन्हें खोलने पर जरूरत के अनुसार ऑफलाइन स्थानीय bundle से लोड किया जाएगा। कुल Android offline संसाधन हटाए नहीं गए। यह **bundle-size benchmark** है; वास्तविक Android फोन पर milliseconds में speed improvement अभी मापा नहीं गया।

## 2. Dev-tool Security — चारों Audit चेतावनियों का सुधार

पुरानी चार medium warnings (`@capacitor/assets`, `@trapezedev/project`, `xcode`, `uuid`) का मूल कारण `xcode@3.0.1` का `uuid@7.0.3` dependency था। `uuid` में 2026 का bounds-check advisory (`GHSA-w5hq-g745-h8pq`) मिला।

**सुरक्षित समाधान:** `@capacitor/assets@4.0.0`, `@trapezedev/project@7.1.11` और `xcode@3.0.1` को हटाया या बड़े संस्करण में बदला नहीं। केवल `package.json` और `package-lock.json` में सीमित npm override से `xcode` के अंदर **`uuid@11.1.1`** लगाया गया। यही version advisory से patched है और CommonJS `uuid.v4()` API उपलब्ध रखता है। मौजूदा `@grpc/grpc-js` security override भी जस-का-तस है।

- `npm ci` सामान्य installation: पास।
- Android logo/splash tool की CLI सहायता: पास।
- `xcode@3` के वास्तविक `generateUuid()` API के साथ `uuid@11.1.1`: पास।
- `npm audit --audit-level=moderate`: **0 vulnerabilities (production + dev)**।
- npm install में कुछ non-security **deprecated dependency notices** अब भी आ सकते हैं; इन्हें vulnerabilities न समझें।

## 3. Regression Tests और Android Release

- `npm test`: **1,849/1,849 पास**, 40 suites।
- दो नए tests: सातों optional tabs का lazy import और patched UUID/Android asset tool सुरक्षा।
- `npm run lint` (TypeScript): पास।
- `npm run build`: पास; मूल सूत्रों की Phase143, 156, 159 integrity सफल।
- `npm run android:sync`: पास; पुराने JS/CSS assets नहीं बचे।
- `node scripts/verify-android-release.mjs`: पास; 418 offline precache files, 90 current JS/CSS bundles, 0 stale/missing, नया Android version 1.29.0।
- `npm run verify:release-phase183`: पास; 419 web resources का byte-level मिलान, PDF/Unicode उपलब्ध।
- पिछले रिलीज़ ZIP से SHA-256 तुलना: astronomy/dasha/varga calculations, Kundli storage, PDF engine/UI और official logo **बिल्कुल अपरिवर्तित**।

### अभी शेष

- इस वातावरण में `npm run android:apk:check` **Android SDK API 36 अनुपस्थित** होने से पास नहीं हुआ। Windows में Android Studio SDK Manager से API 36, Build-Tools और Platform-Tools स्थापित करने के बाद APK compile/install और offline tab-by-tab smoke test करें।
- अलग-अलग Android उपकरणों पर वास्तविक FPS, tab-switch latency और memory profiling अभी बाकी है।
- उपयोगकर्ता के निर्देश के अनुरूप **सम्पूर्ण कुंडली PDF/प्रिंट के स्वरूप में कोई परिवर्तन नहीं किया**; वह अंतिम चरण में होगा।

## 4. संशोधित फाइलें

1. `src/components/KundliManagerView.tsx` — सात वैकल्पिक tabs की on-demand loading।
2. `package.json` और `package-lock.json` — patched `uuid` का सीमित override।
3. `android/app/build.gradle` — `versionCode 30`, `versionName 1.29.0`।
4. `src/tests/phase215cKundliLazyPanelsAndDevDependencySecurity.test.ts` — दो नए regression tests।
5. यह हिंदी रिलीज़ रिपोर्ट।

Android offline web asset files स्वचालित sync से अपडेट हुए; पुराने local kundli रिकॉर्ड नहीं हटाए गए।
