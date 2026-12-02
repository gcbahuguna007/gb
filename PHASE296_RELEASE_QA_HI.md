# Phase296 — सत्यापन योग्य Android Release QA (14 नवंबर 2026)

## उद्देश्य और परिवर्तन
Phase295 के स्रोत को बिना ज्योतिषीय गणना बदले release-evidence आधारित workflow देना।

1. `scripts/audit-phase296-release-readiness.mjs` नया read-only audit है। इसके 11 checks Node/dependencies, 9 font assets, `dist` bundles, Android WebView assets, identical HTML/JS/CSS bytes, Gradle, Java, SDK API36 और वास्तविक बने APK की उपस्थिति जाँचते हैं। किसी आवश्यक check के असफल होने पर `npm run verify:release-phase296` exit 1 देता है। `npm run audit:release-phase296` केवल रिपोर्ट देता है।
2. `.github/workflows/stage2-source-android-validation.yml` में Android APK assemble के बाद सख्त Phase296 release gate जोड़ा है। GitHub Actions का हरा परिणाम वास्तविक फोन पर QA के बराबर नहीं होगा।
3. `src/App.tsx` में स्क्रीन बदलने पर `role=status`, `aria-live=polite`, `aria-atomic=true` से screen-reader announcement जुड़ी; input focus नहीं छीनता।
4. `src/tests/phase296ReleaseReadiness.test.mjs` में 9 नए टेस्ट: missing dependencies, बनावटी/बासी web assets, Android bundle byte mismatch, Java parsing और screen reader contract।
5. `package.json` में `audit:release-phase296` एवं `verify:release-phase296` commands जोड़ी गईं।

## इस वातावरण में वास्तव में चलाए गए टेस्ट

| जाँच | प्रमाणित परिणाम |
|---|---|
| `.mjs` full suite, Node 22 type stripping | **731/731 पास**, 0 असफल |
| Phase296 नए टेस्ट | **9/9 पास** (full suite के भीतर) |
| TypeScript/TSX/MTS/CTS source parser | **804 फ़ाइलें; 0 syntax error** |
| Font release assets (केवल स्थानीय कार्यस्थल) | **9/9 पास** |
| Release check | **4/11 पास, 7 BLOCKED** |
| Java / Gradle | Java **21**, Gradle Wrapper उपलब्ध |
| npm offline install | `yauzl@2.10.0` offline cache से अनुपस्थित |
| npm registry | DNS `EAI_AGAIN` — npm उपलब्ध नहीं |
| `npm run lint`, `npm test`, `npm run build` | **असफल/blocked** (Node 22 और dependencies अनुपस्थित) |
| Android SDK | API **36 अनुपस्थित** |
| Build output `dist` और synced `index.html` | अनुपस्थित |
| APK / वास्तविक Android डिवाइस परीक्षण | नहीं हुआ |

**महत्वपूर्ण:** `731/731` केवल `.mjs` टेस्ट हैं, पूरी TypeScript/TSX suite या full production build नहीं। वर्तमान वातावरण के कारण असफल रिलीज़ checks को छुपाया नहीं गया।

## वास्तविक बिल्ड मशीन पर बाकी परीक्षण पूरा करें
Node 24.12.0+, npm registry access, JDK 21, Android SDK API36, Gradle और फ़ॉन्ट स्रोत (या पहले से तैयार फ़ाइलें) के साथ:

```bash
npm ci
npm run prepare:fonts
npm run verify:fonts:all
npm run lint
npm test
npm run build
npm run android:sync
npm run verify:android-fonts
npm run test:release-artifacts
cd android && ./gradlew :app:assembleDebug --no-daemon && cd ..
npm run verify:release-phase296
```

`npm run audit:release-phase296` में पूरी स्थानीय जाँच और वर्तमान blockers देखे जा सकते हैं।

## फ़ॉन्ट एवं सोर्स की सीमाएँ
डाउनलोड होने वाले स्रोत ZIP में किसी भी फ़ॉन्ट की वास्तविक `.ttf/.woff/.woff2/.otf` binary **नहीं** है। स्थानीय 9/9 pass को वितरण ZIP में 9 फ़ॉन्ट मौजूद होने का प्रमाण **न मानें**। सही लाइसेंसयुक्त स्रोत से build machine में तैयारी करें। Noto स्थानीय variable निर्माण के लिए Phase295 प्रक्रिया उपलब्ध है।

ज्योतिष सूत्र और गणना (`src/engine/`, `src/services/` तथा `public/apa-sutra/`) की स्रोत फ़ाइलों में Phase295 के मुकाबले कोई बदलाव नहीं है।

## अंतिम स्थिति
**रिलीज़ सत्यापन workflow मजबूत; Android APK रिलीज़ स्वीकृत नहीं।** सभी वास्तविक TypeScript/TSX टेस्ट, production build, Android assemble, WebView पर असली स्क्रीन visual QA, फ़ॉन्ट rendering तथा एक वास्तविक device install के बाद ही अंतिम स्वीकृति दें।
